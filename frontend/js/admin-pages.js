import { api, esc, getAuthContext, renderAuthStrip, showToast } from "./portal-common.js";

import("./support-chat.js").catch((error) => {
  console.error("Unable to load the studio support chat.", error);
});

const page = document.body.dataset.adminPage;
const pageTitles = {
  dashboard: "Admin Dashboard",
  users: "Users & Roles",
  enquiries: "Client Enquiries",
  services: "Services & Pricing",
  academy: "Academy Management",
  internships: "Internship Management"
};
const pageLinks = [
  ["dashboard", "Overview", "admin-dashboard.html"],
  ["users", "Users & roles", "admin-users.html"],
  ["enquiries", "Enquiries", "admin-enquiries.html"],
  ["services", "Services & pricing", "admin-services.html"],
  ["academy", "Academy", "admin-academy.html"],
  ["internships", "Internships", "admin-internships.html"]
];
const mount = document.querySelector("#admin-content-mount");
const nav = document.querySelector("#admin-navigation");
const authMount = document.querySelector("#auth-strip-mount");
let currentUser = null;
let demoEnabled = false;

function renderAccessMessage() {
  nav.hidden = true;
  mount.innerHTML = currentUser
    ? `<section class="portal-card admin-access-message"><p class="eyebrow">OWNER ACCESS ONLY</p><h1>Access restricted</h1><p>${esc(currentUser.role)} accounts cannot open admin management pages.</p><a class="btn-dark" href="studio-pm.html">Open Studio PM Hub &rarr;</a></section>`
    : `<section class="portal-card admin-access-message"><p class="eyebrow">OWNER ACCESS ONLY</p><h1>Sign in to continue</h1><p>Use your studio owner account to access admin management.</p><a class="btn-dark" href="login.html?redirect=${encodeURIComponent(`${pageLinks.find(([id]) => id === page)?.[2] || "admin-dashboard.html"}`)}">Owner sign in &rarr;</a></section>`;
}

function renderAdminNavigation() {
  nav.hidden = false;
  nav.innerHTML = pageLinks.map(([id, label, href]) => `
    <a href="${href}" ${id === page ? 'aria-current="page"' : ""}>${esc(label)}</a>
  `).join("");
}

async function renderApp() {
  renderAuthStrip(authMount, currentUser, {
    allowedRoles: ["OWNER"],
    demoEnabled,
    onAuthChange: async (user) => {
      currentUser = user;
      await renderApp();
    }
  });

  if (!pageTitles[page]) {
    nav.hidden = true;
    mount.innerHTML = '<section class="portal-card"><p role="alert">Unknown admin page.</p></section>';
    return;
  }
  if (currentUser?.role !== "OWNER") {
    renderAccessMessage();
    return;
  }

  renderAdminNavigation();
  document.title = `${pageTitles[page]} — LAST ONE STUDIO`;
  mount.setAttribute("aria-busy", "true");
  mount.innerHTML = '<p class="admin-loading" role="status">Loading admin data…</p>';
  try {
    if (page === "dashboard") await renderDashboard();
    if (page === "users") await renderUsers();
    if (page === "enquiries") await renderEnquiries();
    if (page === "services") await renderServices();
    if (page === "academy") await renderAcademy();
    if (page === "internships") await renderInternships();
  } catch (error) {
    mount.innerHTML = `<section class="portal-card"><p role="alert">${esc(error.message)}</p><button class="btn-outline-dark" type="button" data-admin-retry>Retry</button></section>`;
    mount.querySelector("[data-admin-retry]").addEventListener("click", renderApp);
  } finally {
    mount.setAttribute("aria-busy", "false");
  }
}

