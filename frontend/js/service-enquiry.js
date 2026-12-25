import { api, esc, sendFormSubmitNotification } from "./portal-common.js";
import {
  AGENCY_SERVICE_PILLARS,
  SERVICE_ITEMS,
  SERVICE_PACKAGES
} from "./service-catalog.js";

const params = new URLSearchParams(window.location.search);
const itemId = params.get("item") || "";
const pillarId = params.get("pillar") || "";
const draftKey = `service-enquiry-draft:${itemId || pillarId || "unknown"}`;
const form = document.querySelector("#service-enquiry-form");
const authState = document.querySelector("#service-enquiry-auth-state");
const status = document.querySelector("#service-enquiry-status");
const references = document.querySelector("#service-references");
const complianceChoice = document.querySelector("#service-political-confirmation");
let catalogServices = SERVICE_ITEMS;
let servicePillars = AGENCY_SERVICE_PILLARS;
let servicePackages = SERVICE_PACKAGES;
let selectedItem = null;
let selectedPillar = null;
let selectedPackage = "";
let isPolitical = false;

const projectTypeLabels = {
  "video-editing": "Video Editing",
  "digital-marketing": "Meta Ads & Performance Marketing",
  "commercial-advertisement": "Commercial Advertisement",
  videography: "Videography",
  photography: "Photography",
  "social-media-management": "Social Media Management",
  "film-production": "Film Production",
  "digital-pr": "Digital PR & Personal Branding",
  "brand-growth": "Brand & Product Growth",
  "influencer-marketing": "Influencer & Creator Marketing",
  "campaign-run": "Lead Generation Campaign",
  "political-campaign": "Political / Election Campaign"
};

const intakeFields = {
  editing: [
    { id: "contentFormat", label: "Content format", type: "select", options: ["Instagram Reel / Short", "YouTube video", "Commercial / brand film", "Other"] },
    { id: "footageReady", label: "Is your footage ready?", type: "select", options: ["Yes, footage is ready", "Shoot is planned", "I need production support"] }
  ],
  ads: [
    { id: "campaignObjective", label: "Campaign objective", type: "select", options: ["Lead generation", "Sales / conversions", "Brand awareness", "Traffic", "Not sure yet"] },
    { id: "adPlatforms", label: "Platforms to consider", type: "text", placeholder: "e.g. Facebook, Instagram, Google" },
    { id: "mediaBudget", label: "Approximate monthly media spend", type: "text", placeholder: "Paid directly to the ad platform" }
  ],
  production: [
    { id: "productionFormat", label: "Production format", type: "select", options: ["Product / promotional video", "Brand film", "Interview / event", "Social media video", "Other"] },
    { id: "productionLocation", label: "Preferred shoot location", type: "text", placeholder: "City or venue, if known" }
  ],
  videoShoot: [
    { id: "shootPurpose", label: "What do you need to shoot?", type: "text", placeholder: "e.g. founder interview, event or product" },
    { id: "shootLocation", label: "Shoot location", type: "text", placeholder: "City or venue, if known" }
  ],
  photography: [
    { id: "photoType", label: "Photography type", type: "select", options: ["Product", "Portrait / personal brand", "Fashion / portfolio", "Event", "Other"] },
    { id: "photoLocation", label: "Preferred shoot location", type: "text", placeholder: "City or venue, if known" }
  ],
  social: [
    { id: "socialChannels", label: "Channels to manage", type: "text", placeholder: "e.g. Instagram and Facebook" },
    { id: "monthlyContent", label: "Approximate monthly content volume", type: "text", placeholder: "Posts, Reels or videos per month" }
  ],
  digitalPr: [
    { id: "profileFocus", label: "Person, brand or profile to focus on", type: "text", placeholder: "Name, role or brand" },
    { id: "prChannels", label: "Priority channels or media", type: "text", placeholder: "e.g. LinkedIn, press or Instagram" }
  ],
  growth: [
    { id: "productName", label: "Product / brand and website", type: "text", placeholder: "Name and website, if available" },
    { id: "launchTiming", label: "Launch or growth milestone", type: "text", placeholder: "Target date or current stage" }
  ],
  creator: [
    { id: "creatorNiche", label: "Creator niche or audience", type: "text", placeholder: "e.g. food, fashion, regional creators" },
    { id: "creatorDeliverables", label: "Preferred collaboration format", type: "text", placeholder: "e.g. sponsored Reel, review or event" }
  ],
  film: [
    { id: "filmFormat", label: "Production format", type: "select", options: ["Feature film", "Short film", "Documentary", "Music video", "Other"] },
    { id: "filmStage", label: "Current stage", type: "select", options: ["Idea / script", "Pre-production", "Ready to shoot", "Post-production", "Not sure yet"] }
  ],
  political: [
    { id: "campaignArea", label: "Constituency / district", type: "text", placeholder: "e.g. Lucknow, Bareilly or Gorakhpur", required: true },
    { id: "campaignStage", label: "Campaign stage", type: "select", options: ["Planning", "Pre-campaign", "Active campaign", "Post-campaign review", "Not sure yet"] }
  ]
};

