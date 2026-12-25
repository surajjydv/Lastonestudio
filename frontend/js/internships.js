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
    if (track) openCurriculumModal({ type: "INTERNSHIP", item: track, onQuizComplete: () => loadCertificates() });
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

let certificates = [];
const certAuthNote = document.querySelector("#cert-auth-note");
const certWorkspace = document.querySelector("#cert-workspace");
const certSelect = document.querySelector("#cert-track-select");
const certNameInput = document.querySelector("#cert-recipient-name");
const certDownloadBtn = document.querySelector("#cert-download-btn");
const certPrintBtn = document.querySelector("#cert-print-btn");
const certRefreshBtn = document.querySelector("#cert-refresh-btn");
const certStatusMsg = document.querySelector("#cert-status-msg");
const certPreviewWrap = document.querySelector("#cert-preview-wrap");
const certCanvas = document.querySelector("#cert-canvas");

function drawCertificate(cert, targetCanvas = certCanvas, isSample = false) {
  if (!targetCanvas || !cert) return;
  const ctx = targetCanvas.getContext("2d");
  const W = targetCanvas.width;
  const H = targetCanvas.height;

  // Background Warm Ivory with subtle radial glow
  ctx.fillStyle = "#faf9f6";
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 850);
  glow.addColorStop(0, "rgba(244, 235, 217, 0.55)");
  glow.addColorStop(1, "rgba(250, 249, 246, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer Midnight Navy Border & Inner Champagne Gold Border
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 18;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.strokeStyle = "#b8863b";
  ctx.lineWidth = 4;
  ctx.strokeRect(64, 64, W - 128, H - 128);
  ctx.strokeStyle = "#d9c293";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(76, 76, W - 152, H - 152);

  // Gold Corner Accents
  const corners = [
    [64, 64, 1, 1],
    [W - 64, 64, -1, 1],
    [64, H - 64, 1, -1],
    [W - 64, H - 64, -1, -1]
  ];
  ctx.fillStyle = "#b8863b";
  for (const [cx, cy, dx, dy] of corners) {
    ctx.fillRect(cx, cy, dx * 48, dy * 8);
    ctx.fillRect(cx, cy, dx * 8, dy * 48);
  }

  // LAST ONE STUDIO slanted bars logo mark centered at top
  ctx.save();
  ctx.translate(W / 2 - 22, 152);
  ctx.transform(1, 0, -0.42, 1, 0, 0);
  ctx.fillStyle = "#b8863b";
  ctx.fillRect(0, 22, 11, 24);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(18, 4, 11, 42);
  ctx.fillStyle = "#b8863b";
  ctx.fillRect(36, 12, 11, 34);
  ctx.restore();

  // Brand name
  ctx.textAlign = "center";
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 32px Manrope, DM Sans, Arial, sans-serif";
  ctx.fillText("LAST ONE STUDIO", W / 2, 236);
  ctx.fillStyle = "#9f712d";
  ctx.font = "700 15px DM Sans, Arial, sans-serif";
  ctx.fillText("PR · CAMPAIGNS · FILM & MEDIA · ACADEMY", W / 2, 266);

  // Divider line
  ctx.strokeStyle = "#d9c293";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 210, 298);
  ctx.lineTo(W / 2 + 210, 298);
  ctx.stroke();

  // Certificate Title
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 58px Manrope, Georgia, serif";
  ctx.fillText("CERTIFICATE OF COMPLETION", W / 2, 378);
  ctx.fillStyle = "#9f712d";
  ctx.font = "700 20px DM Sans, Arial, sans-serif";
  ctx.fillText("INTERNSHIP PRACTICAL TRACK", W / 2, 418);

  // Presented to
  ctx.fillStyle = "#475569";
  ctx.font = "500 22px DM Sans, Arial, sans-serif";
  ctx.fillText("This certifies that", W / 2, 488);

  // Recipient Name
  const recipient = (certNameInput?.value || cert.recipientName || "Intern").trim().slice(0, 60);
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 66px Georgia, Manrope, serif";
  ctx.fillText(recipient, W / 2, 566);

  // Underline beneath recipient name
  ctx.strokeStyle = "#b8863b";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 340, 592);
  ctx.lineTo(W / 2 + 340, 592);
  ctx.stroke();

  // Track Statement
  ctx.fillStyle = "#334155";
  ctx.font = "500 24px DM Sans, Arial, sans-serif";
  ctx.fillText("has successfully fulfilled the requirements for the", W / 2, 650);

  ctx.fillStyle = "#0f172a";
  ctx.font = "800 38px Manrope, DM Sans, Arial, sans-serif";
  ctx.fillText(`${cert.trackTitle} Internship Track`, W / 2, 706);

  const metaParts = [`Division: ${cert.division}`, `Status: ${cert.basis}`];
  if (cert.score != null && Number.isFinite(cert.score)) metaParts.push(`Assessment Score: ${cert.score}%`);
  ctx.fillStyle = "#9f712d";
  ctx.font = "700 21px DM Sans, Arial, sans-serif";
  ctx.fillText(metaParts.join("   •   "), W / 2, 754);

  // Date & Certificate ID
  const issuedDate = new Date(cert.issuedAt || Date.now()).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });

  // Left signature block
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(210, 910);
  ctx.lineTo(540, 910);
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 20px Manrope, DM Sans, Arial, sans-serif";
  ctx.fillText("Studio Director", 375, 942);
  ctx.fillStyle = "#64748b";
  ctx.font = "500 16px DM Sans, Arial, sans-serif";
  ctx.fillText("LAST ONE STUDIO", 375, 968);

  // Center Gold Seal
  ctx.save();
  ctx.translate(W / 2, 910);
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.strokeStyle = "#d4af6a";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#e8cfa0";
  ctx.font = "800 13px Manrope, Arial, sans-serif";
  ctx.fillText("VERIFIED", 0, -10);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 16px Manrope, Arial, sans-serif";
  ctx.fillText("LOS", 0, 12);
  ctx.fillStyle = "#d4af6a";
  ctx.font = "700 11px DM Sans, Arial, sans-serif";
  ctx.fillText(String(new Date(cert.issuedAt || Date.now()).getUTCFullYear()), 0, 32);
  ctx.restore();

  // Right signature block
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W - 540, 910);
  ctx.lineTo(W - 210, 910);
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 20px Manrope, DM Sans, Arial, sans-serif";
  ctx.fillText("Lead Mentor & QA", W - 375, 942);
  ctx.fillStyle = "#64748b";
  ctx.font = "500 16px DM Sans, Arial, sans-serif";
  ctx.fillText("Issued: " + issuedDate, W - 375, 968);

  // Footer Verification ID
  ctx.fillStyle = "#64748b";
  ctx.font = "600 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.fillText(`Certificate ID: ${cert.certificateId}   |   Verify with Last One Studio Administration`, W / 2, 1028);

  // Diagonal SAMPLE watermark when previewing without login / before earning
  if (isSample) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.32);
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(184, 134, 59, 0.16)";
    ctx.font = "800 128px Manrope, Arial, sans-serif";
    ctx.fillText("SAMPLE PREVIEW", 0, 40);
    ctx.restore();
  }
}

