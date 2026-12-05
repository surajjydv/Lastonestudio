import { esc, getAuthContext, renderAuthForms, renderAuthStrip } from "./portal-common.js";

let currentUser = null;
let demoEnabled = false;

function getRoleDestination(role) {
  if (role === "CLIENT") return { href: "client-portal.html", label: "Open Client Portal" };
  if (["OWNER", "ADMIN", "PM", "MENTOR"].includes(role)) {
    return { href: "studio-pm.html", label: "Open Studio PM Hub" };
  }
  return { href: "student-portal.html", label: "Open Student & Intern Portal" };
}

function getSafeRedirectTarget() {
  const raw = new URLSearchParams(window.location.search).get("redirect") || "";
  if (!raw || raw.startsWith("http") || raw.startsWith("//") || raw.includes("..")) return "";
  return /^[a-z0-9\-]+\.html$/i.test(raw) ? raw : "";
}

async function init() {
  const ctx = await getAuthContext();
  currentUser = ctx.user;
  demoEnabled = ctx.demoEnabled;
  render();
}

function render(redirectOnSuccess = false) {
  renderAuthStrip(document.querySelector("#auth-strip-mount"), currentUser, {
    allowedRoles: [],
    demoEnabled,
    onAuthChange: (user) => {
      currentUser = user;
      render(Boolean(user));
    }
  });

  const formsMount = document.querySelector("#auth-forms-mount");
  const signedInMount = document.querySelector("#signed-in-mount");

  if (!currentUser) {
    signedInMount.innerHTML = "";
    renderAuthForms(formsMount, {
      defaultRole: "CLIENT",
      onAuthChange: (user) => {
        currentUser = user;
        render(true);
      }
    });
    return;
  }

  const dest = getRoleDestination(currentUser.role);
  const safeRedirect = getSafeRedirectTarget();
  if (redirectOnSuccess) {
    window.location.assign(safeRedirect || dest.href);
    return;
  }

  formsMount.innerHTML = "";
  signedInMount.innerHTML = `
    <div class="portal-card">
      <span class="role-pill">${esc(currentUser.role)}</span>
      <h2 style="margin:12px 0 8px;font:600 26px/1.2 var(--display)">Signed in as ${esc(currentUser.name)}</h2>
      <p class="muted-note">${esc(currentUser.email)}</p>
      <div class="inline-actions" style="margin-top:20px">
        <a class="btn-acid" href="${esc(safeRedirect || dest.href)}">${esc(dest.label)} &rarr;</a>
        <a class="btn-outline-dark" href="academy.html">Browse Academy</a>
        <a class="btn-outline-dark" href="start-project.html">Start a Project</a>
      </div>
    </div>
  `;
}

init();
