import { api, esc, sendFormSubmitNotification } from "./portal-common.js";
import {
  AGENCY_SERVICE_PILLARS as FALLBACK_PILLARS,
  calculatePackageBuilderEstimate,
  buildServiceEnquiryUrl,
  FAQ_ITEMS,
  PACKAGE_BUILDER_ITEMS as FALLBACK_BUILDER_ITEMS,
  SERVICE_CATEGORIES as FALLBACK_CATEGORIES,
  SERVICE_PACKAGES as FALLBACK_PACKAGES,
  SERVICE_ITEMS as FALLBACK_SERVICES,
  formatInr
} from "./service-catalog.js";

let catalogServices = FALLBACK_SERVICES;
let catalogCategories = FALLBACK_CATEGORIES;
let builderItems = FALLBACK_BUILDER_ITEMS;
let agencyPillars = FALLBACK_PILLARS;
let servicePackages = FALLBACK_PACKAGES;
let activeDiscoveryTab = "all";

const builderState = new Map(
  builderItems.map((item) => [
    item.id,
    { selected: false, qty: item.defaultQty }
  ])
);

const DISCOVERY_TABS = [
  { id: "all", label: "All Services", match: () => true },
  {
    id: "pr",
    label: "PR & Reputation",
    match: (s) => [
      "pr-media-relations",
      "political-campaign-run",
      "political-leader-branding",
      "personal-branding"
    ].includes(s.id)
  },
  {
    id: "campaigns",
    label: "Campaigns & Ads",
    match: (s) => ["political-campaigns", "ads-management", "ad-production"].includes(s.categoryId)
  },
  {
    id: "political",
    label: "Political Campaigns",
    match: (s) => s.categoryId === "political-campaigns"
  },
  {
    id: "video-production",
    label: "Video & Ad Shoots",
    match: (s) => ["ad-production", "video-shoot"].includes(s.categoryId) || s.id === "political-campaign-video-production"
  },
  {
    id: "video-editing",
    label: "Video Editing",
    match: (s) => s.categoryId === "video-editing"
  },
  {
    id: "photography",
    label: "Photography",
    match: (s) => s.categoryId === "photography"
  },
  {
    id: "film-branding",
    label: "Creative & Social",
    match: (s) => s.categoryId === "more-creative" || s.categoryId === "social-media" || s.id === "political-social-media-management"
  }
];

function buildBookingUrl(item) {
  if (item.id === "political-campaign-run") return "political-campaign-run.html";
  return buildServiceEnquiryUrl({
    itemId: item.id,
    packageName: `${item.name} (${item.priceLabel})`
  });
}

function renderServiceTabs() {
  const mount = document.querySelector("#service-category-tabs");
  if (!mount) return;

  mount.innerHTML = DISCOVERY_TABS.map(
    (t) =>
      `<button type="button" class="market-tab" role="tab" data-cat="${esc(t.id)}" aria-selected="${activeDiscoveryTab === t.id}">${esc(t.label)}</button>`
  ).join("");

  mount.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeDiscoveryTab = btn.dataset.cat;
      renderServiceTabs();
      renderServiceCards();
    });
  });
}

function renderServiceCards() {
  const mount = document.querySelector("#service-market-grid");
  if (!mount) return;
  const tab = DISCOVERY_TABS.find((t) => t.id === activeDiscoveryTab) || DISCOVERY_TABS[0];
  const items = catalogServices.filter(tab.match);
  if (activeDiscoveryTab === "political") {
    items.sort((a, b) => Number(b.id === "political-campaign-run") - Number(a.id === "political-campaign-run"));
  }

  mount.innerHTML = items
    .map(
      (item) => `
      <article class="service-market-card ${item.id === "political-campaign-run" ? "is-election-featured" : ""}">
        <div class="service-market-media">
          <img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy" />
          <span class="service-market-cat">${esc(item.categoryLabel)}</span>
          ${item.id === "political-campaign-run" ? '<span class="service-market-feature-label">POLITICAL CAMPAIGNS</span>' : ""}
        </div>
        <div class="service-market-body">
          <span class="service-market-price">${esc(item.priceLabel)}</span>
          <h3>${esc(item.name)}</h3>
          <p class="service-market-desc">${esc(item.shortDescription)}</p>
          <ul class="service-meta-list">
            <li><strong>Deliverables:</strong> ${esc(item.deliverables.join(" · "))}</li>
            <li><strong>Timeline &amp; Revisions:</strong> ${esc(item.timeline)} &middot; ${esc(item.revisions)}</li>
            <li><strong>Optional add-ons:</strong> ${esc(item.optionalAddOns.join(" · "))}</li>
          </ul>
          ${item.notes ? `<p class="service-note-box">${esc(item.notes)}</p>` : ""}
          <div class="service-market-foot">
            <a class="book-btn" href="${esc(buildBookingUrl(item))}">${item.id === "political-campaign-run" ? "View package & book" : "Book Service"} &nearr;</a>
          </div>
        </div>
      </article>
    `
    )
    .join("");
}

