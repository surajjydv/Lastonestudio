import { cleanupExpiredSessions } from "../backend/src/auth.js";
import { initDatabase } from "../backend/src/db.js";
import { sendAuthEmail } from "../backend/src/mailer.js";
import { handleApiRequest } from "../backend/src/routes.js";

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
    console.error("API database initialization failed", error.code || error.name);
    res.writeHead(503, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(JSON.stringify({ error: "Service temporarily unavailable." }));
  }
  return handleApiRequest(req, res, db, reqUrl, sendAuthEmail);
}
