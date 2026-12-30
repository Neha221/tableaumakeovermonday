/* The Flames That Went Still: measles in the US as a TV report. Plain JS, no libraries.
   One state object S; the report (SCENES) drives the same three pictures the viewer can explore: flames, map, line. */
'use strict';
const Q = new URLSearchParams(location.search);
new URLSearchParams(location.hash.slice(1)).forEach((v, k) => Q.set(k, v));
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const fmt = n => Math.round(n).toLocaleString('en-US'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const MOTION = Q.get('motion') !== '0', VAX = 1963;
// Figures that are not in the file, all from CDC pages linked in the footer
const CDC = { 2024: 285, 2025: 2289, 2026: 9934 };
let D, GEO, Y0, Y1, NY, ST, NAT, PRE, ORDER, COOL;
const S = { view: Q.get('layout') || 'flames', year: +Q.get('year') || 2022, region: Q.get('region') || '', state: Q.get('state') || '', report: false, paused: false, scene: 0, years: false, voice: false };
const root = document.documentElement;
if (Q.get('theme')) root.dataset.theme = Q.get('theme');
if (Q.get('palette')) root.dataset.palette = Q.get('palette');
if (Q.get('bg') === 'transparent') root.classList.add('clear');
if (Q.get('view') === 'hero') document.body.classList.add('hero');
const css = v => getComputedStyle(root).getPropertyValue(v).trim();

Promise.all(['data/measles.json', 'data/map.json'].map(u => fetch(u).then(r => r.json()))).then(([d, g]) => { D = d; GEO = g; init(); })
  .catch(e => { console.error(e); $('#slug').textContent = 'The data did not load. Please refresh the page.'; });

const at = (i, y) => D.rate[i][y - Y0], ca = (i, y) => D.cases[i][y - Y0];
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const sumYears = (a, f, t) => range(f, t).reduce((s, y) => s + a[y - Y0], 0);
const sel = () => ST.filter(i => (!S.region || D.region[i] === S.region) && (!S.state || D.places[i] === S.state));
const filtered = () => !!(S.region || S.state);
const series = ids => range(Y0, Y1).map(y => ids.reduce((s, i) => s + (ca(i, y) || 0), 0));
const current = () => !S.report && filtered() ? series(sel()) : NAT;
const where = () => S.state || (S.region ? 'the ' + S.region : 'the United States');

/* ---------- report script: numbers are computed from the data; figures marked CDC come from the CDC ---------- */
let SCENES = [];
function script() {
  const n = y => NAT[y - Y0], a = mean(NAT.slice(0, 35)), id = s => D.places.indexOf(s);
  const oneIn = (s, y) => Math.round(1e5 / at(id(s), y));
  const g = GAPS(ST), twoThree = Math.round(100 * (g[2] + g[3]) / Object.values(g).reduce((x, y) => x + y));
  const top = y => { const m = Math.max(...ST.map(i => ca(i, y) || 0)); return [m, D.places[ST.find(i => ca(i, y) === m)]]; };
  const share = (f, t) => Math.round(100 * mean(range(f, t).map(y => top(y)[0] / n(y))));
  const cooled = ST.filter(i => range(VAX, 1968).some(y => at(i, y) != null && at(i, y) <= PRE[i] * .1)).length;
  const secs = Math.round(365.25 * 86400 / a);
  SCENES = [
    { slug: 'Tonight', h: 'The flames that went still', who: 'anchor', view: 'flames', from: 1928, to: 2022, ms: 11000,
      say: `Good evening. For decades, measles burned through every state in the country. Then, within a few years, the flames went still. Tonight: how that happened, and why the embers still matter.` },
    { slug: 'The big picture', h: 'More than half a million people, every year', who: 'desk', view: 'line', x: [1928, 1963], from: 1928, to: 1962, ms: 6000, mark: [1938],
      say: `From 1928 to 1962, about ${fmt(Math.round(a / 1000) * 1000)} people a year were reported with measles. That is one person every ${secs} seconds. In 1938 it was ${fmt(n(1938))}. And most were never counted: the CDC puts the real number at 3 to 4 million a year.` },
    { slug: 'The pattern', h: 'It always came back', who: 'desk', view: 'flames', states: ['Colorado', 'Vermont', 'Utah', 'Wisconsin'], x: [1928, 1963], from: 1928, to: 1962, ms: 9000,
      say: `Look closely and the fire has a rhythm. It flares, fades, and flares again. In a typical state the next peak came two or three years later, ${twoThree} times out of 100. A quiet year was never the end. It was a pause.` },
    { slug: 'Field report: Wisconsin', h: `1938: one in every ${oneIn('Wisconsin', 1938)} people`, who: 'field', view: 'map', hot: 'Wisconsin', from: 1934, to: 1938, ms: 3500,
      say: `I'm in Wisconsin, where ${fmt(ca(id('Wisconsin'), 1938))} people were reported ill in 1938. That is one in every ${oneIn('Wisconsin', 1938)}, so picture one child in every classroom. Utah and Vermont had years just as hard. On this map, more flames mean more people ill.` },
    { slug: 'Breaking news, 1963', h: 'A vaccine arrives', who: 'anchor', view: 'flames', from: 1955, to: 1975, ms: 11000, breaking: 1,
      say: `We interrupt this report. In 1963 the first measles vaccine is licensed. Watch the line. Within five years, reported cases fall ${Math.round(100 * (1 - n(1968) / n(1962)))} percent, from ${fmt(n(1962))} to ${fmt(n(1968))}. By 1968, ${cooled} of 50 states had seen a year at less than a tenth of their old average.` },
    { slug: 'The flare-up, 1989 to 1991', h: 'The fire finds the gaps', who: 'desk', view: 'line', x: [1980, 2000], from: 1980, to: 2000, ms: 7000, mark: [1983, 1990],
      say: `Then, a warning. From just ${fmt(n(1983))} cases in 1983, measles climbs to ${fmt(n(1990))} in 1990. The CDC's main explanation: too few young children had been vaccinated. A second dose has been recommended since 1989, and the numbers fall again.` },
    { slug: 'The quiet years', h: '2000: declared eliminated', who: 'anchor', view: 'map', from: 1996, to: 2004, ms: 6000,
      say: `In 2000, measles is declared eliminated in the United States. That means it no longer spreads here all year round; travellers can still bring it in. In 2004 the whole country reports just ${fmt(n(2004))} cases. The map is almost entirely snow.` },
    { slug: 'Field report: New York', h: 'But embers travel', who: 'field', view: 'map', hot: 'New York', from: 2015, to: 2019, ms: 4000,
      say: `I'm in New York, which had ${fmt(ca(id('New York'), 2019))} of the country's ${fmt(n(2019))} cases in 2019. Measles used to be everywhere. Now it finds one place at a time: the hardest-hit state holds ${share(2000, 2022)} percent of cases in a typical year, up from ${share(1928, 1962)} percent before the vaccine.` },
    { slug: 'Late news, after this data ends', h: '2026: the fire is back', who: 'anchor', view: 'line', x: [2008, 2026], from: 2022, to: 2022, ms: 1, ext: 1, breaking: 1,
      say: `This just in. Our data stops in 2022, but the story does not. The CDC has confirmed ${fmt(CDC[2025])} cases in 2025 and ${fmt(CDC[2026])} so far in 2026, and says the country has lost its elimination status.` },
    { slug: 'Good night', h: 'Still, but not out', who: 'anchor', view: 'flames', from: 2022, to: 2022, ms: 1,
      say: `If the old average had simply continued, ${(a * 60 / 1e6).toFixed(1)} million people would have been reported ill since 1963. The records show ${(sumYears(NAT, VAX, Y1) / 1e6).toFixed(1)} million. That is what still flames look like. Now it is your turn: find your state.` }
  ];
}
// Gaps in years between one local peak and the next, before the vaccine, for states with (nearly) complete records
function GAPS(ids) {
  const o = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  ids.forEach(i => {
    const r = D.rate[i].slice(0, 35); if (r.filter(v => v != null).length < 33) return;
    let last = 0; for (let j = 1; j < 34; j++) if ((r[j] || 0) > (r[j - 1] || 0) && (r[j] || 0) > (r[j + 1] || 0)) { if (last && o[j - last] != null) o[j - last]++; last = j; }
  });
  return o;
}

/* ---------- stage: flames and line on one canvas, both with an eased camera ---------- */
const cv = $('#cv'), cx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, clock = 0, C = {}, cam = null;
function size() { W = $('#tv').clientWidth; H = $('#tv').clientHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; }
function colours() { for (const k of ['f1', 'f2', 'f3', 'i1', 'i2', 'i3', 'red']) C[k] = css('--' + k); }
const scene = () => S.report ? SCENES[S.scene] : null;
function target() {
  const sc = scene(), bottom = S.report ? H - $('#lower').offsetHeight - 30 : H - 26, top = 44;
  let ids = ST; if (sc && sc.states) ids = sc.states.map(s => D.places.indexOf(s)); else if (!sc && filtered()) ids = sel();
  const shown = ORDER.filter(i => ids.includes(i)), n = shown.length, zoom = n <= 16;
  const peak = Math.max(...shown.map(i => Math.max(...D.rate[i].map(v => v || 0))));
  const head = n === 1 ? (bottom - top) * .84 : zoom ? Math.min(150, (bottom - top) * .42) : Math.min(120, (bottom - top) * .27);
  const t = { x0: sc && sc.x ? sc.x[0] : 1928, x1: sc && sc.x ? sc.x[1] : 2022, left: zoom ? 116 : 88, zoom, rows: {}, bottom, top, head };
  const gap = (bottom - top - head) / Math.max(1, n - 1);
  ST.forEach(i => { const k = shown.indexOf(i); t.rows[i] = k < 0 ? { y: null, a: 0, al: 0 } : { y: n === 1 ? bottom : top + head + k * gap, a: head / peak * (zoom ? 1 : 1), al: 1 }; });
  const s = current(), hi = Math.max(...range(t.x0, Math.min(Y1, t.x1)).map(y => s[y - Y0]), sc && sc.ext ? CDC[2026] : 0);
  t.ymax = Math.max(5, hi) * 1.12; return t;
}
function ease(k) {
  const t = target();
  if (!cam) { cam = t; ST.forEach(i => { if (t.rows[i].y == null) t.rows[i].y = H / 2; }); return; }
  for (const p of ['x0', 'x1', 'left', 'ymax', 'bottom', 'top', 'head']) cam[p] = lerp(cam[p], t[p], k);
  cam.zoom = t.zoom;
  ST.forEach(i => { const c = cam.rows[i], q = t.rows[i]; if (q.y != null) c.y = lerp(c.y, q.y, k); c.a = lerp(c.a, q.a, k); c.al = lerp(c.al, q.al, k); });
}
const X = y => cam.left + (y - cam.x0 + .5) * (W - cam.left - 18) / (cam.x1 - cam.x0 + 1);
function text(s, x, y, o = {}) { cx.font = `${o.w || 600} ${o.s || 13}px "Public Sans",system-ui,sans-serif`; cx.textAlign = o.a || 'left'; cx.fillStyle = o.c || '#c6d2e6'; if (o.halo) { cx.lineWidth = 4; cx.strokeStyle = '#0b1220'; cx.lineJoin = 'round'; cx.strokeText(s, x, y); } cx.fillText(s, x, y); }
function axis() {
  const step = (cam.x1 - cam.x0 > 40 ? 10 : 5) * (W < 560 ? 2 : 1);
  for (let y = Math.ceil(cam.x0 / step) * step; y <= cam.x1 + .4; y += step) if (X(y) < W - 14) text(y, X(y), cam.bottom + 17, { a: 'center' });
  if (cam.x0 < VAX - 1 && cam.x1 > VAX) {
    const x = X(VAX - .5); cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x, 40); cx.lineTo(x, cam.bottom); cx.stroke();
    const right = W - x > 190; text('1963: first vaccine', x + (right ? 8 : -8), 54, { c: '#fff', w: 700, s: 14, a: right ? 'left' : 'right', halo: 1 });
  }
}
function drawFlames() {
  const upto = S.yearF, dx = (W - cam.left - 18) / (cam.x1 - cam.x0 + 1), now = clock;
  cx.save(); cx.beginPath(); cx.rect(cam.left - 2, 0, Math.max(0, Math.min(W, X(upto) + dx * .5) - cam.left + 2), H); cx.clip();
  ORDER.forEach((i, k) => {
    const c = cam.rows[i]; if (c.al < .02) return;
    const r = D.rate[i], b = c.y; cx.globalAlpha = c.al;
    // still water after the last flame: a base line that is ember red before the vaccine, ice blue after, and absent where nothing was reported
    for (const [f, t, col] of [[Y0, VAX, C.f1], [VAX, Y1 + 1, C.i1]]) {
      cx.strokeStyle = col; cx.lineWidth = cam.zoom ? 2 : 1; cx.beginPath();
      for (let y = f; y < t; y++) if (r[y - Y0] != null) { cx.moveTo(X(y) - dx / 2, b); cx.lineTo(X(y) + dx / 2 + .3, b); }
      cx.globalAlpha = c.al * (cam.zoom ? .9 : .5); cx.stroke();
    }
    cx.globalAlpha = c.al;
    const big = 3400 * c.a, h = j => { const v = r[j]; return v == null ? 0 : v * c.a; };
    for (const [scale, inner] of [[1, 0], [.56, 1]]) {
      const g = cx.createLinearGradient(0, b, 0, b - Math.max(12, Math.min(big, cam.head)) * scale);
      if (inner) { g.addColorStop(0, C.f2); g.addColorStop(.6, C.f3); g.addColorStop(1, '#fff3c9'); } else { g.addColorStop(0, '#7d150d'); g.addColorStop(.12, C.f1); g.addColorStop(.55, C.f2); g.addColorStop(1, C.f3); }
      cx.fillStyle = g; cx.beginPath();
      const j0 = clamp(Math.floor(cam.x0) - Y0, 0, NY - 1), j1 = clamp(Math.ceil(Math.min(upto, cam.x1)) - Y0, 0, NY - 1);
      for (let j = j0; j <= j1; j++) {
        const y = Y0 + j, ph = i * 1.7 + j * 2.3, hh = h(j); if (hh * scale < 1.1) continue;
        const fl = MOTION ? 1 + .09 * Math.sin(now * 7 + ph) + .05 * Math.sin(now * 13.1 + ph * 1.9) : 1;
        const tip = hh * scale * fl, sway = (MOTION ? Math.sin(now * 3.1 + ph) : 0) * Math.min(dx * .3, tip * .1), x = X(y), w = Math.min(dx * .64, 2.4 + hh * .26) * (inner ? .48 : 1);
        cx.moveTo(x - w, b); cx.bezierCurveTo(x - w * 1.05, b - tip * .38, x - w * .2 + sway * .3, b - tip * .5, x + sway, b - tip);
        cx.bezierCurveTo(x + w * .25 + sway * .3, b - tip * .55, x + w * 1.05, b - tip * .34, x + w, b); cx.closePath();
      }
      cx.fill();
    }
    // embers: any year with at least one case, too low to draw as a flame
    cx.fillStyle = C.f2; cx.beginPath(); const er = cam.zoom ? 2.2 : 1.05;
    for (let y = Math.max(Y0, Math.ceil(cam.x0)); y <= Math.min(upto, Y1); y++) { const n = ca(i, y); if (n > 0 && h(y - Y0) < 2.2) { const x = X(y), q = er * (MOTION ? 1 + .25 * Math.sin(now * 4 + y + i) : 1); cx.moveTo(x + q, b - er); cx.arc(x, b - er, q, 0, 7); } }
    cx.fill();
  });
  cx.restore(); cx.globalAlpha = 1;
  ORDER.forEach((i, k) => {
    const c = cam.rows[i]; if (c.al < .5) return; cx.globalAlpha = c.al;
    if (cam.zoom) text(D.places[i], cam.left - 9, c.y + 1, { a: 'right', s: 13, w: 700, c: '#fff' });
    else text(D.abbr[i], [27, 53, 79][k % 3], c.y + 3, { a: 'right', s: 11.5, c: '#d5deed' });
  });
  cx.globalAlpha = 1; axis();
}
function drawLine() {
  const s = current(), sc = scene(), Yp = v => cam.bottom - v / cam.ymax * (cam.bottom - 72), upto = Math.min(S.yearF, Y1);
  const raw = cam.ymax / 4, mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(v => v >= raw);
  cx.strokeStyle = '#ffffff1f'; cx.lineWidth = 1;
  for (let v = 0; v < cam.ymax; v += st) { cx.beginPath(); cx.moveTo(cam.left, Yp(v)); cx.lineTo(W - 16, Yp(v)); cx.stroke(); text(v >= 1e6 ? v / 1e6 + 'M' : v >= 1e4 ? v / 1e3 + 'k' : fmt(v), cam.left - 7, Yp(v) + 4, { a: 'right' }); }
  const pts = []; for (let y = Math.max(Y0, Math.floor(cam.x0) - 1); y <= upto; y++) pts.push([X(y), Yp(s[y - Y0])]);
  const f = upto - Math.floor(upto), fy = Math.floor(upto); if (f > .01 && fy < Y1) pts.push([X(upto), Yp(lerp(s[fy - Y0], s[fy + 1 - Y0], f))]);
  if (pts.length > 1) {
    cx.save(); cx.beginPath(); cx.rect(cam.left, 0, W, cam.bottom); cx.clip();
    const g = cx.createLinearGradient(X(VAX - 1), 0, X(1968), 0); g.addColorStop(0, C.f2); g.addColorStop(1, C.i1);
    const col = sc && sc.ext ? C.i2 : cam.x0 > 1970 ? C.f2 : g;
    cx.beginPath(); cx.moveTo(pts[0][0], cam.bottom); pts.forEach(p => cx.lineTo(...p)); cx.lineTo(pts[pts.length - 1][0], cam.bottom); cx.fillStyle = col; cx.globalAlpha = .3; cx.fill();
    cx.globalAlpha = 1; cx.beginPath(); pts.forEach((p, k) => k ? cx.lineTo(...p) : cx.moveTo(...p)); cx.strokeStyle = col; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.stroke();
    cx.restore();
    const e = pts[pts.length - 1]; if (upto < Y1 && e[0] < W) { const q = MOTION ? 6 + Math.sin(clock * 8) : 6; cx.fillStyle = C.f3; cx.beginPath(); cx.arc(e[0], e[1], q, 0, 7); cx.fill(); }
  }
  (sc ? sc.mark || [] : filtered() ? [] : [1938]).forEach(y => { if (upto >= y) { cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(X(y), Yp(s[y - Y0]), 4.5, 0, 7); cx.fill(); text(`${y}: ${fmt(s[y - Y0])}`, X(y) + (y === 1983 ? 0 : 10), Yp(s[y - Y0]) - (y === 1983 ? 12 : 4), { c: '#fff', w: 700, s: 16, halo: 1, a: y === 1983 ? 'center' : 'left' }); } });
  if (sc && sc.ext) {
    text('This data ends in 2022', X(2022) - 4, 92, { a: 'right', s: 14 }); cx.setLineDash([4, 5]); cx.strokeStyle = '#ffffff88'; cx.beginPath(); cx.moveTo(X(2022.5), 80); cx.lineTo(X(2022.5), cam.bottom); cx.stroke(); cx.setLineDash([]);
    const w = Math.min(46, (X(2025) - X(2024)) * .7);
    [2024, 2025, 2026].forEach((y, k) => { const p = clamp(S.sceneT / 1200 - 1 - k * .5, 0, 1), v = CDC[y] * p; if (p) { const g = cx.createLinearGradient(0, cam.bottom, 0, 72); g.addColorStop(0, C.f1); g.addColorStop(1, C.f3); cx.fillStyle = g; cx.fillRect(X(y) - w / 2, Yp(v), w, cam.bottom - Yp(v)); text(fmt(CDC[y]), X(y) + (y === 2026 ? w / 2 : 0), Yp(v) - 8, { a: y === 2026 ? 'right' : 'center', c: '#fff', w: 700, s: 16, halo: 1 }); text(y, X(y), cam.bottom + 17, { a: 'center' }); } });
    text('CDC, as of 28 December 2026', X(2022.5) - 8, 112, { a: 'right', s: 13 });
  } 
  if (!S.report) text(`Reported cases in ${where()}`, cam.left, 60, { c: '#fff', w: 700, s: 14 });
  if (!(sc && sc.ext)) axis(); else for (const y of [2010, 2015, 2020]) if (y >= cam.x0) text(y, X(y), cam.bottom + 17, { a: 'center' });
}

