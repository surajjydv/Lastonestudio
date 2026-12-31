/* =====================================================================
   LAST ONE STUDIO — ULTRA-SMOOTH BLURRED 3D SCROLL BACKGROUND
   Same soft 3D glowing spheres, ~15x less GPU cost (no full-screen CSS blur).
   ===================================================================== */
(() => {
  if (document.getElementById("studio-scroll-3d-bg")) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.id = "studio-scroll-3d-bg";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d", { alpha: true, desynchronized: true });
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let rafId = null;
  let paused = false;
  let targetScroll = 0;
  let currentScroll = 0;
  let time = 0;
  let lastDraw = 0;

  const spheres = [
    { x: -1.1, y: -0.3, z: 0.4, r: 0.72, color: [212, 175, 106], alpha: 0.34 },
    { x: 1.05, y: 0.25, z: -0.3, r: 0.78, color: [184, 134, 59], alpha: 0.22 },
    { x: 0.15, y: -0.85, z: 0.8, r: 0.68, color: [100, 116, 139], alpha: 0.15 },
    { x: -0.35, y: 0.9, z: -0.5, r: 0.74, color: [30, 41, 59], alpha: 0.12 },
    { x: 0.8, y: -0.55, z: 0.9, r: 0.62, color: [226, 200, 146], alpha: 0.28 },
    { x: -0.9, y: 0.65, z: 0.2, r: 0.66, color: [148, 163, 184], alpha: 0.17 }
  ];

  const resize = () => {
    // Low internal buffer + bilinear upscale = naturally silky blur at near-zero GPU cost
    width = Math.max(180, Math.round(window.innerWidth * 0.26));
    height = Math.max(140, Math.round(window.innerHeight * 0.26));
    canvas.width = width;
    canvas.height = height;
  };

  const updateScroll = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetScroll = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  };

  const rotate3D = (p, rx, ry) => {
    const cosX = Math.cos(rx), sinX = Math.sin(rx);
    const cosY = Math.cos(ry), sinY = Math.sin(ry);
    const y1 = p.y * cosX - p.z * sinX;
    const z1 = p.y * sinX + p.z * cosX;
    return {
      x: p.x * cosY + z1 * sinY,
      y: y1,
      z: -p.x * sinY + z1 * cosY
    };
  };

  const drawFrame = () => {
    ctx.clearRect(0, 0, width, height);
    const cx = width * 0.5;
    const cy = height * 0.5;
    const scale = Math.min(width, height) * 0.44;
    const rx = currentScroll * Math.PI * 1.6 + Math.sin(time * 0.7) * 0.22;
    const ry = currentScroll * Math.PI * 2.4 + time;

    const projected = spheres
      .map((s) => {
        const rp = rotate3D(s, rx, ry);
        const depth = 3.2 / (3.2 + rp.z);
        return {
          x: cx + rp.x * scale * depth,
          y: cy + rp.y * scale * depth,
          radius: s.r * scale * depth,
          depth,
          color: s.color,
          alpha: s.alpha * Math.min(1.15, Math.max(0.55, depth))
        };
      })
      .sort((a, b) => a.depth - b.depth);

    for (const s of projected) {
      const [r, g, b] = s.color;
      const grad = ctx.createRadialGradient(s.x, s.y, s.radius * 0.04, s.x, s.y, s.radius);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${s.alpha})`);
      grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${s.alpha * 0.35})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const render = (now) => {
    if (paused) return;
    // Smooth ~30fps cap for slow ambient motion saves huge GPU bandwidth while staying silky
    if (now - lastDraw >= 32) {
      lastDraw = now;
      time += 0.009;
      currentScroll += (targetScroll - currentScroll) * 0.09;
      drawFrame();
    }
    rafId = window.requestAnimationFrame(render);
  };

  window.addEventListener("resize", () => { resize(); drawFrame(); }, { passive: true });
  window.addEventListener("scroll", updateScroll, { passive: true });
  document.addEventListener("visibilitychange", () => {
    paused = document.hidden;
    if (!paused) {
      lastDraw = 0;
      rafId = window.requestAnimationFrame(render);
    } else if (rafId) {
      window.cancelAnimationFrame(rafId);
    }
  });

  resize();
  updateScroll();
  drawFrame();
  rafId = window.requestAnimationFrame(render);
})();
