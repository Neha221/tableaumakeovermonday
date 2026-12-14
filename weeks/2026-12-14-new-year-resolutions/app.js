/* The Start Line: 5,002 New Year's promises fill 2015, grain by grain.
   Makeover Monday, 14 December 2026. Built from template/ and SKILLS.md.

   DATA (data/resolutions.json, columnar; every array has length n):
   type, cat, day (0 = 21 Dec 2014 … 12 = 2 Jan 2015), region, state, gender: integer codes
   rt: retweets (null when not recorded), text: the cleaned tweet; dict: labels per code.
*/
(() => {
'use strict';

// ---------- CONFIG ----------
const CONFIG = {
  title: 'The Start Line: 5,002 Promises for a New Year',
  subtitle: 'Every grain is one person\'s New Year\'s promise, tweeted across the US between 21 December 2014 and 2 January 2015. Watch them leave the start line and fill the year.',
  data: 'data/resolutions.json',
  dims: [
    { key: 'type', label: 'Type', all: 'All types', color: true },
    { key: 'cat', label: 'Category', all: 'All categories' },
    { key: 'region', label: 'Region', all: 'All regions', color: true },
    { key: 'state', label: 'State', all: 'All states' },
    { key: 'gender', label: 'Who', all: 'Everyone', color: true }
  ],
  defaultColor: 'type',
  // ONE hue per week (SKILLS.md §3). Track ember: the coral of a running track, from the start-line photo.
  hue: { name: 'Track ember', h: 32, c: 62 },
  foot: 'Source: Makeover Monday, New Year\'s resolutions: 5,002 geotagged US tweets tagged #NewYearsResolution, 21 December 2014 – 2 January 2015, with the tweeter\'s gender, state and region and a resolution category assigned by the dataset\'s authors. The ten categories are grouped here into six types (Work, money & learning = career, finance, education & training, time & organisation; Family, friends & giving = relationships and giving back). Tweets are shown with @handles hidden and strong language softened. Retweets were not recorded for 1,866 tweets. Fonts: Anton (SIL Open Font License).'
};

// ---------- palette: shades of ONE hue ----------
const MONO_L = { dark: [90, 78, 67, 57, 47, 38], light: [26, 36, 46, 56, 66, 75] };
const STEPS = { 1: [0], 2: [0, 2], 3: [0, 2, 4], 4: [0, 2, 3, 5], 5: [0, 1, 2, 3, 5], 6: [0, 1, 2, 3, 4, 5] };
let HUE = { ...CONFIG.hue };
const hclHex = (h, c, l) => { const k = d3.hcl(h, c, l); return k.displayable() ? k.formatHex() : d3.hcl(h, c * 0.75, l).formatHex(); };
const ramp = theme => MONO_L[theme].map((l, i) => hclHex(HUE.h, HUE.c * (i === 0 || i === 5 ? 0.8 : 1), l));
function applyPalette() {
  const st = document.documentElement.style, dark = S.theme === 'dark';
  const acc = hclHex(HUE.h, HUE.c + 6, dark ? 64 : 50), zl = hclHex(HUE.h, HUE.c + 10, dark ? 70 : 42);
  st.setProperty('--accent', acc);
  st.setProperty('--on-accent', d3.hcl(acc).l > 58 ? '#120806' : '#ffffff');
  st.setProperty('--zone-line', zl);
  st.setProperty('--zone', d3.color(zl).copy({ opacity: 0.08 }).formatRgb());
  st.setProperty('--glow', d3.color(acc).copy({ opacity: dark ? 0.22 : 0.16 }).formatRgb());
  st.setProperty('--glow-strong', d3.color(acc).copy({ opacity: 0.7 }).formatRgb());
  const fw = FIREWORK.map(f => hclHex(f.h, f.c, 80));
  st.setProperty('--fw', `linear-gradient(90deg, ${[...fw, fw[0]].join(', ')})`);
}

// ---------- state ----------
const fmt = d3.format(','), pct = v => Math.round(v * 100) + '%';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let D, S, ND, ORDER = {}, story = null, storyHL = null, playing = null, pinned = -1, quoteSeed = 1;
const DEFAULT = () => ({ d0: 0, d1: ND - 1, f: Object.fromEntries(CONFIG.dims.map(d => [d.key, -1])), colorBy: CONFIG.defaultColor, layout: 'regions', theme: 'dark' });
const rng = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const PARAMS = new URLSearchParams(location.search + '&' + location.hash.slice(1));

Promise.all([
  fetch(CONFIG.data).then(r => r.json()),
  document.fonts ? document.fonts.load('400 100px Anton').catch(() => null) : null
]).then(([raw]) => init(raw)).catch(e => { $('hero').insertAdjacentHTML('beforeend', `<div class="empty">Could not load the promises (${esc(e.message)}). Serve this folder over http(s).</div>`); });

function init(raw) {
  D = raw; ND = D.dict.day.length;
  CONFIG.dims.forEach(({ key }) => {
    const c = new Array(D.dict[key].length).fill(0);
    for (let i = 0; i < D.n; i++) c[D[key][i]]++;
    ORDER[key] = d3.range(c.length).sort((a, b) => c[b] - c[a]);
  });
  ORDER.type = d3.range(D.dict.type.length);           // prep.py already orders types by size
  S = DEFAULT();
  readUrl();
  $('subtitle').textContent = CONFIG.subtitle; $('foot').textContent = CONFIG.foot; $('foot').title = CONFIG.foot;
  buildControls(); applyTheme();
  Hero.init();
  renderAll();
  const wantsStory = PARAMS.get('story') !== '0' && !location.hash && !['days', 'color', ...CONFIG.dims.map(d => d.key)].some(k => PARAMS.has(k));
  if (wantsStory) startStory();
  else if (PARAMS.get('anim') !== '0') play(true);
  else Hero.sync({ instant: true });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { Hero.resize(); renderAll(); }, 120); });
  // the screen also changes height when the story banner opens or closes (the page fits the window)
  if (window.ResizeObserver) { let lh = 0; new ResizeObserver(es => { const h = es[0].contentRect.height; if (Math.abs(h - lh) > 1) { lh = h; Hero.resize(); } }).observe($('hero')); }
}

// ---------- filtering ----------
function pass(i, ex) {
  if (ex !== 'day' && (D.day[i] < S.d0 || D.day[i] > S.d1)) return false;
  for (const { key } of CONFIG.dims) if (key !== ex && S.f[key] >= 0 && D[key][i] !== S.f[key]) return false;
  return true;
}
function scan(ex, fn) { for (let i = 0; i < D.n; i++) if (pass(i, ex)) fn(i); }
function shadeIndex(key, code) { const o = ORDER[key], st = STEPS[Math.min(6, o.length)] || STEPS[6]; const r = o.indexOf(code); return st[Math.min(st.length - 1, r)]; }
// This week only (NEHA's choice, 14 Dec 2026): six firework hues so the types read apart on small glowing grains.
// ?palette=mono returns to shades of the one hue. Hues skip marigold (h72).
const FIREWORK = [{ h: 25, c: 62 }, { h: 95, c: 58 }, { h: 150, c: 52 }, { h: 205, c: 42 }, { h: 268, c: 52 }, { h: 335, c: 56 }];
let PALETTE = 'firework';
const rankOf = (key, code) => ORDER[key].indexOf(code);
const colorOfKey = (code, theme = S.theme, key = S.colorBy) => {
  if (PALETTE === 'mono') return ramp(theme)[shadeIndex(key, code)];
  const f = FIREWORK[Math.min(5, rankOf(key, code))];
  return hclHex(f.h, f.c, theme === 'dark' ? 74 : [50, 64, 52, 52, 50, 52][Math.min(5, rankOf(key, code))]);
};
const stageColor = (code, key = S.colorBy) => colorOfKey(code, 'dark', key);

