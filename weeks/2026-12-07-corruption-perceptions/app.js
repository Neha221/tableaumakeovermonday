/* The Integrity Exchange: Corruption Perceptions Index 2020.
   A trading-floor board for 180 countries: a ticker tape, a paging leaderboard and a candlestick quote per country
   (CPI score, 0 = highly corrupt, 100 = very clean; each candle runs from the previous year's score to this year's).
   Static D3, built from template/ and SKILLS.md. Data: data/cpi.json, built by data/prep.py (columnar).

   DATA CONTRACT (every per-country array has length n):
   { n, name[], iso3[], region[] (code into dict.region), score[] (2020), se[] (2020 standard error), rank[] (2020),
     tx[], ty[] (tile grid column/row), hist[][] (score per year from years[0] to years[1], null when not scored),
     years: [2012, 2020], dict: { region: [...] } }
*/
(() => {
'use strict';

const CONFIG = {
  title: 'The Integrity Exchange',
  subtitle: 'How clean does each country\'s public sector look to experts and business people? 180 countries trade on one board, scored from 0 (highly corrupt) to 100 (very clean), with eight years of history behind every quote.',
  data: 'data/cpi.json',
  // ONE hue for the whole app (SKILLS.md §3): terminal green, the phosphor of a trading screen. Preview others with ?hue=NNN&chroma=NN.
  hue: { name: 'Chalk green', h: 148, c: 30 },
  regionCodes: ['weeu', 'ame', 'ap', 'mena', 'eca', 'ssa'],
  bands: [ // score grades (this app's own shorthand, styled like ratings), highest first (= the brightest shade)
    { min: 80, grade: 'AAA', name: 'AAA', range: '80–100' },
    { min: 65, grade: 'AA', name: 'AA', range: '65–79' },
    { min: 50, grade: 'A', name: 'A', range: '50–64' },
    { min: 35, grade: 'BB', name: 'BB', range: '35–49' },
    { min: 25, grade: 'B', name: 'B', range: '25–34' },
    { min: 0, grade: 'C', name: 'C', range: '0–24' }
  ],
  moveMin: 4, // a change of this many points or more counts as a real rise or fall
  foot: 'Source: Transparency International, Corruption Perceptions Index 2012–2020 (scores and 2020 standard errors as compiled in github.com/fsolt/transparency-international-cpi). ' +
    'The CPI scores how corrupt each country\'s public sector is perceived to be by experts and business people, from 0 (highly corrupt) to 100 (very clean). It describes perceptions of institutions, not the people who live there. ' +
    'Regions follow Transparency International\'s six CPI regions. Scores are comparable from 2012 onwards; small changes can sit within the margin of error (the wick on each candle is the 90% likely range). The world and regional quotes are linked year to year through the countries scored in both years, so a change in which countries were scored does not move them. Grades (AAA to C) are this app\'s own shorthand for score bands, not credit ratings. ' +
    'Rebuilt from Neha Sharma\'s first Tableau Public viz, "Analysis of Global Corruption Perception Index 2020".'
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
  st.setProperty('--g-up', hclHex(m.h, m.c + 8, 86));
  st.setProperty('--g-dn', hclHex(m.h, m.c * 0.7, 56));
  st.setProperty('--glow', d3.color(acc).copy({ opacity: dark ? 0.16 : 0.1 }).formatRgb());
  st.setProperty('--glow-s', d3.color(accS).copy({ opacity: 0.17 }).formatRgb());
  st.setProperty('--glow-hi', d3.color(hclHex(m.h, m.c + 10, 82)).copy({ opacity: 0.85 }).formatRgb());
  st.setProperty('--zone-line', acc);
}

// ---------- state ----------
const fmt = d3.format(','), sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v);
const $ = id => document.getElementById(id);
let D, S, Y0, Y1, YEARS, story = null, storyHL = null, playing = null, REG_ORDER;
const DEFAULT = () => ({ y0: Y0, y1: Y1, region: -1, band: -1, tab: 'top', pin: -1, theme: S ? S.theme : 'dark' });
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
  $('title').innerHTML = `The Integrity <span class="glass">Exchange</span>`;
  $('subtitle').textContent = CONFIG.subtitle; $('foot').textContent = CONFIG.foot;
  $('tip').classList.add('screen');
  buildControls(); applyTheme(); renderAll();
  const p = new URLSearchParams(location.search);
  const hasState = ['story', 'region', 'band', 'country', 'year', 'base', 'measure', 'board'].some(k => p.has(k)) || location.hash.length > 1;
  if (!hasState) startStory();
  let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { renderAll(); }, 120); });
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
  [['region', 'Region', 'All regions'], ['band', 'Grade', 'All grades']].forEach(([key, label]) => {
    const l = document.createElement('label'); l.className = 'fsel'; l.id = 'f_' + key;
    l.innerHTML = `<span>${label}</span><select aria-label="${label}"></select>`;
    l.querySelector('select').addEventListener('change', e => { S[key] = +e.target.value; if (story) endStory(); update(); });
    host.appendChild(l);
  });
  const fs = $('findSel');
  fs.add(new Option('A country…', -1));
  d3.range(D.n).sort((a, b) => d3.ascending(D.name[a], D.name[b])).forEach(i => fs.add(new Option(D.name[i], i)));
  fs.addEventListener('change', () => { pin(+fs.value); writeUrl(); });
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
  set('band', CONFIG.bands.map((b, k) => [k, `${b.grade} · ${b.range}`]), bc, 'All grades');
  $('findSel').value = S.pin; $('f_find').classList.toggle('on', S.pin >= 0);
  $('reset').classList.toggle('on', S.region >= 0 || S.band >= 0 || S.pin >= 0 || S.y0 !== Y0 || S.y1 !== Y1 || S.tab !== 'top');
}
function applyTheme() { document.documentElement.dataset.theme = S.theme; applyPalette(); $('themeBtn').textContent = S.theme === 'dark' ? '☀ Light' : '☾ Dark'; }
function update() { renderAll(); writeUrl(); }

// ---------- render ----------
function renderAll() { refreshOptions(); renderKpis(); renderLegend(); renderHero(); renderDock(); renderTop(); renderRegions(); renderMoves(); renderTrend(); }

