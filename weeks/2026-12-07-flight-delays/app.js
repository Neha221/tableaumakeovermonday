/* Makeover Monday week 49 (7 Dec 2026): Grounded & Delayed: Four Days of Global Flight Disruptions.
   FlightAware delays and cancellations, 11–14 November 2026. Static D3, built from template/ (see SKILLS.md).

   DATA (data/flights.json, columnar; built by data/prep.py)
     days[4], dayLabel[4], totals{delays, delaysUS, canc, cancUS}[4]       worldwide, all airlines
     n airline-day rows: day, canc, pc (% cancelled), dl, pd (% delayed), est (flights that day, estimated)
     dims{region, type, airline} + dict{...}
     ap{ n, kind (0 departing, 1 arriving), day, name, canc, pc, dl, pd, region, dict{name} }
*/
(() => {
'use strict';

// ---------- CONFIG ----------
const CONFIG = {
  title: 'Grounded & Delayed: Four Days of Global Flight Disruptions',
  subtitle: 'Four days of flights around the world, 11–14 November 2026. On Friday the 13th the US stopped every departure for more than four hours. Each row on the board stands for flights that never left, and the travellers who didn’t get where they were going.',
  data: 'data/flights.json',
  dims: [
    { key: 'region', label: 'Region', all: 'All regions', color: true },
    { key: 'type', label: 'Airline type', all: 'All types', color: true },
    { key: 'airline', label: 'Airline', all: 'All airlines' }
  ],
  defaultColor: 'type',
  // ONE hue for this week (SKILLS.md §3). Candidates are previewed with ?hue=.
  hue: { name: 'Jet-stream blue', h: 250, c: 40 },
  measures: {
    canc: { label: 'Cancelled', noun: 'cancelled flights', verb: 'never left', share: 'Share cancelled', col: 'canc', pct: 'pc' },
    dl: { label: 'Delayed', noun: 'delayed flights', verb: 'ran late', share: 'Share delayed', col: 'dl', pct: 'pd' }
  },
  groundStopDay: 2,
  foot: 'Source: FlightAware, via Makeover Monday week 49 (2026). Airline and airport lists hold, for each day, only the 100 with the most cancellations, so smaller airlines and airlines with delays but few cancellations are missing; worldwide totals in “Cancelled on Friday, late on Saturday?” cover every airline. Shares are of each airline’s flights that day, as reported; flights per airline are estimated from those shares. Home regions and airline types were assigned by hand; three small airlines with no confirmed home base (City Airlines, Crown Airlines, Mel Air) sit under “Middle East, Africa & other”. Ground stop context: Fox19 / Associated Press, 14 Nov 2026.'
};

// ---------- palette: shades of ONE hue ----------
const MONO_L = { dark: [90, 78, 67, 57, 47, 38], light: [26, 36, 46, 56, 66, 75] };
let HUE = { ...CONFIG.hue };
const hclHex = (h, c, l) => { const k = d3.hcl(h, c, l); return k.displayable() ? k.formatHex() : d3.hcl(h, c * 0.75, l).formatHex(); };
function pal() { const m = HUE; return MONO_L.dark.map(   // every data surface is a dark screen, in both themes
  (l, i) => hclHex(m.h, m.c * (i === 0 || i === 5 ? 0.8 : 1), l)); }
function applyPalette() {
  const m = HUE, st = document.documentElement.style, dark = S.theme === 'dark';
  const acc = hclHex(m.h, m.c + 6, dark ? 62 : 48), zl = hclHex(m.h, m.c + 10, dark ? 70 : 42);
  st.setProperty('--accent', acc);
  st.setProperty('--on-accent', d3.hcl(acc).l > 58 ? '#0b0f15' : '#ffffff');
  st.setProperty('--zone-line', zl);
  st.setProperty('--zone', d3.color(zl).copy({ opacity: 0.08 }).formatRgb());
  st.setProperty('--glow', d3.color(acc).copy({ opacity: dark ? 0.16 : 0.1 }).formatRgb());
  st.setProperty('--flower-core', hclHex(m.h, 18, dark ? 97 : 98));
  const accS = hclHex(m.h, m.c + 6, 62);
  st.setProperty('--accent-s', accS);
  st.setProperty('--on-accent-s', '#0b0f15');
  st.setProperty('--zone-s', d3.color(hclHex(m.h, m.c + 10, 70)).copy({ opacity: 0.09 }).formatRgb());
  st.setProperty('--glow-s', d3.color(accS).copy({ opacity: 0.14 }).formatRgb());
  st.setProperty('--board-hi', hclHex(m.h, m.c + 8, 76));   // the board is always a dark screen
  st.setProperty('--board-num', hclHex(m.h, m.c * 0.6, 90));
}

// ---------- state ----------
const fmt = d3.format(','), pct = v => Math.round(v) + '%';
const $ = id => document.getElementById(id);
let D, S, NDAY, ORDER = {}, AIRCAT = {}, story = null, storyHL = null, playing = null, pinned = null;
const DEFAULT = () => ({ d0: 0, d1: NDAY - 1, f: Object.fromEntries(CONFIG.dims.map(d => [d.key, -1])), colorBy: CONFIG.defaultColor,
  measure: 'canc', ap: 0, board: 'air', theme: S ? S.theme : 'dark' });
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dur = ms => reduced ? 0 : ms;
const M = () => CONFIG.measures[S.measure];
const val = i => D[M().col][i];
const share = i => D[M().pct][i];
const airName = i => D.dict.airline[D.dims.airline[i]];

fetch(CONFIG.data).then(r => r.json()).then(init).catch(e => { $('hero').innerHTML = `<div class="empty">Could not load data (${e.message}). Serve this folder over http(s).</div>`; });

function init(raw) {
  D = raw; NDAY = D.days.length;
  CONFIG.dims.forEach(({ key }) => {
    const c = new Array(D.dict[key].length).fill(0);
    for (let i = 0; i < D.n; i++) c[D.dims[key][i]] += D.canc[i];
    ORDER[key] = d3.range(c.length).sort((a, b) => c[b] - c[a]);
  });
  D.airDay = []; for (let i = 0; i < D.n; i++) (D.airDay[D.dims.airline[i]] ||= [])[D.day[i]] = i;
  D.apDay = [[], []]; for (let j = 0; j < D.ap.n; j++) (D.apDay[D.ap.kind[j]][D.ap.name[j]] ||= [])[D.ap.day[j]] = j;
  ['region', 'type'].forEach(k => { AIRCAT[k] = []; for (let i = 0; i < D.n; i++) AIRCAT[k][D.dims.airline[i]] = D.dims[k][i]; });
  S = DEFAULT();
  readUrl();
  $('subtitle').textContent = CONFIG.subtitle; $('foot').textContent = CONFIG.foot;
  buildControls(); applyTheme(); renderAll();
  const p = new URLSearchParams(location.search);
  if (!p.has('story') && !location.hash && ![...p.keys()].some(k => ['days', 'region', 'type', 'airline', 'board', 'measure'].includes(k))) startStory();
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(renderAll, 80); });
}

// ---------- filtering ----------
function pass(i, ex) {
  if (ex !== 'day' && (D.day[i] < S.d0 || D.day[i] > S.d1)) return false;
  for (const { key } of CONFIG.dims) if (key !== ex && S.f[key] >= 0 && D.dims[key][i] !== S.f[key]) return false;
  return true;
}
function scan(ex, fn) { for (let i = 0; i < D.n; i++) if (pass(i, ex)) fn(i); }
const rankOf = (key, code) => ORDER[key].indexOf(code);
const STEPS = { 1: [0], 2: [0, 2], 3: [0, 2, 4], 4: [0, 2, 3, 5], 5: [0, 1, 2, 4, 5] };
const shade = (key, code) => { const n = D.dict[key].length, r = Math.max(0, rankOf(key, code)); return pal()[(STEPS[n] || [0, 1, 2, 3, 4, 5])[Math.min(r, 5)]]; };
const colorOfKey = code => shade(S.colorBy, code);
const colorOf = i => colorOfKey(D.dims[S.colorBy][i]);
const colorOfAirline = a => colorOfKey(AIRCAT[S.colorBy][a]);
function boardShade(i) {
  const key = S.colorBy, n = D.dict[key].length, r = Math.max(0, rankOf(key, D.dims[key][i]));
  const step = (STEPS[n] || [0, 1, 2, 3, 4, 5])[Math.min(r, 5)];
  return hclHex(HUE.h, HUE.c * (step === 0 ? 0.6 : 1), 92 - step * 7);   // lighter steps: the board is near-black
}
const dayRange = () => S.d0 === S.d1 ? D.dayLabel[S.d0] : `${D.dayLabel[S.d0].replace(/ Nov$/, '')} – ${D.dayLabel[S.d1]}`;