// ---------- controls ----------
function buildControls() {
  const host = $('filterPills');
  CONFIG.dims.forEach(d => {
    const l = document.createElement('label'); l.className = 'fsel'; l.id = 'f_' + d.key;
    l.innerHTML = `<span>${d.label}</span><select aria-label="${d.label}"></select>`;
    l.querySelector('select').addEventListener('change', e => { S.f[d.key] = +e.target.value; update(); });
    host.appendChild(l);
  });
  const cs = $('colorSel');
  CONFIG.dims.filter(d => d.color).forEach(d => cs.add(new Option(d.label, d.key)));
  cs.value = S.colorBy; cs.addEventListener('change', () => { S.colorBy = cs.value; update(); });
  $('reset').addEventListener('click', () => { const t = S.theme, l = S.layout; S = DEFAULT(); S.theme = t; S.layout = l; $('colorSel').value = S.colorBy; update(); });
  $('themeBtn').addEventListener('click', () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; applyTheme(); update(); });
  $('storyBtn').addEventListener('click', () => story ? endStory() : startStory());
  $('play').addEventListener('click', () => playing ? stopPlay() : play());
  $('tableBtn').addEventListener('click', openTable);
  $('csvBtn').addEventListener('click', downloadCsv);
  $('shuffle').addEventListener('click', () => { quoteSeed++; renderQuotes(); });
  $('zin').addEventListener('click', () => Hero.zoomBy(1.8));
  $('zout').addEventListener('click', () => Hero.zoomBy(1 / 1.8));
  $('zfit').addEventListener('click', () => Hero.fit(600));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { unpin(); if (story) endStory(); } });
}
function refreshOptions() {
  CONFIG.dims.forEach(d => {
    const c = new Array(D.dict[d.key].length).fill(0); let tot = 0;
    scan(d.key, i => { c[D[d.key][i]]++; tot++; });
    const sel = document.querySelector(`#f_${d.key} select`);
    sel.innerHTML = '';
    sel.add(new Option(`${d.all} (${fmt(tot)})`, -1));
    const codes = d.key === 'type' || d.key === 'region' ? ORDER[d.key].slice() : d3.range(c.length).sort((a, b) => c[b] - c[a]);
    codes.filter(k => c[k] > 0 || k === S.f[d.key]).forEach(k => sel.add(new Option(`${D.dict[d.key][k]} (${fmt(c[k])})`, k)));
    sel.value = S.f[d.key];
    $('f_' + d.key).classList.toggle('on', S.f[d.key] >= 0);
  });
  $('reset').classList.toggle('on', CONFIG.dims.some(d => S.f[d.key] >= 0) || S.d0 !== 0 || S.d1 !== ND - 1);
}
function applyTheme() { document.documentElement.dataset.theme = S.theme; applyPalette(); $('themeBtn').textContent = S.theme === 'dark' ? '☀ Light' : '☾ Dark'; }
function update() { renderAll(); writeUrl(); }

// ---------- render ----------
function renderAll(opts = {}) {
  refreshOptions(); renderKpis(); renderLegend(); renderDock();
  if (!opts.skipHero) Hero.sync(opts);
  renderCats(); renderDays(); renderGender(); renderRegions(); renderQuotes();
}