function renderKpis() {
  const f = filtered().filter(i => cur(i) != null), R = ranks(S.y1);
  const sc = f.map(cur), avg = d3.mean(sc), hi = d3.max(sc), lo = d3.min(sc);
  const who = v => names(f.filter(i => cur(i) === v).map(i => D.name[i]));
  const below = f.filter(i => cur(i) < 50).length;
  const scope = S.region >= 0 ? regionName(S.region) : 'worldwide';
  let third;
  if (isMove()) {
    const c = f.map(chg).filter(v => v != null), up = c.filter(v => v >= CONFIG.moveMin).length, dn = c.filter(v => v <= -CONFIG.moveMin).length;
    third = [`${up}<small>/ ${dn}</small>`, 'Rose / fell', `by ${CONFIG.moveMin}+ points since ${baseYear()}`];
  } else third = [fmt(below), 'Score below 50', f.length ? `${Math.round(below / f.length * 100)}% of these countries` : ''];
  const cells = f.length ? [
    [fmt(f.length), 'Countries', S.region >= 0 ? scope : `scored in ${S.y1}`],
    [`${Math.round(avg)}<small>/100</small>`, 'Average score', isMove() ? (() => { const q = quoteSeries(-1).v, d = Math.round((q[S.y1 - Y0] - q[baseYear() - Y0]) * 10) / 10; return `average ${sgn(d)} since ${baseYear()}`; })() : `world average ${Math.round(R.avg)}`],
    third,
    [`${hi}`, 'Highest', who(hi)],
    [`${lo}`, 'Lowest', who(lo)]
  ] : [['0', 'Countries', 'none match these filters'], ['–', 'Average score', ''], ['–', isMove() ? 'Rose / fell' : 'Score below 50', ''], ['–', 'Highest', ''], ['–', 'Lowest', '']];
  $('kpis').innerHTML = cells.map(([v, l, s]) => `<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="s" title="${s}">${s}</div></div>`).join('');
  // insight sentence
  if (!f.length) { $('insight').textContent = 'No country matches these filters. Clear a filter to see more of the board.'; return; }
  const where = S.region >= 0 ? `the ${f.length} countries of <b>${regionName(S.region)}</b>` : `<b>${f.length}</b> countries`;
  let txt = `In <b>${S.y1}</b>, ${where} average <b>${Math.round(avg)}</b> out of 100, and ${below === 0 ? 'none' : `<b>${below}</b> (${Math.round(below / f.length * 100)}%)`} score below 50. The highest score is <b>${who(hi)}</b>'s (${hi}); the lowest, <b>${who(lo)}</b>'s (${lo}).`;
  if (isMove()) { const c = f.filter(i => chg(i) != null).sort((a, b) => chg(b) - chg(a)); if (c.length) txt += ` Since ${baseYear()}, <b>${D.name[c[0]]}</b> rose most (${sgn(chg(c[0]))}) and <b>${D.name[c.at(-1)]}</b> fell most (${sgn(chg(c.at(-1)))}).`; }
  $('insight').innerHTML = txt;
}

function legendItems() {
  const c = new Array(6).fill(0); filtered('band').forEach(i => { const b = bandOf(cur(i)); if (b >= 0) c[b]++; });
  return CONFIG.bands.map((b, k) => ({ k, label: b.grade, sub: b.range, n: c[k], col: led(b.min + 4), fn: i => bandOf(cur(i)) === k, click: true }));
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
  L.insertAdjacentHTML('beforeend', `<span class="rl">grades by score · hover to highlight · click to filter</span>`);
}