/* ---------- map and stamp (SVG, artwork drawn for this project) ---------- */
let MG = [];
function buildMap() {
  const sv = $('#map'); sv.setAttribute('viewBox', '0 0 975 610');
  let o = `<defs><g id="fl"><path d="M1 -11C2 -6 8 -3 8 4C8 9 4.500 11 0 11C-4.500 11 -8 9 -8 4C-8 1 -6.500 -1 -5 -3C-4.500 -1 -4 0 -2.500 .5C-3.500 -4 -2 -8 1 -11Z" style="fill:var(--f2)"/><path d="M.5 -2C1 1 4 2 4 5.500C4 8.500 2 9.700 0 9.700S-4 8.500 -4 6C-4 4.500 -3 3.500 -2 3C-1 2 0 0 .5 -2Z" style="fill:var(--f3)"/></g><g id="sn" fill="none" style="stroke:var(--i1)" stroke-width="1.900" stroke-linecap="round">${[0, 60, 120, 180, 240, 300].map(a => `<path transform="rotate(${a})" d="M0 0V-10M0 -5.500L-3 -8.500M0 -5.500L3 -8.500"/>`).join('')}</g></defs>`;
  ST.forEach(i => { const ic = GEO[D.places[i]][1], m = Math.max(...ic.map(p => p[2])), k = ic.findIndex(p => p[2] === m); ic.unshift(ic.splice(k, 1)[0]);
    o += `<g data-i="${i}"><path class="sh" d="${GEO[D.places[i]][0]}"/>${ic.map((p, k) => `<use transform="translate(${p[0]} ${p[1]}) rotate(${k * 67 % 25 - 12}) scale(${(p[2] / 11).toFixed(2)})"/>`).join('')}</g>`; });
  ST.forEach(i => { const p = GEO[D.places[i]][1][0]; o += `<text class="lb" x="${p[0] + p[2] + 1}" y="${p[1] + 6}"></text>`; });
  sv.innerHTML = o; const lb = [...sv.querySelectorAll('.lb')];
  MG = [...sv.querySelectorAll('g[data-i]')].map((g, k) => ({ g, i: +g.dataset.i, u: [...g.querySelectorAll('use')], lb: lb[k], f: -1 }));
  MG.forEach(m => { m.g.onclick = () => pickState(D.places[m.i]); m.g.onmousemove = e => tip(e, m.i, S.year); m.g.onmouseleave = hideTip; });
}
function drawMap() {
  const y = S.year, small = NAT[y - Y0] < 3000, sc = scene(), on = sel();
  MG.forEach(m => {
    const v = at(m.i, y), c = ca(m.i, y), n = m.u.length, f = v == null ? 0 : Math.max(c > 0 ? 1 : 0, Math.round(Math.min(1, v / 1000) * n)); // full at 1 in 100 people
    if (f !== m.f) { m.u.forEach((u, k) => { const h = k < f ? '#fl' : '#sn'; if (u.h !== h) u.setAttribute('href', u.h = h); }); m.f = f; }
    const hot = sc ? sc.hot === D.places[m.i] : S.state === D.places[m.i], dim = sc ? false : !on.includes(m.i);
    m.g.setAttribute('class', (v == null ? 'nd ' : '') + (hot ? 'hot ' : '') + (dim ? 'dim' : '')); m.lb.textContent = small && c > 0 && !dim ? fmt(c) : '';
  });
}
function buildStamp() {
  const g = rng(1963), P = (r, t) => (r * Math.sin(t)).toFixed(1) + ' ' + (-r * Math.cos(t)).toFixed(1);
  let o = '<defs><path id="ar1" d="M-91 0A91 91 0 0 1 91 0"/><path id="ar2" d="M-107 0A107 107 0 0 0 107 0"/><mask id="grit"><rect x="-190" y="-190" width="380" height="380" fill="#fff"/>', sc = '';
  for (let i = 0; i < 380; i++) o += `<circle cx="${(g() * 340 - 170).toFixed(1)}" cy="${(g() * 340 - 170).toFixed(1)}" r="${(g() * 1.5 + .3).toFixed(1)}"/>`;
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; sc += (i ? '' : 'M' + P(158, a)) + `Q${P(134, a + Math.PI / 24)} ${P(158, a + Math.PI / 12)}`; }
  const s = 'style="fill:var(--red);font-family:\'Alfa Slab One\',Rockwell,serif;font-size:';
  $('#stamp').innerHTML = o + `</mask></defs><g transform="rotate(-14)"><g mask="url(#grit)"><path d="${sc}Z" style="fill:var(--red)"/><circle r="130" fill="#fff"/><circle r="124" fill="none" style="stroke:var(--red)" stroke-width="5"/><circle r="76" style="fill:var(--red)"/>
  <text ${s}25px"><textPath href="#ar1" startOffset="50%" text-anchor="middle" textLength="172">MEASLES</textPath></text><text ${s}22px"><textPath href="#ar2" startOffset="50%" text-anchor="middle">REPORTED CASES</textPath></text>
  <rect x="-166" y="-41" width="332" height="82" rx="9" fill="#fff"/><rect x="-160" y="-35" width="320" height="70" rx="6" style="fill:var(--red)"/></g><text id="sNum" y="19" text-anchor="middle" style="fill:#fff;font:400 52px 'Alfa Slab One',Rockwell,serif"></text><text id="sYr" y="64" text-anchor="middle" style="fill:#fff;font:400 24px 'Alfa Slab One',Rockwell,serif"></text></g>`;
}

