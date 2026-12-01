/* Makeover Monday starter: static D3 app following SKILLS.md.
   Copy this folder, write data/prep.py for your dataset, then edit CONFIG and renderHero().

   DATA CONTRACT (data/data.json, columnar; every array has length n):
   {
     "n": 1234,
     "year":  [1990, ...],             // integer year per row (drives the dock, play and trend)
     "value": [5400, ...],             // numeric y for the hero (null when unknown)
     "flag":  [0, 1, ...],             // optional: 1 = the event the story is about (e.g. a life lost). Missing => every row counts.
     "dims":  { "role": [0, 2, ...], "country": [...] },   // integer codes
     "dict":  { "role": ["Climber", ...], "country": [...] }, // labels for each code
     "name":  [ ... ]                  // optional: per-row display label for the pinned card
   }
*/
(() => {
'use strict';

// ---------- CONFIG: edit per dataset ----------
const CONFIG = {
  title: 'The Ones We Remember',
  subtitle: 'A sample dataset. Replace with one humane line about who is in this data and what each mark means.',
  data: 'data/data.json',
  unit: { one: 'person', many: 'people' },
  rowsLabel: 'People in the data',          // KPI for all rows
  event: { kpi: 'Lives lost', short: 'lost', rate: 'Lost per 100 people', one: 'life lost', many: 'lives lost' },
  value: { label: 'Altitude', fmt: v => d3.format(',')(Math.round(v)) + ' m' },
  dims: [                                   // filter pills, in order; colourable dims appear in "Colour by"
    { key: 'role', label: 'Role', all: 'All roles', color: true },
    { key: 'season', label: 'Season', all: 'All seasons', color: true },
    { key: 'cause', label: 'Cause', all: 'All causes', color: true },
    { key: 'country', label: 'Country', all: 'All countries' }
  ],
  defaultColor: 'role',
  // ONE hue per week, chosen to fit the dataset's theme (SKILLS.md §3). Every colour is a shade of it.
  // Pick h (HCL hue 0–360) and c (chroma ~35–65). Examples: coffee h 55 c 35, ocean h 230 c 40, forest h 140 c 40.
  hue: { name: 'Placeholder: choose per dataset', h: 200, c: 40 },
  minRateBase: 30,                          // hide rates when fewer rows than this
  foot: 'Source: replace with the dataset source. Rates are events per 100 rows in the current filters.',
  // Story scenes: numbers computed from the data. hl(i) picks the marks to highlight.
  story: ctx => {
    const { D, events, fmt } = ctx;
    const top = d3.greatest(d3.rollups(events, v => v.length, i => D.dims.role[i]), d => d[1]);
    const hi = events.filter(i => D.value[i] != null && D.value[i] >= 8000);
    return [
      { title: `${fmt(events.length)} lives`, body: `Each flower is one of the <b>${fmt(events.length)} people</b> in this record, placed by year and by where it happened.`, hl: null },
      { title: 'Who carried the weight', body: `<b>${D.dict.role[top[0]]}s</b> make up ${Math.round(top[1] / events.length * 100)}% of those lost.`, hl: i => D.dims.role[i] === top[0] },
      { title: 'The highest places', body: `<b>${fmt(hi.length)}</b> were lost above 8,000 m.`, hl: i => D.value[i] >= 8000 },
      { title: 'Remember them', body: 'Explore by any filter, press play to watch the years unfold, or click a flower to read its record.', hl: null }
    ];
  }
};

// ---------- palette: shades of ONE hue, lightness steps tuned per theme (SKILLS.md §3) ----------
const MONO_L = { dark: [90, 78, 67, 57, 47, 38], light: [26, 36, 46, 56, 66, 75] };
let HUE = { ...CONFIG.hue };   // ?hue=NNN (and optional ?chroma=NN) overrides it, for previewing candidates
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
const fmt = d3.format(','), fmt2 = d3.format('.2f');
const $ = id => document.getElementById(id);
let D, S, YEAR_MIN, YEAR_MAX, ORDER = {}, story = null, storyHL = null, playing = null, pinned = -1;
const DEFAULT = () => ({ y0: YEAR_MIN, y1: YEAR_MAX, f: Object.fromEntries(CONFIG.dims.map(d => [d.key, -1])), colorBy: CONFIG.defaultColor, theme: 'dark' });
const rng = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

fetch(CONFIG.data).then(r => r.json()).then(init).catch(e => { $('hero').innerHTML = `<div class="empty">Could not load data (${e.message}). Serve this folder over http(s).</div>`; });

function init(raw) {
  D = raw;
  if (!D.flag) D.flag = new Array(D.n).fill(1);
  [YEAR_MIN, YEAR_MAX] = d3.extent(D.year);
  // order each dimension's codes by number of events (biggest first => strongest colour)
  CONFIG.dims.forEach(({ key }) => {
    const c = new Array(D.dict[key].length).fill(0);
    for (let i = 0; i < D.n; i++) if (D.flag[i]) c[D.dims[key][i]]++;
    ORDER[key] = d3.range(c.length).sort((a, b) => c[b] - c[a]);
  });
  const r = rng(7); D.jit = Float32Array.from({ length: D.n }, () => r() - 0.5);
  S = DEFAULT();
  readUrl();
  document.title = CONFIG.title; $('title').textContent = CONFIG.title; $('subtitle').textContent = CONFIG.subtitle; $('foot').textContent = CONFIG.foot;
  buildControls(); applyTheme(); renderAll();
  if (!new URLSearchParams(location.search).has('story') && !location.hash) startStory();
  window.addEventListener('resize', () => renderAll());
}

// ---------- filtering ----------
function pass(i, ex) {
  if (ex !== 'year' && (D.year[i] < S.y0 || D.year[i] > S.y1)) return false;
  for (const { key } of CONFIG.dims) if (key !== ex && S.f[key] >= 0 && D.dims[key][i] !== S.f[key]) return false;
  return true;
}
function scan(ex, fn) { for (let i = 0; i < D.n; i++) if (pass(i, ex)) fn(i, D.flag[i] === 1); }
const rankOf = (key, code) => ORDER[key].indexOf(code);
function colorOfKey(code) { const r = rankOf(S.colorBy, code); return pal()[Math.min(5, Math.max(0, r))]; }
const colorOf = i => colorOfKey(D.dims[S.colorBy][i]);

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
  $('reset').addEventListener('click', () => { const t = S.theme; S = DEFAULT(); S.theme = t; $('colorSel').value = S.colorBy; update(); });
  $('themeBtn').addEventListener('click', () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; applyTheme(); update(); });
  $('storyBtn').addEventListener('click', () => story ? endStory() : startStory());
  $('play').addEventListener('click', togglePlay);
  $('tableBtn').addEventListener('click', openTable);
  $('csvBtn').addEventListener('click', downloadCsv);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { pinned = -1; $('card').hidden = true; if (story) endStory(); } });
}
// cascading options: only values with events under the other filters, with counts
function refreshOptions() {
  CONFIG.dims.forEach(d => {
    const c = new Array(D.dict[d.key].length).fill(0); let tot = 0;
    scan(d.key, (i, ev) => { if (ev) { c[D.dims[d.key][i]]++; tot++; } });
    const sel = document.querySelector(`#f_${d.key} select`);
    sel.innerHTML = '';
    sel.add(new Option(`${d.all} (${fmt(tot)})`, -1));
    d3.range(c.length).filter(k => c[k] > 0 || k === S.f[d.key]).sort((a, b) => c[b] - c[a])
      .forEach(k => sel.add(new Option(`${D.dict[d.key][k]} (${fmt(c[k])})`, k)));
    sel.value = S.f[d.key];
    $('f_' + d.key).classList.toggle('on', S.f[d.key] >= 0);
  });
  $('reset').classList.toggle('on', CONFIG.dims.some(d => S.f[d.key] >= 0) || S.y0 !== YEAR_MIN || S.y1 !== YEAR_MAX);
}
function applyTheme() { document.documentElement.dataset.theme = S.theme; applyPalette(); $('themeBtn').textContent = S.theme === 'dark' ? '☀ Light' : '☾ Dark'; }
function update() { renderAll(); writeUrl(); }

