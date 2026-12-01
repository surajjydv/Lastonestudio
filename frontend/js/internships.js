import { api, esc, getAuthContext, openCurriculumModal, renderAuthStrip, showToast } from "./portal-common.js";

let currentUser = null;
let demoEnabled = false;
let tracks = [];

async function init() {
  const ctx = await getAuthContext();
  currentUser = ctx.user;
  demoEnabled = ctx.demoEnabled;
  renderStrip();
  await loadTracks();
  prefillUser();
}

function renderStrip() {
  renderAuthStrip(document.querySelector("#auth-strip-mount"), currentUser, {
    allowedRoles: ["STUDENT", "INTERN"],
    demoEnabled,
    onAuthChange: (user) => {
      currentUser = user;
      renderStrip();
      prefillUser();
    }
  });
}

function prefillUser() {
  const form = document.querySelector("#internship-apply-form");
  if (!form || !currentUser) return;
  if (!form.elements.applicantName.value) form.elements.applicantName.value = currentUser.name || "";
  if (!form.elements.applicantEmail.value) form.elements.applicantEmail.value = currentUser.email || "";
  if (!form.elements.portfolioUrl.value && currentUser.portfolioUrl) {
    form.elements.portfolioUrl.value = currentUser.portfolioUrl;
  }
}

async function loadTracks() {
  const grid = document.querySelector("#internship-tracks-grid");
  const select = document.querySelector("#app-track");
  try {
    const data = await api("/api/internships");
    tracks = data.tracks || [];

    grid.innerHTML = tracks
      .map(
        (t, idx) => `
      <article class="catalog-item">
        <div>
          <div class="catalog-meta">
            <span>${String(idx + 1).padStart(2, "0")} / ${esc(t.division)}</span>
            <span>PATHWAY B</span>
          </div>
          <h3>${esc(t.title)}</h3>
          <p><strong>Eligibility:</strong> ${esc(t.eligibility)}</p>
          <p style="margin-top:8px"><strong>Terms:</strong> ${esc(t.compensationTerms)}</p>
        </div>
        <div class="catalog-actions">
          <div class="inline-actions" style="margin:0"><button type="button" class="btn-dark" data-select-track="${t.id}">Apply &darr;</button><button type="button" class="btn-outline-dark" data-open-track="${t.id}">Chapters &amp; Quiz</button></div>
          <span class="muted-note">Assessment required</span>
        </div>
      </article>
    `
      )
      .join("");

    select.innerHTML = tracks.map((t) => `<option value="${t.id}">${esc(t.title)} (${esc(t.division)})</option>`).join("");
    updatePromptHint();

    grid.querySelectorAll("[data-open-track]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const track = tracks.find((t) => String(t.id) === String(btn.dataset.openTrack));
        if (track) {
          openCurriculumModal({ type: "INTERNSHIP", item: track });
        }
      });
    });

    grid.querySelectorAll("[data-select-track]").forEach((btn) => {
      btn.addEventListener("click", () => {
        select.value = btn.dataset.selectTrack;
        updatePromptHint();
        document.querySelector("#apply-section").scrollIntoView({ behavior: "smooth" });
      });
    });

    select.addEventListener("change", updatePromptHint);
  } catch (err) {
    grid.innerHTML = `<div class="portal-card"><p>${esc(err.message)}</p></div>`;
  }
}

function updatePromptHint() {
  const select = document.querySelector("#app-track");
  const label = document.querySelector("#track-prompt-label");
  const track = tracks.find((t) => String(t.id) === String(select.value));
  label.textContent = track ? `— Prompt: "${track.assessmentPrompt}"` : "";
}

document.querySelector("#internship-apply-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const fd = new FormData(form);
  try {
    const res = await api("/api/internships/apply", {
      method: "POST",
      body: JSON.stringify({
        trackId: Number(fd.get("trackId")),
        applicantName: fd.get("applicantName"),
        applicantEmail: fd.get("applicantEmail"),
        portfolioUrl: fd.get("portfolioUrl"),
        assessmentResponse: fd.get("assessmentResponse")
      })
    });
    const conf = document.querySelector("#apply-confirmation");
    conf.hidden = false;
    conf.innerHTML = `<strong>Application #${esc(res.application.id)} submitted for ${esc(res.application.trackTitle)}.</strong>
      <span>Status: ${esc(res.application.status)}. Our mentors review portfolios and assessment responses without requiring any course purchase.</span>`;
    showToast("Internship application submitted.");
    form.reset();
    prefillUser();
  } catch (err) {
    showToast(err.message, true);
  }
});

init();