// ---------- controls ----------
function segInit(id, get, set) {
  const el = $(id);
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { set(b.dataset.v); update(); }));
  return () => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(get()))));
}
let syncSegs = [];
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
  syncSegs = [
    segInit('measureSeg', () => S.measure, v => { S.measure = v; }),
    segInit('apSeg', () => S.ap, v => { S.ap = +v; })
  ];
  $('reset').addEventListener('click', () => { S = DEFAULT(); $('colorSel').value = S.colorBy; unpin(); update(); });
  $('themeBtn').addEventListener('click', () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; applyTheme(); update(); });
  $('storyBtn').addEventListener('click', () => story ? endStory() : startStory());
  $('play').addEventListener('click', togglePlay);
  $('tableBtn').addEventListener('click', openTable);
  $('csvBtn').addEventListener('click', downloadCsv);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (pinned != null) unpin(); else if (story) endStory(); else if (S.d0 !== 0 || S.d1 !== NDAY - 1) { S.d0 = 0; S.d1 = NDAY - 1; update(); }
  });
}
function refreshOptions() {
  CONFIG.dims.forEach(d => {
    const c = new Array(D.dict[d.key].length).fill(0); let tot = 0;
    scan(d.key, i => { c[D.dims[d.key][i]] += val(i); tot += val(i); });
    const has = new Set(); scan(d.key, i => has.add(D.dims[d.key][i]));
    const sel = document.querySelector(`#f_${d.key} select`);
    sel.innerHTML = '';
    sel.add(new Option(`${d.all} (${fmt(tot)})`, -1));
    d3.range(c.length).filter(k => has.has(k) || k === S.f[d.key]).sort((a, b) => c[b] - c[a])
      .forEach(k => sel.add(new Option(`${D.dict[d.key][k]} (${fmt(c[k])})`, k)));
    sel.value = S.f[d.key];
    $('f_' + d.key).classList.toggle('on', S.f[d.key] >= 0);
  });
  $('reset').classList.toggle('on', CONFIG.dims.some(d => S.f[d.key] >= 0) || S.d0 !== 0 || S.d1 !== NDAY - 1);
  $('colorSel').value = S.colorBy;
  syncSegs.forEach(f => f());
}
function applyTheme() { document.documentElement.dataset.theme = S.theme; applyPalette(); $('themeBtn').textContent = S.theme === 'dark' ? '☀ Light' : '☾ Dark'; }
function update() { renderAll(); writeUrl(); }

// ---------- render ----------
function renderAll() { refreshOptions(); renderKpis(); renderLegend(); renderBoard(); renderDock(); renderAgg(); renderBy(); renderSlope(); renderAirports(); if (pinned != null) showCard(pinned); }

function totalsIn(a, b) { const t = D.totals, s = k => d3.sum(t[k].slice(a, b + 1)); return { canc: s('canc'), cancUS: s('cancUS'), delays: s('delays'), delaysUS: s('delaysUS') }; }

function renderKpis() {
  let canc = 0, dl = 0, est = 0, nRow = 0, last = -1; const air = new Set();
  scan(null, i => { canc += D.canc[i]; dl += D.dl[i]; est += D.est[i]; air.add(D.dims.airline[i]); nRow++; last = i; });
  // one airline-day: show the source's own percentages; otherwise estimate from flights scheduled (rounded, it is an estimate)
  const shC = nRow === 1 ? D.pc[last] : est ? canc / est * 100 : NaN, shD = nRow === 1 ? D.pd[last] : est ? dl / est * 100 : NaN;
  const base = nRow === 1 ? 'As reported for this airline and day' : `Of roughly ${fmt(est < 10000 ? Math.round(est / 100) * 100 : Math.round(est / 1000) * 1000)} flights scheduled`;
  const tw = totalsIn(S.d0, S.d1), nAir = new Set(); for (let i = 0; i < D.n; i++) if (D.day[i] >= S.d0 && D.day[i] <= S.d1) nAir.add(D.dims.airline[i]);
  const kp = [[fmt(canc), 'Flights cancelled', `All airlines: ${fmt(tw.canc)} worldwide · ${fmt(tw.cancUS)} US`],
    [fmt(dl), 'Flights delayed', `All airlines: ${fmt(tw.delays)} worldwide · ${fmt(tw.delaysUS)} US`],
    [isNaN(shC) ? '–' : pct(shC), 'Share cancelled', base],
    [isNaN(shD) ? '–' : pct(shD), 'Share delayed', base],
    [fmt(air.size), air.size === 1 ? 'Airline listed' : 'Airlines listed', `Of ${fmt(nAir.size)} in the record these days`]];
  const host = $('kpis');
  if (!host.children.length) host.innerHTML = `<div class="khead"><span class="ktitle"><span class="bplane" aria-hidden="true">✈</span>Flight status · summary</span><span class="kscope" id="kScope"></span><b class="kclock" id="kClock"></b></div>`
    + `<div class="kcells">${kp.map(() => '<div class="kpi"><div class="l"></div><div class="v"></div><div class="s"></div></div>').join('')}</div>`;
  $('kClock').textContent = dayRange();
  $('kScope').textContent = 'Airlines on the board · ' + (S.f.region >= 0 ? D.dict.region[S.f.region] : 'worldwide');
  [...host.querySelectorAll('.kpi')].forEach((c, k) => {
    const [v, l, sub] = kp[k], t = padL(v, 6), vEl = c.querySelector('.v');
    c.querySelector('.l').textContent = l; c.querySelector('.s').textContent = sub;
    if (vEl.dataset.t === t) return;
    vEl.dataset.t = t;
    const old = vEl.dataset.o || ' '.repeat(t.length);
    vEl.dataset.o = t;
    vEl.innerHTML = [...t].map((ch, q) => tile(ch, old[q] || ' ')).join('');
    vEl.setAttribute('aria-label', v);
    flipTiles([[...vEl.querySelectorAll('i.f')]], 'kpi' + k);
  });
  const t = totalsIn(S.d0, S.d1), filtered = CONFIG.dims.some(d => S.f[d.key] >= 0);
  let listed = 0; for (let i = 0; i < D.n; i++) if (D.day[i] >= S.d0 && D.day[i] <= S.d1) listed += D.canc[i];
  let s = `Worldwide, <b>${fmt(t.canc)}</b> flights were cancelled and <b>${fmt(t.delays)}</b> ran late ${S.d0 === S.d1 ? 'on' : 'from'} ${dayRange()}. `
    + `<b>${pct(t.cancUS / t.canc * 100)}</b> of the cancellations were flights in, into or out of the United States.`;
  if (!canc && !dl) s += ' No airline in the record matches these filters.';
  else if (filtered) {
    const by = d3.rollups(filteredRows(), v => d3.sum(v, val), i => D.dims.airline[i]).sort((a, b) => b[1] - a[1]);
    s += ` Under your filters, <b>${fmt(canc)}</b> flights never left, ${by.length ? `most of all with <b>${D.dict.airline[by[0][0]]}</b> (${fmt(by[0][1])} ${M().noun})` : ''}.`;
  } else s += ` The airlines listed here account for ${pct(listed / t.canc * 100)} of those cancellations.`;
  $('insight').innerHTML = s;
}