function topOf(key, idx) { const c = new Array(D.dict[key].length).fill(0); idx.forEach(i => c[D[key][i]]++); const k = d3.maxIndex(c); return [k, c[k]]; }
function renderKpis() {
  const idx = []; scan(null, i => idx.push(i));
  const n = idx.length, tiles = [];
  tiles.push([fmt(n), n === 1 ? 'Promise in view' : 'Promises in view']);
  if (n) {
    const [tk, tc] = topOf('type', idx), [dk, dc] = topOf('day', idx), w = idx.filter(i => D.gender[i] === 0).length;
    tiles.push([`${pct(tc / n)}<small>${esc(D.dict.type[tk].toLowerCase())}</small>`, 'Most common hope']);
    tiles.push([`${D.dict.day[dk]}<small>${fmt(dc)}</small>`, 'Busiest day']);
    tiles.push([`${pct(w / n)}<small>· ${pct(1 - w / n)}</small>`, 'Women · men']);
    const eve = idx.filter(i => D.day[i] >= 10 && D.day[i] <= 11).length;
    $('insight').innerHTML = `<b>${fmt(n)}</b> ${n === 1 ? 'promise' : 'promises'} in view. The most common hope was <b>${esc(D.dict.type[tk].toLowerCase())}</b> (${pct(tc / n)})` +
      (S.d0 <= 10 && S.d1 >= 11 ? `, and ${pct(eve / n)} were said on New Year's Eve or New Year's Day.` : '.');
  } else { tiles.push(['–', 'Most common hope'], ['–', 'Busiest day'], ['–', 'Women · men']); $('insight').textContent = 'No promises match these filters yet. Try clearing one.'; }
  $('kpis').innerHTML = tiles.map(([v, l]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');
}

function renderLegend() {
  const key = S.colorBy, c = new Array(D.dict[key].length).fill(0);
  scan(null, i => c[D[key][i]]++);
  const L = $('legend'); L.innerHTML = '';
  ORDER[key].filter(k => c[k] > 0).forEach(k => {
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<span class="sw" style="background:${stageColor(k)};box-shadow:0 0 8px ${stageColor(k)}"></span>${esc(D.dict[key][k])} <span class="rl">${fmt(c[k])}</span>`;
    if (S.f[key] >= 0 && S.f[key] !== k) b.classList.add('off');
    b.onmouseenter = () => Hero.highlight(i => D[key][i] === k);
    b.onmouseleave = () => Hero.highlight(storyHL);
    L.appendChild(b);
  });
  if (!L.children.length) L.innerHTML = '<span class="rl">No promises match these filters</span>';
  else L.insertAdjacentHTML('beforeend', '<span class="rl" style="font-size:11px">hover to highlight</span>');
}

// ================= HERO: the trailer stage =================
const Hero = (() => {
  const W = 1280, H = 720, LINE = 640, VIEW = [40, 700];
  let cv, ctx, off, octx, dpr = 1, cw = 0, ch = 0, base = { s: 1, ox: 0, oy: 0 }, tr = d3.zoomIdentity, zoom, sel;
  let mask = null, n = 0, running = false, glow = 0, hlFn = null, hover = -1, qt = null, userZoomed = false, digitsX = [];
  let ROCKETS = [], STARS = [], AMB = [], nextAmb = 0;
  const ambR = rng(1231);
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let X, Y, FX, FY, TX, TY, T0, DUR, ARC, A, AT, VIS, R, JIT, ORD, SX;
  const cache = {};

  function init() {
    cv = $('cv'); ctx = cv.getContext('2d');
    off = document.createElement('canvas'); octx = off.getContext('2d');
    n = D.n;
    const F = () => new Float32Array(n);
    X = F(); Y = F(); FX = F(); FY = F(); TX = F(); TY = F(); T0 = new Float64Array(n); DUR = F(); ARC = F(); A = F(); AT = F(); R = F(); JIT = F(); SX = F();
    VIS = new Uint8Array(n); ORD = new Int32Array(n);
    const r = rng(2026); for (let i = 0; i < n; i++) { JIT[i] = r(); SX[i] = 40 + r() * (W - 80); }
    STARS = d3.range(240).map(() => [r() * (W + 800) - 400, r() * (LINE - 20) - 200, 0.5 + r() * 1.1, r() * 6.28]);
    mask = buildMask();
    zoom = d3.zoom().scaleExtent([1, 10]).on('zoom', e => { tr = e.transform; if (e.sourceEvent) { userZoomed = true; unpinIfDrag(e); } kick(); })
      .on('start', e => { if (e.sourceEvent && e.sourceEvent.type === 'mousedown') cv.classList.add('drag'); })
      .on('end', () => cv.classList.remove('drag'));
    sel = d3.select(cv).call(zoom);
    cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerleave', () => { hover = -1; hideTip(); kick(); });
    cv.addEventListener('click', onClick);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    resize();
  }
  function unpinIfDrag() { hideTip(); }

  // sample the four digits of 2015 from the Anton glyphs (step 2 px in world space)
  function buildMask() {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
    x.font = '560px Anton, Impact, "Arial Narrow", sans-serif'; x.textBaseline = 'alphabetic';
    const ch4 = '2015'.split(''), gap = 26, ws = ch4.map(s => x.measureText(s).width), tot = d3.sum(ws) + gap * 3;
    let cx = (W - tot) / 2; const digits = [];
    ch4.forEach((s, i) => {
      x.clearRect(0, 0, W, H); x.fillStyle = '#fff'; x.fillText(s, cx, 598);
      const data = x.getImageData(0, 0, W, H).data, px = [];
      for (let yy = 0; yy < H; yy += 2) for (let xx = 0; xx < W; xx += 2) if (data[(yy * W + xx) * 4 + 3] > 128) px.push([xx, yy]);
      digits.push({ px, cx: cx + ws[i] / 2, x0: cx }); cx += ws[i] + gap;
    });
    digitsX = digits.map(d => d.x0);
    return digits;
  }

  // targets for a layout: positions are stable for every grain, filters only show or hide them
  function targets(layout, colorBy) {
    const id = layout === 'regions' ? 'regions:' + colorBy : 'countdown';
    if (cache[id]) return cache[id];
    const R0 = rng(layout === 'regions' ? 77 : 2015), out = { x: new Float32Array(n), y: new Float32Array(n), r: new Float32Array(n), ord: new Int32Array(n) };
    const pick = (px, k) => { const a = px.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R0() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, k).sort((p, q) => q[1] - p[1] || p[0] - q[0]); };
    const rnd = Float32Array.from({ length: n }, () => R0());
    const place = (ids, px, rad, ord0) => { const t = pick(px, ids.length); ids.forEach((i, k) => { out.x[i] = t[k][0] + (rnd[i] - 0.5) * 1.6; out.y[i] = t[k][1]; out.r[i] = rad; out.ord[i] = ord0 + k; }); };
    if (layout === 'regions') {
      // one grain size everywhere (NEHA: density is the only difference): sized so the most crowded digit just fills
      let o = 0;
      const rad = d3.min(mask, (dg, di) => 0.5 * Math.sqrt(dg.px.length * 4 / D.region.filter(r => r === di).length));
      mask.forEach((dg, di) => {
        const ids = d3.range(n).filter(i => D.region[i] === di).sort((a, b) => ORDER[colorBy].indexOf(D[colorBy][a]) - ORDER[colorBy].indexOf(D[colorBy][b]) || rnd[a] - rnd[b]);
        place(ids, dg.px, rad, o); o += ids.length;
      });
    } else {
      const all = mask.flatMap(d => d.px), ids = d3.range(n).sort((a, b) => D.day[a] - D.day[b] || rnd[a] - rnd[b]);
      place(ids, all, 0.5 * Math.sqrt(all.length * 4 / n), 0);
    }
    return (cache[id] = out);
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = cv.clientWidth; ch = cv.clientHeight;
    for (const c of [cv, off]) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
    const avail = ch - 88, vh = VIEW[1] - VIEW[0];
    base.s = Math.min(cw / W, avail / vh); base.ox = (cw - W * base.s) / 2; base.oy = 44 + (avail - vh * base.s) / 2 - VIEW[0] * base.s;
    zoom.extent([[0, 0], [cw, ch]]).translateExtent([[0, 0], [cw, ch]]);
    kick();
  }

  // filters, layout and colour changed: work out who flies where
  function sync(o = {}) {
    if (!mask) return;
    const tg = targets(S.layout, S.colorBy), now = performance.now(), newly = [];
    let moved = false;
    for (let i = 0; i < n; i++) {
      const v = pass(i, null) ? 1 : 0, was = VIS[i];
      const nx = tg.x[i], ny = tg.y[i];
      R[i] = tg.r[i]; ORD[i] = tg.ord[i];
      if (o.instant) { X[i] = TX[i] = nx; Y[i] = TY[i] = ny; T0[i] = 0; DUR[i] = 1; A[i] = v ? 1 : 0; }
      else if (v && !was) { TX[i] = nx; TY[i] = ny; newly.push(i); }
      else if (v && (TX[i] !== nx || TY[i] !== ny)) { // regroup: fly from where it is now
        FX[i] = X[i]; FY[i] = Y[i]; TX[i] = nx; TY[i] = ny; ARC[i] = 40 + JIT[i] * 80;
        T0[i] = now + (1 - ny / H) * 500 + JIT[i] * 250; DUR[i] = 900 + JIT[i] * 400; moved = true;
      } else { TX[i] = nx; TY[i] = ny; if (!v) { X[i] = nx; Y[i] = ny; } }
      VIS[i] = v;
    }
    if (newly.length) launch(newly, o.spread != null ? o.spread : 1400, now + (o.delay || 0));
    applyAlpha(); qt = null; if (pinned >= 0 && !VIS[pinned]) unpin();
    if (moved || newly.length) glow = Math.min(glow, 0.35);
    kick();
  }
  // grains leave the start line: lower targets first, so the year fills from the bottom
  // fireworks: nearby grains share one shell. A rocket climbs from the start line, bursts,
  // and its grains spray out to their places in the year. Later shells come faster, like a finale.
  function launch(ids, spread, start) {
    const cells = new Map();
    ids.forEach(i => { const key = Math.floor(TX[i] / 70) * 1000 + Math.floor(TY[i] / 70); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(i); });
    const shells = [...cells.values()].sort((a, b) => JIT[a[0]] - JIT[b[0]]);
    shells.forEach((g, k) => {
      const u = shells.length > 1 ? k / (shells.length - 1) : 0, tb = start + spread * (1 - (1 - u) ** 1.6) + 620;
      const cx = d3.mean(g, i => TX[i]), cy = d3.mean(g, i => TY[i]);
      ROCKETS.push({ x0: cx + (JIT[g[0]] - 0.5) * 120, y0: LINE + 4, x1: cx, y1: cy, t0: tb - 620, t1: tb, c: D[S.colorBy][g[0]], big: Math.min(1, g.length / 40) });
      g.forEach(i => { FX[i] = cx; FY[i] = cy; ARC[i] = 0; A[i] = 1; T0[i] = tb; DUR[i] = 650 + JIT[i] * 700; X[i] = NaN; });
    });
  }
  function applyAlpha() { const f = hlFn; for (let i = 0; i < n; i++) AT[i] = VIS[i] ? (f ? (f(i) ? 1 : 0.1) : 1) : 0; kick(); }
  function highlight(fn) { hlFn = fn; applyAlpha(); }
  function reset() { for (let i = 0; i < n; i++) { VIS[i] = 0; A[i] = 0; } glow = 0; ROCKETS = []; }

  // ---- firework physics (decoration only, never data) ----
  // Background shells go off at random in the sky, and every data shell also bursts into sparks.
  // Particles have drag and gravity, keep a short position history drawn as a fading trail,
  // start white-hot, cool to their colour and then to ember, and crackle before they die.
  // Drawn additively on the main canvas under the grains. Seeded; off under reduced motion.
  let SPARKS = [], FLASHES = [], lastT = 0;
  const AMB_HUES = [25, 95, 150, 205, 268, 335, 60];
  function shell(x, y, h, kind, n, scale, alpha) {
    const hot = d3.hcl(h, 20, 97).rgb(), base = d3.hcl(h, 70, 72).rgb(), ember = d3.hcl(50, 60, 45).rgb();
    const type = kind || ['peony', 'peony', 'willow', 'ring', 'crossette', 'palm'][Math.floor(ambR() * 6)];
    const willow = type === 'willow', count = n || (willow ? 110 : type === 'palm' ? 14 : 130);
    const tilt = ambR() * 6.28;
    for (let k = 0; k < count && SPARKS.length < 3200; k++) {
      let a = (k / count) * 6.2832 + ambR() * 0.08, sp;
      if (type === 'ring') sp = 150 * scale;
      else if (type === 'palm') sp = (170 + ambR() * 40) * scale;
      else sp = (60 + 130 * Math.cbrt(ambR())) * scale;   // filled sphere seen from the side
      let vx = Math.cos(a) * sp, vy = Math.sin(a) * sp;
      if (type === 'ring') { vy *= 0.45; [vx, vy] = [vx * Math.cos(tilt) - vy * Math.sin(tilt), vx * Math.sin(tilt) + vy * Math.cos(tilt)]; }
      SPARKS.push({ x, y, vx, vy, age: 0, life: (willow ? 3.4 : type === 'palm' ? 2.4 : 1.7) + ambR() * 0.9, drag: willow ? 2.4 : 1.5,
        g: willow ? 55 : 75, hist: [], hl: willow ? 16 : type === 'palm' ? 12 : 7, hot, base: willow ? d3.hcl(70, 55, 78).rgb() : base, ember,
        split: type === 'crossette' && k % 6 === 0, al: alpha, seed: ambR() * 100, w: willow ? 1.4 : 1.8 });
    }
    FLASHES.push({ x, y, t: 0, r: 170 * scale, al: alpha });
  }
  function spawnAmbient(now) {
    if (calm || now < nextAmb) return;
    const x = ambR() < 0.65 ? (ambR() < 0.5 ? -80 + ambR() * 330 : W - 250 + ambR() * 330) : 220 + ambR() * (W - 440);
    const y = 50 + ambR() * 260, x0 = x + (ambR() - 0.5) * 90;
    AMB.push({ x0, y0: 720, x, y, t0: now, rise: 1000 + ambR() * 600, h: AMB_HUES[Math.floor(ambR() * AMB_HUES.length)], fired: false });
    nextAmb = now + 900 + ambR() * 2000;
  }
  function physics(now) {
    const dt = Math.min(0.05, Math.max(0, (now - (lastT || now)) / 1000)); lastT = now;
    spawnAmbient(now);
    for (const r of AMB) {
      const u = (now - r.t0) / r.rise;
      if (u >= 1 && !r.fired) { r.fired = true; shell(r.x, r.y, r.h, null, 0, 0.8 + ambR() * 0.5, 0.5); continue; }
      if (u < 1 && ambR() < 0.7) { // sputtering sparks behind the climbing shell
        const p = 1 - (1 - u) ** 2;
        SPARKS.push({ x: r.x0 + (r.x - r.x0) * p, y: r.y0 + (r.y - r.y0) * p, vx: (ambR() - 0.5) * 20, vy: 10 + ambR() * 20, age: 0, life: 0.35 + ambR() * 0.3, drag: 3, g: 40, hist: [], hl: 3,
          hot: d3.rgb(255, 240, 210), base: d3.rgb(255, 190, 120), ember: d3.rgb(160, 80, 40), al: 0.45, seed: ambR() * 100, w: 1.2 });
      }
    }
    AMB = AMB.filter(r => !r.fired);
    const born = [];
    for (const p of SPARKS) {
      p.age += dt; const f = Math.exp(-p.drag * dt);
      p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.hist.push(p.x, p.y); if (p.hist.length > p.hl * 2) p.hist.splice(0, 2);
      if (p.split && p.age > p.life * 0.42) { p.split = false; p.age = p.life; // crossette: breaks into four
        for (let q = 0; q < 4; q++) { const a = q * 1.5708 + 0.785; born.push({ ...p, hist: [], age: p.life * 0.45, vx: Math.cos(a) * 55, vy: Math.sin(a) * 55, split: false }); } }
    }
    SPARKS = SPARKS.filter(p => p.age < p.life).concat(born);
    FLASHES.forEach(fl => fl.t += dt); FLASHES = FLASHES.filter(fl => fl.t < 0.35);
    return SPARKS.length || AMB.length || FLASHES.length;
  }
  function drawSparks(now) {
    if (calm) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const fl of FLASHES) { // the sky lights up for a moment
      const g = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.r);
      g.addColorStop(0, `rgba(255,240,220,${0.14 * fl.al * (1 - fl.t / 0.35)})`); g.addColorStop(1, 'rgba(255,240,220,0)');
      ctx.fillStyle = g; ctx.fillRect(fl.x - fl.r, fl.y - fl.r, fl.r * 2, fl.r * 2);
    }
    for (const p of SPARKS) {
      const u = p.age / p.life, c = u < 0.12 ? p.hot : u < 0.7 ? p.base : p.ember;
      let a = p.al * (1 - u) ** 0.8;
      if (u > 0.55) a *= Math.sin(now * 0.045 + p.seed) > -0.2 ? 1 : 0.15;   // crackle
      if (a < 0.01 || p.hist.length < 4) continue;
      ctx.strokeStyle = `rgb(${c.r | 0},${c.g | 0},${c.b | 0})`; ctx.lineWidth = p.w;
      const h = p.hist, m = h.length / 2;
      for (let j = 1; j < m; j++) { // trail fades towards its tail
        ctx.globalAlpha = a * (j / m); ctx.beginPath(); ctx.moveTo(h[2 * j - 2], h[2 * j - 1]); ctx.lineTo(h[2 * j], h[2 * j + 1]); ctx.stroke();
      }
      ctx.globalAlpha = a; ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(p.x, p.y, p.w * 0.75, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }

  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }
  const ease = t => 1 - (1 - t) ** 3;

  function frame(now) {
    let busy = false, flying = 0, settled = 0, anyVis = 0;
    const k = tr.k * base.s, tx = tr.k * base.ox + tr.x, ty = tr.k * base.oy + tr.y;
    // positions
    for (let i = 0; i < n; i++) {
      if (A[i] !== AT[i]) { const d = AT[i] - A[i]; A[i] = Math.abs(d) < 0.02 ? AT[i] : A[i] + d * 0.18; busy = true; }
      if (!VIS[i] && A[i] === 0) continue;
      anyVis += VIS[i];
      if (T0[i] && now < T0[i] + DUR[i]) {
        busy = true;
        if (now < T0[i]) { X[i] = NaN; continue; }   // waiting on the start line
        flying++;
        const e = ease((now - T0[i]) / DUR[i]);
        if (ARC[i] === 0) { X[i] = FX[i] + (TX[i] - FX[i]) * e; Y[i] = FY[i] + (TY[i] - FY[i]) * e + Math.sin(Math.PI * e) * 7; }
        else {
          const mx = (FX[i] + TX[i]) / 2, my = Math.min(FY[i], TY[i]) - ARC[i];
          X[i] = (1 - e) ** 2 * FX[i] + 2 * (1 - e) * e * mx + e * e * TX[i];
          Y[i] = (1 - e) ** 2 * FY[i] + 2 * (1 - e) * e * my + e * e * TY[i];
        }
      } else { X[i] = TX[i]; Y[i] = TY[i]; if (VIS[i]) settled++; }
    }
    if (ROCKETS.length) { busy = true; ROCKETS = ROCKETS.filter(r => now < r.t1 + 900); }
    const gT = anyVis ? (flying || ROCKETS.length ? 0.35 : 1) : 0;
    if (Math.abs(gT - glow) > 0.01) { glow += (gT - glow) * (gT > glow ? 0.035 : 0.12); busy = true; } else glow = gT;

    // backdrop: black screen, faint track lanes, START line, ghost of the year
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    ctx.fillStyle = '#05060d'; ctx.fillRect(-4000, -4000, W + 8000, H + 8000);
    const sky = ctx.createLinearGradient(0, 0, 0, LINE); sky.addColorStop(0, 'rgba(40,44,90,0)'); sky.addColorStop(1, 'rgba(60,50,90,.22)');
    ctx.fillStyle = sky; ctx.fillRect(-4000, 0, W + 8000, LINE);
    ctx.fillStyle = '#fff';
    for (const [sx, sy, sr, ph] of STARS) { ctx.globalAlpha = 0.18 + 0.3 * (calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.0012 + ph)); ctx.beginPath(); ctx.arc(sx, sy, sr / Math.sqrt(tr.k), 0, 6.2832); ctx.fill(); }
    ctx.globalAlpha = 1;
    const fx = physics(now); if (fx) busy = true;
    drawSparks(now);
    ctx.fillStyle = 'rgba(244,243,248,.92)'; ctx.fillRect(-4000, LINE + 4, W + 8000, 30);
    ctx.font = '400 22px Anton, Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#121016';
    if (S.layout === 'regions') {
      const cnt = [0, 0, 0, 0]; for (let i = 0; i < n; i++) if (VIS[i]) cnt[D.region[i]]++;
      mask.forEach((d, j) => ctx.fillText(`${D.dict.region[j].toUpperCase()} · ${fmt(cnt[j])}`, d.cx, LINE + 20));
    } else ctx.fillText('S T A R T', W / 2, LINE + 20);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.font = '560px Anton, Impact, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.035)'; '2015'.split('').forEach((s, j) => ctx.fillText(s, digitsX[j], 598));

    // grains, grouped by colour
    octx.setTransform(dpr, 0, 0, dpr, 0, 0); octx.clearRect(0, 0, cw, ch);
    octx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    const key = S.colorBy, codes = D.dict[key].length;
    const cols = d3.range(codes).map(c => stageColor(c));
    for (let c = 0; c < codes; c++) {
      octx.fillStyle = cols[c];
      for (let i = 0; i < n; i++) {
        if (D[key][i] !== c || A[i] < 0.01 || Number.isNaN(X[i])) continue;
        const fly = T0[i] && now < T0[i] + DUR[i];
        const r = R[i] * (fly ? 1.25 : 1);
        if (fly && ARC[i] === 0) { // spark streak behind each grain as the shell opens
          const u0 = Math.max(0, (now - T0[i]) / DUR[i] - 0.16), e0 = ease(u0);
          octx.globalAlpha = A[i] * 0.55; octx.strokeStyle = cols[c]; octx.lineWidth = r * 1.1; octx.lineCap = 'round';
          octx.beginPath(); octx.moveTo(FX[i] + (TX[i] - FX[i]) * e0, FY[i] + (TY[i] - FY[i]) * e0 + Math.sin(Math.PI * e0) * 7); octx.lineTo(X[i], Y[i]); octx.stroke();
        }
        octx.globalAlpha = A[i] * (fly || calm || glow < 0.9 ? 1 : 0.8 + 0.2 * Math.sin(now * 0.004 + JIT[i] * 40));
        octx.beginPath(); octx.arc(X[i], Y[i], r, 0, 6.2832); octx.fill();
      }
    }
    // sparkle: settled grains catch the light in turn, a white four-point glint that flares and fades
    if (!calm && glow > 0.5) {
      octx.strokeStyle = '#fff'; octx.fillStyle = '#fff'; octx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        if (!VIS[i] || A[i] < 0.5 || Number.isNaN(X[i]) || (T0[i] && now < T0[i] + DUR[i])) continue;
        const s = (now / 2600 + JIT[i] * 13.7) % 1;
        if (s > 0.045) continue;
        const f = Math.sin(Math.PI * s / 0.045) * A[i] * glow, L = R[i] * (1.8 + 3 * f);
        octx.globalAlpha = f; octx.lineWidth = Math.max(0.5, R[i] * 0.35);
        octx.beginPath(); octx.moveTo(X[i] - L, Y[i]); octx.lineTo(X[i] + L, Y[i]); octx.moveTo(X[i], Y[i] - L); octx.lineTo(X[i], Y[i] + L); octx.stroke();
        octx.globalAlpha = f * 0.6; const d = L * 0.45;
        octx.beginPath(); octx.moveTo(X[i] - d, Y[i] - d); octx.lineTo(X[i] + d, Y[i] + d); octx.moveTo(X[i] - d, Y[i] + d); octx.lineTo(X[i] + d, Y[i] - d); octx.stroke();
        octx.globalAlpha = f; octx.beginPath(); octx.arc(X[i], Y[i], R[i] * 0.9, 0, 6.2832); octx.fill();
      }
    }
    // rockets climbing from the start line, then a flash where each shell bursts
    for (const rk of ROCKETS) {
      if (now < rk.t0) continue;
      if (now >= rk.t1 && !rk.fired) { rk.fired = true; if (!calm) shell(rk.x1, rk.y1, FIREWORK[Math.min(5, rankOf(S.colorBy, rk.c))].h, 'peony', 16 + Math.round(24 * rk.big), 0.55 + 0.4 * rk.big, 0.75); }
      const col = cols[rk.c] || '#fff';
      if (now < rk.t1) {
        const u = (now - rk.t0) / (rk.t1 - rk.t0), p = 1 - (1 - u) ** 2, p0 = 1 - (1 - Math.max(0, u - 0.3)) ** 2;
        const x = rk.x0 + (rk.x1 - rk.x0) * p, y = rk.y0 + (rk.y1 - rk.y0) * p, x0 = rk.x0 + (rk.x1 - rk.x0) * p0, y0 = rk.y0 + (rk.y1 - rk.y0) * p0;
        const g = octx.createLinearGradient(x0, y0, x, y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, col);
        octx.globalAlpha = 0.9; octx.strokeStyle = g; octx.lineWidth = 2.2; octx.lineCap = 'round';
        octx.beginPath(); octx.moveTo(x0, y0); octx.lineTo(x, y); octx.stroke();
        octx.fillStyle = '#fff'; octx.beginPath(); octx.arc(x, y, 2.6, 0, 6.2832); octx.fill();
      } else {
        const q = Math.min(1, (now - rk.t1) / 900), rad = 6 + (18 + 40 * rk.big) * ease(q);
        octx.globalAlpha = (1 - q) * 0.9; octx.fillStyle = '#fff'; octx.beginPath(); octx.arc(rk.x1, rk.y1, 5 * (1 - q) + 1, 0, 6.2832); octx.fill();
        octx.globalAlpha = (1 - q) * 0.6; octx.strokeStyle = col; octx.lineWidth = 2; octx.beginPath(); octx.arc(rk.x1, rk.y1, rad, 0, 6.2832); octx.stroke();
        octx.fillStyle = '#fff'; // glitter: specks thrown out of the burst that drift down and flicker
        for (let j = 0; j < 14; j++) {
          const a = j * 0.449 + rk.x1, dist = rad * (0.8 + 0.5 * ((j * 37) % 10) / 10);
          octx.globalAlpha = (1 - q) * (0.5 + 0.5 * Math.sin(now * 0.05 + j * 2.1));
          octx.beginPath(); octx.arc(rk.x1 + Math.cos(a) * dist, rk.y1 + Math.sin(a) * dist + 26 * q * q, 1.3, 0, 6.2832); octx.fill();
        }
      }
    }
    octx.globalAlpha = 1;
    if (hover >= 0 && VIS[hover]) { octx.strokeStyle = '#fff'; octx.lineWidth = 1.6 / k * base.s; octx.beginPath(); octx.arc(X[hover], Y[hover], R[hover] * 2.4, 0, 6.2832); octx.stroke(); }
    if (pinned >= 0 && VIS[pinned]) { octx.strokeStyle = '#fff'; octx.lineWidth = 2 / k * base.s; octx.beginPath(); octx.arc(X[pinned], Y[pinned], R[pinned] * 3, 0, 6.2832); octx.stroke(); }

    // composite: a bloom that grows once every promise has landed
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (glow > 0.01 && 'filter' in ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.filter = `blur(${Math.round(8 * dpr)}px)`; ctx.globalAlpha = 0.85 * glow; ctx.drawImage(off, 0, 0);
      ctx.filter = `blur(${Math.round(26 * dpr)}px)`; ctx.globalAlpha = 0.75 * glow; ctx.drawImage(off, 0, 0);
      ctx.restore();
    }
    ctx.drawImage(off, 0, 0);
    if (glow > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 * glow; ctx.drawImage(off, 0, 0); ctx.restore(); }

    const span = S.d0 === S.d1 ? D.dict.day[S.d0] : `${D.dict.day[S.d0]} – ${D.dict.day[S.d1]}`;
    const hud = `${span}<span>${fmt(settled)} ${settled === 1 ? 'promise' : 'promises'} in place${flying ? ' · ' + fmt(flying) + ' on the way' : ''}</span>`;
    if ($('hud').innerHTML !== hud) $('hud').innerHTML = hud;
    if (busy) requestAnimationFrame(frame);
    else if (anyVis && !calm && !document.hidden) setTimeout(() => requestAnimationFrame(frame), 40); // twinkle and sparkle while idle
    else running = false;
  }

  // ---- interaction ----
  const toWorld = (px, py) => [((px - tr.x) / tr.k - base.ox) / base.s, ((py - tr.y) / tr.k - base.oy) / base.s];
  function find(e) {
    const b = cv.getBoundingClientRect(), [wx, wy] = toWorld(e.clientX - b.left, e.clientY - b.top);
    if (!qt) { qt = d3.quadtree().x(i => TX[i]).y(i => TY[i]); for (let i = 0; i < n; i++) if (VIS[i]) qt.add(i); }
    const i = qt.find(wx, wy, Math.max(6, 10 / (tr.k * base.s)));
    return i == null ? -1 : i;
  }
  function onMove(e) {
    if (e.buttons) return;
    const i = find(e);
    if (i !== hover) { hover = i; kick(); }
    if (i >= 0) showTip(e, cardHtml(i)); else hideTip();
  }
  function onClick(e) {
    const i = find(e);
    if (i >= 0) { pinned = i; const c = $('card'); c.innerHTML = '<button class="x" type="button" aria-label="Close">×</button>' + cardHtml(i); c.hidden = false; c.querySelector('.x').onclick = unpin; hideTip(); kick(); }
    else unpin();
  }
  function zoomBy(f) { userZoomed = true; sel.transition().duration(450).call(zoom.scaleBy, f); }
  function fit(ms = 0) { userZoomed = false; (ms ? sel.transition().duration(ms) : sel).call(zoom.transform, d3.zoomIdentity); }
  // trailer camera: start close on the start line, pull back to the whole year
  function trailerCamera(ms) {
    if (userZoomed && tr.k > 1.01) return;
    const k0 = 3, bx = base.ox + (W / 2) * base.s, by = base.oy + (LINE - 30) * base.s;
    const t0 = d3.zoomIdentity.translate(cw / 2 - k0 * bx, ch * 0.62 - k0 * by).scale(k0);
    sel.interrupt().call(zoom.transform, t0);
    sel.transition().delay(300).duration(ms).ease(d3.easeCubicInOut).call(zoom.transform, d3.zoomIdentity);
    userZoomed = false;
  }
  function focusOn(wx, wy, k, ms = 900) {
    const bx = base.ox + wx * base.s, by = base.oy + wy * base.s;
    sel.transition().duration(ms).ease(d3.easeCubicInOut).call(zoom.transform, d3.zoomIdentity.translate(cw / 2 - k * bx, ch / 2 - k * by).scale(k));
  }
  return { init, sync, resize, highlight, reset, kick, zoomBy, fit, trailerCamera, focusOn, digitCenter: j => mask[j].cx, W, H };
})();

function cardHtml(i) {
  const g = D.gender[i] === 0 ? 'A woman' : 'A man', rt = D.rt[i];
  return `<div class="tt"><span class="sw" style="background:${stageColor(D.type[i], 'type')}"></span>${esc(D.dict.cat[D.cat[i]])}</div>` +
    `<div class="q">“${esc(D.text[i])}”</div>` +
    `<div class="meta">${g} in ${esc(D.dict.state[D.state[i]])} (${esc(D.dict.region[D.region[i]])}) · ${D.dict.day[D.day[i]]}${rt ? ` · ${fmt(rt)} retweet${rt === 1 ? '' : 's'}` : ''}</div>`;
}
function unpin() { pinned = -1; $('card').hidden = true; Hero.kick(); }

// ---------- dock: story button, play, day brush ----------
function renderDock() {
  const el = $('timeline'), W = el.clientWidth || 400, H = el.clientHeight || 40;
  const cnt = new Array(ND).fill(0); scan('day', i => cnt[D.day[i]]++);
  const x = d3.scaleLinear().domain([-0.5, ND - 0.5]).range([4, W - 4]);
  const y = d3.scaleLinear().domain([0, d3.max(cnt) || 1]).range([H - 14, 2]);
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`);
  svg.selectAll('rect.b').data(cnt).join('rect').attr('class', (d, k) => 'b' + (k >= S.d0 && k <= S.d1 ? ' on' : ''))
    .attr('x', (d, k) => x(k - 0.38)).attr('width', Math.max(1, x(0.76) - x(0))).attr('y', d => y(d)).attr('height', d => H - 14 - y(d))
    .attr('fill', (d, k) => k >= S.d0 && k <= S.d1 ? null : 'var(--line)');
  svg.selectAll('text.d').data(D.dict.day).join('text').attr('class', 'd').attr('text-anchor', 'middle').attr('x', (d, k) => x(k)).attr('y', H - 2)
    .text((d, k) => k === 0 || k === 10 || k === 11 || k === ND - 1 || W > 520 ? d.split(' ')[0] : '');
  const brush = d3.brushX().extent([[0, 0], [W, H]]).on('end', e => {
    if (!e.sourceEvent) return;
    if (playing) stopPlay();
    if (!e.selection) {
      const k = Math.max(0, Math.min(ND - 1, Math.round(x.invert(d3.pointer(e.sourceEvent, el)[0]))));
      if (S.d0 === k && S.d1 === k) { S.d0 = 0; S.d1 = ND - 1; } else { S.d0 = S.d1 = k; }
    } else { const [a, b] = e.selection.map(x.invert); S.d0 = Math.max(0, Math.round(a)); S.d1 = Math.min(ND - 1, Math.max(S.d0, Math.round(b))); }
    update();
  });
  const bg = svg.selectAll('g.brush').data([0]).join('g').attr('class', 'brush').call(brush);
  bg.call(brush.move, S.d0 === 0 && S.d1 === ND - 1 ? null : [x(S.d0 - 0.5), x(S.d1 + 0.5)]);
  $('dayText').textContent = S.d0 === 0 && S.d1 === ND - 1 ? 'All 13 days' : S.d0 === S.d1 ? D.dict.day[S.d0] : `${D.dict.day[S.d0]} – ${D.dict.day[S.d1]}`;
}

// play = the countdown: each day's promises leave the start line together
function play(auto) {
  if (playing) stopPlay();
  const tick = 900, from = 0;
  S.d0 = from; S.d1 = from - 1;
  Hero.reset(); Hero.sync({ instant: true });
  $('play').textContent = '❚❚'; $('play').setAttribute('aria-label', 'Pause');
  Hero.trailerCamera(tick * ND + 1400);
  let d = from - 1;
  const step = () => {
    d++; S.d1 = d; renderAll({ spread: tick * 0.95 });
    if (d >= ND - 1) { stopPlay(true); return; }
    playing = setTimeout(step, tick);
  };
  playing = setTimeout(step, auto === 'story' ? 2600 : 250);
}
function stopPlay(done) {
  clearTimeout(playing); playing = null; $('play').textContent = '▶'; $('play').setAttribute('aria-label', 'Play the countdown');
  if (!done) { S.d1 = Math.max(S.d1, S.d0); Hero.fit(500); update(); } else writeUrl();
  if (done && story && story.k === 0) setTimeout(() => titleCard('Every grain is someone\'s promise', 'The year is full', 3400), 2200);
}
let tcTimer;
function titleCard(big, small, ms) {
  const el = $('titlecard'); el.innerHTML = `<small>${esc(small)}</small><p>${esc(big)}</p>`; el.classList.add('on');
  clearTimeout(tcTimer); tcTimer = setTimeout(() => el.classList.remove('on'), ms);
}

// ---------- story: a trailer in seven scenes ----------
let SCENES = [];
function buildScenes() {
  const all = d3.range(D.n), N = all.length;
  const byDay = d3.rollup(all, v => v.length, i => D.day[i]);
  const t = k => all.filter(i => D.type[i] === k);
  const g = (ids, s) => ids.filter(i => D.gender[i] === s).length;
  const share = d3.range(4).map(r => { const ids = all.filter(i => D.region[i] === r); return ids.filter(i => D.type[i] === 0).length / ids.length; });
  const [lo, hi] = d3.extent(share).map(v => Math.round(v * 100));
  const eve = byDay.get(10), nyd = byDay.get(11), hum = t(1), hea = t(2), pg = t(0);
  return [
    { fig: fmt(N), sub: 'promises', title: 'Everyone starts somewhere', body: `Between 21 December 2014 and 2 January 2015, <b>${fmt(N)} people</b> across the US tweeted a promise to themselves. Each grain is one of them, and each digit of 2015 is one region, west to east. Watch them leave the start line.`,
      layout: 'regions', days: [0, ND - 1], hl: null, run: () => { titleCard(`${fmt(N)} people made a promise out loud`, 'December 2014', 2500); play('story'); } },
    { fig: fmt(eve + nyd), sub: 'on 31 Dec & 1 Jan', title: 'The midnight flood', body: `For ten days the promises trickle in. Then New Year's Eve brings <b>${fmt(eve)}</b> and New Year's Day <b>${fmt(nyd)}</b>: ${pct((eve + nyd) / N)} of every promise, in two days.`,
      layout: 'regions', days: [0, ND - 1], hl: i => D.day[i] === 10 || D.day[i] === 11 },
    { fig: pct(pg.length / N), sub: 'personal growth', title: 'Becoming a better self', body: `<b>${fmt(pg.length)}</b> promises, about one in three, were about growing as a person: the biggest hope by far.`,
      layout: 'regions', days: [0, ND - 1], hl: i => D.type[i] === 0 },
    { fig: fmt(hum.length), sub: 'promises made in jest', title: 'Laughing it off', body: `One in five promises was a joke about the whole idea. Men wrote <b>${fmt(g(hum, 1))}</b> of them and women <b>${fmt(g(hum, 0))}</b>.`,
      layout: 'regions', days: [0, ND - 1], hl: i => D.type[i] === 1 },
    { fig: fmt(hea.length), sub: 'health & fitness', title: 'Body and heart', body: `Health and fitness came third. Women made <b>${fmt(g(hea, 0))}</b> of these promises and men <b>${fmt(g(hea, 1))}</b>.`,
      layout: 'regions', days: [0, ND - 1], hl: i => D.type[i] === 2 },
    { fig: `${lo}–${hi}%`, sub: 'personal growth, every region', title: 'Four corners, one hope', body: `Each digit is one region, west to east, and the layers look almost alike: personal growth fills between <b>${lo}% and ${hi}%</b> of every one.`,
      layout: 'regions', days: [0, ND - 1], hl: null },
    { fig: '2015', sub: 'your turn', title: 'Your start line', body: 'Scroll or use + to zoom into the year, hover a grain to read the promise, or press ▶ to set off the fireworks again.',
      layout: 'regions', days: [0, ND - 1], hl: null, run: () => Hero.fit(900) }
  ];
}
function startStory() {
  SCENES = buildScenes();
  const t = S.theme; S = DEFAULT(); S.theme = t; $('colorSel').value = S.colorBy;
  story = { k: 0 }; $('storyBtn').setAttribute('aria-pressed', 'true'); showScene();
}
function showScene() {
  const sc = SCENES[story.k], el = $('story');
  if (playing && story.k !== 0) stopPlay(true);
  S.layout = sc.layout; [S.d0, S.d1] = sc.days; storyHL = sc.hl;
  el.innerHTML = `<div class="fig">${sc.fig}<small>${esc(sc.sub)}</small></div><div><h3>${esc(sc.title)}</h3><p>${sc.body}</p></div>
    <div class="nav"><span class="step">${story.k + 1} / ${SCENES.length}</span><button class="dockbtn" id="sSkip" type="button">Skip</button><button class="dockbtn primary" id="sNext" type="button" aria-pressed="true">${story.k < SCENES.length - 1 ? 'Next ›' : 'Explore'}</button></div>
    <div class="bars">${SCENES.map((_, k) => `<i class="${k <= story.k ? 'done' : ''}"></i>`).join('')}</div>`;
  el.classList.add('on'); $('storyLabel').textContent = `Trailer ${story.k + 1}/${SCENES.length}`;
  $('sNext').onclick = () => { if (story.k < SCENES.length - 1) { story.k++; showScene(); } else endStory(); };
  $('sSkip').onclick = endStory;
  renderAll(); if (sc.run) sc.run();
  Hero.highlight(storyHL);
}
function endStory() {
  if (playing) stopPlay(true);
  story = null; storyHL = null; Hero.highlight(null); $('story').classList.remove('on'); $('titlecard').classList.remove('on');
  $('storyBtn').setAttribute('aria-pressed', 'false'); $('storyLabel').textContent = 'Watch the trailer';
  S.d0 = 0; S.d1 = ND - 1; update();
}

// ---------- supporting charts (follow the page theme) ----------
function svgIn(el, W, H) { const s = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H); s.selectAll('*').remove(); return s; }
function toggle(key, k) { S.f[key] = S.f[key] === k ? -1 : k; update(); }

function renderCats() {
  const el = $('catChart'), W = el.clientWidth || 500, c = new Array(D.dict.cat.length).fill(0); let tot = 0;
  scan('cat', i => { c[D.cat[i]]++; tot++; });
  const typeOfCat = D.dict.cat.map((_, k) => D.type[D.cat.indexOf(k)]);
  const rows = d3.range(c.length).filter(k => c[k] > 0);
  if (!rows.length) { el.innerHTML = '<div class="empty">No promises match these filters.</div>'; return; }
  const rh = 24, lw = Math.min(215, W * 0.42), H = rows.length * rh + 4, x = d3.scaleLinear().domain([0, d3.max(rows, k => c[k])]).range([0, W - lw - 90]);
  const svg = svgIn(el, W, H);
  rows.forEach((k, r) => {
    const g = svg.append('g').attr('class', 'row').attr('transform', `translate(0,${r * rh})`).attr('opacity', S.f.cat >= 0 && S.f.cat !== k ? 0.35 : 1).on('click', () => toggle('cat', k));
    g.append('text').attr('y', rh / 2 + 4).text(D.dict.cat[k].length > 26 ? D.dict.cat[k].slice(0, 25) + '…' : D.dict.cat[k]);
    g.append('rect').attr('x', lw).attr('y', 4).attr('height', rh - 8).attr('rx', 3).attr('width', Math.max(1, x(c[k]))).attr('fill', colorOfKey(typeOfCat[k], S.theme, 'type'));
    g.append('text').attr('x', lw + x(c[k]) + 6).attr('y', rh / 2 + 4).attr('class', 'bold').text(fmt(c[k])).append('tspan').attr('class', '').attr('dx', 5).attr('fill', 'var(--text-3)').text(pct(c[k] / tot));
    g.append('title').text(`${D.dict.cat[k]} (${D.dict.type[typeOfCat[k]]}): ${fmt(c[k])}`);
  });
}

function renderDays() {
  const key = S.colorBy, el = $('dayChart'), W = el.clientWidth || 500, H = 230, m = { t: 10, r: 6, b: 34, l: 40 };
  const by = d3.range(ND).map(() => new Array(D.dict[key].length).fill(0));
  scan('day', i => by[D.day[i]][D[key][i]]++);
  const stack = d3.stack().keys(ORDER[key]).value((d, k) => d[k])(by);
  const x = d3.scaleBand().domain(d3.range(ND)).range([m.l, W - m.r]).padding(0.18);
  const y = d3.scaleLinear().domain([0, d3.max(by, d => d3.sum(d)) || 1]).nice().range([H - m.b, m.t]);
  const svg = svgIn(el, W, H);
  svg.append('g').attr('class', 'axis gridline').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r))).call(a => a.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickFormat(k => D.dict.day[k].split(' ')[0]));
  svg.append('text').attr('x', x(0)).attr('y', H - 4).text('December 2014');
  svg.append('text').attr('x', W - m.r).attr('text-anchor', 'end').attr('y', H - 4).text('January 2015');
  svg.append('g').selectAll('g').data(stack).join('g').attr('fill', s => colorOfKey(s.key)).selectAll('rect').data(s => s.map((v, d) => [v, d])).join('rect')
    .attr('x', ([, d]) => x(d)).attr('width', x.bandwidth()).attr('y', ([v]) => y(v[1])).attr('height', ([v]) => Math.max(0, y(v[0]) - y(v[1])))
    .attr('opacity', ([, d]) => d >= S.d0 && d <= S.d1 ? 1 : 0.3).style('cursor', 'pointer')
    .on('click', (e, [, d]) => { if (S.d0 === d && S.d1 === d) { S.d0 = 0; S.d1 = ND - 1; } else S.d0 = S.d1 = d; update(); })
    .on('pointerenter', (e, [, d]) => showTip(e, `<div class="tt">${D.dict.day[d]}</div><table>${ORDER[key].filter(k => by[d][k]).map(k => `<tr><td><span class="sw" style="background:${colorOfKey(k, 'dark')}"></span> ${esc(D.dict[key][k])}</td><td class="n">${fmt(by[d][k])}</td></tr>`).join('')}<tr><td><b>All</b></td><td class="n"><b>${fmt(d3.sum(by[d]))}</b></td></tr></table>`))
    .on('pointermove', moveTip).on('pointerleave', hideTip);
}

