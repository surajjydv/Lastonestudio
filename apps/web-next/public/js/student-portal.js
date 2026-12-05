import { api, esc, getAuthContext, renderAuthForms, renderAuthStrip, showToast } from "./portal-common.js";

let currentUser = null;
let demoEnabled = false;

async function init() {
  const ctx = await getAuthContext();
  currentUser = ctx.user;
  demoEnabled = ctx.demoEnabled;
  await render();
}

async function render() {
  renderAuthStrip(document.querySelector("#auth-strip-mount"), currentUser, {
    allowedRoles: ["STUDENT", "INTERN"],
    demoEnabled,
    onAuthChange: async (user) => {
      currentUser = user;
      await render();
    }
  });

  const authMount = document.querySelector("#auth-forms-mount");
  const dashMount = document.querySelector("#student-dashboard-mount");

  if (!currentUser || !["STUDENT", "INTERN", "PROFESSIONAL"].includes(currentUser.role)) {
    renderAuthForms(authMount, {
      defaultRole: "STUDENT",
      onAuthChange: async (user) => {
        currentUser = user;
        await render();
      }
    });
    dashMount.innerHTML = `<div class="portal-card"><p class="muted-note">Sign in as a Student or Intern (or click <strong>Demo Student</strong> / <strong>Demo Intern</strong> above) to view coursework, applications, and assigned studio tasks.</p></div>`;
    return;
  }

  authMount.innerHTML = "";
  try {
    const data = await api("/api/student/dashboard");
    const { enrollments, applications, tasks } = data;

    dashMount.innerHTML = `
      <div class="kpi-row">
        <div class="kpi-box"><span>Enrolled Courses (Pathway A)</span><strong>${enrollments.length}</strong></div>
        <div class="kpi-box"><span>Internship Apps (Pathway B)</span><strong>${applications.length}</strong></div>
        <div class="kpi-box"><span>Assigned Tasks</span><strong>${tasks.length}</strong></div>
        <div class="kpi-box"><span>Availability</span><strong>${currentUser.availabilityHours}h/wk</strong></div>
      </div>

      <div class="inline-actions" style="margin-bottom:24px">
        <h2 style="margin:0;font:600 26px/1.2 var(--display)">Assigned Project Tasks (Practice &amp; Supervised Client)</h2>
      </div>
      <div class="stack-list" style="margin-bottom:40px">
        ${
          tasks.length === 0
            ? `<div class="portal-card"><p class="muted-note">No project tasks assigned yet. Complete practical assessments or apply for an internship track.</p></div>`
            : tasks.map(renderTaskCard).join("")
        }
      </div>

      <div class="inline-actions" style="margin-bottom:16px">
        <h2 style="margin:0;font:600 26px/1.2 var(--display)">Pathway A — Courses &amp; Practical Assessments</h2>
        <a class="btn-outline-dark" href="academy.html">Browse 17 Courses &nearr;</a>
      </div>
      <div class="stack-list" style="margin-bottom:40px">
        ${
          enrollments.length === 0
            ? `<div class="portal-card"><p class="muted-note">You have not enrolled in any Academy courses yet. (Note: Course enrollment is optional for direct internships.)</p></div>`
            : enrollments.map(renderEnrollmentCard).join("")
        }
      </div>

      <div class="inline-actions" style="margin-bottom:16px">
        <h2 style="margin:0;font:600 26px/1.2 var(--display)">Pathway B — Internship Applications</h2>
        <a class="btn-outline-dark" href="internships.html">Apply Directly &nearr;</a>
      </div>
      <div class="stack-list">
        ${
          applications.length === 0
            ? `<div class="portal-card"><p class="muted-note">No internship applications submitted yet.</p></div>`
            : applications.map(renderApplicationCard).join("")
        }
      </div>
    `;

    bindTaskForms(dashMount);
    bindEnrollmentForms(dashMount);
  } catch (err) {
    dashMount.innerHTML = `<div class="portal-card"><p>${esc(err.message)}</p></div>`;
  }
}