function renderLegend() {
  const key = S.colorBy, c = new Array(D.dict[key].length).fill(0);
  scan(null, i => { c[D.dims[key][i]] += val(i); });
  const L = $('legend'); L.innerHTML = '';
  ORDER[key].filter(k => c[k] > 0).forEach(k => {
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<span class="sw" style="background:${colorOfKey(k)}"></span>${D.dict[key][k]} <span class="rl">${fmt(c[k])}</span>`;
    if (S.f[key] >= 0 && S.f[key] !== k) b.classList.add('off');
    b.onmouseenter = () => highlight(i => D.dims[key][i] === k);
    b.onmouseleave = () => highlight(storyHL);
    b.onclick = () => { S.f[key] = S.f[key] === k ? -1 : k; update(); };
    L.appendChild(b);
  });
}

// ---------- HERO ----------
// ---------- DEPARTURES BOARD: split-flap rows for the chosen days ----------
const REG_CODE = ['USA', 'CAN', 'LAT', 'EUR', 'ASP', 'MEA'];
let boardTimer = null, boardPage = 0, boardSig = '';
// Split-flap engine: each tile has a static top and bottom half plus two flaps. A step folds the top flap
// down (showing the next letter behind it), then drops the bottom flap into place, like a Solari board.
const DRUM = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,%'-/&·";
const escC = c => c === '&' ? '&amp;' : c === "'" ? '&#39;' : c === '"' ? '&quot;' : c;
function tile(to, from = ' ', cls = '', style = '') {
  const f = from === ' ' ? '' : escC(from);
  return `<i class="f${cls ? ' ' + cls : ''}"${style} data-c="${escC(to)}" data-f="${escC(from)}"><b class="h t"><s>${f}</s></b><b class="h b"><s>${f}</s></b><b class="h ft"><s>${f}</s></b><b class="h fb"><s>${f}</s></b></i>`;
}
function drumPath(from, to) {
  if (from === to) return [];
  const a = DRUM.indexOf(from), b = DRUM.indexOf(to);
  if (a < 0 || b < 0) return [to];
  const seq = []; for (let k = (a + 1) % DRUM.length; ; k = (k + 1) % DRUM.length) { seq.push(DRUM[k]); if (k === b) break; }
  return seq.slice(-6);                         // real drums spin through every card; cap it so a page settles in under a second
}
const flapRuns = {};
function flipTiles(rows, key) {                   // rows: arrays of .f elements; stagger left to right, top to bottom
  cancelAnimationFrame(flapRuns[key]);
  const STEP = 120, t0 = performance.now(), jobs = [];
  const put = (el, sel, c) => { el.querySelector(sel).firstChild.textContent = c === ' ' ? '' : c; };
  const setAll = (el, c) => ['.t', '.b', '.ft', '.fb'].forEach(q => put(el, q, c));
  rows.forEach((row, r) => row.forEach((el, k) => {
    const to = el.dataset.c || ' ', from = el.dataset.f || ' ';
    if (reduced) { setAll(el, to); return; }
    const q = drumPath(from, to);
    if (q.length) jobs.push({ el, q, cur: from, t: t0 + r * 45 + k * 14 });
    else setAll(el, to);
  }));
  if (!jobs.length) return;
  const tick = now => {
    let live = 0;
    for (const j of jobs) {
      if (!j.q && now >= j.t) continue;
      live++;
      if (now < j.t) continue;
      if (!j.q.length) { setAll(j.el, j.cur); j.q = null; continue; }
      const nxt = j.q.shift(), el = j.el;
      put(el, '.b', j.cur); put(el, '.ft', j.cur); put(el, '.t', nxt); put(el, '.fb', nxt);
      el.querySelector('.ft').animate([{ transform: 'rotateX(0deg)', filter: 'brightness(1)' }, { transform: 'rotateX(-90deg)', filter: 'brightness(.55)' }], { duration: STEP / 2, easing: 'ease-in', fill: 'forwards' });
      el.querySelector('.fb').animate([{ transform: 'rotateX(90deg)', filter: 'brightness(1.5)' }, { transform: 'rotateX(0deg)', filter: 'brightness(1)' }], { duration: STEP / 2, delay: STEP / 2, easing: 'cubic-bezier(.3,1.4,.6,1)', fill: 'both' });
      j.cur = nxt; j.t = now + STEP;
    }
    if (live) flapRuns[key] = requestAnimationFrame(tick);
  };
  flapRuns[key] = requestAnimationFrame(tick);
}
function stopBoard() { clearInterval(boardTimer); boardTimer = null; }
const up = t => String(t).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9%&·'\-\/ .,]/g, '');
const padR = (t, n) => { t = up(t); return t.length > n ? t.slice(0, n - 1) + '.' : t.padEnd(n); };
const padL = (t, n) => up(t).padStart(n).slice(-n);
function boardRows() {
  const mc = S.measure === 'canc', rows = [];
  if (S.board === 'air') {
    scan(null, i => { const v = val(i); if (v > 0) rows.push({ i, day: D.day[i], name: airName(i), reg: D.dims.region[i], v, sh: share(i), other: mc ? D.dl[i] : D.canc[i] }); });
  } else {
    const A = D.ap, kind = S.board === 'dep' ? 0 : 1;
    for (let j = 0; j < A.n; j++) {
      if (A.kind[j] !== kind || A.day[j] < S.d0 || A.day[j] > S.d1) continue;
      if (S.f.region >= 0 && A.region[j] !== S.f.region) continue;
      const v = mc ? A.canc[j] : A.dl[j]; if (!v) continue;
      const nm = A.dict.name[A.name[j]], code = nm.slice(-4, -1);
      rows.push({ j, day: A.day[j], name: nm.replace(/\s*\([A-Z]{3}\)$/, ''), code, reg: A.region[j], v, sh: mc ? A.pc[j] : A.pd[j], other: mc ? A.dl[j] : A.canc[j] });
    }
  }
  return rows.sort((a, b) => b.v - a.v || a.day - b.day);
}
function renderBoard() {
  const el = $('hero');
  d3.select(el).selectAll('svg').remove();
  const bz = parseFloat(getComputedStyle(el).getPropertyValue('--bz')) || 0, W = el.clientWidth - 2 * bz, H = el.clientHeight - 2 * bz, air = S.board === 'air', mc = S.measure === 'canc';
  el.setAttribute('aria-label', `Departures board: ${air ? 'airlines' : S.board === 'dep' ? 'departing airports' : 'arriving airports'} by ${mc ? 'cancelled' : 'delayed'} flights, ${dayRange()}.`);
  const status = mc ? 'CANCELLED' : 'DELAYED';
  const narrow = W < 900;
  // columns: [header, width in chars, align, value]
  const cols = air
    ? [['DAY', 6, 'l', r => D.dayLabel[r.day].slice(0, 6)], ['AIRLINE', narrow ? 16 : 22, 'l', r => r.name], ...(narrow ? [] : [['FROM', 3, 'l', r => REG_CODE[r.reg]]]),
       ['FLIGHTS', 5, 'r', r => fmt(r.v)], ['SHARE', 4, 'r', r => r.sh + '%'], ...(narrow ? [] : [[mc ? 'LATE' : 'CANC', 5, 'r', r => fmt(r.other)]]), ['STATUS', 9, 'l', () => status]]
    : [['DAY', 6, 'l', r => D.dayLabel[r.day].slice(0, 6)], ['CODE', 3, 'l', r => r.code], ['AIRPORT', narrow ? 14 : 20, 'l', r => r.name],
       ['FLIGHTS', 5, 'r', r => fmt(r.v)], ...(narrow ? [] : [['SHARE', 4, 'r', r => r.sh + '%'], [mc ? 'LATE' : 'CANC', 5, 'r', r => fmt(r.other)]]), ['STATUS', 9, 'l', () => status]];
  const chars = d3.sum(cols, c => c[1]) + cols.length - 1;
  const cw = Math.max(9, Math.min(26, (W - 90) / (chars + 1))), ch = Math.round(cw * 1.42), rowH = ch + 8;
  const per = Math.max(3, Math.floor((H - 112) / rowH));
  const rows = boardRows(), pages = Math.max(1, Math.ceil(rows.length / per));
  const sig = [S.d0, S.d1, S.board, S.measure, ...CONFIG.dims.map(d => S.f[d.key]), per].join('|');
  if (sig !== boardSig) { boardPage = 0; boardSig = sig; }
  boardPage = Math.min(boardPage, pages - 1);
  let b = d3.select(el).select('div.board');
  if (b.empty()) {
    b = d3.select(el).append('div').attr('class', 'board');
    b.html(`<div class="bhead"><div class="btitle"><span class="bplane" aria-hidden="true">✈</span><b id="bTitle"></b></div>
      <div class="seg mini" id="boardSeg" role="group" aria-label="Board"><button type="button" data-v="air">Airlines</button><button type="button" data-v="dep">Departing airports</button><button type="button" data-v="arr">Arriving airports</button></div>
      <div class="bclock" id="bClock"></div></div><div class="brows" id="bRows" role="table"></div>
      <div class="bfoot"><button type="button" class="bnav" id="bPrev" aria-label="Previous page">‹</button><span id="bPage"></span><button type="button" class="bnav" id="bNext" aria-label="Next page">›</button><span class="bnote" id="bNote"></span></div>`);
    b.selectAll('#boardSeg button').on('click', function () { S.board = this.dataset.v; update(); });
    b.select('#bPrev').on('click', () => { boardPage = (boardPage - 1 + pagesNow()) % pagesNow(); drawPage(true); restartBoard(); });
    b.select('#bNext').on('click', () => { boardPage = (boardPage + 1) % pagesNow(); drawPage(true); restartBoard(); });
    b.on('pointerenter', () => { clearInterval(boardTimer); boardTimer = null; }).on('pointerleave', restartBoard);
  }
  b.style('--cw', cw.toFixed(1) + 'px').style('--ch', ch + 'px').style('--rh', rowH + 'px');
  b.selectAll('#boardSeg button').attr('aria-pressed', function () { return String(this.dataset.v === S.board); });
  $('bTitle').textContent = `${air ? 'Departures' : S.board === 'dep' ? 'Departing from' : 'Arriving at'} · ${mc ? 'cancelled' : 'delayed'} flights`;
  $('bClock').textContent = dayRange();
  $('bNote').textContent = air ? 'One row per airline per day, most first. Hover to pause.' : 'One row per airport per day, most first. Airline filters don’t apply. Hover to pause.';
  const pagesNow = () => Math.max(1, Math.ceil(boardRows().length / per));
  let prev = [];   // letters showing before this page, by row and position, so tiles flip from what was there
  function cellsHtml(txt, n, al, cls, color, row, at) {
    const t = al === 'r' ? padL(txt, n) : padR(txt, n), st = color ? ` style="color:${color}"` : '';
    return [...t].map((c, q) => tile(c, (prev[row] || '')[at + q] || ' ', cls, st)).join('');
  }
  function drawPage(flip) {
    const list = boardRows(), slice = list.slice(boardPage * per, boardPage * per + per);
    // header words say exactly what each number is (the counts are cancelled or late flights, never all flights)
    const HL = { FLIGHTS: mc ? 'CANCELLED' : 'LATE', SHARE: mc ? '% CANC.' : '% LATE', LATE: 'LATE', CANC: 'CANCELLED' };
    const head = `<div class="brow bh" role="row">${cols.map(c => `<span class="bc" role="columnheader" title="${c[0] === 'SHARE' ? 'Share of the day’s flights' : ''}" style="width:calc(${c[1]} * var(--cw))">${HL[c[0]] || c[0]}</span>`).join('')}</div>`;
    prev = flip ? [...document.querySelectorAll('#bRows .brow:not(.bh)')].map(row => [...row.querySelectorAll('i.f')].map(c => c.dataset.c || ' ').join('')) : [];
    const offs = cols.reduce((a, c) => { a.push((a.at(-1) || 0) + (a.length ? cols[a.length - 1][1] : 0)); return a; }, []);
    const body = slice.map((r, k) => `<div class="brow${r.i != null ? ' clk' : ''}" role="row" data-k="${k}" aria-label="${escC(cols.map(c => c[3](r)).join(', '))}">${cols.map((c, ci) => `<span class="bc" role="cell" style="width:calc(${c[1]} * var(--cw))">${cellsHtml(c[3](r), c[1], c[2], c[0] === 'STATUS' ? 'st' : c[0] === 'FLIGHTS' ? 'num' : '', c[0] === 'AIRLINE' ? boardShade(r.i) : null, k, offs[ci])}</span>`).join('')}</div>`).join('');
    const empty = list.length ? '' : `<div class="bempty">${air ? 'No airline in the record matches these filters' : 'No airport in the record matches these filters'}</div>`;
    $('bRows').innerHTML = head + body + empty;
    $('bPage').textContent = list.length ? `Page ${boardPage + 1} of ${Math.max(1, Math.ceil(list.length / per))} · ${fmt(list.length)} rows` : '';
    d3.select('#bRows').selectAll('div.brow:not(.bh)').each(function () {
      const r = slice[+this.dataset.k]; if (!r) return;
      const row = d3.select(this);
      row.on('pointerenter', e => showTip(e, r.i != null ? cardHtml(r.i) : apTip(r.j)))
        .on('pointermove', moveTip).on('pointerleave', hideTip);
      if (r.i != null) { row.datum(r.i).classed('mark', true).on('click', e => { e.stopPropagation(); pin(r.i); }); }
    });
    highlight(storyHL);
    flipAll();
  }
  function flipAll() { flipTiles([...document.querySelectorAll('#bRows .brow:not(.bh)')].map(row => [...row.querySelectorAll('i.f')]), 'board'); }
  function restartBoard() {
    clearInterval(boardTimer); boardTimer = null;
    if (pagesNow() > 1 && !reduced && !story) boardTimer = setInterval(() => { boardPage = (boardPage + 1) % pagesNow(); drawPage(true); }, 7000);
  }
  drawPage(true); restartBoard();
  $('heroNote').textContent = `Each row is one ${air ? 'airline' : 'airport'} on one day, with how many of its flights were ${mc ? 'cancelled' : 'delayed'} and what share of its flights that was. Pages turn every few seconds; hover to hold one.`;
}

function cardHtml(i) {
  const cat = k => D.dict[k][D.dims[k][i]];
  return `<div class="tt">${airName(i)}</div><div class="meta">${D.dayLabel[D.day[i]]} · ${cat('region')} · ${cat('type')}</div><table>
    <tr><td>Flights cancelled</td><td class="n">${fmt(D.canc[i])}</td><td class="n">${D.pc[i]}%</td></tr>
    <tr><td>Flights delayed</td><td class="n">${fmt(D.dl[i])}</td><td class="n">${D.pd[i]}%</td></tr>
    <tr><td>Flights that day, about</td><td class="n">${fmt(D.est[i])}</td><td></td></tr></table>`
    + miniSplit(D.canc[i], D.dl[i], D.est[i], 'Its flights that day', [D.pc[i], D.pd[i]])
    + miniBars(d3.range(NDAY).map(d => { const k = (D.airDay[D.dims.airline[i]] || [])[d]; return k == null ? null : D[M().col][k]; }), D.day[i],
      `${M().label} flights, day by day`);
}
function apTip(j) {
  const A = D.ap, nm = A.dict.name[A.name[j]], kind = A.kind[j], days = D.apDay[kind][A.name[j]] || [], other = D.apDay[1 - kind][A.name[j]] || [];
  const mc = S.measure === 'canc', col = mc ? 'canc' : 'dl';
  return `<div class="tt">${nm}</div><div class="meta">${D.dayLabel[A.day[j]]} · ${kind ? 'arriving' : 'departing'} · ${D.dict.region[A.region[j]]}</div><table>
    <tr><td>Flights cancelled</td><td class="n">${fmt(A.canc[j])}</td><td class="n">${A.pc[j]}%</td></tr>
    <tr><td>Flights delayed</td><td class="n">${fmt(A.dl[j])}</td><td class="n">${A.pd[j]}%</td></tr></table>`
    + miniSplit(A.canc[j], A.dl[j], A.pc[j] ? A.canc[j] / (A.pc[j] / 100) : A.pd[j] ? A.dl[j] / (A.pd[j] / 100) : A.canc[j] + A.dl[j], 'Its flights that day', [A.pc[j], A.pd[j]])
    + miniBars(d3.range(NDAY).map(d => days[d] == null ? null : A[col][days[d]]), A.day[j], `${mc ? 'Cancelled' : 'Delayed'}, ${kind ? 'arriving' : 'departing'} (bars) and ${kind ? 'departing' : 'arriving'} (outline)`,
      d3.range(NDAY).map(d => other[d] == null ? null : A[col][other[d]]));
}

// ---------- tooltip mini charts ----------
function miniBars(vals, cur, title, ghost) {
  const W = 220, H = 58, bw = 38, gap = (W - bw * NDAY) / (NDAY - 1), mx = d3.max([...vals, ...(ghost || [])], v => v || 0) || 1, y = v => (v / mx) * (H - 16);
  let g = '';
  d3.range(NDAY).forEach(k => {
    const x = k * (bw + gap), v = vals[k], on = k === cur || (cur == null && k >= S.d0 && k <= S.d1);
    if (ghost && ghost[k] != null) g += `<rect x="${x + 0.5}" y="${H - y(ghost[k])}" width="${bw - 1}" height="${y(ghost[k])}" rx="2" style="fill:none;stroke:var(--text-3)" stroke-dasharray="2 2"/>`;
    if (v == null) g += `<text x="${x + bw / 2}" y="${H - 4}" text-anchor="middle" style="fill:var(--text-3)">–</text>`;
    else g += `<rect x="${x + 6}" y="${H - y(v)}" width="${bw - 12}" height="${Math.max(1, y(v))}" rx="2" style="fill:${on ? 'var(--accent)' : 'var(--text-3)'};opacity:${on ? 1 : 0.55}"/><text x="${x + bw / 2}" y="${H - y(v) - 3}" text-anchor="middle" style="fill:var(--text)">${v >= 10000 ? d3.format('.3~s')(v) : fmt(v)}</text>`;
    g += `<text x="${x + bw / 2}" y="${H + 12}" text-anchor="middle" style="fill:${on ? 'var(--text)' : 'var(--text-3)'}">${D.dayLabel[k].slice(0, 3)}</text>`;
  });
  return `<div class="mt">${title}</div><svg class="mini" width="${W}" height="${H + 16}" viewBox="0 0 ${W} ${H + 16}">${g}</svg>`;
}
function miniSplit(c, d, total, title, src) {   // src: [% cancelled, % late] as reported, so labels match the source exactly
  if (src) { c = src[0]; d = src[1]; total = Math.max(100, c + d); }
  total = Math.max(total, c + d) || 1;
  const parts = [[c, 'Cancelled', 'var(--accent)'], [d, 'Late', 'color-mix(in srgb, var(--accent) 45%, transparent)'], [total - c - d, 'On time', 'var(--line)']];
  return `<div class="mt">${title}</div><div class="split">${parts.map(([v, , col]) => `<span style="width:${(v / total * 100).toFixed(1)}%;background:${col}"></span>`).join('')}</div>
    <div class="splitl">${parts.map(([v, l, col]) => `<span><i style="background:${col}"></i>${l} ${Math.round(v / total * 100)}%</span>`).join('')}</div>`;
}
function miniList(rows, title) {
  const mx = d3.max(rows, r => r[1]) || 1;
  return `<div class="mt">${title}</div>${rows.map(([l, v]) => `<div class="ml"><span class="mll">${l}</span><span class="mlb"><i style="width:${(v / mx * 100).toFixed(1)}%"></i></span><span class="mlv">${fmt(v)}</span></div>`).join('')}`;
}
function pin(i) { pinned = i; showCard(i); }
function showCard(i) { const c = $('card'); c.innerHTML = cardHtml(i) + '<button class="linkbtn x" type="button" aria-label="Close">✕</button>'; c.hidden = false; c.querySelector('.x').onclick = unpin; }
function unpin() { pinned = null; $('card').hidden = true; }
function highlight(fn) {
  const sel = d3.select('#hero').selectAll('.mark');
  sel.classed('dim', fn ? d => !fn(typeof d === 'object' ? d.i : d) : false);
  d3.select('#hero').selectAll('line.trail').classed('dim', fn ? d => !fn(d.b) : false);
}

// ---------- dock: day brush over per-day sparkline ----------
function renderDock() {
  const el = $('timeline'), W = el.clientWidth, H = el.clientHeight;
  const cnt = new Array(NDAY).fill(0); scan('day', i => { cnt[D.day[i]] += val(i); });
  const x = d3.scaleBand().domain(d3.range(NDAY)).range([4, W - 4]).paddingInner(0.12);
  const y = d3.scaleLinear().domain([0, d3.max(cnt) || 1]).range([H - 4, 6]);
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`);
  svg.selectAll('rect.b').data(cnt).join('rect').attr('class', 'b')
    .attr('x', (d, k) => x(k)).attr('width', x.bandwidth()).attr('y', d => y(d)).attr('height', d => H - 4 - y(d)).attr('rx', 2)
    .attr('fill', (d, k) => k >= S.d0 && k <= S.d1 ? 'var(--text-3)' : 'var(--line)');
  svg.selectAll('text.dl').data(D.dayLabel).join('text').attr('class', 'dl').attr('x', (d, k) => x(k) + 6).attr('y', 14).text((d, k) => `${d.slice(0, 3)} ${d.split(' ')[1]} · ${fmt(cnt[k])}`);
  const toDay = px => Math.max(0, Math.min(NDAY - 1, Math.floor((px - 4) / x.step())));
  const brush = d3.brushX().extent([[0, 0], [W, H]]).on('end', e => {
    if (!e.sourceEvent) return;
    if (!e.selection) {
      const k = toDay(d3.pointer(e.sourceEvent, svg.node())[0]);
      if (S.d0 === k && S.d1 === k) { S.d0 = 0; S.d1 = NDAY - 1; } else { S.d0 = S.d1 = k; }
    } else { S.d0 = toDay(e.selection[0] + x.step() * 0.35); S.d1 = Math.max(S.d0, toDay(e.selection[1] - x.step() * 0.35)); }
    update();
  });
  const bg = svg.selectAll('g.brush').data([0]).join('g').attr('class', 'brush').call(brush);
  bg.call(brush.move, [x(S.d0) - 2, x(S.d1) + x.bandwidth() + 2]);
  bg.on('dblclick', () => { S.d0 = 0; S.d1 = NDAY - 1; update(); });
  bg.on('pointermove.tip', e => {
    const k = toDay(d3.pointer(e, svg.node())[0]), t = D.totals;
    const top = []; scan('day', i => { if (D.day[i] === k) top.push(i); });
    top.sort((a, b) => val(b) - val(a));
    showTip(e, `<div class="tt">${D.dayLabel[k]}</div><div class="meta">Worldwide: ${fmt(t.canc[k])} cancelled · ${fmt(t.delays[k])} late</div>`
      + miniSplit(t.cancUS[k], 0, t.canc[k], 'Cancellations in, into or out of the US').replace('>Late 0%<', '>Elsewhere ' + Math.round((1 - t.cancUS[k] / t.canc[k]) * 100) + '%<').replace(/Cancelled (\d+%)/, 'US $1').replace(/<span><i[^>]*><\/i>On time \d+%<\/span>/, '')
      + (top.length ? miniList(top.slice(0, 5).map(i => [airName(i), val(i)]), `Most ${M().noun} that day`) : '') + '<div class="meta">Click to show this day, drag for several.</div>');
  }).on('pointerleave.tip', hideTip);
  $('yearText').textContent = dayRange();
}

// ---------- understanding ----------
function renderAgg() {
  const el = $('aggChart'), W = el.clientWidth || 500, H = 230, t = D.totals, p = pal();
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.selectAll('*').remove();
  const half = (W - 24) / 2;
  [['delays', 'delaysUS', 'Ran late'], ['canc', 'cancUS', 'Cancelled']].forEach(([k, ku, title], c) => {
    const g = svg.append('g').attr('transform', `translate(${c * (half + 24)},0)`);
    const x = d3.scaleBand().domain(d3.range(NDAY)).range([0, half]).padding(0.22);
    const y = d3.scaleLinear().domain([0, d3.max(t[k])]).range([H - 40, 54]);
    g.append('text').attr('class', 'bold').attr('y', 12).text(title);
    g.append('text').attr('y', 26).text(`${fmt(d3.sum(t[k]))} over four days`);
    d3.range(NDAY).forEach(d => {
      const on = d >= S.d0 && d <= S.d1, us = t[ku][d], all = t[k][d];
      const b = g.append('g').attr('opacity', on ? 1 : 0.35).style('cursor', 'pointer').on('click', () => { S.d0 = S.d1 = d; update(); })
        .on('pointerenter', e => showTip(e, `<div class="tt">${D.dayLabel[d]} · ${title.toLowerCase()}</div><table><tr><td>US flights</td><td class="n">${fmt(us)}</td></tr><tr><td>Elsewhere</td><td class="n">${fmt(all - us)}</td></tr><tr><td>All</td><td class="n">${fmt(all)}</td></tr></table><div class="mt">US share</div><div class="split"><span style="width:${(us / all * 100).toFixed(1)}%;background:var(--accent)"></span></div><div class="splitl"><span>${Math.round(us / all * 100)}% US flights</span></div>`))
        .on('pointermove', moveTip).on('pointerleave', hideTip);
      b.append('rect').attr('x', x(d)).attr('width', x.bandwidth()).attr('y', y(all)).attr('height', y(us) - y(all)).attr('fill', p[3]).attr('rx', 2);
      b.append('rect').attr('x', x(d)).attr('width', x.bandwidth()).attr('y', y(us)).attr('height', y(0) - y(us)).attr('fill', p[0]).attr('rx', 2);
      b.append('text').attr('x', x(d) + x.bandwidth() / 2).attr('y', y(all) - 5).attr('text-anchor', 'middle').attr('class', 'bold').text(fmt(all));
      b.append('text').attr('x', x(d) + x.bandwidth() / 2).attr('y', H - 24).attr('text-anchor', 'middle').text(D.dayLabel[d].slice(0, 3));
    });
  });
  svg.append('g').attr('transform', `translate(0,${H - 6})`).call(g => {
    g.append('rect').attr('width', 9).attr('height', 9).attr('y', -9).attr('rx', 2).attr('fill', p[0]);
    g.append('text').attr('x', 14).text('In, into or out of the US');
    g.append('rect').attr('x', 160).attr('width', 9).attr('height', 9).attr('y', -9).attr('rx', 2).attr('fill', p[3]);
    g.append('text').attr('x', 174).text('Everywhere else');
  });
}

function renderBy() {
  const ev = new Map(), est = new Map(), one = new Map();   // one: the row index when an airline has a single row, so its share matches the source
  scan('airline', i => { const a = D.dims.airline[i]; ev.set(a, (ev.get(a) || 0) + val(i)); est.set(a, (est.get(a) || 0) + D.est[i]); one.set(a, one.has(a) ? -1 : i); });
  const rows = [...ev].filter(d => d[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 10).map(d => d[0]);
  const el = $('byChart'), W = el.clientWidth || 500, rh = 24, lw = Math.min(150, W * 0.3), H = rows.length * rh + 22, half = (W - lw - 50) / 2;
  if (!rows.length) { el.innerHTML = '<div class="empty">No airline in the record matches these filters.</div>'; return; }
  const a = d3.scaleLinear().domain([0, d3.max(rows, k => ev.get(k))]).range([0, half - 40]);
  const rate = k => one.get(k) >= 0 ? D[M().pct][one.get(k)] : ev.get(k) / est.get(k) * 100;
  const b = d3.scaleLinear().domain([0, d3.max(rows, rate)]).range([0, half - 34]);
  el.innerHTML = '';
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.append('text').attr('x', lw).attr('y', 11).attr('class', 'bold').text(M().label + ' flights');
  svg.append('text').attr('x', lw + half + 30).attr('y', 11).attr('class', 'bold').text(M().share);
  rows.forEach((k, r) => {
    const g = svg.append('g').attr('transform', `translate(0,${22 + r * rh})`).style('cursor', 'pointer').attr('opacity', S.f.airline >= 0 && S.f.airline !== k ? 0.4 : 1)
      .on('click', () => { S.f.airline = S.f.airline === k ? -1 : k; update(); })
      .on('pointerenter', e => { const dd = D.airDay[k] || []; showTip(e, `<div class="tt">${D.dict.airline[k]}</div><div class="meta">${D.dict.region[AIRCAT.region[k]]} · ${D.dict.type[AIRCAT.type[k]]}</div>`
        + miniBars(d3.range(NDAY).map(d => dd[d] == null ? null : D[M().col][dd[d]]), null, `${M().label} flights (bars) and delayed (outline)`.replace(S.measure === 'dl' ? 'delayed (outline)' : '@', S.measure === 'dl' ? 'cancelled (outline)' : '@'),
          d3.range(NDAY).map(d => dd[d] == null ? null : (S.measure === 'canc' ? D.dl : D.canc)[dd[d]]))
        + `<div class="meta">A dash: not among that day's 100 most-cancelled airlines. Click to filter.</div>`); })
      .on('pointermove', moveTip).on('pointerleave', hideTip);
    const nm = D.dict.airline[k];
    g.append('text').attr('y', rh / 2 + 4).text(nm.length > lw / 6.4 ? nm.slice(0, Math.floor(lw / 6.4) - 1) + '…' : nm);
    g.append('rect').attr('x', lw).attr('y', 5).attr('height', rh - 10).attr('rx', 4).attr('width', Math.max(1, a(ev.get(k)))).attr('fill', colorOfAirline(k));
    g.append('text').attr('x', lw + a(ev.get(k)) + 6).attr('y', rh / 2 + 4).text(fmt(ev.get(k)));
    const x0 = lw + half + 30;
    g.append('rect').attr('x', x0).attr('y', 5).attr('height', rh - 10).attr('rx', 4).attr('width', Math.max(1, b(rate(k)))).attr('fill', colorOfAirline(k)).attr('opacity', 0.75);
    g.append('text').attr('x', x0 + b(rate(k)) + 6).attr('y', rh / 2 + 4).text(pct(rate(k)));
  });
}

function renderSlope() {
  const el = $('slopeChart'), W = el.clientWidth || 500, H = 270, m = { t: 14, r: 150, b: 42, l: 40 };
  // ignore the airline filter when choosing lines, then emphasise the chosen airline
  const pool = new Map(); for (let i = 0; i < D.n; i++) if (CONFIG.dims.every(({ key }) => key === 'airline' || S.f[key] < 0 || D.dims[key][i] === S.f[key])) pool.set(D.dims.airline[i], (pool.get(D.dims.airline[i]) || 0) + D.est[i]);
  let top = [...pool].sort((a, b) => b[1] - a[1]).slice(0, 6).map(d => d[0]);
  if (S.f.airline >= 0 && !top.includes(S.f.airline)) top = [...top.slice(0, 5), S.f.airline];
  el.innerHTML = '';
  if (!top.length) { el.innerHTML = '<div class="empty">No airline in the record matches these filters.</div>'; return; }
  const series = top.map(a => ({ a, v: d3.range(NDAY).map(d => { for (let i = 0; i < D.n; i++) if (D.dims.airline[i] === a && D.day[i] === d) return D[M().pct][i]; return null; }) }));
  const x = d3.scalePoint().domain(d3.range(NDAY)).range([m.l, W - m.r]).padding(0.2);
  const y = d3.scaleLinear().domain([0, d3.max(series, s => d3.max(s.v)) || 1]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.append('g').attr('class', 'axis gridline').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(d => d + '%')).call(a => a.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickFormat(d => D.dayLabel[d].slice(0, 3))).call(a => a.select('.domain').remove());
  if (S.d0 !== 0 || S.d1 !== NDAY - 1) svg.append('rect').attr('x', x(S.d0) - 14).attr('width', x(S.d1) - x(S.d0) + 28).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'var(--zone)').attr('rx', 6);
  const line = d3.line().defined(d => d != null).x((d, k) => x(k)).y(d => y(d));
  const lab = [];
  series.forEach(s => {
    const emph = S.f.airline < 0 || S.f.airline === s.a, c = colorOfAirline(s.a);
    const g = svg.append('g').attr('class', 'sl').attr('opacity', emph ? 1 : 0.3).style('cursor', 'pointer')
      .on('pointerenter', function () { svg.selectAll('g.sl').attr('opacity', 0.15); d3.select(this).attr('opacity', 1); })
      .on('pointerleave', () => svg.selectAll('g.sl').attr('opacity', function () { return this.dataset.emph === '1' ? 1 : 0.3; }))
      .on('click', () => { S.f.airline = S.f.airline === s.a ? -1 : s.a; update(); });
    g.node().dataset.emph = emph ? '1' : '0';
    g.append('path').attr('d', line(s.v)).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 2);
    s.v.forEach((v, k) => { if (v != null) g.append('circle').attr('cx', x(k)).attr('cy', y(v)).attr('r', 3.2).attr('fill', c)
      .on('pointerenter', e => showTip(e, `<div class="tt">${D.dict.airline[s.a]}</div>${D.dayLabel[k]}: <b>${v}%</b> ${S.measure === 'canc' ? 'cancelled' : 'delayed'}`)).on('pointerleave', hideTip); });
    const lk = d3.range(NDAY).reverse().find(k => s.v[k] != null);
    if (lk != null) lab.push({ g, y: y(s.v[lk]), x: x(lk), txt: `${D.dict.airline[s.a]} ${s.v[lk]}%`, c });
  });
  lab.sort((a, b) => a.y - b.y).forEach((l, k, arr) => { if (k) l.y = Math.max(l.y, arr[k - 1].y + 13); });
  const over = lab.length ? lab[lab.length - 1].y - (H - m.b - 6) : 0;
  if (over > 0) lab.forEach(l => { l.y -= over; });
  lab.forEach((l, k, arr) => { if (k && l.y < arr[k - 1].y + 13) l.y = arr[k - 1].y + 13; });
  lab.forEach(l => l.g.append('text').attr('x', x(NDAY - 1) + 10).attr('y', l.y + 4).attr('class', 'bold').text(l.txt.length > 22 ? l.txt.slice(0, 20) + '…' : l.txt));
  svg.append('text').attr('x', m.l).attr('y', H - 4).text('A missing point: not among that day’s 100 airlines with the most cancellations.');
}

