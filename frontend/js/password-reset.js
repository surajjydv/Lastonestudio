import { api, getAuthContext, getRoleHome, showToast } from "./portal-common.js";

const EMAIL_KEY = "los_reset_email";
const CODE_KEY = "los_reset_code";
const step = document.body.dataset.resetStep || "";
const statusEl = document.querySelector("#reset-status");

getAuthContext().then(({ user }) => {
  if (user) {
    window.location.replace(getRoleHome(user.role).href);
  }
});

function setStatus(message, isError = false) {
  if (!statusEl) return;
  statusEl.hidden = false;
  statusEl.classList.toggle("is-error", isError);
  statusEl.classList.toggle("is-success", !isError);
  statusEl.textContent = message;
}

if (step === "forgot") {
  const form = document.querySelector("#forgot-password-form");
  const emailInput = document.querySelector("#fp-email");
  const saved = sessionStorage.getItem(EMAIL_KEY);
  if (saved && emailInput) emailInput.value = saved;

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = String(emailInput?.value || "").trim().toLowerCase();
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await api("/api/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email })
      });
      sessionStorage.setItem(EMAIL_KEY, email);
      sessionStorage.removeItem(CODE_KEY);
      showToast("If the account exists, a reset code has been emailed.");
      window.location.assign("/reset-password");
    } catch (err) {
      setStatus(err.message || "Unable to send reset code right now.", true);
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

if (step === "code") {
  const form = document.querySelector("#reset-code-form");
  const missingEl = document.querySelector("#reset-missing-email");
  const emailInput = document.querySelector("#rc-email");
  const codeInput = document.querySelector("#rc-code");
  const resendBtn = document.querySelector("#resend-code-btn");
  const email = sessionStorage.getItem(EMAIL_KEY) || "";

  if (!email) {
    if (form) form.hidden = true;
    if (missingEl) missingEl.hidden = false;
  } else {
    if (emailInput) emailInput.value = email;
    const savedCode = sessionStorage.getItem(CODE_KEY);
    if (savedCode && codeInput) codeInput.value = savedCode;
    codeInput?.focus();
  }

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const code = String(codeInput?.value || "").trim();
    if (!/^[0-9]{6}$/.test(code)) {
      setStatus("Enter the 6-digit numeric reset code.", true);
      codeInput?.focus();
      return;
    }
    sessionStorage.setItem(CODE_KEY, code);
    window.location.assign("/new-password");
  });

  resendBtn?.addEventListener("click", async () => {
    if (!email) return;
    resendBtn.disabled = true;
    try {
      await api("/api/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email })
      });
      setStatus("A fresh reset code has been requested if the account exists.");
    } catch (err) {
      setStatus(err.message || "Unable to resend code right now.", true);
    } finally {
      window.setTimeout(() => { resendBtn.disabled = false; }, 15000);
    }
  });
}

if (step === "new") {
  const form = document.querySelector("#new-password-form");
  const missingEl = document.querySelector("#reset-missing-state");
  const passwordInput = document.querySelector("#np-password");
  const confirmInput = document.querySelector("#np-confirm");
  const email = sessionStorage.getItem(EMAIL_KEY) || "";
  const code = sessionStorage.getItem(CODE_KEY) || "";

  if (!email || !/^[0-9]{6}$/.test(code)) {
    if (form) form.hidden = true;
    if (missingEl) missingEl.hidden = false;
  } else {
    passwordInput?.focus();
  }

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = String(passwordInput?.value || "");
    const confirm = String(confirmInput?.value || "");
    if (password.length < 8) {
      setStatus("Password must be at least 8 characters.", true);
      passwordInput?.focus();
      return;
    }
    if (password !== confirm) {
      setStatus("Passwords do not match.", true);
      confirmInput?.focus();
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await api("/api/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ email, code, password })
      });
      sessionStorage.removeItem(EMAIL_KEY);
      sessionStorage.removeItem(CODE_KEY);
      setStatus("Password updated! Redirecting to sign in...");
      form.reset();
      window.setTimeout(() => { window.location.assign("/login"); }, 1400);
    } catch (err) {
      if (String(err.message || "").toLowerCase().includes("code")) {
        sessionStorage.removeItem(CODE_KEY);
      }
      setStatus(err.message || "Unable to update password.", true);
      if (btn) btn.disabled = false;
    }
  });
}