function renderGender() {
  const el = $('genderChart'), W = el.clientWidth || 500;
  const c = [new Array(6).fill(0), new Array(6).fill(0)], tot = [0, 0];
  for (let i = 0; i < D.n; i++) if (passEx(i, ['gender', 'type'])) { c[D.gender[i]][D.type[i]]++; tot[D.gender[i]]++; }
  if (!tot[0] && !tot[1]) { el.innerHTML = '<div class="empty">No promises match these filters.</div>'; return; }
  const rows = d3.range(6), rh = 34, lw = Math.min(170, W * 0.34), H = rows.length * rh + 26;
  const sh = (gk, k) => tot[gk] ? c[gk][k] / tot[gk] : 0;
  const x = d3.scaleLinear().domain([0, d3.max(rows, k => Math.max(sh(0, k), sh(1, k))) || 1]).range([0, W - lw - 50]);
  const svg = svgIn(el, W, H), col = [colorOfKey(0, S.theme, 'gender'), colorOfKey(1, S.theme, 'gender')];
  ['Women', 'Men'].forEach((t, gk) => { svg.append('rect').attr('x', lw + gk * 130).attr('y', 2).attr('width', 10).attr('height', 10).attr('rx', 2).attr('fill', col[gk]); svg.append('text').attr('x', lw + 14 + gk * 130).attr('y', 11).text(`${t} (${fmt(tot[gk])})`); });
  rows.forEach((k, r) => {
    const g = svg.append('g').attr('class', 'row').attr('transform', `translate(0,${22 + r * rh})`).attr('opacity', S.f.type >= 0 && S.f.type !== k ? 0.35 : 1).on('click', () => toggle('type', k));
    g.append('text').attr('y', rh / 2 + 3).text(D.dict.type[k]);
    [0, 1].forEach(gk => {
      g.append('rect').attr('x', lw).attr('y', 4 + gk * 13).attr('height', 11).attr('rx', 2).attr('width', Math.max(1, x(sh(gk, k)))).attr('fill', col[gk]);
      g.append('text').attr('x', lw + x(sh(gk, k)) + 5).attr('y', 13 + gk * 13).text(pct(sh(gk, k)));
    });
  });
}

