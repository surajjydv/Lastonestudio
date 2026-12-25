import { getAuthUser } from "../middleware/auth.js";
import { hasPermission } from "../middleware/permissions.js";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://images.unsplash.com; media-src 'self' https://commondatastorage.googleapis.com; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin"
};

const ADMIN_PAGE = `<!doctype html>
<html lang="en" data-admin-route="true">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#101a17" />
    <meta name="description" content="Restricted LAST ONE STUDIO administration." />
    <title>Admin Control Center — LAST ONE STUDIO</title>
    <link rel="stylesheet" href="/css/styles.css" />
    <link rel="stylesheet" href="/css/production-pages.css" />
    <link rel="stylesheet" href="/css/portal.css" />
  </head>
  <body data-admin-route="true">
    <a class="skip-link" href="#main">Skip to content</a>
    <header class="site-header" id="top">
      <a class="brand" href="/index.html" aria-label="Last One Studio home"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-name">LAST ONE<span>STUDIO</span></span></a>
      <nav class="primary-nav" aria-label="Administration navigation">
        <a href="/studio-pm.html">Staff Hub</a>
        <a href="/index.html">Website</a>
      </nav>
    </header>
    <main id="main">
      <section class="portal-hero" aria-labelledby="page-title">
        <div class="wrap portal-hero-inner">
          <div>
            <p class="eyebrow light-eyebrow"><span>RESTRICTED ACCESS</span> Owner &amp; Admin</p>
            <h1 id="page-title">Admin<br /><em>Control Center.</em></h1>
          </div>
          <p class="portal-hero-sub">Manage studio operations, staff permissions, audit records, and published learning content.</p>
        </div>
      </section>
      <section class="portal-shell">
        <div class="wrap">
          <div id="auth-strip-mount"></div>
          <div id="pm-dashboard-mount"></div>
        </div>
      </section>
    </main>
    <script src="/js/script.js"></script>
    <script type="module" src="/js/studio-pm.js"></script>
  </body>
</html>`;

function accessPage(title, message, linkText, href) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${title}</title><link rel="stylesheet" href="/css/styles.css" /><link rel="stylesheet" href="/css/portal.css" /></head><body><main class="portal-shell"><div class="wrap"><section class="portal-card"><h1>${title}</h1><p>${message}</p><a class="btn-dark" href="${href}">${linkText}</a></section></div></main></body></html>`;
}

export async function handleAdminPageRequest(req, res, db) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8", Allow: "GET, HEAD" });
    return res.end(req.method === "HEAD" ? undefined : "Method Not Allowed");
  }

  let user;
  try {
    user = await getAuthUser(db, req);
  } catch (error) {
    console.error("Admin route authentication failed", error?.code || error?.name || "UnknownError");
    res.writeHead(503, { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8" });
    return res.end(req.method === "HEAD" ? undefined : accessPage(
      "Admin temporarily unavailable",
      "The admin access check could not be completed. Try again shortly.",
      "Return to staff hub",
      "/studio-pm.html"
    ));
  }

  if (!user) {
    res.writeHead(401, { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8" });
    return res.end(req.method === "HEAD" ? undefined : accessPage(
      "Sign-in required",
      "Sign in with an OWNER or ADMIN account to access administration.",
      "Go to staff sign-in",
      "/studio-pm.html"
    ));
  }
  if (!hasPermission(user, "curriculum.manage")) {
    res.writeHead(403, { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8" });
    return res.end(req.method === "HEAD" ? undefined : accessPage(
      "Access denied",
      "This route is restricted to OWNER and ADMIN accounts.",
      "Return to staff hub",
      "/studio-pm.html"
    ));
  }

  res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8" });
  return res.end(req.method === "HEAD" ? undefined : ADMIN_PAGE);
}
