import { cleanupExpiredSessions } from "../backend/src/auth.js";
import { initDatabase } from "../backend/src/db.js";
import { handleApiRequest } from "../backend/src/routes.js";

let cachedDb = null;

function getDb() {
  if (!cachedDb) {
    cachedDb = initDatabase();
    cleanupExpiredSessions(cachedDb);
  }
  return cachedDb;
}

export default async function handler(req, res) {
  const db = getDb();
  let reqUrl;
  try {
    reqUrl = new URL(req.url || "/", `https://${req.headers.host || "localhost"}`);
  } catch {
    res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: "Invalid request URL." }));
  }
  return handleApiRequest(req, res, db, reqUrl);
}