function renderAirports() {
  const A = D.ap, ev = new Map(), dl = new Map(), reg = new Map(), mc = S.measure === 'canc' ? A.canc : A.dl;
  for (let i = 0; i < A.n; i++) {
    if (A.kind[i] !== S.ap || A.day[i] < S.d0 || A.day[i] > S.d1) continue;
    if (S.f.region >= 0 && A.region[i] !== S.f.region) continue;
    const k = A.name[i]; ev.set(k, (ev.get(k) || 0) + mc[i]); dl.set(k, (dl.get(k) || 0) + (S.measure === 'canc' ? A.dl[i] : A.canc[i])); reg.set(k, A.region[i]);
  }
  const rows = [...ev].sort((a, b) => b[1] - a[1]).slice(0, 10).map(d => d[0]);
  const el = $('apChart'), W = el.clientWidth || 500, rh = 24, lw = Math.min(190, W * 0.36), H = rows.length * rh + 22, half = (W - lw - 50) / 2;
  if (!rows.length) { el.innerHTML = '<div class="empty">No airport in the record matches these filters.</div>'; return; }
  const a = d3.scaleLinear().domain([0, d3.max(rows, k => ev.get(k))]).range([0, half - 40]);
  const b = d3.scaleLinear().domain([0, d3.max(rows, k => dl.get(k)) || 1]).range([0, half - 40]);
  el.innerHTML = '';
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  const other = S.measure === 'canc' ? 'Delayed' : 'Cancelled';
  svg.append('text').attr('x', lw).attr('y', 11).attr('class', 'bold').text(M().label + ' flights');
  svg.append('text').attr('x', lw + half + 30).attr('y', 11).attr('class', 'bold').text(other);
  rows.forEach((k, r) => {
    const g = svg.append('g').attr('transform', `translate(0,${22 + r * rh})`)
      .on('pointerenter', e => { const dd = D.apDay[S.ap][k] || [], j = dd.filter(x => x != null).pop(); if (j != null) showTip(e, apTip(j)); })
      .on('pointermove', moveTip).on('pointerleave', hideTip);
    const nm = A.dict.name[k], mx = Math.floor(lw / 6.2);
    g.append('text').attr('y', rh / 2 + 4).text(nm.length > mx ? nm.slice(0, mx - 7) + '… ' + nm.slice(-5) : nm).append('title').text(nm);
    const c = shade('region', reg.get(k));
    g.append('rect').attr('x', lw).attr('y', 5).attr('height', rh - 10).attr('rx', 4).attr('width', Math.max(1, a(ev.get(k)))).attr('fill', c);
    g.append('text').attr('x', lw + a(ev.get(k)) + 6).attr('y', rh / 2 + 4).text(fmt(ev.get(k)));
    const x0 = lw + half + 30;
    g.append('rect').attr('x', x0).attr('y', 5).attr('height', rh - 10).attr('rx', 4).attr('width', Math.max(1, b(dl.get(k)))).attr('fill', c).attr('opacity', 0.55);
    g.append('text').attr('x', x0 + b(dl.get(k)) + 6).attr('y', rh / 2 + 4).text(fmt(dl.get(k)));
  });
}

