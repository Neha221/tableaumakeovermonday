/* 78 Gifts on the Tree: the Twelve Days of Christmas, priced for 2026.
   A static page: no build step, no libraries. Data comes from data/gifts.json (see data/prep.py).
   URL params: mode=song, day=1..12, gift=1..12 (pinned card), scene=1..7 (story open),
   story=0, view=hero, bg=transparent, theme=light|dark, hue=NNN, chroma=NN. */
{
const CONFIG = { hue: 18, chroma: 58 };   // cranberry red: wrapping paper, ribbons, holly berries

const Q = new URLSearchParams(location.search);
const root = document.documentElement;
const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const HUE = +Q.get("hue") || CONFIG.hue, CHROMA = +Q.get("chroma") || CONFIG.chroma;

const state = {
  mode: Q.get("mode") === "song" ? "song" : "once",
  day: Math.min(12, Math.max(1, +Q.get("day") || 12)),
  gift: +Q.get("gift") || 0,           // pinned gift (1..12), 0 = none
  scene: +Q.get("scene") || 0,         // story scene (1..n), 0 = story closed
  hover: 0,
  theme: Q.get("theme") === "light" ? "light" : "dark",
  playing: null
};
if (Q.get("view") === "hero") root.classList.add("view-hero");
if (Q.get("story") === "0") { root.classList.add("nostory"); state.scene = 0; }
if (Q.get("bg") === "transparent") root.classList.add("transparent");

/* ---------- colour: one hue, shades by lightness (SKILLS.md §3) ---------- */
function hcl(h, c, l) {
  const r = h * Math.PI / 180, a = Math.cos(r) * c, b = Math.sin(r) * c;
  let y = (l + 16) / 116, x = y + a / 500, z = y - b / 200;
  const f = t => t > 6 / 29 ? t ** 3 : 3 * (6 / 29) ** 2 * (t - 4 / 29);
  x = .95047 * f(x); y = f(y); z = 1.08883 * f(z);
  const g = t => { t = t <= .0031308 ? 12.92 * t : 1.055 * t ** (1 / 2.4) - .055; return Math.max(0, Math.min(1, t)); };
  const rgb = [3.2404542 * x - 1.5371385 * y - .4985314 * z, -.969266 * x + 1.8760108 * y + .041556 * z, .0556434 * x - .2040259 * y + 1.0572252 * z];
  if (rgb.some(v => v < -.002 || v > 1.002) && c > 4) return hcl(h, c - 3, l);   // out of gamut: lower chroma, keep hue
  return "#" + rgb.map(v => Math.round(g(v) * 255).toString(16).padStart(2, "0")).join("");
}
const dark = () => state.theme === "dark";
// t in 0..1: 1 = the dearest gift, drawn with the most contrast.
function shadeL(t) { return dark() ? 40 + t * 48 : 74 - t * 46; }
function shade(t) { const L = shadeL(t); return hcl(HUE, CHROMA * (t < .08 || t > .92 ? .8 : 1), L); }
// Ornaments in Christmas colours (NEHA's ask; an exception to the one-hue rule, like the fireworks week).
// Each colour is a kind of gift: red for the hired people, green for the birds and animals, gold for the rings.
const XC = { people: { h: 22, c: 72, L: 44, n: "People" }, animals: { h: 148, c: 44, L: 40, n: "Birds and animals" }, rings: { h: 82, c: 62, L: 74, n: "Gold rings" } };
const KIND = d => d === 5 ? "rings" : d >= 8 ? "people" : "animals";
const kc = i => XC[KIND(i + 1)];
// NEHA then chose the original cranberry shades (lighter = dearer gift). ?palette=xmas brings the red/green/gold back.
const XMAS = Q.get("palette") === "xmas";
const tOf = i => Math.sqrt(G[i].each / Math.max(...G.map(g => g.each)));
const giftFill = i => { if (!XMAS) return shade(tOf(i)); const k = kc(i); return hcl(k.h, k.c, k.L); };
const giftLite = i => { if (!XMAS) return hcl(HUE, CHROMA * .45, Math.min(97, shadeL(tOf(i)) + 22)); const k = kc(i); return hcl(k.h, k.c * .55, Math.min(96, k.L + 26)); };
const giftDeep = i => { if (!XMAS) return hcl(HUE, CHROMA, Math.max(16, shadeL(tOf(i)) - 28)); const k = kc(i); return hcl(k.h, k.c, Math.max(14, k.L - 24)); };
const giftInk = i => { if (!XMAS) return inkOn(tOf(i)); const k = kc(i); return k.L > 60 ? hcl(k.h, 30, 20) : "#fff7f2"; };
function inkOn(t) { return shadeL(t) > 60 ? hcl(HUE, 25, 16) : hcl(HUE, 8, 97); }
function applyTheme() {
  root.dataset.theme = state.theme;
  const s = root.style, acc = dark() ? 62 : 48;
  s.setProperty("--accent", hcl(HUE, CHROMA, acc));
  s.setProperty("--on-accent", acc > 58 ? "#17191d" : "#ffffff");
  s.setProperty("--glow", hcl(HUE, CHROMA, 60) + (dark() ? "88" : "55"));
  $("themeBtn").textContent = dark() ? "Light" : "Dark";
}

/* ---------- helpers ---------- */
const money = (v, dp) => "$" + v.toLocaleString("en-US", { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 });
const cents = v => money(v, v < 1000 ? 2 : 0);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const WORD = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
function iconSVG(i, fill, ink, size) {
  return `<svg viewBox="-15 -15 30 30" width="${size}" height="${size}" aria-hidden="true"><circle r="15" fill="${fill}"/><g fill="${ink}" style="color:${ink}">${GIFT_ICONS[i].replace(/class="cut"/g, `fill="${fill}"`)}</g></svg>`;
}

let G = [];            // one object per day
let TOTAL = 0, SONG = 0, SONG_GIFTS = 0;
let L = null;          // tree layout

/* ---------- layout of the tree (internal units, viewBox 1000 wide) ---------- */
function layout() {
  const W = 1000, cx = 500, top = 74, rMax = 27, rMin = 9, gapX = 5;
  const uMax = Math.max(...G.map(g => g.each));
  const rows = G.map((g, i) => {
    const rTrue = rMax * Math.sqrt(g.each / uMax);
    return { i, r: Math.max(rMin, rTrue), small: rTrue < rMin };
  });
  let y = top, hwPrev = 30;
  rows.forEach((row, i) => {
    y = i === 0 ? top + row.r : y + rows[i - 1].r + row.r + 17;
    row.y = y;
    const need = G[i].count * row.r * 2 + (G[i].count - 1) * gapX;
    row.hw = Math.max(need / 2 + 20, 46 + i * 23, hwPrev + 8);
    hwPrev = row.hw;
    const span = G[i].count === 1 ? 0 : Math.min(2 * (row.hw - row.r - 18), Math.max(need - 2 * row.r, 2 * (row.hw - row.r - 18) * .92));
    row.xs = d3range(G[i].count).map(k => G[i].count === 1 ? cx : cx - span / 2 + k * span / (G[i].count - 1));
  });
  const last = rows[11];
  const base = last.y + last.r + 14;
  return { W, H: base + 46, cx, top, rows, base };
}
const d3range = n => Array.from({ length: n }, (_, k) => k);

/* ---------- motion: seeded RNG, 360 degree spins ---------- */
let seed = 1225;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
// Motion stays on even when the computer asks for reduced motion (Windows "Animation effects" off),
// because the moving ornaments are what this page was asked for; the dock button pauses everything.
const calm = () => root.classList.contains("still");
if (Q.get("motion") === "0") root.classList.add("still");
// A full turn seen from the side: the face narrows, shows its back (mirrored), and comes round again.
function spinIt(g, fast) {
  if (calm() || g._spinning) return;
  g._spinning = true;
  // The picture is printed on a sphere: it slides to the right edge while foreshortening,
  // disappears round the back, and comes back in from the left edge.
  const d = (g._r || 10) * .62;
  const a = g.animate([
    { transform: "translateX(0px) scaleX(1)", opacity: 1, easing: "ease-in" },
    { transform: `translateX(${d}px) scaleX(0.06)`, opacity: .85, offset: .3 },
    { transform: `translateX(${d}px) scaleX(0.06)`, opacity: 0, offset: .31 },
    { transform: `translateX(${-d}px) scaleX(0.06)`, opacity: 0, offset: .69 },
    { transform: `translateX(${-d}px) scaleX(0.06)`, opacity: .85, offset: .7, easing: "ease-out" },
    { transform: "translateX(0px) scaleX(1)", opacity: 1 }],
    { duration: fast ? 1300 : 2000 });
  a.onfinish = a.oncancel = () => { g._spinning = false; };
}
// Every so often a few ornaments turn by themselves, like baubles caught by a draught.
setInterval(() => {
  if (document.hidden || calm() || !gRows.length) return;
  const vis = gRows.slice(0, state.day).flatMap(gr => [...gr.querySelectorAll(".spin")]);
  for (let k = 0; k < 3; k++) { const g = vis[Math.floor(rand() * vis.length)]; if (g) spinIt(g, false); }
}, 700);

/* ---------- draw ---------- */
const svg = $("tree");
let gRows = [], gLabs = [];
function draw() {
  L = layout();
  seed = 1225;
  window.SPARKLE && SPARKLE.setLayout(L);
  svg.setAttribute("viewBox", `0 0 ${L.W} ${L.H}`);
  svg.innerHTML = "";
  const uMaxD = Math.max(...G.map(g => g.each));
  // 3D glass baubles: a lit-from-top-left sphere gradient per gift, a shading layer laid over
  // the picture so it looks printed on the curve, a specular highlight, a silver cap and a soft shadow.
  const defs = el("defs", {}, svg);
  defs.innerHTML = G.map((g, i) => {
    const t = Math.sqrt(g.each / uMaxD), Lb = shadeL(t);
    return `<radialGradient id="bg${i}" cx="36%" cy="30%" r="75%"><stop offset="0" stop-color="${giftLite(i)}"/><stop offset=".5" stop-color="${giftFill(i)}"/><stop offset="1" stop-color="${giftDeep(i)}"/></radialGradient>`;
  }).join("") + `
    <radialGradient id="shadeOv" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
    <radialGradient id="hiG" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".4" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="rimG" cx="50%" cy="50%" r="50%"><stop offset=".82" stop-color="#fff" stop-opacity="0"/><stop offset=".97" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="capG" x1="0" x2="1"><stop offset="0" stop-color="#8d939c"/><stop offset=".35" stop-color="#f2f4f7"/><stop offset=".6" stop-color="#b9bec6"/><stop offset="1" stop-color="#6b717a"/></linearGradient>
    <filter id="dropF" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="1.5" dy="3" stdDeviation="2.2" flood-color="#000" flood-opacity=".45"/></filter>`;
  const back = el("g", {}, svg);
  // Trunk, then tiers from the bottom up so each upper tier laps over the one below.
  el("rect", { x: L.cx - 22, y: L.base - 8, width: 44, height: 40, rx: 4, fill: "var(--trunk)" }, back);
  for (let i = 11; i >= 0; i--) {
    const row = L.rows[i];
    const yTop = i === 0 ? L.top - 26 : L.rows[i - 1].y - 2;
    const hwTop = i === 0 ? 4 : L.rows[i - 1].hw * .5;
    const yBot = row.y + row.r + 12, hw = row.hw + 8;
    const d = `M${L.cx - hwTop},${yTop} L${L.cx + hwTop},${yTop} L${L.cx + hw},${yBot} Q${L.cx},${yBot + 16} ${L.cx - hw},${yBot} Z`;
    el("path", { d, fill: `var(--tree${(i % 3) + 1})` }, back);
  }
  // Star above the partridge.
  const sp = d3range(10).map(k => { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 8 : 19; return `${L.cx + rr * Math.cos(a)},${L.top - 40 + rr * Math.sin(a)}`; }).join(" ");
  el("polygon", { points: sp, fill: "var(--accent)", class: "star" }, svg);

  const uMax = Math.max(...G.map(g => g.each));
  gRows = []; gLabs = [];
  G.forEach((g, i) => {
    const row = L.rows[i], t = Math.sqrt(g.each / uMax);
    const fill = giftFill(i), ink = giftInk(i);
    const gr = el("g", { class: "row", "data-i": i }, svg);
    row.xs.forEach((x, k) => {
      const o = el("g", { class: "orn", transform: `translate(${x.toFixed(1)},${row.y.toFixed(1)})`, tabindex: k === 0 ? 0 : -1, role: "button", "aria-label": `${g.gift}: ${cents(g.each)} each` }, gr);
      // sway: swings gently from the top of the thread; spin: the bauble turns on its thread.
      const sw = el("g", { class: "sway", style: `transform-origin:0px ${(-row.r - 9).toFixed(1)}px;animation-delay:${(-rand() * 6).toFixed(2)}s;animation-duration:${(4.5 + rand() * 3).toFixed(2)}s` }, o);
      el("line", { x1: 0, x2: 0, y1: -row.r - 9, y2: -row.r, stroke: "var(--faint)", "stroke-width": 1 }, sw);
      const b = el("g", { class: "ball" }, sw);
      // silver cap with a wire loop
      el("ellipse", { cx: 0, cy: -row.r - 5.2, rx: 2.2, ry: 2.2, fill: "none", stroke: "url(#capG)", "stroke-width": 1.1 }, b);
      el("rect", { x: -Math.max(2.6, row.r * .24), y: -row.r - 3.8, width: Math.max(5.2, row.r * .48), height: 5, rx: 1.2, fill: "url(#capG)" }, b);
      el("circle", { r: row.r, fill: `url(#bg${i})`, filter: "url(#dropF)" }, b);
      // the picture, printed on the sphere; .spin carries the turn so the scale attribute below is kept
      const clip = `cl${i}_${k}`;
      el("clipPath", { id: clip }, b).appendChild(el("circle", { r: row.r - .4 }));
      const holder = el("g", { "clip-path": `url(#${clip})` }, b);
      const spin = el("g", { class: "spin" }, holder);
      spin._r = row.r;
      const ic = el("g", { transform: `scale(${(row.r * .78 / 12).toFixed(3)})`, fill: ink, style: `color:${ink}` }, spin);
      ic.innerHTML = GIFT_ICONS[i].replace(/class="cut"/g, `fill="${fill}"`);
      el("circle", { r: row.r, fill: "url(#shadeOv)", "pointer-events": "none" }, b);
      el("circle", { r: row.r, fill: "url(#rimG)", "pointer-events": "none" }, b);
      el("ellipse", { cx: -row.r * .36, cy: -row.r * .42, rx: row.r * .32, ry: row.r * .2, fill: "url(#hiG)", transform: `rotate(-35 ${-row.r * .36} ${-row.r * .42})`, "pointer-events": "none" }, b);
      el("circle", { cx: row.r * .42, cy: row.r * .5, r: Math.max(.8, row.r * .07), fill: "#fff", opacity: .5, "pointer-events": "none" }, b);
      o.addEventListener("pointerenter", e => { hover(i, e); spinIt(spin, true); });
      o.addEventListener("pointermove", e => placeCard(e));
      o.addEventListener("pointerleave", () => hover(0));
      o.addEventListener("click", e => { e.stopPropagation(); pin(state.gift === i + 1 ? 0 : i + 1, e); });
      o.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pin(i + 1); } });
    });
    gRows.push(gr);
    // Labels: count and name on the left, price on the right.
    const lab = el("g", { class: "rowlab", "data-i": i }, svg);
    const lt = el("text", { x: 34, y: row.y + 7 }, lab);
    lt.innerHTML = `<tspan class="cnt">${g.count}</tspan><tspan class="nm" dx="8">${esc(g.short)}</tspan><tspan class="rep" dx="6"></tspan>`;
    // Price tag: a paper swing tag on a short thread, with a punched hole.
    const x0 = 806, x1 = x0 + 120, y = row.y;
    el("path", { class: "string", d: `M${x0 - 24},${y - 9} Q${x0 - 10},${y + 7} ${x0 + 8},${y}` }, lab);
    const tag = el("g", { class: "tag", style: `animation-delay:${(-i * 0.73).toFixed(2)}s` }, lab);
    el("path", { class: "tagBody", d: `M${x0},${y - 5} L${x0 + 9},${y - 14} H${x1 - 4} Q${x1},${y - 14} ${x1},${y - 10} V${y + 10} Q${x1},${y + 14} ${x1 - 4},${y + 14} H${x0 + 9} L${x0},${y + 5} Z` }, tag);
    el("line", { class: "tagRule", x1: x0 + 19, y1: y + 2.5, x2: x1 - 7, y2: y + 2.5 }, tag);
    el("circle", { class: "tagHole", cx: x0 + 8, cy: y, r: 2.6 }, tag);
    el("text", { x: x0 + 19, y: y - 3, class: "each" }, tag).textContent = `${cents(g.each)} each`;
    el("text", { x: x0 + 19, y: y + 11, class: "sum" }, tag);
    gLabs.push(lab);
  });
  // Colour key, bottom left of the stage
  const key = el("g", { class: "key", transform: `translate(34,${(L.base + 22).toFixed(0)})` }, svg);
  if (XMAS) ["people", "animals", "rings"].forEach((k, j) => {
    const x = [0, 82, 236][j];
    el("circle", { cx: x + 7, cy: -4, r: 7, fill: hcl(XC[k].h, XC[k].c, XC[k].L) }, key);
    el("text", { x: x + 19, y: 1 }, key).textContent = XC[k].n;
  });
  updateLabels();
  updateRows(false);
}