function isPoliticalService(item, pillar) {
  return pillar?.id === "political-campaign-management" ||
    ["political-campaign-run", "political-leader-branding", "political-campaign-video-production", "political-social-media-management"].includes(item?.id);
}

function getIntakeFields(item, pillar, political) {
  if (political) return intakeFields.political;
  const type = item?.enquiryType;
  if (["ads-management", "meta-ads-performance"].includes(item?.categoryId) || pillar?.id === "meta-ads-performance" || item?.id === "brand-campaign-run") return intakeFields.ads;
  if (item?.categoryId === "video-editing") return intakeFields.editing;
  if (item?.categoryId === "ad-production") return intakeFields.production;
  if (item?.categoryId === "video-shoot") return intakeFields.videoShoot;
  if (item?.categoryId === "photography") return intakeFields.photography;
  if (item?.categoryId === "social-media" || pillar?.id === "social-media-management") return intakeFields.social;
  if (item?.id === "influencer-creator-marketing" || pillar?.id === "influencer-creator-marketing") return intakeFields.creator;
  if (item?.id === "product-growth-campaign" || pillar?.id === "brand-product-growth") return intakeFields.growth;
  if (item?.id === "film-and-music-production" || type === "film-production") return intakeFields.film;
  if (item?.id === "pr-media-relations" || item?.id === "personal-branding" || item?.id === "brand-design-youtube" || pillar?.id === "digital-pr") return intakeFields.digitalPr;
  if (pillar?.id === "content-production") return intakeFields.production;
  return [];
}

function renderIntakeField(field) {
  const id = `service-detail-${field.id}`;
  if (field.type === "select") {
    return `
      <div class="project-field">
        <label for="${esc(id)}">${esc(field.label)}</label>
        <select id="${esc(id)}" name="specific_${esc(field.id)}" data-service-field="${esc(field.label)}" ${field.required ? "required" : ""}>
          <option value="">Select an option</option>
          ${field.options.map((option) => `<option>${esc(option)}</option>`).join("")}
        </select>
      </div>
    `;
  }
  return `
    <div class="project-field">
      <label for="${esc(id)}">${esc(field.label)}${field.required ? ' <span aria-hidden="true">*</span>' : ""}</label>
      <input id="${esc(id)}" name="specific_${esc(field.id)}" type="text" maxlength="250" placeholder="${esc(field.placeholder || "")}" data-service-field="${esc(field.label)}" ${field.required ? "required" : ""} />
    </div>
  `;
}

function getProjectType(item, pillar, political) {
  if (political) return "Political / Election Campaign";
  if (pillar) return pillar.projectType;
  return projectTypeLabels[item?.enquiryType] || item?.categoryLabel || "Other / Custom Project";
}

function renderUnavailable() {
  document.title = "Service Enquiry | Last One Studio";
  document.querySelector("#service-enquiry-title").textContent = "Choose a service first.";
  document.querySelector("#service-enquiry-lede").textContent = "Open a service page and choose its enquiry link to get the matching form.";
  document.querySelector("#service-enquiry-summary-title").textContent = "Service not selected";
  document.querySelector("#service-enquiry-summary-copy").textContent = "This page needs a valid service selection.";
  document.querySelector("#service-enquiry-summary").innerHTML =
    '<a class="production-button" href="services.html">Browse services</a>';
  authState.hidden = true;
  form.hidden = true;
}

