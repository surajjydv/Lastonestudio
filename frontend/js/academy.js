import { api, esc, getAuthContext, openCurriculumModal, renderAuthStrip, showToast } from "./portal-common.js";

let currentUser = null;
let demoEnabled = false;
let allCourses = [];
let activeCategory = "ALL";
let activeAccess = "ALL";
let catalogRequest = 0;

async function init() {
  const ctx = await getAuthContext();
  currentUser = ctx.user;
  demoEnabled = ctx.demoEnabled;
  renderStrip();
  await loadCourses();
  await continuePendingEnrollment();
}

async function continuePendingEnrollment() {
  const requestedId = new URLSearchParams(window.location.search).get("enroll");
  if (!currentUser || !requestedId || !/^\d+$/.test(requestedId)) return;
  const course = allCourses.find((item) => String(item.id) === requestedId && item.accessType === "FREE");
  if (!course) return;
  const url = new URL(window.location.href);
  url.searchParams.delete("enroll");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  if (course.enrolled) {
    showToast("You are already enrolled in this course.");
    return;
  }
  await enrollCourse(requestedId);
}

async function enrollCourse(courseId) {
  if (!currentUser) {
    showToast("Sign in to enroll. Redirecting to login...", true);
    const params = new URLSearchParams({
      role: "STUDENT",
      redirect: `academy.html?enroll=${encodeURIComponent(courseId)}`
    });
    window.location.assign(`login.html?${params.toString()}`);
    return;
  }
  try {
    await api(`/api/courses/${courseId}/enroll`, { method: "POST" });
    showToast("Enrolled! Track lessons and submit assignments in your portal.");
    await loadCourses();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderStrip() {
  renderAuthStrip(document.querySelector("#auth-strip-mount"), currentUser, {
    allowedRoles: ["STUDENT", "INTERN"],
    demoEnabled,
    onAuthChange: async (user) => {
      currentUser = user;
      renderStrip();
      document.querySelector("#curriculum-backdrop")?.remove();
      await loadCourses();
    }
  });
}

async function loadCourses() {
  const request = ++catalogRequest;
  allCourses = [];
  renderCatalog();
  try {
    const data = await api("/api/courses");
    if (request !== catalogRequest) return;
    allCourses = data.courses || [];
    renderFilters();
    renderCatalog();
  } catch (err) {
    if (request !== catalogRequest) return;
    document.querySelector("#course-catalog-grid").innerHTML = `<div class="portal-card"><p>${esc(err.message)}</p></div>`;
  }
}

function renderFilters() {
  const categories = ["ALL", ...new Set(allCourses.map((c) => c.category))];
  const accessFilters = [
    { id: "ALL", label: "All Access" },
    { id: "FREE", label: "Free For All" },
    { id: "PAID", label: "Paid Online" }
  ];
  const mount = document.querySelector("#course-filters");
  mount.innerHTML =
    accessFilters
      .map(
        (a) =>
          `<button type="button" class="filter-chip" data-access="${esc(a.id)}" aria-pressed="${a.id === activeAccess}">${esc(a.label)}</button>`
      )
      .join("") +
    categories
      .map(
        (cat) =>
          `<button type="button" class="filter-chip" data-cat="${esc(cat)}" aria-pressed="${cat === activeCategory}">${esc(cat)}</button>`
      )
      .join("");

  mount.querySelectorAll("[data-access]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeAccess = btn.dataset.access;
      renderFilters();
      renderCatalog();
    });
  });

  mount.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.cat;
      renderFilters();
      renderCatalog();
    });
  });
}

function renderCatalog() {
  const grid = document.querySelector("#course-catalog-grid");
  const filtered = allCourses.filter((c) => {
    const matchCat = activeCategory === "ALL" || c.category === activeCategory;
    const matchAccess = activeAccess === "ALL" || (c.accessType || "PAID") === activeAccess;
    return matchCat && matchAccess;
  });

  grid.innerHTML = filtered
    .map((course, idx) => {
      const isEnrolled = course.enrolled;
      const isFree = course.accessType === "FREE";
      const hasLessons = isFree || isEnrolled;
      const badgeHtml = isFree
        ? `<span class="status-badge acid">FREE FOR ALL</span>`
        : `<span class="status-badge dark">${esc(course.priceLabel || `₹${course.priceInr}`)}</span>`;

      return `
        <article class="catalog-item">
          <div>
            <div class="catalog-meta">
              <span>${String(idx + 1).padStart(2, "0")} / ${esc(course.category)}</span>
              <span>${esc(course.format)} &middot; ${course.durationWeeks}W</span>
            </div>
            <div style="margin-top:10px">${badgeHtml}</div>
            <h3>${esc(course.title)}</h3>
            ${hasLessons ? `<p><strong>Practical Brief:</strong> ${esc(course.assignmentPrompt)}</p>
            <ol class="module-list">
              ${course.modules.map((m) => `<li>${esc(m)}</li>`).join("")}
            </ol>` : "<p>Lessons are available to enrolled learners.</p>"}
          </div>
          <div class="catalog-actions">
            <div class="inline-actions" style="margin:0">
              ${
                isEnrolled && ["STUDENT", "INTERN", "PROFESSIONAL"].includes(currentUser?.role)
                  ? '<a class="btn-acid" href="student-portal.html">Continue &rarr;</a>'
                  : isFree && !isEnrolled
                  ? `<button type="button" class="btn-acid" data-enroll-id="${course.id}">Enroll Free</button>`
                  : ""
              }
              ${hasLessons ? `<button type="button" class="btn-outline-dark" data-open-course="${course.id}">Chapters &amp; Quiz</button>` :
                !currentUser ? '<a class="btn-outline-dark" href="login.html?redirect=academy.html">Sign in to access lessons</a>' : ""}
            </div>
            ${hasLessons ? `<span class="muted-note">${course.modules.length} ch &middot; ${course.quiz.length}Q</span>` : ""}
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll("[data-open-course]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const course = allCourses.find((c) => String(c.id) === String(btn.dataset.openCourse));
      if (course) {
        openCurriculumModal({ type: "COURSE", item: course });
      }
    });
  });

  grid.querySelectorAll("[data-enroll-id]").forEach((btn) => {
    btn.addEventListener("click", () => enrollCourse(btn.dataset.enrollId));
  });
}

init();
