import { api, esc, getAuthContext, getRoleHome, renderAuthStrip, showToast } from "./portal-common.js";
import { renderCurriculumAdmin } from "./curriculum-admin.js";

let currentUser = null;
let demoEnabled = false;
let activeTab = "projects";
const isAdminRoute = document.body.dataset.adminRoute === "true";

async function init() {
  const ctx = await getAuthContext();
  currentUser = ctx.user;
  demoEnabled = ctx.demoEnabled;
  if (isAdminRoute && ["OWNER", "ADMIN"].includes(currentUser?.role)) {
    activeTab = "curriculum";
  }
  await render();
}

async function render() {
  renderAuthStrip(document.querySelector("#auth-strip-mount"), currentUser, {
    allowedRoles: isAdminRoute ? ["OWNER", "ADMIN"] : ["OWNER", "ADMIN", "PM", "MENTOR"],
    demoEnabled,
    onAuthChange: async (user) => {
      currentUser = user;
      await render();
    }
  });

  const mount = document.querySelector("#pm-dashboard-mount");
  if (isAdminRoute && !["OWNER", "ADMIN"].includes(currentUser?.role)) {
    window.location.replace("/studio-pm");
    return;
  }
  if (currentUser && !["OWNER", "ADMIN", "PM", "MENTOR"].includes(currentUser.role)) {
    const home = getRoleHome(currentUser.role);
    mount.innerHTML = `<div class="portal-card"><p class="muted-note">You are signed in as <strong>${esc(currentUser.name)}</strong> (${esc(currentUser.role)}). The Studio PM Hub is for internal staff accounts.</p><div class="inline-actions"><a class="btn-dark" href="${esc(home.href)}">${esc(home.label)}</a></div></div>`;
    return;
  }
  if (!currentUser) {
    mount.innerHTML = `
      <div class="auth-panel">
        <div class="portal-card">
          <h3>Internal Staff Sign-In</h3>
          <p class="muted-note">Owner, Admin, Project Manager, and Mentor access only.</p>
          <form class="portal-form" id="staff-login-form">
            <div class="portal-field"><label for="staff-email">Email</label><input id="staff-email" name="email" type="email" required /></div>
            <div class="portal-field"><label for="staff-pass">Password</label><input id="staff-pass" name="password" type="password" required /></div>
            <button class="btn-dark" type="submit">Sign in &rarr;</button>
          </form>
        </div>
        <div class="portal-card-dark">
          <h3>Role Scopes</h3>
          <p class="muted-note" style="color:#c0c8c0">
            <strong>OWNER:</strong> Full control, curriculum, admins, financials, settings &amp; audit.<br />
            <strong>ADMIN:</strong> Staff management, curriculum content, operations &amp; analytics.<br />
            <strong>PM:</strong> Enquiries, quotes, project breakdowns &amp; task assignments.<br />
            <strong>MENTOR:</strong> Assigned projects, deliverable QA &amp; student evaluations.
          </p>
        </div>
      </div>
    `;
    mount.querySelector("#staff-login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      try {
        const res = await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") })
        });
        currentUser = res.user;
        showToast(`Signed in as ${res.user.name} (${res.user.role}).`);
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
    return;
  }

  const isOwnerOrAdmin = ["OWNER", "ADMIN"].includes(currentUser.role);
  const canManageProjects = ["OWNER", "ADMIN", "PM"].includes(currentUser.role);
  const canScreenTalent = currentUser.role === "MENTOR";

  const availableTabs = [
    { id: "projects", label: canManageProjects ? "Projects & Task Breakdown" : "Assigned Projects" },
    { id: "review", label: "Mentor Review Queue" }
  ];
  if (canManageProjects) availableTabs.push({ id: "enquiries", label: "Client Enquiries" });
  if (canScreenTalent) availableTabs.push({ id: "talent", label: "Academy & Internship Screening" });
  if (isOwnerOrAdmin && isAdminRoute) {
    availableTabs.push({ id: "staff", label: "Staff & Permissions" });
    availableTabs.push({ id: "curriculum", label: "Course & Internship Content" });
    availableTabs.push({ id: "audit", label: "Audit & Analytics" });
  }
  if (!availableTabs.some((t) => t.id === activeTab)) {
    activeTab = availableTabs[0].id;
  }

  mount.setAttribute("aria-busy", "true");
  mount.innerHTML = `<div class="portal-card portal-loading" role="status">Loading studio workspace&hellip;</div>`;
  try {
    const data = await api("/api/pm/overview");
    const { enquiries, projects, tasks, applications, enrollments, workflowStages, projectCategories, mentors } = data;

    mount.innerHTML = `
      ${currentUser.role === "OWNER" ? `
        <section class="portal-card owner-admin-entry" aria-labelledby="owner-admin-title">
          <div>
            <p class="eyebrow">OWNER WORKSPACE</p>
            <h2 id="owner-admin-title">Admin management</h2>
            <p class="muted-note">Manage users, enquiries, services, courses, and internship tracks from their separate pages.</p>
          </div>
          <a class="btn-dark" href="/admin-dashboard">Open admin dashboard &rarr;</a>
        </section>
      ` : ""}
      <div class="kpi-row">
        <div class="kpi-box"><span>Projects</span><strong>${projects.length}</strong></div>
        <div class="kpi-box"><span>Pending Mentor QA</span><strong>${tasks.filter((t) => t.status === "MENTOR_REVIEW").length}</strong></div>
        <div class="kpi-box"><span>${canManageProjects ? "Open Enquiries" : "Assigned Tasks"}</span><strong>${canManageProjects ? enquiries.filter((e) => e.status !== "CONVERTED").length : tasks.length}</strong></div>
        <div class="kpi-box"><span>${canScreenTalent ? "Internship Screening" : "Role"}</span><strong>${canScreenTalent ? applications.filter((a) => a.status !== "ONBOARDED" && a.status !== "DECLINED").length : esc(currentUser.role)}</strong></div>
      </div>

      ${isOwnerOrAdmin && !isAdminRoute ? '<p><a class="btn-dark" href="/admin">Open Admin Control Center &rarr;</a></p>' : ""}

      <div class="portal-tabs" role="tablist">
        ${availableTabs
          .map(
            (t) =>
              `<button class="portal-tab" role="tab" data-tab="${t.id}" aria-selected="${activeTab === t.id}">${esc(t.label)}</button>`
          )
          .join("")}
      </div>

      <div id="pm-tab-body"></div>
    `;

    mount.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        render();
      });
    });

    const body = mount.querySelector("#pm-tab-body");
    if (activeTab === "projects") {
      renderProjectsTab(body, projects, tasks, workflowStages, mentors, canManageProjects);
    } else if (activeTab === "review") {
      renderReviewTab(body, tasks);
    } else if (activeTab === "enquiries" && canManageProjects) {
      renderEnquiriesTab(body, enquiries, projectCategories, mentors);
    } else if (activeTab === "talent" && canScreenTalent) {
      renderTalentTab(body, applications, enrollments);
    } else if (activeTab === "staff" && isOwnerOrAdmin && isAdminRoute) {
      await renderStaffTab(body);
    } else if (activeTab === "curriculum" && isOwnerOrAdmin && isAdminRoute) {
      await renderCurriculumAdmin(body);
    } else if (activeTab === "audit" && isOwnerOrAdmin && isAdminRoute) {
      await renderAuditTab(body);
    }
  } catch (err) {
    const authExpired = err.status === 401;
    mount.innerHTML = `<div class="portal-card portal-error-state" role="alert"><p>${esc(authExpired ? "Your session expired. Sign in again to continue." : err.message)}</p><div class="inline-actions">${authExpired ? `<a class="btn-dark" href="/login?redirect=studio-pm">Sign in again</a>` : `<button type="button" class="btn-outline-dark" data-pm-retry>Retry</button>`}</div></div>`;
    mount.querySelector("[data-pm-retry]")?.addEventListener("click", render);
  } finally {
    mount.setAttribute("aria-busy", "false");
  }
}