// ---------- render ----------
function renderAll() { refreshOptions(); renderKpis(); renderLegend(); renderHero(); renderDock(); renderBy(); renderTrend(); }

function renderKpis() {
  let rows = 0, ev = 0; const vals = [];
  scan(null, (i, e) => { rows++; if (e) { ev++; if (D.value[i] != null) vals.push(D.value[i]); } });
  const med = d3.median(vals);
  $('kpis').innerHTML = [[fmt(rows), CONFIG.rowsLabel], [fmt(ev), CONFIG.event.kpi], [rows ? fmt2(ev / rows * 100) : '–', CONFIG.event.rate], [med ? CONFIG.value.fmt(med) : '–', 'Typical ' + CONFIG.value.label.toLowerCase()]]
    .map(([v, l]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');
  $('insight').innerHTML = ev ? `<b>${fmt(ev)}</b> ${ev === 1 ? CONFIG.event.one : CONFIG.event.many} among ${fmt(rows)} ${CONFIG.unit.many} (${fmt2(ev / rows * 100)} in every 100)` + (med ? `, typically at <b>${CONFIG.value.fmt(med)}</b>.` : '.') : 'No one in the records matches these filters.';
}

function renderLegend() {
  const key = S.colorBy, c = new Array(D.dict[key].length).fill(0);
  scan(null, (i, e) => { if (e) c[D.dims[key][i]]++; });
  const L = $('legend'); L.innerHTML = '';
  ORDER[key].filter(k => c[k] > 0).forEach(k => {
    const b = document.createElement('button');
    b.innerHTML = `<span class="sw" style="background:${colorOfKey(k)}"></span>${D.dict[key][k]} <span class="rl">${fmt(c[k])}</span>`;
    if (S.f[key] >= 0 && S.f[key] !== k) b.classList.add('off');
    b.onmouseenter = () => highlight(i => D.dims[key][i] === k);
    b.onmouseleave = () => highlight(storyHL);
    b.onclick = () => { S.f[key] = S.f[key] === k ? -1 : k; update(); };
    L.appendChild(b);
  });
  $('legend').insertAdjacentHTML('beforeend', '<span class="rl" style="color:var(--text-3);font-size:11px">hover to highlight · click to filter</span>');
}

// HERO: replace this with the week's concept. Default is a year × value field of flowers.
function renderHero() {
  const el = $('hero'), W = el.clientWidth, H = el.clientHeight, m = { t: 20, r: 24, b: 28, l: 64 };
  const marks = []; let noVal = 0;
  scan(null, (i, e) => { if (!e) return; if (D.value[i] == null) noVal++; else marks.push(i); });
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`)
    .attr('role', 'img').attr('aria-label', `${marks.length} ${CONFIG.event.many}, placed by year and ${CONFIG.value.label.toLowerCase()}.`);
  let defs = svg.select('defs');
  if (defs.empty()) {
    defs = svg.append('defs');
    const fl = defs.append('g').attr('id', 'flower');
    const petal = a => { const r = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)].map(v => v.toFixed(2)).join(',');
      return `M${r(0, -0.6)}C${r(2.3, -1.6)} ${r(1.9, -4.6)} ${r(0, -5.2)}C${r(-1.9, -4.6)} ${r(-2.3, -1.6)} ${r(0, -0.6)}Z`; };
    fl.append('path').attr('d', d3.range(5).map(k => petal(k / 5 * 2 * Math.PI)).join(''));
    fl.append('circle').attr('r', 1.35).style('fill', 'var(--flower-core)');
  }
  const x = d3.scaleLinear().domain([S.y0 - 0.5, S.y1 + 0.5]).range([m.l, W - m.r]);
  const vExt = d3.extent(D.value.filter(v => v != null));
  const y = d3.scaleLinear().domain(vExt).nice().range([H - m.b, m.t]);
  const g = svg.selectAll('g.plot').data([0]).join('g').attr('class', 'plot');
  g.selectAll('g.y').data([0]).join('g').attr('class', 'axis gridline y').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(6).tickSize(-(W - m.l - m.r)).tickFormat(CONFIG.value.fmt)).call(a => a.select('.domain').remove());
  g.selectAll('g.x').data([0]).join('g').attr('class', 'axis x').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).ticks(Math.min(10, S.y1 - S.y0 + 1)).tickFormat(d3.format('d')));
  if (!marks.length) { g.selectAll('text.empty').data([0]).join('text').attr('class', 'empty').attr('x', W / 2).attr('y', H / 2).attr('text-anchor', 'middle').attr('fill', 'var(--text-3)').text('No one in the records matches these filters'); }
  else g.selectAll('text.empty').remove();
  const sc = marks.length > 2000 ? 0.7 : 1, bw = Math.max(1, x(1) - x(0));
  const tf = i => `translate(${(x(D.year[i]) + D.jit[i] * bw * 0.8).toFixed(1)},${y(D.value[i]).toFixed(1)}) rotate(${(D.jit[i] * 72).toFixed(0)}) scale(${sc})`;
  g.selectAll('use.mark').data(marks, i => i).join(
    en => en.append('use').attr('class', 'mark').attr('href', '#flower').attr('transform', i => tf(i) + ' scale(0.01)').call(s => s.transition().duration(500).attr('transform', tf)),
    up => up.call(s => s.transition().duration(400).attr('transform', tf)),
    ex => ex.remove())
    .attr('fill', colorOf).attr('stroke', S.theme === 'dark' ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.3)').attr('stroke-width', 0.35)
    .on('pointerenter', (e, i) => { showTip(e, cardHtml(i)); })
    .on('pointermove', moveTip).on('pointerleave', hideTip)
    .on('click', (e, i) => { pinned = i; const c = $('card'); c.innerHTML = cardHtml(i); c.hidden = false; e.stopPropagation(); });
  svg.on('click', () => { pinned = -1; $('card').hidden = true; });
  $('heroNote').textContent = (noVal ? `For ${fmt(noVal)} ${CONFIG.unit.many}, the ${CONFIG.value.label.toLowerCase()} was never recorded. ` : '') + 'Each flower is one ' + CONFIG.unit.one + '. Click one to read its record.';
  highlight(storyHL);
}
function cardHtml(i) {
  const rows = CONFIG.dims.map(d => `<div class="meta">${d.label}: <b>${D.dict[d.key][D.dims[d.key][i]]}</b></div>`).join('');
  return `<h4>${D.name ? D.name[i] : D.year[i]}</h4>${rows}<div class="meta">${CONFIG.value.label}: <b>${D.value[i] != null ? CONFIG.value.fmt(D.value[i]) : 'not recorded'}</b> · ${D.year[i]}</div>`;
}
function highlight(fn) { d3.select('#hero').selectAll('use.mark').classed('dim', fn ? i => !fn(i) : false); }

function renderDock() {
  const el = $('timeline'), W = el.clientWidth, H = el.clientHeight;
  const cnt = new Map(); scan('year', (i, e) => { if (e) cnt.set(D.year[i], (cnt.get(D.year[i]) || 0) + 1); });
  const x = d3.scaleLinear().domain([YEAR_MIN - 0.5, YEAR_MAX + 0.5]).range([4, W - 4]);
  const y = d3.scaleLinear().domain([0, d3.max(cnt.values()) || 1]).range([H - 4, 4]);
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`);
  svg.selectAll('rect.b').data([...cnt], d => d[0]).join('rect').attr('class', 'b')
    .attr('x', d => x(d[0] - 0.4)).attr('width', Math.max(1, x(1) - x(0.2))).attr('y', d => y(d[1])).attr('height', d => H - 4 - y(d[1]))
    .attr('fill', d => d[0] >= S.y0 && d[0] <= S.y1 ? 'var(--text-3)' : 'var(--line)');
  const brush = d3.brushX().extent([[0, 0], [W, H]]).on('end', e => {
    if (!e.sourceEvent) return;
    if (!e.selection) { S.y0 = YEAR_MIN; S.y1 = YEAR_MAX; } else { const [a, b] = e.selection.map(x.invert); S.y0 = Math.max(YEAR_MIN, Math.round(a)); S.y1 = Math.min(YEAR_MAX, Math.round(b)); }
    update();
  });
  const bg = svg.selectAll('g.brush').data([0]).join('g').attr('class', 'brush').call(brush);
  bg.call(brush.move, [x(S.y0 - 0.5), x(S.y1 + 0.5)]);
  $('yearText').textContent = S.y0 === S.y1 ? S.y0 : `${S.y0}–${S.y1}`;
}

// supporting chart: count and rate by the colour dimension
function renderBy() {
  const key = S.colorBy, dl = CONFIG.dims.find(d => d.key === key).label;
  $('byTitle').textContent = `Who is most affected, by ${dl.toLowerCase()}?`;
  const ev = new Array(D.dict[key].length).fill(0), all = ev.slice();
  scan(key, (i, e) => { all[D.dims[key][i]]++; if (e) ev[D.dims[key][i]]++; });
  const rows = ORDER[key].filter(k => ev[k] > 0).slice(0, 10);
  const el = $('byChart'), W = el.clientWidth || 500, rh = 26, lw = 150, H = rows.length * rh + 22, half = (W - lw - 60) / 2;
  const a = d3.scaleLinear().domain([0, d3.max(rows, k => ev[k]) || 1]).range([0, half - 30]);
  const rate = k => all[k] >= CONFIG.minRateBase ? ev[k] / all[k] * 100 : null;
  const b = d3.scaleLinear().domain([0, d3.max(rows, k => rate(k) || 0) || 1]).range([0, half - 30]);
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.selectAll('*').remove();
  if (!rows.length) { el.innerHTML = '<div class="empty">No one in the records matches these filters.</div>'; return; }
  svg.append('text').attr('x', lw).attr('y', 11).attr('class', 'bold').text(CONFIG.event.kpi);
  svg.append('text').attr('x', lw + half + 30).attr('y', 11).attr('class', 'bold').text(CONFIG.event.rate);
  rows.forEach((k, r) => {
    const g = svg.append('g').attr('transform', `translate(0,${22 + r * rh})`).style('cursor', 'pointer').attr('opacity', S.f[key] >= 0 && S.f[key] !== k ? 0.4 : 1)
      .on('click', () => { S.f[key] = S.f[key] === k ? -1 : k; update(); });
    g.append('text').attr('y', rh / 2 + 4).text(D.dict[key][k].length > 22 ? D.dict[key][k].slice(0, 21) + '…' : D.dict[key][k]);
    g.append('rect').attr('x', lw).attr('y', 5).attr('height', rh - 10).attr('rx', 4).attr('width', Math.max(1, a(ev[k]))).attr('fill', colorOfKey(k));
    g.append('text').attr('x', lw + a(ev[k]) + 6).attr('y', rh / 2 + 4).text(fmt(ev[k]));
    const rv = rate(k), x0 = lw + half + 30;
    if (rv != null) { g.append('rect').attr('x', x0).attr('y', 5).attr('height', rh - 10).attr('rx', 4).attr('width', Math.max(1, b(rv))).attr('fill', colorOfKey(k)).attr('opacity', 0.75); g.append('text').attr('x', x0 + b(rv) + 6).attr('y', rh / 2 + 4).text(fmt2(rv)); }
    else g.append('text').attr('x', x0).attr('y', rh / 2 + 4).text('too few to say');
  });
}

function renderTrend() {
  const key = S.colorBy, el = $('trendChart'), W = el.clientWidth || 500, H = 240, m = { t: 10, r: 10, b: 22, l: 34 };
  const years = d3.range(S.y0, S.y1 + 1), by = new Map(years.map(y => [y, new Array(D.dict[key].length).fill(0)]));
  scan(null, (i, e) => { if (e) by.get(D.year[i])[D.dims[key][i]]++; });
  const keys = ORDER[key];
  const stack = d3.stack().keys(keys).value((d, k) => d[1][k])([...by]);
  const x = d3.scaleBand().domain(years).range([m.l, W - m.r]).padding(0.15);
  const y = d3.scaleLinear().domain([0, d3.max(stack.at(-1) || [], d => d[1]) || 1]).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H);
  svg.selectAll('*').remove();
  svg.append('g').attr('class', 'axis gridline').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r))).call(a => a.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(years.filter(y => y % (years.length > 40 ? 10 : 5) === 0)));
  svg.append('g').selectAll('g').data(stack).join('g').attr('fill', s => colorOfKey(s.key)).selectAll('rect').data(s => s).join('rect')
    .attr('x', d => x(d.data[0])).attr('width', x.bandwidth()).attr('y', d => y(d[1])).attr('height', d => y(d[0]) - y(d[1]))
    .on('pointerenter', (e, d) => showTip(e, `<div class="tt">${d.data[0]}</div><table><tr><td>${CONFIG.event.kpi}</td><td class="n">${fmt(d3.sum(d.data[1]))}</td></tr></table>`))
    .on('pointermove', moveTip).on('pointerleave', hideTip);
}

