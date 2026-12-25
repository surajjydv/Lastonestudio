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

export async function sendFormSubmitNotification(payload = {}, refCode = "") {
  const endpoint = "https://formsubmit.co/ajax/lastnestudiobusiness@gmail.com";
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      credentials: "omit",
      signal: controller.signal,
      body: JSON.stringify({
        _subject: `New Project Enquiry (${refCode || "LOS"}) — ${payload.projectType || "General"}`,
        _template: "table",
        _captcha: "false",
        Reference: refCode || "",
        Name: payload.fullName || "",
        Email: payload.email || "",
        Phone: payload.phone || "",
        Company: payload.company || "",
        "Project Type": payload.projectType || "",
        Package: payload.selectedPackage || "",
        Services: Array.isArray(payload.services) ? payload.services.join(", ") : "",
        Budget: payload.budget || "",
        Timeline: payload.timeline || "",
        References: Array.isArray(payload.references) ? payload.references.join(", ") : "",
        Brief: payload.description || ""
      })
    });
    return { ok: res.ok };
  } catch {
    return { ok: false };
  } finally {
    window.clearTimeout(timer);
  }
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
        ${user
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

export function renderAuthForms(container, { defaultRole = "STUDENT", googleReturnPath = "", onAuthChange }) {
  if (!container) return;
  container.innerHTML = `
    <div class="auth-panel">
      <div class="portal-card">
        <h3>Sign in</h3>
        <p class="muted-note">Access your dashboard, submissions, and studio updates.</p>
        <form class="portal-form" id="portal-login-form">
          <div class="portal-field"><label for="login-email">Email</label><input id="login-email" name="email" type="email" required /></div>
          <div class="portal-field"><label for="login-pass">Password</label><input id="login-pass" name="password" type="password" required /></div>
          <button type="button" class="btn-outline" id="forgot-password-btn">Forgot password?</button>
          <button class="btn-dark" type="submit">Sign in &rarr;</button>
        </form>
        <button type="button" class="btn-outline" id="google-sign-in-btn" data-role="${esc(defaultRole)}">Continue with Google</button>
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
            <div class="portal-field"><label for="reg-pass">Password (min 8)</label><input id="reg-pass" name="password" type="password" minlength="8" maxlength="200" required /></div>
          </div>
          <div class="portal-field"><label for="reg-skills">Skills (comma-separated, optional)</label><input id="reg-skills" name="skills" type="text" placeholder="Video Editing, Photography, Meta Ads" /></div>
          <button class="btn-acid" type="submit">Create account &rarr;</button>
        </form>
      </div>
    </div>
    <div class="portal-card" id="email-verification-panel" hidden>
      <h3>Verify your email</h3>
      <p class="muted-note">Enter the 6-digit code sent to your email address.</p>
      <form class="portal-form" id="email-verification-form">
        <div class="portal-field"><label for="verify-email">Email</label><input id="verify-email" name="email" type="email" readonly required /></div>
        <div class="portal-field"><label for="verify-code">Verification code</label><input id="verify-code" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required /></div>
        <button class="btn-dark" type="submit">Verify &amp; create account</button>
      </form>
    </div>
    <div class="portal-card" id="password-reset-panel" hidden>
      <h3>Reset password</h3>
      <form class="portal-form" id="password-reset-request-form">
        <div class="portal-field"><label for="reset-email">Account email</label><input id="reset-email" name="email" type="email" required /></div>
        <button class="btn-dark" type="submit">Send reset code</button>
      </form>
      <form class="portal-form" id="password-reset-confirm-form" hidden>
        <div class="portal-field"><label for="reset-code">Reset code</label><input id="reset-code" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required /></div>
        <div class="portal-field"><label for="reset-password">New password (min 8)</label><input id="reset-password" name="password" type="password" minlength="8" required /></div>
        <button class="btn-dark" type="submit">Update password</button>
      </form>
      <button type="button" class="btn-outline" id="back-to-auth-btn">Back to sign in</button>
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
      container.querySelector("#verify-email").value = res.email;
      container.querySelector(".auth-panel").hidden = true;
      container.querySelector("#email-verification-panel").hidden = false;
      showToast("Check your email for the verification code.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  container.querySelector("#email-verification-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email: fd.get("email"), code: fd.get("code") })
      });
      showToast(`Account created for ${res.user.name}.`);
      onAuthChange?.(res.user);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  container.querySelector("#forgot-password-btn").addEventListener("click", () => {
    container.querySelector(".auth-panel").hidden = true;
    container.querySelector("#password-reset-panel").hidden = false;
  });

  container.querySelector("#password-reset-request-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") || "");
    try {
      await api("/api/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email })
      });
      container.querySelector("#reset-email").readOnly = true;
      container.querySelector("#password-reset-confirm-form").hidden = false;
      showToast("If the account exists, a reset code has been emailed.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  container.querySelector("#password-reset-confirm-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await api("/api/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({
          email: container.querySelector("#reset-email").value,
          code: fd.get("code"),
          password: fd.get("password")
        })
      });
      container.querySelector("#password-reset-panel").hidden = true;
      container.querySelector(".auth-panel").hidden = false;
      container.querySelector("#password-reset-request-form").reset();
      container.querySelector("#password-reset-confirm-form").reset();
      container.querySelector("#password-reset-confirm-form").hidden = true;
      container.querySelector("#reset-email").readOnly = false;
      showToast("Password updated. You can now sign in.");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  container.querySelector("#back-to-auth-btn").addEventListener("click", () => {
    container.querySelector("#password-reset-panel").hidden = true;
    container.querySelector(".auth-panel").hidden = false;
    container.querySelector("#password-reset-request-form").reset();
    container.querySelector("#password-reset-confirm-form").reset();
    container.querySelector("#password-reset-confirm-form").hidden = true;
    container.querySelector("#reset-email").readOnly = false;
  });

  container.querySelector("#google-sign-in-btn").addEventListener("click", async (e) => {
    const role = e.currentTarget.dataset.role === "CLIENT" ? "CLIENT" : "STUDENT";
    try {
      const config = await api("/api/auth/me");
      if (!config.googleEnabled) throw new Error("Google sign-in is not configured.");
      const redirect = googleReturnPath
        ? `&redirect=${encodeURIComponent(googleReturnPath)}`
        : "";
      window.location.assign(`/api/auth/google/start?role=${role}${redirect}`);
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

export function openCurriculumModal({ type, item, onQuizComplete, previewOnly = false }) {
  let backdrop = document.querySelector("#curriculum-backdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "curriculum-backdrop";
    backdrop.className = "curriculum-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    document.body.appendChild(backdrop);
  }

  const chapters = item.chapters || [];
  const quiz = item.quiz || [];
  let activeChapterIdx = 0;
  let grading = false;
  const opener = document.activeElement;
  backdrop.setAttribute("aria-label", item.title);

  function closeModal() {
    backdrop.querySelectorAll("video").forEach(video => video.pause());
    backdrop.hidden = true;
    backdrop.innerHTML = "";
    if (opener?.isConnected) opener.focus();
  }
  backdrop.onclick = event => {
    if (event.target === backdrop) closeModal();
  };
  backdrop.onkeydown = event => {
    if (event.key === "Escape") closeModal();
    if (event.key !== "Tab") return;
    const controls = [...backdrop.querySelectorAll('button:not([disabled]), input:not([disabled]), video[controls]')];
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  function renderModal() {
    const ch = chapters[activeChapterIdx] || chapters[0];
    const kindLabel = previewOnly
      ? "ADMIN PREVIEW · UNPUBLISHED"
      : type === "COURSE" ? "COURSE CHAPTERS & QUIZ" : "INTERNSHIP CHAPTERS & QUIZ";

    backdrop.innerHTML = `
      <div class="curriculum-modal">
        <div class="curriculum-modal-head">
          <div>
            <small style="color:var(--acid);font-size:9px;font-weight:700;letter-spacing:.12em">${esc(kindLabel)}</small>
            <h2>${esc(item.title)}</h2>
          </div>
          <button type="button" class="btn-outline" id="close-curriculum-btn">Close &times;</button>
        </div>
        <div class="curriculum-modal-body">
          <div class="chapter-tabs" role="group" aria-label="Chapters and quiz">
            ${chapters
        .map(
          (c, i) =>
            `<button type="button" class="chapter-tab" data-ch-idx="${i}" aria-pressed="${i === activeChapterIdx}">Ch ${i + 1}: ${esc(c.title)}</button>`
        )
        .join("")}
            <button type="button" class="chapter-tab" data-ch-idx="quiz" aria-pressed="${activeChapterIdx === "quiz"}">Quiz (${quiz.length} Qs)</button>
          </div>

          ${activeChapterIdx === "quiz"
        ? renderQuizSection(quiz)
        : ch
          ? `
              <div class="portal-card">
                <div class="record-head">
                  <h3 style="margin:0">${esc(ch.title)}</h3>
                  <span class="status-badge dark">${esc(ch.duration)}</span>
                </div>
                <p class="muted-note" style="margin-bottom:14px">${esc(ch.summary)}</p>
                <div class="chapter-media-grid">
                  <div class="chapter-video-box">
                    <video controls preload="metadata" poster="${esc(ch.posterUrl)}">
                      <source src="${esc(ch.videoUrl)}" type="video/mp4" />
                    </video>
                  </div>
                  <div class="chapter-photo-box">
                    <figure>
                      <img src="${esc(ch.referencePhotoUrl)}" alt="${esc(ch.photoCaption)}" loading="lazy" />
                      <figcaption><strong>Reference Photo:</strong> ${esc(ch.photoCaption)}</figcaption>
                    </figure>
                  </div>
                </div>
                <div class="service-note-box" style="margin:14px 0 0">
                  <strong>Practical Takeaway:</strong> ${esc(ch.takeaway)}
                </div>
              </div>
            `
          : `<p class="muted-note">No chapters available.</p>`
      }
        </div>
      </div>
    `;

    backdrop.hidden = false;

    backdrop.querySelector("#close-curriculum-btn").addEventListener("click", closeModal);

    backdrop.querySelectorAll("[data-ch-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (grading) return;
        activeChapterIdx = btn.dataset.chIdx === "quiz" ? "quiz" : Number(btn.dataset.chIdx);
        renderModal();
        backdrop.querySelector(`[data-ch-idx="${activeChapterIdx}"]`).focus();
      });
    });

    const quizForm = backdrop.querySelector("#curriculum-quiz-form");
    if (quizForm) {
      quizForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (grading) return;
        grading = true;
        const submit = quizForm.querySelector('[type="submit"]');
        submit.disabled = true;
        submit.textContent = "Grading…";
        const answers = quiz.map((q, idx) => {
          const checked = quizForm.querySelector(`input[name="q-${idx}"]:checked`);
          return checked ? Number(checked.value) : -1;
        });
        const endpoint =
          type === "COURSE" ? `/api/courses/${item.id}/quiz` : `/api/internships/${item.id}/quiz`;
        try {
          const result = previewOnly
            ? (() => {
                let correctCount = 0;
                const results = quiz.map((question, index) => {
                  const selected = answers[index];
                  const isCorrect = selected === question.correctIndex;
                  if (isCorrect) correctCount += 1;
                  return {
                    selected,
                    isCorrect,
                    explanation: question.explanation
                  };
                });
                return {
                  score: quiz.length ? Math.round((correctCount / quiz.length) * 100) : 0,
                  correctCount,
                  total: quiz.length,
                  passed: quiz.length > 0 && Math.round((correctCount / quiz.length) * 100) >= 67,
                  results
                };
              })()
            : await api(endpoint, {
                method: "POST",
                body: JSON.stringify({ answers })
              });
          if (!quizForm.isConnected) return;
          const summary = backdrop.querySelector("#quiz-result-summary");
          summary.hidden = false;
          summary.className = `quiz-feedback ${result.passed ? "ok" : ""}`;
          summary.innerHTML = `<strong>Score: ${result.score}% (${result.correctCount}/${result.total}) — ${result.passed ? "PASSED" : "REVIEW & RETRY"}</strong>`;

          result.results.forEach((r, idx) => {
            const fb = backdrop.querySelector(`#quiz-fb-${idx}`);
            if (fb) {
              fb.hidden = false;
              fb.className = `quiz-feedback ${r.isCorrect ? "ok" : ""}`;
              fb.textContent = `${r.isCorrect ? "Correct:" : "Incorrect:"} ${r.explanation}`;
            }
          });
          showToast(`${previewOnly ? "Preview" : "Quiz"} graded: ${result.score}%`);
          onQuizComplete?.(result);
        } catch (err) {
          showToast(err.message, true);
        } finally {
          grading = false;
          submit.disabled = false;
          submit.textContent = "Submit Quiz & Grade →";
        }
      });
    }
  }

  function renderQuizSection(questions) {
    return `
      <form class="quiz-box" id="curriculum-quiz-form">
        <div>
          <h3 style="margin:0 0 4px">Practical Knowledge Quiz</h3>
          <p class="muted-note">Answer all ${questions.length} questions and submit for instant server grading.</p>
        </div>
        ${questions
        .map(
          (q, idx) => `
          <div class="quiz-question">
            <p>${idx + 1}. ${esc(q.question)}</p>
            <div class="quiz-options">
              ${q.options
              .map(
                (opt, oIdx) => `
                <label>
                  <input type="radio" name="q-${idx}" value="${oIdx}" required />
                  <span>${esc(opt)}</span>
                </label>`
              )
              .join("")}
            </div>
            <div id="quiz-fb-${idx}" class="quiz-feedback" hidden></div>
          </div>
        `
        )
        .join("")}
        <div id="quiz-result-summary" class="quiz-feedback" hidden></div>
        <div class="inline-actions">
          <button type="submit" class="btn-dark">Submit Quiz &amp; Grade &rarr;</button>
        </div>
      </form>
    `;
  }

  renderModal();
  backdrop.querySelector("#close-curriculum-btn").focus();
}