function renderAgencyPillars() {
  const mount = document.querySelector("#agency-pillar-grid");
  if (!mount) return;
  const showPricing = mount.dataset.showPricing !== "false";
  const packageByPillar = new Map(servicePackages.map((servicePackage) => [servicePackage.pillarId, servicePackage]));
  const serviceById = new Map(catalogServices.map((service) => [service.id, service]));
  mount.innerHTML = agencyPillars.map((pillar, index) => {
    const servicePackage = packageByPillar.get(pillar.id);
    const firstPlan = servicePackage?.plans?.[0];
    const firstService = (servicePackage?.serviceItemIds || pillar.serviceItemIds || [])
      .map((id) => serviceById.get(id))
      .find(Boolean);
    const serviceExamples = (pillar.serviceItemIds || [])
      .map((id) => serviceById.get(id))
      .filter(Boolean);
    const exampleText = serviceExamples.slice(0, 2).map((service) => service.name).join(" · ");
    const additionalCount = Math.max(0, serviceExamples.length - 2);
    return `
    <article class="agency-pillar-card ${pillar.featured ? "agency-pillar-featured" : ""}" data-pillar-id="${esc(pillar.id)}" style="--pillar-index:${index}">
      <div class="pillar-zig-text">
        <div class="agency-pillar-card-top">
          <span class="agency-pillar-number">${String(index + 1).padStart(2, "0")}</span>
          <span class="agency-pillar-kicker">${pillar.id === "political-campaign-management" ? "SPECIALIST PRACTICE" : "AGENCY SERVICE"}</span>
        </div>
        <h3>${esc(pillar.label)}</h3>
        <p>${esc(pillar.shortDescription)}</p>
      </div>
      <div class="pillar-zig-card">
        <div class="agency-pillar-examples">
          <span>AVAILABLE SERVICES</span>
          <strong>${esc(exampleText || "Scope tailored to your brief")}${additionalCount ? ` <small>+${additionalCount} more</small>` : ""}</strong>
        </div>
        ${showPricing ? `
          <div class="agency-pillar-price">
            <span>STARTING POINT</span>
            <strong>${esc(firstPlan?.priceLabel || firstService?.priceLabel || "Custom quotation")}</strong>
            <small>${esc(servicePackage?.priceNote || firstService?.notes || "Final scope is confirmed in your proposal.")}</small>
          </div>
        ` : ""}
        <a href="${esc(pillar.detailHref)}">Explore service <span aria-hidden="true">&nearr;</span></a>
      </div>
    </article>
    `;
  }).join("");
}

function renderAgencyCatalogFacts() {
  const mount = document.querySelector("#agency-market-facts");
  if (!mount) return;
  const pricedItems = builderItems.filter((item) => !item.quoteOnly).length;
  const quoteItems = builderItems.filter((item) => item.quoteOnly).length;
  const facts = [
    { value: String(catalogCategories.length), label: "existing service categories" },
    { value: String(catalogServices.length), label: "listed service options" },
    { value: String(pricedItems), label: "builder items with starting rates" },
    { value: String(quoteItems), label: "builder items quoted to scope" }
  ];
  mount.innerHTML = facts.map((fact) => `
    <div><strong>${esc(fact.value)}</strong><span>${esc(fact.label)}</span></div>
  `).join("");
}

function renderAgencyPackages() {
  const mount = document.querySelector("#agency-package-grid");
  if (!mount) return;
  const pillarById = new Map(agencyPillars.map((pillar) => [pillar.id, pillar]));
  const serviceById = new Map(catalogServices.map((service) => [service.id, service]));
  mount.innerHTML = servicePackages.map((servicePackage) => {
    const pillar = pillarById.get(servicePackage.pillarId);
    if (!pillar) return "";
    const plans = servicePackage.plans || (servicePackage.serviceItemIds || [])
      .map((id) => serviceById.get(id))
      .filter(Boolean)
      .map((service) => ({ name: service.name, priceLabel: service.priceLabel }));
    return `
      <article class="agency-package-card">
        <div class="agency-package-heading">
          <span>${esc(pillar.label)}</span>
          <h3>${esc(servicePackage.title)}</h3>
        </div>
        <ul>${plans.map((plan) => `<li><span>${esc(plan.name)}</span><strong>${esc(plan.priceLabel)}</strong></li>`).join("")}</ul>
        <p>${esc(servicePackage.priceNote || "Final deliverables and scope are confirmed in your proposal.")}</p>
        <a href="${esc(buildServiceEnquiryUrl({ pillarId: pillar.id, packageName: servicePackage.title }))}">Discuss this service <span aria-hidden="true">&nearr;</span></a>
      </article>
    `;
  }).join("");
}