/* ---------- presenters: three drawn characters, no real people ---------- */
const HOST = {
  anchor: ['#c8200f', '<path d="M34 46C30 14 90 14 86 46C80 34 66 30 52 33C44 35 38 38 34 46Z" fill="#2a2430"/>', ''],
  desk: ['#1c69b5', '<path d="M32 60C24 12 96 12 88 60C86 70 84 72 82 72C86 50 80 36 60 35C40 36 34 50 38 72C36 72 34 70 32 60Z" fill="#7a3b1d"/>', '<g fill="none" stroke="#16181d" stroke-width="2.2"><circle cx="50" cy="50" r="7.500"/><circle cx="70" cy="50" r="7.500"/><path d="M57.500 50h5"/></g>'],
  field: ['#d9892b', '<g fill="#1f1a1c"><circle cx="40" cy="34" r="9"/><circle cx="52" cy="26" r="10"/><circle cx="67" cy="26" r="10"/><circle cx="80" cy="34" r="9"/></g>', '<g><rect x="77" y="84" width="7" height="30" rx="3" fill="#16181d"/><circle cx="80.500" cy="80" r="8.500" fill="#4b5568"/><rect x="70" y="91" width="21" height="13" rx="2" fill="#c8200f"/></g>']
};
function drawHost(who) {
  const [coat, hair, extra] = HOST[who], skin = { anchor: '#f3d3b0', desk: '#c68e62', field: '#8a5a3c' }[who];
  $('#host').innerHTML = `<path d="M8 122C8 94 28 86 48 83H72C92 86 112 94 112 122Z" fill="${coat}"/><path d="M46 83L60 103L74 83Z" fill="#fff"/><path d="M57 92H63L65 108L60 116L55 108Z" fill="#16181d"/><rect x="52" y="70" width="16" height="17" fill="${skin}" opacity=".85"/><ellipse cx="60" cy="52" rx="25" ry="27" fill="${skin}"/>${hair}
  <g fill="#16181d"><circle cx="50" cy="50" r="2.700"/><circle cx="70" cy="50" r="2.700"/></g><g class="lids" fill="${skin}"><rect x="45" y="46" width="10" height="8"/><rect x="65" y="46" width="10" height="8"/></g><path d="M45 42q5 -3.500 10 -1M65 41q5 -2.500 10 1" fill="none" stroke="#2a1c18" stroke-width="2" stroke-linecap="round"/><ellipse class="mouth" cx="60" cy="66" rx="7" ry="5" fill="#8d2b22"/>${extra}`;
}

