import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cleanupExpiredSessions } from "./src/auth.js";
import { initDatabase } from "./src/db.js";
import { handleApiRequest } from "./src/routes.js";

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_PREFIX = ROOT_DIR.endsWith(path.sep) ? ROOT_DIR : `${ROOT_DIR}${path.sep}`;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

const BLOCKED_PREFIXES = [
  "/src/",
  "/data/",
  "/tests/",
  "/docs/",
  "/api/",
  "/server.js",
  "/vercel.json",
  "/package.json",
  "/package-lock.json",
  "/memory.md",
  "/readme.md"
];

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin"
};

export function createAppServer({ dbPath = process.env.DB_PATH } = {}) {
  const db = initDatabase(dbPath);
  cleanupExpiredSessions(db);

  const server = http.createServer(async (req, res) => {
    let reqUrl;
    try {
      reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      return res.end("Bad Request");
    }

    if (reqUrl.pathname.startsWith("/api/")) {
      return handleApiRequest(req, res, db, reqUrl);
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      return res.end("Method Not Allowed");
    }

    let safePath;
    try {
      safePath = decodeURIComponent(reqUrl.pathname);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      return res.end("Bad Request");
    }

    if (safePath === "/") safePath = "/index.html";
    const lowerPath = safePath.toLowerCase();

    if (
      lowerPath.includes("\0") ||
      lowerPath.includes("/.") ||
      BLOCKED_PREFIXES.some((prefix) => lowerPath === prefix || lowerPath.startsWith(prefix))
    ) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      return res.end("Not Found");
    }

    const resolved = path.resolve(ROOT_DIR, `.${safePath}`);
    if (!resolved.toLowerCase().startsWith(ROOT_PREFIX.toLowerCase())) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      return res.end("Forbidden");
    }

    fs.stat(resolved, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
        return res.end("Not Found");
      }
      const ext = path.extname(resolved).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        ...SECURITY_HEADERS
      });
      if (req.method === "HEAD") return res.end();
      fs.createReadStream(resolved).pipe(res);
    });
  });

  return { server, db };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "127.0.0.1";
  const { server } = createAppServer();
  server.listen(port, host, () => {
    console.log(`LAST ONE STUDIO running at http://${host}:${port}`);
  });
}
