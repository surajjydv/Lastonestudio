import { api, esc, getAuthContext, getRoleHome, renderAuthForms, renderAuthStrip, safeHttpUrl, showToast } from "./portal-common.js";

const CLIENT_VISIBLE_MILESTONES = [
  "PROJECT_CREATED",
  "IN_PROGRESS",
  "QA_APPROVED",
  "CLIENT_DELIVERED",
  "CLIENT_FEEDBACK",
  "CLOSED"
];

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
    allowedRoles: ["CLIENT"],
    demoEnabled,
    onAuthChange: async (user) => {
      currentUser = user;
      await render();
    }
  });

  const authMount = document.querySelector("#auth-forms-mount");
  const dashMount = document.querySelector("#client-dashboard-mount");

  if (!currentUser) {
    renderAuthForms(authMount, {
      defaultRole: "CLIENT",
      onAuthChange: async (user) => {
        currentUser = user;
        await render();
      }
    });
    dashMount.innerHTML = `<div class="portal-card"><p class="muted-note">${demoEnabled ? "Sign in as a Client (or click <strong>Demo Client</strong> above)" : "Sign in with a Client account"} to view your enquiries, quotes, and approved deliverables.</p><div class="inline-actions"><a class="btn-dark" href="/login?role=CLIENT&amp;redirect=client-portal">Open sign-in page</a></div></div>`;
    return;
  }

  if (currentUser.role !== "CLIENT") {
    const home = getRoleHome(currentUser.role);
    authMount.innerHTML = "";
    dashMount.innerHTML = `<div class="portal-card"><p class="muted-note">You are signed in as <strong>${esc(currentUser.name)}</strong> (${esc(currentUser.role)}). The Client Portal is for Client accounts.</p><div class="inline-actions"><a class="btn-dark" href="${esc(home.href)}">${esc(home.label)}</a></div></div>`;
    return;
  }

  authMount.innerHTML = "";
  dashMount.setAttribute("aria-busy", "true");
  dashMount.innerHTML = `<div class="portal-card portal-loading" role="status">Loading your projects and enquiries&hellip;</div>`;
  try {
    const [enqData, projData] = await Promise.all([api("/api/client/enquiries"), api("/api/client/projects")]);
    const enquiries = enqData.enquiries || [];
    const projects = projData.projects || [];

    dashMount.innerHTML = `
      <div class="kpi-row">
        <div class="kpi-box"><span>Enquiries</span><strong>${enquiries.length}</strong></div>
        <div class="kpi-box"><span>Awaiting Approval</span><strong>${enquiries.filter((e) => e.status === "QUOTED").length}</strong></div>
        <div class="kpi-box"><span>Active Productions</span><strong>${projects.filter((p) => p.workflowStage !== "CLOSED").length}</strong></div>
        <div class="kpi-box"><span>Approved Assets</span><strong>${projects.reduce((sum, p) => sum + p.approvedDeliverables.length, 0)}</strong></div>
      </div>

      <div class="portal-section-head">
        <h2>Commercial Projects</h2>
        <a class="btn-dark" href="/start-project">+ Submit New Brief</a>
      </div>

      <div class="stack-list" style="margin-bottom:40px">
        ${
          projects.length === 0
            ? `<div class="portal-card"><p class="muted-note">No active productions yet. Once a quote is approved, your project workspace appears here.</p></div>`
            : projects.map(renderProjectCard).join("")
        }
      </div>

      <div class="portal-section-head">
        <h2>Enquiries &amp; Quotations</h2>
      </div>
      <div class="stack-list">
        ${
          enquiries.length === 0
            ? `<div class="portal-card"><p class="muted-note">No enquiries found for ${esc(currentUser.email)}.</p></div>`
            : enquiries.map(renderEnquiryCard).join("")
        }
      </div>
    `;

    dashMount.querySelectorAll("[data-approve-enq]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          await api(`/api/client/enquiries/${btn.dataset.approveEnq}/approve`, { method: "POST" });
          showToast("Quotation approved! The studio PM will initiate production.");
          await render();
        } catch (err) {
          showToast(err.message, true);
          btn.disabled = false;
        }
      });
    });

    dashMount.querySelectorAll("[data-feedback-form]").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        const fd = new FormData(form);
        try {
          await api(`/api/client/projects/${form.dataset.feedbackForm}/feedback`, {
            method: "POST",
            body: JSON.stringify({
              feedback: fd.get("feedback"),
              closeProject: fd.get("closeProject") === "on"
            })
          });
          showToast("Feedback recorded.");
          await render();
        } catch (err) {
          showToast(err.message, true);
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    });
  } catch (err) {
    const authExpired = err.status === 401;
    dashMount.innerHTML = `<div class="portal-card portal-error-state" role="alert"><p>${esc(authExpired ? "Your session expired. Sign in again to continue." : err.message)}</p><div class="inline-actions">${authExpired ? `<a class="btn-dark" href="/login?role=CLIENT&amp;redirect=client-portal">Sign in again</a>` : `<button type="button" class="btn-outline-dark" data-client-retry>Retry</button>`}</div></div>`;
    dashMount.querySelector("[data-client-retry]")?.addEventListener("click", render);
  } finally {
    dashMount.setAttribute("aria-busy", "false");
  }
}

