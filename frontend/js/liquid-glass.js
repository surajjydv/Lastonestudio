/* =====================================================================
   LAST ONE STUDIO — INTERACTIVE IPHONE LIQUID GLASS (Zero Layout Thrash)
   rAF-throttled cursor glare + elastic water-drop ripple across all buttons.
   ===================================================================== */
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const SELECTOR = [
    ".nav-cta",
    ".cta-primary",
    ".cta-secondary",
    ".submit-button",
    ".btn-dark",
    ".btn-outline-dark",
    ".btn-acid",
    ".btn-coral",
    ".btn-outline",
    ".production-button",
    ".campaign-book-button",
    ".campaign-price-cta",
    ".footer-project-link",
    ".home-service-links a",
    ".support-chat-trigger",
    ".support-chat-send",
    ".filter-chip",
    ".chapter-tab",
    ".primary-nav > a:not(.nav-cta)",
    ".nav-dropdown summary"
  ].join(",");

  let activeTarget = null;
  let activeRect = null;
  let pendingX = 0;
  let pendingY = 0;
  let ticking = false;

  // Throttle pointermove to 1 update per frame and cache bounding rect
  document.addEventListener("pointermove", (event) => {
    const target = event.target.closest?.(SELECTOR);
    if (!target) {
      activeTarget = null;
      activeRect = null;
      return;
    }
    if (target !== activeTarget) {
      activeTarget = target;
      activeRect = target.getBoundingClientRect();
    }
    pendingX = event.clientX;
    pendingY = event.clientY;
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      ticking = false;
      if (!activeTarget || !activeRect) return;
      const x = ((pendingX - activeRect.left) / Math.max(1, activeRect.width)) * 100;
      const y = ((pendingY - activeRect.top) / Math.max(1, activeRect.height)) * 100;
      activeTarget.style.setProperty("--lg-x", `${x.toFixed(1)}%`);
      activeTarget.style.setProperty("--lg-y", `${y.toFixed(1)}%`);
    });
  }, { passive: true });

  window.addEventListener("scroll", () => { activeRect = null; }, { passive: true });
  window.addEventListener("resize", () => { activeRect = null; }, { passive: true });

  // Soft water-drop ripple pulse on click/tap
  document.addEventListener("pointerdown", (event) => {
    const target = event.target.closest?.(SELECTOR);
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.4;
    const ripple = document.createElement("span");
    ripple.className = "lg-ripple";
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
    target.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 600);
  }, { passive: true });
})();
