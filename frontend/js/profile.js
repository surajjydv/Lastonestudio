import { api, esc, getAuthContext, getRoleHome, renderAuthStrip, safeHttpUrl, showToast } from "./portal-common.js";

let currentUser = null;
let demoEnabled = false;
const mount = document.querySelector("#profile-mount");
const authStripMount = document.querySelector("#auth-strip-mount");

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDate(iso) {
  const parsed = Date.parse(iso || "");
  if (!Number.isFinite(parsed)) return "—";
  return new Date(parsed).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function getStatCards(role, stats = {}) {
  if (role === "CLIENT") {
    return [
      { label: "Enquiries", value: stats.enquiries ?? 0 },
      { label: "Projects", value: stats.projects ?? 0 }
    ];
  }
  if (["STUDENT", "INTERN", "PROFESSIONAL"].includes(role)) {
    return [
      { label: "Courses", value: stats.enrollments ?? 0 },
      { label: "Applications", value: stats.applications ?? 0 },
      { label: "Assigned Tasks", value: stats.tasks ?? 0 }
    ];
  }
  if (role === "MENTOR") {
    return [
      { label: "Assigned Projects", value: stats.projects ?? 0 },
      { label: "Pending QA Reviews", value: stats.pendingReviews ?? 0 }
    ];
  }
  return [
    { label: "Total Projects", value: stats.projects ?? 0 },
    { label: "Open Enquiries", value: stats.openEnquiries ?? 0 }
  ];
}

function getSecondaryAction(role) {
  if (role === "CLIENT") return { href: "/start-project", label: "Start a Project" };
  if (role === "OWNER") return { href: "/studio-pm", label: "Studio PM Hub" };
  if (["ADMIN", "PM", "MENTOR"].includes(role)) return null;
  return { href: "/academy", label: "Browse Academy" };
}

function setFormStatus(el, message, isError = false) {
  if (!el) return;
  el.hidden = false;
  el.classList.toggle("is-error", isError);
  el.classList.toggle("is-success", !isError);
  el.textContent = message;
}

async function render() {
  renderAuthStrip(authStripMount, currentUser, {
    allowedRoles: [],
    demoEnabled,
    onAuthChange: (user) => {
      currentUser = user;
      if (!user) {
        window.location.replace("/login?redirect=profile");
        return;
      }
      render();
    }
  });

  if (!currentUser) {
    window.location.replace("/login?redirect=profile");
    return;
  }

  mount.setAttribute("aria-busy", "true");
  mount.innerHTML = `<div class="portal-card portal-loading" role="status">Loading your profile&hellip;</div>`;
  try {
    const { profile, stats } = await api("/api/profile");
    const home = getRoleHome(profile.role);
    const secondary = getSecondaryAction(profile.role);
    const statCards = getStatCards(profile.role, stats);
    const portfolioHref = safeHttpUrl(profile.portfolioUrl);
    const isClient = profile.role === "CLIENT";

    mount.innerHTML = `
      <section class="portal-card profile-summary-card" aria-label="Account summary">
        <div class="profile-identity">
          <div class="profile-avatar" aria-hidden="true">${esc(getInitials(profile.name))}</div>
          <div class="profile-identity-meta">
            <h2>${esc(profile.name)}</h2>
            <p>${esc(profile.email)}</p>
            <div class="profile-badges">
              <span class="role-pill">${esc(profile.role)}</span>
              ${profile.emailVerified ? `<span class="status-badge acid">Verified</span>` : `<span class="status-badge">Unverified</span>`}
              ${profile.googleLinked ? `<span class="status-badge">Google linked</span>` : ""}
            </div>
          </div>
        </div>
        <div class="profile-quick-actions">
          <a class="btn-dark" href="${esc(home.href)}">${esc(home.label)}</a>
          ${secondary ? `<a class="btn-outline-dark" href="${esc(secondary.href)}">${esc(secondary.label)}</a>` : ""}
        </div>
      </section>

      <section class="profile-stats-grid" aria-label="Activity summary">
        ${statCards.map((item) => `
          <div class="kpi-box">
            <span>${esc(item.label)}</span>
            <strong>${item.value}</strong>
          </div>
        `).join("")}
      </section>

      <div class="profile-grid">
        <section class="portal-card profile-card" aria-labelledby="profile-details-title">
          <h3 id="profile-details-title">Profile details</h3>
          <p class="profile-card-sub">Keep your studio profile accurate so our team can coordinate projects, courses, and assignments smoothly.</p>
          <form class="portal-form" id="profile-details-form">
            <div class="portal-form-row">
              <div class="portal-field">
                <label for="profile-name">Full name</label>
                <input id="profile-name" name="name" type="text" minlength="2" maxlength="120" value="${esc(profile.name)}" required />
              </div>
              <div class="portal-field">
                <label for="profile-email">Email (read-only)</label>
                <input id="profile-email" type="email" value="${esc(profile.email)}" readonly />
              </div>
            </div>

            <div class="portal-form-row">
              <div class="portal-field">
                <label for="profile-portfolio">${isClient ? "Website / Social URL (optional)" : "Portfolio URL (optional)"}</label>
                <input id="profile-portfolio" name="portfolioUrl" type="url" maxlength="500" value="${esc(profile.portfolioUrl)}" placeholder="https://..." />
              </div>
              <div class="portal-field">
                <label for="profile-availability">Weekly availability (hours)</label>
                <input id="profile-availability" name="availabilityHours" type="number" min="0" max="168" step="1" value="${esc(profile.availabilityHours)}" required />
              </div>
            </div>

            <div class="portal-field">
              <label for="profile-skills">${isClient ? "Focus areas / interests (comma-separated)" : "Skills (comma-separated, max 20)"}</label>
              <input id="profile-skills" name="skills" type="text" value="${esc((profile.skills || []).join(", "))}" placeholder="Video Editing, Photography, Meta Ads" />
              ${profile.skills?.length ? `
                <div class="profile-skills-preview" aria-label="Saved skills">
                  ${profile.skills.map((skill) => `<span class="profile-skill-chip">${esc(skill)}</span>`).join("")}
                </div>
              ` : ""}
            </div>

            ${portfolioHref ? `<p class="muted-note" style="margin:0">Current link: <a href="${esc(portfolioHref)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700">${esc(profile.portfolioUrl)}</a></p>` : ""}

            <p class="profile-status" id="profile-save-status" role="status" aria-live="polite" hidden></p>
            <div class="inline-actions" style="margin-top:4px">
              <button class="btn-dark" type="submit">Save changes</button>
            </div>
          </form>
        </section>

        <section class="portal-card profile-card" aria-labelledby="profile-security-title">
          <h3 id="profile-security-title">Account &amp; security</h3>
          <p class="profile-card-sub">${profile.hasPassword ? "Update your password to keep your account secure. Other signed-in sessions will be signed out." : "You currently sign in with Google or Email OTP. You can optionally set a password below."}</p>

          <div class="profile-meta-list">
            <div class="profile-meta-row"><span>Role</span><strong>${esc(profile.role)}</strong></div>
            <div class="profile-meta-row"><span>Member since</span><strong>${esc(formatDate(profile.createdAt))}</strong></div>
            <div class="profile-meta-row"><span>Google sign-in</span><strong>${profile.googleLinked ? "Connected" : "Not linked"}</strong></div>
            <div class="profile-meta-row"><span>Password</span><strong>${profile.hasPassword ? "Set" : "Not set (OTP / Google)"}</strong></div>
          </div>

          <form class="portal-form" id="profile-password-form">
            ${profile.hasPassword ? `
              <div class="portal-field">
                <label for="current-password">Current password</label>
                <input id="current-password" name="currentPassword" type="password" autocomplete="current-password" required />
              </div>
            ` : ""}
            <div class="portal-field">
              <label for="new-password">${profile.hasPassword ? "New password (min 8)" : "Set password (min 8)"}</label>
              <input id="new-password" name="newPassword" type="password" minlength="8" maxlength="200" autocomplete="new-password" required />
            </div>
            <div class="portal-field">
              <label for="confirm-password">Confirm password</label>
              <input id="confirm-password" name="confirmPassword" type="password" minlength="8" maxlength="200" autocomplete="new-password" required />
            </div>
            <p class="profile-status" id="password-save-status" role="status" aria-live="polite" hidden></p>
            <div class="inline-actions" style="margin-top:4px">
              <button class="btn-outline-dark" type="submit">${profile.hasPassword ? "Update password" : "Set password"}</button>
            </div>
          </form>
        </section>
      </div>
    `;

    const detailsForm = mount.querySelector("#profile-details-form");
    const detailsStatus = mount.querySelector("#profile-save-status");
    detailsForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = detailsForm.querySelector('button[type="submit"]');
      const fd = new FormData(detailsForm);
      const name = String(fd.get("name") || "").trim();
      const portfolioUrl = String(fd.get("portfolioUrl") || "").trim();
      const availabilityHours = Number(fd.get("availabilityHours"));
      const skills = String(fd.get("skills") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      if (name.length < 2) {
        setFormStatus(detailsStatus, "Name must be at least 2 characters.", true);
        return;
      }
      if (portfolioUrl && !safeHttpUrl(portfolioUrl)) {
        setFormStatus(detailsStatus, "Portfolio URL must start with http:// or https://.", true);
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await api("/api/profile", {
          method: "PATCH",
          body: JSON.stringify({ name, portfolioUrl, availabilityHours, skills })
        });
        currentUser = {
          ...currentUser,
          name: res.profile.name,
          skills: res.profile.skills,
          availabilityHours: res.profile.availabilityHours,
          portfolioUrl: res.profile.portfolioUrl
        };
        showToast("Profile updated.");
        await render();
      } catch (err) {
        setFormStatus(detailsStatus, err.message || "Unable to save profile.", true);
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    const passwordForm = mount.querySelector("#profile-password-form");
    const passwordStatus = mount.querySelector("#password-save-status");
    passwordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = passwordForm.querySelector('button[type="submit"]');
      const fd = new FormData(passwordForm);
      const currentPassword = String(fd.get("currentPassword") || "");
      const newPassword = String(fd.get("newPassword") || "");
      const confirmPassword = String(fd.get("confirmPassword") || "");

      if (newPassword !== confirmPassword) {
        setFormStatus(passwordStatus, "Passwords do not match.", true);
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      try {
        await api("/api/profile/password", {
          method: "POST",
          body: JSON.stringify({ currentPassword, newPassword })
        });
        showToast(profile.hasPassword ? "Password updated." : "Password set.");
        await render();
      } catch (err) {
        setFormStatus(passwordStatus, err.message || "Unable to update password.", true);
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  } catch (err) {
    const authExpired = err.status === 401;
    if (authExpired) {
      window.location.replace("/login?redirect=profile");
      return;
    }
    mount.innerHTML = `<div class="portal-card portal-error-state" role="alert"><p>${esc(err.message)}</p><div class="inline-actions"><button type="button" class="btn-outline-dark" data-profile-retry>Retry</button></div></div>`;
    mount.querySelector("[data-profile-retry]")?.addEventListener("click", render);
  } finally {
    mount.setAttribute("aria-busy", "false");
  }
}

async function init() {
  const ctx = await getAuthContext();
  currentUser = ctx.user;
  demoEnabled = ctx.demoEnabled;
  await render();
}

init();