function normalizeClientStage(stage) {
  if (["TASK_BREAKDOWN", "ASSIGNED", "DELIVERABLE_SUBMITTED", "MENTOR_REVIEW", "REVISIONS"].includes(stage)) {
    return "IN_PROGRESS";
  }
  return stage;
}

function renderProjectCard(project) {
  const displayStage = normalizeClientStage(project.workflowStage);
  const currentIdx = CLIENT_VISIBLE_MILESTONES.indexOf(displayStage);

  return `
    <article class="record-card">
      <div class="record-head">
        <div>
          <span class="muted-note">${esc(project.code)}</span>
          <h3 class="record-title">${esc(project.title)}</h3>
        </div>
        <span class="status-badge dark">${esc(displayStage.replaceAll("_", " "))}</span>
      </div>
      <p class="muted-note">${esc(project.brief)}</p>
      <div class="workflow-track">
        ${CLIENT_VISIBLE_MILESTONES.map((step, idx) => {
          const cls = idx < currentIdx ? "done" : idx === currentIdx ? "current" : "";
          return `<span class="workflow-step ${cls}">${esc(step.replaceAll("_", " "))}</span>`;
        }).join("")}
      </div>

      <div style="margin-top:16px">
        <strong style="font-size:11px">QA-Approved Deliverables (${project.approvedDeliverables.length})</strong>
        ${
          project.approvedDeliverables.length === 0
            ? `<p class="muted-note">Deliverables appear here once studio quality control approves them.</p>`
            : `<ul class="module-list">
                ${project.approvedDeliverables
                  .map((d) => {
                    const href = safeHttpUrl(d.deliverableUrl);
                    return href
                      ? `<li><strong>${esc(d.title)}</strong> — <a href="${esc(href)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline">${esc(d.deliverableUrl)}</a></li>`
                      : `<li><strong>${esc(d.title)}</strong> — ${esc(d.deliverableUrl)}</li>`;
                  })
                  .join("")}
              </ul>`
        }
      </div>

      ${
        project.clientFeedback
          ? `<p class="muted-note" style="margin-top:12px"><strong>Your Feedback:</strong> ${esc(project.clientFeedback)}</p>`
          : ""
      }

      ${
        project.workflowStage !== "CLOSED"
          ? `<form class="portal-form" style="margin-top:16px;padding-top:14px;border-top:1px solid #dde1d8" data-feedback-form="${project.id}">
              <div class="portal-field">
                <label>Client Review / Final Feedback</label>
                <textarea name="feedback" rows="2" placeholder="Share approval notes or final delivery feedback..." required></textarea>
              </div>
              <div class="inline-actions">
                <label style="font-size:11px;display:flex;align-items:center;gap:6px"><input type="checkbox" name="closeProject" /> Mark project closed after feedback</label>
                <button type="submit" class="btn-dark">Submit Feedback</button>
              </div>
            </form>`
          : ""
      }
    </article>
  `;
}

function renderEnquiryCard(enq) {
  return `
    <article class="record-card">
      <div class="record-head">
        <div>
          <span class="muted-note">${esc(enq.refCode)} &middot; ${esc(enq.projectType)}</span>
          <h3 class="record-title">${esc(enq.company || enq.fullName)}</h3>
        </div>
        <span class="status-badge ${enq.status === "QUOTED" ? "acid" : ""}">${esc(enq.status)}</span>
      </div>
      <p class="muted-note">${esc(enq.description)}</p>
      <p class="muted-note"><strong>Services:</strong> ${esc(enq.services.join(", "))} &middot; <strong>Timeline:</strong> ${esc(enq.timeline)}</p>
      ${
        enq.quoteAmount
          ? `<div class="portal-highlight-box">
              <strong>Studio Quotation: ${esc(enq.quoteAmount)}</strong>
              <p class="muted-note" style="margin:4px 0 0">${esc(enq.quoteNotes)}</p>
              ${
                enq.status === "QUOTED"
                  ? `<div class="inline-actions"><button type="button" class="btn-dark" data-approve-enq="${enq.id}">Approve Quote</button></div>`
                  : ""
              }
            </div>`
          : ""
      }
    </article>
  `;
}

init();