function renderDashboard() {
  return Promise.all([
    api("/api/pm/overview"),
    api("/api/admin/users"),
    api("/api/admin/catalog"),
    api("/api/admin/courses"),
    api("/api/admin/internship-tracks")
  ]).then(([overview, users, catalog, courses, tracks]) => {
    const openEnquiries = overview.enquiries.filter((item) => item.status !== "CONVERTED").length;
    const pageCards = [
      { href: "admin-users.html", label: "Users & roles", value: users.users.length, description: "Create accounts and manage access." },
      { href: "admin-enquiries.html", label: "Client enquiries", value: openEnquiries, description: "Prepare quotes and convert briefs into projects." },
      { href: "admin-services.html", label: "Services & pricing", value: catalog.services.length, description: "Update service prices and package tiers." },
      { href: "admin-academy.html", label: "Academy", value: courses.courses.length, description: "Edit courses and review learner evaluations." },
      { href: "admin-internships.html", label: "Internships", value: tracks.tracks.length, description: "Edit tracks and screen applications." }
    ];
    mount.innerHTML = `
      <header class="admin-page-heading">
        <p class="eyebrow">OWNER WORKSPACE</p>
        <h1>Admin dashboard</h1>
        <p>Separate workspaces for studio operations, people, services, and learning programs.</p>
      </header>
      <section class="admin-summary-grid" aria-label="Studio overview">
        <article class="admin-summary-card"><span>Projects</span><strong>${overview.projects.length}</strong></article>
        <article class="admin-summary-card"><span>Open enquiries</span><strong>${openEnquiries}</strong></article>
        <article class="admin-summary-card"><span>Learner evaluations</span><strong>${overview.enrollments.length}</strong></article>
        <article class="admin-summary-card"><span>Internship applications</span><strong>${overview.applications.length}</strong></article>
      </section>
      <section class="admin-page-grid" aria-label="Admin workspaces">
        ${pageCards.map((card) => `
          <a class="admin-workspace-card" href="${card.href}">
            <span class="admin-workspace-count">${card.value}</span>
            <h2>${esc(card.label)}</h2>
            <p>${esc(card.description)}</p>
            <span class="admin-workspace-open">Open workspace <span aria-hidden="true">&nearr;</span></span>
          </a>
        `).join("")}
      </section>
      <p class="admin-note">Service, course, and internship records are edited in place so existing enquiries, enrollments, and applications remain connected.</p>
    `;
  });
}

async function renderUsers() {
  const { users } = await api("/api/admin/users");
  const assignableRoles = ["ADMIN", "PM", "MENTOR", "PROFESSIONAL", "INTERN", "STUDENT", "CLIENT"];
  mount.innerHTML = `
    <header class="admin-page-heading">
      <p class="eyebrow">PEOPLE &amp; ACCESS</p>
      <h1>Users &amp; roles</h1>
      <p>Create studio accounts and update roles. Owner accounts are protected from role changes.</p>
    </header>
    <section class="portal-card admin-panel">
      <h2>Create a user</h2>
      <form class="portal-form admin-form" id="admin-create-user">
        <div class="portal-form-row">
          <div class="portal-field"><label for="admin-user-name">Full name</label><input id="admin-user-name" name="name" maxlength="120" required /></div>
          <div class="portal-field"><label for="admin-user-email">Email</label><input id="admin-user-email" name="email" type="email" required /></div>
        </div>
        <div class="portal-form-row">
          <div class="portal-field"><label for="admin-user-password">Temporary password</label><input id="admin-user-password" name="password" type="password" minlength="8" maxlength="200" autocomplete="new-password" required /></div>
          <div class="portal-field"><label for="admin-user-role">Initial role</label><select id="admin-user-role" name="role">${assignableRoles.map((role) => `<option value="${role}">${role}</option>`).join("")}</select></div>
        </div>
        <button class="btn-dark" type="submit">Create account &rarr;</button>
      </form>
    </section>
    <section class="portal-card admin-panel">
      <div class="admin-section-heading"><div><p class="eyebrow">DIRECTORY</p><h2>Studio accounts</h2></div><span class="admin-count">${users.length} accounts</span></div>
      <div class="admin-table-wrap">
        <table class="candidate-table admin-table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Change role</th></tr></thead>
          <tbody>${users.map((user) => {
            const protectedUser = user.role === "OWNER" || user.id === currentUser.id;
            return `<tr>
              <td data-label="Name">${esc(user.name)}</td>
              <td data-label="Email">${esc(user.email)}</td>
              <td data-label="Role"><span class="status-badge ${user.role === "OWNER" ? "dark" : ""}">${esc(user.role)}</span></td>
              <td data-label="Change role">${protectedUser
                ? '<span class="admin-note">Protected</span>'
                : `<select aria-label="Change ${esc(user.name)} role" data-admin-user-role="${user.id}">${assignableRoles.map((role) => `<option value="${role}" ${role === user.role ? "selected" : ""}>${role}</option>`).join("")}</select>`}
              </td>
            </tr>`;
          }).join("")}</tbody>
        </table>
      </div>
    </section>
  `;

  mount.querySelector("#admin-create-user").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    try {
      await api("/api/admin/users", { method: "POST", body: JSON.stringify(body) });
      showToast("User created.");
      await renderApp();
    } catch (error) {
      showToast(error.message, true);
    }
  });
  mount.querySelectorAll("[data-admin-user-role]").forEach((select) => {
    select.addEventListener("change", async () => {
      try {
        await api(`/api/admin/users/${select.dataset.adminUserRole}/role`, {
          method: "PATCH",
          body: JSON.stringify({ role: select.value })
        });
        showToast("Role updated. Active sessions for that account were signed out.");
        await renderApp();
      } catch (error) {
        showToast(error.message, true);
        await renderApp();
      }
    });
  });
}