/* ---------- running the report ---------- */
let words = [], shown = 0, cut = 0, spoken = true, sceneMs = 0;
const synth = window.speechSynthesis;
function startScene(k, sting = true) {
  S.scene = k; S.report = true; S.paused = false; S.years = false; S.sceneT = 0; const sc = SCENES[k]; clearTimeout(cut); synth && synth.cancel(); hideTip();
  const go = () => {
    document.body.classList.add('report'); S.view = sc.view; S.yearF = sc.from; S.year = Math.round(sc.from); S.sceneT = 0; if (sting) cam = null;
    $('#slug').textContent = sc.slug; $('#lh').textContent = sc.h; drawHost(sc.who);
    words = sc.say.split(' '); shown = 0; $('#ls').innerHTML = words.map(w => `<span>${esc(w)} </span>`).join('');
    sceneMs = Math.max(sc.ms, words.length * 330) + 2600; spoken = true;
    if (S.voice && synth) { spoken = false; const u = new SpeechSynthesisUtterance(sc.h + '. ' + sc.say); u.lang = 'en-US'; u.onend = u.onerror = () => { spoken = true; }; synth.speak(u); setTimeout(() => { if (!synth.speaking && !synth.pending) spoken = true; }, 1500); }
    refresh();
  };
  if (sting && MOTION) { const s = $('#sting'); s.querySelector('span').textContent = sc.breaking ? (k === 4 ? 'Breaking news' : 'Late news') : sc.slug; s.classList.remove('go'); void s.offsetWidth; s.classList.add('go'); cut = setTimeout(go, 540); } else go();
  buttons();
}
function endReport() { if (!S.report) return; clearTimeout(cut); S.report = false; S.paused = false; synth && synth.cancel(); document.body.classList.remove('report'); $('#sting').classList.remove('go'); S.yearF = S.year = 2022; }
function explore(fn) { const was = S.report; endReport(); fn && fn(); if (was) $('#slug').textContent = ''; refresh(); }
function pause(p) { S.paused = p; document.body.classList.toggle('still', p); if (synth && S.voice) p ? synth.pause() : synth.resume(); buttons(); }
function buttons() {
  $('#report').textContent = S.report ? (S.paused ? 'Resume report' : 'Pause report') : 'Play the report'; $('#years').textContent = S.years ? 'Pause' : 'Play the years';
  $$('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.view));
  $$('#segs button').forEach((b, k) => { b.setAttribute('aria-current', S.report && k === S.scene); b.firstChild.style.setProperty('--w', !S.report ? '0%' : k < S.scene ? '100%' : '0%'); });
}
let last = 0, drawn = -1;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(80, t - last); if (dt < 30 || document.hidden) return; last = t; // about 30 frames a second
  if (S.paused) { if (drawn === 'p') return; drawn = 'p'; } else { drawn = 0; clock += dt / 1000; }
  if (S.report && !S.paused && !$('#sting').matches('.wait')) {
    const sc = SCENES[S.scene]; S.sceneT += dt; S.yearF = lerp(sc.from, sc.to, clamp(S.sceneT / sc.ms, 0, 1));
    const n = Math.min(words.length, Math.floor(S.sceneT / 330) + 1), sp = $('#ls').children; while (shown < n && sp[shown]) sp[shown++].className = 'in';
    $('#host').classList.toggle('talk', shown < words.length || !spoken);
    const b = $$('#segs i')[S.scene]; b && b.style.setProperty('--w', clamp(S.sceneT / sceneMs * 100, 0, 100) + '%');
    if (S.sceneT > sceneMs && spoken) { if (S.scene < SCENES.length - 1) startScene(S.scene + 1); else { explore(() => { S.view = 'flames'; }); } }
  } else if (S.years) { S.yearF = Math.min(Y1, S.yearF + dt / 150); if (S.yearF >= Y1) { S.years = false; buttons(); } }
  if (S.paused && S.report) $('#host').classList.remove('talk');
  const y = Math.round(S.yearF); if (y !== S.year) { S.year = y; yearChanged(); }
  ease(MOTION ? 1 - Math.pow(.0025, dt / 1000) : 1); paint();
}
function paint() { cx.setTransform(dpr, 0, 0, dpr, 0, 0); if (S.view === 'map') return; cx.clearRect(0, 0, W, H); S.view === 'line' ? drawLine() : drawFlames(); }
function yearChanged() {
  if (S.view === 'map') drawMap(); const s = current(), n = s[S.year - Y0];
  $('#sNum').textContent = fmt(n); $('#sYr').textContent = S.year; $('#yr').value = S.year; $('#yo').textContent = S.year;
}