function renderService(selection) {
  selectedItem = selection.item;
  selectedPillar = selection.pillar;
  isPolitical = isPoliticalService(selectedItem, selectedPillar);
  const serviceName = selectedItem?.name || selectedPillar?.label;
  const serviceDescription = selectedItem?.shortDescription || selectedPillar?.shortDescription;
  const packageData = selectedPillar
    ? servicePackages.find((servicePackage) => servicePackage.pillarId === selectedPillar.id)
    : null;
  const requestedPackage = params.get("pkg") || "";
  const matchedPlan = packageData?.plans?.find((plan) => requestedPackage.endsWith(plan.name));
  selectedPackage = requestedPackage.slice(0, 500) || serviceName;
  const price = selectedItem?.priceLabel || matchedPlan?.priceLabel || "Custom quotation";
  const timeline = selectedItem?.timeline || "Confirmed in your proposal";
  const deliverables = selectedItem?.deliverables || selectedPillar?.capabilities || [];
  const notes = selectedItem?.notes || packageData?.priceNote || "";

  document.title = `${serviceName} Enquiry | LAST ONE STUDIO`;
  document.querySelector("#service-enquiry-title").innerHTML = `Tell us about<br /><em>${esc(serviceName)}.</em>`;
  document.querySelector("#service-enquiry-lede").textContent = serviceDescription;
  document.querySelector("#service-enquiry-summary-title").textContent = serviceName;
  document.querySelector("#service-enquiry-summary-copy").textContent =
    "This form is reserved for the service and package shown below.";
  document.querySelector("#service-enquiry-selected-name").textContent = serviceName;
  document.querySelector("#service-enquiry-selected-package").textContent =
    selectedPackage === serviceName ? "Service enquiry" : `Selected option: ${selectedPackage}`;

  const summaryRows = [
    `<div><span>Starting price</span><strong>${esc(price)}</strong></div>`,
    `<div><span>Typical timeline</span><strong>${esc(timeline)}</strong></div>`,
    `<div><span>Included scope</span><ul>${deliverables.slice(0, 5).map((deliverable) => `<li>${esc(deliverable)}</li>`).join("")}</ul></div>`
  ];
  if (notes) summaryRows.push(`<div><span>Scope note</span><strong>${esc(notes)}</strong></div>`);
  document.querySelector("#service-enquiry-summary").innerHTML = summaryRows.join("");

  document.querySelector("#service-specific-fields").innerHTML =
    getIntakeFields(selectedItem, selectedPillar, isPolitical).map(renderIntakeField).join("");
  const complianceField = document.querySelector("#service-political-compliance");
  complianceField.hidden = !isPolitical;
  complianceChoice.required = isPolitical;
  if (params.get("estimate")) {
    document.querySelector("#service-budget").value = params.get("estimate").slice(0, 300);
  }
  if (params.get("notes")) {
    form.elements.description.value = params.get("notes").slice(0, 3500);
  }
  return getProjectType(selectedItem, selectedPillar, isPolitical);
}

function saveDraft() {
  const draft = Array.from(form.elements)
    .filter((control) => control.name)
    .map((control, index) => ({
      index,
      name: control.name,
      value: control.value,
      checked: Boolean(control.checked),
      type: control.type
    }));
  try {
    sessionStorage.setItem(draftKey, JSON.stringify(draft));
    return true;
  } catch (error) {
    console.error("Unable to preserve this service enquiry before sign-in.", error);
    return false;
  }
}

function restoreDraft() {
  try {
    const saved = sessionStorage.getItem(draftKey);
    if (!saved) return;
    const draft = JSON.parse(saved);
    if (!Array.isArray(draft)) throw new Error("Saved service enquiry has an invalid format.");
    const controls = Array.from(form.elements).filter((control) => control.name);
    for (const entry of draft) {
      const control = controls[entry.index];
      if (!control || control.name !== entry.name) continue;
      if (entry.type === "checkbox" || entry.type === "radio") control.checked = Boolean(entry.checked);
      else control.value = String(entry.value ?? "");
    }
    sessionStorage.removeItem(draftKey);
  } catch (error) {
    console.error("Unable to restore the saved service enquiry.", error);
    authState.textContent = "Your saved form could not be restored. Please review it before submitting.";
  }
}

function getLoginHref(switchAccount = false) {
  const loginParams = new URLSearchParams({
    role: "CLIENT",
    redirect: `${window.location.pathname.split("/").pop()}${window.location.search}${window.location.hash}`
  });
  if (switchAccount) loginParams.set("switch", "1");
  return `login.html?${loginParams.toString()}`;
}

function showStatus(message, isError = false) {
  status.replaceChildren();
  const heading = document.createElement("strong");
  heading.textContent = isError ? "Unable to submit this enquiry." : "Enquiry received.";
  const detail = document.createElement("span");
  detail.textContent = message;
  status.append(heading, detail);
  status.classList.toggle("is-error", isError);
  status.hidden = false;
  status.focus();
}

async function checkAccount() {
  authState.hidden = false;
  try {
    const account = await api("/api/auth/me");
    if (!account.user) {
      window.location.replace(getLoginHref());
      return;
    }
    if (account.user.role !== "CLIENT") {
      authState.replaceChildren();
      const message = document.createElement("p");
      message.textContent = "A Client / Brand account is required to send a service enquiry.";
      const link = document.createElement("a");
      link.href = getLoginHref(true);
      link.textContent = "Sign in with a client account";
      authState.append(message, link);
      return;
    }

    restoreDraft();
    const nameInput = form.elements.fullName;
    const emailInput = form.elements.email;
    if (!nameInput.value.trim()) nameInput.value = account.user.name;
    emailInput.value = account.user.email;
    emailInput.readOnly = true;
    authState.hidden = true;
    form.hidden = false;
  } catch (error) {
    authState.textContent = `Unable to verify your account: ${error.message}. Please reload this page to try again.`;
    console.error("Service enquiry account check failed.", error);
  }
}

