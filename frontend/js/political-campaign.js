import { esc } from "./portal-common.js";
import { buildServiceEnquiryUrl, SERVICE_ITEMS, SERVICE_PACKAGES } from "./service-catalog.js";

let serviceItems = SERVICE_ITEMS;
let servicePackages = SERVICE_PACKAGES;
const pricingMount = document.querySelector("#campaign-pricing-grid");
const addOnMount = document.querySelector("#campaign-addon-pricing-grid");

function buildCampaignEnquiryUrl(packageName, estimate) {
  return buildServiceEnquiryUrl({
    itemId: "political-campaign-run",
    packageName,
    estimate
  });
}

function renderCampaignPricing() {
  const campaignPackage = servicePackages.find((item) => item.pillarId === "political-campaign-management");
  if (pricingMount) {
    if (!campaignPackage || !Array.isArray(campaignPackage.plans) || campaignPackage.plans.length === 0) {
      pricingMount.textContent = "Campaign pricing is unavailable. Please contact us for a current quotation.";
      console.error("Political campaign pricing is missing from SERVICE_PACKAGES.");
    } else {
      pricingMount.innerHTML = campaignPackage.plans.map((plan) => {
        const estimate = `Indicative monthly studio fee: ${plan.priceLabel}; media spend and third-party costs are separate.`;
        const packageName = `Political PR & Campaign Management — ${plan.name}`;
        return `
          <article class="campaign-pricing-card">
            <p class="campaign-pricing-kicker">MONTHLY STUDIO FEE</p>
            <h3>${esc(plan.name)}</h3>
            <p class="campaign-pricing-amount">${esc(plan.priceLabel)}</p>
            <p class="campaign-pricing-scope">Campaign workstreams, deliverables, production volume, review rounds and timing are confirmed in your written proposal. No fixed output count is implied by this range.</p>
            <p class="campaign-pricing-exclusion">${esc(campaignPackage.priceNote || "Media spend and third-party costs are separate unless included in writing.")}</p>
            <a href="${esc(buildCampaignEnquiryUrl(packageName, estimate))}">Discuss this option <span aria-hidden="true">&nearr;</span></a>
          </article>
        `;
      }).join("");
    }
  }

  if (addOnMount) {
    const relatedServiceIds = [
      "ads-management",
      "pr-media-relations",
      "political-leader-branding",
      "political-campaign-video-production",
      "political-social-media-management"
    ];
    const serviceById = new Map(serviceItems.map((service) => [service.id, service]));
    const missingIds = relatedServiceIds.filter((id) => !serviceById.has(id));
    if (missingIds.length > 0) {
      console.error("Related political service pricing is missing from SERVICE_ITEMS:", missingIds);
    }

    addOnMount.innerHTML = relatedServiceIds
      .map((id) => serviceById.get(id))
      .filter(Boolean)
      .map((service) => {
        const href = buildServiceEnquiryUrl({
          itemId: service.id,
          packageName: service.name,
          estimate: service.startingPriceInr ? service.priceLabel : ""
        });
        return `
          <article class="campaign-addon-card">
            <div class="campaign-addon-card-heading">
              <h4>${esc(service.name)}</h4>
              <strong>${esc(service.priceLabel)}</strong>
            </div>
            <p>${esc(service.shortDescription)}</p>
            ${service.notes ? `<small>${esc(service.notes)}</small>` : ""}
            <a href="${esc(href)}">Request details <span aria-hidden="true">&nearr;</span></a>
          </article>
        `;
      }).join("");
  }
}

async function initCampaignPricing() {
  try {
    const response = await fetch("/api/services", { credentials: "same-origin" });
    if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
    const catalog = await response.json();
    if (Array.isArray(catalog.services)) serviceItems = catalog.services;
    if (Array.isArray(catalog.servicePackages)) servicePackages = catalog.servicePackages;
  } catch (error) {
    console.error("Unable to load current campaign pricing; showing catalog defaults.", error);
  }
  renderCampaignPricing();
}

initCampaignPricing();