// ---------- story + playback (one dock) ----------
let SCENES = [];
function startStory() {
  const events = []; for (let i = 0; i < D.n; i++) if (D.flag[i]) events.push(i);
  SCENES = CONFIG.story({ D, events, fmt });
  story = { k: 0 }; $('storyBtn').setAttribute('aria-pressed', 'true'); showScene();
}
function showScene() {
  const sc = SCENES[story.k], el = $('story');
  storyHL = sc.hl; highlight(storyHL);
  el.innerHTML = `<div class="step">${story.k + 1} / ${SCENES.length}</div><h3>${sc.title}</h3><p>${sc.body}</p>
    <div class="nav"><button class="primary" id="sNext">${story.k < SCENES.length - 1 ? 'Next' : 'Explore'}</button><button id="sSkip">Skip</button></div>
    <div class="bars">${SCENES.map((_, k) => `<i class="${k <= story.k ? 'done' : ''}"></i>`).join('')}</div>`;
  el.classList.add('on'); $('storyLabel').textContent = `Story ${story.k + 1}/${SCENES.length}`;
  $('sNext').onclick = () => { if (story.k < SCENES.length - 1) { story.k++; showScene(); } else endStory(); };
  $('sSkip').onclick = endStory;
}
function endStory() { story = null; storyHL = null; highlight(null); $('story').classList.remove('on'); $('storyBtn').setAttribute('aria-pressed', 'false'); $('storyLabel').textContent = 'Watch the story'; }
function togglePlay() {
  if (playing) { clearInterval(playing); playing = null; $('play').textContent = '▶'; writeUrl(); return; }
  if (story) endStory();
  const span = S.y1 - S.y0 || 10; S.y0 = YEAR_MIN; S.y1 = YEAR_MIN; $('play').textContent = '❚❚';
  playing = setInterval(() => { if (S.y1 >= YEAR_MAX) { togglePlay(); return; } S.y1++; S.y0 = Math.max(YEAR_MIN, S.y1 - span); renderAll(); }, 180);
}