async function renderEnquiries() {
  const { enquiries, projectCategories, mentors } = await api("/api/pm/overview");
  mount.innerHTML = `
    <header class="admin-page-heading">
      <p class="eyebrow">CLIENT PIPELINE</p>
      <h1>Client enquiries</h1>
      <p>Review incoming briefs, prepare a written quotation, or convert an enquiry to a studio project.</p>
    </header>
    <div class="admin-record-list">
      ${enquiries.length ? enquiries.map((enquiry) => `
        <article class="portal-card admin-record">
          <div class="admin-record-heading">
            <div><p class="eyebrow">${esc(enquiry.refCode)} · ${esc(enquiry.projectType)}</p><h2>${esc(enquiry.company || enquiry.fullName)}</h2><p class="admin-note">${esc(enquiry.email)}${enquiry.phone ? ` · ${esc(enquiry.phone)}` : ""}</p></div>
            <span class="status-badge ${enquiry.status === "CONVERTED" ? "acid" : ""}">${esc(enquiry.status)}</span>
          </div>
          <p>${esc(enquiry.description)}</p>
          <p class="admin-note"><strong>Services:</strong> ${esc(enquiry.services.join(", ") || "Not specified")} · <strong>Budget:</strong> ${esc(enquiry.budget || "To be discussed")} · <strong>Timeline:</strong> ${esc(enquiry.timeline || "Not specified")}</p>
          ${enquiry.status !== "CONVERTED" ? `
            <form class="portal-form admin-form" data-admin-quote="${enquiry.id}">
              <div class="portal-form-row">
                <div class="portal-field"><label>Quotation amount</label><input name="quoteAmount" value="${esc(enquiry.quoteAmount)}" maxlength="120" placeholder="INR 25,000 / month" required /></div>
                <div class="portal-field"><label>Scope notes</label><input name="quoteNotes" value="${esc(enquiry.quoteNotes)}" maxlength="2000" placeholder="Deliverables and timeline" /></div>
              </div>
              <button class="btn-outline-dark" type="submit">Save quotation</button>
            </form>
            <form class="admin-convert-form" data-admin-convert="${enquiry.id}">
              <label>Project type<select name="category">${projectCategories.map((category) => `<option value="${esc(category)}" ${category === "SUPERVISED_CLIENT" ? "selected" : ""}>${esc(category.replaceAll("_", " "))}</option>`).join("")}</select></label>
              <label>Assign mentor<select name="mentorId"><option value="">No mentor yet</option>${mentors.map((mentor) => `<option value="${mentor.id}">${esc(mentor.name)}</option>`).join("")}</select></label>
              <button class="btn-dark" type="submit">Convert to project &rarr;</button>
            </form>
          ` : '<p class="admin-note">This enquiry has been converted to a project.</p>'}
        </article>
      `).join("") : '<section class="portal-card"><h2>No enquiries yet</h2><p>New client briefs will appear here.</p></section>'}
    </div>
  `;

  mount.querySelectorAll("[data-admin-quote]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const body = Object.fromEntries(new FormData(form));
      try {
        await api(`/api/pm/enquiries/${form.dataset.adminQuote}/quote`, { method: "PATCH", body: JSON.stringify(body) });
        showToast("Quotation saved.");
        await renderApp();
      } catch (error) {
        showToast(error.message, true);
      }
    });
  });
  mount.querySelectorAll("[data-admin-convert]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const fd = new FormData(form);
      try {
        const result = await api(`/api/pm/enquiries/${form.dataset.adminConvert}/convert`, {
          method: "POST",
          body: JSON.stringify({ category: fd.get("category"), mentorId: fd.get("mentorId") ? Number(fd.get("mentorId")) : null })
        });
        showToast(`Created project ${result.project.code}.`);
        await renderApp();
      } catch (error) {
        showToast(error.message, true);
      }
    });
  });
}