function renderRegions() {
  const el = $('regionChart'), W = el.clientWidth || 500;
  const c = d3.range(4).map(() => new Array(6).fill(0)), tot = [0, 0, 0, 0];
  for (let i = 0; i < D.n; i++) if (passEx(i, ['region', 'type'])) { c[D.region[i]][D.type[i]]++; tot[D.region[i]]++; }
  if (!d3.sum(tot)) { el.innerHTML = '<div class="empty">No promises match these filters.</div>'; return; }
  const lw = Math.min(170, W * 0.32), cwid = (W - lw) / 4, rh = 30, H = 6 * rh + 40, shares = [];
  c.forEach((row, r) => row.forEach((v, k) => tot[r] && shares.push(v / tot[r])));
  const L = d3.scaleLinear().domain(d3.extent(shares)).range(S.theme === 'dark' ? [22, 78] : [92, 45]);
  const svg = svgIn(el, W, H);
  D.dict.region.forEach((r, j) => svg.append('text').attr('class', 'bold').attr('x', lw + j * cwid + cwid / 2).attr('y', 13).attr('text-anchor', 'middle').text(r).append('tspan').attr('x', lw + j * cwid + cwid / 2).attr('dy', 14).attr('class', '').style('font-weight', 400).text(fmt(tot[j])));
  d3.range(6).forEach(k => {
    svg.append('text').attr('x', 0).attr('y', 40 + k * rh + rh / 2 + 4).text(D.dict.type[k]);
    d3.range(4).forEach(j => {
      const s = tot[j] ? c[j][k] / tot[j] : 0, l = L(s), on = (S.f.region < 0 || S.f.region === j) && (S.f.type < 0 || S.f.type === k);
      const g = svg.append('g').attr('class', 'cell').attr('transform', `translate(${lw + j * cwid + 2},${40 + k * rh + 2})`).attr('opacity', on ? 1 : 0.35)
        .on('click', () => { const same = S.f.region === j && S.f.type === k; S.f.region = same ? -1 : j; S.f.type = same ? -1 : k; update(); });
      g.append('rect').attr('width', cwid - 4).attr('height', rh - 4).attr('rx', 4).attr('fill', hclHex(HUE.h, HUE.c * 0.9, l));
      g.append('text').attr('x', (cwid - 4) / 2).attr('y', rh / 2 + 2).attr('text-anchor', 'middle').style('fill', (S.theme === 'dark' ? l > 55 : l > 68) ? '#140806' : '#fff').text(tot[j] ? pct(s) : '–');
      g.append('title').text(`${D.dict.region[j]}: ${fmt(c[j][k])} of ${fmt(tot[j])} promises were ${D.dict.type[k].toLowerCase()}`);
    });
  });
}
function passEx(i, keys) { // every filter except these, so the whole grid stays visible (the chosen cells are marked)
  if (D.day[i] < S.d0 || D.day[i] > S.d1) return false;
  for (const { key } of CONFIG.dims) if (!keys.includes(key) && S.f[key] >= 0 && D[key][i] !== S.f[key]) return false;
  return true;
}

