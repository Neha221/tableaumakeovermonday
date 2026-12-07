/* Through the Glass: Corruption Perceptions Index 2020.
   One pane of glass per country, laid out on a world tile grid. The clearer and brighter the pane,
   the cleaner that country's public sector is perceived to be (CPI score, 0 = highly corrupt, 100 = very clean).
   Static D3, built from template/ and SKILLS.md. Data: data/cpi.json, built by data/prep.py (columnar).

   DATA CONTRACT (every per-country array has length n):
   { n, name[], iso3[], region[] (code into dict.region), score[] (2020), se[] (2020 standard error), rank[] (2020),
     tx[], ty[] (tile grid column/row), hist[][] (score per year from years[0] to years[1], null when not scored),
     years: [2012, 2020], dict: { region: [...] } }
*/
(() => {
'use strict';

const CONFIG = {
  title: 'Through the Glass',
  subtitle: 'How clean does each country\'s public sector look from the outside? 180 countries as panes of glass: the clearer the pane, the cleaner its public sector is seen to be.',
  data: 'data/cpi.json',
  // ONE hue for the whole app (SKILLS.md §3): sea glass, for transparency. Preview others with ?hue=NNN&chroma=NN.
  hue: { name: 'Sea glass', h: 192, c: 34 },
  regionCodes: ['weeu', 'ame', 'ap', 'mena', 'eca', 'ssa'],
  bands: [ // clarity bands for the score, clearest first (= the strongest shade)
    { min: 80, name: 'Crystal clear', range: '80–100' },
    { min: 65, name: 'Clear', range: '65–79' },
    { min: 50, name: 'Hazy', range: '50–64' },
    { min: 35, name: 'Frosted', range: '35–49' },
    { min: 25, name: 'Clouded', range: '25–34' },
    { min: 0, name: 'Opaque', range: '0–24' }
  ],
  moveMin: 4, // a change of this many points or more counts as "grew clearer" / "clouded over"
  foot: 'Source: Transparency International, Corruption Perceptions Index 2012–2020 (scores and 2020 standard errors as compiled in github.com/fsolt/transparency-international-cpi). ' +
    'The CPI scores how corrupt each country\'s public sector is perceived to be by experts and business people, from 0 (highly corrupt) to 100 (very clean). It describes perceptions of institutions, not the people who live there. ' +
    'Regions follow Transparency International\'s six CPI regions. Scores are comparable from 2012 onwards; small changes can sit within the margin of error (the 90% range is shown on each 2020 card). ' +
    'Map layout: World Tile Grid Map by Jon Schwabish (PolicyViz); Hong Kong and Taiwan placed by hand. Rebuilt from Neha Sharma\'s first Tableau Public viz, "Analysis of Global Corruption Perception Index 2020".'
};

// ---------- palette: shades of ONE hue ----------
const MONO_L = { dark: [90, 78, 67, 57, 47, 38], light: [26, 36, 46, 56, 66, 75] };
let HUE = { ...CONFIG.hue };
const hclHex = (h, c, l) => { const k = d3.hcl(h, c, l); return k.displayable() ? k.formatHex() : d3.hcl(h, c * 0.7, l).formatHex(); };
const pal = (theme = S.theme) => MONO_L[theme].map((l, i) => hclHex(HUE.h, HUE.c * (i === 0 || i === 5 ? 0.8 : 1), l));
function applyPalette() {
  const m = HUE, st = document.documentElement.style, dark = S.theme === 'dark';
  const acc = hclHex(m.h, m.c + 6, dark ? 62 : 46), accS = hclHex(m.h, m.c + 6, 64);
  st.setProperty('--accent', acc);
  st.setProperty('--on-accent', d3.hcl(acc).l > 58 ? '#071014' : '#ffffff');
  st.setProperty('--accent-s', accS);
  st.setProperty('--on-accent-s', '#071014');
  st.setProperty('--accent-hi', hclHex(m.h, m.c * 0.8, 84));
  st.setProperty('--glow', d3.color(acc).copy({ opacity: dark ? 0.16 : 0.1 }).formatRgb());
  st.setProperty('--glow-s', d3.color(accS).copy({ opacity: 0.17 }).formatRgb());
  st.setProperty('--glow-hi', d3.color(hclHex(m.h, m.c + 10, 82)).copy({ opacity: 0.85 }).formatRgb());
  st.setProperty('--zone-line', acc);
}
// pane colour on the (always dark) glass screen, from a score 0–100
const paneL = s => Math.max(16, Math.min(94, 12 + s * 0.92));
const paneFill = s => hclHex(HUE.h, HUE.c * (s > 75 ? 0.75 : 1), paneL(s));
const changeToScoreLike = c => Math.max(0, Math.min(100, 50 + c * 3.2)); // map change onto the same clarity ramp

// ---------- state ----------
const fmt = d3.format(','), sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v);
const $ = id => document.getElementById(id);
let D, S, Y0, Y1, YEARS, story = null, storyHL = null, playing = null, REG_ORDER, layoutCache = null;
const DEFAULT = () => ({ y0: Y0, y1: Y1, region: -1, band: -1, measure: 'score', pin: -1, theme: S ? S.theme : 'dark' });
const rngFrom = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const hash = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };

fetch(CONFIG.data).then(r => r.json()).then(init).catch(e => { $('hero').innerHTML = `<div class="empty">Could not load data (${e.message}). Serve this folder over http(s).</div>`; console.error(e); });

function init(raw) {
  D = raw; [Y0, Y1] = D.years; YEARS = d3.range(Y0, Y1 + 1);
  S = DEFAULT();
  const avg = r => d3.mean(d3.range(D.n).filter(i => D.region[i] === r), i => D.score[i]);
  REG_ORDER = d3.range(D.dict.region.length).sort((a, b) => avg(b) - avg(a));
  readUrl();
  document.title = `${CONFIG.title}: Corruption Perceptions Index 2020`;
  $('title').innerHTML = `Through the <span class="glass">Glass</span>`;
  $('subtitle').textContent = CONFIG.subtitle; $('foot').textContent = CONFIG.foot;
  $('tip').classList.add('screen');
  buildControls(); applyTheme(); renderAll();
  const p = new URLSearchParams(location.search);
  const hasState = ['story', 'region', 'band', 'country', 'year', 'base', 'measure'].some(k => p.has(k)) || location.hash.length > 1;
  if (!hasState) startStory();
  let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { layoutCache = null; renderAll(); }, 120); });
}

// ---------- values ----------
const at = (i, y) => D.hist[i][y - Y0];
const cur = i => at(i, S.y1);
const baseYear = () => (S.y0 === S.y1 ? Y0 : S.y0);
const chg = i => { const a = at(i, baseYear()), b = cur(i); return a == null || b == null ? null : b - a; };
const bandOf = s => s == null ? -1 : CONFIG.bands.findIndex(b => s >= b.min);
const regionName = r => D.dict.region[r];
function pass(i, ex) {
  if (ex !== 'region' && S.region >= 0 && D.region[i] !== S.region) return false;
  if (ex !== 'band' && S.band >= 0 && bandOf(cur(i)) !== S.band) return false;
  return true;
}
function filtered(ex) { const r = []; for (let i = 0; i < D.n; i++) if (pass(i, ex)) r.push(i); return r; }
// ranks for a year (ties share the best rank), overall and within region
const RANKS = new Map();
function ranks(y) {
  if (RANKS.has(y)) return RANKS.get(y);
  const all = d3.range(D.n).filter(i => at(i, y) != null), rk = new Array(D.n).fill(null), rr = new Array(D.n).fill(null), size = new Array(6).fill(0);
  all.forEach(i => { rk[i] = 1 + all.filter(j => at(j, y) > at(i, y)).length; rr[i] = 1 + all.filter(j => D.region[j] === D.region[i] && at(j, y) > at(i, y)).length; size[D.region[i]]++; });
  const regAvg = d3.range(6).map(r => d3.mean(all.filter(i => D.region[i] === r), i => at(i, y)));
  const o = { rk, rr, size, total: all.length, regAvg, avg: d3.mean(all, i => at(i, y)) };
  RANKS.set(y, o); return o;
}
const names = list => list.length <= 2 ? list.join(' & ') : `${list.slice(0, 2).join(', ')} +${list.length - 2}`;

