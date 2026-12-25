import { api, esc, getAuthContext, renderAuthForms, showToast } from "./portal-common.js";

let currentUser = null;
const loginParams = new URLSearchParams(window.location.search);
const forceAccountSwitch = loginParams.get("switch") === "1";

function getSafeRedirectTarget() {
  const raw = loginParams.get("redirect") || "";
  if (!raw) return "";
  try {
    const target = new URL(raw, window.location.origin);
    if (
      target.origin !== window.location.origin ||
      target.username ||
      target.password ||
      !/^\/[a-z0-9-]+\.html$/i.test(target.pathname)
    ) return "";
    return `${target.pathname.slice(1)}${target.search}${target.hash}`;
  } catch {
    return "";
  }
}

const safeRedirectTarget = getSafeRedirectTarget();
const defaultRole = ["CLIENT", "STUDENT"].includes(loginParams.get("role"))
  ? loginParams.get("role")
  : /^(internships|academy)\.html/i.test(safeRedirectTarget)
    ? "STUDENT"
    : "CLIENT";

function getRoleDestination(role) {
  if (role === "CLIENT") return { href: "client-portal.html", label: "Open Client Portal" };
  if (role === "OWNER") return { href: "admin-dashboard.html", label: "Open Admin Dashboard" };
  if (["ADMIN", "PM", "MENTOR"].includes(role)) {
    return { href: "studio-pm.html", label: "Open Studio PM Hub" };
  }
  return { href: "student-portal.html", label: "Open Student & Intern Portal" };
}

