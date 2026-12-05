import { esc } from "./portal-common.js";
import {
  FAQ_ITEMS,
  PACKAGE_BUILDER_ITEMS as FALLBACK_BUILDER_ITEMS,
  SERVICE_ITEMS as FALLBACK_SERVICES,
  formatInr
} from "./service-catalog.js";

let catalogServices = FALLBACK_SERVICES;
let builderItems = FALLBACK_BUILDER_ITEMS;
let activeDiscoveryTab = "all";
let activePricingGroup = "all";

const builderState = new Map(
  builderItems.map((item) => [item.id, { selected: false, qty: item.defaultQty }])
);

const NEED_TODAY_CARDS = [
  {
    serviceId: "ads-management",
    title: "RUN ADS",
    highlights: "Meta Ads · Instagram Ads · Facebook Ads · Google Ads · YouTube Ads",
    filterTab: "advertising"
  },
  {
    serviceId: "ad-production-basic",
    title: "AD SHOOT",
    highlights: "Product Advertisement · Brand Commercial · Promotional Films · Social Ad Production",
    filterTab: "advertising"
  },
  {
    serviceId: "video-shoot-half",
    title: "VIDEO SHOOT",
    highlights: "Personal Video Shoot · Corporate Shoot · YouTube Shoot · Event Videography",
    filterTab: "video-production"
  },
  {
    serviceId: "reels-editing",
    title: "VIDEO EDITING",
    highlights: "Instagram Reels Editing · YouTube Editing · Commercial & Film Editing · Color Grading",
    filterTab: "video-editing"
  },
  {
    serviceId: "photography-session",
    title: "PHOTOGRAPHY",
    highlights: "Product Photography · Personal Photoshoots · Fashion Photography · Commercial Shoots",
    filterTab: "photography"
  },
  {
    serviceId: "social-media-monthly",
    title: "SOCIAL MEDIA MANAGEMENT",
    highlights: "Instagram & Facebook Management · Content Planning · Publishing · Monthly Management",
    filterTab: "digital-marketing"
  },
  {
    serviceId: "film-and-music-production",
    title: "FILM PRODUCTION",
    highlights: "Short Films · Feature Films · Music Videos · Documentaries · Corporate Films",
    filterTab: "film-production"
  },
  {
    serviceId: "brand-design-youtube",
    title: "BRANDING & DESIGN",
    highlights: "Graphic Design · Brand Identity · Thumbnails · Promotional Creatives · Personal Branding",
    filterTab: "design-branding"
  }
];

const DISCOVERY_TABS = [
  { id: "all", label: "All Services", match: () => true },
  {
    id: "advertising",
    label: "Advertising",
    match: (s) => ["ads-management", "ad-production"].includes(s.categoryId)
  },
  {
    id: "video-production",
    label: "Video Production",
    match: (s) => ["ad-production", "video-shoot"].includes(s.categoryId)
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
    id: "digital-marketing",
    label: "Digital Marketing",
    match: (s) => ["ads-management", "social-media"].includes(s.categoryId)
  },
  {
    id: "film-production",
    label: "Film Production",
    match: (s) => s.id === "film-and-music-production"
  },
  {
    id: "design-branding",
    label: "Design & Branding",
    match: (s) => s.id === "brand-design-youtube"
  }
];

function buildBookingUrl(item) {
  const params = new URLSearchParams();
  if (item.enquiryType) params.set("type", item.enquiryType);
  if (item.serviceValue) params.set("services", item.serviceValue);
  params.set("pkg", `${item.name} (${item.priceLabel})`);
  if (item.startingPriceInr) {
    params.set("estimate", `Starting at ${formatInr(item.startingPriceInr)} (${item.unitLabel})`);
  }
  return `start-project.html?${params.toString()}`;
}

function renderNeedTodayCards() {
  const mount = document.querySelector("#need-today-grid");
  if (!mount) return;

  mount.innerHTML = NEED_TODAY_CARDS.map((card, idx) => {
    const svc = catalogServices.find((s) => s.id === card.serviceId);
    if (!svc) return "";
    return `
      <article class="need-card">
        <div class="need-card-media">
          <img src="${esc(svc.image)}" alt="${esc(card.title)}" loading="lazy" />
          <span class="need-card-num">${String(idx + 1).padStart(2, "0")}</span>
        </div>
        <div class="need-card-body">
          <h3>${esc(card.title)}</h3>
          <p class="need-card-sub">${esc(card.highlights)}</p>
          <div class="need-card-price">${esc(svc.priceLabel)}</div>
          <div class="need-card-actions">
            <button type="button" class="need-explore-btn" data-jump-filter="${esc(card.filterTab)}">Explore &darr;</button>
            <a class="need-book-link" href="${esc(buildBookingUrl(svc))}">Book Service &nearr;</a>
          </div>
        </div>
      </article>
    `;
  }).join("");

  mount.querySelectorAll("[data-jump-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeDiscoveryTab = btn.dataset.jumpFilter;
      renderServiceTabs();
      renderServiceCards();
      document.querySelector("#services-marketplace")?.scrollIntoView({ behavior: "smooth" });
    });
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

  mount.innerHTML = items
    .map(
      (item) => `
      <article class="service-market-card">
        <div class="service-market-media">
          <img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy" />
          <span class="service-market-cat">${esc(item.categoryLabel)}</span>
        </div>
        <div class="service-market-body">
          <span class="service-market-price">${esc(item.priceLabel)}</span>
          <h3>${esc(item.name)}</h3>
          <p class="service-market-desc">${esc(item.shortDescription)}</p>
          <ul class="service-meta-list">
            <li><strong>Deliverables:</strong> ${esc(item.deliverables.join(" · "))}</li>
            <li><strong>Duration / Timeline:</strong> ${esc(item.duration)} &middot; ${esc(item.timeline)}</li>
            <li><strong>Revisions:</strong> ${esc(item.revisions)}</li>
            <li><strong>Included:</strong> ${esc(item.included.join(", "))}</li>
            <li><strong>Not included:</strong> ${esc(item.excluded.join(", "))}</li>
          </ul>
          ${item.notes ? `<p class="service-note-box">${esc(item.notes)}</p>` : ""}
          <div class="service-market-foot">
            <a class="book-btn" href="${esc(buildBookingUrl(item))}">Book This Service &nearr;</a>
          </div>
        </div>
      </article>
    `
    )
    .join("");
}