function renderTaskCard(t) {
  const badgeClass =
    t.status === "QA_APPROVED" ? "acid" : t.status === "REVISIONS" ? "coral" : "dark";
  const categoryLabel =
    t.projectCategory === "SUPERVISED_CLIENT" ? "SUPERVISED CLIENT PROJECT" : "PRACTICE PROJECT";

  return `
    <article class="record-card">
      <div class="record-head">
        <div>
          <span class="muted-note">${esc(t.projectCode)} &middot; ${esc(categoryLabel)} &middot; Skill: ${esc(t.requiredSkill)}</span>
          <h3 class="record-title">${esc(t.title)}</h3>
          <p class="muted-note" style="margin:4px 0 0">${esc(t.projectTitle)}</p>
        </div>
        <span class="status-badge ${badgeClass}">${esc(t.status.replaceAll("_", " "))}</span>
      </div>
      ${
        t.mentorNotes
          ? `<div style="margin:10px 0;padding:10px 12px;background:#f7efe9;border-left:3px solid var(--coral);font-size:12px">
              <strong>Mentor Notes:</strong> ${esc(t.mentorNotes)}
            </div>`
          : ""
      }
      ${
        t.status !== "QA_APPROVED"
          ? `<form class="portal-form" style="margin-top:12px" data-task-submit="${t.id}">
              <div class="portal-form-row">
                <div class="portal-field">
                  <label>Deliverable URL (Drive / Frame.io / Vimeo) *</label>
                  <input name="deliverableUrl" type="url" value="${esc(t.deliverableUrl)}" placeholder="https://..." required />
                </div>
                <div class="portal-field">
                  <label>Submission Notes</label>
                  <input name="deliverableNotes" type="text" value="${esc(t.deliverableNotes)}" placeholder="Cut version, audio stems, export format" />
                </div>
              </div>
              <div class="inline-actions">
                <button type="submit" class="btn-dark">${t.status === "REVISIONS" ? "Resubmit for Mentor Review" : "Submit Deliverable for Mentor Review"} &rarr;</button>
              </div>
            </form>`
          : `<p class="muted-note"><strong>QA Approved Deliverable:</strong> ${esc(t.deliverableUrl)}</p>`
      }
    </article>
  `;
}

function renderEnrollmentCard(e) {
  const completedSet = new Set(e.completedModules || []);
  return `
    <article class="record-card">
      <div class="record-head">
        <div>
          <span class="muted-note">${esc(e.category)} &middot; ${esc(e.format)} &middot; ${e.durationWeeks} weeks</span>
          <h3 class="record-title">${esc(e.courseTitle)}</h3>
        </div>
        <div class="inline-actions" style="margin:0">
          ${e.assessmentScore !== null ? `<span class="status-badge acid">Score: ${e.assessmentScore}/100</span>` : ""}
          <span class="status-badge">${esc(e.skillRating)}</span>
          ${e.internshipEligible ? `<span class="status-badge dark">Internship Eligible</span>` : ""}
        </div>
      </div>
      <p class="muted-note"><strong>Practical Assessment:</strong> ${esc(e.assignmentPrompt)}</p>
      <form class="portal-form" style="margin-top:12px" data-enrollment-form="${e.id}">
        <div style="display:grid;gap:6px">
          <strong style="font-size:11px">Curriculum Modules</strong>
          ${e.modules
            .map(
              (m, idx) => `
            <label style="display:flex;align-items:center;gap:8px;font-size:12px">
              <input type="checkbox" name="mod" value="${idx}" ${completedSet.has(idx) ? "checked" : ""} />
              <span>${idx + 1}. ${esc(m)}</span>
            </label>`
            )
            .join("")}
        </div>
        <div class="portal-form-row">
          <div class="portal-field">
            <label>Assignment Submission URL</label>
            <input name="assignmentUrl" type="url" value="${esc(e.assignmentUrl)}" placeholder="https://..." />
          </div>
          <div class="portal-field">
            <label>Notes for Mentor</label>
            <input name="assignmentNotes" type="text" value="${esc(e.assignmentNotes)}" />
          </div>
        </div>
        <div class="inline-actions">
          <button type="submit" class="btn-dark">Save Progress &amp; Assignment</button>
        </div>
      </form>
    </article>
  `;
}

function renderApplicationCard(a) {
  return `
    <article class="record-card">
      <div class="record-head">
        <div>
          <span class="muted-note">${esc(a.division)}</span>
          <h3 class="record-title">${esc(a.trackTitle)} Internship</h3>
        </div>
        <span class="status-badge ${a.status === "ONBOARDED" || a.status === "SELECTED" ? "acid" : ""}">${esc(a.status)}</span>
      </div>
      <p class="muted-note"><strong>Portfolio:</strong> ${esc(a.portfolioUrl)} ${a.screeningScore !== null ? `&middot; <strong>Screening Score:</strong> ${a.screeningScore}/100` : ""}</p>
      ${a.mentorNotes ? `<p class="muted-note"><strong>Mentor Feedback:</strong> ${esc(a.mentorNotes)}</p>` : ""}
    </article>
  `;
}

function bindTaskForms(root) {
  root.querySelectorAll("[data-task-submit]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/student/tasks/${form.dataset.taskSubmit}/submit`, {
          method: "POST",
          body: JSON.stringify({
            deliverableUrl: fd.get("deliverableUrl"),
            deliverableNotes: fd.get("deliverableNotes")
          })
        });
        showToast("Deliverable submitted for mentor review.");
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

function bindEnrollmentForms(root) {
  root.querySelectorAll("[data-enrollment-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const completedModules = [...form.querySelectorAll('input[name="mod"]:checked')].map((c) => Number(c.value));
      const fd = new FormData(form);
      try {
        await api(`/api/enrollments/${form.dataset.enrollmentForm}/progress`, {
          method: "PATCH",
          body: JSON.stringify({
            completedModules,
            assignmentUrl: fd.get("assignmentUrl"),
            assignmentNotes: fd.get("assignmentNotes")
          })
        });
        showToast("Course progress & assignment updated.");
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

init();