// ---------- controls ----------
function buildControls() {
  const host = $('filterPills');
  [['region', 'Region', 'All regions'], ['band', 'Clarity', 'All clarity']].forEach(([key, label]) => {
    const l = document.createElement('label'); l.className = 'fsel'; l.id = 'f_' + key;
    l.innerHTML = `<span>${label}</span><select aria-label="${label}"></select>`;
    l.querySelector('select').addEventListener('change', e => { S[key] = +e.target.value; if (story) endStory(); update(); });
    host.appendChild(l);
  });
  const fs = $('findSel');
  fs.add(new Option('A country…', -1));
  d3.range(D.n).sort((a, b) => d3.ascending(D.name[a], D.name[b])).forEach(i => fs.add(new Option(D.name[i], i)));
  fs.addEventListener('change', () => { pin(+fs.value); writeUrl(); });
  d3.selectAll('#measureSeg button').on('click', function () { S.measure = this.dataset.v; if (story) endStory(); update(); });
  $('reset').addEventListener('click', () => { S = DEFAULT(); update(); });
  $('themeBtn').addEventListener('click', () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; applyTheme(); update(); });
  $('storyBtn').addEventListener('click', () => story ? endStory() : startStory());
  $('play').addEventListener('click', togglePlay);
  $('tableBtn').addEventListener('click', openTable);
  $('csvBtn').addEventListener('click', downloadCsv);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (story) endStory(); else if (S.pin >= 0) pin(-1); else if (S.region >= 0) { S.region = -1; update(); } } });
}
function refreshOptions() {
  const set = (key, labels, count, all) => {
    const sel = document.querySelector(`#f_${key} select`); sel.innerHTML = '';
    sel.add(new Option(`${all} (${fmt(d3.sum(count))})`, -1));
    labels.forEach(([k, txt]) => { if (count[k] > 0 || k === S[key]) sel.add(new Option(`${txt} (${count[k]})`, k)); });
    sel.value = S[key]; $('f_' + key).classList.toggle('on', S[key] >= 0);
  };
  const rc = new Array(6).fill(0); filtered('region').forEach(i => rc[D.region[i]]++);
  set('region', REG_ORDER.map(r => [r, regionName(r)]), rc, 'All regions');
  const bc = new Array(6).fill(0); filtered('band').forEach(i => { const b = bandOf(cur(i)); if (b >= 0) bc[b]++; });
  set('band', CONFIG.bands.map((b, k) => [k, `${b.name} ${b.range}`]), bc, 'All clarity');
  $('findSel').value = S.pin; $('f_find').classList.toggle('on', S.pin >= 0);
  $('reset').classList.toggle('on', S.region >= 0 || S.band >= 0 || S.pin >= 0 || S.y0 !== Y0 || S.y1 !== Y1 || S.measure !== 'score');
  d3.selectAll('#measureSeg button').classed('on', function () { return this.dataset.v === S.measure; });
}
function applyTheme() { document.documentElement.dataset.theme = S.theme; applyPalette(); $('themeBtn').textContent = S.theme === 'dark' ? '☀ Light' : '☾ Dark'; }
function update() { renderAll(); writeUrl(); }

// ---------- render ----------
function renderAll() { refreshOptions(); renderKpis(); renderLegend(); renderHero(); renderDock(); renderTop(); renderRegions(); renderMoves(); renderTrend(); if (S.pin >= 0) showCard(S.pin); else $('card').hidden = true; }

function renderKpis() {
  const f = filtered().filter(i => cur(i) != null), R = ranks(S.y1);
  const sc = f.map(cur), avg = d3.mean(sc), hi = d3.max(sc), lo = d3.min(sc);
  const who = v => names(f.filter(i => cur(i) === v).map(i => D.name[i]));
  const below = f.filter(i => cur(i) < 50).length;
  const scope = S.region >= 0 ? regionName(S.region) : 'worldwide';
  let third;
  if (S.measure === 'change') {
    const c = f.map(chg).filter(v => v != null), up = c.filter(v => v >= CONFIG.moveMin).length, dn = c.filter(v => v <= -CONFIG.moveMin).length;
    third = [`${up}<small>/ ${dn}</small>`, 'Clearer / cloudier', `by ${CONFIG.moveMin}+ points since ${baseYear()}`];
  } else third = [fmt(below), 'Score below 50', f.length ? `${Math.round(below / f.length * 100)}% of these countries` : ''];
  const cells = f.length ? [
    [fmt(f.length), 'Countries', S.region >= 0 ? scope : `scored in ${S.y1}`],
    [`${Math.round(avg)}<small>/100</small>`, 'Average score', S.measure === 'change' ? `${sgn(Math.round(avg - d3.mean(f.filter(i => at(i, baseYear()) != null), i => at(i, baseYear()))))} since ${baseYear()}` : `world average ${Math.round(R.avg)}`],
    third,
    [`${hi}`, 'Clearest', who(hi)],
    [`${lo}`, 'Most clouded', who(lo)]
  ] : [['0', 'Countries', 'none match these filters'], ['–', 'Average score', ''], ['–', S.measure === 'change' ? 'Clearer / cloudier' : 'Score below 50', ''], ['–', 'Clearest', ''], ['–', 'Most clouded', '']];
  $('kpis').innerHTML = cells.map(([v, l, s]) => `<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="s" title="${s}">${s}</div></div>`).join('');
  // insight sentence
  if (!f.length) { $('insight').textContent = 'No country matches these filters. Clear a filter to see more glass.'; return; }
  const where = S.region >= 0 ? `the ${f.length} countries of <b>${regionName(S.region)}</b>` : `<b>${f.length}</b> countries`;
  let txt = `In <b>${S.y1}</b>, ${where} average <b>${Math.round(avg)}</b> out of 100, and ${below === 0 ? 'none' : `<b>${below}</b> (${Math.round(below / f.length * 100)}%)`} score below 50. The clearest glass is in <b>${who(hi)}</b> (${hi}); the most clouded in <b>${who(lo)}</b> (${lo}).`;
  if (S.measure === 'change') { const c = f.filter(i => chg(i) != null).sort((a, b) => chg(b) - chg(a)); if (c.length) txt += ` Since ${baseYear()}, <b>${D.name[c[0]]}</b> rose most (${sgn(chg(c[0]))}) and <b>${D.name[c.at(-1)]}</b> fell most (${sgn(chg(c.at(-1)))}).`; }
  $('insight').innerHTML = txt;
}

