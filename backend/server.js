import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { constants as zlibConstants, createBrotliCompress, createGzip } from "node:zlib";
import { fileURLToPath } from "node:url";
import { cleanupExpiredSessions } from "./src/middleware/auth.js";
import { handleAdminPageRequest } from "./src/controllers/admin-page.js";
import { initDatabase } from "./src/config/db.js";
import { sendAuthEmail } from "./src/services/mailer.js";
import { handleApiRequest } from "./src/routes/routes.js";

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
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

const COMPRESSIBLE_EXTENSIONS = new Set([".css", ".html", ".js", ".json", ".svg"]);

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
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://images.unsplash.com; media-src 'self' https://commondatastorage.googleapis.com; connect-src 'self' https://formsubmit.co; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin"
};

function getAcceptedEncoding(header = "") {
  const encodings = new Map();
  for (const token of header.split(",")) {
    const [encoding, ...parameters] = token.trim().toLowerCase().split(";");
    if (!encoding) continue;
    const qualityParameter = parameters.find((parameter) => parameter.trim().startsWith("q="));
    const quality = qualityParameter ? Number(qualityParameter.trim().slice(2)) : 1;
    encodings.set(encoding, Number.isFinite(quality) ? quality : 0);
  }

  const quality = (encoding) => encodings.get(encoding) ?? encodings.get("*") ?? 0;
  if (quality("br") > 0) return "br";
  if (quality("gzip") > 0) return "gzip";
  return null;
}

function isFreshRequest(req, etag, modifiedTime) {
  const ifNoneMatch = req.headers["if-none-match"];
  if (ifNoneMatch) {
    return ifNoneMatch.split(",").some((candidate) => {
      const tag = candidate.trim();
      return tag === "*" || tag.replace(/^W\//, "") === etag.replace(/^W\//, "");
    });
  }

  const ifModifiedSince = Date.parse(req.headers["if-modified-since"] || "");
  return Number.isFinite(ifModifiedSince) && Math.floor(modifiedTime / 1000) * 1000 <= ifModifiedSince;
}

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

    const lowerOriginalPath = safePath.toLowerCase();
    // Redirect *.html to clean URLs (except Google site verification files).
    if (/^\/[a-z0-9-]+\.html$/i.test(safePath) && !/^\/google[a-z0-9]+\.html$/i.test(safePath)) {
      const cleanTarget = lowerOriginalPath === "/index.html" ? "/" : safePath.slice(0, -5);
      res.writeHead(308, {
        Location: `${cleanTarget}${reqUrl.search}`,
        "Cache-Control": "public, max-age=300",
        ...SECURITY_HEADERS
      });
      return res.end();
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
        : !extension && /^\/[a-z0-9-]+$/i.test(safePath)
          ? `${safePath}.html`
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
      const cacheControl = ext === ".html"
        ? "public, max-age=60, stale-while-revalidate=300"
        : "public, max-age=3600, stale-while-revalidate=86400";
      const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
      const canCompress = stat.size >= 1024 && COMPRESSIBLE_EXTENSIONS.has(ext);
      const encoding = canCompress ? getAcceptedEncoding(req.headers["accept-encoding"]) : null;
      const responseHeaders = {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        "Cache-Control": cacheControl,
        "ETag": etag,
        "Last-Modified": stat.mtime.toUTCString(),
        ...(canCompress ? { "Vary": "Accept-Encoding" } : {}),
        ...(encoding ? { "Content-Encoding": encoding } : {}),
        ...SECURITY_HEADERS
      };

      if (isFreshRequest(req, etag, stat.mtimeMs)) {
        res.writeHead(304, responseHeaders);
        return res.end();
      }

      res.writeHead(200, responseHeaders);
      if (req.method === "HEAD") return res.end();

      const source = fs.createReadStream(resolved);
      source.on("error", () => res.destroy());
      if (!encoding) return source.pipe(res);

      const compressor = encoding === "br"
        ? createBrotliCompress({
            params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 }
          })
        : createGzip();
      compressor.on("error", () => res.destroy());
      source.pipe(compressor).pipe(res);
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