async function renderServices() {
  const catalog = await api("/api/admin/catalog");
  mount.innerHTML = `
    <header class="admin-page-heading">
      <p class="eyebrow">PUBLIC SERVICE CATALOG</p>
      <h1>Services &amp; pricing</h1>
      <p>Changes are saved to the catalog and reflected on public service, package, and campaign pages.</p>
    </header>
    <section class="portal-card admin-panel">
      <div class="admin-section-heading"><div><p class="eyebrow">SERVICE RATES</p><h2>Starting prices</h2></div><span class="admin-count">${catalog.services.length} services</span></div>
      <div class="admin-price-list">${catalog.services.map((service) => `
        <form class="admin-price-row" data-admin-service-price="${esc(service.id)}">
          <div><strong>${esc(service.name)}</strong><span>${esc(service.categoryLabel)} · ${esc(service.unitLabel)} · ${esc(service.priceLabel)}</span></div>
          <label>INR <input name="startingPriceInr" type="number" min="0" max="100000000" step="1" value="${service.startingPriceInr ?? ""}" placeholder="Custom quote" aria-label="${esc(service.name)} starting price in INR" /></label>
          <button class="btn-outline-dark" type="submit">Save</button>
        </form>
      `).join("")}</div>
    </section>
    <section class="portal-card admin-panel">
      <div class="admin-section-heading"><div><p class="eyebrow">PACKAGE TIERS</p><h2>Monthly and project ranges</h2></div></div>
      <div class="admin-price-list">${catalog.servicePackages.flatMap((servicePackage) =>
        (servicePackage.plans || []).map((plan, index) => {
          if (plan.minPriceInr == null) {
            return `<div class="admin-price-row"><div><strong>${esc(servicePackage.title)} · ${esc(plan.name)}</strong><span>${esc(plan.priceLabel)} · Custom quote</span></div><span class="admin-note">No fixed rate</span></div>`;
          }
          return `<form class="admin-price-row admin-package-price-row" data-admin-package-price data-pillar="${esc(servicePackage.pillarId)}" data-plan-index="${index}">
            <div><strong>${esc(servicePackage.title)} · ${esc(plan.name)}</strong><span>Current: ${esc(plan.priceLabel)}</span></div>
            <label>Min INR <input name="minPriceInr" type="number" min="0" max="100000000" step="1" value="${plan.minPriceInr}" required /></label>
            <label>Max INR <input name="maxPriceInr" type="number" min="0" max="100000000" step="1" value="${plan.maxPriceInr ?? ""}" placeholder="Optional" /></label>
            <button class="btn-outline-dark" type="submit">Save</button>
          </form>`;
        })
      ).join("")}</div>
      <p class="admin-note">Blank service prices remain custom-quote services. Existing enquiries retain their original quoted amounts.</p>
    </section>
  `;

  mount.querySelectorAll("[data-admin-service-price]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const rawPrice = new FormData(form).get("startingPriceInr");
      try {
        await api(`/api/admin/catalog/services/${encodeURIComponent(form.dataset.adminServicePrice)}`, {
          method: "PATCH",
          body: JSON.stringify({ startingPriceInr: rawPrice === "" ? null : Number(rawPrice) })
        });
        showToast("Service price updated.");
        await renderApp();
      } catch (error) {
        showToast(error.message, true);
      }
    });
  });
  mount.querySelectorAll("[data-admin-package-price]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/admin/catalog/packages/${encodeURIComponent(form.dataset.pillar)}/${form.dataset.planIndex}`, {
          method: "PATCH",
          body: JSON.stringify({
            minPriceInr: Number(fd.get("minPriceInr")),
            maxPriceInr: fd.get("maxPriceInr") === "" ? null : Number(fd.get("maxPriceInr"))
          })
        });
        showToast("Package range updated.");
        await renderApp();
      } catch (error) {
        showToast(error.message, true);
      }
    });
  });
}