function legendItems() {
  if (S.measure === 'score') {
    const c = new Array(6).fill(0); filtered('band').forEach(i => { const b = bandOf(cur(i)); if (b >= 0) c[b]++; });
    return CONFIG.bands.map((b, k) => ({ k, label: b.name, sub: b.range, n: c[k], col: paneFill(Math.min(95, b.min + (k === 0 ? 8 : 5))), fn: i => bandOf(cur(i)) === k, click: true }));
  }
  const steps = [[8, 99, '+8 or more'], [3, 7, '+3 to +7'], [-2, 2, 'Steady'], [-7, -3, '−3 to −7'], [-99, -8, '−8 or less']];
  const f = filtered();
  return steps.map(([a, b, label], k) => ({ k, label, sub: '', n: f.filter(i => { const v = chg(i); return v != null && v >= a && v <= b; }).length,
    col: paneFill(changeToScoreLike((Math.max(-12, a) + Math.min(12, b)) / 2)), fn: i => { const v = chg(i); return v != null && v >= a && v <= b; }, click: false }));
}
function renderLegend() {
  const L = $('legend'); L.innerHTML = '';
  legendItems().forEach(it => {
    const b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<span class="sw" style="background:${it.col}"></span>${it.label} <span class="rl">${it.sub ? it.sub + ' · ' : ''}${it.n}</span>`;
    if (it.click && S.band >= 0 && S.band !== it.k) b.classList.add('off');
    b.onmouseenter = () => highlight(it.fn); b.onmouseleave = () => highlight(storyHL);
    if (it.click) b.onclick = () => { S.band = S.band === it.k ? -1 : it.k; update(); };
    else b.style.cursor = 'default';
    L.appendChild(b);
  });
  L.insertAdjacentHTML('beforeend', `<span class="rl">${S.measure === 'score' ? 'hover to highlight · click to filter' : `points changed, ${baseYear()} → ${S.y1}`}</span>`);
}

// ---------- HERO: a wall of glass panes on a world tile grid ----------
const SQ3 = Math.sqrt(3);
const hexPts = k => d3.range(6).map(j => { const a = (Math.PI / 3) * j - Math.PI / 2; return [Math.cos(a) * k, Math.sin(a) * k]; });
const hexD = k => 'M' + hexPts(k).map(p => p.map(v => v.toFixed(3)).join(',')).join('L') + 'Z';
function layout(W, H) {
  if (layoutCache && layoutCache.W === W && layoutCache.H === H) return layoutCache;
  const gx = i => D.tx[i] + (D.ty[i] % 2 ? 0.5 : 0), gy = i => D.ty[i];
  const xs = d3.range(D.n).map(gx), ys = d3.range(D.n).map(gy);
  const [x0, x1] = d3.extent(xs), [y0, y1] = d3.extent(ys);
  const r = Math.min((W - 24) / ((x1 - x0 + 1) * SQ3), (H - 24) / ((y1 - y0) * 1.5 + 2));
  const ox = (W - (x1 - x0 + 1) * SQ3 * r) / 2 + SQ3 * r / 2, oy = (H - ((y1 - y0) * 1.5 + 2) * r) / 2 + r;
  const px = g => ox + (g - x0) * SQ3 * r, py = g => oy + (g - y0) * 1.5 * r;
  const pos = d3.range(D.n).map(i => [px(gx(i)), py(gy(i))]);
  // empty frame cells: the wall of glass the countries sit in
  const occ = new Set(d3.range(D.n).map(i => D.tx[i] + ',' + D.ty[i])); let frame = '';
  for (let ty = y0 - 1; ty <= y1; ty++) for (let tx = Math.floor(x0) - 1; tx <= Math.ceil(x1) + 1; tx++) {
    if (occ.has(tx + ',' + ty)) continue;
    const cx = px(tx + (ty % 2 ? 0.5 : 0)), cy = py(ty);
    if (cx < -r || cx > W + r || cy < -r || cy > H + r) continue;
    frame += 'M' + hexPts(r * 0.9).map(([a, b]) => `${(cx + a).toFixed(1)},${(cy + b).toFixed(1)}`).join('L') + 'Z';
  }
  return (layoutCache = { W, H, r, pos, frame });
}
function cracksFor(i) { // seeded hairline cracks in unit hex space
  const rnd = rngFrom(hash(D.iso3[i])), out = [];
  for (let k = 0; k < 3; k++) {
    let a = rnd() * Math.PI * 2, x = (rnd() - 0.5) * 0.3, y = (rnd() - 0.5) * 0.3; const pts = [[x, y]];
    for (let s = 0; s < 4; s++) { a += (rnd() - 0.5) * 1.1; const len = 0.18 + rnd() * 0.16; x += Math.cos(a) * len; y += Math.sin(a) * len; pts.push([x, y]); }
    out.push('M' + pts.map(p => p.map(v => v.toFixed(3)).join(',')).join('L'));
  }
  return out;
}
const CRACKS = new Map();
function look(i) { // visual encoding for the current measure
  if (S.measure === 'change') {
    const c = chg(i); if (c == null) return null;
    const s = changeToScoreLike(c);
    return { s, fill: paneFill(s), frost: c < 0 ? Math.min(0.85, -c / 12) : 0, cracks: c <= -8 ? 3 : c <= -4 ? 1 : 0, lit: c >= 8, label: sgn(c) };
  }
  const s = cur(i); if (s == null) return null;
  return { s, fill: paneFill(s), frost: Math.max(0, Math.min(0.9, (62 - s) / 55)), cracks: s < 20 ? 3 : s < 27 ? 2 : s < 35 ? 1 : 0, lit: s >= 75, label: String(s) };
}
function renderHero() {
  const el = $('hero'), W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
  const L = layout(W, H), r = L.r;
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
  let defs = svg.select('defs');
  if (defs.empty()) {
    defs = svg.append('defs');
    const f = defs.append('filter').attr('id', 'frostNoise').attr('x', 0).attr('y', 0).attr('width', 1).attr('height', 1);
    f.append('feTurbulence').attr('type', 'fractalNoise').attr('baseFrequency', 0.85).attr('numOctaves', 2).attr('seed', 7);
    f.append('feColorMatrix').attr('values', '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.25 -0.38');
    const p = defs.append('pattern').attr('id', 'frostP').attr('patternUnits', 'userSpaceOnUse').attr('width', 90).attr('height', 90);
    p.append('rect').attr('width', 90).attr('height', 90).attr('fill', 'rgba(200,220,228,0.12)');
    p.append('rect').attr('width', 90).attr('height', 90).attr('filter', 'url(#frostNoise)').attr('opacity', 0.55);
    const g = defs.append('linearGradient').attr('id', 'shineG').attr('x1', 0).attr('y1', 0).attr('x2', 1).attr('y2', 1);
    [[0, 0.42], [0.32, 0.1], [0.36, 0], [0.62, 0], [0.66, 0.08], [0.72, 0], [1, 0]].forEach(([o, a]) => g.append('stop').attr('offset', o).attr('stop-color', '#fff').attr('stop-opacity', a));
  }
  svg.selectAll('path.frame').data([0]).join('path').attr('class', 'frame').attr('d', L.frame).attr('fill', 'rgba(255,255,255,0.012)').attr('stroke', '#16212b').attr('stroke-width', 1);
  const cam = svg.selectAll('g.cam').data([0]).join('g').attr('class', 'cam');
  svg.selectAll('path.frame').lower();
  const shown = new Set(filtered());
  const showIso = r >= 15, showNum = r >= 9;
  const panes = cam.selectAll('g.pane').data(d3.range(D.n), i => i).join(en => {
    const g = en.append('g').attr('class', 'pane').attr('tabindex', 0).attr('role', 'button');
    g.append('path').attr('class', 'hex');
    g.append('path').attr('class', 'frost').attr('fill', 'url(#frostP)');
    g.append('g').attr('class', 'cracks');
    g.append('path').attr('class', 'shine').attr('fill', 'url(#shineG)');
    g.append('path').attr('class', 'edge').attr('fill', 'none');
    g.append('text').attr('class', 'iso'); g.append('text').attr('class', 'num');
    return g;
  });
  const hd = hexD(r * 0.92);
  panes.attr('transform', i => `translate(${L.pos[i][0].toFixed(1)},${L.pos[i][1].toFixed(1)})`)
    .attr('aria-label', i => { const lk = look(i); return `${D.name[i]}: ${lk ? (S.measure === 'change' ? lk.label + ' points' : 'score ' + lk.label) : 'not scored'}`; })
    .each(function (i) {
      const g = d3.select(this), lk = look(i);
      g.classed('empty', !lk).classed('lit', !!lk && lk.lit).classed('pinned', S.pin === i);
      g.select('.hex').attr('d', hd).attr('fill', lk ? lk.fill : 'none').attr('fill-opacity', lk ? 0.94 : 0);
      g.select('.frost').attr('d', hd).attr('opacity', lk ? lk.frost : 0);
      if (!CRACKS.has(i)) CRACKS.set(i, cracksFor(i));
      const ck = lk ? lk.cracks : 0, dark = lk && paneL(lk.s) > 60;
      g.select('.cracks').selectAll('path').data(CRACKS.get(i)).join('path').attr('class', 'crack')
        .attr('d', d => d).attr('transform', `scale(${r * 0.92})`).attr('vector-effect', 'non-scaling-stroke')
        .attr('stroke', dark ? 'rgba(4,12,16,.55)' : 'rgba(225,240,245,.55)').attr('stroke-width', 0.9).attr('opacity', (d, k) => k < ck ? 1 : 0);
      g.select('.shine').attr('d', hd).attr('opacity', lk ? 0.35 + 0.65 * lk.s / 100 : 0.15);
      g.select('.edge').attr('d', hd).attr('stroke', lk ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.18)').attr('stroke-width', 1).attr('stroke-dasharray', lk ? null : '2,2');
      const tc = !lk ? 'var(--text-3)' : paneL(lk.s) > 62 ? '#061218' : '#eaf4f6';
      g.select('.iso').attr('y', -r * 0.16).attr('font-size', (r * 0.4).toFixed(1)).attr('fill', tc).attr('opacity', showIso ? 0.85 : 0).text(D.iso3[i]);
      g.select('.num').attr('y', showIso ? r * 0.44 : r * 0.2).attr('font-size', (r * (showIso ? 0.5 : 0.58)).toFixed(1)).attr('fill', tc).attr('opacity', showNum ? 1 : 0).text(lk ? lk.label : '–');
    })
    .classed('filtered-out', i => !shown.has(i))
    .on('pointerenter', (e, i) => { showTip(e, tipHtml(i)); d3.select(e.currentTarget).raise(); })
    .on('pointermove', moveTip).on('pointerleave', hideTip)
    .on('click', (e, i) => { e.stopPropagation(); pin(S.pin === i ? -1 : i); writeUrl(); })
    .on('keydown', (e, i) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pin(i); writeUrl(); } });
  svg.on('click', () => { if (S.pin >= 0) { pin(-1); writeUrl(); } });
  // camera: zoom into the chosen region
  let k = 1, tx = 0, ty = 0;
  if (S.region >= 0) {
    const ids = d3.range(D.n).filter(i => D.region[i] === S.region);
    const [ax, bx] = d3.extent(ids, i => L.pos[i][0]), [ay, by] = d3.extent(ids, i => L.pos[i][1]);
    const bw = bx - ax + 2.4 * r, bh = by - ay + 2.4 * r;
    k = Math.min(3.2, W / bw, H / bh); tx = W / 2 - k * (ax + bx) / 2; ty = H / 2 - k * (ay + by) / 2;
  }
  cam.transition().duration(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 750).attr('transform', `translate(${tx},${ty}) scale(${k})`);
  svg.select('path.frame').transition().duration(750).attr('opacity', S.region >= 0 ? 0.25 : 1);
  const n = shown.size;
  svg.attr('aria-label', `World map of ${n} countries as glass panes, ${S.measure === 'change' ? `showing change in score from ${baseYear()} to ${S.y1}` : `showing CPI scores for ${S.y1}`}.`);
  const missing = d3.range(D.n).filter(i => shown.has(i) && !look(i)).length;
  $('heroNote').textContent = (S.measure === 'change'
    ? `Each pane is a country. Brighter, glowing glass grew clearer (cleaner) between ${baseYear()} and ${S.y1}; frosted and cracked glass clouded over.`
    : `Each pane is a country. The clearer and brighter the glass, the cleaner its public sector is seen to be (0 = highly corrupt, 100 = very clean).`) +
    (missing ? ` ${missing} ${missing === 1 ? 'country was' : 'countries were'} not scored ${S.measure === 'change' ? 'in both years' : 'in ' + S.y1} (dashed outline).` : '') + ' Click a pane to read its card.';
  highlight(storyHL);
}
function highlight(fn) {
  const shown = new Set(filtered());
  d3.select('#hero').selectAll('g.pane').classed('dim', i => !shown.has(i) || (fn ? !fn(i) : false));
}

// sparkline (svg string) for a country, with its region's average
function spark(i, w, h, opts = {}) {
  const R = YEARS.map(y => ranks(y).regAvg[D.region[i]]);
  const own = YEARS.map(yr => [yr, at(i, yr)]), reg = YEARS.map((yr, k) => [yr, R[k]]);
  const ext = d3.extent([...own, ...reg].map(d => d[1]).filter(v => v != null));
  const x = d3.scaleLinear().domain([Y0, Y1]).range([4, w - 22]), y = d3.scaleLinear().domain([Math.max(0, ext[0] - 8), Math.min(100, ext[1] + 8)]).range([h - 12, 4]);
  const ln = d3.line().defined(d => d[1] != null).x(d => x(d[0])).y(d => y(d[1]));
  const last = own.filter(d => d[1] != null).at(-1);
  const acc = 'var(--accent-s)';
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    ${y.domain()[0] < 50 && y.domain()[1] > 50 ? `<line x1="4" x2="${w - 22}" y1="${y(50)}" y2="${y(50)}" stroke="#2a3743" stroke-dasharray="2,3"/><text x="${w - 20}" y="${y(50) + 3}" fill="#4d5c68" font-size="8.5">50</text>` : ''}
    <path d="${ln(reg)}" fill="none" stroke="#6f7f8c" stroke-width="1.2" stroke-dasharray="3,2"/>
    <path d="${ln(own)}" fill="none" stroke="${acc}" stroke-width="2.2" style="filter:drop-shadow(0 0 3px ${acc})"/>
    <line x1="${x(S.y1)}" x2="${x(S.y1)}" y1="2" y2="${h - 12}" stroke="#ffffff" stroke-opacity=".25"/>
    ${last ? `<circle cx="${x(last[0])}" cy="${y(last[1])}" r="3" fill="#fff"/><text x="${x(last[0]) + 5}" y="${y(last[1]) + 4}" fill="#fff" font-size="11" font-weight="700">${last[1]}</text>` : ''}
    <text x="4" y="${h - 1}" fill="#6f7f8c" font-size="9.5">${Y0}</text><text x="${w - 22}" y="${h - 1}" fill="#6f7f8c" font-size="9.5" text-anchor="end">${Y1}</text>
    ${opts.legend ? `<text x="${w / 2}" y="${h - 1}" fill="#6f7f8c" font-size="9.5" text-anchor="middle">— ${D.name[i].length > 14 ? 'country' : D.name[i]}  ┄ region avg</text>` : ''}
  </svg>`;
}
function tipHtml(i) {
  const s = cur(i), R = ranks(S.y1), c = chg(i), r = D.region[i];
  if (s == null) return `<div class="tt">${D.name[i]}</div><div class="pill">${regionName(r)}</div><div style="color:var(--text-2);margin-top:4px">Not scored in ${S.y1}.</div>${spark(i, 220, 70)}`;
  const vs = Math.round(s - R.regAvg[r]);
  return `<div class="pill">${regionName(r)}</div><div class="tt" style="font-size:14px">${D.name[i]} <span style="margin-left:auto;font-size:18px;color:#fff">${s}</span></div>
    <table><tr><td>Clarity</td><td class="n">${CONFIG.bands[bandOf(s)].name}</td></tr>
    <tr><td>Rank, ${S.y1}</td><td class="n">${R.rk[i]} of ${R.total}</td></tr>
    <tr><td>In region</td><td class="n">${R.rr[i]} of ${R.size[r]}</td></tr>
    <tr><td>vs region average</td><td class="n">${sgn(vs)}</td></tr>
    ${c != null && baseYear() !== S.y1 ? `<tr><td>Since ${baseYear()}</td><td class="n">${sgn(c)}</td></tr>` : ''}</table>${spark(i, 230, 72, { legend: true })}`;
}
function pin(i) {
  S.pin = i; $('findSel').value = i; $('f_find').classList.toggle('on', i >= 0);
  d3.select('#hero').selectAll('g.pane').classed('pinned', j => j === i);
  if (i >= 0) { showCard(i); d3.select('#hero').selectAll('g.pane').filter(j => j === i).raise(); } else $('card').hidden = true;
  refreshOptions();
}
function showCard(i) {
  const s = cur(i), R = ranks(S.y1), r = D.region[i], c = $('card');
  const ci = S.y1 === Y1 && D.se[i] ? [Math.round(D.score[i] - 1.645 * D.se[i]), Math.round(D.score[i] + 1.645 * D.se[i])] : null;
  const ch = YEARS.map(y => at(i, y)).filter(v => v != null);
  c.innerHTML = `<button class="x" type="button" aria-label="Close">×</button><div class="pill" style="font:700 10px ui-monospace,monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--accent-hi)">${regionName(r)}</div><h4>${D.name[i]}</h4>
    ${s == null ? `<div class="meta">Not scored in ${S.y1}.</div>` : `<div class="score"><b>${s}</b><span>/ 100 · ${CONFIG.bands[bandOf(s)].name.toLowerCase()} glass</span></div>
    <table><tr><td>Rank in ${S.y1}</td><td class="n">${R.rk[i]} of ${R.total}</td></tr>
    <tr><td>Rank in ${regionName(r)}</td><td class="n">${R.rr[i]} of ${R.size[r]}</td></tr>
    <tr><td>Region average</td><td class="n">${Math.round(R.regAvg[r])}</td></tr>
    ${ci ? `<tr><td>Likely range (90%)</td><td class="n">${ci[0]}–${ci[1]}</td></tr>` : ''}
    ${ch.length > 1 ? `<tr><td>Lowest, highest since ${Y0}</td><td class="n">${d3.min(ch)}, ${d3.max(ch)}</td></tr>` : ''}</table>`}
    ${spark(i, 262, 92, { legend: true })}
    <div class="meta">Esc or click the map to close.</div>`;
  c.hidden = false; c.querySelector('.x').onclick = () => { pin(-1); writeUrl(); };
}

// ---------- dock: years, with the average score as a sparkline ----------
function renderDock() {
  const el = $('timeline'), W = el.clientWidth, H = el.clientHeight; if (!W) return;
  const f = filtered('band');
  const avg = YEARS.map(y => [y, d3.mean(f.filter(i => at(i, y) != null), i => at(i, y))]);
  const x = d3.scaleBand().domain(YEARS).range([2, W - 2]).padding(0.12);
  const y = d3.scaleLinear().domain([d3.min(avg, d => d[1]) - 4 || 0, d3.max(avg, d => d[1]) + 2 || 100]).range([H - 14, 4]);
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('viewBox', `0 0 ${W} ${H}`);
  const inR = yr => yr >= S.y0 && yr <= S.y1;
  svg.selectAll('rect.rng').data([0]).join('rect').attr('class', 'rng').attr('x', x(S.y0)).attr('width', x(S.y1) + x.bandwidth() - x(S.y0)).attr('y', 1).attr('height', H - 2).attr('rx', 6)
    .attr('fill', 'var(--accent-s)').attr('fill-opacity', S.measure === 'change' ? 0.12 : 0.05).attr('stroke', 'var(--accent-s)').attr('stroke-opacity', S.measure === 'change' ? 0.6 : 0.2);
  const g = svg.selectAll('g.yr').data(YEARS).join(en => { const g = en.append('g').attr('class', 'yr'); g.append('rect').attr('class', 'hit'); g.append('rect').attr('class', 'bar'); g.append('text'); return g; });
  g.select('rect.hit').attr('x', d => x(d)).attr('width', x.bandwidth()).attr('y', 0).attr('height', H).attr('fill', 'transparent');
  g.select('rect.bar').attr('x', d => x(d) + x.bandwidth() * 0.3).attr('width', x.bandwidth() * 0.4).attr('rx', 2)
    .attr('y', (d, k) => avg[k][1] != null ? y(avg[k][1]) : H - 14).attr('height', (d, k) => avg[k][1] != null ? H - 14 - y(avg[k][1]) : 0)
    .attr('fill', d => d === S.y1 ? 'var(--accent-s)' : inR(d) && S.measure === 'change' ? 'var(--accent-hi)' : '#2c3a46')
    .style('filter', d => d === S.y1 ? 'drop-shadow(0 0 5px var(--accent-s))' : null);
  g.select('text').attr('x', d => x(d) + x.bandwidth() / 2).attr('y', H - 2).attr('text-anchor', 'middle').classed('on', d => d === S.y1 || (S.measure === 'change' && d === S.y0)).text(d => (W < 420 ? "'" + String(d).slice(2) : d));
  g.on('pointerenter', (e, d) => { const k = d - Y0; showTip(e, `<div class="tt">${d}</div><table><tr><td>Average score</td><td class="n">${avg[k][1] != null ? avg[k][1].toFixed(1) : '–'}</td></tr><tr><td>Countries scored</td><td class="n">${f.filter(i => at(i, d) != null).length}</td></tr></table>`); })
    .on('pointermove', moveTip).on('pointerleave', hideTip);
  // click a year to show it; drag across years to compare two (Change)
  let start = null;
  const yrAt = e => { const [px] = d3.pointer(e, svg.node()); return YEARS[Math.max(0, Math.min(YEARS.length - 1, Math.floor((px - 2) / x.step())))]; };
  svg.on('pointerdown', e => { start = yrAt(e); svg.node().setPointerCapture?.(e.pointerId); })
    .on('pointerup', e => {
      if (start == null) return; const end = yrAt(e);
      if (end === start) { S.y1 = end; if (S.y0 >= S.y1) S.y0 = Y0; }
      else { S.y0 = Math.min(start, end); S.y1 = Math.max(start, end); S.measure = 'change'; }
      start = null; if (story) endStory(); stopPlay(); update();
    });
  svg.on('dblclick', () => { S.y0 = Y0; S.y1 = Y1; update(); });
  $('yearText').textContent = S.measure === 'change' ? `${baseYear()} → ${S.y1}` : S.y1;
  $('yearHint').textContent = S.measure === 'change' ? 'drag to compare two years' : 'click a year · drag to compare';
}

// ---------- supporting charts (theme-aware shades of the same hue) ----------
const bandCol = s => pal()[Math.max(0, bandOf(s))];
function svgFor(id, H) { const el = $(id), W = el.clientWidth || 520; el.innerHTML = ''; return [d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H), W]; }
function emptyIn(id, msg) { $(id).innerHTML = `<div class="empty">${msg}</div>`; }

function renderTop() {
  const f = filtered().filter(i => cur(i) != null).sort((a, b) => cur(b) - cur(a) || d3.ascending(D.name[a], D.name[b]));
  if (!f.length) return emptyIn('topChart', 'No country matches these filters.');
  const n = Math.min(10, Math.ceil(f.length / 2)), top = f.slice(0, n), bot = f.slice(-Math.min(10, f.length - n)).reverse();
  const R = ranks(S.y1), rh = 23, H = 30 + Math.max(top.length, bot.length) * rh;
  const [svg, W] = svgFor('topChart', H), colW = (W - 24) / 2;
  $('topHint').textContent = `The ${n} highest and ${bot.length} lowest scores in ${S.y1}${S.region >= 0 ? ' in ' + regionName(S.region) : ''}. Click a bar to read the country's card.`;
  [[top, 0, 'Clearest'], [bot, colW + 24, 'Most clouded']].forEach(([list, x0, head]) => {
    const g = svg.append('g').attr('transform', `translate(${x0},0)`), lw = Math.min(150, colW * 0.5), x = d3.scaleLinear().domain([0, 100]).range([0, colW - lw - 30]);
    g.append('text').attr('class', 'bold').attr('y', 12).text(head);
    list.forEach((i, k) => {
      const row = g.append('g').attr('class', 'clk').attr('transform', `translate(0,${24 + k * rh})`).on('click', () => { pin(i); writeUrl(); $('stage').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); })
        .on('pointerenter', e => showTip(e, tipHtml(i))).on('pointermove', moveTip).on('pointerleave', hideTip);
      row.append('text').attr('class', 'sub').attr('y', 14).text(R.rk[i]);
      row.append('text').attr('class', 'lbl').attr('x', 26).attr('y', 14).text(D.name[i].length > Math.floor((lw - 30) / 6.6) ? D.name[i].slice(0, Math.floor((lw - 30) / 6.6) - 1) + '…' : D.name[i]);
      row.append('rect').attr('x', lw).attr('y', 4).attr('height', rh - 9).attr('rx', 4).attr('width', Math.max(2, x(cur(i)))).attr('fill', bandCol(cur(i)));
      row.append('text').attr('class', 'lbl').attr('x', lw + x(cur(i)) + 5).attr('y', 14).style('font-weight', 700).text(cur(i));
    });
  });
}

