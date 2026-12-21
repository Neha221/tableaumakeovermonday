/* Snow and glitter for the tree. Pure decoration, drawn on a canvas over the hero
   that ignores the pointer. Off under prefers-reduced-motion and in hidden tabs.
   app.js calls window.SPARKLE.setLayout(layout, svg) after every draw. */
window.SPARKLE = (() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let cv, ctx, hero, svgEl, L = null, flakes = [], glints = [], last = 0, raf = 0, W = 0, H = 0, dpr = 1;
  let seed = 2412;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  function size() {
    if (!hero) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = hero.clientWidth; H = hero.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + "px"; cv.style.height = H + "px";
    const want = Math.round(W * H / 3600);
    while (flakes.length < want) flakes.push(flake(true));
    flakes.length = Math.min(flakes.length, want);
  }
  function flake(anywhere) {
    const z = rand();                       // depth: near flakes are bigger, faster, brighter
    return { x: rand() * (W || 1000), y: anywhere ? rand() * (H || 600) : -6, r: .8 + z * 2.4, v: 14 + z * 34,
      a: .25 + z * .55, ph: rand() * 6.28, w: .4 + rand() * 1.2 };
  }
  // Map a point in the SVG's viewBox to canvas pixels (preserveAspectRatio meet, centred).
  function toPx(x, y) {
    const sc = Math.min(W / L.W, H / L.H), ox = (W - L.W * sc) / 2, oy = (H - L.H * sc) / 2;
    return [ox + x * sc, oy + y * sc, sc];
  }
  function spawnGlint() {
    if (!L) return;
    const day = +(document.querySelector(".days .cur")?.dataset.d || 12);
    let x, y, s;
    const pick = rand();
    if (pick < .5) {                          // on an ornament
      const row = L.rows[Math.floor(rand() * day)], k = Math.floor(rand() * row.xs.length);
      const a = rand() * 6.28, d = rand() * row.r * .8;
      x = row.xs[k] + Math.cos(a) * d; y = row.y + Math.sin(a) * d; s = 1;
    } else if (pick < .92) {                  // in the branches
      const i = Math.floor(rand() * day), row = L.rows[i];
      const y0 = i === 0 ? L.top - 20 : L.rows[i - 1].y, y1 = row.y + row.r + 10;
      y = y0 + rand() * (y1 - y0);
      const hw = (i === 0 ? 4 : L.rows[i - 1].hw * .5) + (row.hw - (i === 0 ? 4 : L.rows[i - 1].hw * .5)) * ((y - y0) / (y1 - y0));
      x = L.cx + (rand() * 2 - 1) * hw; s = .75;
    } else {                                  // around the star
      const a = rand() * 6.28, d = 10 + rand() * 26;
      x = L.cx + Math.cos(a) * d; y = L.top - 40 + Math.sin(a) * d; s = 1.2;
    }
    glints.push({ x, y, t: 0, life: .5 + rand() * .9, s: s * (3 + rand() * 6), rot: rand() * .8 });
  }
  function star(x, y, r, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? r * .18 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function frame(now) {
    raf = 0;
    if (reduce.matches || document.hidden) { ctx && ctx.clearRect(0, 0, cv.width, cv.height); return; }
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    const dark = document.documentElement.dataset.theme !== "light";
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#e06a78";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // Snow
    ctx.fillStyle = dark ? "#ffffff" : "#9fb0c6";
    for (const f of flakes) {
      f.y += f.v * dt; f.ph += dt * f.w; f.x += Math.sin(f.ph) * 12 * dt;
      if (f.y > H + 6) { Object.assign(f, flake(false)); f.x = rand() * W; }
      ctx.globalAlpha = f.a * (dark ? 1 : .8);
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    // Glitter: four-point glints that swell and fade, white-hot centre with an accent halo
    if (L) {
      const n = 3 + (Math.random() < .6 ? 2 : 0);   // timing only; positions come from the seeded RNG
      for (let k = 0; k < n; k++) spawnGlint();
      glints = glints.filter(g => (g.t += dt) < g.life);
      for (const g of glints) {
        const [px, py, sc] = toPx(g.x, g.y), p = g.t / g.life, amp = Math.sin(p * Math.PI);
        const r = g.s * amp * Math.max(.6, sc);
        ctx.globalAlpha = amp * .9;
        ctx.shadowColor = accent; ctx.shadowBlur = 10;
        ctx.fillStyle = dark ? "#fff6f4" : accent;
        star(px, py, r, g.rot + p * .6);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = amp * .6; ctx.fillStyle = dark ? accent : "#ffffff";
        ctx.beginPath(); ctx.arc(px, py, Math.max(.6, r * .16), 0, 6.283); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && !reduce.matches && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }

  function init(heroEl) {
    hero = heroEl;
    cv = document.createElement("canvas");
    cv.className = "fx"; cv.setAttribute("aria-hidden", "true");
    hero.insertBefore(cv, hero.querySelector(".story"));
    ctx = cv.getContext("2d");
    const ro = new ResizeObserver(size); ro.observe(hero);
    size();
    document.addEventListener("visibilitychange", start);
    reduce.addEventListener?.("change", start);
    start();
  }
  return { init, setLayout(layout) { L = layout; glints = []; } };
})();