function renderProjectsTab(container, projects, tasks, workflowStages, mentors, canManageProjects) {
  container.innerHTML = `
    <div class="stack-list">
      ${
        projects.length === 0
          ? `<div class="portal-card"><p class="muted-note">No projects assigned to you yet.</p></div>`
          : projects
              .map((p) => {
                const projectTasks = tasks.filter((t) => t.projectId === p.id);
                const stageIdx = workflowStages.indexOf(p.workflowStage);
                return `
                  <article class="record-card">
                    <div class="record-head">
                      <div>
                        <span class="muted-note">${esc(p.code)} &middot; Category: <strong>${esc(p.category)}</strong> &middot; Mentor: <strong>${esc(p.mentorName || "Unassigned")}</strong></span>
                        <h3 class="record-title">${esc(p.title)}</h3>
                      </div>
                      <div class="inline-actions" style="margin:0">
                        <span class="status-badge dark">${esc(p.workflowStage)}</span>
                        ${
                          canManageProjects
                            ? `<select data-stage-project="${p.id}" style="min-height:32px;padding:4px 8px;font-size:11px">
                                ${workflowStages.map((s) => `<option value="${esc(s)}" ${s === p.workflowStage ? "selected" : ""}>${esc(s)}</option>`).join("")}
                              </select>
                              <select data-mentor-project="${p.id}" style="min-height:32px;padding:4px 8px;font-size:11px">
                                <option value="">Assign Mentor...</option>
                                ${(mentors || []).map((m) => `<option value="${m.id}" ${m.id === p.mentorId ? "selected" : ""}>${esc(m.name)}</option>`).join("")}
                              </select>`
                            : ""
                        }
                      </div>
                    </div>
                    <p class="muted-note">${esc(p.brief)}</p>
                    <div class="workflow-track">
                      ${workflowStages
                        .map((s, idx) => `<span class="workflow-step ${idx < stageIdx ? "done" : idx === stageIdx ? "current" : ""}">${esc(s)}</span>`)
                        .join("")}
                    </div>

                    <div style="margin-top:16px">
                      <strong style="font-size:11px">Task Breakdown (${projectTasks.length})</strong>
                      ${
                        projectTasks.length === 0
                          ? `<p class="muted-note">No tasks created yet.</p>`
                          : `<table class="candidate-table">
                              <thead><tr><th>Task</th><th>Required Skill</th><th>Assignee</th><th>Status</th>${canManageProjects ? "<th>Action</th>" : ""}</tr></thead>
                              <tbody>
                                ${projectTasks
                                  .map(
                                    (t) => `
                                  <tr>
                                    <td>${esc(t.title)}</td>
                                    <td>${esc(t.requiredSkill)}</td>
                                    <td>${esc(t.assigneeName)} ${t.assigneeRole ? `(${esc(t.assigneeRole)})` : ""}</td>
                                    <td><span class="status-badge ${t.status === "QA_APPROVED" ? "acid" : t.status === "REVISIONS" ? "coral" : ""}">${esc(t.status)}</span></td>
                                    ${
                                      canManageProjects
                                        ? `<td><button type="button" class="btn-outline-dark" style="min-height:28px;padding:0 10px;font-size:10px" data-match-task="${t.id}" data-match-skill="${esc(t.requiredSkill)}" data-match-cat="${esc(p.category)}">Match &amp; Assign</button></td>`
                                        : ""
                                    }
                                  </tr>`
                                  )
                                  .join("")}
                              </tbody>
                            </table>`
                      }
                    </div>

                    <div id="candidate-panel-${p.id}" style="margin-top:12px"></div>

                    ${
                      canManageProjects
                        ? `<form class="portal-form" style="margin-top:14px;padding-top:12px;border-top:1px solid #dde1d8" data-add-task="${p.id}">
                            <div class="portal-form-row">
                              <div class="portal-field"><label>New Task Title</label><input name="title" type="text" placeholder="e.g. Reels Editing (Batch 2)" required /></div>
                              <div class="portal-field"><label>Required Skill</label><input name="requiredSkill" type="text" placeholder="e.g. Video Editing, Graphic Design, Meta Ads" required /></div>
                            </div>
                            <div><button type="submit" class="btn-dark">+ Add Task to Project</button></div>
                          </form>`
                        : ""
                    }
                  </article>
                `;
              })
              .join("")
      }
    </div>
  `;

  if (!canManageProjects) return;

  container.querySelectorAll("[data-stage-project]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      try {
        await api(`/api/pm/projects/${sel.dataset.stageProject}/stage`, {
          method: "PATCH",
          body: JSON.stringify({ workflowStage: sel.value })
        });
        showToast(`Project stage updated to ${sel.value}.`);
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  container.querySelectorAll("[data-mentor-project]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      try {
        await api(`/api/pm/projects/${sel.dataset.mentorProject}/mentor`, {
          method: "PATCH",
          body: JSON.stringify({ mentorId: sel.value ? Number(sel.value) : null })
        });
        showToast("Project mentor updated.");
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  container.querySelectorAll("[data-add-task]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/pm/projects/${form.dataset.addTask}/tasks`, {
          method: "POST",
          body: JSON.stringify({ title: fd.get("title"), requiredSkill: fd.get("requiredSkill") })
        });
        showToast("Task added.");
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  container.querySelectorAll("[data-match-task]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const taskId = btn.dataset.matchTask;
      const skill = btn.dataset.matchSkill;
      const cat = btn.dataset.matchCat;
      const card = btn.closest(".record-card");
      const panel = card.querySelector(`[id^="candidate-panel-"]`);
      try {
        const res = await api(`/api/pm/candidates?skill=${encodeURIComponent(skill)}&category=${encodeURIComponent(cat)}`);
        const candidates = res.candidates || [];
        panel.innerHTML = `
          <div style="padding:14px;background:#f2f4ec;border:1px solid #c5cbc0">
            <strong style="font-size:11px">Ranked Candidates for "${esc(skill)}" (${esc(cat)})</strong>
            ${cat === "PROFESSIONAL" ? `<p class="muted-note" style="margin:4px 0">Confidentiality filter active: Students &amp; Interns excluded.</p>` : ""}
            <table class="candidate-table">
              <thead><tr><th>Name</th><th>Role</th><th>Skills</th><th>Assessment</th><th>Avail / Load</th><th></th></tr></thead>
              <tbody>
                ${candidates
                  .map(
                    (c) => `
                  <tr>
                    <td>${esc(c.name)}</td>
                    <td><span class="status-badge">${esc(c.role)}</span></td>
                    <td>${esc(c.skills.join(", "))}</td>
                    <td>${c.assessmentScore}/100</td>
                    <td>${c.availabilityHours}h/wk &middot; ${c.activeWorkload} active</td>
                    <td><button type="button" class="btn-acid" style="min-height:28px;padding:0 10px;font-size:10px" data-assign-task="${taskId}" data-assign-user="${c.id}">Assign</button></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `;
        panel.querySelectorAll("[data-assign-task]").forEach((assignBtn) => {
          assignBtn.addEventListener("click", async () => {
            try {
              await api(`/api/pm/tasks/${assignBtn.dataset.assignTask}/assign`, {
                method: "PATCH",
                body: JSON.stringify({ assigneeId: Number(assignBtn.dataset.assignUser) })
              });
              showToast("Task assigned.");
              await render();
            } catch (err) {
              showToast(err.message, true);
            }
          });
        });
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

function renderReviewTab(container, tasks) {
  const queue = tasks.filter((t) => ["MENTOR_REVIEW", "SUBMITTED", "REVISIONS"].includes(t.status));
  container.innerHTML = `
    <div class="stack-list">
      ${
        queue.length === 0
          ? `<div class="portal-card"><p class="muted-note">No deliverables currently awaiting mentor review.</p></div>`
          : queue
              .map(
                (t) => `
            <article class="record-card">
              <div class="record-head">
                <div>
                  <span class="muted-note">${esc(t.projectCode)} &middot; ${esc(t.projectTitle)} &middot; Assignee: ${esc(t.assigneeName)}</span>
                  <h3 class="record-title">${esc(t.title)}</h3>
                </div>
                <span class="status-badge ${t.status === "REVISIONS" ? "coral" : "dark"}">${esc(t.status)}</span>
              </div>
              <p class="muted-note"><strong>Deliverable URL:</strong> <a href="${esc(t.deliverableUrl)}" target="_blank" rel="noopener" style="text-decoration:underline">${esc(t.deliverableUrl || "Pending")}</a></p>
              <p class="muted-note"><strong>Submission Notes:</strong> ${esc(t.deliverableNotes || "—")}</p>
              <form class="portal-form" style="margin-top:12px" data-review-form="${t.id}">
                <div class="portal-field"><label>Mentor QA Notes</label><input name="mentorNotes" type="text" value="${esc(t.mentorNotes)}" placeholder="Feedback for contributor or approval note" /></div>
                <div class="inline-actions">
                  <button type="submit" name="decision" value="QA_APPROVED" class="btn-acid">Approve for Client Delivery (QA) &rarr;</button>
                  <button type="submit" name="decision" value="REVISIONS" class="btn-coral">Request Revisions</button>
                </div>
              </form>
            </article>
          `
              )
              .join("")
      }
    </div>
  `;

  container.querySelectorAll("[data-review-form]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const decision = e.submitter?.value || "REVISIONS";
      const mentorNotes = form.elements.mentorNotes.value;
      try {
        await api(`/api/pm/tasks/${form.dataset.reviewForm}/review`, {
          method: "PATCH",
          body: JSON.stringify({ decision, mentorNotes })
        });
        showToast(`Task marked as ${decision}.`);
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

function renderEnquiriesTab(container, enquiries, projectCategories, mentors) {
  container.innerHTML = `
    <div class="stack-list">
      ${enquiries
        .map(
          (e) => `
        <article class="record-card">
          <div class="record-head">
            <div>
              <span class="muted-note">${esc(e.refCode)} &middot; ${esc(e.projectType)} &middot; ${esc(e.email)}</span>
              <h3 class="record-title">${esc(e.company || e.fullName)}</h3>
            </div>
            <span class="status-badge ${e.status === "APPROVED" ? "acid" : ""}">${esc(e.status)}</span>
          </div>
          <p class="muted-note">${esc(e.description)}</p>
          <p class="muted-note"><strong>Services:</strong> ${esc(e.services.join(", "))} &middot; <strong>Budget:</strong> ${esc(e.budget || "TBD")} &middot; <strong>Timeline:</strong> ${esc(e.timeline)}</p>

          ${
            e.status !== "CONVERTED"
              ? `<div style="display:grid;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid #dde1d8">
                  <form class="portal-form" data-quote-form="${e.id}">
                    <div class="portal-form-row">
                      <div class="portal-field"><label>Quotation Amount</label><input name="quoteAmount" type="text" value="${esc(e.quoteAmount)}" placeholder="$5,000 fixed / $3,500 monthly" required /></div>
                      <div class="portal-field"><label>Scope Notes</label><input name="quoteNotes" type="text" value="${esc(e.quoteNotes)}" placeholder="Deliverables & shoot days included" /></div>
                    </div>
                    <div><button type="submit" class="btn-outline-dark">Send / Update Quotation</button></div>
                  </form>
                  <form class="inline-actions" data-convert-form="${e.id}">
                    <select name="category" style="min-height:36px;padding:0 10px">
                      ${projectCategories.map((c) => `<option value="${esc(c)}" ${c === "SUPERVISED_CLIENT" ? "selected" : ""}>${esc(c)}</option>`).join("")}
                    </select>
                    <select name="mentorId" style="min-height:36px;padding:0 10px">
                      <option value="">No mentor yet</option>
                      ${(mentors || []).map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join("")}
                    </select>
                    <button type="submit" class="btn-dark">Convert Enquiry to Project &rarr;</button>
                  </form>
                </div>`
              : ""
          }
        </article>
      `
        )
        .join("")}
    </div>
  `;

  container.querySelectorAll("[data-quote-form]").forEach((form) => {
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/pm/enquiries/${form.dataset.quoteForm}/quote`, {
          method: "PATCH",
          body: JSON.stringify({ quoteAmount: fd.get("quoteAmount"), quoteNotes: fd.get("quoteNotes") })
        });
        showToast("Quotation sent to client portal.");
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  container.querySelectorAll("[data-convert-form]").forEach((form) => {
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      try {
        const res = await api(`/api/pm/enquiries/${form.dataset.convertForm}/convert`, {
          method: "POST",
          body: JSON.stringify({
            category: fd.get("category"),
            mentorId: fd.get("mentorId") ? Number(fd.get("mentorId")) : null
          })
        });
        showToast(`Created project ${res.project.code} (${res.project.category}).`);
        activeTab = "projects";
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

function renderTalentTab(container, applications, enrollments) {
  const statuses = ["SUBMITTED", "SCREENING", "ASSESSMENT_PASSED", "SELECTED", "ONBOARDED", "DECLINED"];
  container.innerHTML = `
    <h3 style="margin:0 0 12px;font-family:var(--display)">Pathway B — Internship Screening</h3>
    <div class="stack-list" style="margin-bottom:32px">
      ${applications
        .map(
          (a) => `
        <article class="record-card">
          <div class="record-head">
            <div>
              <span class="muted-note">${esc(a.trackTitle)} (${esc(a.division)}) &middot; ${esc(a.applicantEmail)}</span>
              <h3 class="record-title">${esc(a.applicantName)}</h3>
            </div>
            <span class="status-badge ${a.status === "ONBOARDED" ? "acid" : ""}">${esc(a.status)}</span>
          </div>
          <p class="muted-note"><strong>Portfolio:</strong> <a href="${esc(a.portfolioUrl)}" target="_blank" rel="noopener" style="text-decoration:underline">${esc(a.portfolioUrl)}</a></p>
          <p class="muted-note"><strong>Assessment Response:</strong> ${esc(a.assessmentResponse)}</p>
          <form class="portal-form" style="margin-top:10px" data-screen-app="${a.id}">
            <div class="portal-form-row">
              <div class="portal-field">
                <label>Screening Status</label>
                <select name="status">${statuses.map((s) => `<option value="${s}" ${s === a.status ? "selected" : ""}>${s}</option>`).join("")}</select>
              </div>
              <div class="portal-field">
                <label>Screening Score (0-100)</label>
                <input name="screeningScore" type="number" min="0" max="100" value="${a.screeningScore ?? ""}" />
              </div>
            </div>
            <div class="portal-field"><label>Mentor Notes</label><input name="mentorNotes" type="text" value="${esc(a.mentorNotes)}" /></div>
            <div><button type="submit" class="btn-dark">Update Screening</button></div>
          </form>
        </article>
      `
        )
        .join("")}
    </div>

    <h3 style="margin:0 0 12px;font-family:var(--display)">Pathway A — Practical Assignment Evaluations</h3>
    <div class="stack-list">
      ${enrollments
        .map(
          (e) => `
        <article class="record-card">
          <div class="record-head">
            <div>
              <span class="muted-note">${esc(e.course_title)} &middot; ${esc(e.student_email)}</span>
              <h3 class="record-title">${esc(e.student_name)}</h3>
            </div>
            <span class="status-badge ${e.internship_eligible ? "acid" : ""}">${esc(e.skill_rating)}</span>
          </div>
          <p class="muted-note"><strong>Assignment URL:</strong> ${esc(e.assignment_url || "Not submitted yet")} &middot; ${esc(e.assignment_notes)}</p>
          <form class="inline-actions" data-eval-enr="${e.id}">
            <input name="assessmentScore" type="number" min="0" max="100" value="${e.assessment_score ?? 80}" style="width:90px;min-height:36px;padding:0 8px" />
            <label style="font-size:11px;display:flex;align-items:center;gap:6px"><input type="checkbox" name="internshipEligible" ${e.internship_eligible ? "checked" : ""} /> Mark Internship Eligible</label>
            <button type="submit" class="btn-dark">Save Evaluation</button>
          </form>
        </article>
      `
        )
        .join("")}
    </div>
  `;

  container.querySelectorAll("[data-screen-app]").forEach((form) => {
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/pm/internships/${form.dataset.screenApp}/screen`, {
          method: "PATCH",
          body: JSON.stringify({
            status: fd.get("status"),
            screeningScore: fd.get("screeningScore") ? Number(fd.get("screeningScore")) : undefined,
            mentorNotes: fd.get("mentorNotes")
          })
        });
        showToast("Internship screening updated.");
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  container.querySelectorAll("[data-eval-enr]").forEach((form) => {
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/pm/enrollments/${form.dataset.evalEnr}/evaluate`, {
          method: "PATCH",
          body: JSON.stringify({
            assessmentScore: Number(fd.get("assessmentScore")),
            internshipEligible: fd.get("internshipEligible") === "on"
          })
        });
        showToast("Student evaluation saved.");
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

async function renderStaffTab(container) {
  const data = await api("/api/admin/users");
  const users = data.users || [];
  const assignableRoles =
    currentUser.role === "OWNER"
      ? ["ADMIN", "PM", "MENTOR", "PROFESSIONAL", "INTERN", "STUDENT", "CLIENT"]
      : ["PM", "MENTOR", "PROFESSIONAL", "INTERN", "STUDENT", "CLIENT"];

  container.innerHTML = `
    <div class="stack-list">
      <div class="portal-card">
        <h3>Create Staff or User Account</h3>
        <form class="portal-form" id="create-staff-form">
          <div class="portal-form-row">
            <div class="portal-field"><label>Name</label><input name="name" type="text" required /></div>
            <div class="portal-field"><label>Email</label><input name="email" type="email" required /></div>
          </div>
          <div class="portal-form-row">
            <div class="portal-field"><label>Temporary Password (min 8)</label><input name="password" type="password" minlength="8" required /></div>
            <div class="portal-field"><label>Role</label>
              <select name="role">${assignableRoles.map((r) => `<option value="${r}">${r}</option>`).join("")}</select>
            </div>
          </div>
          <div><button type="submit" class="btn-dark">Create User &rarr;</button></div>
        </form>
      </div>

      <div class="portal-card">
        <h3>Organization Directory (${users.length})</h3>
        <table class="candidate-table">
          <thead><tr><th>Name</th><th>Email</th><th>Current Role</th><th>Update Role</th></tr></thead>
          <tbody>
            ${users
              .map((u) => {
                const locked =
                  u.role === "OWNER" || (currentUser.role === "ADMIN" && u.role === "ADMIN");
                return `
                  <tr>
                    <td>${esc(u.name)}</td>
                    <td>${esc(u.email)}</td>
                    <td><span class="status-badge ${u.role === "OWNER" ? "dark" : ""}">${esc(u.role)}</span></td>
                    <td>
                      ${
                        locked
                          ? `<span class="muted-note">Protected</span>`
                          : `<select data-user-role="${u.id}" style="min-height:30px;padding:2px 8px;font-size:11px">
                              ${assignableRoles.map((r) => `<option value="${r}" ${r === u.role ? "selected" : ""}>${r}</option>`).join("")}
                            </select>`
                      }
                    </td>
                  </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelector("#create-staff-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await api("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({
          name: fd.get("name"),
          email: fd.get("email"),
          password: fd.get("password"),
          role: fd.get("role")
        })
      });
      showToast("User created.");
      await render();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  container.querySelectorAll("[data-user-role]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      try {
        await api(`/api/admin/users/${sel.dataset.userRole}/role`, {
          method: "PATCH",
          body: JSON.stringify({ role: sel.value })
        });
        showToast("Role updated and logged.");
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

async function renderAuditTab(container) {
  const [auditData, analyticsData, settingsData] = await Promise.all([
    api("/api/admin/audit"),
    api("/api/admin/analytics"),
    api("/api/admin/settings")
  ]);

  container.innerHTML = `
    <div class="stack-list">
      <div class="portal-card">
        <h3>Operational Analytics</h3>
        <p class="muted-note"><strong>Users by Role:</strong> ${(analyticsData.usersByRole || []).map((r) => `${esc(r.role)}: ${r.count}`).join(" &middot; ")}</p>
        <p class="muted-note"><strong>Projects by Category:</strong> ${(analyticsData.projectsByCategory || []).map((r) => `${esc(r.category)}: ${r.count}`).join(" &middot; ")}</p>
        <p class="muted-note"><strong>Tasks by Status:</strong> ${(analyticsData.tasksByStatus || []).map((r) => `${esc(r.status)}: ${r.count}`).join(" &middot; ")}</p>
        ${
          analyticsData.quotedEnquiries
            ? `<p class="muted-note" style="margin-top:8px"><strong>Owner Financial Quotes:</strong> ${analyticsData.quotedEnquiries.map((q) => `${esc(q.ref_code)} (${esc(q.quote_amount)})`).join(" &middot; ")}</p>`
            : ""
        }
      </div>

      ${
        currentUser.role === "OWNER"
          ? `<div class="portal-card">
              <h3>Platform Settings (Owner Only)</h3>
              <form class="inline-actions" id="owner-setting-form">
                <input name="key" type="text" placeholder="Setting key (e.g. academy_status)" required style="min-height:36px;padding:0 10px" />
                <input name="value" type="text" placeholder="Value (e.g. OPEN)" required style="min-height:36px;padding:0 10px" />
                <button type="submit" class="btn-dark">Save Setting</button>
              </form>
              <p class="muted-note" style="margin-top:8px">${(settingsData.settings || []).map((s) => `${esc(s.key)}=${esc(s.value)}`).join(" &middot; ") || "No custom settings saved."}</p>
            </div>`
          : ""
      }

      <div class="portal-card">
        <h3>Audit Events (${(auditData.events || []).length})</h3>
        <table class="candidate-table">
          <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
          <tbody>
            ${(auditData.events || [])
              .map(
                (ev) => `
              <tr>
                <td>${esc(ev.createdAt)}</td>
                <td>${esc(ev.actorName)} (${esc(ev.actorRole)})</td>
                <td><strong>${esc(ev.action)}</strong></td>
                <td>${esc(ev.targetType)} #${esc(ev.targetId)}</td>
                <td>${esc(JSON.stringify(ev.details))}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const settingForm = container.querySelector("#owner-setting-form");
  if (settingForm) {
    settingForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(settingForm);
      try {
        await api("/api/admin/settings", {
          method: "PATCH",
          body: JSON.stringify({ key: fd.get("key"), value: fd.get("value") })
        });
        showToast("Platform setting updated.");
        await render();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }
}

init();