function courseFields(course = {}) {
  const modules = Array.isArray(course.modules) ? course.modules.join("\n") : "";
  return `
    <div class="admin-form-grid">
      <label>Slug<input name="slug" value="${esc(course.slug || "")}" maxlength="100" placeholder="course-name" required /></label>
      <label>Course title<input name="title" value="${esc(course.title || "")}" maxlength="160" required /></label>
      <label>Category<input name="category" value="${esc(course.category || "")}" maxlength="80" required /></label>
      <label>Format<input name="format" value="${esc(course.format || "")}" maxlength="80" placeholder="Online / Hybrid Practical" required /></label>
      <label>Duration (weeks)<input name="durationWeeks" type="number" min="1" max="104" value="${course.durationWeeks ?? 6}" required /></label>
      <label>Access<select name="accessType"><option value="PAID" ${course.accessType !== "FREE" ? "selected" : ""}>Paid</option><option value="FREE" ${course.accessType === "FREE" ? "selected" : ""}>Free</option></select></label>
      <label>Price (INR)<input name="priceInr" type="number" min="0" max="100000000" value="${course.priceInr ?? 0}" required /></label>
      <label class="admin-form-wide">Modules (one per line)<textarea name="modules" rows="4" required>${esc(modules)}</textarea></label>
      <label class="admin-form-wide">Assignment brief<textarea name="assignmentPrompt" rows="3" maxlength="4000" required>${esc(course.assignmentPrompt || "")}</textarea></label>
    </div>
  `;
}

function coursePayload(form) {
  const fd = new FormData(form);
  const accessType = fd.get("accessType");
  return {
    slug: fd.get("slug"),
    title: fd.get("title"),
    category: fd.get("category"),
    format: fd.get("format"),
    durationWeeks: Number(fd.get("durationWeeks")),
    accessType,
    priceInr: accessType === "FREE" ? 0 : Number(fd.get("priceInr")),
    modules: String(fd.get("modules")).split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
    assignmentPrompt: fd.get("assignmentPrompt")
  };
}

