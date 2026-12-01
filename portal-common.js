export function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    credentials: "same-origin",
    ...options
  });
  let payload = {};
  try {
    payload = await res.json();
  } catch {
    payload = {};
  }
  if (!res.ok) {
    throw new Error(payload.error || `Request failed (${res.status})`);
  }
  return payload;
}

export function showToast(message, isError = false) {
  let el = document.querySelector("#portal-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "portal-toast";
    el.className = "toast-banner";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.toggle("error", Boolean(isError));
  el.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    el.hidden = true;
  }, 4200);
}

export async function getAuthContext() {
  try {
    const data = await api("/api/auth/me");
    return { user: data.user || null, demoEnabled: Boolean(data.demoEnabled) };
  } catch {
    return { user: null, demoEnabled: false };
  }
}

export async function getCurrentUser() {
  const ctx = await getAuthContext();
  return ctx.user;
}

export function renderAuthStrip(container, user, { allowedRoles = [], demoEnabled = false, onAuthChange }) {
  if (!container) return;
  const roleOk = user && (allowedRoles.length === 0 || allowedRoles.includes(user.role));

  const showDemoBtn = (role, label) =>
    demoEnabled && (allowedRoles.includes(role) || allowedRoles.length === 0)
      ? `<button type="button" class="btn-outline" data-demo-role="${esc(role)}">${esc(label)}</button>`
      : "";

  container.innerHTML = `
    <div class="auth-strip">
      <div class="auth-strip-info">
        ${
          user
            ? `<span class="role-pill">${esc(user.role)}</span>
               <strong>${esc(user.name)}</strong>
               <span style="opacity:.75">${esc(user.email)}</span>
               ${!roleOk && allowedRoles.length ? `<span class="role-pill coral">Requires ${esc(allowedRoles.join(" / "))}</span>` : ""}`
            : `<span class="role-pill muted">GUEST</span>
               <span>${demoEnabled ? "Sign in or select a demo account to interact with the studio database." : "Sign in with your account to access your workspace."}</span>`
        }
      </div>
      <div class="auth-strip-actions">
        ${showDemoBtn("CLIENT", "Demo Client")}
        ${showDemoBtn("STUDENT", "Demo Student")}
        ${showDemoBtn("INTERN", "Demo Intern")}
        ${showDemoBtn("MENTOR", "Demo Mentor")}
        ${showDemoBtn("PM", "Demo Studio PM")}
        ${showDemoBtn("ADMIN", "Demo Admin")}
        ${user ? `<button type="button" class="btn-coral" id="portal-logout-btn">Sign out</button>` : ""}
      </div>
    </div>
  `;

  container.querySelectorAll("[data-demo-role]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        const res = await api("/api/auth/demo", {
          method: "POST",
          body: JSON.stringify({ role: btn.dataset.demoRole })
        });
        showToast(`Signed in as ${res.user.name} (${res.user.role}).`);
        onAuthChange?.(res.user);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  const logoutBtn = container.querySelector("#portal-logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await api("/api/auth/logout", { method: "POST" });
      showToast("Signed out.");
      onAuthChange?.(null);
    });
  }
}

export function renderAuthForms(container, { defaultRole = "STUDENT", onAuthChange }) {
  if (!container) return;
  container.innerHTML = `
    <div class="auth-panel">
      <div class="portal-card">
        <h3>Sign in</h3>
        <p class="muted-note">Access your dashboard, submissions, and studio updates.</p>
        <form class="portal-form" id="portal-login-form">
          <div class="portal-field"><label for="login-email">Email</label><input id="login-email" name="email" type="email" required /></div>
          <div class="portal-field"><label for="login-pass">Password</label><input id="login-pass" name="password" type="password" required /></div>
          <button class="btn-dark" type="submit">Sign in &rarr;</button>
        </form>
      </div>
      <div class="portal-card-dark">
        <h3>Create account</h3>
        <p class="muted-note" style="color:#c0c8c0">Register as a Client (Division A) or Student (Division B).</p>
        <form class="portal-form" id="portal-register-form">
          <div class="portal-form-row">
            <div class="portal-field"><label for="reg-name">Full name</label><input id="reg-name" name="name" type="text" required /></div>
            <div class="portal-field"><label for="reg-role">Account type</label>
              <select id="reg-role" name="role">
                <option value="STUDENT" ${defaultRole === "STUDENT" ? "selected" : ""}>Student / Learner</option>
                <option value="CLIENT" ${defaultRole === "CLIENT" ? "selected" : ""}>Client / Brand</option>
              </select>
            </div>
          </div>
          <div class="portal-form-row">
            <div class="portal-field"><label for="reg-email">Email</label><input id="reg-email" name="email" type="email" required /></div>
            <div class="portal-field"><label for="reg-pass">Password (min 6)</label><input id="reg-pass" name="password" type="password" minlength="6" required /></div>
          </div>
          <div class="portal-field"><label for="reg-skills">Skills (comma-separated, optional)</label><input id="reg-skills" name="skills" type="text" placeholder="Video Editing, Photography, Meta Ads" /></div>
          <button class="btn-acid" type="submit">Create account &rarr;</button>
        </form>
      </div>
    </div>
  `;

  container.querySelector("#portal-login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") })
      });
      showToast(`Welcome back, ${res.user.name}.`);
      onAuthChange?.(res.user);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  container.querySelector("#portal-register-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const skills = String(fd.get("skills") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const res = await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: fd.get("name"),
          email: fd.get("email"),
          password: fd.get("password"),
          role: fd.get("role"),
          skills
        })
      });
      showToast(`Account created for ${res.user.name}.`);
      onAuthChange?.(res.user);
    } catch (err) {
      showToast(err.message, true);
    }
  });
}
