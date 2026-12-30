import crypto from "node:crypto";
import { withTransaction } from "../config/db.js";

const OTP_LIFETIME_MS = 10 * 60 * 1000;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_PER_WINDOW = 3;
const OTP_MAX_ATTEMPTS = 5;

function hashOtp(email, purpose, code) {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 32 || secret.startsWith("<")) {
    throw new Error("APP_SECRET must contain at least 32 characters to use email verification.");
  }
  return crypto.createHmac("sha256", secret).update(JSON.stringify([email, purpose, code])).digest("hex");
}

export async function sendEmailOtp(db, mailer, { email, purpose, payload = {} }) {
  const now = new Date();
  const code = String(crypto.randomInt(100_000, 1_000_000));
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + OTP_LIFETIME_MS).toISOString();
  const inserted = await withTransaction(db, async () => {
    if (db.isPostgres) {
      await db.prepare("SELECT pg_advisory_xact_lock(hashtext(?), hashtext(?))").get(email, purpose);
    }
    const cutoff = new Date(now.getTime() - OTP_WINDOW_MS).toISOString();
    const recent = await db.prepare(
      "SELECT COUNT(*) AS count FROM email_otps WHERE email = ? AND purpose = ? AND created_at > ?"
    ).get(email, purpose, cutoff);
    if (recent.count >= OTP_MAX_PER_WINDOW) return null;
    await db.prepare(
      "UPDATE email_otps SET consumed_at = ?, payload_json = '{}' WHERE email = ? AND purpose = ? AND consumed_at IS NULL"
    ).run(createdAt, email, purpose);
    return db.prepare(
      `INSERT INTO email_otps (email, purpose, code_hash, payload_json, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(email, purpose, hashOtp(email, purpose, code), JSON.stringify(payload), expiresAt, createdAt);
  });
  if (!inserted) return { limited: true };

  try {
    const subject = purpose === "register"
      ? "Verify your LAST ONE STUDIO account"
      : purpose === "login"
        ? "Your LAST ONE STUDIO sign-in code"
        : "Reset your LAST ONE STUDIO password";
    const actionLabel = purpose === "login" ? "sign-in code" : "verification code";
    await mailer({
      to: email,
      subject,
      text: `Your ${actionLabel} is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`
    });
  } catch (error) {
    await db.prepare("DELETE FROM email_otps WHERE id = ?").run(inserted.lastInsertRowid);
    throw error;
  }
  return { limited: false };
}

export async function verifyEmailOtp(db, { email, purpose, code }) {
  const lock = db.isPostgres ? " FOR UPDATE" : "";
  const row = await db.prepare(
    `SELECT * FROM email_otps
     WHERE email = ? AND purpose = ? AND consumed_at IS NULL
     ORDER BY id DESC LIMIT 1${lock}`
  ).get(email, purpose);
  if (!row) return null;

  if (new Date(row.expires_at).getTime() <= Date.now() || row.attempts >= OTP_MAX_ATTEMPTS) {
    await db.prepare("UPDATE email_otps SET consumed_at = ?, payload_json = '{}' WHERE id = ?").run(new Date().toISOString(), row.id);
    return null;
  }

  const supplied = Buffer.from(hashOtp(email, purpose, code), "hex");
  const expected = Buffer.from(row.code_hash, "hex");
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    await db.prepare("UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?").run(row.id);
    return null;
  }
  await db.prepare("UPDATE email_otps SET consumed_at = ?, payload_json = '{}' WHERE id = ?").run(new Date().toISOString(), row.id);
  return row;
}
