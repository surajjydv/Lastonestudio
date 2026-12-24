/* =====================================================================
   LAST ONE STUDIO — BLURRED 3D DEPTH SCROLL ANIMATION
   True 3D perspective rotating orbs + depth ribbon blurred for calm luxury motion.
   ===================================================================== */
(() => {
  if (!document.body.classList.contains("home-marketplace")) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.id = "studio-scroll-3d-bg";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let rafId = null;
  let paused = false;
  let targetScroll = 0;
  let currentScroll = 0;
  let time = 0;

  // 3D ring of large soft volumetric spheres + core focal orbs
  const spheres = [
    { x: -1.1, y: -0.3, z: 0.4, r: 0.58, color: [212, 175, 106], alpha: 0.52 },
    { x: 1.05, y: 0.25, z: -0.3, r: 0.62, color: [184, 134, 59], alpha: 0.34 },
    { x: 0.15, y: -0.85, z: 0.8, r: 0.54, color: [100, 116, 139], alpha: 0.24 },
    { x: -0.35, y: 0.9, z: -0.5, r: 0.60, color: [30, 41, 59], alpha: 0.18 },
    { x: 0.8, y: -0.55, z: 0.9, r: 0.46, color: [226, 200, 146], alpha: 0.42 },
    { x: -0.9, y: 0.65, z: 0.2, r: 0.50, color: [148, 163, 184], alpha: 0.26 }
  ];

  const resize = () => {
    width = Math.max(360, Math.round(window.innerWidth * 0.55));
    height = Math.max(280, Math.round(window.innerHeight * 0.55));
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = "100vw";
    canvas.style.height = "100vh";
  };

  const updateScroll = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetScroll = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  };

  const rotate3D = (p, rx, ry) => {
    const y1 = p.y * Math.cos(rx) - p.z * Math.sin(rx);
    const z1 = p.y * Math.sin(rx) + p.z * Math.cos(rx);
    const x2 = p.x * Math.cos(ry) + z1 * Math.sin(ry);
    const z2 = -p.x * Math.sin(ry) + z1 * Math.cos(ry);
    return { x: x2, y: y1, z: z2 };
  };

  const render = () => {
    if (paused) return;
    time += 0.0045;
    currentScroll += (targetScroll - currentScroll) * 0.06;

    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const scale = Math.min(width, height) * 0.42;

    // 3D rotation driven smoothly by scroll position + slow ambient drift
    const rx = currentScroll * Math.PI * 1.6 + Math.sin(time * 0.7) * 0.25;
    const ry = currentScroll * Math.PI * 2.4 + time;

    // Depth-sort spheres (back-to-front painter's algorithm for true 3D feel)
    const projected = spheres
      .map((s) => {
        const rp = rotate3D(s, rx, ry);
        const fov = 3.2;
        const depth = fov / (fov + rp.z);
        return {
          x: cx + rp.x * scale * depth,
          y: cy + rp.y * scale * depth,
          radius: s.r * scale * depth,
          depth,
          color: s.color,
          alpha: s.alpha * Math.min(1.2, Math.max(0.55, depth))
        };
      })
      .sort((a, b) => a.depth - b.depth);

    for (const s of projected) {
      const [r, g, b] = s.color;
      const grad = ctx.createRadialGradient(
        s.x - s.radius * 0.2,
        s.y - s.radius * 0.2,
        s.radius * 0.05,
        s.x,
        s.y,
        s.radius
      );
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${s.alpha})`);
      grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${s.alpha * 0.42})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    rafId = window.requestAnimationFrame(render);
  };

  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("scroll", updateScroll, { passive: true });
  document.addEventListener("visibilitychange", () => {
    paused = document.hidden;
    if (!paused) rafId = window.requestAnimationFrame(render);
    else if (rafId) window.cancelAnimationFrame(rafId);
  });

  resize();
  updateScroll();
  rafId = window.requestAnimationFrame(render);
})();
