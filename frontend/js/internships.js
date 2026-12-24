import { api, esc, getAuthContext, openCurriculumModal, renderAuthStrip } from "./portal-common.js";

let currentUser = null;
let demoEnabled = false;
let tracks = [];
let submitting = false;
let statusRequest = 0;
const form = document.querySelector("#internship-apply-form");
const grid = document.querySelector("#internship-tracks-grid");
const select = form.elements.trackId;
const submitButton = form.querySelector('[type="submit"]');
const confirmation = document.querySelector("#apply-confirmation");
const errorMessage = document.querySelector("#apply-error");
const search = document.querySelector("#track-search");
const division = document.querySelector("#track-division");
const authGate = document.querySelector("#application-auth-gate");
const eligibleApplicantRoles = ["STUDENT", "INTERN", "PROFESSIONAL"];

function getApplicationTarget(trackId = select.value) {
  const target = new URL("internships.html", window.location.origin);
  const requestedTrackId = trackId || new URLSearchParams(window.location.search).get("trackId");
  if (requestedTrackId) target.searchParams.set("trackId", requestedTrackId);
  target.hash = "apply-section";
  return `${target.pathname.slice(1)}${target.search}${target.hash}`;
}

function getLoginUrl(trackId = select.value, switchAccount = false) {
  const params = new URLSearchParams({
    role: "STUDENT",
    redirect: getApplicationTarget(trackId)
  });
  if (switchAccount) params.set("switch", "1");
  return `login.html?${params.toString()}`;
}

function renderIdentity() {
  renderAuthStrip(document.querySelector("#auth-strip-mount"), currentUser, {
    allowedRoles: [],
    demoEnabled,
    onAuthChange: async (user) => {
      currentUser = user;
      form.reset();
      confirmation.hidden = true;
      document.querySelector("#curriculum-backdrop")?.remove();
      renderIdentity();
      updatePromptHint();
      await loadApplications();
    }
  });
  const canApply = currentUser && eligibleApplicantRoles.includes(currentUser.role);
  form.hidden = !canApply;
  authGate.hidden = Boolean(canApply);
  if (canApply) {
    form.elements.applicantName.value = currentUser.name;
    form.elements.applicantEmail.value = currentUser.email;
    form.elements.applicantEmail.readOnly = true;
    form.elements.portfolioUrl.value = currentUser.portfolioUrl || "";
    document.querySelector("#application-identity").textContent = "This application will be linked to your signed-in account.";
    return;
  }
  authGate.innerHTML = currentUser
    ? `<p class="muted-note">You are signed in as ${esc(currentUser.role)}. Use a learner account to apply for an internship.</p><a class="btn-dark" id="internship-login-link" href="${esc(getLoginUrl(select.value, true))}">Switch to a learner account &rarr;</a>`
    : `<p class="muted-note">Sign in or create a learner account before submitting an internship application.</p><a class="btn-dark" id="internship-login-link" href="${esc(getLoginUrl(select.value))}">Sign in to apply &rarr;</a>`;
}

function renderTracks() {
  const query = search.value.trim().toLowerCase();
  const filtered = tracks.filter(track =>
    (!division.value || track.division === division.value) &&
    [track.title, track.division, track.eligibility].join(" ").toLowerCase().includes(query)
  );
  document.querySelector("#track-count").textContent = `${filtered.length} of ${tracks.length} tracks`;
  grid.innerHTML = filtered.length ? filtered.map(track => `
    <article class="catalog-item">
      <div>
        <div class="catalog-meta"><span>${esc(track.division)}</span></div>
        <h3>${esc(track.title)}</h3>
        <p><strong>Eligibility</strong> ${esc(track.eligibility)}</p>
        <p><strong>Terms</strong> ${esc(track.compensationTerms)}</p>
      </div>
      <div class="catalog-actions"><div class="inline-actions">
        <button type="button" class="btn-dark" data-select-track="${track.id}">Apply &darr;</button>
        <button type="button" class="btn-outline-dark" data-open-track="${track.id}">Chapters &amp; Quiz</button>
      </div></div>
    </article>`).join("") : '<p class="muted-note">No matching tracks. Try another search or division.</p>';
}

async function loadTracks() {
  select.disabled = true;
  submitButton.disabled = true;
  search.disabled = true;
  division.disabled = true;
  grid.setAttribute("aria-busy", "true");
  grid.textContent = "Loading internship tracks…";
  try {
    const data = await api("/api/internships");
    tracks = data.tracks;
    select.innerHTML = '<option value="">Select a track</option>' +
      tracks.map(track => `<option value="${track.id}">${esc(track.title)} (${esc(track.division)})</option>`).join("");
    division.innerHTML = '<option value="">All divisions</option>' +
      [...new Set(tracks.map(track => track.division))].map(value => `<option>${esc(value)}</option>`).join("");
    select.disabled = tracks.length === 0;
    submitButton.disabled = tracks.length === 0;
    search.disabled = false;
    division.disabled = false;
    updatePromptHint();
    renderTracks();
  } catch (error) {
    grid.innerHTML = `<div class="portal-card"><p role="alert">${esc(error.message)}</p><button class="btn-dark" type="button" data-retry-tracks>Retry loading tracks</button></div>`;
  } finally {
    grid.setAttribute("aria-busy", "false");
  }
}