function renderPackageBuilder() {
  const listMount = document.querySelector("#builder-list");
  if (!listMount) return;

  listMount.innerHTML = builderItems.map((item) => {
    const state = builderState.get(item.id) || { selected: false, qty: item.defaultQty };
    return `
      <div class="builder-row ${state.selected ? "is-selected" : ""}">
        <input type="checkbox" id="bld-${esc(item.id)}" data-bld-check="${esc(item.id)}" ${state.selected ? "checked" : ""} />
        <label class="builder-row-info" for="bld-${esc(item.id)}">
          <strong>${esc(item.label)}</strong>
          <span>${item.quoteOnly ? "Custom quotation" : `Starting at ${formatInr(item.unitPriceInr)} / ${esc(item.unit)}`}</span>
        </label>
        <div class="qty-control">
          ${item.quoteOnly
            ? '<span class="muted-note" style="font-size:10px">Scoped to brief</span>'
            : `<label for="qty-${esc(item.id)}" class="muted-note" style="font-size:10px">Qty</label>
               <input id="qty-${esc(item.id)}" type="number" min="1" max="${item.maxQty}" value="${state.qty}" data-bld-qty="${esc(item.id)}" ${state.selected ? "" : "disabled"} />`}
        </div>
      </div>
    `;
  }).join("");

  listMount.querySelectorAll("[data-bld-check]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const s = builderState.get(cb.dataset.bldCheck);
      s.selected = cb.checked;
      renderPackageBuilder();
      updateBuilderSummary();
    });
  });

  listMount.querySelectorAll("[data-bld-qty]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const item = builderItems.find((i) => i.id === inp.dataset.bldQty);
      const val = Math.max(1, Math.min(item.maxQty, Number(inp.value) || 1));
      builderState.get(inp.dataset.bldQty).qty = val;
      updateBuilderSummary();
    });
  });

  updateBuilderSummary();
}

function updateBuilderSummary() {
  const estimateEl = document.querySelector("#builder-estimate");
  const listEl = document.querySelector("#builder-selected-list");
  const ctaEl = document.querySelector("#builder-book-cta");
  if (!estimateEl || !listEl || !ctaEl) return;

  const estimate = calculatePackageBuilderEstimate(builderItems, builderState);
  const chosen = [];
  const serviceValues = new Set();

  for (const selection of estimate.selectedItems) {
    const { item, quantity, amount } = selection;
    chosen.push(selection.quoteOnly
      ? `${item.label} (custom quotation)`
      : `${quantity}x ${item.label} (${formatInr(amount)})`);
    serviceValues.add(item.serviceValue);
  }

  if (chosen.length === 0) {
    estimateEl.textContent = "Select services";
    estimateEl.style.fontSize = "clamp(22px, 2.5vw, 28px)";
    listEl.innerHTML = "<li>Choose one or more services on the left to calculate an indicative baseline estimate.</li>";
    ctaEl.textContent = "Request Custom Quote ↗";
    ctaEl.setAttribute("href", "start-project.html?type=other");
    return;
  }

  estimateEl.textContent = estimate.total > 0
    ? `Indicative ~${formatInr(estimate.total)}${estimate.requiresQuote ? " + custom quotation" : ""}`
    : "Custom quotation required";
  estimateEl.style.fontSize = "";
  listEl.innerHTML = chosen.map((c) => `<li>${esc(c)}</li>`).join("");
  ctaEl.innerHTML = `${estimate.requiresQuote ? "Request Custom Quote" : "Book Custom Package"} <span aria-hidden="true">&nearr;</span>`;

  const params = new URLSearchParams();
  params.set("type", "other");
  params.set("services", [...serviceValues].join(","));
  params.set("pkg", `Custom Package: ${chosen.join(" + ")}`);
  params.set("estimate", estimate.requiresQuote
    ? `${estimate.total > 0 ? `Indicative baseline: ${formatInr(estimate.total)} plus ` : ""}custom quotation required (excluding advertising spend and third-party costs)`
    : `Indicative estimate: ${formatInr(estimate.total)} (excluding advertising spend and third-party costs)`);
  params.set("notes", `Selected services via Package Builder:\n- ${chosen.join("\n- ")}\n${estimate.requiresQuote ? "At least one selected service requires a custom quotation." : `Indicative Estimate: ${formatInr(estimate.total)}`}`);
  ctaEl.setAttribute("href", `start-project.html?${params.toString()}`);
}