function bindSignOut(button) {
  button?.addEventListener("click", async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
      currentUser = null;
      showToast("Signed out.");
      render();
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

function configureSingleAuthPanel(container, account = null) {
  const panel = container.querySelector(".auth-panel");
  const signInCard = panel?.querySelector(".portal-card");
  const registerCard = panel?.querySelector(".portal-card-dark");
  if (!panel || !signInCard || !registerCard) return;

  panel.classList.add("auth-panel-single");
  registerCard.classList.remove("portal-card-dark");
  registerCard.classList.add("portal-card");
  registerCard.querySelector(".muted-note")?.removeAttribute("style");

  signInCard.id = "auth-sign-in-panel";
  registerCard.id = "auth-create-account-panel";
  registerCard.querySelector(".muted-note").textContent =
    "Create a client or learner account to continue.";

  const toCreateWrap = document.createElement("p");
  toCreateWrap.className = "auth-mode-switch";
  toCreateWrap.innerHTML = `New to Last One Studio? <button type="button" id="auth-show-create-btn">Create account</button>`;
  signInCard.append(toCreateWrap);

  const toSignInWrap = document.createElement("p");
  toSignInWrap.className = "auth-mode-switch";
  toSignInWrap.innerHTML = `Already have an account? <button type="button" id="auth-show-signin-btn">Sign in</button>`;
  registerCard.append(toSignInWrap);

  const googleButton = panel.querySelector("#google-sign-in-btn");
  const loginForm = signInCard.querySelector("#portal-login-form");
  googleButton.classList.add("auth-google-button");
  googleButton.insertAdjacentHTML("afterbegin", `
    <svg aria-hidden="true" focusable="false" viewBox="0 0 48 48">
      <path fill="#4285F4" d="M43.6 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11c-.5 2.7-2 5-4.3 6.5v5.3h7c4.1-3.8 6.4-9.3 6.4-15.8z"/>
      <path fill="#34A853" d="M24 44c5.9 0 10.8-2 14.4-5.3l-7-5.3c-1.9 1.3-4.4 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-8.9H4.6v5.5C8.2 39.3 15.5 44 24 44z"/>
      <path fill="#FBBC05" d="M11.8 26.6c-.4-1.3-.7-2.7-.7-4.1s.2-2.8.7-4.1v-5.5H4.6C3.1 15.8 2.2 19.1 2.2 22.5s.9 6.7 2.4 9.6l7.2-5.5z"/>
      <path fill="#EA4335" d="M24 9.5c3.2 0 6 1.1 8.2 3.2l6.2-6.2C34.8 3.1 29.9 1 24 1 15.5 1 8.2 5.7 4.6 12.9l7.2 5.5c1.7-5.1 6.5-8.9 12.2-8.9z"/>
    </svg>
  `);
  if (loginForm) {
    const divider = document.createElement("div");
    divider.className = "auth-divider";
    divider.innerHTML = `<span>or</span>`;
    const emailToggleBtn = document.createElement("button");
    emailToggleBtn.type = "button";
    emailToggleBtn.id = "auth-email-toggle-btn";
    emailToggleBtn.className = "auth-email-toggle-btn";
    emailToggleBtn.textContent = "Continue with email";
    emailToggleBtn.setAttribute("aria-expanded", "false");
    emailToggleBtn.setAttribute("aria-controls", "portal-login-form");
    loginForm.hidden = true;
    loginForm.before(googleButton, divider, emailToggleBtn);
    emailToggleBtn.addEventListener("click", () => {
      loginForm.hidden = false;
      emailToggleBtn.setAttribute("aria-expanded", "true");
      emailToggleBtn.hidden = true;
      divider.innerHTML = `<span>Continue with email</span>`;
      loginForm.querySelector("#login-email")?.focus();
    });
  }

  const accountNote = account ? document.createElement("div") : null;
  if (accountNote) {
    accountNote.className = "auth-account-note";
    accountNote.innerHTML = `
      <span>Currently signed in as <strong>${esc(account.name)}</strong> (${esc(account.email)})</span>
      <button type="button" class="btn-outline-dark" id="auth-switch-sign-out">Sign out</button>
    `;
    panel.prepend(accountNote);
    bindSignOut(accountNote.querySelector("#auth-switch-sign-out"));
  }

  function setMode(mode) {
    const showSignIn = mode === "sign-in";
    signInCard.hidden = !showSignIn;
    registerCard.hidden = showSignIn;
  }

  toCreateWrap.querySelector("#auth-show-create-btn")?.addEventListener("click", () => setMode("create-account"));
  toSignInWrap.querySelector("#auth-show-signin-btn")?.addEventListener("click", () => setMode("sign-in"));
  setMode("sign-in");
}

async function init() {
  const ctx = await getAuthContext();
  currentUser = ctx.user;
  if (currentUser && safeRedirectTarget && !forceAccountSwitch) {
    window.location.replace(safeRedirectTarget);
    return;
  }
  const title = document.querySelector("#page-title");
  const description = document.querySelector("#auth-context-description");
  if (safeRedirectTarget) {
    const learnerFlow = /^(internships|academy)\.html/i.test(safeRedirectTarget);
    if (title) title.textContent = "Sign in to continue";
    if (description) {
      description.textContent = learnerFlow
        ? "Sign in or create a learner account to continue with your application or enrollment."
        : "Sign in or create a client account to continue with your project enquiry.";
    }
  } else if (description) {
    description.textContent = "Sign in or create an account to access your studio services.";
  }
  render();
}

function render(redirectOnSuccess = false) {
  const formsMount = document.querySelector("#auth-forms-mount");
  const signedInMount = document.querySelector("#signed-in-mount");

  if (!currentUser) {
    signedInMount.innerHTML = "";
    renderAuthForms(formsMount, {
      defaultRole,
      googleReturnPath: safeRedirectTarget,
      onAuthChange: (user) => {
        currentUser = user;
        render(true);
      }
    });
    configureSingleAuthPanel(formsMount);
    return;
  }

  const dest = getRoleDestination(currentUser.role);
  const safeRedirect = safeRedirectTarget;
  if (redirectOnSuccess) {
    window.location.assign(safeRedirect || dest.href);
    return;
  }

  if (forceAccountSwitch) {
    renderAuthForms(formsMount, {
      defaultRole,
      googleReturnPath: safeRedirectTarget,
      onAuthChange: (user) => {
        currentUser = user;
        render(true);
      }
    });
    configureSingleAuthPanel(formsMount, currentUser);
    signedInMount.innerHTML = "";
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
        <button type="button" class="btn-outline-dark" id="auth-sign-out">Sign out</button>
      </div>
    </div>
  `;
  bindSignOut(signedInMount.querySelector("#auth-sign-out"));
}

init();