function updateLabels() {
  if (gLabs.length !== G.length) return;
  G.forEach((g, i) => {
    const lab = gLabs[i];
    lab.querySelector(".sum").textContent = state.mode === "song"
      ? `sung ${g.repeats}× · ${money(g.value * g.repeats)}`
      : `${money(g.value)} for ${g.count === 1 ? "the gift" : "all " + g.count}`;
    lab.querySelector(".rep").textContent = state.mode === "song" ? `×${g.repeats}` : "";
  });
}

function focusSet() {
  if (state.hover) return new Set([state.hover - 1]);
  if (state.hl) return new Set(state.hl.map(d => d - 1));
  if (state.gift) return new Set([state.gift - 1]);
  const sc = state.scene && SCENES[state.scene - 1];
  return sc && sc.rows ? new Set(sc.rows.map(d => d - 1)) : null;
}
function updateRows(animateNew, fromDay) {
  const f = focusSet();
  gRows.forEach((gr, i) => {
    const shown = i < state.day;
    gr.style.display = shown ? "" : "none";
    gLabs[i].style.display = shown ? "" : "none";
    gr.classList.toggle("dim", !!f && !f.has(i));
    gLabs[i].classList.toggle("dim", !!f && !f.has(i));
    gr.classList.toggle("hot", !!f && f.has(i) && f.size === 1);
    if (animateNew && shown && i >= fromDay && !calm()) {
      [...gr.querySelectorAll(".ball")].forEach((b, k) => b.animate(
        [{ transform: "translateY(-46px) scale(.4)", opacity: 0 }, { transform: "translateY(4px) scale(1.05)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }],
        { duration: 520, delay: k * 45, easing: "ease-out", fill: "backwards" }));
    }
  });
  dayDock();
  kpis();
  bars();
}

/* ---------- KPIs ---------- */
function kpis() {
  requestAnimationFrame(() => typeof fit === "function" && fit());
  const vis = G.slice(0, state.day), song = state.mode === "song";
  const sum = vis.reduce((a, g) => a + (song ? g.value * g.repeats : g.value), 0);
  const gifts = vis.reduce((a, g) => a + (song ? g.count * g.repeats : g.count), 0);
  const upto = state.day === 12 ? "all twelve days" : `days 1–${state.day}`;
  const cells = song
    ? [[money(sum), `every verse, ${upto}`], [gifts.toLocaleString("en-US"), "gifts, repeats included"], [money(TOTAL), "each gift once"]]
    : [[money(sum), `each gift once, ${upto}`], [gifts, "gifts on the tree"], [money(SONG), "if gifts repeat each verse"]];
  $("kpis").innerHTML = cells.map(([b, s]) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join("");
  // Plain-English meaning of the two counts, next to the toggle.
  const p = G[0], d2 = G[1], last = G[11];
  $("explain").innerHTML = song
    ? `<b>Every verse:</b> the song repeats earlier gifts each day. Day 2 brings ${d2.count} turtle doves <i>and</i> another partridge, day 3 adds hens, doves and a partridge again, so by day 12 your true love has sent ${SONG_GIFTS} gifts costing ${money(SONG)}.`
    : `<b>One set of each gift</b> means buying everything in the song once: ${p.count} partridge, ${d2.count} turtle doves, ${G[2].count} hens … ${last.count} drummers, 78 gifts in all, for ${money(TOTAL)}. That is PNC's Christmas Price Index. Hover an ornament for its price.`;
}

/* ---------- card ---------- */
const card = $("card");
function cardHTML(i) {
  const g = G[i], uMax = Math.max(...G.map(x => x.each)), t = Math.sqrt(g.each / uMax);
  const share = g.value / TOTAL, songCost = g.value * g.repeats;
  return `<button class="close" type="button" aria-label="Close">×</button>
  <div class="top">${iconSVG(i, giftFill(i), giftInk(i), 52)}<div><h5>${esc(g.gift)}</h5><div class="d">The ${ORD[i]} day of Christmas · ${g.count} ${g.count === 1 ? "gift" : "gifts"}</div></div></div>
  <dl><dt>One gift</dt><dd>${cents(g.each)}</dd>
  <dt>The day's set</dt><dd>${cents(g.value)}</dd>
  <dt>Share of one set</dt><dd>${(share * 100).toFixed(1)}%</dd>
  <dt>Sung in the song</dt><dd>${g.repeats} ${g.repeats === 1 ? "time" : "times"}</dd>
  <dt>Every verse</dt><dd>${g.count * g.repeats} gifts · ${money(songCost)}</dd></dl>
  <div class="share" title="Share of one set of every gift"><i style="width:${(share * 100).toFixed(1)}%"></i></div>`;
}
let lastPt = null;
function placeCard(e) {
  if (state.gift && !state.hover) return;
  const box = $("hero").getBoundingClientRect();
  if (e && e.clientX != null) lastPt = { x: e.clientX - box.left, y: e.clientY - box.top };
  if (!lastPt) return;
  const w = card.offsetWidth, h = card.offsetHeight;
  let x = lastPt.x + 18, y = lastPt.y + 14;
  if (x + w > box.width - 8) x = lastPt.x - w - 18;
  if (y + h > box.height - 8) y = box.height - h - 8;
  card.style.left = Math.max(8, x) + "px"; card.style.top = Math.max(8, y) + "px";
}
function showCard(i, pinned) {
  card.innerHTML = cardHTML(i);
  card.hidden = false;
  card.classList.toggle("pinned", !!pinned);
  card.querySelector(".close").onclick = e => { e.stopPropagation(); pin(0); };
}
function hover(i, e) {
  state.hover = i ? i + 1 : 0;
  if (state.hover) { showCard(i, false); placeCard(e); }
  else if (state.gift) { showCard(state.gift - 1, true); }
  else card.hidden = true;
  updateRows(false);
}
function pin(n, e) {
  state.gift = n;
  if (n) {
    if (n > state.day) state.day = 12;
    showCard(n - 1, true);
    if (e && e.clientX != null) placeCard(e);
    else if (!lastPt) placeAtRow(n - 1);
  } else card.hidden = true;
  state.hover = 0;
  updateRows(false); sync();
}
function placeAtRow(i) {
  const box = svg.getBoundingClientRect(), hb = $("hero").getBoundingClientRect();
  const sc = Math.min(box.width / L.W, box.height / L.H), ox = (box.width - L.W * sc) / 2, oy = (box.height - L.H * sc) / 2;
  const row = L.rows[i];
  lastPt = { x: box.left - hb.left + ox + (L.cx + row.hw) * sc, y: box.top - hb.top + oy + row.y * sc - 30 };
  card.classList.remove("pinned"); const g = state.gift; state.gift = 0; placeCard(); state.gift = g; card.classList.add("pinned");
}
svg.addEventListener("click", () => { if (state.gift) pin(0); if (state.hlPinned) { state.hl = null; state.hlPinned = null; findings(); updateRows(false); } });

/* ---------- findings: the analysis in four cards ---------- */
let FIND = [];
function buildFindings() {
  const g = k => G[k - 1], sum = ks => ks.reduce((a, k) => a + g(k).value, 0), pct = v => Math.round(v / TOTAL * 100) + "%";
  const people = [8, 9, 10, 11, 12], animals = [1, 2, 3, 4, 6, 7], rings = [5];
  const song = k => g(k).value * g(k).repeats;
  const byEach = [...G].sort((a, b) => b.each - a.each), hi = byEach[0], lo = byEach[11];
  const songRest = SONG - song(7) - song(10);
  FIND = [
    { rows: people, big: pct(sum(people)), title: "People cost the most",
      text: `The five days of hired people (milkmaids, ladies, lords, pipers and drummers) come to ${money(sum(people))} of the ${money(TOTAL)}. The birds and animals are ${pct(sum(animals))}, the golden rings ${pct(sum(rings))}.`,
      split: [[sum(people), 0, "People", "people"], [sum(animals), 2, "Birds and animals", "animals"], [sum(rings), 4, "Rings", "rings"]], of: TOTAL },
    { rows: [7, 10], big: pct(g(10).value + g(7).value), title: "Two days are more than half the bill",
      text: `Ten lords a-leaping (${money(g(10).value)}, ${pct(g(10).value)}) and seven swans a-swimming (${money(g(7).value)}, ${pct(g(7).value)}). The other ten days share the rest.`,
      split: [[g(10).value, 0, "Lords"], [g(7).value, 2, "Swans"], [TOTAL - g(10).value - g(7).value, 5, "Other ten days"]], of: TOTAL },
    { rows: [hi.day, lo.day], big: Math.round(hi.each / lo.each) + "×", title: `One ${hi.short.toLowerCase().replace(/s$/, "")} costs as much as ${Math.round(hi.each / lo.each)} milkmaids`,
      text: `The dearest single gift is a swan at ${money(hi.each)}; the kindest is a maid a-milking at ${cents(lo.each)}. That is why the maids' ornaments are drawn at the smallest size.`,
      split: [[hi.each, 0, `Swan ${money(hi.each)}`], [lo.each, 4, `Milkmaid ${cents(lo.each)}`]], of: hi.each + lo.each },
    { rows: [7, 10, 1], big: money(song(7)), title: "Sing every verse and the swans win",
      text: `The swans arrive ${g(7).repeats} times, so they become ${Math.round(song(7) / SONG * 100)}% of the ${money(SONG)} song. The lords come only ${g(10).repeats} times (${money(song(10))}); the lone partridge, sung ${g(1).repeats} times, adds up to ${money(song(1))}.`,
      split: [[song(7), 0, "Swans"], [song(10), 2, "Lords"], [songRest, 5, "Everything else"]], of: SONG, mode: "song" }
  ];
}
function findings() {
  const box = $("findings");
  if (!box) return;
  const stepT = [1, .8, .6, .45, .3, .12];
  box.innerHTML = FIND.map((f, k) => `<button type="button" class="find ${state.hlPinned === k + 1 ? "on" : ""}" data-k="${k}" title="${esc(f.text)}">
    <span class="big">${esc(f.big)}</span><h4>${esc(f.title)}</h4><p>${esc(f.text)}</p>
    <span class="split">${f.split.map(([v, s, n, x]) => `<i style="width:${(v / f.of * 100).toFixed(1)}%;background:${x && XMAS ? hcl(XC[x].h, XC[x].c, XC[x].L) : shade(stepT[s])}"></i>`).join("")}</span>
    <span class="keys">${f.split.map(([v, s, n, x]) => `<span><b style="background:${x && XMAS ? hcl(XC[x].h, XC[x].c, XC[x].L) : shade(stepT[s])}"></b>${esc(n)}</span>`).join("")}</span></button>`).join("");
  box.querySelectorAll(".find").forEach(b => {
    const f = FIND[+b.dataset.k];
    b.onpointerenter = () => { if (!state.hlPinned) { state.hl = f.rows; updateRows(false); } };
    b.onpointerleave = () => { if (!state.hlPinned) { state.hl = null; updateRows(false); } };
    b.onclick = () => {
      stop(); if (state.scene) { state.scene = 0; renderStory(); }
      state.hl = f.rows; state.hlPinned = +b.dataset.k + 1; state.gift = 0; card.hidden = true;
      if (f.mode && f.mode !== state.mode) setMode(f.mode, true);
      state.day = 12; updateRows(false); findings(); sync();
      if (innerWidth <= 900) $("stage").scrollIntoView({ behavior: "smooth", block: "start" });
    };
  });
}

/* ---------- dock: story, play, days ---------- */
function dayDock() {
  $("days").innerHTML = d3range(12).map(k => `<button type="button" data-d="${k + 1}" class="${k + 1 < state.day ? "on" : k + 1 === state.day ? "cur" : ""}" aria-label="Show days 1 to ${k + 1}">${k + 1}</button>`).join("");
  $("days").querySelectorAll("button").forEach(b => b.onclick = () => { stop(); setDay(+b.dataset.d); });
  $("dayText").textContent = state.day === 12 ? "All twelve days" : `On the ${ORD[state.day - 1]} day`;
  $("dayNote").textContent = state.day === 12 ? "click a day to rewind" : `${G[state.day - 1].gift.toLowerCase()}`;
}
function setDay(d, animate) {
  const from = state.day;
  state.day = d;
  if (state.gift > d) { state.gift = 0; card.hidden = true; }
  updateRows(animate !== false && d > from, from);
  sync();
}
function stop() { if (state.playing) { clearInterval(state.playing); state.playing = null; $("play").textContent = "▶"; $("play").setAttribute("aria-label", "Play the twelve days"); } }
$("play").onclick = () => {
  if (state.playing) return stop();
  closeStory();
  setDay(1);
  $("play").textContent = "❚❚"; $("play").setAttribute("aria-label", "Pause");
  state.playing = setInterval(() => { if (state.day >= 12) return stop(); setDay(state.day + 1); }, 1100);
};

/* ---------- story ---------- */
let SCENES = [];
function buildScenes() {
  const g = k => G[k - 1];
  const birds = [2, 3, 4, 5, 6].reduce((a, k) => a + g(k).value, 0);
  const swanSong = g(7).value * g(7).repeats, lordSong = g(10).value * g(10).repeats;
  SCENES = [
    { title: "One gift to begin", fig: cents(g(1).value), rows: [1], day: 1, mode: "once",
      text: `On the first day of Christmas, a partridge in a pear tree. Every row below holds as many gifts as its verse sings, so the tree grows wider as the song goes on.` },
    { title: "Birds and rings", fig: money(birds), rows: [2, 3, 4, 5, 6], day: 6, mode: "once",
      text: `Days two to six bring twenty birds and rings for ${money(birds)} together. The ${g(5).count} golden rings are the dearest of them, ${cents(g(5).each)} each.` },
    { title: "Then come the swans", fig: `${money(g(7).each)} each`, rows: [7], day: 7, mode: "once",
      text: `Seven swans a-swimming are the most expensive single gift of all: ${money(g(7).value)} for the seven, more than the first six days put together.` },
    { title: "The kindest price", fig: `${cents(g(8).each)} each`, rows: [8], day: 8, mode: "once",
      text: `Eight maids a-milking cost ${cents(g(8).value)} for all eight, the smallest bill of the twelve days. Their ornaments are drawn a little larger than their price so you can still see them.` },
    { title: "The dearest day", fig: money(g(10).value), rows: [9, 10], day: 10, mode: "once",
      text: `Ten lords a-leaping cost ${money(g(10).value)}, ${Math.round(g(10).value / TOTAL * 100)}% of one set of every gift. With nine ladies dancing (${money(g(9).value)}) the performers on days nine and ten are almost half the bill.` },
    { title: "Sing every verse", fig: money(SONG), rows: [7, 10], day: 12, mode: "song",
      text: `The song repeats every earlier gift, so a true love who sends it all gives ${SONG_GIFTS} gifts. The swans arrive ${g(7).repeats} times (${money(swanSong)}), so they cost more than the lords (${money(lordSong)}), who come only ${g(10).repeats} times.` },
    { title: "Your turn", fig: `${SONG_GIFTS} gifts`, rows: null, day: 12, mode: "once",
      text: `Hover any ornament for its price, switch between one set and every verse, or rewind the days in the dock below.` }
  ];
}
function renderStory() {
  const box = $("story");
  if (!state.scene) { box.hidden = true; $("storyBtn").setAttribute("aria-pressed", "false"); $("storyBtn").textContent = "Tell me the story"; return; }
  const s = SCENES[state.scene - 1], n = SCENES.length;
  box.hidden = false;
  box.classList.toggle("low", s.day <= 7);   // early scenes: the lower tree is empty, so the card sits there
  $("storyBtn").setAttribute("aria-pressed", "true"); $("storyBtn").textContent = "Close the story";
  box.innerHTML = `<div class="fig">${esc(s.fig)}</div><h4>${esc(s.title)}</h4><p>${esc(s.text)}</p>
   <div class="nav"><button type="button" id="sBack" ${state.scene === 1 ? "disabled" : ""}>Back</button><span>${state.scene} of ${n}</span>
   <button type="button" class="go" id="sNext">${state.scene === n ? "Done" : "Next"}</button></div>`;
  $("sBack").onclick = () => goScene(state.scene - 1);
  $("sNext").onclick = () => state.scene === n ? closeStory() : goScene(state.scene + 1);
}
function goScene(k) {
  stop();
  state.scene = k; state.gift = 0; state.hover = 0; state.hl = null; state.hlPinned = null; card.hidden = true; findings();
  const s = SCENES[k - 1];
  setMode(s.mode, true);
  const from = state.day; state.day = s.day;
  renderStory();
  updateRows(s.day > from, from);
  sync();
}
function closeStory() { state.scene = 0; renderStory(); updateRows(false); sync(); }
$("storyBtn").onclick = () => state.scene ? closeStory() : goScene(1);

/* ---------- mode and theme ---------- */
function setMode(m, quiet) {
  state.mode = m;
  $("modeOnce").setAttribute("aria-pressed", m === "once");
  $("modeSong").setAttribute("aria-pressed", m === "song");
  updateLabels();
  if (!quiet) { updateRows(false); sync(); }
}
function motionLabel() { const on = !calm(); $("motionBtn").textContent = on ? "Pause snow" : "Let it snow"; $("motionBtn").setAttribute("aria-pressed", on); }
$("motionBtn").onclick = () => {
  root.classList.toggle("still");
  motionLabel();
  if (!calm() && window.SPARKLE) SPARKLE.start();
  const p = new URLSearchParams(location.search); calm() ? p.set("motion", "0") : p.delete("motion");
  history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : "") + location.hash);
};
motionLabel();
$("modeOnce").onclick = () => setMode("once");
$("modeSong").onclick = () => setMode("song");
$("themeBtn").onclick = () => { state.theme = dark() ? "light" : "dark"; applyTheme(); draw(); findings(); if (state.gift) showCard(state.gift - 1, true); sync(); };

/* ---------- charts below ---------- */
function bars() {
  const song = state.mode === "song", uMax = Math.max(...G.map(g => g.each));
  const f = focusSet();
  // One gift's price is for a single gift, so that chart names one of it ("Swan", not "7 Swans").
  const ONE = ["Partridge", "Turtle dove", "French hen", "Calling bird", "Golden ring", "Goose", "Swan", "Maid milking", "Lady dancing", "Lord leaping", "Piper", "Drummer"];
  const row = (g, val, max, fmt, single) => {
    const t = Math.sqrt(g.each / uMax);
    return `<div class="r ${f && !f.has(g.day - 1) ? "dim" : ""}" data-i="${g.day - 1}">${iconSVG(g.day - 1, giftFill(g.day - 1), giftInk(g.day - 1), 22)}<span>${single ? esc(ONE[g.day - 1]) : g.count + " " + esc(g.short)}</span><span class="t"><i style="width:${(val / max * 100).toFixed(1)}%;background:${giftFill(g.day - 1)}"></i></span><span class="v">${fmt(val)}</span></div>`;
  };
  const dv = g => song ? g.value * g.repeats : g.value, dMax = Math.max(...G.map(dv));
  $("byDayTitle").textContent = song ? "Which days cost the most, singing every verse?" : "Which days cost the most?";
  $("byDay").innerHTML = G.map(g => row(g, dv(g), dMax, v => money(v))).join("");
  $("byUnit").innerHTML = [...G].sort((a, b) => b.each - a.each).map(g => row(g, g.each, uMax, cents, true)).join("");
  document.querySelectorAll(".bars .r").forEach(r => {
    r.onpointerenter = () => { state.hover = +r.dataset.i + 1; updateRows(false); };
    r.onpointerleave = () => { state.hover = 0; updateRows(false); };
    r.onclick = () => { pin(+r.dataset.i + 1); $("hero").scrollIntoView({ behavior: "smooth", block: "center" }); };
  });
}
function table() {
  const head = ["Day", "Gift", "Gifts", "One gift", "The day's set", "Share of a set", "Times sung", "Every verse"];
  const rows = G.map(g => [g.day, g.gift, g.count, cents(g.each), cents(g.value), (g.value / TOTAL * 100).toFixed(1) + "%", g.repeats, money(g.value * g.repeats)]);
  $("table").innerHTML = `<thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
  <tfoot><tr><td></td><td><b>All twelve days</b></td><td>78</td><td></td><td><b>${money(TOTAL, 2)}</b></td><td>100%</td><td></td><td><b>${money(SONG)}</b></td></tr></tfoot>`;
  const csv = [["day", "gift", "gifts", "cost_per_gift_usd", "day_set_usd", "times_sung", "every_verse_usd"].join(",")]
    .concat(G.map(g => [g.day, `"${g.gift}"`, g.count, g.each.toFixed(2), g.value.toFixed(2), g.repeats, (g.value * g.repeats).toFixed(2)].join(","))).join("\n");
  $("csv").href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
}

/* ---------- URL state ---------- */
function sync() {
  const p = new URLSearchParams(location.search);
  const set = (k, v, def) => v === def || v == null ? p.delete(k) : p.set(k, v);
  set("mode", state.mode, "once"); set("day", state.day, 12); set("gift", state.gift, 0); set("scene", state.scene, 0);
  set("theme", state.theme, "dark");
  const qs = p.toString();
  history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
}

/* ---------- fit the hero and dock to the window (Tableau object is 1000 x 800) ---------- */
function fit() {
  const hero = $("hero"), top = hero.getBoundingClientRect().top + scrollY;
  const h = innerHeight - top - $("dock").offsetHeight - 6;
  hero.style.height = Math.max(innerWidth < 700 ? 360 : 420, h) + "px";
  $("side").style.height = innerWidth > 900 ? hero.offsetHeight + "px" : "";
}
addEventListener("resize", fit);
fit();

/* ---------- boot ---------- */
fetch("data/gifts.json?v=1").then(r => r.json()).then(D => {
  G = D.day.map((d, i) => ({ day: d, count: D.count[i], gift: D.gift[i], short: D.short[i], one: D.one[i], value: D.value[i], repeats: D.repeats[i], each: D.value[i] / D.count[i] }));
  TOTAL = G.reduce((a, g) => a + g.value, 0);
  SONG = G.reduce((a, g) => a + g.value * g.repeats, 0);
  SONG_GIFTS = G.reduce((a, g) => a + g.count * g.repeats, 0);
  buildScenes();
  applyTheme();
  window.SPARKLE && SPARKLE.init($("hero"));
  setMode(state.mode, true);
  draw();
  table();
  buildFindings();
  findings();
  if (state.scene) goScene(Math.min(state.scene, SCENES.length));
  if (state.gift) { const n = state.gift; requestAnimationFrame(() => pin(n)); }
}).catch(err => {
  $("hero").innerHTML = `<p class="note" style="padding:24px">The gift list could not be loaded (${esc(err.message)}). Please refresh the page.</p>`;
});
}
