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
      !/^\/(?:[a-z0-9-]+(?:\.html)?)?$/i.test(target.pathname) ||
      /^\/(?:admin|google[a-z0-9]+\.html)$/i.test(target.pathname)
    ) return "";
    const cleanPath = target.pathname.toLowerCase() === "/index.html"
      ? "/"
      : target.pathname.replace(/\.html$/i, "") || "/";
    return `${cleanPath}${target.search}${target.hash}`;
  } catch {
    return "";
  }
}

const safeRedirectTarget = getSafeRedirectTarget();
const defaultRole = ["CLIENT", "STUDENT"].includes(loginParams.get("role"))
  ? loginParams.get("role")
  : /^\/?(internships|academy)(?:\.html)?(?:$|[?#])/i.test(safeRedirectTarget)
    ? "STUDENT"
    : "CLIENT";

function getRoleDestination(role) {
  if (role === "CLIENT") return { href: "/client-portal", label: "Open Client Portal" };
  if (role === "OWNER") return { href: "/admin-dashboard", label: "Open Admin Dashboard" };
  if (["ADMIN", "PM", "MENTOR"].includes(role)) {
    return { href: "/studio-pm", label: "Open Studio PM Hub" };
  }
  return { href: "/student-portal", label: "Open Student & Intern Portal" };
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
    const showRolePicker = !loginParams.get("role") && !safeRedirectTarget;
    let rolePicker = null;
    if (showRolePicker) {
      rolePicker = document.createElement("div");
      rolePicker.className = "auth-role-picker";
      rolePicker.setAttribute("role", "group");
      rolePicker.setAttribute("aria-label", "Choose account type for new sign-ins");
      rolePicker.innerHTML = `
        <button type="button" data-auth-role="CLIENT" aria-pressed="${defaultRole === "CLIENT"}">Client / Brand</button>
        <button type="button" data-auth-role="STUDENT" aria-pressed="${defaultRole === "STUDENT"}">Student / Learner</button>
      `;
    }
    const divider = document.createElement("div");
    divider.className = "auth-divider";
    divider.innerHTML = `<span>or</span>`;
    const emailToggleBtn = document.createElement("button");
    emailToggleBtn.type = "button";
    emailToggleBtn.id = "auth-email-toggle-btn";
    emailToggleBtn.className = "auth-email-toggle-btn";
    emailToggleBtn.textContent = "Continue with email";
    emailToggleBtn.setAttribute("aria-expanded", "false");
    emailToggleBtn.setAttribute("aria-controls", "otp-login-panel");

    const otpPanel = document.createElement("div");
    otpPanel.id = "otp-login-panel";
    otpPanel.className = "otp-login-panel";
    otpPanel.hidden = true;
    otpPanel.innerHTML = `
      <form class="portal-form" id="otp-request-form">
        <div class="portal-field">
          <label for="otp-login-email">Email</label>
          <input id="otp-login-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required />
        </div>
        <div class="portal-field">
          <label for="otp-login-role">Account type (for new users)</label>
          <select id="otp-login-role" name="role">
            <option value="STUDENT" ${defaultRole === "STUDENT" ? "selected" : ""}>Student / Learner</option>
            <option value="CLIENT" ${defaultRole === "CLIENT" ? "selected" : ""}>Client / Brand</option>
          </select>
        </div>
        <button class="btn-dark" type="submit">Send sign-in code</button>
      </form>
      <form class="portal-form" id="otp-verify-form" hidden>
        <div class="portal-field">
          <label for="otp-verify-email">Email</label>
          <input id="otp-verify-email" name="email" type="email" readonly />
        </div>
        <div class="portal-field">
          <label for="otp-verify-code">6-digit sign-in code</label>
          <input id="otp-verify-code" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="000000" required />
        </div>
        <button class="btn-dark" type="submit">Verify &amp; sign in</button>
        <div class="otp-login-actions">
          <button type="button" id="otp-resend-btn">Resend code</button>
          <button type="button" id="otp-change-email-btn">Change email</button>
        </div>
      </form>
      <p class="reset-status" id="otp-login-status" role="status" aria-live="polite" hidden></p>
      <button type="button" class="auth-password-fallback-btn" id="auth-password-fallback-btn">Sign in with password instead</button>
    `;

    loginForm.hidden = true;
    if (rolePicker) loginForm.before(rolePicker);
    loginForm.before(googleButton, divider, emailToggleBtn, otpPanel);

    const otpReqForm = otpPanel.querySelector("#otp-request-form");
    const otpVerifyForm = otpPanel.querySelector("#otp-verify-form");
    const otpStatus = otpPanel.querySelector("#otp-login-status");
    const otpEmailInput = otpPanel.querySelector("#otp-login-email");
    const otpRoleSelect = otpPanel.querySelector("#otp-login-role");
    const otpVerifyEmail = otpPanel.querySelector("#otp-verify-email");
    const otpCodeInput = otpPanel.querySelector("#otp-verify-code");
    const otpResendBtn = otpPanel.querySelector("#otp-resend-btn");
    const otpChangeBtn = otpPanel.querySelector("#otp-change-email-btn");
    const pwdToggleBtn = otpPanel.querySelector("#auth-password-fallback-btn");
    const regRoleSelect = registerCard.querySelector("#reg-role");

    if (rolePicker) {
      const syncRoleSelection = (nextRole) => {
        const normalized = nextRole === "CLIENT" ? "CLIENT" : "STUDENT";
        googleButton.dataset.role = normalized;
        if (otpRoleSelect) otpRoleSelect.value = normalized;
        if (regRoleSelect) regRoleSelect.value = normalized;
        rolePicker.querySelectorAll("[data-auth-role]").forEach((btn) => {
          btn.setAttribute("aria-pressed", String(btn.dataset.authRole === normalized));
        });
      };
      rolePicker.querySelectorAll("[data-auth-role]").forEach((btn) => {
        btn.addEventListener("click", () => syncRoleSelection(btn.dataset.authRole));
      });
      syncRoleSelection(defaultRole);
    }

    function setOtpStatus(message, isError = false) {
      otpStatus.hidden = false;
      otpStatus.classList.toggle("is-error", isError);
      otpStatus.classList.toggle("is-success", !isError);
      otpStatus.textContent = message;
    }

    emailToggleBtn.addEventListener("click", () => {
      otpPanel.hidden = false;
      loginForm.hidden = true;
      emailToggleBtn.setAttribute("aria-expanded", "true");
      emailToggleBtn.hidden = true;
      divider.innerHTML = `<span>Continue with email OTP</span>`;
      otpEmailInput.focus();
    });

    otpReqForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = String(otpEmailInput.value || "").trim().toLowerCase();
      const role = otpRoleSelect.value === "CLIENT" ? "CLIENT" : "STUDENT";
      const btn = otpReqForm.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      try {
        await api("/api/auth/otp/request", {
          method: "POST",
          body: JSON.stringify({ email, role })
        });
        otpVerifyEmail.value = email;
        otpReqForm.hidden = true;
        otpVerifyForm.hidden = false;
        setOtpStatus("A 6-digit sign-in code has been emailed. Check your inbox (and spam).");
        otpCodeInput.focus();
      } catch (err) {
        setOtpStatus(err.message || "Unable to send sign-in code.", true);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    otpVerifyForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = String(otpVerifyEmail.value || "").trim().toLowerCase();
      const code = String(otpCodeInput.value || "").trim();
      const btn = otpVerifyForm.querySelector('button[type="submit"]');
      if (!/^\d{6}$/.test(code)) {
        setOtpStatus("Enter the 6-digit numeric code.", true);
        otpCodeInput.focus();
        return;
      }
      if (btn) btn.disabled = true;
      try {
        const res = await api("/api/auth/otp/verify", {
          method: "POST",
          body: JSON.stringify({ email, code })
        });
        currentUser = res.user;
        showToast(`Welcome, ${res.user.name}.`);
        render(true);
      } catch (err) {
        setOtpStatus(err.message || "Sign-in code is invalid or expired.", true);
        if (btn) btn.disabled = false;
      }
    });

    otpResendBtn.addEventListener("click", async () => {
      const email = String(otpVerifyEmail.value || "").trim().toLowerCase();
      const role = otpRoleSelect.value === "CLIENT" ? "CLIENT" : "STUDENT";
      if (!email) return;
      otpResendBtn.disabled = true;
      try {
        await api("/api/auth/otp/request", {
          method: "POST",
          body: JSON.stringify({ email, role })
        });
        setOtpStatus("A fresh sign-in code has been sent.");
      } catch (err) {
        setOtpStatus(err.message || "Unable to resend code right now.", true);
      } finally {
        window.setTimeout(() => { otpResendBtn.disabled = false; }, 15000);
      }
    });

    otpChangeBtn.addEventListener("click", () => {
      otpVerifyForm.hidden = true;
      otpReqForm.hidden = false;
      otpCodeInput.value = "";
      otpStatus.hidden = true;
      otpEmailInput.focus();
    });

    pwdToggleBtn.addEventListener("click", () => {
      const showingPassword = !loginForm.hidden;
      loginForm.hidden = showingPassword;
      otpReqForm.hidden = !showingPassword;
      otpVerifyForm.hidden = true;
      otpStatus.hidden = true;
      pwdToggleBtn.textContent = showingPassword
        ? "Sign in with password instead"
        : "Use email OTP code instead";
      divider.innerHTML = showingPassword
        ? `<span>Continue with email OTP</span>`
        : `<span>Sign in with password</span>`;
      if (!showingPassword) loginForm.querySelector("#login-email")?.focus();
      else otpEmailInput.focus();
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
    const learnerFlow = /^\/?(internships|academy)(?:\.html)?(?:$|[?#])/i.test(safeRedirectTarget);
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
  const isStaff = ["OWNER", "ADMIN", "PM", "MENTOR"].includes(currentUser.role);
  const secondaryLinks = currentUser.role === "CLIENT"
    ? `<a class="btn-outline-dark" href="/start-project">Start a Project</a>`
    : isStaff
      ? (currentUser.role === "OWNER" ? `<a class="btn-outline-dark" href="/studio-pm">Studio PM Hub</a>` : "")
      : `<a class="btn-outline-dark" href="/academy">Browse Academy</a>
         <a class="btn-outline-dark" href="/internships">Internships</a>`;
  signedInMount.innerHTML = `
    <div class="portal-card auth-signed-in-card">
      <div class="auth-signed-in-head">
        <span class="role-pill">${esc(currentUser.role)}</span>
        <span class="muted-note">Signed in</span>
      </div>
      <h2>${esc(currentUser.name)}</h2>
      <p class="muted-note">${esc(currentUser.email)}</p>
      <div class="auth-signed-in-actions">
        <a class="btn-dark" href="${esc(safeRedirect || dest.href)}">${esc(dest.label)}</a>
        ${secondaryLinks}
        <button type="button" class="btn-outline-dark" id="auth-sign-out">Sign out</button>
      </div>
    </div>
  `;
  bindSignOut(signedInMount.querySelector("#auth-sign-out"));
}

init();
