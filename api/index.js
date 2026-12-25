import { cleanupExpiredSessions } from "../backend/src/middleware/auth.js";
import { handleAdminPageRequest } from "../backend/src/controllers/admin-page.js";
import { initDatabase } from "../backend/src/config/db.js";
import { sendAuthEmail } from "../backend/src/services/mailer.js";
import { handleApiRequest } from "../backend/src/routes/routes.js";

let cachedDbPromise = null;

function getDb() {
  if (!cachedDbPromise) {
    cachedDbPromise = initDatabase().then(async (db) => {
      await cleanupExpiredSessions(db);
      return db;
    }).catch((error) => {
      cachedDbPromise = null;
      throw error;
    });
  }
  return cachedDbPromise;
}

export default async function handler(req, res) {
  let reqUrl;
  try {
    reqUrl = new URL(req.url || "/", `https://${req.headers.host || "localhost"}`);
  } catch {
    res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: "Invalid request URL." }));
  }
  let db;
  try {
    db = await getDb();
  } catch (error) {
    const message = String(error?.message || error?.name || "Unknown database error")
      .replace(/(postgres(?:ql)?:\/\/)[^/\s@]+@/gi, "$1[redacted]@");
    console.error("API database initialization failed", error?.code || error?.name || "UnknownError", message);
    res.writeHead(503, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(JSON.stringify({ error: "Service temporarily unavailable." }));
  }
  if (reqUrl.searchParams.get("admin_page") === "1") {
    return handleAdminPageRequest(req, res, db);
  }
  return handleApiRequest(req, res, db, reqUrl, sendAuthEmail);
}
