import crypto from "node:crypto";

const SESSION_COOKIE = "los_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, original] = String(storedHash || "").split(":");
  if (!salt || !original) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(original, "hex");
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

export async function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    token,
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
    await db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  }
}

export function parseCookies(cookieHeader) {
  const cookies = {};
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
  if (!token) return null;

  const row = await db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.skills_json, u.availability_hours, u.portfolio_url, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    skills: JSON.parse(row.skills_json || "[]"),
    availabilityHours: row.availability_hours,
    portfolioUrl: row.portfolio_url,
    token
  };
}

function isSecureCookieEnabled() {
  return process.env.NODE_ENV === "production" || process.env.COOKIE_SECURE === "true";
}

export function sessionCookieHeader(token, maxAgeSeconds = 60 * 60 * 24 * 7) {
  const secure = isSecureCookieEnabled() ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export function clearSessionCookieHeader() {
  const secure = isSecureCookieEnabled() ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}