// ---------- table + CSV ----------
function filteredRows() { const r = []; scan(null, (i, e) => { if (e) r.push(i); }); return r; }
function rowVals(i) { return [D.year[i], ...CONFIG.dims.map(d => D.dict[d.key][D.dims[d.key][i]]), D.value[i] ?? '']; }
function openTable() {
  const rows = filteredRows(), head = ['Year', ...CONFIG.dims.map(d => d.label), CONFIG.value.label];
  $('tableTitle').textContent = `${fmt(rows.length)} ${rows.length === 1 ? CONFIG.unit.one : CONFIG.unit.many} remembered` + (rows.length > 500 ? ' (first 500 shown)' : '');
  $('tableWrap').innerHTML = `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.slice(0, 500).map(i => `<tr>${rowVals(i).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table>`;
  $('tableDlg').showModal();
}
function downloadCsv() {
  const head = ['Year', ...CONFIG.dims.map(d => d.label), CONFIG.value.label];
  const q = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
  const csv = [head, ...filteredRows().map(rowVals)].map(r => r.map(q).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'records.csv'; a.click();
}

// ---------- tooltip ----------
const tip = $('tip');
function showTip(e, html) { tip.innerHTML = html; tip.classList.add('on'); moveTip(e); }
function moveTip(e) { const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(innerWidth - w - 8, e.clientX + 14) + 'px'; tip.style.top = Math.min(innerHeight - h - 8, e.clientY + 14) + 'px'; }
function hideTip() { tip.classList.remove('on'); }

// ---------- URL state ----------
function readUrl() {
  const p = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  if (p.get('years')) { const [a, b] = p.get('years').split(/[-–]/).map(Number); if (a) S.y0 = Math.max(YEAR_MIN, a); S.y1 = Math.min(YEAR_MAX, b || a); }
  CONFIG.dims.forEach(d => { const v = p.get(d.key); if (v != null) { const k = D.dict[d.key].findIndex(x => x.toLowerCase() === v.toLowerCase()); if (k >= 0) S.f[d.key] = k; } });
  if (CONFIG.dims.some(d => d.key === p.get('color'))) S.colorBy = p.get('color');
  if (['dark', 'light'].includes(p.get('theme'))) S.theme = p.get('theme');
  if (p.get('hue') && !isNaN(+p.get('hue'))) HUE.h = +p.get('hue');
  if (p.get('chroma') && !isNaN(+p.get('chroma'))) HUE.c = +p.get('chroma');
  if (p.get('view') === 'hero') document.documentElement.classList.add('hero-only');
  if (p.get('bg') === 'transparent') document.documentElement.classList.add('bg-clear');
}
function writeUrl() {
  if (playing || story) return;
  const p = new URLSearchParams();
  if (S.y0 !== YEAR_MIN || S.y1 !== YEAR_MAX) p.set('years', `${S.y0}-${S.y1}`);
  CONFIG.dims.forEach(d => { if (S.f[d.key] >= 0) p.set(d.key, D.dict[d.key][S.f[d.key]]); });
  if (S.colorBy !== CONFIG.defaultColor) p.set('color', S.colorBy);
  if (S.theme !== 'dark') p.set('theme', S.theme);
  if (HUE.h !== CONFIG.hue.h) p.set('hue', HUE.h);
  if (HUE.c !== CONFIG.hue.c) p.set('chroma', HUE.c);
  try { history.replaceState(null, '', location.pathname + location.search + (p.toString() ? '#' + p : '')); } catch (e) { /* sandboxed iframe */ }
}
})();