function renderFaq() {
  const mount = document.querySelector("#faq-list");
  if (!mount) return;
  const items = FAQ_ITEMS
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const priority = Number(/political|election/i.test(b.item.q)) - Number(/political|election/i.test(a.item.q));
      return priority || a.index - b.index;
    })
    .map(({ item }) => item);
  mount.innerHTML = items.map(
    (f) => `
    <details class="faq-item">
      <summary>${esc(f.q)}</summary>
      <p>${esc(f.a)}</p>
    </details>
  `
  ).join("");
}

function getQuickCampaignLoginHref(switchAccount = false) {
  const params = new URLSearchParams({
    role: "CLIENT",
    redirect: "index.html?resumeQuickCampaign=1#quick-campaign-form"
  });
  if (switchAccount) params.set("switch", "1");
  return `login.html?${params.toString()}`;
}

function saveQuickCampaignDraft(form) {
  const controls = Array.from(form.elements).filter((control) => control.name);
  const draft = controls.map((control, index) => ({
    index,
    name: control.name,
    value: control.value,
    checked: Boolean(control.checked),
    type: control.type
  }));
  try {
    sessionStorage.setItem("quick-campaign-draft", JSON.stringify(draft));
    return true;
  } catch (error) {
    console.error("Unable to preserve the campaign enquiry before sign-in.", error);
    return false;
  }
}