// ---------- HERO: the Index Exchange (ticker tape, leaderboard, candlestick quote) ----------
const TABS = [
  { k: 'top', label: 'Highest', chg: false, sort: (a, b) => cur(b) - cur(a) },
  { k: 'bottom', label: 'Lowest', chg: false, sort: (a, b) => cur(a) - cur(b) },
  { k: 'up', label: 'Risers', chg: true, keep: i => chg(i) > 0, sort: (a, b) => chg(b) - chg(a) || cur(b) - cur(a) },
  { k: 'down', label: 'Fallers', chg: true, keep: i => chg(i) < 0, sort: (a, b) => chg(a) - chg(b) || cur(a) - cur(b) },
  { k: 'az', label: 'A–Z', chg: false, sort: () => 0 }
];
const tabOf = () => TABS.find(t => t.k === S.tab) || TABS[0];
const isMove = () => tabOf().chg;
const LED_L = [96, 89, 82, 75, 68, 62]; // board text on the dark screen: every grade stays readable (≥ 4.5:1)
const led = (s, l0 = 0) => s == null ? '#4a5a50' : LED_L.map((l, i) => hclHex(HUE.h, HUE.c * (i === 0 ? 0.75 : 1), l + l0))[Math.max(0, bandOf(s))];
const G = l => hclHex(HUE.h, HUE.c, l);
let page = 0, pageTimer = null, boardHover = false, hoverQuote = -1, lastRowsKey = '', tapeKey = '';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function buildHero() {
  $('hero').innerHTML = `<div class="tick" aria-hidden="true"><div class="tape" id="tape"></div></div>
    <div class="xg">
      <section class="xquote xriver" id="xquote" aria-live="polite"><div class="qtop" id="qtop"></div><div class="qchart" id="qchart"></div></section>
      <section class="xboard" id="xboard" aria-label="Leaderboard">
        <div class="xhead"><div class="tabs" id="tabs" role="tablist" aria-label="Sort the board"></div><button class="pg" id="pg" type="button" aria-label="Next page"></button></div>
        <div class="xcols"><span>#</span><span>SYM</span><span>COUNTRY</span><span>GRADE</span><span>SCORE</span><span id="chgHead">CHG</span><span>${Y0}–${String(Y1).slice(2)}</span></div>
        <div class="xrows" id="xrows" role="list"></div>
      </section>
    </div>`;
  $('tabs').innerHTML = TABS.map(t => `<button type="button" role="tab" data-k="${t.k}">${t.label}</button>`).join('');
  d3.selectAll('#tabs button').on('click', function () { S.tab = this.dataset.k; page = 0; if (story) endStory(); update(); });
  $('pg').onclick = () => { page++; renderBoard(true); };
  const xb = $('xboard');
  xb.addEventListener('pointerenter', () => { boardHover = true; });
  xb.addEventListener('pointerleave', () => { boardHover = false; if (hoverQuote >= 0) { hoverQuote = -1; renderQuote(); } });
  pageTimer = setInterval(() => { if (!boardHover && !reduced() && !document.hidden && boardPages() > 1) { page++; renderBoard(true); } }, 8000);
}
function boardList() {
  const t = tabOf(), R = ranks(S.y1);
  let l = filtered().filter(i => cur(i) != null && (!t.keep || (chg(i) != null && t.keep(i))));
  return t.k === 'az' ? l.sort((a, b) => d3.ascending(D.name[a], D.name[b])) : l.sort((a, b) => t.sort(a, b) || R.rk[a] - R.rk[b] || d3.ascending(D.name[a], D.name[b]));
}
const perPage = () => Math.max(4, Math.floor(($('xrows').clientHeight - 2) / 26));
const boardPages = () => Math.max(1, Math.ceil(boardList().length / perPage()));
function miniSpark(i) {
  const h = D.hist[i], v = h.filter(x => x != null); if (v.length < 2) return '';
  const lo = d3.min(v) - 2, hi = d3.max(v) + 2, x = k => 2 + k * 9, y = s => 15 - (s - lo) / (hi - lo) * 12;
  const p = d3.line().defined(d => d != null).x((d, k) => x(k)).y(d => y(d))(h), k1 = S.y1 - Y0;
  return `<svg width="76" height="17" viewBox="0 0 76 17" aria-hidden="true"><path d="${p}" fill="none" stroke="currentColor" stroke-width="1.5"/>${h[k1] != null ? `<circle cx="${x(k1)}" cy="${y(h[k1])}" r="2.2" fill="#fff"/>` : ''}</svg>`;
}
const arrow = d => d == null ? '<span class="flat">–</span>' : d > 0 ? `<span class="up">▲ ${d}</span>` : d < 0 ? `<span class="dn">▼ ${-d}</span>` : '<span class="flat">■ 0</span>';
function renderBoard(flip) {
  const list = boardList(), n = perPage(), pages = Math.max(1, Math.ceil(list.length / n)), R = ranks(S.y1), t = tabOf();
  page = ((page % pages) + pages) % pages;
  d3.selectAll('#tabs button').classed('on', function () { return this.dataset.k === S.tab; }).attr('aria-selected', function () { return this.dataset.k === S.tab; });
  $('chgHead').textContent = `CHG ${String(baseYear()).slice(2)}–${String(S.y1).slice(2)}`;
  $('pg').innerHTML = list.length ? `PAGE ${page + 1}/${pages} <i>${d3.range(Math.min(pages, 10)).map(k => `<b class="${k === page ? 'on' : ''}"></b>`).join('')}</i>` : '';
  const rows = list.slice(page * n, page * n + n);
  const el = $('xrows');
  if (!rows.length) { pageRows = []; renderLit(); el.innerHTML = `<div class="xempty">${t.chg ? `No country in these filters ${t.k === 'up' ? 'rose' : 'fell'} between ${baseYear()} and ${S.y1}.` : 'No country matches these filters.'}</div>`; return; }
  el.innerHTML = rows.map((i, k) => {
    const s = cur(i), d = chg(i), g = CONFIG.bands[bandOf(s)];
    return `<div class="xrow${S.pin === i ? ' sel' : ''}" role="listitem" tabindex="0" data-i="${i}" style="--d:${k * 28}ms;color:${led(s)}">
      <span class="rk">${R.rk[i]}</span><span class="sym">${D.iso3[i]}</span><span class="nm">${D.name[i]}</span><span class="gr">${g.grade}</span>
      <span class="sc">${s}</span><span class="ch">${arrow(d)}</span><span class="sp">${miniSpark(i)}</span></div>`;
  }).join('');
  if (flip && !reduced()) el.classList.remove('flip'), void el.offsetWidth, el.classList.add('flip');
  el.querySelectorAll('.xrow').forEach(r => {
    const i = +r.dataset.i;
    r.onpointerenter = () => { hoverQuote = i; renderQuote(); };
    r.onclick = () => { pin(S.pin === i ? -1 : i); writeUrl(); };
    r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pin(i); writeUrl(); } };
  });
  pageRows = rows; renderLit();
  highlight(storyHL);
}
function renderTape() {
  const py = S.y1 > Y0 ? S.y1 - 1 : null, key = S.y1 + '|' + S.region + '|' + S.band;
  if (key === tapeKey) return; tapeKey = key;
  const l = filtered().filter(i => cur(i) != null).sort((a, b) => cur(b) - cur(a));
  const item = i => { const d = py != null && at(i, py) != null ? cur(i) - at(i, py) : null;
    return `<span style="color:${led(cur(i))}"><b>${D.iso3[i]}</b> ${cur(i)} ${d == null ? '' : d > 0 ? `<em class="up">▲${d}</em>` : d < 0 ? `<em class="dn">▼${-d}</em>` : '<em class="flat">■0</em>'}</span>`; };
  const html = `<span class="tlab">CPI ${S.y1}${py ? ` · vs ${py}` : ''}</span>` + l.map(item).join('');
  // two identical segments, each ending in the same gap, so sliding by exactly one segment (-50%) loops with no seam
  const tp = $('tape'), anim = tp.getAnimations ? tp.getAnimations()[0] : null;
  const frac = anim && anim.effect ? (anim.currentTime || 0) / anim.effect.getTiming().duration % 1 : 0;
  tp.innerHTML = `<div class="tseg">${html}</div><div class="tseg">${html}</div>`;
  // constant speed (about 70 px a second) whatever the number of countries, and keep the current position
  const w = tp.firstElementChild.offsetWidth || 4000, dur = Math.max(20, w / 70);
  tp.style.animationDuration = dur + 's';
  const a2 = tp.getAnimations ? tp.getAnimations()[0] : null;
  if (a2) a2.currentTime = frac * dur * 1000;
}
function quoteSeries(i) {
  if (i >= 0) return { sym: D.iso3[i], name: D.name[i], sub: regionName(D.region[i]), v: YEARS.map(y => at(i, y)), se: D.sehist ? D.sehist[i] : YEARS.map(() => null), i };
  const f = filtered();
  // Chain-linked average: anchored to the real average in the year shown, and linked year to year by the average
  // change of countries scored in both years, so a candle never jumps just because the set of scored countries changed.
  const avgIn = y => { const l = f.filter(j => at(j, y) != null); return l.length ? d3.mean(l, j => at(j, y)) : null; };
  const step = y => { const l = f.filter(j => at(j, y) != null && at(j, y - 1) != null); return l.length ? d3.mean(l, j => at(j, y) - at(j, y - 1)) : null; };
  const raw = new Array(YEARS.length).fill(null), k1 = S.y1 - Y0;
  raw[k1] = avgIn(S.y1);
  for (let k = k1; k > 0; k--) { const d = step(Y0 + k); raw[k - 1] = raw[k] != null && d != null ? raw[k] - d : avgIn(Y0 + k - 1); }
  for (let k = k1 + 1; k < YEARS.length; k++) { const d = step(Y0 + k); raw[k] = raw[k - 1] != null && d != null ? raw[k - 1] + d : avgIn(Y0 + k); }
  const v = raw.map(x => x == null ? null : Math.round(x * 10) / 10), o = null;
  return { sym: S.region >= 0 ? 'CPI·' + CONFIG.regionCodes[S.region].toUpperCase() : 'CPI·WORLD', name: S.region >= 0 ? `${regionName(S.region)} average` : 'World average', sub: `${f.filter(j => cur(j) != null).length} countries scored in ${S.y1}${S.band >= 0 ? ', grade ' + CONFIG.bands[S.band].grade : ''}`, v, o, se: YEARS.map(() => null), i: -1 };
}
const f1 = v => v == null ? '–' : (Math.round(v * 10) / 10).toString();
function renderQuote() {
  $('xquote').classList.toggle('compact', $('xquote').clientHeight < 400); $('xquote').classList.toggle('tight', $('xquote').clientHeight < 300);
  const i = hoverQuote >= 0 ? hoverQuote : S.pin, q = quoteSeries(i), R = ranks(S.y1), k1 = S.y1 - Y0, kb = baseYear() - Y0;
  const v = q.v[k1], prev = k1 > 0 ? q.v[k1 - 1] : null, b = q.v[kb], vals = q.v.filter(x => x != null);
  const pv = q.o ? q.o[k1] : prev, dPrev = v != null && pv != null ? Math.round((v - pv) * 10) / 10 : null, dBase = v != null && b != null && kb !== k1 ? Math.round((v - b) * 10) / 10 : null;
  const a = d => d == null ? '' : d > 0 ? `<span class="up">▲ +${d}</span>` : d < 0 ? `<span class="dn">▼ −${-d}</span>` : '<span class="flat">■ 0</span>';
  let stats;
  if (q.i >= 0) {
    const r = D.region[q.i], se = q.se[k1];
    stats = [[R.rk[q.i] ? `${R.rk[q.i]}/${R.total}` : '–', 'Rank'], [R.rr[q.i] ? `${R.rr[q.i]}/${R.size[r]}` : '–', 'In region'],
      [v != null ? CONFIG.bands[bandOf(v)].grade : '–', 'Grade'], [`${d3.max(vals)} · ${d3.min(vals)}`, `High · low ${Y0}–${String(Y1).slice(2)}`],
      [se != null && v != null ? `${Math.round(v - 1.645 * se)}–${Math.round(v + 1.645 * se)}` : '–', 'Likely range'], [Math.round(R.regAvg[r]), 'Region avg']];
  } else {
    const f = filtered().filter(j => cur(j) != null);
    stats = [[f.length, 'Countries'], [f.filter(j => cur(j) < 50).length, 'Below 50'], [f.length ? d3.max(f, cur) : '–', 'Highest'], [f.length ? d3.min(f, cur) : '–', 'Lowest'],
      [f.filter(j => chg(j) != null && chg(j) > 0).length, `Rose since ${baseYear()}`], [f.filter(j => chg(j) != null && chg(j) < 0).length, `Fell since ${baseYear()}`]];
  }
  $('qtop').innerHTML = `<div class="qid"><span class="qsym">${q.sym}</span><span class="qname">${q.name}<small>${q.sub}</small></span>${S.pin >= 0 && hoverQuote < 0 ? '<button class="qx" id="qx" type="button" aria-label="Back to the average">×</button>' : ''}</div>
    <div class="qline"><span class="qprice" style="color:${v != null && q.i >= 0 ? led(v, 4) : '#fff'}">${f1(v)}</span>
      <span class="qchg">${dPrev != null ? `${a(dPrev)} <small>vs ${S.y1 - 1}</small>` : ''}${dBase != null ? `<br>${a(dBase)} <small>since ${baseYear()}</small>` : ''}${v == null ? `<small>not scored in ${S.y1}</small>` : ''}</span></div>
    <div class="qstats">${stats.map(([x, l]) => `<div><b>${x}</b><small>${l}</small></div>`).join('')}</div>`;
  if ($('qx')) $('qx').onclick = () => { pin(-1); writeUrl(); };
  drawRiver(q);
}
// ---------- the long exposure: every country's path as a thread of light ----------
let riv = { key: '', litKey: '' }, pageRows = [], litFn = null;
const jit = i => (((i * 7919) % 97) / 97 - 0.5) * 0.8; // a fixed hair-width offset per country, so tied paths read as separate threads
function riverFrame() {
  const el = $('qchart'), W = el.clientWidth, H = el.clientHeight;
  if (!W || H < 80) { el.innerHTML = ''; riv.key = ''; return false; }
  const f = filtered(), key = [W, H, S.y0, S.y1, S.region, S.band, S.tab, f.length].join('|');
  if (key === riv.key && $('rsvg')) return true;
  riv = { key, litKey: '', W, H, f: new Set(f) };
  const lad = W >= 560, m = riv.m = { t: 14, r: lad ? 214 : 96, b: 24, l: 28 }; riv.lad = lad;
  const x = riv.x = d3.scalePoint().domain(YEARS).range([m.l, W - m.r]).padding(0.1), y = riv.y = d3.scaleLinear().domain([8, 96]).range([H - m.b, m.t]);
  const line = riv.line = d3.line().defined(d => d[1] != null).x(d => d[0]).y(d => d[1]).curve(d3.curveMonotoneX);
  riv.path = (i, j = true) => line(D.hist[i].map((v, k) => [x(YEARS[k]), v == null ? null : y(v + (j ? jit(i) : 0))]));
  const k1 = S.y1 - Y0, xs = x(S.y1);
  const chalk = (id, sc, cut) => `<filter id="${id}" x="-3%" y="-6%" width="106%" height="112%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${sc}" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 ${cut}" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>`;
  let s = `<defs>${chalk('tg', 2.2, 1.9)}${chalk('tg2', 3, 2)}${chalk('tg0', 1.6, 1.75)}
    <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="#eef2ec" stroke-width="2"/></pattern>
    <linearGradient id="fut" x1="0" x2="1"><stop offset="0" stop-color="#1e2b24" stop-opacity=".55"/><stop offset=".25" stop-color="#1e2b24" stop-opacity=".82"/></linearGradient></defs>`;
  [20, 40, 60, 80].forEach(t => s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" class="rgrid"/><text x="${m.l - 6}" y="${y(t) + 4}" class="rax" text-anchor="end">${t}</text>`);
  // threads, dimmest first so the cleanest burn on top; brightness follows the score in the year shown
  const order = d3.range(D.n).sort((a, b) => (cur(a) ?? D.score[a]) - (cur(b) ?? D.score[b]));
  s += '<g class="thb" filter="url(#tg0)">' + order.map(i => { const v = cur(i) ?? D.score[i], on = riv.f.has(i);
    return `<path d="${riv.path(i)}" stroke="${on ? hclHex(HUE.h, HUE.c * 0.5, 60 + v * 0.36) : '#3a4a40'}" stroke-width="${(0.8 + v / 80).toFixed(2)}" stroke-opacity="${on ? (0.16 + v / 260).toFixed(3) : 0.12}"/>`; }).join('') + '</g>';
  if (S.y0 !== Y0 || isMove()) s += `<line x1="${x(baseYear())}" x2="${x(baseYear())}" y1="${m.t - 4}" y2="${H - m.b}" class="rbase"/><text x="${x(baseYear()) + 5}" y="${m.t + 6}" class="rax">from ${baseYear()}</text>`;
  if (k1 < YEARS.length - 1) s += `<rect x="${xs + 6}" y="0" width="${W - m.r - xs}" height="${H - m.b + 2}" fill="url(#fut)"/>`;
  s += `<line x1="${xs}" x2="${xs}" y1="${m.t - 4}" y2="${H - m.b}" class="rnow"/>`;
  s += '<g id="thLit"></g><g id="ladder"></g><g id="thFocus"></g>';
  s += `<rect class="rhit" x="0" y="0" width="${W - m.r + 30}" height="${H - m.b}"/>`;
  YEARS.forEach(yr => s += `<text x="${x(yr)}" y="${H - 6}" class="rax ryr${yr === S.y1 ? ' on' : ''}" data-y="${yr}" text-anchor="middle">${W < 460 ? "'" + String(yr).slice(2) : yr}</text>`);
  el.innerHTML = `<svg id="rsvg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Every country's score from ${Y0} to ${Y1} as a thread; brighter threads are cleaner countries">${s}</svg>`;
  // nearest thread under the pointer
  const pts = []; f.forEach(i => D.hist[i].forEach((v, k) => { if (v != null) pts.push([x(YEARS[k]), y(v + jit(i)), i, k]); }));
  const del = pts.length ? d3.Delaunay.from(pts, p => p[0], p => p[1]) : null, svg = $('rsvg');
  const near = e => { if (!del) return null; const [mx, my] = d3.pointer(e, svg), p = pts[del.find(mx, my)]; return p && Math.hypot(p[0] - mx, p[1] - my) < 22 ? p : null; };
  d3.select(svg).select('.rhit')
    .on('pointermove', e => { const p = near(e);
      if (!p) { hideTip(); if (hoverQuote >= 0) { hoverQuote = -1; renderQuote(); } return; }
      if (hoverQuote !== p[2]) { hoverQuote = p[2]; renderQuote(); }
      showTip(e, `<div class="tt">${D.name[p[2]]} · ${YEARS[p[3]]}</div><table><tr><td>Score</td><td class="n">${D.hist[p[2]][p[3]]}</td></tr>${p[3] > 0 && D.hist[p[2]][p[3] - 1] != null ? `<tr><td>vs ${YEARS[p[3]] - 1}</td><td class="n">${sgn(D.hist[p[2]][p[3]] - D.hist[p[2]][p[3] - 1])}</td></tr>` : ''}</table><div class="pill">Click to keep it lit</div>`); })
    .on('pointerleave', () => { hideTip(); if (hoverQuote >= 0) { hoverQuote = -1; renderQuote(); } })
    .on('click', e => { const p = near(e); if (p) { pin(S.pin === p[2] ? -1 : p[2]); writeUrl(); } else if (S.pin >= 0) { pin(-1); writeUrl(); } });
  d3.select(svg).selectAll('.ryr').on('click', e => { S.y1 = +e.target.dataset.y; if (S.y0 >= S.y1) S.y0 = Y0; stopPlay(); update(); });
  return true;
}
// the threads behind the rows on the board (or the story's / legend's countries) glow
function renderLit() {
  if (!riv.x || !$('thLit')) return;
  const fn = litFn || storyHL, ids = (fn ? [...riv.f].filter(i => fn(i)) : pageRows).filter(i => riv.f.has(i));
  const key = ids.join(',') + '|' + riv.key; if (key === riv.litKey) return; riv.litKey = key;
  const many = ids.length > 36;
  $('thLit').innerHTML = ids.map(i => `<path d="${riv.path(i)}" stroke="${led(cur(i) ?? D.score[i])}" stroke-width="${many ? 1 : 1.4}" stroke-opacity="${many ? 0.5 : 0.75}"/>`).join('');
  $('thLit').setAttribute('filter', many ? '' : 'url(#tg)');
}
function drawRiver(q) {
  if (!riverFrame()) return;
  renderLit();
  const { x, y, line, m, W } = riv, k1 = S.y1 - Y0, v = q.v[k1];
  const reg = q.i >= 0 ? YEARS.map(yr => ranks(yr).regAvg[D.region[q.i]]) : null;
  const col = '#f4f7f2';
  let s = '';
  if (reg) s += `<path d="${line(reg.map((r, k) => [x(YEARS[k]), r == null ? null : y(r)]))}" class="rreg"/><text x="${x(Y0)}" y="${y(reg[0]) - 6}" class="rregl">region average</text>`;
  s += `<path d="${line(q.v.map((c, k) => [x(YEARS[k]), c == null ? null : y(c)]))}" fill="none" stroke="${col}" stroke-width="2.4" stroke-opacity=".8" filter="url(#tg2)"/>`;
  // candles ride on the thread: from the previous year's score to this one, wick = 90% likely range
  const cw = Math.max(5, Math.min(13, x.step() * 0.2));
  q.v.forEach((c, k) => { if (c == null) return; const o = k > 0 && q.v[k - 1] != null ? q.v[k - 1] : c, up = c > o, dn = c < o, se = q.se[k], cx = x(YEARS[k]), cc = up ? '#f4f7f2' : dn ? '#c9d3cb' : '#e2e8e3';
    s += `<g opacity="${k > k1 ? 0.25 : 1}" filter="url(#tg)">`;
    if (se != null) s += `<line x1="${cx}" x2="${cx}" y1="${y(c + 1.645 * se)}" y2="${y(c - 1.645 * se)}" stroke="${cc}" stroke-width="1.3"/>`;
    s += up || dn ? `<rect x="${cx - cw / 2}" y="${y(Math.max(o, c))}" width="${cw}" height="${Math.max(2, Math.abs(y(o) - y(c)))}" rx="1" fill="${up ? 'url(#hatch)' : '#1e2b24'}" stroke="${cc}" stroke-width="1.6"/>`
      : `<line x1="${cx - cw / 2}" x2="${cx + cw / 2}" y1="${y(c)}" y2="${y(c)}" stroke="${cc}" stroke-width="2.4"/>`;
    s += '</g>'; });
  if (v != null) s += `<circle cx="${x(S.y1)}" cy="${y(v)}" r="4.5" fill="#fff" filter="url(#tg)"/><text x="${x(S.y1) + 12}" y="${y(v) - 8}" class="rlab" fill="${col}">${q.i >= 0 ? q.sym : (S.region >= 0 ? CONFIG.regionCodes[S.region].toUpperCase() : 'WORLD')} ${f1(v)}</text>`;
  $('thFocus').innerHTML = s;
  drawLadder(q.i >= 0 ? v : null, q.i >= 0 ? q.sym : null);
}
// the grade ladder: rungs sit at the grade boundaries on the same scale as the threads; hatched chalk bars count the countries on each grade
function drawLadder(v, sym) {
  const g = $('ladder'); if (!g) return; if (!riv.lad) { g.innerHTML = ''; return; }
  const { y, W, m, H } = riv, r0 = W - m.r + 82, r1 = r0 + 22, top = y(96), bot = y(8);
  const bands = CONFIG.bands.map((b, k) => ({ ...b, hi: k ? CONFIG.bands[k - 1].min : 96, lo: Math.max(8, b.min), k }));
  const f = [...riv.f].filter(i => cur(i) != null), n = bands.map(b => f.filter(i => bandOf(cur(i)) === b.k).length), mx = Math.max(1, d3.max(n));
  let s = `<g filter="url(#tg)" class="lad"><line x1="${r0}" x2="${r0 - 3}" y1="${top - 6}" y2="${bot + 8}"/><line x1="${r1}" x2="${r1 + 3}" y1="${top - 6}" y2="${bot + 8}"/>`;
  CONFIG.bands.slice(0, -1).forEach(b => { const yy = y(b.min), sp = (yy - top) / (bot - top) * 3; s += `<line x1="${r0 - sp}" x2="${r1 + sp}" y1="${yy}" y2="${yy + 1}"/>`; });
  [96, 8].forEach(e => s += `<line x1="${r0 - (e === 8 ? 3 : 0)}" x2="${r1 + (e === 8 ? 3 : 0)}" y1="${y(e)}" y2="${y(e)}"/>`);
  bands.forEach((b, k) => { const yy = (y(b.lo) + y(b.hi)) / 2, bw = 64 * n[k] / mx, on = v != null && bandOf(v) === k;
    s += `<text x="${r1 + 10}" y="${yy + 4}" class="ladg${on ? ' on' : ''}">${b.grade}</text><rect x="${r1 + 42}" y="${yy - 6}" width="${Math.max(2, bw)}" height="12" fill="url(#hatch)" stroke="#eef2ec" stroke-width="1.2" opacity="${on ? 1 : 0.6}"/><text x="${r1 + 50 + bw}" y="${yy + 4}" class="ladn">${n[k]}</text>`; });
  s += '</g>';
  if (v != null) { const yy = y(v), xs = riv.x(S.y1);
    s += `<line x1="${xs + 8}" x2="${r0 - 6}" y1="${yy}" y2="${yy}" class="ladl" filter="url(#tg)"/><circle cx="${(r0 + r1) / 2}" cy="${yy}" r="6" fill="#f4f7f2" filter="url(#tg)"/><circle cx="${(r0 + r1) / 2}" cy="${yy}" r="2.4" fill="#1e2b24"/>`; }
  g.innerHTML = s;
}
function renderHero() {
  if (!$('xrows')) buildHero();
  renderTape(); renderBoard(false); renderQuote();
  $('heroNote').textContent = `Scores run from 0 (highly corrupt) to 100 (very clean). Every chalk line is one country's path from ${Y0} to ${Y1}; brighter lines are cleaner countries, and the rows on the board stand out. Hover a thread or a row to chalk in its candles (from the previous year's score to this one, wick = 90% likely range) and see which rung of the grade ladder it stands on; click to keep it.`;
}
function highlight(fn) { litFn = fn && fn !== storyHL ? fn : null; renderLit(); d3.selectAll('#xrows .xrow').classed('dim', function () { return fn ? !fn(+this.dataset.i) : false; }); }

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
    <table><tr><td>Grade</td><td class="n">${CONFIG.bands[bandOf(s)].grade}</td></tr>
    <tr><td>Rank, ${S.y1}</td><td class="n">${R.rk[i]} of ${R.total}</td></tr>
    <tr><td>In region</td><td class="n">${R.rr[i]} of ${R.size[r]}</td></tr>
    <tr><td>vs region average</td><td class="n">${sgn(vs)}</td></tr>
    ${c != null && baseYear() !== S.y1 ? `<tr><td>Since ${baseYear()}</td><td class="n">${sgn(c)}</td></tr>` : ''}</table>${spark(i, 230, 72, { legend: true })}`;
}
function pin(i) {
  S.pin = i; hoverQuote = -1;
  if (i >= 0) { const l = boardList(), k = l.indexOf(i); if (k >= 0) page = Math.floor(k / perPage()); }
  refreshOptions(); renderBoard(false); renderQuote();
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
    .attr('fill', 'var(--accent-s)').attr('fill-opacity', isMove() ? 0.12 : 0.05).attr('stroke', 'var(--accent-s)').attr('stroke-opacity', isMove() ? 0.6 : 0.2);
  const g = svg.selectAll('g.yr').data(YEARS).join(en => { const g = en.append('g').attr('class', 'yr'); g.append('rect').attr('class', 'hit'); g.append('rect').attr('class', 'bar'); g.append('text'); return g; });
  g.select('rect.hit').attr('x', d => x(d)).attr('width', x.bandwidth()).attr('y', 0).attr('height', H).attr('fill', 'transparent');
  g.select('rect.bar').attr('x', d => x(d) + x.bandwidth() * 0.3).attr('width', x.bandwidth() * 0.4).attr('rx', 2)
    .attr('y', (d, k) => avg[k][1] != null ? y(avg[k][1]) : H - 14).attr('height', (d, k) => avg[k][1] != null ? H - 14 - y(avg[k][1]) : 0)
    .attr('fill', d => d === S.y1 ? 'var(--accent-s)' : inR(d) && isMove() ? 'var(--accent-hi)' : '#1f3a2a')
    .style('filter', d => d === S.y1 ? 'drop-shadow(0 0 5px var(--accent-s))' : null);
  g.select('text').attr('x', d => x(d) + x.bandwidth() / 2).attr('y', H - 2).attr('text-anchor', 'middle').classed('on', d => d === S.y1 || (isMove() && d === S.y0)).text(d => (W < 420 ? "'" + String(d).slice(2) : d));
  g.on('pointerenter', (e, d) => { const k = d - Y0; showTip(e, `<div class="tt">${d}</div><table><tr><td>Average score</td><td class="n">${avg[k][1] != null ? avg[k][1].toFixed(1) : '–'}</td></tr><tr><td>Countries scored</td><td class="n">${f.filter(i => at(i, d) != null).length}</td></tr></table>`); })
    .on('pointermove', moveTip).on('pointerleave', hideTip);
  // click a year to show it; drag across years to compare two (Change)
  let start = null;
  const yrAt = e => { const [px] = d3.pointer(e, svg.node()); return YEARS[Math.max(0, Math.min(YEARS.length - 1, Math.floor((px - 2) / x.step())))]; };
  svg.on('pointerdown', e => { start = yrAt(e); svg.node().setPointerCapture?.(e.pointerId); })
    .on('pointerup', e => {
      if (start == null) return; const end = yrAt(e);
      if (end === start) { S.y1 = end; if (S.y0 >= S.y1) S.y0 = Y0; }
      else { S.y0 = Math.min(start, end); S.y1 = Math.max(start, end); if (!isMove()) S.tab = 'up'; page = 0; }
      start = null; if (story) endStory(); stopPlay(); update();
    });
  svg.on('dblclick', () => { S.y0 = Y0; S.y1 = Y1; update(); });
  $('yearText').textContent = isMove() ? `${baseYear()} → ${S.y1}` : S.y1;
  $('yearHint').textContent = isMove() ? 'drag to compare two years' : 'click a year · drag to compare';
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
  $('topHint').textContent = `The ${n} highest and ${bot.length} lowest scores in ${S.y1}${S.region >= 0 ? ' in ' + regionName(S.region) : ''}. Click a bar to chart the country above.`;
  [[top, 0, 'Highest'], [bot, colW + 24, 'Lowest']].forEach(([list, x0, head]) => {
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
  const f = filtered('region'), H = 260, m = { t: 12, r: 150, b: 22, l: 36 };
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
  const w12 = Math.round(ranks(Y0).avg), iso = c => D.iso3.indexOf(c), first = l => l[0];
  const dnk = iso('DNK'), lowest = all.filter(i => sc(i) === lo && at(i, Y0) != null)[0] ?? all.find(i => sc(i) === lo);
  const st = (tab, pin) => ({ tab, pin, y0: Y0, y1: Y1, region: -1, band: -1 });
  return [
    { big: String(Math.round(R.avg)), small: 'world average', title: `${D.n} countries on one board`, body: `Each row is a country's public sector, scored by experts and business people from 0 (highly corrupt) to 100 (very clean). The world average in ${Y1} was <b>${Math.round(R.avg)}</b>${w12 === Math.round(R.avg) ? `, exactly where it stood in ${Y0}: eight years without a real move.` : `, against ${w12} in ${Y0}: barely a flicker in eight years.`}`, hl: null, state: st('top', -1) },
    { big: fmt(below.length), small: 'score below 50', title: `${below.length === Math.round(D.n * 2 / 3) ? 'Two in three' : 'More than two in three'} trade below 50`, body: `<b>${below.length}</b> of ${D.n} countries (${Math.round(below.length / D.n * 100)}%) score below 50. Behind each low score are people who pay for it: in bribes, in lost services, in trust.`, hl: i => sc(i) < 50, state: st('bottom', -1) },
    { big: String(hi), small: who(hi).join(' · '), title: 'Top of the board', body: `<b>${who(hi).join(' and ')}</b> lead with ${hi}, followed by ${who(second).join(', ').replace(/, ([^,]*)$/, ' and $1')} (${second}). Even the leader's candles wobble: Denmark scored ${at(dnk, Y0)} in ${Y0}. Western Europe & EU averages <b>${ra(0)}</b>, the highest region.`, hl: i => sc(i) >= top10, state: st('top', dnk) },
    { big: String(lo), small: who(lo).join(' · '), title: 'Bottom of the board', body: `<b>${who(lo).join(' and ')}</b> score ${lo}, then ${who(lowUp[0]).join(' and ')} (${lowUp[0]}) and ${who(lowUp[1]).join(' and ')} (${lowUp[1]}). Sub-Saharan Africa averages <b>${ra(5)}</b>. A low score describes how a public sector is seen, not the people who live with it.`, hl: i => sc(i) <= bot10, state: st('bottom', lowest) },
    { big: `${up.length} · ${dn.length}`, small: 'rose · fell 4+', title: `Risers and fallers since ${Y0}`, body: `<b>${up.length}</b> countries rose by ${CONFIG.moveMin} points or more, led by ${list(up.slice(0, 3)).join(', ')}. <b>${dn.length}</b> fell as far, including ${list(dn.slice(-3).reverse()).join(', ')}. Most moved only a little.`, hl: i => { const c = chg(i); return c != null && Math.abs(c) >= CONFIG.moveMin; }, state: st('up', first(up)) },
    { big: '▶', small: 'your turn', title: 'Open the trading floor', body: 'Press ▶ to replay eight years of scores, sort by <b>Risers</b> or <b>Fallers</b>, drag across two years in the dock to compare them, focus a region, or hover any row to chart it.', hl: null, state: st('top', -1) }
  ];
}
function startStory() { stopPlay(); SCENES = buildScenes(); story = { k: 0 }; $('storyBtn').setAttribute('aria-pressed', 'true'); showScene(); }
function showScene() {
  const sc = SCENES[story.k], el = $('story');
  Object.assign(S, sc.state); storyHL = sc.hl; hoverQuote = -1; page = 0;
  if (S.pin >= 0 && $('xrows')) { const k = boardList().indexOf(S.pin); if (k >= 0) page = Math.floor(k / perPage()); }
  el.innerHTML = `<div class="big"><b>${sc.big}</b><small>${sc.small}</small></div><div class="step">Story · ${story.k + 1} of ${SCENES.length}</div><h3>${sc.title}</h3><p>${sc.body}</p>
    <div class="nav"><button class="primary" id="sNext" type="button">${story.k < SCENES.length - 1 ? 'Next ›' : 'Explore'}</button><button id="sSkip" type="button">${story.k < SCENES.length - 1 ? 'Skip' : 'Close'}</button></div>
    <div class="bars">${SCENES.map((_, k) => `<i class="${k <= story.k ? 'done' : ''}"></i>`).join('')}</div>`;
  el.classList.add('on'); $('stage').classList.add('storying'); $('storyLabel').textContent = `Story ${story.k + 1}/${SCENES.length}`;
  $('sNext').onclick = () => { if (story.k < SCENES.length - 1) { story.k++; showScene(); } else endStory(); };
  $('sSkip').onclick = endStory;
  renderAll();
}
function endStory() { story = null; storyHL = null; S.pin = -1; $('story').classList.remove('on'); $('stage').classList.remove('storying'); $('storyBtn').setAttribute('aria-pressed', 'false'); $('storyLabel').textContent = 'Watch the story'; renderAll(); writeUrl(); }
function stopPlay() { if (playing) { clearInterval(playing); playing = null; $('play').textContent = '▶'; } }
function togglePlay() {
  if (playing) { stopPlay(); writeUrl(); return; }
  if (story) endStory();
  if (S.y1 >= Y1) S.y1 = isMove() ? S.y0 + 1 : Y0;
  $('play').textContent = '❚❚'; renderAll();
  playing = setInterval(() => { if (S.y1 >= Y1) { stopPlay(); writeUrl(); return; } S.y1++; renderAll(); }, 900);
}

