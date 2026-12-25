const searchInput = document.querySelector("#faq-search-input");
const clearBtn = document.querySelector("#faq-search-clear");
const chips = [...document.querySelectorAll(".faq-chip")];
const items = [...document.querySelectorAll("#faq-list .faq-item")];
const countEl = document.querySelector("#faq-count");
const emptyEl = document.querySelector("#faq-empty");
const resetBtn = document.querySelector("#faq-reset-filters");

let activeCategory = "all";
let query = "";

function applyFilters() {
  const normalized = query.trim().toLowerCase();
  let visible = 0;

  for (const item of items) {
    const category = item.dataset.category || "";
    const text = item.textContent.toLowerCase();
    const matchesCategory = activeCategory === "all" || category === activeCategory;
    const matchesQuery = !normalized || text.includes(normalized);
    const show = matchesCategory && matchesQuery;
    item.hidden = !show;
    if (!show) item.open = false;
    if (show) visible += 1;
  }

  if (countEl) {
    countEl.textContent = `${visible} ${visible === 1 ? "question" : "questions"} shown`;
  }
  if (emptyEl) {
    emptyEl.hidden = visible > 0;
  }
  if (clearBtn) {
    clearBtn.hidden = !query;
  }
}

chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    activeCategory = chip.dataset.category || "all";
    chips.forEach((c) => {
      const isCurrent = c === chip;
      c.classList.toggle("is-active", isCurrent);
      c.setAttribute("aria-pressed", String(isCurrent));
    });
    applyFilters();
  });
});

if (searchInput) {
  let timer = 0;
  searchInput.addEventListener("input", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      query = searchInput.value;
      applyFilters();
    }, 120);
  });
}

if (clearBtn && searchInput) {
  clearBtn.addEventListener("click", () => {
    searchInput.value = "";
    query = "";
    searchInput.focus();
    applyFilters();
  });
}

if (resetBtn && searchInput) {
  resetBtn.addEventListener("click", () => {
    searchInput.value = "";
    query = "";
    activeCategory = "all";
    chips.forEach((c) => {
      const isAll = c.dataset.category === "all";
      c.classList.toggle("is-active", isAll);
      c.setAttribute("aria-pressed", String(isAll));
    });
    applyFilters();
  });
}

applyFilters();