// ---------- story + playback (one dock) ----------
let SCENES = [];
function buildScenes() {
  const t = D.totals, G = CONFIG.groundStopDay, us = i => D.dims.region[i] === 0;
  const fri = d3.range(D.n).filter(i => D.day[i] === G).sort((a, b) => D.canc[b] - D.canc[a]);
  const top3 = fri.slice(0, 3), friList = d3.sum(fri, i => D.canc[i]);
  const reg = d3.sum(fri.filter(i => D.dims.type[i] === 2), i => D.canc[i]);
  const big = fri.filter(i => D.dims.region[i] === 0 && D.dims.type[i] !== 2).slice(0, 4);
  const sat = d3.range(D.n).filter(i => D.day[i] === 3 && us(i)).sort((a, b) => D.dl[b] - D.dl[a])[0];
  const last = NDAY - 1;
  const lc = d => d3.sum(d3.range(D.n).filter(i => D.day[i] === d), i => D.canc[i]), ld = d => d3.sum(d3.range(D.n).filter(i => D.day[i] === d), i => D.dl[i]);
  const B = (d0, d1, measure = 'canc') => ({ d0, d1, measure, board: 'air' });
  return [
    { title: 'An ordinary Wednesday', body: `On Wednesday 11 November, <b>${fmt(t.canc[0])}</b> flights were cancelled around the world and <b>${fmt(t.delays[0])}</b> ran late. The airlines on this board account for ${fmt(lc(0))} of those cancellations and ${fmt(ld(0))} of the late flights. Only ${fmt(t.cancUS[0])} cancellations were flights in, into or out of the US.`,
      state: B(0, 0), hl: null, big: [fmt(t.canc[0]), 'flights cancelled worldwide'] },
    { title: 'Friday the 13th', body: `A fault in air traffic control equipment led the FAA to stop every US departure for more than four hours. <b>${fmt(t.canc[G])}</b> flights were cancelled worldwide (${fmt(lc(G))} of them by the airlines on this board), ${(t.canc[G] / t.canc[G - 1]).toFixed(1)}× Thursday, and <b>${pct(t.cancUS[G] / t.canc[G] * 100)}</b> of them were flights in, into or out of the US.`,
      state: B(G, G), hl: null, big: [fmt(t.canc[G]), `cancelled worldwide, ${(t.canc[G] / t.canc[G - 1]).toFixed(1)}× Thursday`] },
    { title: 'Who stayed on the ground', body: `${top3.map(i => `<b>${airName(i)}</b> ${fmt(D.canc[i])}`).join(', ')}. American cancelled about <b>${D.pc[top3[0]]}%</b> of its flights that day: every one a plane of people who didn’t leave.`,
      state: B(G, G), hl: i => top3.includes(i), big: [fmt(D.canc[top3[0]]), `${airName(top3[0])} flights cancelled`] },
    { title: 'The smaller planes behind them', body: `Regional and commuter airlines, many flying short routes for the big brands, cancelled <b>${fmt(reg)}</b> flights on Friday: <b>${pct(reg / friList * 100)}</b> of all listed cancellations. Their travellers often had the fewest other ways home.`,
      state: B(G, G), hl: i => D.dims.type[i] === 2, big: [fmt(reg), 'regional flights cancelled'] },
    { title: 'Saturday: late, not cancelled', body: `Cancellations fell to ${fmt(t.canc[3])}, but <b>${fmt(t.delays[3])}</b> flights ran late worldwide (${fmt(ld(3))} with the airlines on this board), the most of the four days, as planes and crews were still out of place. <b>${airName(sat)}</b> ran ${D.pd[sat]}% of its Saturday flights late.`,
      state: B(3, 3, 'dl'), hl: i => big.some(j => D.dims.airline[j] === D.dims.airline[i]), big: [fmt(t.delays[3]), 'flights late worldwide'] },
    { title: 'Now explore', body: 'Pick days in the dock, an airline or a region above, switch the board to airports, or press play. Hover any row or bar for its day-by-day picture.',
      state: B(0, last), hl: null, big: ['✈', 'your turn'] }
  ];
}
function startStory() { if (playing) togglePlay(); SCENES = buildScenes(); story = { k: 0 }; $('storyBtn').setAttribute('aria-pressed', 'true'); showScene(); }
function showScene() {
  const sc = SCENES[story.k], el = $('story');
  Object.assign(S, sc.state); storyHL = sc.hl; renderAll();
  el.innerHTML = `<div class="sbig"><b>${sc.big[0]}</b><span>${sc.big[1]}</span></div><div class="step"><span class="salert">${story.k === SCENES.length - 1 ? 'Now boarding' : 'Flight alert'}</span>Scene ${story.k + 1} of ${SCENES.length}</div><h3>${sc.title}</h3><p>${sc.body}</p>
    <div class="nav"><button class="primary" id="sNext" type="button">${story.k < SCENES.length - 1 ? 'Next' : 'Explore'}</button><button id="sSkip" type="button">Skip</button></div>
    <div class="bars">${SCENES.map((_, k) => `<i class="${k <= story.k ? 'done' : ''}"></i>`).join('')}</div>`;
  el.classList.add('on'); $('storyLabel').textContent = `Story ${story.k + 1}/${SCENES.length}`;
  $('sNext').onclick = () => { if (story.k < SCENES.length - 1) { story.k++; showScene(); } else endStory(); };
  $('sSkip').onclick = endStory;
}
function endStory() { story = null; storyHL = null; $('story').classList.remove('on'); $('storyBtn').setAttribute('aria-pressed', 'false'); $('storyLabel').textContent = 'Watch the story'; Object.assign(S, { d0: 0, d1: NDAY - 1, measure: 'canc' }); update(); }
function togglePlay() {
  if (playing) { clearInterval(playing); playing = null; $('play').textContent = '▶'; writeUrl(); return; }
  if (story) endStory();
  S.d0 = 0; S.d1 = 0; $('play').textContent = '❚❚'; renderAll();
  playing = setInterval(() => { if (S.d1 >= NDAY - 1) { togglePlay(); return; } S.d1++; renderAll(); }, 1500);
}

