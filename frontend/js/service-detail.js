import { esc } from "./portal-common.js";
import {
  AGENCY_SERVICE_PILLARS,
  buildServiceEnquiryUrl,
  SERVICE_ITEMS,
  SERVICE_PACKAGES
} from "./service-catalog.js";

const serviceId = new URLSearchParams(window.location.search).get("service");
const pillar = AGENCY_SERVICE_PILLARS.find((item) => item.id === serviceId);
const packageGrid = document.querySelector("#service-detail-package-grid");
let serviceItems = SERVICE_ITEMS;
let servicePackages = SERVICE_PACKAGES;

function renderList(selector, items) {
  const mount = document.querySelector(selector);
  if (mount) mount.innerHTML = items.map((item) => `<li>${esc(item)}</li>`).join("");
}

function renderPage(data) {
  if (!data) {
    document.title = "Service Not Found | Last One Studio";
    document.querySelector("#service-detail-kicker").textContent = "SERVICE NOT FOUND";
    document.querySelector("#service-detail-title").innerHTML = "Let's find the<br /><em>right service.</em>";
    document.querySelector("#service-detail-lede").textContent = "Explore our agency services or tell us about your brief.";
    document.querySelector("#service-detail-overview-copy").textContent = "Browse the full service directory to find a practice that fits your goals.";
    document.querySelector("#service-detail-problems").innerHTML = "";
    document.querySelector("#service-detail-capabilities").innerHTML = "";
    packageGrid.innerHTML = '<p class="service-detail-empty">Please choose a service from the agency directory.</p>';
    document.querySelector("#service-detail-faq-list").innerHTML = "";
    return;
  }

  document.title = data.seoTitle;
  document.querySelector('meta[name="description"]').setAttribute("content", data.seoDescription);
  document.querySelector("#service-detail-kicker").textContent = data.label;
  document.querySelector("#service-detail-title").innerHTML = `${esc(data.label)}<br /><em>for your next move.</em>`;
  document.querySelector("#service-detail-lede").textContent = data.shortDescription;
  document.querySelector("#service-detail-overview-copy").textContent = data.overview;
  document.querySelector("#service-detail-book").href = buildEnquiryUrl(data);
  document.querySelector("#service-detail-bottom-book").href = buildEnquiryUrl(data);
  renderList("#service-detail-problems", data.problems || []);
  renderList("#service-detail-capabilities", data.capabilities || []);

  const serviceById = new Map(serviceItems.map((service) => [service.id, service]));
  const packageData = servicePackages.find((item) => item.pillarId === data.id);
  const plans = packageData?.plans || (packageData?.serviceItemIds || data.serviceItemIds || [])
    .map((id) => serviceById.get(id))
    .filter(Boolean)
    .map((service) => ({ name: service.name, priceLabel: service.priceLabel }));
  packageGrid.innerHTML = plans.length
    ? plans.map((plan) => `
      <article class="service-detail-package-card">
        <span>${esc(data.label)}</span>
        <h3>${esc(plan.name)}</h3>
        <strong>${esc(plan.priceLabel)}</strong>
        <p>${esc(packageData?.priceNote || "Scope and exact deliverables are confirmed in a written proposal.")}</p>
        <a href="${esc(buildEnquiryUrl(data, plan.name))}">Discuss this option <span aria-hidden="true">&nearr;</span></a>
      </article>
    `).join("")
    : '<p class="service-detail-empty">Pricing is scoped to the brief. Request a custom quotation.</p>';

  const faqMount = document.querySelector("#service-detail-faq-list");
  faqMount.innerHTML = (data.faqs || []).map((faq) => `
    <details><summary>${esc(faq.question)}</summary><p>${esc(faq.answer)}</p></details>
  `).join("");
}

function buildEnquiryUrl(data, packageName = "") {
  return buildServiceEnquiryUrl({
    pillarId: data.id,
    packageName: packageName ? `${data.label} — ${packageName}` : data.label
  });
}

async function init() {
  if (!pillar) {
    renderPage(null);
    return;
  }
  try {
    const response = await fetch("/api/services");
    if (response.ok) {
      const catalog = await response.json();
      const livePillar = catalog.agencyPillars?.find((item) => item.id === pillar.id);
      if (livePillar) {
        if (Array.isArray(catalog.services)) serviceItems = catalog.services;
        if (Array.isArray(catalog.servicePackages)) servicePackages = catalog.servicePackages;
        renderPage(livePillar);
        return;
      }
    }
  } catch {
    // The local catalog keeps the service page available if the API is offline.
  }
  renderPage(pillar);
}

init();
