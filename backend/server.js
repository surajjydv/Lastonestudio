import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cleanupExpiredSessions } from "./src/auth.js";
import { handleAdminPageRequest } from "./src/admin-page.js";
import { initDatabase } from "./src/db.js";
import { sendAuthEmail } from "./src/mailer.js";
import { handleApiRequest } from "./src/routes.js";

const APP_ROOT_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FRONTEND_DIR = path.join(APP_ROOT_DIR, "frontend");
const FRONTEND_PREFIX = FRONTEND_DIR.endsWith(path.sep)
  ? FRONTEND_DIR
  : `${FRONTEND_DIR}${path.sep}`;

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
  "/backend/",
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
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://images.unsplash.com; media-src 'self' https://commondatastorage.googleapis.com; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin"
};

export async function createAppServer({ dbPath = process.env.DB_PATH, mailer = sendAuthEmail } = {}) {
  const db = await initDatabase(dbPath);
  await cleanupExpiredSessions(db);

  const server = http.createServer(async (req, res) => {
    let reqUrl;
    try {
      reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      return res.end("Bad Request");
    }

    if (reqUrl.pathname.startsWith("/api/")) {
      return handleApiRequest(req, res, db, reqUrl, mailer);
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

    if (safePath.toLowerCase() === "/admin" || safePath.toLowerCase() === "/admin/") {
      return handleAdminPageRequest(req, res, db);
    }

    if (safePath === "/") safePath = "/index.html";
    const lowerPath = safePath.toLowerCase();

    if (
      lowerPath.includes("\0") ||
      lowerPath.includes("/.") || lowerPath.includes("\\") || lowerPath.includes(":") ||
      BLOCKED_PREFIXES.some((prefix) => lowerPath === prefix || lowerPath.startsWith(prefix))
    ) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...SECURITY_HEADERS });
      return res.end("Not Found");
    }

    const extension = path.extname(safePath).toLowerCase();
    const assetPath =
      !safePath.slice(1).includes("/") && [".css", ".js"].includes(extension)
        ? `/${extension.slice(1)}${safePath}`
        : safePath;
    const resolved = path.resolve(FRONTEND_DIR, `.${assetPath}`);
    if (!resolved.startsWith(FRONTEND_PREFIX)) {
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
      fs.createReadStream(resolved).on("error", () => res.destroy()).pipe(res);
    });
  });

  return { server, db };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "127.0.0.1";
  const { server } = await createAppServer();
  server.listen(port, host, () => {
    console.log(`LAST ONE STUDIO running at http://${host}:${port}`);
  });
}