function updatePromptHint() {
  const track = tracks.find(item => String(item.id) === select.value);
  document.querySelector("#track-prompt-label").textContent = track?.assessmentPrompt || "Select a track to view its assessment prompt.";
}

async function loadApplications() {
  const request = ++statusRequest;
  const mount = document.querySelector("#applications-mount");
  const refresh = document.querySelector("#refresh-applications");
  refresh.hidden = !currentUser;
  mount.setAttribute("aria-busy", String(Boolean(currentUser)));
  if (!currentUser) {
    mount.innerHTML = `<p><a href="${esc(getLoginUrl())}">Sign in or register</a> to apply and view application status or mentor feedback.</p>`;
    return;
  }
  mount.textContent = "Loading your applications…";
  refresh.disabled = true;
  try {
    const { applications } = await api("/api/internships/applications");
    if (request !== statusRequest) return;
    mount.innerHTML = applications.length ? applications.map(application => `
      <article class="record-card">
        <div class="record-head"><h3 class="record-title">${esc(application.trackTitle)}</h3><span class="status-badge">${esc(application.status.replaceAll("_", " "))}</span></div>
        <p class="muted-note">Application #${application.id} · ${esc(new Date(application.createdAt).toLocaleDateString())}</p>
        ${application.screeningScore == null ? "" : `<p>Screening score ${application.screeningScore}/100</p>`}
        ${application.mentorNotes ? `<p>Mentor feedback — ${esc(application.mentorNotes)}</p>` : ""}
      </article>`).join("") : '<p class="muted-note">You have no applications yet. Choose a track to apply.</p>';
  } catch (error) {
    if (request === statusRequest) mount.innerHTML = `<p role="alert">${esc(error.message)} Use Refresh status to try again.</p>`;
  } finally {
    if (request === statusRequest) {
      refresh.disabled = false;
      mount.setAttribute("aria-busy", "false");
    }
  }
}

grid.addEventListener("click", event => {
  if (event.target.closest("[data-retry-tracks]")) return loadTracks();
  const button = event.target.closest("[data-select-track], [data-open-track]");
  if (!button) return;
  if (button.dataset.selectTrack) {
    if (!currentUser || !eligibleApplicantRoles.includes(currentUser.role)) {
      window.location.assign(getLoginUrl(button.dataset.selectTrack, Boolean(currentUser)));
      return;
    }
    select.value = button.dataset.selectTrack;
    updatePromptHint();
    document.querySelector("#apply-section").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    select.focus({ preventScroll: true });
  } else {
    const track = tracks.find(item => String(item.id) === button.dataset.openTrack);
    if (track) openCurriculumModal({ type: "INTERNSHIP", item: track });
  }
});
search.addEventListener("input", renderTracks);
division.addEventListener("change", renderTracks);
select.addEventListener("change", updatePromptHint);
document.querySelector("#refresh-applications").addEventListener("click", loadApplications);
form.elements.portfolioUrl.addEventListener("input", () => form.elements.portfolioUrl.setCustomValidity(""));

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!currentUser || !eligibleApplicantRoles.includes(currentUser.role)) {
    window.location.assign(getLoginUrl(select.value, Boolean(currentUser)));
    return;
  }
  if (submitting) return;
  const portfolio = form.elements.portfolioUrl;
  try {
    const url = new URL(portfolio.value.trim());
    if (!["http:", "https:"].includes(url.protocol)) throw new Error();
    portfolio.setCustomValidity("");
  } catch {
    portfolio.setCustomValidity("Enter a complete http:// or https:// portfolio URL.");
  }
  if (!form.reportValidity()) return;
  const body = Object.fromEntries(new FormData(form));
  body.trackId = Number(body.trackId);
  submitting = true;
  submitButton.disabled = true;
  submitButton.textContent = "Submitting…";
  form.setAttribute("aria-busy", "true");
  errorMessage.hidden = true;
  confirmation.hidden = true;
  try {
    const { application } = await api("/api/internships/apply", { method: "POST", body: JSON.stringify(body) });
    confirmation.innerHTML = `<strong>Application #${application.id} submitted for ${esc(application.trackTitle)}.</strong><span>Status — ${esc(application.status)}. Track updates below by signing in with your application email.</span>`;
    confirmation.hidden = false;
    form.reset();
    renderIdentity();
    updatePromptHint();
    confirmation.focus();
    await loadApplications();
  } catch (error) {
    errorMessage.textContent = error.message;
    errorMessage.hidden = false;
  } finally {
    submitting = false;
    submitButton.disabled = tracks.length === 0;
    submitButton.textContent = "Submit Application →";
    form.setAttribute("aria-busy", "false");
  }
});

async function init() {
  const context = await getAuthContext();
  currentUser = context.user;
  demoEnabled = context.demoEnabled;
  renderIdentity();
  await Promise.all([loadTracks(), loadApplications()]);
  const requestedTrackId = new URLSearchParams(window.location.search).get("trackId");
  if (currentUser && requestedTrackId && tracks.some((track) => String(track.id) === requestedTrackId)) {
    select.value = requestedTrackId;
    updatePromptHint();
    document.querySelector("#apply-section").scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    });
  }
}
init();