function renderSampleCertificate() {
  const sampleCanvas = document.querySelector("#cert-sample-canvas");
  if (!sampleCanvas) return;
  drawCertificate({
    certificateId: "LOS-INT-SAMPLE-0001",
    recipientName: "Aarav Sharma",
    trackTitle: "Film Production",
    division: "Film Division",
    basis: "Sample Preview",
    score: 92,
    issuedAt: new Date().toISOString()
  }, sampleCanvas, true);
}

function renderSelectedCertificate() {
  const cert = certificates.find((c) => String(c.trackId) === certSelect?.value);
  const ready = Boolean(cert);
  if (certDownloadBtn) certDownloadBtn.disabled = !ready;
  if (certPrintBtn) certPrintBtn.disabled = !ready;
  if (certPreviewWrap) certPreviewWrap.hidden = !ready;
  if (!ready) return;
  drawCertificate(cert);
  if (certStatusMsg) {
    certStatusMsg.textContent = `Certificate ready — ID ${cert.certificateId} (${cert.basis}${cert.score != null ? `, ${cert.score}%` : ""}).`;
  }
}

async function loadCertificates() {
  if (!certWorkspace || !certAuthNote) return;
  if (!currentUser) {
    certAuthNote.hidden = false;
    certWorkspace.hidden = true;
    renderSampleCertificate();
    return;
  }
  certAuthNote.hidden = true;
  certWorkspace.hidden = false;
  if (!certNameInput.value) certNameInput.value = currentUser.name || "";
  try {
    const data = await api("/api/internships/certificates");
    certificates = data.certificates || [];
    if (!certificates.length) {
      certSelect.innerHTML = '<option value="">No earned certificates yet</option>';
      certDownloadBtn.disabled = true;
      certPrintBtn.disabled = true;
      certPreviewWrap.hidden = true;
      certStatusMsg.textContent = "Complete any track's Chapters & Quiz with 67%+ (or get selected for an internship) to unlock your certificate here.";
      return;
    }
    certSelect.innerHTML = certificates
      .map((c) => `<option value="${c.trackId}">${esc(c.trackTitle)} — ${esc(c.certificateId)}</option>`)
      .join("");
    renderSelectedCertificate();
  } catch (err) {
    certStatusMsg.textContent = err.message;
  }
}

certSelect?.addEventListener("change", renderSelectedCertificate);
certNameInput?.addEventListener("input", renderSelectedCertificate);
certRefreshBtn?.addEventListener("click", loadCertificates);
certDownloadBtn?.addEventListener("click", () => {
  const cert = certificates.find((c) => String(c.trackId) === certSelect.value);
  if (!cert) return;
  drawCertificate(cert);
  const link = document.createElement("a");
  const slug = String(cert.trackTitle || "internship").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.download = `last-one-studio-certificate-${slug}.png`;
  link.href = certCanvas.toDataURL("image/png");
  link.click();
});
certPrintBtn?.addEventListener("click", () => {
  const cert = certificates.find((c) => String(c.trackId) === certSelect.value);
  if (!cert) return;
  drawCertificate(cert);
  const dataUrl = certCanvas.toDataURL("image/png");
  const win = window.open("", "_blank", "noopener,noreferrer");
  if (!win) {
    certStatusMsg.textContent = "Popup blocked — use Download PNG (HD) instead.";
    return;
  }
  win.document.write(`<!doctype html><title>${esc(cert.trackTitle)} Certificate</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh;background:#fff}img{max-width:100%;height:auto}@media print{@page{size:landscape;margin:8mm}}</style><img src="${dataUrl}" onload="window.print()" />`);
  win.document.close();
});

async function init() {
  const context = await getAuthContext();
  currentUser = context.user;
  demoEnabled = context.demoEnabled;
  renderIdentity();
  await Promise.all([loadTracks(), loadApplications(), loadCertificates()]);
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
