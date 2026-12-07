/* Makeover Monday week 49 (7 Dec 2026): When the Sky Went Quiet.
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
  title: 'When the Sky Went Quiet',
  subtitle: 'Four days of flights around the world, 11–14 November 2026. On Friday the 13th the US stopped every departure for more than four hours. Each plane here stands for flights that never left, and the travellers who didn’t get where they were going.',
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
function pal() { const m = HUE; return MONO_L[S.theme].map((l, i) => hclHex(m.h, m.c * (i === 0 || i === 5 ? 0.8 : 1), l)); }
function applyPalette() {
  const m = HUE, st = document.documentElement.style, dark = S.theme === 'dark';
  const acc = hclHex(m.h, m.c + 6, dark ? 62 : 48), zl = hclHex(m.h, m.c + 10, dark ? 70 : 42);
  st.setProperty('--accent', acc);
  st.setProperty('--on-accent', d3.hcl(acc).l > 58 ? '#0b0f15' : '#ffffff');
  st.setProperty('--zone-line', zl);
  st.setProperty('--zone', d3.color(zl).copy({ opacity: 0.08 }).formatRgb());
  st.setProperty('--glow', d3.color(acc).copy({ opacity: dark ? 0.16 : 0.1 }).formatRgb());
  st.setProperty('--flower-core', hclHex(m.h, 18, dark ? 97 : 98));
}

// ---------- state ----------
const fmt = d3.format(','), pct = v => Math.round(v) + '%';
const $ = id => document.getElementById(id);
let D, S, NDAY, ORDER = {}, AIRCAT = {}, story = null, storyHL = null, playing = null, pinned = null;
const DEFAULT = () => ({ d0: 0, d1: NDAY - 1, f: Object.fromEntries(CONFIG.dims.map(d => [d.key, -1])), colorBy: CONFIG.defaultColor,
  layout: 'wall', measure: 'canc', ap: 0, theme: S ? S.theme : 'dark' });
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
  ['region', 'type'].forEach(k => { AIRCAT[k] = []; for (let i = 0; i < D.n; i++) AIRCAT[k][D.dims.airline[i]] = D.dims[k][i]; });
  S = DEFAULT();
  readUrl();
  $('subtitle').textContent = CONFIG.subtitle; $('foot').textContent = CONFIG.foot;
  buildControls(); applyTheme(); renderAll();
  const p = new URLSearchParams(location.search);
  if (!p.has('story') && !location.hash && ![...p.keys()].some(k => ['days', 'region', 'type', 'airline', 'layout', 'measure'].includes(k))) startStory();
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
    segInit('layoutSeg', () => S.layout, v => { S.layout = v; }),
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
    if (pinned != null) unpin(); else if (story) endStory(); else if (S.d0 === S.d1 && S.layout === 'wall') { S.d0 = 0; S.d1 = NDAY - 1; update(); }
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
  $('measureSeg').classList.toggle('disabled', S.layout === 'scatter');
}
function applyTheme() { document.documentElement.dataset.theme = S.theme; applyPalette(); $('themeBtn').textContent = S.theme === 'dark' ? '☀ Light' : '☾ Dark'; }
function update() { renderAll(); writeUrl(); }

// ---------- render ----------
function renderAll() { refreshOptions(); renderKpis(); renderLegend(); renderHero(); renderDock(); renderAgg(); renderBy(); renderSlope(); renderAirports(); if (pinned != null) showCard(pinned); }

function totalsIn(a, b) { const t = D.totals, s = k => d3.sum(t[k].slice(a, b + 1)); return { canc: s('canc'), cancUS: s('cancUS'), delays: s('delays'), delaysUS: s('delaysUS') }; }

function renderKpis() {
  let canc = 0, dl = 0, est = 0; const air = new Set();
  scan(null, i => { canc += D.canc[i]; dl += D.dl[i]; est += D.est[i]; air.add(D.dims.airline[i]); });
  $('kpis').innerHTML = [[fmt(canc), 'Flights cancelled'], [fmt(dl), 'Flights delayed'], [est ? pct(canc / est * 100) : '–', 'Of their flights cancelled'], [fmt(air.size), air.size === 1 ? 'Airline' : 'Airlines']]
    .map(([v, l]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');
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
const PLANE = 'M0,-5C.75,-5 1,-4.1 1,-3.2V-1.1L5,1.1V2.3L1,1.3 .75,3.4 2.1,4.3V5.1L0,4.6-2.1,5.1V4.3L-.75,3.4-1,1.3-5,2.3V1.1L-1,-1.1V-3.2C-1,-4.1-.75,-5 0,-5Z';
function heroSvg() {
  const el = $('hero'), W = el.clientWidth, H = el.clientHeight;
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
  if (svg.select('defs').empty()) svg.append('defs').append('path').attr('id', 'plane').attr('d', PLANE);
  svg.on('click', () => unpin());
  return { svg, W, H };
}
function renderHero() {
  if (S.layout === 'scatter') renderScatter(); else renderWall();
  highlight(storyHL);
}

function wallGroups(rows) {
  if (S.d0 !== S.d1) return d3.range(S.d0, S.d1 + 1).map(d => ({ key: 'd' + d, day: d, label: D.dayLabel[d], rows: rows.filter(i => D.day[i] === d) }));
  const by = d3.rollups(rows, v => d3.sum(v, val), i => D.dims.airline[i]).sort((a, b) => b[1] - a[1]);
  const top = by.slice(0, by.length > 10 ? 9 : 10).map(d => d[0]), rest = new Set(by.slice(top.length).map(d => d[0]));
  const g = top.map(a => ({ key: 'a' + a, airline: a, label: D.dict.airline[a], rows: rows.filter(i => D.dims.airline[i] === a) }));
  if (rest.size) g.push({ key: 'other', label: `${rest.size} other airlines`, rows: rows.filter(i => rest.has(D.dims.airline[i])) });
  return g;
}
function renderWall() {
  const { svg, W, H } = heroSvg(), single = S.d0 === S.d1;
  svg.selectAll('g.scatter').remove();
  const g = svg.selectAll('g.wall').data([0]).join('g').attr('class', 'wall');
  const rows = []; scan(null, i => { if (val(i) > 0) rows.push(i); });
  const groups = wallGroups(rows);
  groups.forEach(gr => { gr.total = d3.sum(gr.rows, val); });
  const maxT = d3.max(groups, d => d.total) || 0;
  const U = [1, 2, 5, 10, 20, 25, 50, 100].find(u => maxT / u <= 1000) || 100;
  // glyphs: cumulative rounding keeps each column's total honest
  groups.forEach(gr => {
    gr.rows.sort((a, b) => rankOf(S.colorBy, D.dims[S.colorBy][a]) - rankOf(S.colorBy, D.dims[S.colorBy][b]) || val(b) - val(a));
    let cum = 0, prev = 0; gr.glyphs = [];
    gr.rows.forEach(i => { cum += val(i); const n = Math.round(cum / U); for (let k = prev; k < n; k++) gr.glyphs.push({ i, id: i + '-' + (k - prev) }); prev = n; });
  });
  const m = { t: 58, r: 18, b: 46, l: 18 }, innerW = W - m.l - m.r, innerH = H - m.t - m.b, G = Math.max(1, groups.length);
  const gap = Math.min(28, innerW * 0.03), colW = (innerW - gap * (G - 1)) / G, maxG = d3.max(groups, d => d.glyphs.length) || 1;
  let s = 18, per = 1;
  for (; s > 2; s -= 0.25) { per = Math.max(1, Math.floor(colW * 0.92 / s)); if (Math.ceil(maxG / per) * s <= innerH) break; }
  per = Math.min(per, Math.max(4, Math.ceil(Math.sqrt(maxG * 1.6))));        // keep columns tall rather than flat slabs
  if (Math.ceil(maxG / per) * s > innerH) per = Math.max(1, Math.floor(colW * 0.92 / s));
  const base = H - m.b, glyphs = [];
  groups.forEach((gr, gi) => {
    gr.x = m.l + gi * (colW + gap); gr.cx = gr.x + colW / 2;
    const x0 = gr.cx - per * s / 2;
    gr.glyphs.forEach((gl, k) => { gl.x = x0 + (k % per) * s + s / 2; gl.y = base - Math.floor(k / per) * s - s / 2; glyphs.push(gl); });
    gr.top = base - Math.ceil(gr.glyphs.length / per) * s;
  });
  svg.attr('aria-label', `${fmt(d3.sum(groups, d => d.total))} ${M().noun}, ${single ? 'by airline on ' + D.dayLabel[S.d0] : 'by day'}. Each plane is ${U} flights.`);
  const sc = s / 11.5;
  const tf = d => `translate(${d.x.toFixed(1)},${d.y.toFixed(1)}) scale(${sc.toFixed(3)})`;
  g.selectAll('use.mark').data(glyphs, d => d.id).join(
    en => en.append('use').attr('class', 'mark').attr('href', '#plane').attr('transform', d => `translate(${d.x.toFixed(1)},${(d.y - 40).toFixed(1)}) scale(0.01)`).attr('opacity', 0)
      .call(t => t.transition().duration(dur(600)).delay((d, k) => reduced ? 0 : Math.min(500, k * 0.6)).attr('transform', tf).attr('opacity', 1)),
    up => up.call(t => t.transition().duration(dur(500)).attr('transform', tf).attr('opacity', 1)),
    ex => ex.call(t => t.transition().duration(dur(250)).attr('opacity', 0).remove()))
    .attr('fill', d => colorOf(d.i))
    .on('pointerenter', (e, d) => showTip(e, cardHtml(d.i))).on('pointermove', moveTip).on('pointerleave', hideTip)
    .on('click', (e, d) => { e.stopPropagation(); pin(d.i); });
  // column labels
  const lab = g.selectAll('g.glab').data(groups, d => d.key).join(en => { const a = en.append('g').attr('class', 'glab'); a.append('text').attr('class', 'gname'); a.append('text').attr('class', 'gtot'); a.append('text').attr('class', 'gnote'); a.append('rect').attr('class', 'ghit'); return a; });
  const maxCh = Math.max(4, Math.floor(colW / 6.6));
  lab.select('text.gname').attr('x', d => d.cx).attr('y', base + 18).attr('text-anchor', 'middle').text(d => d.label.length > maxCh ? d.label.slice(0, maxCh - 1) + '…' : d.label);
  lab.select('text.gtot').attr('x', d => d.cx).attr('text-anchor', 'middle').transition().duration(dur(500)).attr('y', d => d.top - 8).text(d => d.total ? fmt(d.total) : '');
  lab.select('text.gnote').attr('x', d => d.cx).attr('text-anchor', 'middle').attr('y', d => d.top - 24)
    .text(d => !single && d.day === CONFIG.groundStopDay && S.measure === 'canc' ? 'US ground stop, 4+ hours' : '');
  lab.select('rect.ghit').attr('x', d => d.x).attr('y', base + 4).attr('width', colW).attr('height', 22)
    .style('cursor', d => d.day != null || d.airline != null ? 'pointer' : 'default')
    .on('click', (e, d) => { e.stopPropagation(); if (d.day != null) { S.d0 = S.d1 = d.day; update(); } else if (d.airline != null) { S.f.airline = S.f.airline === d.airline ? -1 : d.airline; update(); } });
  g.selectAll('text.empty').data(glyphs.length ? [] : [0]).join('text').attr('class', 'empty').attr('x', W / 2).attr('y', H / 2).attr('text-anchor', 'middle').text('No airline in the record matches these filters');
  // zoom-out control for the single-day view
  g.selectAll('g.back').data(single ? [0] : []).join(en => { const a = en.append('g').attr('class', 'back'); a.append('rect'); a.append('text'); return a; })
    .attr('transform', `translate(${W - m.r - 92},14)`).style('cursor', 'pointer')
    .on('click', e => { e.stopPropagation(); S.d0 = 0; S.d1 = NDAY - 1; update(); })
    .call(a => a.select('rect').attr('width', 92).attr('height', 24).attr('rx', 12))
    .call(a => a.select('text').attr('x', 46).attr('y', 16).attr('text-anchor', 'middle').text('← All days'));
  $('heroNote').textContent = `Each plane is ${U === 1 ? 'one' : U} ${U === 1 ? M().noun.replace(/s$/, '') : M().noun}. ` + (single ? 'Airlines with the most on this day, left to right. Click a name to filter, Esc for all days. ' : 'Click a day’s name to see its airlines. ') + 'Hover a plane for the airline’s day.';
}

function renderScatter() {
  const { svg, W, H } = heroSvg();
  svg.selectAll('g.wall').remove();
  const g = svg.selectAll('g.scatter').data([0]).join('g').attr('class', 'scatter');
  const m = { t: 22, r: 28, b: 44, l: 58 };
  const rows = []; scan(null, i => rows.push(i));
  const x = d3.scaleLinear().domain([0, Math.max(60, d3.max(D.pd))]).range([m.l, W - m.r]);
  const y = d3.scaleSqrt().domain([0, 100]).range([H - m.b, m.t]);
  const r = d3.scaleSqrt().domain([0, d3.max(D.est)]).range([2.2, Math.min(24, H / 22)]);
  svg.attr('aria-label', `${rows.length} airline-days, placed by share of flights delayed and share cancelled.`);
  g.selectAll('g.y').data([0]).join('g').attr('class', 'axis gridline y').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).tickValues([0, 2, 10, 25, 50, 75, 100]).tickSize(-(W - m.l - m.r)).tickFormat(d => d + '%')).call(a => a.select('.domain').remove());
  g.selectAll('g.x').data([0]).join('g').attr('class', 'axis gridline x').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(7).tickSize(-(H - m.t - m.b)).tickFormat(d => d + '%')).call(a => a.select('.domain').remove());
  g.selectAll('text.xl').data([0]).join('text').attr('class', 'xl axlab').attr('x', W - m.r).attr('y', H - 10).attr('text-anchor', 'end').text('Share of the airline’s flights that ran late →');
  g.selectAll('text.yl').data([0]).join('text').attr('class', 'yl axlab').attr('transform', `translate(14,${m.t}) rotate(-90)`).attr('text-anchor', 'end').text('Share cancelled →');
  g.selectAll('text.q1').data([0]).join('text').attr('class', 'q axlab').attr('x', m.l + 10).attr('y', y(80)).text('Cancelled rather than late');
  g.selectAll('text.q2').data([0]).join('text').attr('class', 'q axlab').attr('x', W - m.r - 8).attr('y', y(1.2)).attr('text-anchor', 'end').text('Late rather than cancelled');
  // trails: one airline across consecutive days in range
  const byAir = d3.groups(rows, i => D.dims.airline[i]).map(([a, v]) => [a, v.sort((p, q) => D.day[p] - D.day[q])]);
  const big = new Set(byAir.map(([a, v]) => [a, d3.sum(v, i => D.est[i])]).sort((p, q) => q[1] - p[1]).slice(0, 12).map(d => d[0]));
  if (S.f.airline >= 0) big.add(S.f.airline);
  const segs = [];
  byAir.filter(([a]) => big.has(a)).forEach(([a, v]) => { for (let k = 1; k < v.length; k++) if (D.day[v[k]] - D.day[v[k - 1]] === 1) segs.push({ id: v[k - 1] + '>' + v[k], a: v[k - 1], b: v[k] }); });
  g.selectAll('line.trail').data(segs, d => d.id).join('line').attr('class', 'trail')
    .attr('x1', d => x(D.pd[d.a])).attr('y1', d => y(D.pc[d.a])).attr('x2', d => x(D.pd[d.b])).attr('y2', d => y(D.pc[d.b]))
    .attr('stroke', d => colorOf(d.b)).attr('stroke-width', d => Math.max(0.8, r(D.est[d.b]) / 5));
  const order = rows.slice().sort((a, b) => D.est[b] - D.est[a]);
  g.selectAll('circle.mark').data(order, i => i).join(
    en => en.append('circle').attr('class', 'mark').attr('cx', i => x(D.pd[i])).attr('cy', i => y(D.pc[i])).attr('r', 0).call(t => t.transition().duration(dur(500)).attr('r', i => r(D.est[i]))),
    up => up.call(t => t.transition().duration(dur(400)).attr('cx', i => x(D.pd[i])).attr('cy', i => y(D.pc[i])).attr('r', i => r(D.est[i]))),
    ex => ex.remove())
    .attr('fill', colorOf).attr('fill-opacity', i => D.day[i] === S.d1 ? 0.9 : big.has(D.dims.airline[i]) ? 0.4 : 0.14)
    .attr('stroke', S.theme === 'dark' ? 'rgba(11,15,21,.8)' : 'rgba(255,255,255,.9)').attr('stroke-width', 0.8)
    .on('pointerenter', (e, i) => showTip(e, cardHtml(i))).on('pointermove', moveTip).on('pointerleave', hideTip)
    .on('click', (e, i) => { e.stopPropagation(); pin(i); });
  // label the largest airlines at their latest point
  const latest = byAir.map(([a, v]) => v[v.length - 1]).sort((p, q) => D.est[q] - D.est[p]).slice(0, 6);
  g.selectAll('text.lab').data(latest, i => D.dims.airline[i]).join('text').attr('class', 'lab')
    .attr('x', i => x(D.pd[i]) + r(D.est[i]) + 4).attr('y', i => y(D.pc[i]) + 4).text(i => `${airName(i).replace(' Air Lines', '').replace(' Airlines', '')} · ${D.dayLabel[D.day[i]].slice(0, 3)}`);
  g.selectAll('text.empty').data(rows.length ? [] : [0]).join('text').attr('class', 'empty').attr('x', W / 2).attr('y', H / 2).attr('text-anchor', 'middle').text('No airline in the record matches these filters');
  $('heroNote').textContent = `Each circle is one airline on one day, sized by its flights. Faded circles are earlier days; lines follow the 12 largest airlines from day to day. ${S.d0 === S.d1 ? '' : 'Press play to watch the days unfold. '}Shares come rounded to whole per cent.`;
}

function cardHtml(i) {
  const cat = k => D.dict[k][D.dims[k][i]];
  return `<div class="tt">${airName(i)}</div><div class="meta">${D.dayLabel[D.day[i]]} · ${cat('region')} · ${cat('type')}</div><table>
    <tr><td>Flights cancelled</td><td class="n">${fmt(D.canc[i])}</td><td class="n">${D.pc[i]}%</td></tr>
    <tr><td>Flights delayed</td><td class="n">${fmt(D.dl[i])}</td><td class="n">${D.pd[i]}%</td></tr>
    <tr><td>Flights that day, about</td><td class="n">${fmt(D.est[i])}</td><td></td></tr></table>`;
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
        .on('pointerenter', e => showTip(e, `<div class="tt">${D.dayLabel[d]} · ${title.toLowerCase()}</div><table><tr><td>US flights</td><td class="n">${fmt(us)}</td></tr><tr><td>Elsewhere</td><td class="n">${fmt(all - us)}</td></tr><tr><td>All</td><td class="n">${fmt(all)}</td></tr></table>`))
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
  const ev = new Map(), est = new Map();
  scan('airline', i => { const a = D.dims.airline[i]; ev.set(a, (ev.get(a) || 0) + val(i)); est.set(a, (est.get(a) || 0) + D.est[i]); });
  const rows = [...ev].filter(d => d[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 10).map(d => d[0]);
  const el = $('byChart'), W = el.clientWidth || 500, rh = 24, lw = Math.min(150, W * 0.3), H = rows.length * rh + 22, half = (W - lw - 50) / 2;
  if (!rows.length) { el.innerHTML = '<div class="empty">No airline in the record matches these filters.</div>'; return; }
  const a = d3.scaleLinear().domain([0, d3.max(rows, k => ev.get(k))]).range([0, half - 40]);
  const rate = k => ev.get(k) / est.get(k) * 100;
  const b = d3.scaleLinear().domain([0, d3.max(rows, rate)]).range([0, half - 34]);
  el.innerHTML = '';
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.append('text').attr('x', lw).attr('y', 11).attr('class', 'bold').text(M().label + ' flights');
  svg.append('text').attr('x', lw + half + 30).attr('y', 11).attr('class', 'bold').text(M().share);
  rows.forEach((k, r) => {
    const g = svg.append('g').attr('transform', `translate(0,${22 + r * rh})`).style('cursor', 'pointer').attr('opacity', S.f.airline >= 0 && S.f.airline !== k ? 0.4 : 1)
      .on('click', () => { S.f.airline = S.f.airline === k ? -1 : k; update(); });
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
    const g = svg.append('g').attr('transform', `translate(0,${22 + r * rh})`);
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
  return [
    { title: 'An ordinary Wednesday', body: `On Wednesday 11 November, <b>${fmt(t.canc[0])}</b> flights were cancelled around the world and <b>${fmt(t.delays[0])}</b> ran late. Only ${fmt(t.cancUS[0])} of the cancellations touched the US.`,
      state: { d0: 0, d1: last, layout: 'wall', measure: 'canc' }, hl: i => D.day[i] === 0 },
    { title: 'Friday the 13th', body: `A fault in air traffic control equipment led the FAA to stop every US departure for more than four hours, the longest nationwide ground stop in 25 years. <b>${fmt(t.canc[G])}</b> flights were cancelled worldwide, ${(t.canc[G] / t.canc[G - 1]).toFixed(1)}× Thursday, and <b>${pct(t.cancUS[G] / t.canc[G] * 100)}</b> of them were US flights.`,
      state: { d0: 0, d1: last, layout: 'wall', measure: 'canc' }, hl: i => D.day[i] === G },
    { title: 'Who stayed on the ground', body: `${top3.map(i => `<b>${airName(i)}</b> ${fmt(D.canc[i])}`).join(', ')}. American cancelled about <b>${D.pc[top3[0]]}%</b> of its flights that day: every one a plane of people who didn’t leave.`,
      state: { d0: G, d1: G, layout: 'wall', measure: 'canc' }, hl: i => us(i) },
    { title: 'The smaller planes behind them', body: `Regional and commuter airlines, many flying short routes for the big brands, cancelled <b>${fmt(reg)}</b> flights on Friday: <b>${pct(reg / friList * 100)}</b> of all listed cancellations. Their travellers often had the fewest other ways home.`,
      state: { d0: G, d1: G, layout: 'wall', measure: 'canc' }, hl: i => D.dims.type[i] === 2 },
    { title: 'Saturday: late, not cancelled', body: `Cancellations fell to ${fmt(t.canc[3])}, but <b>${fmt(t.delays[3])}</b> flights ran late worldwide, the most of the four days, as planes and crews were still out of place. <b>${airName(sat)}</b> ran ${D.pd[sat]}% of its Saturday flights late. Watch the big US airlines move right.`,
      state: { d0: 0, d1: last, layout: 'scatter' }, hl: i => big.some(j => D.dims.airline[j] === D.dims.airline[i]) },
    { title: 'Now explore', body: 'Pick a day in the dock, an airline or a region above, switch to “Late or cancelled”, or press play to watch the four days unfold.',
      state: { d0: 0, d1: last, layout: 'wall', measure: 'canc' }, hl: null }
  ];
}
function startStory() { if (playing) togglePlay(); SCENES = buildScenes(); story = { k: 0 }; $('storyBtn').setAttribute('aria-pressed', 'true'); showScene(); }
function showScene() {
  const sc = SCENES[story.k], el = $('story');
  Object.assign(S, sc.state); storyHL = sc.hl; renderAll();
  el.innerHTML = `<div class="step">${story.k + 1} / ${SCENES.length}</div><h3>${sc.title}</h3><p>${sc.body}</p>
    <div class="nav"><button class="primary" id="sNext" type="button">${story.k < SCENES.length - 1 ? 'Next' : 'Explore'}</button><button id="sSkip" type="button">Skip</button></div>
    <div class="bars">${SCENES.map((_, k) => `<i class="${k <= story.k ? 'done' : ''}"></i>`).join('')}</div>`;
  el.classList.add('on'); $('storyLabel').textContent = `Story ${story.k + 1}/${SCENES.length}`;
  $('sNext').onclick = () => { if (story.k < SCENES.length - 1) { story.k++; showScene(); } else endStory(); };
  $('sSkip').onclick = endStory;
}
function endStory() { story = null; storyHL = null; $('story').classList.remove('on'); $('storyBtn').setAttribute('aria-pressed', 'false'); $('storyLabel').textContent = 'Watch the story'; Object.assign(S, { d0: 0, d1: NDAY - 1 }); update(); }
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
  if (['wall', 'scatter'].includes(p.get('layout'))) S.layout = p.get('layout');
  if (['canc', 'dl'].includes(p.get('measure'))) S.measure = p.get('measure');
  if (p.get('airports') === 'arriving') S.ap = 1;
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
  if (S.layout !== 'wall') p.set('layout', S.layout);
  if (S.measure !== 'canc') p.set('measure', S.measure);
  if (S.ap) p.set('airports', 'arriving');
  if (S.theme !== 'dark') p.set('theme', S.theme);
  if (HUE.h !== CONFIG.hue.h) p.set('hue', HUE.h);
  if (HUE.c !== CONFIG.hue.c) p.set('chroma', HUE.c);
  try { history.replaceState(null, '', location.pathname + location.search + (p.toString() ? '#' + p : '')); } catch (e) { /* sandboxed iframe */ }
}
})();