// ---------- table + CSV ----------
function filteredRows() { const r = []; scan(null, i => r.push(i)); return r; }
const HEAD = ['Date', 'Airline', 'Home region', 'Airline type', 'Cancelled', '% cancelled', 'Delayed', '% delayed', 'Flights (est.)'];
function rowVals(i) { return [D.days[D.day[i]], airName(i), D.dict.region[D.dims.region[i]], D.dict.type[D.dims.type[i]], D.canc[i], D.pc[i], D.dl[i], D.pd[i], D.est[i]]; }
function openTable() {
  const rows = filteredRows().sort((a, b) => D.day[a] - D.day[b] || val(b) - val(a));
  $('tableTitle').textContent = `${fmt(rows.length)} airline-days`;
  $('tableWrap').innerHTML = `<table><tr>${HEAD.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(i => `<tr>${rowVals(i).map(v => `<td>${typeof v === 'number' ? fmt(v) : v}</td>`).join('')}</tr>`).join('')}</table>`;
  $('tableDlg').showModal();
}
function downloadCsv() {
  const q = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
  const csv = [HEAD, ...filteredRows().map(rowVals)].map(r => r.map(q).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'flight-disruption-nov-2026.csv'; a.click();
}

// ---------- tooltip ----------
const tip = $('tip');
function showTip(e, html) { tip.innerHTML = html; tip.classList.add('on'); moveTip(e); }
function moveTip(e) { const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(innerWidth - w - 8, e.clientX + 14) + 'px'; tip.style.top = Math.min(innerHeight - h - 8, e.clientY + 14) + 'px'; }
function hideTip() { tip.classList.remove('on'); }

// ---------- URL state ----------
const dom = k => +D.days[k].slice(8);
function readUrl() {
  const p = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  if (p.get('days')) {
    const [a, b] = p.get('days').split(/[-–]/).map(v => D.days.findIndex((d, k) => dom(k) === +v || D.dayLabel[k].slice(0, 3).toLowerCase() === v.toLowerCase()));
    if (a >= 0) { S.d0 = a; S.d1 = b >= a ? b : a; }
  }
  CONFIG.dims.forEach(d => { const v = p.get(d.key); if (v != null) { const k = D.dict[d.key].findIndex(x => x.toLowerCase() === v.toLowerCase()); if (k >= 0) S.f[d.key] = k; } });
  if (CONFIG.dims.some(d => d.key === p.get('color'))) S.colorBy = p.get('color');
  if (['canc', 'dl'].includes(p.get('measure'))) S.measure = p.get('measure');
  if (p.get('airports') === 'arriving') S.ap = 1;
  if (['air', 'dep', 'arr'].includes(p.get('board'))) S.board = p.get('board');
  if (['dark', 'light'].includes(p.get('theme'))) S.theme = p.get('theme');
  if (p.get('hue') && !isNaN(+p.get('hue'))) HUE.h = +p.get('hue');
  if (p.get('chroma') && !isNaN(+p.get('chroma'))) HUE.c = +p.get('chroma');
  if (p.get('view') === 'hero') document.documentElement.classList.add('hero-only');
  if (p.get('bg') === 'transparent') document.documentElement.classList.add('bg-clear');
}
function writeUrl() {
  if (playing || story) return;
  const p = new URLSearchParams();
  if (S.d0 !== 0 || S.d1 !== NDAY - 1) p.set('days', S.d0 === S.d1 ? dom(S.d0) : `${dom(S.d0)}-${dom(S.d1)}`);
  CONFIG.dims.forEach(d => { if (S.f[d.key] >= 0) p.set(d.key, D.dict[d.key][S.f[d.key]]); });
  if (S.colorBy !== CONFIG.defaultColor) p.set('color', S.colorBy);
  if (S.measure !== 'canc') p.set('measure', S.measure);
  if (S.ap) p.set('airports', 'arriving');
  if (S.board !== 'air') p.set('board', S.board);
  if (S.theme !== 'dark') p.set('theme', S.theme);
  if (HUE.h !== CONFIG.hue.h) p.set('hue', HUE.h);
  if (HUE.c !== CONFIG.hue.c) p.set('chroma', HUE.c);
  try { history.replaceState(null, '', location.pathname + location.search + (p.toString() ? '#' + p : '')); } catch (e) { /* sandboxed iframe */ }
}
})();