function renderRegions() {
  const f = filtered('region').filter(i => cur(i) != null), R = ranks(S.y1);
  if (!f.length) return emptyIn('regionChart', 'No country matches these filters.');
  const rows = REG_ORDER, rh = 40, lw = 170, H = rows.length * rh + 26;
  const [svg, W] = svgFor('regionChart', H), x = d3.scaleLinear().domain([0, 100]).range([lw, W - 30]);
  svg.append('g').attr('class', 'axis gridline').attr('transform', `translate(0,${H - 20})`).call(d3.axisBottom(x).tickValues([0, 25, 50, 75, 100]).tickSize(-(H - 26))).call(a => a.select('.domain').remove());
  const gavg = d3.mean(f, cur);
  svg.append('line').attr('x1', x(gavg)).attr('x2', x(gavg)).attr('y1', 0).attr('y2', H - 20).attr('stroke', 'var(--text-3)').attr('stroke-dasharray', '4,3');
  svg.append('text').attr('class', 'sub').attr('x', x(gavg) + 4).attr('y', H - 24).text(`all ${Math.round(gavg)}`);
  const jit = rngFrom(11);
  rows.forEach((r, k) => {
    const list = f.filter(i => D.region[i] === r), y0 = k * rh + 4;
    const g = svg.append('g').attr('class', 'clk').attr('opacity', S.region >= 0 && S.region !== r ? 0.35 : 1);
    g.append('rect').attr('x', 0).attr('y', y0).attr('width', W).attr('height', rh - 4).attr('fill', 'transparent').on('click', () => { S.region = S.region === r ? -1 : r; update(); $('stage').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
    g.append('text').attr('class', 'lbl').attr('y', y0 + 15).text(regionName(r)).style('pointer-events', 'none');
    g.append('text').attr('class', 'sub').attr('y', y0 + 29).text(list.length ? `${list.length} countries · avg ${Math.round(d3.mean(list, cur))}` : 'none in these filters').style('pointer-events', 'none');
    list.forEach(i => g.append('circle').attr('cx', x(cur(i))).attr('cy', y0 + 18 + (jit() - 0.5) * 16).attr('r', 4.2).attr('fill', bandCol(cur(i))).attr('stroke', 'var(--card)').attr('stroke-width', 0.8)
      .on('pointerenter', e => showTip(e, tipHtml(i))).on('pointermove', moveTip).on('pointerleave', hideTip).on('click', e => { e.stopPropagation(); pin(i); writeUrl(); }));
    if (list.length) { const a = d3.mean(list, cur); g.append('rect').attr('x', x(a) - 1.5).attr('y', y0 + 4).attr('width', 3).attr('height', 28).attr('rx', 1.5).attr('fill', 'var(--accent)').style('filter', 'drop-shadow(0 0 4px var(--accent))').style('pointer-events', 'none'); }
  });
}

function renderMoves() {
  const b = baseYear(), f = filtered().filter(i => chg(i) != null).sort((p, q) => chg(q) - chg(p));
  $('moveHint').textContent = `Largest rises and falls in score from ${b} to ${S.y1}. Drag across years in the dock to change the two years.`;
  if (b === S.y1 || !f.length) return emptyIn('moveChart', b === S.y1 ? 'Choose two different years in the dock to compare.' : 'No country was scored in both years under these filters.');
  const n = Math.min(7, Math.ceil(f.length / 2)), up = f.slice(0, n).filter(i => chg(i) > 0), dn = f.slice(-n).reverse().filter(i => chg(i) < 0);
  const list = [...up, ...dn.reverse()], rh = 22, lw = 150, H = list.length * rh + 34 + (up.length && dn.length ? 10 : 0);
  if (!list.length) return emptyIn('moveChart', 'Every country held steady between these years.');
  const [svg, W] = svgFor('moveChart', H);
  const lo = d3.min(list, i => Math.min(at(i, b), cur(i))), hi = d3.max(list, i => Math.max(at(i, b), cur(i)));
  const x = d3.scaleLinear().domain([Math.max(0, lo - 5), Math.min(100, hi + 5)]).range([lw, W - 50]);
  svg.append('g').attr('class', 'axis gridline').attr('transform', `translate(0,${H - 18})`).call(d3.axisBottom(x).ticks(6).tickSize(-(H - 26))).call(a => a.select('.domain').remove());
  const acc = pal()[0 + (S.theme === 'dark' ? 0 : 0)], dim = pal()[4];
  list.forEach((i, k) => {
    const yy = 8 + k * rh + (k >= up.length && up.length ? 10 : 0) + 6, a = at(i, b), c = cur(i), d = c - a;
    const g = svg.append('g').attr('class', 'clk').on('click', () => { pin(i); writeUrl(); }).on('pointerenter', e => showTip(e, tipHtml(i))).on('pointermove', moveTip).on('pointerleave', hideTip);
    g.append('rect').attr('x', 0).attr('y', yy - 10).attr('width', W).attr('height', rh).attr('fill', 'transparent');
    g.append('text').attr('class', 'lbl').attr('y', yy + 4).text(D.name[i].length > 19 ? D.name[i].slice(0, 18) + '…' : D.name[i]);
    g.append('line').attr('x1', x(a)).attr('x2', x(c) + (d > 0 ? -5 : 5)).attr('y1', yy).attr('y2', yy).attr('stroke', d > 0 ? acc : dim).attr('stroke-width', 2.5);
    g.append('circle').attr('cx', x(a)).attr('cy', yy).attr('r', 3.5).attr('fill', 'var(--card)').attr('stroke', 'var(--text-3)').attr('stroke-width', 1.5);
    g.append('path').attr('d', d > 0 ? 'M0,-5L7,0L0,5Z' : 'M0,-5L-7,0L0,5Z').attr('transform', `translate(${x(c) + (d > 0 ? -6 : 6)},${yy})`).attr('fill', d > 0 ? acc : dim);
    g.append('text').attr('class', 'bold').attr('x', Math.max(x(a), x(c)) + 8).attr('y', yy + 4).text(`${sgn(d)} (${c})`);
  });
  if (up.length && dn.length) svg.append('line').attr('x1', 0).attr('x2', W).attr('y1', 8 + up.length * rh + 6).attr('y2', 8 + up.length * rh + 6).attr('stroke', 'var(--line)');
  svg.append('text').attr('class', 'sub').attr('x', W).attr('y', 10).attr('text-anchor', 'end').text(`○ ${b}  ▸ ${S.y1}`);
}

function renderTrend() {
  const f = filtered('region'), H = 260, m = { t: 12, r: 150, b: 22, l: 30 };
  const [svg, W] = svgFor('trendChart', H);
  const series = REG_ORDER.map(r => ({ r, v: YEARS.map(y => { const l = f.filter(i => D.region[i] === r && at(i, y) != null); return [y, l.length ? d3.mean(l, i => at(i, y)) : null]; }) })).filter(s => s.v.some(d => d[1] != null));
  if (!series.length) return emptyIn('trendChart', 'No country matches these filters.');
  const x = d3.scaleLinear().domain([Y0, Y1]).range([m.l, W - m.r]);
  const all = series.flatMap(s => s.v.map(d => d[1])).filter(v => v != null);
  const y = d3.scaleLinear().domain([Math.max(0, d3.min(all) - 5), Math.min(100, d3.max(all) + 5)]).nice().range([H - m.b, m.t]);
  svg.append('g').attr('class', 'axis gridline').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r))).call(a => a.select('.domain').remove());
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(YEARS.length).tickFormat(d3.format('d')));
  svg.append('line').attr('x1', x(S.y1)).attr('x2', x(S.y1)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', 'var(--accent)').attr('stroke-opacity', 0.5).attr('stroke-dasharray', '3,3');
  const P = pal(), ln = d3.line().defined(d => d[1] != null).x(d => x(d[0])).y(d => y(d[1]));
  // end labels, nudged apart
  const ends = series.map(s => ({ s, y: y(s.v.filter(d => d[1] != null).at(-1)[1]) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 13) ends[k].y = ends[k - 1].y + 13;
  series.forEach((s, k) => {
    const on = S.region < 0 || S.region === s.r, col = P[Math.min(5, REG_ORDER.indexOf(s.r))];
    const g = svg.append('g').attr('class', 'clk').attr('opacity', on ? 1 : 0.22).on('click', () => { S.region = S.region === s.r ? -1 : s.r; update(); });
    g.append('path').attr('d', ln(s.v)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', on && S.region >= 0 ? 3 : 2);
    g.append('path').attr('d', ln(s.v)).attr('fill', 'none').attr('stroke', 'transparent').attr('stroke-width', 12)
      .on('pointerenter', e => showTip(e, `<div class="tt">${regionName(s.r)}</div><table>${s.v.map(d => `<tr><td>${d[0]}</td><td class="n">${d[1] != null ? d[1].toFixed(1) : '–'}</td></tr>`).join('')}</table>`)).on('pointermove', moveTip).on('pointerleave', hideTip);
    const last = s.v.filter(d => d[1] != null).at(-1), e = ends.find(o => o.s === s);
    g.append('circle').attr('cx', x(last[0])).attr('cy', y(last[1])).attr('r', 3).attr('fill', col);
    g.append('text').attr('class', 'lbl').attr('x', x(Y1) + 8).attr('y', e.y + 4).text(`${Math.round(last[1])}  ${regionName(s.r).replace('Eastern Europe & Central Asia', 'E. Europe & C. Asia').replace('Middle East & North Africa', 'Mid. East & N. Africa')}`);
  });
}

// ---------- story + playback (one dock) ----------
let SCENES = [];
function buildScenes() {
  const R = ranks(Y1), all = d3.range(D.n), sc = i => D.score[i];
  const below = all.filter(i => sc(i) < 50), hi = d3.max(all, sc), lo = d3.min(all, sc);
  const sorted = all.slice().sort((a, b) => sc(b) - sc(a));
  const top10 = sc(sorted[9]), bot10 = sc(sorted[D.n - 10]);
  const who = v => all.filter(i => sc(i) === v).map(i => D.name[i]);
  const ra = r => Math.round(R.regAvg[r]);
  const ch = i => { const a = at(i, Y0); return a == null ? null : sc(i) - a; };
  const withCh = all.filter(i => ch(i) != null).sort((a, b) => ch(b) - ch(a));
  const up = withCh.filter(i => ch(i) >= CONFIG.moveMin), dn = withCh.filter(i => ch(i) <= -CONFIG.moveMin);
  const list = arr => arr.map(i => `${D.name[i]} (${sgn(ch(i))})`);
  const next = v => { const l = sorted.map(sc).filter(s => s < v); return l[0]; };
  const second = next(hi), lowUp = sorted.map(sc).filter(s => s > lo).reverse();
  return [
    { big: fmt(D.n), small: 'countries', title: `${D.n} panes of glass`, body: `Each pane is a country. The clearer and brighter the glass, the cleaner experts and business people judge its public sector to be, from 0 (highly corrupt) to 100 (very clean). The world average in 2020 was <b>${Math.round(R.avg)}</b>.`, hl: null, state: { measure: 'score', y0: Y0, y1: Y1 } },
    { big: fmt(below.length), small: 'score below 50', title: `${below.length === Math.round(D.n * 2 / 3) ? 'Two in three' : 'More than two in three'} are clouded`, body: `<b>${below.length}</b> of ${D.n} countries (${Math.round(below.length / D.n * 100)}%) score below 50. For most of the world's people, the glass between them and those who govern them is frosted.`, hl: i => sc(i) < 50, state: { measure: 'score', y0: Y0, y1: Y1 } },
    { big: String(hi), small: who(hi).join(' · '), title: 'The clearest glass', body: `<b>${who(hi).join(' and ')}</b> lead with ${hi}, followed by ${who(second).join(', ').replace(/, ([^,]*)$/, ' and $1')} (${second}). Western Europe & EU averages <b>${ra(0)}</b>, the highest of any region.`, hl: i => sc(i) >= top10, state: { measure: 'score', y0: Y0, y1: Y1 } },
    { big: String(lo), small: who(lo).join(' · '), title: 'Where the glass is darkest', body: `<b>${who(lo).join(' and ')}</b> score ${lo}, then ${who(lowUp[0]).join(' and ')} (${lowUp[0]}) and ${who(lowUp[1]).join(' and ')} (${lowUp[1]}). Sub-Saharan Africa averages <b>${ra(5)}</b>. A low score describes how a public sector is seen, not the people who live with it, and who often pay its price.`, hl: i => sc(i) <= bot10, state: { measure: 'score', y0: Y0, y1: Y1 } },
    { big: `${up.length} · ${dn.length}`, small: 'clearer · cloudier', title: `Clearer and cloudier since ${Y0}`, body: `Between ${Y0} and ${Y1}, <b>${up.length}</b> countries grew clearer by ${CONFIG.moveMin} points or more, led by ${list(up.slice(0, 3)).join(', ')}. <b>${dn.length}</b> clouded over, including ${list(dn.slice(-3).reverse()).join(', ')}. Most moved only a little.`, hl: i => { const c = chg(i); return c != null && Math.abs(c) >= CONFIG.moveMin; }, state: { measure: 'change', y0: Y0, y1: Y1 } },
    { big: '↻', small: 'your turn', title: 'Look through the glass', body: 'Press ▶ to watch eight years of scores clear and cloud, switch to <b>Change</b>, focus a region, or find a country and read its card.', hl: null, state: { measure: 'score', y0: Y0, y1: Y1 } }
  ];
}
function startStory() { stopPlay(); SCENES = buildScenes(); story = { k: 0 }; S.region = -1; S.band = -1; $('storyBtn').setAttribute('aria-pressed', 'true'); showScene(); }
function showScene() {
  const sc = SCENES[story.k], el = $('story');
  Object.assign(S, sc.state); storyHL = sc.hl;
  el.innerHTML = `<div class="big"><b>${sc.big}</b><small>${sc.small}</small></div><div class="step">Story · ${story.k + 1} of ${SCENES.length}</div><h3>${sc.title}</h3><p>${sc.body}</p>
    <div class="nav"><button class="primary" id="sNext" type="button">${story.k < SCENES.length - 1 ? 'Next ›' : 'Explore'}</button><button id="sSkip" type="button">${story.k < SCENES.length - 1 ? 'Skip' : 'Close'}</button></div>
    <div class="bars">${SCENES.map((_, k) => `<i class="${k <= story.k ? 'done' : ''}"></i>`).join('')}</div>`;
  el.classList.add('on'); $('stage').classList.add('storying'); $('storyLabel').textContent = `Story ${story.k + 1}/${SCENES.length}`;
  $('sNext').onclick = () => { if (story.k < SCENES.length - 1) { story.k++; showScene(); } else endStory(); };
  $('sSkip').onclick = endStory;
  layoutCache = null; renderAll();
}
function endStory() { story = null; storyHL = null; $('story').classList.remove('on'); $('stage').classList.remove('storying'); $('storyBtn').setAttribute('aria-pressed', 'false'); $('storyLabel').textContent = 'Watch the story'; layoutCache = null; renderAll(); writeUrl(); }
function stopPlay() { if (playing) { clearInterval(playing); playing = null; $('play').textContent = '▶'; } }
function togglePlay() {
  if (playing) { stopPlay(); writeUrl(); return; }
  if (story) endStory();
  if (S.y1 >= Y1) S.y1 = S.measure === 'change' ? S.y0 + 1 : Y0;
  $('play').textContent = '❚❚'; renderAll();
  playing = setInterval(() => { if (S.y1 >= Y1) { stopPlay(); writeUrl(); return; } S.y1++; renderAll(); }, 900);
}

// ---------- table + CSV ----------
function tableRows() {
  const R = ranks(S.y1), b = baseYear();
  return filtered().sort((p, q) => (cur(q) ?? -1) - (cur(p) ?? -1)).map(i => [R.rk[i] ?? '', D.name[i], D.iso3[i], regionName(D.region[i]), cur(i) ?? '', cur(i) != null ? CONFIG.bands[bandOf(cur(i))].name : '', chg(i) ?? '', ...YEARS.map(y => at(i, y) ?? '')]);
}
const tableHead = () => ['Rank', 'Country', 'ISO3', 'Region', `Score ${S.y1}`, 'Clarity', `Change since ${baseYear()}`, ...YEARS.map(String)];
function openTable() {
  const rows = tableRows();
  $('tableTitle').textContent = `${rows.length} countries, ${S.y1}`;
  $('tableWrap').innerHTML = `<table><tr>${tableHead().map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table>`;
  $('tableDlg').showModal();
}
function downloadCsv() {
  const q = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
  const csv = [tableHead(), ...tableRows()].map(r => r.map(q).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `cpi-${S.y1}.csv`; a.click();
}

// ---------- tooltip ----------
const tip = $('tip');
function showTip(e, html) { tip.innerHTML = html; tip.classList.add('on'); moveTip(e); }
function moveTip(e) { const w = tip.offsetWidth, h = tip.offsetHeight; let l = e.clientX + 16, t = e.clientY + 16; if (l + w > innerWidth - 8) l = e.clientX - w - 16; if (t + h > innerHeight - 8) t = Math.max(8, e.clientY - h - 16); tip.style.left = l + 'px'; tip.style.top = t + 'px'; }
function hideTip() { tip.classList.remove('on'); }

// ---------- URL state ----------
function readUrl() {
  const p = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  const yr = v => { const n = +v; return n >= Y0 && n <= Y1 ? n : null; };
  if (p.get('year')) { const y = yr(p.get('year')); if (y) S.y1 = y; }
  if (p.get('base')) { const y = yr(p.get('base')); if (y && y < S.y1) S.y0 = y; }
  if (p.get('years')) { const [a, b] = p.get('years').split(/[-–]/).map(yr); if (a && b && a < b) { S.y0 = a; S.y1 = b; } }
  const rg = (p.get('region') || '').toLowerCase();
  if (rg) { let k = CONFIG.regionCodes.indexOf(rg); if (k < 0) k = D.dict.region.findIndex(x => x.toLowerCase() === rg); if (k >= 0) S.region = k; }
  const bd = (p.get('band') || '').toLowerCase();
  if (bd) { const k = CONFIG.bands.findIndex(b => b.name.toLowerCase() === bd || b.name.toLowerCase().split(' ')[0] === bd); if (k >= 0) S.band = k; }
  if (['score', 'change'].includes(p.get('measure'))) S.measure = p.get('measure');
  const c = (p.get('country') || '').toLowerCase();
  if (c) { const k = d3.range(D.n).find(i => D.iso3[i].toLowerCase() === c || D.name[i].toLowerCase() === c); if (k != null) S.pin = k; }
  if (['dark', 'light'].includes(p.get('theme'))) S.theme = p.get('theme');
  if (p.get('hue') && !isNaN(+p.get('hue'))) HUE.h = +p.get('hue');
  if (p.get('chroma') && !isNaN(+p.get('chroma'))) HUE.c = +p.get('chroma');
  if (p.get('view') === 'hero') document.documentElement.classList.add('hero-only');
  if (p.get('bg') === 'transparent') document.documentElement.classList.add('bg-clear');
}
function writeUrl() {
  if (playing || story) return;
  const p = new URLSearchParams();
  if (S.y1 !== Y1) p.set('year', S.y1);
  if (S.y0 !== Y0) p.set('base', S.y0);
  if (S.region >= 0) p.set('region', CONFIG.regionCodes[S.region]);
  if (S.band >= 0) p.set('band', CONFIG.bands[S.band].name.toLowerCase().split(' ')[0]);
  if (S.measure !== 'score') p.set('measure', S.measure);
  if (S.pin >= 0) p.set('country', D.iso3[S.pin]);
  if (S.theme !== 'dark') p.set('theme', S.theme);
  if (HUE.h !== CONFIG.hue.h) p.set('hue', HUE.h);
  if (HUE.c !== CONFIG.hue.c) p.set('chroma', HUE.c);
  try { history.replaceState(null, '', location.pathname + location.search + (p.toString() ? '#' + p : '')); } catch (e) { /* sandboxed iframe */ }
}
})();