function renderQuotes() {
  const ids = []; scan(null, i => { if (D.text[i].length > 35) ids.push(i); });
  const r = rng(97 * quoteSeed + ids.length), pick = [];
  for (let k = 0; k < Math.min(6, ids.length); k++) { const j = k + Math.floor(r() * (ids.length - k)); [ids[k], ids[j]] = [ids[j], ids[k]]; pick.push(ids[k]); }
  $('quotes').innerHTML = pick.length ? pick.map(i => `<blockquote>“${esc(D.text[i])}”<footer><span class="sw" style="background:${colorOfKey(D.type[i], S.theme, 'type')}"></span>${esc(D.dict.cat[D.cat[i]])} · ${D.gender[i] === 0 ? 'a woman' : 'a man'} in ${esc(D.dict.state[D.state[i]])} · ${D.dict.day[D.day[i]]}</footer></blockquote>`).join('')
    : '<div class="empty">No promises match these filters.</div>';
}

// ---------- table + CSV ----------
const HEAD = ['Day', 'Type', 'Category', 'Region', 'State', 'Who', 'Retweets', 'Promise'];
function filteredRows() { const r = []; scan(null, i => r.push(i)); return r; }
const rowVals = i => [D.dict.day[D.day[i]] + (D.day[i] < 11 ? ' 2014' : ' 2015'), D.dict.type[D.type[i]], D.dict.cat[D.cat[i]], D.dict.region[D.region[i]], D.dict.state[D.state[i]], D.dict.gender[D.gender[i]], D.rt[i] ?? '', D.text[i]];
function openTable() {
  const rows = filteredRows();
  $('tableTitle').textContent = `${fmt(rows.length)} ${rows.length === 1 ? 'promise' : 'promises'}` + (rows.length > 500 ? ' (first 500 shown)' : '');
  $('tableWrap').innerHTML = `<table><tr>${HEAD.map(h => `<th>${h}</th>`).join('')}</tr>${rows.slice(0, 500).map(i => `<tr>${rowVals(i).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>`;
  $('tableDlg').showModal();
}
function downloadCsv() {
  const q = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
  const csv = [HEAD, ...filteredRows().map(rowVals)].map(r => r.map(q).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'new-year-promises.csv'; a.click();
}

// ---------- tooltip ----------
const tip = $('tip');
function showTip(e, html) { tip.innerHTML = html; tip.classList.add('on'); moveTip(e); }
function moveTip(e) { const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14)) + 'px'; tip.style.top = Math.max(8, Math.min(innerHeight - h - 8, e.clientY + 14)) + 'px'; }
function hideTip() { tip.classList.remove('on'); }

// ---------- URL state ----------
const dayKey = k => D.dict.day[k].replace(' ', '').toLowerCase();
function readUrl() {
  const p = PARAMS;
  if (p.get('days')) { const [a, b] = p.get('days').toLowerCase().split('-'); const ia = D.dict.day.findIndex((_, k) => dayKey(k) === a), ib = D.dict.day.findIndex((_, k) => dayKey(k) === (b || a)); if (ia >= 0) { S.d0 = ia; S.d1 = Math.max(ia, ib >= 0 ? ib : ia); } }
  CONFIG.dims.forEach(d => { const v = p.get(d.key); if (v != null) { const k = D.dict[d.key].findIndex(x => x.toLowerCase() === v.toLowerCase()); if (k >= 0) S.f[d.key] = k; } });
  if (CONFIG.dims.some(d => d.color && d.key === p.get('color'))) S.colorBy = p.get('color');
  if (p.get('palette') === 'mono') PALETTE = 'mono';
  if (['dark', 'light'].includes(p.get('theme'))) S.theme = p.get('theme');
  if (p.get('hue') && !isNaN(+p.get('hue'))) HUE.h = +p.get('hue');
  if (p.get('chroma') && !isNaN(+p.get('chroma'))) HUE.c = +p.get('chroma');
  if (p.get('view') === 'hero') document.documentElement.classList.add('hero-only');
  if (p.get('bg') === 'transparent') document.documentElement.classList.add('bg-clear');
}
function writeUrl() {
  if (playing || story) return;
  const p = new URLSearchParams();
  if (S.d0 !== 0 || S.d1 !== ND - 1) p.set('days', S.d0 === S.d1 ? dayKey(S.d0) : `${dayKey(S.d0)}-${dayKey(S.d1)}`);
  CONFIG.dims.forEach(d => { if (S.f[d.key] >= 0) p.set(d.key, D.dict[d.key][S.f[d.key]]); });
  if (S.colorBy !== CONFIG.defaultColor) p.set('color', S.colorBy);
  if (PALETTE !== 'firework') p.set('palette', PALETTE);
  if (S.theme !== 'dark') p.set('theme', S.theme);
  if (HUE.h !== CONFIG.hue.h) p.set('hue', HUE.h);
  if (HUE.c !== CONFIG.hue.c) p.set('chroma', HUE.c);
  try { history.replaceState(null, '', location.pathname + location.search + (p.toString() ? '#' + p : '')); } catch (e) { /* sandboxed iframe */ }
}
})();
