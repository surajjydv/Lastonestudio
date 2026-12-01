import { api, esc, getAuthContext, renderAuthStrip, showToast } from "./portal-common.js";

let currentUser = null;
let demoEnabled = false;
let allCourses = [];
let activeCategory = "ALL";
let enrolledCourseIds = new Set();

async function init() {
  const ctx = await getAuthContext();
  currentUser = ctx.user;
  demoEnabled = ctx.demoEnabled;
  renderStrip();
  await loadCourses();
  await syncEnrollments();
  renderFilters();
  renderCatalog();
}

function renderStrip() {
  renderAuthStrip(document.querySelector("#auth-strip-mount"), currentUser, {
    allowedRoles: ["STUDENT", "INTERN"],
    demoEnabled,
    onAuthChange: async (user) => {
      currentUser = user;
      renderStrip();
      await syncEnrollments();
      renderCatalog();
    }
  });
}

async function loadCourses() {
  try {
    const data = await api("/api/courses");
    allCourses = data.courses || [];
  } catch (err) {
    document.querySelector("#course-catalog-grid").innerHTML = `<div class="portal-card"><p>${esc(err.message)}</p></div>`;
  }
}

async function syncEnrollments() {
  enrolledCourseIds = new Set();
  if (!currentUser || !["STUDENT", "INTERN"].includes(currentUser.role)) return;
  try {
    const dash = await api("/api/student/dashboard");
    for (const enr of dash.enrollments || []) {
      enrolledCourseIds.add(enr.courseId);
    }
  } catch {
    // Ignore if unavailable
  }
}

function renderFilters() {
  const categories = ["ALL", ...new Set(allCourses.map((c) => c.category))];
  const mount = document.querySelector("#course-filters");
  mount.innerHTML = categories
    .map(
      (cat) =>
        `<button type="button" class="filter-chip" data-cat="${esc(cat)}" aria-pressed="${cat === activeCategory}">${esc(cat)}</button>`
    )
    .join("");

  mount.querySelectorAll(".filter-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.cat;
      renderFilters();
      renderCatalog();
    });
  });
}

function renderCatalog() {
  const grid = document.querySelector("#course-catalog-grid");
  const filtered = activeCategory === "ALL" ? allCourses : allCourses.filter((c) => c.category === activeCategory);

  grid.innerHTML = filtered
    .map((course, idx) => {
      const isEnrolled = enrolledCourseIds.has(course.id);
      return `
        <article class="catalog-item">
          <div>
            <div class="catalog-meta">
              <span>${String(idx + 1).padStart(2, "0")} / ${esc(course.category)}</span>
              <span>${esc(course.format)} &middot; ${course.durationWeeks}W</span>
            </div>
            <h3>${esc(course.title)}</h3>
            <p><strong>Practical Brief:</strong> ${esc(course.assignmentPrompt)}</p>
            <ol class="module-list">
              ${course.modules.map((m) => `<li>${esc(m)}</li>`).join("")}
            </ol>
          </div>
          <div class="catalog-actions">
            ${
              isEnrolled
                ? `<a class="btn-acid" href="student-portal.html">Continue in Portal &rarr;</a>`
                : `<button type="button" class="btn-dark" data-enroll-id="${course.id}">Enroll (Pathway A)</button>`
            }
            <span class="muted-note">${course.modules.length} modules</span>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll("[data-enroll-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!currentUser || !["STUDENT", "INTERN"].includes(currentUser.role)) {
        showToast("Sign in as a Student (or click Demo Student above) to enroll.", true);
        return;
      }
      try {
        await api(`/api/courses/${btn.dataset.enrollId}/enroll`, { method: "POST" });
        showToast("Enrolled! Track lessons and submit assignments in the Student Portal.");
        await syncEnrollments();
        renderCatalog();
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

init();