function restoreQuickCampaignDraft(form) {
  if (new URLSearchParams(window.location.search).get("resumeQuickCampaign") !== "1") return "missing";
  try {
    const serialized = sessionStorage.getItem("quick-campaign-draft");
    if (!serialized) return "missing";
    const draft = JSON.parse(serialized);
    if (!Array.isArray(draft)) throw new Error("Saved form data has an invalid format.");
    const controls = Array.from(form.elements).filter((control) => control.name);
    for (const entry of draft) {
      const control = controls[entry.index];
      if (!control || control.name !== entry.name) continue;
      if (entry.type === "checkbox" || entry.type === "radio") control.checked = Boolean(entry.checked);
      else control.value = String(entry.value ?? "");
    }
    sessionStorage.removeItem("quick-campaign-draft");
    return "restored";
  } catch (error) {
    console.error("Unable to restore the campaign enquiry.", error);
    return "failed";
  } finally {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete("resumeQuickCampaign");
    window.history.replaceState(null, "", `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
  }
}

function bindQuickCampaignForm() {
  const form = document.querySelector("#quick-campaign-form");
  const statusEl = document.querySelector("#quick-campaign-status");
  if (!form || !statusEl) return;
  const draftStatus = restoreQuickCampaignDraft(form);
  const typeSelect = form.elements.projectType;
  const complianceField = form.querySelector("#quick-compliance-field");
  const complianceChoice = form.elements.politicalCompliance;
  const constituencyField = form.elements.constituency;
  const constituencyLabel = form.querySelector('label[for="qc-constituency"]');
  const updatePoliticalCompliance = () => {
    const isPolitical = typeSelect.value === "Political / Election Campaign";
    complianceField.hidden = !isPolitical;
    complianceChoice.required = isPolitical;
    constituencyField.required = isPolitical;
    constituencyLabel.textContent = isPolitical ? "Constituency / District *" : "Campaign area / location";
    constituencyField.placeholder = isPolitical ? "e.g. Lucknow, Bareilly or Gorakhpur" : "Optional; e.g. city, district or market";
    if (!isPolitical) complianceChoice.checked = false;
  };
  typeSelect.addEventListener("change", updatePoliticalCompliance);
  updatePoliticalCompliance();
  if (draftStatus === "failed") {
    statusEl.hidden = false;
    statusEl.textContent = "Your saved campaign enquiry could not be restored. Please review the form before submitting.";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const projectType = String(fd.get("projectType") || "");
    const isPolitical = projectType === "Political / Election Campaign";
    if (isPolitical && !complianceChoice.checked) {
      complianceChoice.setCustomValidity("Confirm political campaign authorization and compliance requirements.");
      complianceChoice.reportValidity();
      complianceChoice.focus();
      return;
    }
    complianceChoice.setCustomValidity("");
    try {
      const authContext = await api("/api/auth/me");
      if (!authContext.user) {
        if (!saveQuickCampaignDraft(form)) {
          statusEl.hidden = false;
          statusEl.style.color = "#ff765e";
          statusEl.textContent = "Sign-in is required, but this browser could not preserve your brief. Copy it before opening the login page.";
          return;
        }
        window.location.assign(getQuickCampaignLoginHref());
        return;
      }
      if (authContext.user.role !== "CLIENT") {
        if (!saveQuickCampaignDraft(form)) {
          statusEl.hidden = false;
          statusEl.style.color = "#ff765e";
          statusEl.textContent = "A Client / Brand account is required, and this browser could not preserve your brief. Copy it before switching accounts.";
          return;
        }
        statusEl.hidden = false;
        statusEl.style.color = "#ff765e";
        statusEl.replaceChildren(
          document.createTextNode("A Client / Brand account is required to send a project enquiry. "),
          Object.assign(document.createElement("a"), {
            href: getQuickCampaignLoginHref(true),
            textContent: "Sign in with a client account"
          })
        );
        return;
      }
    } catch (error) {
      statusEl.hidden = false;
      statusEl.style.color = "#ff765e";
      statusEl.textContent = error.message || "Unable to verify your sign-in. Please try again.";
      return;
    }
    const constituency = String(fd.get("constituency") || "").trim();
    const campaignBrief = String(fd.get("description") || "").trim();
    const serviceMap = {
      "Digital PR & Personal Branding": "PR and media relations",
      "Political / Election Campaign": "Political campaign and voter outreach",
      "Meta Ads & Performance Marketing": "Meta Ads",
      "Brand & Product Growth": "Brand and product growth",
      "Content Production & Creative Media": "Content strategy and production",
      "Social Media Management": "Social media management",
      "Influencer & Creator Marketing": "Influencer and creator marketing",
      "Other / Custom Project": "Other / Custom Project"
    };
    const payload = {
      fullName: String(fd.get("fullName") || "").trim(),
      email: String(fd.get("email") || "").trim(),
      phone: String(fd.get("phone") || "").trim(),
      company: String(fd.get("company") || "").trim(),
      projectType,
      services: [serviceMap[projectType] || "Other / Custom Project"],
      selectedPackage: `360° Agency Enquiry — ${projectType}`,
      description: `${isPolitical ? `Uttar Pradesh constituency/district: ${constituency}\n\n` : (constituency ? `Campaign area/location: ${constituency}\n\n` : "")}Project brief: ${campaignBrief}${isPolitical ? "\n\nPolitical campaign compliance: Client confirmed applicable Meta authorization/disclaimers, ECI/MCMC requirements and transparent campaign expenditure records." : ""}`,
      timeline: String(fd.get("timeline") || "Within 1 month")
    };

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const error = new Error(data.error || `Submission failed (${res.status})`);
        error.status = res.status;
        throw error;
      }
      sendFormSubmitNotification(payload, data.enquiry.refCode);
      statusEl.hidden = false;
      statusEl.style.color = "#d8f36a";
      statusEl.textContent = `Project brief received — Reference ${data.enquiry.refCode}. Track in Client Portal.`;
      form.reset();
      updatePoliticalCompliance();
    } catch (err) {
      if (err.status === 401 && saveQuickCampaignDraft(form)) {
        window.location.assign(getQuickCampaignLoginHref());
        return;
      }
      statusEl.hidden = false;
      statusEl.style.color = "#ff765e";
      statusEl.textContent = err.message || "Unable to submit brief right now.";
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

async function initMarketplace() {
  try {
    const res = await fetch("/api/services");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        catalogCategories = data.categories;
      }
      if (Array.isArray(data.services) && data.services.length > 0) {
        catalogServices = data.services;
      }
      if (Array.isArray(data.agencyPillars) && data.agencyPillars.length > 0) {
        agencyPillars = data.agencyPillars;
      }
      if (Array.isArray(data.servicePackages) && data.servicePackages.length > 0) {
        servicePackages = data.servicePackages;
      }
      if (Array.isArray(data.packageBuilderItems) && data.packageBuilderItems.length > 0) {
        builderItems = data.packageBuilderItems;
        for (const item of builderItems) {
          if (!builderState.has(item.id)) {
            builderState.set(item.id, { selected: false, qty: item.defaultQty });
          }
        }
      }
    }
  } catch {
    // Fallback to imported centralized service-catalog.js
  }

  renderAgencyPillars();
  renderAgencyCatalogFacts();
  renderAgencyPackages();
  renderServiceTabs();
  renderServiceCards();
  renderPackageBuilder();
  renderFaq();
  bindQuickCampaignForm();
}

initMarketplace();