/* ---------- interaction ---------- */
function tip(e, i, y) {
  const c = ca(i, y), v = at(i, y), r = D.rate[i], m = Math.max(...r.map(q => q || 0)), box = $('#tv').getBoundingClientRect(), t = $('#tip');
  t.innerHTML = `<b>${esc(D.places[i])}, ${y}</b>${c == null ? 'No figure was reported' : `${fmt(c)} ${c === 1 ? 'person' : 'people'} reported ill<br>${v >= 20 ? 'About 1 in every ' + fmt(1e5 / v) + ' people' : v > 0 ? v.toFixed(2) + ' per 100,000 people' : ''}`}<svg width="190" height="40">${r.map((q, j) => q ? `<rect x="${j * 2}" y="${38 - q / m * 36}" width="1.600" height="${q / m * 36}" fill="${j + Y0 === y ? '#16181d' : j + Y0 < VAX ? '#f0702a' : '#1c69b5'}"/>` : '').join('')}<path d="M0 39H190" stroke="#999"/></svg>1928 to 2022. Click to focus on this state.`;
  place(t, e.clientX - box.left, e.clientY - box.top);
}
function place(t, x, y) { t.hidden = false; t.style.left = (x + t.offsetWidth + 24 > W ? x - t.offsetWidth - 14 : x + 16) + 'px'; t.style.top = clamp(y - 30, 36, Math.max(36, H - t.offsetHeight - 6)) + 'px'; }
function hideTip() { $('#tip').hidden = true; }
function hit(e) {
  const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, yr = clamp(Math.round(cam.x0 + (x - cam.left) / ((W - cam.left - 18) / (cam.x1 - cam.x0 + 1)) - .5), Y0, Y1);
  let best = null, d = 1e9; ORDER.forEach(i => { const c = cam.rows[i]; if (c.al < .5) return; const h = (at(i, yr) || 0) * c.a, q = y > c.y ? y - c.y : y < c.y - h ? c.y - h - y : 0; if (q <= d) { d = q; best = i; } });
  return { yr, i: d < 14 ? best : null, x, y };
}
cv.onmousemove = e => {
  if (!cam) return; const h = hit(e);
  if (S.view === 'flames') h.i == null || h.yr > S.yearF ? hideTip() : tip(e, h.i, h.yr);
  else { if (h.yr > S.yearF) return hideTip(); const t = $('#tip'); t.innerHTML = `<b>${h.yr}</b>${fmt(current()[h.yr - Y0])} people reported ill in ${esc(S.report ? 'the United States' : where())}`; place(t, h.x, h.y); }
};
cv.onmouseleave = hideTip;
cv.onclick = e => { if (S.view !== 'flames') return; const h = hit(e); if (h.i != null) pickState(D.places[h.i]); };
function pickState(s) { explore(() => { S.state = S.state === s ? '' : s; if (S.state && S.region && D.region[D.places.indexOf(s)] !== S.region) S.region = ''; }); }
function options() {
  const reg = ['Northeast', 'Midwest', 'South', 'West'];
  $('#fRegion').innerHTML = `<option value="">All</option>` + reg.map(r => `<option${r === S.region ? ' selected' : ''} value="${r}">${r} (${ST.filter(i => D.region[i] === r).length})</option>`).join('');
  $('#fState').innerHTML = `<option value="">All</option>` + ST.filter(i => !S.region || D.region[i] === S.region).map(i => `<option${D.places[i] === S.state ? ' selected' : ''}>${D.places[i]}</option>`).join('');
  $('#fRegion').parentNode.classList.toggle('on', !!S.region); $('#fState').parentNode.classList.toggle('on', !!S.state); $('#clear').hidden = !filtered();
}
function refresh() {
  $('#map').toggleAttribute('hidden', S.view !== 'map'); cv.style.visibility = S.view === 'map' ? 'hidden' : 'visible'; const sc = scene();
  $('#stamp').classList.toggle('off', S.view === 'line' || !!(sc && (sc.states || sc.x)) || (!S.report && S.view === 'flames' && sel().length <= 16));
  if (!S.report) $('#slug').textContent = S.state || S.region || '';
  options(); buttons(); drawMap(); yearChanged(); desk(); url();
}
function url() {
  if (S.report) return; const p = new URLSearchParams(); if (S.view !== 'flames') p.set('layout', S.view); if (S.region) p.set('region', S.region); if (S.state) p.set('state', S.state); if (S.year !== Y1) p.set('year', S.year);
  try { history.replaceState(null, '', location.pathname + location.search + (String(p) ? '#story=0&' + p : '#story=0')); } catch (e) { /* embedded browsers may refuse */ }
}