async function renderAcademy() {
  const [catalog, overview] = await Promise.all([
    api("/api/admin/courses"),
    api("/api/pm/overview")
  ]);
  mount.innerHTML = `
    <header class="admin-page-heading">
      <p class="eyebrow">ACADEMY CATALOG</p>
      <h1>Academy management</h1>
      <p>Create and update courses, prices, modules, and assignment briefs. Learner evaluation is managed below.</p>
    </header>
    <section class="portal-card admin-panel">
      <h2>Add a course</h2>
      <form class="portal-form admin-form" id="admin-create-course">
        ${courseFields({ durationWeeks: 6, priceInr: 0 })}
        <button class="btn-dark" type="submit">Create course &rarr;</button>
      </form>
    </section>
    <section class="admin-panel">
      <div class="admin-section-heading"><div><p class="eyebrow">CATALOG</p><h2>Courses</h2></div><span class="admin-count">${catalog.courses.length} courses</span></div>
      <div class="admin-record-list">${catalog.courses.map((course) => `
        <details class="portal-card admin-edit-record">
          <summary><span><strong>${esc(course.title)}</strong><small>${esc(course.category)} · ${course.durationWeeks} weeks · ${course.accessType === "FREE" ? "Free" : `₹${Number(course.priceInr).toLocaleString("en-IN")}`}</small></span><span class="admin-edit-label">Edit</span></summary>
          <form class="portal-form admin-form" data-admin-course="${course.id}">
            ${courseFields(course)}
            <button class="btn-outline-dark" type="submit">Save course changes</button>
          </form>
        </details>
      `).join("")}</div>
      <p class="admin-note">Courses are not deleted from this page, so existing enrollments and learner progress remain intact.</p>
    </section>
    <section class="admin-panel">
      <div class="admin-section-heading"><div><p class="eyebrow">LEARNER WORK</p><h2>Assignment evaluations</h2></div><span class="admin-count">${overview.enrollments.length} enrollments</span></div>
      <div class="admin-record-list">${overview.enrollments.length ? overview.enrollments.map((enrollment) => {
        const assignmentUrl = safeHttpUrl(enrollment.assignment_url);
        return `<article class="portal-card admin-record">
          <div class="admin-record-heading"><div><p class="eyebrow">${esc(enrollment.course_title)} · ${esc(enrollment.student_email)}</p><h3>${esc(enrollment.student_name)}</h3></div><span class="status-badge">${esc(enrollment.skill_rating)}</span></div>
          <p>${assignmentUrl ? `<a href="${assignmentUrl}" target="_blank" rel="noopener noreferrer">Open submitted assignment &nearr;</a>` : "No assignment submitted yet."}</p>
          ${enrollment.assignment_notes ? `<p class="admin-note">${esc(enrollment.assignment_notes)}</p>` : ""}
          <form class="admin-evaluation-form" data-admin-enrollment="${enrollment.id}">
            <label>Score (0-100)<input name="assessmentScore" type="number" min="0" max="100" value="${enrollment.assessment_score ?? 80}" required /></label>
            <label class="admin-checkbox"><input type="checkbox" name="internshipEligible" ${enrollment.internship_eligible ? "checked" : ""} /> Internship eligible</label>
            <button class="btn-dark" type="submit">Save evaluation</button>
          </form>
        </article>`;
      }).join("") : '<section class="portal-card"><p>No learner submissions to evaluate yet.</p></section>'}</div>
    </section>
  `;

  mount.querySelector("#admin-create-course").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await api("/api/admin/courses", { method: "POST", body: JSON.stringify(coursePayload(event.currentTarget)) });
      showToast("Course created.");
      await renderApp();
    } catch (error) {
      showToast(error.message, true);
    }
  });
  mount.querySelectorAll("[data-admin-course]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await api(`/api/admin/courses/${form.dataset.adminCourse}`, { method: "PATCH", body: JSON.stringify(coursePayload(form)) });
        showToast("Course updated.");
        await renderApp();
      } catch (error) {
        showToast(error.message, true);
      }
    });
  });
  mount.querySelectorAll("[data-admin-enrollment]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/pm/enrollments/${form.dataset.adminEnrollment}/evaluate`, {
          method: "PATCH",
          body: JSON.stringify({ assessmentScore: Number(fd.get("assessmentScore")), internshipEligible: fd.get("internshipEligible") === "on" })
        });
        showToast("Learner evaluation saved.");
        await renderApp();
      } catch (error) {
        showToast(error.message, true);
      }
    });
  });
}

function trackFields(track = {}) {
  return `
    <div class="admin-form-grid">
      <label>Slug<input name="slug" value="${esc(track.slug || "")}" maxlength="100" placeholder="track-name" required /></label>
      <label>Track title<input name="title" value="${esc(track.title || "")}" maxlength="160" required /></label>
      <label>Division<input name="division" value="${esc(track.division || "")}" maxlength="100" required /></label>
      <label class="admin-form-wide">Eligibility<textarea name="eligibility" rows="2" maxlength="1500" required>${esc(track.eligibility || "")}</textarea></label>
      <label class="admin-form-wide">Compensation terms<textarea name="compensationTerms" rows="2" maxlength="1500" required>${esc(track.compensationTerms || "")}</textarea></label>
      <label class="admin-form-wide">Assessment prompt<textarea name="assessmentPrompt" rows="2" maxlength="2000" required>${esc(track.assessmentPrompt || "")}</textarea></label>
    </div>
  `;
}

function trackPayload(form) {
  return Object.fromEntries(new FormData(form));
}