function renderPricingTabs() {
  const mount = document.querySelector("#pricing-group-tabs");
  if (!mount) return;
  const groups = [
    { id: "all", label: "All Pricing" },
    { id: "individual", label: "Individual Services" },
    { id: "monthly", label: "Monthly Packages" },
    { id: "combined", label: "Combined Packages" },
    { id: "custom", label: "Custom Quotations" }
  ];
  mount.innerHTML = groups
    .map(
      (g) =>
        `<button type="button" class="market-tab" role="tab" data-pgroup="${esc(g.id)}" aria-selected="${activePricingGroup === g.id}">${esc(g.label)}</button>`
    )
    .join("");

  mount.querySelectorAll("[data-pgroup]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activePricingGroup = btn.dataset.pgroup;
      renderPricingTabs();
      renderPricingGrid();
    });
  });
}

function renderPricingGrid() {
  const mount = document.querySelector("#pricing-grid");
  if (!mount) return;
  const items =
    activePricingGroup === "all"
      ? catalogServices
      : catalogServices.filter((s) => s.pricingGroup === activePricingGroup);

  mount.innerHTML = items
    .map(
      (item) => `
      <article class="pricing-card">
        <div>
          <div class="pricing-card-head">
            <div>
              <span class="muted-note" style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em">${esc(item.categoryLabel)}</span>
              <h3>${esc(item.name)}</h3>
            </div>
            <span class="pricing-tag">${esc(item.priceLabel)}</span>
          </div>
          <p class="service-market-desc" style="margin-top:12px">${esc(item.shortDescription)}</p>
          <div class="pricing-cols">
            <div>
              <h4>What's Included</h4>
              <ul>${item.deliverables.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
              <p style="margin:8px 0 0"><strong>Timeline:</strong> ${esc(item.timeline)}<br /><strong>Revisions:</strong> ${esc(item.revisions)}</p>
            </div>
            <div>
              <h4>Exclusions &amp; Notes</h4>
              <ul>${item.excluded.map((ex) => `<li>${esc(ex)}</li>`).join("")}</ul>
              ${item.notes ? `<p style="margin:8px 0 0;color:#8e3424">${esc(item.notes)}</p>` : ""}
            </div>
          </div>
        </div>
        <a class="book-btn" href="${esc(buildBookingUrl(item))}">Book This Service &nearr;</a>
      </article>
    `
    )
    .join("");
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
          <span>Starting at ${formatInr(item.unitPriceInr)} / ${esc(item.unit)}</span>
        </label>
        <div class="qty-control">
          <label for="qty-${esc(item.id)}" class="muted-note" style="font-size:10px">Qty</label>
          <input id="qty-${esc(item.id)}" type="number" min="1" max="${item.maxQty}" value="${state.qty}" data-bld-qty="${esc(item.id)}" ${state.selected ? "" : "disabled"} />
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

  let total = 0;
  const chosen = [];
  const serviceValues = new Set();

  for (const item of builderItems) {
    const st = builderState.get(item.id);
    if (!st || !st.selected) continue;
    const sub = item.unitPriceInr * st.qty;
    total += sub;
    chosen.push(`${st.qty}x ${item.label} (${formatInr(sub)})`);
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

  estimateEl.textContent = `Indicative ~${formatInr(total)}`;
  estimateEl.style.fontSize = "";
  listEl.innerHTML = chosen.map((c) => `<li>${esc(c)}</li>`).join("");
  ctaEl.innerHTML = `Book Custom Package <span aria-hidden="true">&nearr;</span>`;

  const params = new URLSearchParams();
  params.set("type", "other");
  params.set("services", [...serviceValues].join(","));
  params.set("pkg", `Custom Package: ${chosen.join(" + ")}`);
  params.set("estimate", `Indicative estimate: ${formatInr(total)} (excluding ad spend & shoot extras)`);
  params.set("notes", `Selected services via Package Builder:\n- ${chosen.join("\n- ")}\nIndicative Estimate: ${formatInr(total)}`);
  ctaEl.setAttribute("href", `start-project.html?${params.toString()}`);
}

function renderFaq() {
  const mount = document.querySelector("#faq-list");
  if (!mount) return;
  mount.innerHTML = FAQ_ITEMS.map(
    (f) => `
    <details class="faq-item">
      <summary>${esc(f.q)}</summary>
      <p>${esc(f.a)}</p>
    </details>
  `
  ).join("");
}

async function initMarketplace() {
  try {
    const res = await fetch("/api/legacy/services");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.services) && data.services.length > 0) {
        catalogServices = data.services;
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

  renderNeedTodayCards();
  renderServiceTabs();
  renderServiceCards();
  renderPricingTabs();
  renderPricingGrid();
  renderPackageBuilder();
  renderFaq();
}

initMarketplace();