/* ---------- the data desk ---------- */
const bw = el => Math.max(260, el.clientWidth || el.parentNode.clientWidth - 36);
function svg(id, h, body) { const e = $(id), w = bw(e); e.setAttribute('viewBox', `0 0 ${w} ${h}`); e.setAttribute('height', h); e.innerHTML = body(w); }
const tx = (x, y, s, c = '', a = 'start') => `<text x="${x}" y="${y}" class="${c}" text-anchor="${a}">${s}</text>`;
const fullState = i => D.rate[i].slice(0, 35).filter(v => v != null).length >= 30;
function desk() {
  const ids = S.report ? ST : sel(), s = S.report || !filtered() ? NAT : series(ids), wh = S.report ? 'the United States' : where();
  const base = mean(s.slice(0, 35)), late = mean(s.slice(2000 - Y0)), after = sumYears(s, VAX, Y1), exp = base * (Y1 - VAX + 1), n62 = s[1962 - Y0], n68 = s[1968 - Y0];
  const f1 = v => v < 10 ? v.toFixed(1) : fmt(v);
  $('#kpis').innerHTML = [[f1(base), 'reported ill a year, 1928 to 1962'], [f1(late), 'a year, 2000 to 2022'], [n62 > n68 ? '' + Math.round(100 * (1 - n68 / n62)) + '%' : 'No drop', 'fewer people in 1968 than in 1962']].map(k => `<div><b>${k[0]}</b>${k[1]}</div>`).join('');
  const mi = s.indexOf(Math.max(...s));
  $('#insight').innerHTML = `In ${esc(wh)}, the hardest year was <b>${Y0 + mi}</b>, with ${fmt(s[mi])} people reported ill. In 2022 ${s[NY - 1] ? `it was <b>${fmt(s[NY - 1])}</b>` : '<b>nobody</b> was'}.`;
  // what if
  const big = v => v >= 1e6 ? (v / 1e6).toFixed(1) + ' million' : fmt(v);
  $('#cIfT').innerHTML = `If ${esc(wh)} had stayed at its 1928 to 1962 average after 1963, about <b>${big(Math.max(0, exp - after))} more people</b> would have been reported ill by 2022. This is a simple estimate that ignores population growth.`;
  svg('#cIf', 210, w => {
    const L = 46, m = Math.max(...s) * 1.05, x = y => L + (y - Y0) * (w - L - 8) / (NY - 1), Yv = v => 182 - v / m * 165; let o = '';
    o += `<rect x="${x(VAX)}" y="${Yv(base)}" width="${x(Y1) - x(VAX)}" height="${182 - Yv(base)}" style="fill:var(--ice2)" opacity=".45"/><path d="M${x(Y0)} ${Yv(base)}H${x(Y1)}" style="stroke:var(--mut)" stroke-dasharray="5 5"/>`;
    const P = (a, b) => `M${x(a)} 182L` + range(a, b).map(y => x(y).toFixed(1) + ' ' + Yv(s[y - Y0]).toFixed(1)).join('L') + `L${x(b)} 182Z`;
    o += `<path d="${P(Y0, VAX)}" style="fill:var(--fire)"/><path d="${P(VAX, Y1)}" style="fill:var(--ice)"/>`;
    for (let y = 1930; y <= 2020; y += w < 600 ? 20 : 10) o += tx(x(y), 202, y, '', 'middle'); o += tx(L - 6, 186, 0, '', 'end') + tx(L - 6, Yv(base) + 4, base >= 1e4 ? fmt(base / 1e3) + 'k' : fmt(base), '', 'end');
    return o + tx(x(1993), Yv(base) + 24, 'Reported illness that never came', 'k', 'middle') + tx(x(1993), Yv(base) - 7, 'the old average', '', 'middle');
  });
  // cooling
  const cool = ST.filter(i => fullState(i) && COOL[i]), inn = cool.filter(i => ids.includes(i)), slow = [...inn].sort((a, b) => COOL[b] - COOL[a]), med = [...inn].map(i => COOL[i]).sort((a, b) => a - b)[inn.length >> 1];
  $('#cCoolT').innerHTML = inn.length === 1 ? `From <b>${COOL[inn[0]]}</b> on, ${D.places[inn[0]]} never again went above a tenth of its old average.` : inn.length ? `The year each state dropped below a tenth of its old average for good. The middle state got there in <b>${med}</b>; the last was ${D.places[slow[0]]} in <b>${COOL[slow[0]]}</b>.` : 'This state joined the records too late for a fair before-and-after comparison.';
  svg('#cCool', 270, w => { const x = y => 16 + (y - 1964) * (w - 32) / 30, st = {}; let o = `<path d="M8 244H${w - 8}" style="stroke:var(--rule)"/>`; for (let y = 1965; y <= 1990; y += 5) o += tx(x(y), 264, y, '', 'middle');
    [...cool].sort((a, b) => PRE[b] - PRE[a]).forEach(i => { const y = COOL[i], k = st[y] = (st[y] || 0) + 1, on = ids.includes(i); o += `<g opacity="${on ? 1 : .2}" data-s="${D.places[i]}" style="cursor:pointer"><title>${D.places[i]}: ${y}</title><circle cx="${x(y)}" cy="${244 - k * 27 + 11}" r="${Math.min(12.5, (w - 32) / 62)}" style="fill:var(--ice)"/><text x="${x(y)}" y="${244 - k * 27 + 15}" text-anchor="middle" style="fill:var(--card);font-size:${w < 480 ? 8 : 10.5}px;font-weight:700">${D.abbr[i]}</text></g>`; }); return o; });
  // gaps
  const g = GAPS(ids), tot = Object.values(g).reduce((a, b) => a + b); $('#cGapT').innerHTML = tot ? `Years from one peak to the next before the vaccine. The fire came back within three years <b>${Math.round(100 * (g[2] + g[3]) / tot)}%</b> of the time.` : 'There are not enough years on record here to measure the rhythm.';
  svg('#cGap', 230, w => tot ? Object.entries(g).map(([k, v], j) => { const top = Math.max(...Object.values(g)) / tot, q = v / tot, y = 8 + j * 44; return tx(0, y + 21, k + ' years', 'k') + `<rect x="68" y="${y}" width="${Math.max(1, q * (w - 140) / top)}" height="30" rx="3" style="fill:var(--fire)" opacity="${+k < 4 ? 1 : .5}"/>` + tx(76 + q * (w - 140) / top, y + 21, v + (j ? '' : v === 1 ? ' time' : ' times')); }).join('') : '');
  // everywhere?
  const rep = range(Y0, Y1).map(y => ids.filter(i => ca(i, y) > 0).length), sh = (a, b) => { const q = range(a, b).map(y => { const v = ids.map(i => ca(i, y) || 0), t = v.reduce((m, n) => m + n, 0); return t ? Math.max(...v) / t : null; }).filter(v => v != null); return Math.round(100 * mean(q)); };
  $('#cEvT').innerHTML = ids.length > 1 ? `States reporting at least one case each year. Since 2000, a typical year touches <b>${Math.round(mean(rep.slice(2000 - Y0)))}</b> of ${ids.length}, and the hardest-hit one holds <b>${sh(2000, 2022)}%</b> of the cases, up from ${sh(1928, 1962)}% before the vaccine.` : `Years with at least one reported case in ${esc(S.state)}: <b>${rep.filter(Boolean).length}</b> of ${NY}.`;
  svg('#cEv', 230, w => { const L = 28, bwid = (w - L) / NY; let o = ''; rep.forEach((v, j) => { o += `<rect x="${L + j * bwid}" y="${200 - v / ids.length * 185}" width="${bwid * .78}" height="${v / ids.length * 185}" style="fill:var(${j + Y0 < VAX ? '--fire' : '--ice'})"><title>${j + Y0}: ${v} ${v === 1 ? 'state' : 'states'}</title></rect>`; }); for (let y = 1930; y <= 2020; y += 20) o += tx(L + (y - Y0 + .4) * bwid, 220, y, '', 'middle'); return o + tx(L - 5, 204, 0, '', 'end') + tx(L - 5, 24, ids.length, '', 'end'); });
  // highest
  const hi = ids.map(i => { const r = D.rate[i].map(v => v || 0), m = Math.max(...r); return [i, m, Y0 + r.indexOf(m)]; }).sort((a, b) => b[1] - a[1]);
  $('#cHiT').innerHTML = `Each state's hardest year, as people reported ill per 1,000. ${hi.length > 1 ? 'Click a state to focus on it.' : ''}`;
  svg('#cHi', hi.length * 30 + 4, w => hi.map(([i, m, y], k) => { const b = m / 3400 * (w - 250), t = k * 30; return `<g data-s="${D.places[i]}" style="cursor:pointer"><rect x="0" y="${t}" width="${w}" height="29" fill="transparent"/>${tx(0, t + 19, D.places[i], 'k')}<rect x="122" y="${t + 5}" width="${b}" height="19" rx="3" style="fill:var(--fire)"/>${tx(128 + b, t + 19, (m / 100).toFixed(1) + ' in ' + y)}</g>`; }).join(''));
  $$('.desk [data-s]').forEach(e => e.onclick = () => pickState(e.dataset.s));
  if ($('details').open) table();
}
const rows = () => { const o = []; const ids = S.report ? ST : sel(); range(Y0, Y1).reverse().forEach(y => ids.forEach(i => { if (ca(i, y) != null) o.push([D.places[i], y, ca(i, y), at(i, y)]); })); return o; };
function table() { const r = rows(); $('#tbl').innerHTML = `<table><thead><tr><th>State</th><th>Year</th><th>People reported ill</th><th>Per 100,000</th></tr></thead><tbody>${r.slice(0, 400).map(q => `<tr><td>${q[0]}</td><td>${q[1]}</td><td>${fmt(q[2])}</td><td>${q[3] == null ? '' : q[3]}</td></tr>`).join('')}</tbody></table>${r.length > 400 ? `<p>Showing the latest 400 of ${fmt(r.length)} records. The CSV has them all.</p>` : ''}`; }