async function renderInternships() {
  const [catalog, overview] = await Promise.all([
    api("/api/admin/internship-tracks"),
    api("/api/pm/overview")
  ]);
  const statuses = ["SUBMITTED", "SCREENING", "ASSESSMENT_PASSED", "SELECTED", "ONBOARDED", "DECLINED"];
  mount.innerHTML = `
    <header class="admin-page-heading">
      <p class="eyebrow">INTERNSHIP PROGRAMS</p>
      <h1>Internship management</h1>
      <p>Create and update tracks, eligibility, terms, and assessments. Candidate screening is managed below.</p>
    </header>
    <section class="portal-card admin-panel">
      <h2>Add an internship track</h2>
      <form class="portal-form admin-form" id="admin-create-track">
        ${trackFields()}
        <button class="btn-dark" type="submit">Create track &rarr;</button>
      </form>
    </section>
    <section class="admin-panel">
      <div class="admin-section-heading"><div><p class="eyebrow">TRACK CATALOG</p><h2>Tracks</h2></div><span class="admin-count">${catalog.tracks.length} tracks</span></div>
      <div class="admin-record-list">${catalog.tracks.map((track) => `
        <details class="portal-card admin-edit-record">
          <summary><span><strong>${esc(track.title)}</strong><small>${esc(track.division)}</small></span><span class="admin-edit-label">Edit</span></summary>
          <form class="portal-form admin-form" data-admin-track="${track.id}">
            ${trackFields(track)}
            <button class="btn-outline-dark" type="submit">Save track changes</button>
          </form>
        </details>
      `).join("")}</div>
      <p class="admin-note">Tracks are kept in place to protect existing applications; edit their content instead of deleting them.</p>
    </section>
    <section class="admin-panel">
      <div class="admin-section-heading"><div><p class="eyebrow">CANDIDATE PIPELINE</p><h2>Applications</h2></div><span class="admin-count">${overview.applications.length} applications</span></div>
      <div class="admin-record-list">${overview.applications.length ? overview.applications.map((application) => `
        <article class="portal-card admin-record">
          <div class="admin-record-heading"><div><p class="eyebrow">${esc(application.trackTitle)} · ${esc(application.division)}</p><h3>${esc(application.applicantName)}</h3><p class="admin-note">${esc(application.applicantEmail)}</p></div><span class="status-badge">${esc(application.status.replaceAll("_", " "))}</span></div>
          <p>${safeHttpUrl(application.portfolioUrl)
            ? `<a href="${safeHttpUrl(application.portfolioUrl)}" target="_blank" rel="noopener noreferrer">Open portfolio &nearr;</a>`
            : "No portfolio link provided."}</p>
          <p class="admin-note"><strong>Assessment response:</strong> ${esc(application.assessmentResponse)}</p>
          <form class="admin-screen-form" data-admin-application="${application.id}">
            <label>Status<select name="status">${statuses.map((status) => `<option value="${status}" ${status === application.status ? "selected" : ""}>${esc(status.replaceAll("_", " "))}</option>`).join("")}</select></label>
            <label>Score<input name="screeningScore" type="number" min="0" max="100" value="${application.screeningScore ?? ""}" /></label>
            <label class="admin-screen-notes">Mentor notes<input name="mentorNotes" maxlength="4000" value="${esc(application.mentorNotes)}" /></label>
            <button class="btn-dark" type="submit">Save screening</button>
          </form>
        </article>
      `).join("") : '<section class="portal-card"><p>No internship applications yet.</p></section>'}</div>
    </section>
  `;

  mount.querySelector("#admin-create-track").addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await api("/api/admin/internship-tracks", { method: "POST", body: JSON.stringify(trackPayload(event.currentTarget)) });
      showToast("Internship track created.");
      await renderApp();
    } catch (error) {
      showToast(error.message, true);
    }
  });
  mount.querySelectorAll("[data-admin-track]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await api(`/api/admin/internship-tracks/${form.dataset.adminTrack}`, { method: "PATCH", body: JSON.stringify(trackPayload(form)) });
        showToast("Internship track updated.");
        await renderApp();
      } catch (error) {
        showToast(error.message, true);
      }
    });
  });
  mount.querySelectorAll("[data-admin-application]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/pm/internships/${form.dataset.adminApplication}/screen`, {
          method: "PATCH",
          body: JSON.stringify({
            status: fd.get("status"),
            screeningScore: fd.get("screeningScore") ? Number(fd.get("screeningScore")) : undefined,
            mentorNotes: fd.get("mentorNotes")
          })
        });
        showToast("Application screening saved.");
        await renderApp();
      } catch (error) {
        showToast(error.message, true);
      }
    });
  });
}

function safeHttpUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return ["http:", "https:"].includes(url.protocol) ? esc(url.href) : "";
  } catch {
    return "";
  }
}

async function init() {
  const context = await getAuthContext();
  currentUser = context.user;
  demoEnabled = context.demoEnabled;
  await renderApp();
}

init();
