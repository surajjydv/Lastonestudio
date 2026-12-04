import crypto from "node:crypto";
import { promisify } from "node:util";

const SESSION_COOKIE = "los_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const scrypt = promisify(crypto.scrypt);

export function demoEnabled() {
  return process.env.SEED_DEMO_DATA !== "false" && process.env.NODE_ENV !== "production" &&
    !process.env.VERCEL && !process.env.SUPABASE_DB_URL;
}

export function accountEnabled(email) {
  return demoEnabled() || !email.toLowerCase().endsWith("@lastonestudio.demo");
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)).toString("hex");
  return `${salt}:${hash}`;
}

export async function verifyPassword(password, storedHash) {
  try {
    const [salt, original] = String(storedHash || "").split(":");
    if (!salt || !original || !/^[a-f0-9]{128}$/i.test(original)) return false;
    const derived = await scrypt(password, salt, 64);
    const target = Buffer.from(original, "hex");
    return derived.length === target.length && crypto.timingSafeEqual(derived, target);
  } catch {
    return false;
  }
}

function sessionKey(token) {
  return "sha256:" + crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    sessionKey(token),
    userId,
    expiresAt
  );
  return { token, expiresAt };
}

export async function cleanupExpiredSessions(db) {
  await db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(new Date().toISOString());
}

export function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE] || "";
}

export async function invalidateRequestSession(db, req) {
  const token = extractTokenFromRequest(req);
  if (token) {
    await db.prepare("DELETE FROM sessions WHERE token = ?").run(sessionKey(token));
  }
}

export function parseCookies(cookieHeader) {
  const cookies = Object.create(null);
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export async function getAuthUser(db, req) {
  const token = extractTokenFromRequest(req);
  if (!/^[a-f0-9]{64}$/.test(token)) return null;

  const row = await db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.skills_json, u.availability_hours, u.portfolio_url, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(sessionKey(token));

  if (!row || !accountEnabled(row.email)) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await invalidateRequestSession(db, req);
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    skills: JSON.parse(row.skills_json || "[]"),
    availabilityHours: row.availability_hours,
    portfolioUrl: row.portfolio_url
  };
}

export function isSecureCookieEnabled() {
  return process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL) || process.env.COOKIE_SECURE === "true";
}

export function sessionCookieHeader(token, maxAgeSeconds = 60 * 60 * 24 * 7) {
  const secure = isSecureCookieEnabled() ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export function clearSessionCookieHeader() {
  const secure = isSecureCookieEnabled() ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