function fit() {
  const tv = $('#tv'), rest = document.querySelector('.masthead').offsetHeight + $('.toolbar').offsetHeight + 18 + $('.ticker').offsetHeight + $('.dock').offsetHeight + 8 + 26;
  const h = clamp(innerHeight - rest, innerWidth < 560 ? 560 : 330, 680); if (Math.abs(h - tv.clientHeight) > 1) tv.style.height = h + 'px'; size(); cam = null; }
function init() {
  Y0 = D.y0; Y1 = D.y1; NY = Y1 - Y0 + 1; ST = D.places.map((_, i) => i).filter(i => D.abbr[i]); NAT = series(D.places.map((_, i) => i));
  if (!D.places.includes(S.state)) S.state = ''; if (!D.region.includes(S.region)) S.region = ''; S.year = clamp(S.year, Y0, Y1); if (!['flames', 'map', 'line'].includes(S.view)) S.view = 'flames'; S.yearF = S.year;
  PRE = {}; COOL = {}; ST.forEach(i => { PRE[i] = mean(D.rate[i].slice(0, 35).filter(v => v != null)); let y = Y1; while (y >= VAX && !(at(i, y) > PRE[i] * .1)) y--; COOL[i] = y + 1; });
  ORDER = [...ST].sort((a, b) => PRE[a] - PRE[b]); // the fiercest states burn at the front
  script(); colours(); buildMap(); buildStamp(); drawHost('anchor');
  const facts = [`1938: ${fmt(NAT[10])} people reported ill, the most in any year since 1928`, `1945 to 1946: cases jump from ${fmt(NAT[17])} to ${fmt(NAT[18])}`, 'Utah, 1942: about 1 in every 29 people reported ill', `1968: ${fmt(NAT[40])} cases, five years after the first vaccine`, `2004: ${fmt(NAT[76])} cases in the whole country`, `2020: ${fmt(NAT[92])} cases, the fewest on record here`, `2019: New York reports 911 of the country's ${fmt(NAT[91])} cases`, 'Idaho and Nevada were the last states to cool for good, in the early 1990s'];
  $('#tick').innerHTML = (facts.map(esc).join('<i>●</i>') + '<i>●</i>').repeat(2);
  $('#segs').innerHTML = SCENES.map((s, k) => `<button type="button" title="${k + 1}. ${esc(s.slug)}" aria-label="Segment ${k + 1}: ${esc(s.slug)}"><i></i></button>`).join('');
  $$('#segs button').forEach((b, k) => b.onclick = () => { document.body.classList.remove('still'); startScene(k); });
  $('#report').onclick = () => S.report ? pause(!S.paused) : startScene(0);
  $('#years').onclick = () => { const go = !S.years; explore(() => { if (S.view === 'line' || S.view === 'flames' || S.view === 'map') { if (go && S.yearF >= Y1) S.yearF = S.year = Y0; } S.years = go; }); };
  $('#yr').oninput = e => explore(() => { S.years = false; S.yearF = S.year = +e.target.value; });
  $$('#views button').forEach(b => b.onclick = () => explore(() => { S.view = b.dataset.v; if (S.view === 'map' && S.year === Y1) S.yearF = S.year = 1938; if (S.view !== 'map') S.yearF = S.year = Y1; }));
  $('#fRegion').onchange = e => explore(() => { S.region = e.target.value; S.state = ''; }); $('#fState').onchange = e => explore(() => { S.state = e.target.value; });
  $('#clear').onclick = () => explore(() => { S.region = S.state = ''; });
  if (!synth) $('#voice').hidden = true;
  $('#voice').onclick = () => { S.voice = !S.voice; $('#voice').textContent = S.voice ? 'Voice on' : 'Voice off'; $('#voice').setAttribute('aria-pressed', S.voice); if (!S.voice) { synth.cancel(); spoken = true; } else if (S.report) startScene(S.scene, false); };
  const lab = () => { $('#themeBtn').textContent = root.dataset.theme === 'dark' ? 'Light' : 'Dark'; }; lab();
  $('#themeBtn').onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; lab(); };
  $('details').ontoggle = () => { if ($('details').open) table(); };
  $('#csv').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['state,year,reported_cases,per_100k\n' + rows().map(r => r.map(v => v == null ? '' : v).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'measles.csv'; a.click(); };
  addEventListener('keydown', e => { if (e.key === 'Escape') { hideTip(); if (S.report || filtered()) explore(() => { S.region = S.state = ''; }); } });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { fit(); desk(); }, 120); });
  refresh(); fit(); document.fonts && document.fonts.ready.then(() => { fit(); desk(); });
  const direct = Q.get('story') === '0' || ['state', 'region', 'layout', 'year'].some(k => Q.get(k));
  if (!direct) startScene(clamp((+Q.get('scene') || 1) - 1, 0, SCENES.length - 1), false);
  requestAnimationFrame(frame);
}
