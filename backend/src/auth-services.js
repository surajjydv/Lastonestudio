import crypto from "node:crypto";

const OTP_LIFETIME_MS = 10 * 60 * 1000;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_PER_WINDOW = 3;
const OTP_MAX_ATTEMPTS = 5;

function hashOtp(code) {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("APP_SECRET must contain at least 32 characters to use email verification.");
  }
  return crypto.createHmac("sha256", secret).update(code).digest("hex");
}

export async function sendEmailOtp(db, mailer, { email, purpose, payload = {} }) {
  const now = new Date();
  const recent = await db.prepare(
    "SELECT COUNT(*) AS count FROM email_otps WHERE email = ? AND purpose = ? AND created_at > ?"
  ).get(email, purpose, new Date(now.getTime() - OTP_WINDOW_MS).toISOString());
  if (recent.count >= OTP_MAX_PER_WINDOW) {
    return { limited: true };
  }

  const code = String(crypto.randomInt(100_000, 1_000_000));
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + OTP_LIFETIME_MS).toISOString();
  await db.prepare(
    "UPDATE email_otps SET consumed_at = ? WHERE email = ? AND purpose = ? AND consumed_at IS NULL"
  ).run(createdAt, email, purpose);
  const inserted = await db.prepare(
    `INSERT INTO email_otps (email, purpose, code_hash, payload_json, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(email, purpose, hashOtp(code), JSON.stringify(payload), expiresAt, createdAt);

  try {
    await mailer({
      to: email,
      subject: purpose === "register" ? "Verify your LAST ONE STUDIO account" : "Reset your LAST ONE STUDIO password",
      text: `Your verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`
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
    await db.prepare("UPDATE email_otps SET consumed_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
    return null;
  }

  const supplied = Buffer.from(hashOtp(code), "hex");
  const expected = Buffer.from(row.code_hash, "hex");
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    await db.prepare("UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?").run(row.id);
    return null;
  }
  return row;
}