// ---------- table + CSV ----------
function tableRows() {
  const R = ranks(S.y1), b = baseYear();
  return filtered().sort((p, q) => (cur(q) ?? -1) - (cur(p) ?? -1)).map(i => [R.rk[i] ?? '', D.name[i], D.iso3[i], regionName(D.region[i]), cur(i) ?? '', cur(i) != null ? CONFIG.bands[bandOf(cur(i))].grade : '', chg(i) ?? '', ...YEARS.map(y => at(i, y) ?? '')]);
}
const tableHead = () => ['Rank', 'Country', 'ISO3', 'Region', `Score ${S.y1}`, 'Grade', `Change since ${baseYear()}`, ...YEARS.map(String)];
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
  if (bd) { const old = ['crystal', 'clear', 'hazy', 'frosted', 'clouded', 'opaque'], k = CONFIG.bands.findIndex((b, j) => b.grade.toLowerCase() === bd || old[j] === bd); if (k >= 0) S.band = k; }
  if (p.get('measure') === 'change') S.tab = 'up';
  if (TABS.some(t => t.k === p.get('board'))) S.tab = p.get('board');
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
  if (S.band >= 0) p.set('band', CONFIG.bands[S.band].grade.toLowerCase());
  if (S.tab !== 'top') p.set('board', S.tab);
  if (S.pin >= 0) p.set('country', D.iso3[S.pin]);
  if (S.theme !== 'dark') p.set('theme', S.theme);
  if (HUE.h !== CONFIG.hue.h) p.set('hue', HUE.h);
  if (HUE.c !== CONFIG.hue.c) p.set('chroma', HUE.c);
  try { history.replaceState(null, '', location.pathname + location.search + (p.toString() ? '#' + p : '')); } catch (e) { /* sandboxed iframe */ }
}
})();
