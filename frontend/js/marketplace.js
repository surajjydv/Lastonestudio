import { esc } from "./portal-common.js";
import {
  FAQ_ITEMS,
  PACKAGE_BUILDER_ITEMS,
  SERVICE_CATEGORIES,
  SERVICE_ITEMS,
  formatInr
} from "./service-catalog.js";

let activeCategory = "ALL";
let activePricingGroup = "all";

const builderState = new Map(
  PACKAGE_BUILDER_ITEMS.map((item, idx) => [
    item.id,
    { selected: idx === 0, qty: item.defaultQty }
  ])
);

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

function renderServiceTabs() {
  const mount = document.querySelector("#service-category-tabs");
  if (!mount) return;
  const tabs = [{ id: "ALL", label: "All Services" }, ...SERVICE_CATEGORIES.map((c) => ({ id: c.id, label: `${c.code}. ${c.label}` }))];

  mount.innerHTML = tabs
    .map(
      (t) =>
        `<button type="button" class="market-tab" role="tab" data-cat="${esc(t.id)}" aria-selected="${activeCategory === t.id}">${esc(t.label)}</button>`
    )
    .join("");

  mount.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.cat;
      renderServiceTabs();
      renderServiceCards();
    });
  });
}

function renderServiceCards() {
  const mount = document.querySelector("#service-market-grid");
  if (!mount) return;
  const items = activeCategory === "ALL" ? SERVICE_ITEMS : SERVICE_ITEMS.filter((s) => s.categoryId === activeCategory);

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

function renderPopularServices() {
  const mount = document.querySelector("#popular-services-grid");
  if (!mount) return;
  const popular = SERVICE_ITEMS.filter((s) => s.popular);
  mount.innerHTML = popular
    .map(
      (item) => `
      <article class="popular-card">
        <div>
          <small>${esc(item.categoryLabel)}</small>
          <h3>${esc(item.name)}</h3>
          <p>${esc(item.shortDescription)}</p>
        </div>
        <div>
          <div class="popular-price">${esc(item.priceLabel)}</div>
          <div style="margin-top:12px">
            <a class="text-link light-link" href="${esc(buildBookingUrl(item))}">Book This Service <b aria-hidden="true">&nearr;</b></a>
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
      ? SERVICE_ITEMS
      : SERVICE_ITEMS.filter((s) => s.pricingGroup === activePricingGroup);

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
              <h4>What's Not Included</h4>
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

  listMount.innerHTML = PACKAGE_BUILDER_ITEMS.map((item) => {
    const state = builderState.get(item.id);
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
      const item = PACKAGE_BUILDER_ITEMS.find((i) => i.id === inp.dataset.bldQty);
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

  for (const item of PACKAGE_BUILDER_ITEMS) {
    const st = builderState.get(item.id);
    if (!st.selected) continue;
    const sub = item.unitPriceInr * st.qty;
    total += sub;
    chosen.push(`${st.qty}x ${item.label} (${formatInr(sub)})`);
    serviceValues.add(item.serviceValue);
  }

  if (chosen.length === 0) {
    estimateEl.textContent = "₹0";
    listEl.innerHTML = "<li>Select one or more services on the left to build a custom brief.</li>";
    ctaEl.setAttribute("href", "start-project.html?type=other");
    return;
  }

  estimateEl.textContent = `~${formatInr(total)}`;
  listEl.innerHTML = chosen.map((c) => `<li>${esc(c)}</li>`).join("");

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

renderServiceTabs();
renderServiceCards();
renderPopularServices();
renderPricingTabs();
renderPricingGrid();
renderPackageBuilder();
renderFaq();
