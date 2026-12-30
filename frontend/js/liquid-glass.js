/* =====================================================================
   LAST ONE STUDIO — INTERACTIVE IPHONE LIQUID GLASS (iOS 26 Style)
   Adds cursor-tracking specular refraction sheen + elastic droplet ripple
   to every button across the entire website. Zero dependencies.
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

  // Dynamic cursor-tracking specular spotlight across liquid glass surfaces
  document.addEventListener("pointermove", (event) => {
    const target = event.target.closest?.(SELECTOR);
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    target.style.setProperty("--lg-x", `${x.toFixed(1)}%`);
    target.style.setProperty("--lg-y", `${y.toFixed(1)}%`);
  }, { passive: true });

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
    window.setTimeout(() => ripple.remove(), 620);
  }, { passive: true });

  // Inject subtle SVG refraction filter once (used only for crystal rim glow)
  if (!document.getElementById("liquid-glass-svg-filter")) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "liquid-glass-svg-filter";
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    svg.innerHTML = `
      <defs>
        <filter id="ios-liquid-glass" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.014 0.022" numOctaves="2" seed="3" result="noise"/>
          <feGaussianBlur in="noise" stdDeviation="2" result="softNoise"/>
          <feDisplacementMap in="SourceGraphic" in2="softNoise" scale="4" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
      </defs>`;
    document.body.appendChild(svg);
  }
})();