function submitEnquiry(event, projectType) {
  event.preventDefault();
  if (isPolitical && !complianceChoice.checked) {
    complianceChoice.setCustomValidity("Confirm the political campaign compliance requirements to continue.");
    complianceChoice.reportValidity();
    complianceChoice.focus();
    return;
  }
  complianceChoice.setCustomValidity("");

  const referenceLinks = references.value.split("\n").map((link) => link.trim()).filter(Boolean);
  const hasInvalidReference = referenceLinks.some((link) => {
    try {
      return !["http:", "https:"].includes(new URL(link).protocol);
    } catch {
      return true;
    }
  });
  references.setCustomValidity(hasInvalidReference ? "Enter complete http:// or https:// links, one per line." : "");
  if (!form.reportValidity()) return;

  const details = Array.from(form.querySelectorAll("[data-service-field]"))
    .map((field) => ({ label: field.dataset.serviceField, value: field.value.trim() }))
    .filter((field) => field.value)
    .map((field) => `${field.label}: ${field.value}`);
  const description = [
    form.elements.description.value.trim(),
    ...details
  ].filter(Boolean);
  if (isPolitical) {
    const campaignArea = form.elements.specific_campaignArea.value.trim();
    description.push(`Constituency/district: ${campaignArea}`);
    description.push("Political campaign compliance: Client confirmed applicable Meta authorization/disclaimers, ECI/MCMC requirements and transparent campaign expenditure records.");
  }

  const payload = {
    fullName: form.elements.fullName.value.trim(),
    email: form.elements.email.value.trim(),
    phone: form.elements.phone.value.trim(),
    company: form.elements.company.value.trim(),
    projectType,
    services: [selectedItem?.serviceValue || selectedPillar.label],
    selectedPackage,
    description: description.join("\n\n"),
    budget: form.elements.budget.value.trim(),
    timeline: form.elements.timeline.value,
    references: referenceLinks
  };

  fetch("/api/enquiries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(payload)
  })
    .then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(data.error || `Submission failed (${response.status})`);
        error.status = response.status;
        throw error;
      }
      sendFormSubmitNotification(payload, data.enquiry.refCode);
      sessionStorage.removeItem(draftKey);
      showStatus(`Reference ${data.enquiry.refCode}. Our studio team will review your brief and share a quotation in the Client Portal.`);
      form.querySelectorAll("input, select, textarea, button").forEach((control) => {
        control.disabled = true;
      });
    })
    .catch((error) => {
      if (error.status === 401) {
        if (saveDraft()) {
          window.location.assign(getLoginHref());
          return;
        }
        showStatus("Your sign-in expired, and this browser could not preserve the form. Copy your brief before signing in again.", true);
        return;
      }
      if (error.status === 403) {
        authState.replaceChildren();
        const message = document.createElement("p");
        message.textContent = "A Client / Brand account is required to send this enquiry.";
        const link = document.createElement("a");
        link.href = getLoginHref(true);
        link.textContent = "Sign in with a client account";
        authState.append(message, link);
        authState.hidden = false;
        form.hidden = true;
        return;
      }
      showStatus(error.message || "Please try again.", true);
    });
}

async function init() {
  if ((!itemId && !pillarId) || (itemId && pillarId)) {
    renderUnavailable();
    return;
  }

  try {
    const response = await fetch("/api/services");
    if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
    const catalog = await response.json();
    if (Array.isArray(catalog.services)) catalogServices = catalog.services;
    if (Array.isArray(catalog.agencyPillars)) servicePillars = catalog.agencyPillars;
    if (Array.isArray(catalog.servicePackages)) servicePackages = catalog.servicePackages;
  } catch (error) {
    console.warn("Using the local service catalog for this enquiry.", error);
  }

  const selection = {
    item: catalogServices.find((service) => service.id === itemId) || null,
    pillar: servicePillars.find((service) => service.id === pillarId) || null
  };
  if (!selection.item && !selection.pillar) {
    renderUnavailable();
    return;
  }

  const projectType = renderService(selection);
  form.addEventListener("submit", (event) => submitEnquiry(event, projectType));
  references.addEventListener("input", () => references.setCustomValidity(""));
  checkAccount();
}

init();
