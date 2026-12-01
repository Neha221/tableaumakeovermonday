/* The Ones We Lost Along the Way (lives lost in the Himalaya) — static D3 data app.
   Data: data/members.json (columnar, built by data/prep.py from the Tableau .tdsx). */
(() => {
'use strict';

const GROUPS = ['Climber', 'Leadership', 'Hired high-altitude staff', 'Hired support & porters', 'Doctors, media & science', 'Other support'];
const GROUP_SHORT = ['Climber', 'Leadership', 'Hired HA staff', 'Hired support', 'Doctors & media', 'Other'];
const CAUSES = ['Avalanche', 'Fall', 'Altitude sickness (AMS)', 'Exposure, illness & exhaustion', 'Crevasse, ice & rockfall', 'Disappeared / other'];
const CAUSE_MAP = {
  'Avalanche': 0, 'Fall': 1, 'AMS': 2,
  'Illness (non-AMS)': 3, 'Exposure / frostbite': 3, 'Exhaustion': 3,
  'Crevasse': 4, 'Falling rock / ice': 4, 'Icefall collapse': 4
};
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const PALETTE = {
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23'],
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17']
};
// single-hue palettes: one hue, six lightness steps (brightest = first category)
const MONO = {
  glacier: { name: 'Glacier', h: 245, c: 42 },
  marigold: { name: 'Marigold', h: 72, c: 62 },
  rhododendron: { name: 'Rhododendron', h: 12, c: 58 },
  dusk: { name: 'Dusk', h: 295, c: 40 }
};
const MONO_L = { dark: [90, 78, 67, 57, 47, 38], light: [26, 36, 46, 56, 66, 75] };
let PAL_NAME = 'marigold';
function hclHex(h, c, l) { const k = d3.hcl(h, c, l); return k.displayable() ? k.formatHex() : d3.hcl(h, c * 0.75, l).formatHex(); }
function monoRamp(m, theme) { return MONO_L[theme].map((l, i) => hclHex(m.h, m.c * (i === 0 || i === 5 ? 0.8 : 1), l)); }
function applyPalette() {
  const m = MONO[PAL_NAME], st = document.documentElement.style;
  const vars = ['--accent', '--zone-line', '--zone', '--sky-glow', '--flower-core', '--on-accent'];
  if (!m) { vars.forEach(v => st.removeProperty(v)); return; }
  const dark = S.theme === 'dark';
  const acc = hclHex(m.h, m.c + 6, dark ? 62 : 48), zl = hclHex(m.h, m.c + 10, dark ? 70 : 42);
  st.setProperty('--accent', acc);
  st.setProperty('--zone-line', zl);
  st.setProperty('--on-accent', d3.hcl(acc).l > 58 ? '#0b0f15' : '#ffffff');
  st.setProperty('--zone', d3.color(zl).copy({ opacity: dark ? 0.08 : 0.07 }).formatRgb());
  st.setProperty('--sky-glow', d3.color(acc).copy({ opacity: dark ? 0.16 : 0.1 }).formatRgb());
  st.setProperty('--flower-core', hclHex(m.h, 18, dark ? 97 : 98));
}
const Y_MIN = 3000, Y_MAX = 9000, DEATH_ZONE = 8000;
const fmt = d3.format(',');
const fmt1 = d3.format('.1f');
const fmt2 = d3.format('.2f');
const fmtM = v => fmt(Math.round(v)) + ' m';

// ---------- state ----------
const DEFAULT = () => ({ y0: 1905, y1: 2019, groups: new Set(), hired: -1, season: -1, country: -1, peak: -1, cause: -1, rrole: -1,
  colorBy: 'group', xMode: 'peak', metric: 'deaths', theme: 'dark' });
let S = DEFAULT();
let D = null;
let YEAR_MIN = 1905, YEAR_MAX = 2019;
let hoverBand = null;     // altitude band highlight from histogram
let playing = null;

const $ = id => document.getElementById(id);
const tip = $('tip');

// ---------- data ----------
fetch('data/members.json').then(r => r.json()).then(init).catch(err => {
  document.querySelector('.hero .chart').innerHTML = `<div class="empty">Could not load data (${err.message}). Serve this folder over http(s).</div>`;
});

function init(raw) {
  const c = raw.cols;
  D = {
    n: raw.n, dict: raw.dict,
    year: Int16Array.from(c.year), group: Uint8Array.from(c.group), rrole: Uint8Array.from(c.rrole),
    cit: Uint16Array.from(c.citizenship), peak: Uint16Array.from(c.peak_name), season: Uint8Array.from(c.season),
    sex: Uint8Array.from(c.sex), cause: Uint8Array.from(c.death_cause), hired: Uint8Array.from(c.hired),
    died: Uint8Array.from(c.died), age: Int16Array.from(c.age), dh: Int16Array.from(c.dh)
  };
  D.cg = new Uint8Array(D.n);
  const cmap = raw.dict.death_cause.map(name => name in CAUSE_MAP ? CAUSE_MAP[name] : 5);
  const seasonMap = raw.dict.season.map(s => SEASONS.indexOf(s));
  D.season4 = new Int8Array(D.n);
  D.rand = new Float32Array(D.n);
  for (let i = 0; i < D.n; i++) {
    D.cg[i] = cmap[D.cause[i]];
    D.season4[i] = seasonMap[D.season[i]];
    const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; D.rand[i] = s - Math.floor(s);
  }
  YEAR_MIN = d3.min(D.year); YEAR_MAX = d3.max(D.year);
  D.deathIdx = []; for (let i = 0; i < D.n; i++) if (D.died[i]) D.deathIdx.push(i);
  D.allH = D.deathIdx.filter(i => D.dh[i] > 0).map(i => D.dh[i]).sort(d3.ascending);
  // deaths per country/peak for ordering selects
  const dc = new Map(), dp = new Map();
  for (let i = 0; i < D.n; i++) if (D.died[i]) { dc.set(D.cit[i], (dc.get(D.cit[i]) || 0) + 1); dp.set(D.peak[i], (dp.get(D.peak[i]) || 0) + 1); }
  D.countryOrder = d3.range(raw.dict.citizenship.length).sort((a, b) => (dc.get(b) || 0) - (dc.get(a) || 0) || d3.ascending(raw.dict.citizenship[a], raw.dict.citizenship[b]));
  D.peakOrder = d3.range(raw.dict.peak_name.length).sort((a, b) => (dp.get(b) || 0) - (dp.get(a) || 0) || d3.ascending(raw.dict.peak_name[a], raw.dict.peak_name[b]));
  D.countryDeaths = dc; D.peakDeaths = dp;
  S = DEFAULT(); S.y0 = YEAR_MIN; S.y1 = YEAR_MAX;
  readUrl();
  applyTheme();
  buildControls();
  buildScenes();
  setBarH();
  renderAll();
  const p = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  const hasState = [...p.keys()].some(k => k && k !== 'theme' && k !== 'story');
  if (p.get('story') !== '0' && !hasState) startStory();
  let raf = 0;
  let lastW = 0, lastH = 0;
  const ro = new ResizeObserver(() => { const w = innerWidth, h = innerHeight; if (w === lastW && h === lastH) return; lastW = w; lastH = h; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { setBarH(); renderAll(); }); });
  ro.observe(document.documentElement);
}

// ---------- filtering ----------
function pass(i, ex) {
  const y = D.year[i];
  if (ex !== 'year' && (y < S.y0 || y > S.y1)) return false;
  if (ex !== 'group' && S.groups.size && !S.groups.has(D.group[i])) return false;
  if (ex !== 'hired' && S.hired >= 0 && D.hired[i] !== S.hired) return false;
  if (ex !== 'season' && S.season >= 0 && D.season4[i] !== S.season) return false;
  if (ex !== 'country' && S.country >= 0 && D.cit[i] !== S.country) return false;
  if (ex !== 'peak' && S.peak >= 0 && D.peak[i] !== S.peak) return false;
  if (ex !== 'rrole' && ex !== 'group' && S.rrole >= 0 && D.rrole[i] !== S.rrole) return false;
  return true;
}
// a member contributes a death if they died and match the cause filter
const isDeath = (i, ex) => D.died[i] === 1 && (ex === 'cause' || S.cause < 0 || D.cg[i] === S.cause);
// a member contributes to the denominator (members) regardless of cause
function scan(ex, fn) { for (let i = 0; i < D.n; i++) if (pass(i, ex)) fn(i, isDeath(i, ex)); }

// ---------- color ----------
function pal() { const m = MONO[PAL_NAME]; return m ? monoRamp(m, S.theme) : PALETTE[S.theme]; }
function decadeColor(dec) {
  const t = (dec - 1950) / (2010 - 1950);
  const m = MONO[PAL_NAME];
  if (m) { const L = S.theme === 'dark' ? [34, 90] : [80, 28]; return hclHex(m.h, m.c, L[0] + (L[1] - L[0]) * Math.max(0, Math.min(1, t))); }
  const interp = S.theme === 'dark' ? d3.interpolateRgb('#1757ac', '#cce3fd') : d3.interpolateRgb('#9dc8f7', '#0e3d7e');
  return interp(Math.max(0, Math.min(1, t)));
}
const COLOR_MODES = {
  group: { label: 'Role', keys: () => GROUPS, of: i => D.group[i] },
  cause: { label: 'Cause', keys: () => CAUSES, of: i => D.cg[i] },
  hired: { label: 'Hired', keys: () => ['Not hired', 'Hired'], of: i => D.hired[i] },
  season: { label: 'Season', keys: () => SEASONS, of: i => Math.max(0, D.season4[i]) },
  decade: { label: 'Decade', keys: () => d3.range(1900, 2020, 10).map(d => d + 's'), of: i => Math.floor(D.year[i] / 10) - 190, ramp: true }
};
function colorOfKey(k) {
  const m = S.colorBy;
  if (m === 'decade') return decadeColor(1900 + k * 10);
  if (m === 'hired') return pal()[k === 1 ? 2 : 0];
  return pal()[k % 6];
}
const colorOf = i => colorOfKey(COLOR_MODES[S.colorBy].of(i));
function keyIsFiltered(k) {
  switch (S.colorBy) {
    case 'group': return S.groups.size ? S.groups.has(k) : null;
    case 'cause': return S.cause >= 0 ? S.cause === k : null;
    case 'hired': return S.hired >= 0 ? S.hired === k : null;
    case 'season': return S.season >= 0 ? S.season === k : null;
    default: return null;
  }
}
function toggleKey(k) {
  switch (S.colorBy) {
    case 'group': toggleGroup(k); break;
    case 'cause': S.cause = S.cause === k ? -1 : k; break;
    case 'hired': S.hired = S.hired === k ? -1 : k; break;
    case 'season': S.season = S.season === k ? -1 : k; break;
    case 'decade': {
      const y0 = 1900 + k * 10, y1 = y0 + 9;
      if (S.y0 === Math.max(y0, YEAR_MIN) && S.y1 === Math.min(y1, YEAR_MAX)) { S.y0 = YEAR_MIN; S.y1 = YEAR_MAX; }
      else { S.y0 = Math.max(y0, YEAR_MIN); S.y1 = Math.min(y1, YEAR_MAX); }
    }
  }
  update();
}
function toggleGroup(g) {
  if (S.groups.has(g)) S.groups.delete(g); else S.groups.add(g);
  if (S.groups.size === GROUPS.length) S.groups.clear();
  S.rrole = -1;
}

// ---------- controls ----------
function segment(el, items, get, set) {
  el.innerHTML = '';
  items.forEach(([v, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.v = v;
    b.addEventListener('click', () => { set(v); update(); });
    el.appendChild(b);
  });
  el._sync = () => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(String(get()) === b.dataset.v)));
  return el;
}
const segs = [];
function buildControls() {
  const opt = (el, items, onChange) => { if (items) el.innerHTML = items.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join(''); el.addEventListener('change', () => { onChange(el.value); update(); }); };
  opt($('roleSel'), null, v => { if (v !== 'm') { S.groups = +v < 0 ? new Set() : new Set([+v]); S.rrole = -1; } });
  opt($('hiredSel'), null, v => S.hired = +v);
  opt($('seasonSel'), null, v => S.season = +v);
  opt($('causeSel'), null, v => S.cause = +v);
  opt($('colorSel'), Object.entries(COLOR_MODES).map(([k, m]) => [k, m.label]), v => S.colorBy = v);
  segs.push(segment($('xSeg'), [['peak', 'Mountains'], ['year', 'Timeline']], () => S.xMode, v => S.xMode = v));
  segs.push(segment($('metricSeg'), [['deaths', 'Lives lost'], ['members', 'People'], ['rate', 'Rate of loss']], () => S.metric, v => S.metric = v));

  const cs = $('countrySel');
  cs.addEventListener('change', () => { S.country = +cs.value; update(); });
  const ps = $('peakSel');
  ps.addEventListener('change', () => { S.peak = +ps.value; update(); });

  $('reset').addEventListener('click', () => { const keep = { colorBy: S.colorBy, xMode: S.xMode, metric: S.metric, theme: S.theme }; S = Object.assign(DEFAULT(), keep, { y0: YEAR_MIN, y1: YEAR_MAX }); stopPlay(); update(); });
  $('themeBtn').addEventListener('click', () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; applyTheme(); update(); });
  $('play').addEventListener('click', togglePlay);
  $('tableBtn').addEventListener('click', openTable);
  $('csvBtn').addEventListener('click', downloadCsv);
  $('closeDlg').addEventListener('click', () => $('tableDlg').close());
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    hideTip();
    if (pinned >= 0) { unpin(); return; }
    if (story) { endStory(); return; }
    if (S.peak >= 0 && S.xMode === 'peak') { S.peak = -1; update(); }
  });
  $('storyBtn').addEventListener('click', () => story ? endStory() : startStory());
}
function syncControls() {
  segs.forEach(s => s._sync());
  refreshOptions();
  $('roleSel').value = S.groups.size === 0 ? -1 : S.groups.size === 1 ? [...S.groups][0] : 'm';
  $('hiredSel').value = S.hired; $('seasonSel').value = S.season; $('causeSel').value = S.cause; $('colorSel').value = S.colorBy;
  [['roleSel', S.groups.size > 0 || S.rrole >= 0], ['hiredSel', S.hired >= 0], ['seasonSel', S.season >= 0], ['causeSel', S.cause >= 0], ['countrySel', S.country >= 0], ['peakSel', S.peak >= 0]]
    .forEach(([id, on]) => $(id).parentElement.classList.toggle('on', on));
  $('countrySel').value = S.country; $('peakSel').value = S.peak;
  $('yearText').textContent = S.y0 === S.y1 ? S.y0 : `${S.y0}–${S.y1}`;
  $('subRange').textContent = `${S.y0}–${S.y1}`;
  $('storyBtn').setAttribute('aria-pressed', String(!!story));
  $('storyLabel').textContent = story ? `Story ${story.k + 1}/${SCENES.length}` : 'Watch the story';
  $('playIcon').setAttribute('d', playing ? 'M4 2.5h3v11H4zM9 2.5h3v11H9z' : 'M4 2.5v11l9-5.5z');
  const nActive = [S.y0 !== YEAR_MIN || S.y1 !== YEAR_MAX, S.groups.size > 0 || S.rrole >= 0, S.hired >= 0, S.season >= 0, S.cause >= 0, S.country >= 0, S.peak >= 0].filter(Boolean).length;
  $('reset').textContent = `Clear all (${nActive})`;
  $('reset').classList.toggle('on', nActive > 0);
}
// Each dropdown lists only values that have deaths under the other active filters, with counts.
function refreshOptions() {
  const count = (ex, key, n) => { const c = new Float64Array(n); let tot = 0; scan(ex, (i, dead) => { if (dead) { c[key(i)]++; tot++; } }); return [c, tot]; };
  const fill = (el, allLabel, entries, selected, extra = '') => {
    const [c, tot] = entries;
    const html = `<option value="-1">${allLabel} (${fmt(tot)})</option>` + entries[2].filter(k => c[k] > 0 || k === selected)
      .map(k => `<option value="${k}">${esc(entries[3](k))} (${fmt(c[k])})</option>`).join('') + extra;
    if (el._html !== html) { el.innerHTML = html; el._html = html; }
  };
  const order = c => d3.range(c.length).sort((a, b) => c[b] - c[a]);
  let e = count('group', i => D.group[i], 6);
  const multi = S.groups.size > 1 ? `<option value="m" disabled>${S.groups.size} roles</option>` : '';
  fill($('roleSel'), 'All roles', [...e, d3.range(6), k => GROUPS[k]], S.groups.size === 1 ? [...S.groups][0] : -2, multi);
  e = count('hired', i => D.hired[i], 2);
  fill($('hiredSel'), 'Everyone', [...e, [1, 0], k => k ? 'Hired staff' : 'Not hired'], S.hired);
  e = count('season', i => Math.max(0, D.season4[i]), 4);
  fill($('seasonSel'), 'All seasons', [...e, d3.range(4), k => SEASONS[k]], S.season);
  e = count('cause', i => D.cg[i], 6);
  fill($('causeSel'), 'All causes', [...e, order(e[0]), k => CAUSES[k]], S.cause);
  e = count('country', i => D.cit[i], D.dict.citizenship.length);
  fill($('countrySel'), 'All countries', [...e, order(e[0]), k => D.dict.citizenship[k]], S.country);
  e = count('peak', i => D.peak[i], D.dict.peak_name.length);
  fill($('peakSel'), 'All peaks', [...e, order(e[0]), k => D.dict.peak_name[k]], S.peak);
}
function applyTheme() { document.documentElement.dataset.theme = S.theme; applyPalette(); const b = $('themeBtn'); if (b) b.textContent = S.theme === 'dark' ? '☀ Light' : '☾ Dark'; }

function update() { if (story) { story = null; storyHL = null; $('story').classList.remove('on'); } renderAll(); writeUrl(); }
function setBarH() { document.documentElement.style.setProperty('--barH', ($('stage').offsetTop + 6) + 'px'); }
function renderAll() {
  if (!D) return;
  syncControls();
  renderKpis();
  renderLegend();
  renderMountain();
  renderDock();
  renderRoles();
  renderTrend();
  renderGrid();
  renderCauses();
}

// ---------- KPIs + insight ----------
function renderKpis() {
  let members = 0, deaths = 0, hiredM = 0, hiredD = 0, othM = 0, othD = 0;
  const heights = [], gd = new Array(6).fill(0);
  scan(null, (i, dead) => {
    members++;
    if (dead) { deaths++; gd[D.group[i]]++; if (D.dh[i] > 0) heights.push(D.dh[i]); }
  });
  scan('hired', (i, dead) => { if (D.hired[i]) { hiredM++; hiredD += dead; } else { othM++; othD += dead; } });
  heights.sort(d3.ascending);
  const med = d3.quantileSorted(heights, 0.5), q1 = d3.quantileSorted(heights, 0.25), q3 = d3.quantileSorted(heights, 0.75);
  const above = heights.filter(h => h > DEATH_ZONE).length;
  const kp = [
    [fmt(members), 'People on expeditions'],
    [fmt(deaths), 'Lives lost'],
    [members ? fmt2(deaths / members * 100) : '–', 'Lost per 100 people'],
    [med ? fmtM(med) : '–', 'Typical altitude'],
    [heights.length ? Math.round(above / heights.length * 100) + '%' : '–', 'Lost above 8,000 m']
  ];
  $('kpis').innerHTML = kp.map(([v, l]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('');
  if (!deaths) { $('insight').innerHTML = 'No one in the records matches these filters. Try widening the years or clearing a filter.'; return; }
  const top = d3.maxIndex(gd);
  const hr = hiredM && othM && othD ? (hiredD / hiredM) / (othD / othM) : null;
  let s = `<b>${fmt(deaths)}</b> ${deaths === 1 ? 'person' : 'people'} did not come home, out of ${fmt(members)} who set out (${fmt2(deaths / members * 100)} in every 100). `;
  if (med) s += `Half of them were lost between <b>${fmtM(q1)}</b> and <b>${fmtM(q3)}</b>. `;
  s += `<b>${GROUPS[top]}s</b>`.replace('staffs', 'staff').replace('Leaderships', 'Members of the leadership').replace('porterss', 'porters').replace('sciences', 'science').replace('supports', 'support') + ` make up ${Math.round(gd[top] / deaths * 100)}% of those lost`;
  if (hr && S.hired < 0) s += `, and the hired staff who carry, cook and fix the ropes are lost at <b>${fmt1(hr)}×</b> the rate of everyone else.`; else s += '.';
  $('insight').innerHTML = s;
}

// ---------- legend ----------
function renderLegend() {
  const m = COLOR_MODES[S.colorBy], el = $('legend');
  el.innerHTML = '';
  if (m.ramp) {
    const stops = d3.range(0, 1.01, 0.1).map(t => decadeColor(1950 + t * 60));
    el.innerHTML = `<span class="rl">≤1950s</span><span class="ramp" style="background:linear-gradient(90deg,${stops.join(',')})"></span><span class="rl">2010s</span><span class="rl" style="margin-left:8px">Click a decade bar in the timeline to filter</span>`;
    return;
  }
  // count deaths per key (ignoring that key's own filter)
  const ex = { group: 'group', cause: 'cause', hired: 'hired', season: 'season' }[S.colorBy];
  const cnt = new Array(m.keys().length).fill(0);
  scan(ex, (i, dead) => { if (dead) cnt[m.of(i)]++; });
  m.keys().forEach((label, k) => {
    if (S.colorBy === 'season' && !cnt[k]) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'li';
    const f = keyIsFiltered(k);
    if (f === false) b.classList.add('off');
    b.setAttribute('aria-pressed', String(!!f));
    b.innerHTML = `<span class="sw" style="background:${colorOfKey(k)}"></span>${esc(label)} <span class="rl">${fmt(cnt[k])}</span>`;
    b.title = 'Click to filter';
    b.addEventListener('click', () => toggleKey(k));
    b.addEventListener('pointerenter', () => { if (!storyHL) d3.selectAll('#mtn .dot').attr('opacity', i => m.of(i) === k ? 1 : 0.08); });
    b.addEventListener('pointerleave', () => { if (!storyHL) d3.selectAll('#mtn .dot').attr('opacity', 0.92); });
    el.appendChild(b);
  });
  const h = document.createElement('span'); h.className = 'rl hint'; h.textContent = 'hover to highlight · click to filter'; el.appendChild(h);
}

// ---------- mountain ----------
function ridgePath(cx, baseHW, ySummit, yBase, seed, steps = 14) {
  const pts = [];
  const noise = t => (Math.sin(seed * 7.1 + t * 23.3) * 0.5 + Math.sin(seed * 3.7 + t * 51.7) * 0.3);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = cx - baseHW * (1 - t);
    const y = yBase + (ySummit - yBase) * t + (s > 0 && s < steps ? noise(t) * (yBase - ySummit) * 0.035 : 0);
    pts.push([x, y]);
  }
  for (let s = steps - 1; s >= 0; s--) {
    const t = s / steps;
    const x = cx + baseHW * (1 - t) * (0.92 + 0.08 * Math.sin(seed));
    const y = yBase + (ySummit - yBase) * t + (s > 0 ? noise(t + 0.5) * (yBase - ySummit) * 0.03 : 0);
    pts.push([x, y]);
  }
  return 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') + 'Z';
}

// approximate camp altitudes on Everest's South Col route (for the zoomed view)
const CAMPS = { 'Everest': [['Base Camp', 5364], ['Camp 1', 6065], ['Camp 2', 6400], ['Camp 3', 7162], ['Camp 4 · South Col', 7906]] };
let lastLayout = null;
const FLOWER = { k0: 1, pos: new Map() };
function flowerTf(i, s) { const p = FLOWER.pos.get(i) || [0, 0]; return `translate(${p[0].toFixed(1)},${p[1].toFixed(1)}) rotate(${(D.rand[i] * 72).toFixed(0)}) scale(${(FLOWER.k0 * s).toFixed(3)})`; }
let storyHL = null;
let pinned = -1;
function renderMountain() {
  const el = $('mtn');
  const W = el.clientWidth, H = Math.max(260, el.clientHeight);
  const histW = W < 560 ? 0 : Math.min(130, W * 0.12);
  const m = { t: 58, r: histW + 18, b: 24, l: 54 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const r = W < 600 ? 3 : 3.8;

  const deaths = []; let noHeight = 0;
  scan(null, (i, dead) => { if (dead) { if (D.dh[i] > 0) deaths.push(i); else noHeight++; } });

  const zoom = S.xMode === 'peak' && S.peak >= 0 ? S.peak : -1;
  let lo = Y_MIN, hi = Y_MAX, summitZ = 0;
  if (zoom >= 0) {
    summitZ = Math.max(D.dict.peak_height[zoom] || 0, d3.max(deaths, i => D.dh[i]) || 0, 4000);
    const hs = deaths.map(i => D.dh[i]).sort(d3.ascending);
    const low = hs.length ? d3.quantileSorted(hs, 0.02) : summitZ - 3000;
    hi = Math.ceil((summitZ + 250) / 500) * 500;
    lo = Math.max(1000, Math.min(hi - 2500, Math.floor((Math.min(low, summitZ - 1500) - 300) / 500) * 500));
  }
  const y = d3.scaleLinear([lo, hi], [ih, 0]);
  const yc = v => y(Math.max(lo, Math.min(hi, v)));
  const zoomChanged = !!lastLayout && lastLayout.zoom !== zoom && S.xMode === 'peak' && lastLayout.mode === 'peak';
  const T = zoomChanged ? 850 : 600;

  let svg = d3.select(el).select('svg');
  if (svg.empty()) {
    svg = d3.select(el).append('svg');
    const defs = svg.append('defs');
    defs.append('clipPath').attr('id', 'plotClip').append('rect');
    ['lit', 'shade', 'far1', 'far2', 'mist'].forEach(id => {
      const g = defs.append('linearGradient').attr('id', 'g-' + id).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
      g.append('stop').attr('offset', '0%').attr('class', 's0');
      g.append('stop').attr('offset', '100%').attr('class', 's1');
    });
    const gl = defs.append('filter').attr('id', 'glow').attr('x', '-150%').attr('y', '-150%').attr('width', '400%').attr('height', '400%');
    gl.append('feGaussianBlur').attr('stdDeviation', 3).attr('result', 'b');
    const mg = gl.append('feMerge'); mg.append('feMergeNode').attr('in', 'b'); mg.append('feMergeNode').attr('in', 'b'); mg.append('feMergeNode').attr('in', 'SourceGraphic');
    const root = svg.append('g').attr('class', 'root');
    root.append('g').attr('class', 'zone');
    root.append('g').attr('class', 'yaxis axis');
    root.append('g').attr('class', 'xaxis axis');
    const scene = root.append('g').attr('class', 'scene').attr('clip-path', 'url(#plotClip)');
    const cam = scene.append('g').attr('class', 'cam');
    cam.append('g').attr('class', 'far');
    cam.append('g').attr('class', 'mountains');
    root.append('g').attr('class', 'zoneLine');
    root.append('g').attr('class', 'ledges');
    root.append('g').attr('class', 'streaks');
    root.append('g').attr('class', 'dots');
    root.append('g').attr('class', 'labels');
    root.append('g').attr('class', 'hist');
    d3.select(el).append('button').attr('type', 'button').attr('class', 'backbtn').text('← All peaks')
      .on('click', () => { S.peak = -1; update(); });
    svg.on('click', e => { if (!e.target.closest || !e.target.closest('.dot')) unpin(); });
    // flower mark: five petals around a pale centre, unit size ~ radius 5
    const fl = defs.append('g').attr('id', 'flower');
    const petal = a => { const rot = (px, py) => [px * Math.cos(a) - py * Math.sin(a), px * Math.sin(a) + py * Math.cos(a)].map(v => v.toFixed(2)).join(',');
      return `M${rot(0, -0.6)}C${rot(2.3, -1.6)} ${rot(1.9, -4.6)} ${rot(0, -5.2)}C${rot(-1.9, -4.6)} ${rot(-2.3, -1.6)} ${rot(0, -0.6)}Z`; };
    fl.append('path').attr('d', d3.range(5).map(k => petal(k / 5 * 2 * Math.PI)).join(''));
    fl.append('circle').attr('r', 1.35).style('fill', 'var(--flower-core)').attr('stroke', 'rgba(0,0,0,.25)').attr('stroke-width', 0.3);
  }
  svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`)
    .attr('role', 'img').attr('aria-label', `${deaths.length} lives lost, each placed at the altitude where it happened.`);
  d3.select(el).select('.backbtn').classed('on', zoom >= 0);
  const MT = MTN[S.theme];
  ['lit', 'shade', 'far1', 'far2'].forEach(id => { svg.select(`#g-${id} .s0`).attr('stop-color', MT[id][0]); svg.select(`#g-${id} .s1`).attr('stop-color', MT[id][1]); });
  svg.select('#g-mist .s0').attr('stop-color', MT.mist).attr('stop-opacity', 0);
  svg.select('#g-mist .s1').attr('stop-color', MT.mist).attr('stop-opacity', 0.95);
  const root = svg.select('.root').attr('transform', `translate(${m.l},${m.t})`);
  svg.select('#plotClip rect').attr('x', 0).attr('y', -m.t).attr('width', iw).attr('height', ih + m.t + 2);

  // death zone band + y axis
  const dz = hi > DEATH_ZONE && lo < DEATH_ZONE;
  root.select('.zone').selectAll('rect').data([0]).join('rect').attr('x', 0).attr('y', 0).attr('width', iw)
    .transition().duration(T).attr('height', hi > DEATH_ZONE ? y(Math.max(lo, DEATH_ZONE)) : 0).attr('fill', 'var(--zone)');
  const step = hi - lo > 4000 ? 1000 : 500;
  const yax = root.select('.yaxis');
  (zoomChanged ? yax.transition().duration(T).ease(d3.easeCubicInOut) : yax)
    .call(d3.axisLeft(y).tickValues(d3.range(Math.ceil(lo / step) * step, hi + 1, step)).tickFormat(v => fmt(v) + ' m').tickSize(-iw).tickPadding(8));
  yax.selectAll('.tick line').attr('stroke', 'var(--grid)').attr('stroke-dasharray', '2,3');
  yax.selectAll('.tick text').attr('class', 'num');
  const zl = root.select('.zoneLine'); zl.selectAll('*').remove();
  if (dz) {
    zl.append('line').attr('x1', 0).attr('x2', iw).attr('y1', y(DEATH_ZONE)).attr('y2', y(DEATH_ZONE))
      .attr('stroke', 'var(--zone-line)').attr('stroke-dasharray', '5,4').attr('stroke-width', 1.2).attr('opacity', 0.85)
      .attr('filter', S.theme === 'dark' ? 'url(#glow)' : null);
    zl.append('text').attr('x', -8).attr('y', y(DEATH_ZONE) + 15).attr('text-anchor', 'end').attr('fill', 'var(--zone-line)').attr('class', 'bold').style('font-size', '10px').text('death zone');
  }

  const cam = root.select('.cam');
  const far = root.select('.far'); far.selectAll('*').remove();
  const mg = root.select('.mountains'); mg.selectAll('*').remove();
  const lab = root.select('.labels'); lab.selectAll('*').remove();
  const ledges = root.select('.ledges'); ledges.selectAll('*').remove();
  let posX;
  const info = new Map();
  let baseHW = 0;
  root.select('.xaxis').attr('transform', `translate(0,${ih})`);
  if (S.xMode === 'peak') root.select('.xaxis').selectAll('*').remove();

  if (S.xMode === 'peak' && zoom < 0) {
    const byPeak = d3.rollup(deaths, v => v.length, i => D.peak[i]);
    const maxN = Math.max(2, Math.min(14, Math.floor(iw / 78)));
    let peaks = [...byPeak.entries()].sort((a, b) => b[1] - a[1]);
    const hidden = peaks.slice(maxN); peaks = peaks.slice(0, maxN);
    const bw = iw / Math.max(1, peaks.length);
    baseHW = Math.min(bw * 0.95, iw * 0.38);
    peaks.forEach(([p, n], k) => {
      const summit = Math.max(D.dict.peak_height[p] || 0, d3.max(deaths.filter(i => D.peak[i] === p), i => D.dh[i]) || 0, Y_MIN + 600);
      info.set(p, { cx: bw * (k + 0.5), summit, n, k, hw: baseHW });
    });
    farRanges(far, iw, ih, y, 11, lo, hi);
    const order = peaks.map(p => p[0]).sort((a, b) => info.get(b).summit - info.get(a).summit);
    order.forEach(p => {
      const f = info.get(p);
      drawPeak(mg.append('g').attr('class', 'mt'), { id: 'pk' + p, cx: f.cx, hw: baseHW, ySum: y(f.summit), yBase: ih + 2, ySnow: y(f.summit - Math.min(1300, (f.summit - lo) * 0.26)), seed: p + 1 });
    });
    mistBand(mg, iw, ih);
    const fits = bw > 62;
    peaks.forEach(([p]) => {
      const f = info.get(p);
      const g = lab.append('g').attr('class', 'summit').attr('tabindex', 0).attr('role', 'button').attr('aria-label', `Zoom into ${D.dict.peak_name[p]}`)
        .on('click', () => { S.peak = p; update(); })
        .on('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); S.peak = p; update(); } });
      const stag = (!fits && f.k % 2) ? 22 : 0;
      const ty = Math.max(-m.t + 12 + stag, y(f.summit) - 28 - stag);
      g.append('rect').attr('x', f.cx - bw / 2).attr('y', ty - 12).attr('width', bw).attr('height', y(f.summit) - ty + 14).attr('fill', 'transparent');
      g.append('line').attr('x1', f.cx).attr('x2', f.cx).attr('y1', ty + 16).attr('y2', y(f.summit) - 3).attr('stroke', 'var(--text-3)').attr('stroke-width', 0.8);
      g.append('text').attr('class', 'name t1 bold').attr('x', f.cx).attr('y', ty).attr('text-anchor', 'middle').text(truncate(D.dict.peak_name[p], Math.max(6, Math.floor(bw * (fits ? 1 : 2) / 7))));
      g.append('text').attr('class', 'meta num').attr('x', f.cx).attr('y', ty + 12).attr('text-anchor', 'middle').text(`${fmt(D.dict.peak_height[p])} m · ${f.n} lost`);
    });
    posX = i => {
      const f = info.get(D.peak[i]);
      const h = Math.max(lo, Math.min(D.dh[i], f.summit));
      const hw = Math.max(3, baseHW * 0.86 * (f.summit - h) / (f.summit - lo));
      return Math.max(r, Math.min(iw - r, f.cx + (D.rand[i] * 2 - 1) * hw));
    };
    const shown = new Set(info.keys());
    deaths.splice(0, deaths.length, ...deaths.filter(i => shown.has(D.peak[i])));
    const hiddenN = d3.sum(hidden, p => p[1]);
    $('mtnNote').textContent = (hiddenN ? `${fmt(hiddenN)} more lives were lost on ${hidden.length} other peaks not drawn here (choose one in the Peak filter, or switch to Timeline). ` : '')
      + (noHeight ? `For ${noHeight} people, the altitude was never recorded. ` : '') + 'Click a summit to zoom in. Outlines are stylised; summits sit at true heights.';
  } else if (S.xMode === 'peak') {
    // zoomed into one peak
    const p = zoom, cx = iw / 2;
    baseHW = Math.min(iw * 0.42, ih * 1.1);
    info.set(p, { cx, summit: summitZ, hw: baseHW });
    farRanges(far, iw, ih, y, p + 3, lo, hi);
    const side = far.append('g').attr('opacity', 0.8);
    [[-0.34, 0.72, 0.3], [0.36, 0.62, 0.28]].forEach(([dx, hf, wf], k) => {
      const sh = lo + (summitZ - lo) * hf;
      drawPeak(side.append('g'), { id: 'sd' + k, cx: cx + dx * iw, hw: iw * wf, ySum: y(sh), yBase: ih + 2, ySnow: y(sh - (sh - lo) * 0.22), seed: p * 7 + k + 3 });
    });
    drawPeak(mg.append('g').attr('class', 'mt'), { id: 'pkz' + p, cx, hw: baseHW, ySum: y(summitZ), yBase: ih + 2, ySnow: y(summitZ - Math.min(1300, (summitZ - lo) * 0.26)), seed: p + 1 });
    mistBand(mg, iw, ih);
    const hwAt = h => baseHW * 0.86 * (summitZ - h) / (summitZ - lo);
    posX = i => {
      const h = Math.max(lo, Math.min(D.dh[i], summitZ));
      return Math.max(r, Math.min(iw - r, cx + (D.rand[i] * 2 - 1) * Math.max(3, hwAt(h))));
    };
    // ledges: camps where known, otherwise the deadliest band
    const name = D.dict.peak_name[p];
    let marks = (CAMPS[name] || []).filter(([, h]) => h > lo && h < summitZ);
    if (!marks.length && deaths.length) {
      const bins = d3.rollup(deaths, v => v.length, i => Math.floor(D.dh[i] / 250) * 250);
      const [b0, n] = [...bins.entries()].sort((a, b) => b[1] - a[1])[0];
      marks = [[`Most lives lost here · ${n}`, b0 + 125]];
    }
    marks.forEach(([label, h]) => {
      const w = Math.max(12, hwAt(h)) + 8, yy = y(h);
      const g = ledges.append('g').attr('opacity', 0);
      g.append('line').attr('x1', cx - w).attr('x2', cx + w).attr('y1', yy).attr('y2', yy).attr('stroke', 'var(--text)').attr('stroke-opacity', 0.55).attr('stroke-dasharray', '1,3').attr('stroke-width', 1.2);
      g.append('circle').attr('cx', cx + w).attr('cy', yy).attr('r', 2.5).attr('fill', 'var(--text)');
      const near = deaths.filter(i => Math.abs(D.dh[i] - h) <= 150).length;
      g.append('text').attr('x', cx + w + 8).attr('y', yy + 4).attr('class', 't1 bold halo').text(label);
      g.append('text').attr('x', cx + w + 8).attr('y', yy + 16).attr('class', 'num halo').style('font-size', '10px').text(`${fmt(h)} m${CAMPS[name] ? ` · ${near} lost within 150 m` : ''}`);
      g.transition().delay(zoomChanged ? T : 0).duration(400).attr('opacity', 1);
    });
    const g = lab.append('g').attr('class', 'summit').attr('role', 'button').attr('tabindex', 0).attr('aria-label', 'Back to all peaks')
      .on('click', () => { S.peak = -1; update(); });
    const ty = Math.max(-m.t + 18, y(summitZ) - 34);
    g.append('text').attr('x', cx).attr('y', ty).attr('text-anchor', 'middle').attr('class', 't1 bold').style('font-size', '17px').text(name);
    g.append('text').attr('x', cx).attr('y', ty + 15).attr('text-anchor', 'middle').attr('class', 'num').text(`${fmt(D.dict.peak_height[p])} m · ${fmt(deaths.length + noHeight)} lives lost`);
    $('mtnNote').textContent = (noHeight ? `For ${noHeight} people here, the altitude was never recorded. ` : '') + (CAMPS[name] ? 'Camp heights are approximate (South Col route). ' : '') + 'Press Esc or “All peaks” to zoom out.';
  } else {
    const x = d3.scaleLinear([S.y0 - 0.5, S.y1 + 0.5], [0, iw]);
    // altitude zones instead of mountains: what each height band means on a climb
    const ZONES = [[3000, 5500, 'Approach & base camps'], [5500, 7000, 'Glaciers, icefalls & lower camps'], [7000, 8000, 'High camps'], [8000, 9000, 'Death zone']];
    ZONES.forEach(([z0, z1, label], k) => {
      far.append('rect').attr('x', 0).attr('width', iw).attr('y', y(z1)).attr('height', y(z0) - y(z1))
        .attr('fill', k === 3 ? 'transparent' : 'var(--text)').attr('opacity', k % 2 ? 0.045 : 0.015);
      far.append('line').attr('x1', 0).attr('x2', iw).attr('y1', y(z0)).attr('y2', y(z0)).attr('stroke', 'var(--line)');
      lab.append('text').attr('x', 8).attr('y', y(z1) + 16).attr('class', 'bold halo').style('font-size', '10.5px').style('letter-spacing', '0.04em')
        .attr('fill', k === 3 ? 'var(--zone-line)' : 'var(--text-3)').text(label.toUpperCase());
    });
    root.select('.xaxis').call(d3.axisBottom(x).ticks(Math.min(12, iw / 70)).tickFormat(d3.format('d')).tickSizeOuter(0));
    posX = i => x(D.year[i] + (D.rand[i] - 0.5) * 0.8);
    // rolling 5-year median death altitude
    const byYear = d3.group(deaths, i => D.year[i]);
    const med = d3.range(S.y0, S.y1 + 1).map(yr => {
      const hs = []; for (let j = yr - 4; j <= yr; j++) (byYear.get(j) || []).forEach(i => hs.push(D.dh[i]));
      return { yr, v: hs.length >= 8 ? d3.median(hs) : null };
    });
    const line = d3.line().defined(d => d.v != null).x(d => x(d.yr)).y(d => y(d.v)).curve(d3.curveMonotoneX);
    ledges.append('path').datum(med).attr('d', line).attr('fill', 'none').attr('stroke', 'var(--card)').attr('stroke-width', 5).attr('opacity', 0.7);
    ledges.append('path').datum(med).attr('d', line).attr('fill', 'none').attr('stroke', 'var(--text)').attr('stroke-width', 2).attr('stroke-linecap', 'round');
    const mids = med.filter(d => d.v != null), last = mids.length ? mids.reduce((b, d) => Math.abs(d.yr - (S.y0 + S.y1) * 0.5) < Math.abs(b.yr - (S.y0 + S.y1) * 0.5) ? d : b) : null;
    if (last) lab.append('text').attr('x', x(last.yr)).attr('y', y(last.v) - 10).attr('text-anchor', 'middle').attr('class', 't1 bold halo').style('font-size', '11px').text(`typical altitude: ${fmt(Math.round(last.v / 10) * 10)} m`);
    $('mtnNote').textContent = (noHeight ? `For ${noHeight} people, the altitude was never recorded. ` : '') + 'Each flower is one life, placed by year and the altitude where it was lost. The line is the typical (median) altitude over five-year windows.';
  }

  // camera move between overview and zoom
  if (zoomChanged) {
    let start = null;
    if (zoom >= 0 && lastLayout.info.has(zoom)) {
      const o = lastLayout.info.get(zoom), k = o.hw / baseHW, cx = iw / 2;
      start = `translate(${o.cx - k * cx},${ih - k * ih}) scale(${k})`;
    } else if (zoom < 0 && info.has(lastLayout.zoom)) {
      const o = info.get(lastLayout.zoom), k = lastLayout.baseHW / o.hw;
      start = `translate(${iw / 2 - k * o.cx},${ih - k * ih}) scale(${k})`;
    }
    if (start) cam.interrupt().attr('transform', start).transition().duration(T).ease(d3.easeCubicInOut).attr('transform', 'translate(0,0) scale(1)');
  } else cam.interrupt().attr('transform', null);
  lastLayout = { zoom, info, baseHW, mode: S.xMode };

  // dots
  const drop = S._drop; S._drop = false;
  const playYear = playing ? S.y1 : null;
  const isGlow = i => (playYear !== null && D.year[i] === playYear) || (storyHL && storyHL(i) && S.theme === 'dark') || i === pinned;
  const baseOp = i => storyHL ? (storyHL(i) ? 1 : 0.07) : hoverBand ? (D.dh[i] >= hoverBand[0] && D.dh[i] < hoverBand[1] ? 0.95 : 0.1) : 0.92;
  const k0 = r / 3.8 * 0.92;
  const tf = (i, yy, s = 1) => `translate(${posX(i).toFixed(1)},${yy.toFixed(1)}) rotate(${(D.rand[i] * 72).toFixed(0)}) scale(${(k0 * s).toFixed(3)})`;
  const sz = i => i === pinned ? 2 : 1;
  FLOWER.k0 = k0;
  deaths.forEach(i => { FLOWER.pos.set(i, [posX(i), yc(D.dh[i])]); });
  const dots = root.select('.dots').selectAll('use.dot').data(deaths, i => i);
  dots.exit().interrupt().transition().duration(250).attr('opacity', 0).remove();
  const falling = drop || playYear !== null;
  const ent = dots.enter().append('use').attr('class', 'dot').attr('href', '#flower')
    .attr('transform', i => falling ? tf(i, -m.t - 30) : tf(i, yc(D.dh[i]), 0.01));
  const all = ent.merge(dots);
  all.attr('fill', colorOf).attr('stroke', S.theme === 'dark' ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.35)').attr('stroke-width', 0.35)
    .attr('filter', i => isGlow(i) ? 'url(#glow)' : null)
    .attr('opacity', baseOp)
    .attr('tabindex', -1)
    .on('pointerenter', (e, i) => { d3.select(e.currentTarget).raise().interrupt().attr('transform', tf(i, yc(D.dh[i]), 2.1)); if (pinned < 0) showMemo(i, posX(i) + m.l, W); })
    .on('pointerleave', (e, i) => { d3.select(e.currentTarget).attr('transform', tf(i, yc(D.dh[i]), sz(i))); if (pinned < 0) hideMemo(); })
    .on('click', (e, i) => { e.stopPropagation(); pin(i, posX(i) + m.l, W); });
  if (drop) {
    const yrs = d3.extent(deaths, i => D.year[i]);
    ent.transition().delay(i => (D.year[i] - yrs[0]) / Math.max(1, yrs[1] - yrs[0]) * 2600 + D.rand[i] * 250).duration(850).ease(d3.easeQuadIn).attr('transform', i => tf(i, yc(D.dh[i])));
  } else if (playYear !== null) {
    ent.transition().delay(i => D.rand[i] * 120).duration(650).ease(d3.easeQuadIn).attr('transform', i => tf(i, yc(D.dh[i])));
    const st = root.select('.streaks');
    ent.each(i => {
      const x = posX(i), yy = yc(D.dh[i]);
      st.append('line').attr('class', 'streak').attr('x1', x).attr('x2', x).attr('y1', -m.t).attr('y2', -m.t).attr('stroke', colorOf(i)).attr('stroke-width', 1.5).attr('stroke-linecap', 'round').attr('opacity', 0.7)
        .transition().delay(D.rand[i] * 120).duration(650).ease(d3.easeQuadIn).attr('y2', yy).attr('y1', yy - 70)
        .transition().duration(500).attr('y1', yy).attr('opacity', 0).remove();
    });
  } else {
    ent.transition().duration(500).delay(i => D.rand[i] * 250).attr('transform', i => tf(i, yc(D.dh[i])));
  }
  dots.interrupt().transition().duration(T).ease(d3.easeCubicInOut).attr('transform', i => tf(i, yc(D.dh[i]), sz(i)));
  if (!deaths.length) lab.append('text').attr('class', 't1').attr('x', iw / 2).attr('y', ih / 2).attr('text-anchor', 'middle').text('No one in the records matches these filters');

  // marginal histogram
  const hist = root.select('.hist').attr('transform', `translate(${iw + 14},0)`);
  hist.selectAll('*').remove();
  if (histW) {
    const hstep = hi - lo > 4000 ? 250 : 125;
    const keys = COLOR_MODES[S.colorBy].keys().length;
    const allD = []; scan(null, (i, dead) => { if (dead && D.dh[i] > 0) allD.push(i); });
    const bins = d3.range(lo, hi, hstep).map(b0 => ({ b0, b1: b0 + hstep, n: 0, by: new Array(keys).fill(0) }));
    allD.forEach(i => { const h = Math.max(lo, Math.min(hi - 1, D.dh[i])); const b = bins[Math.floor((h - lo) / hstep)]; b.n++; b.by[COLOR_MODES[S.colorBy].of(i)]++; });
    const hx = d3.scaleLinear([0, d3.max(bins, b => b.n) || 1], [0, histW - 34]);
    const bh = Math.abs(y(lo) - y(lo + hstep));
    hist.append('text').attr('x', 0).attr('y', -10).attr('class', 'bold').text('Lives lost by altitude');
    const bg = hist.selectAll('g.bin').data(bins).join('g').attr('class', 'bin').attr('transform', b => `translate(0,${y(b.b1)})`);
    bg.append('rect').attr('width', histW).attr('height', bh).attr('fill', 'transparent');
    bg.each(function (b) {
      let x0 = 0; const g = d3.select(this);
      b.by.forEach((v, k) => { if (!v) return; const w = hx(v); g.append('rect').attr('x', x0).attr('y', 0.5).attr('width', Math.max(0, w - 1)).attr('height', Math.max(1, bh - 1)).attr('fill', colorOfKey(k)); x0 += w; });
      if (b.n && bh >= 9) g.append('text').attr('x', hx(b.n) + 4).attr('y', bh / 2 + 3.5).attr('class', 'num').style('font-size', '10px').text(b.n);
    });
    bg.style('cursor', 'crosshair')
      .on('pointerenter', (e, b) => { hoverBand = [b.b0, b.b1]; root.selectAll('.dot').attr('opacity', i => D.dh[i] >= b.b0 && D.dh[i] < b.b1 ? 0.95 : 0.1);
        showTip(e, `<div class="tt">${fmt(b.b0)}–${fmt(b.b1)} m</div><table><tr><td>Lives lost</td><td class="n">${fmt(b.n)}</td></tr><tr><td>Share</td><td class="n">${allD.length ? Math.round(b.n / allD.length * 100) : 0}%</td></tr></table>`); })
      .on('pointermove', moveTip)
      .on('pointerleave', () => { hoverBand = null; root.selectAll('.dot').attr('opacity', baseOp); hideTip(); });
    const hs = allD.map(i => D.dh[i]).sort(d3.ascending);
    const med = d3.quantileSorted(hs, 0.5);
    if (med) {
      hist.append('line').attr('x1', -6).attr('x2', histW).attr('y1', y(med)).attr('y2', y(med)).attr('stroke', 'var(--text)').attr('stroke-width', 1.2).attr('stroke-dasharray', '3,2');
      hist.append('text').attr('x', -6).attr('y', y(med) + 12).attr('text-anchor', 'end').attr('class', 't1 bold num').style('font-size', '10px').style('paint-order', 'stroke').style('stroke', 'var(--sky-bot)').style('stroke-width', 3).text(`median ${fmt(med)} m`);
    }
  }
}

// ---------- timeline dock ----------
function renderDock() {
  const el = $('timeline'), W = el.clientWidth, H = 40;
  if (!W) return;
  const years = d3.range(YEAR_MIN, YEAR_MAX + 1);
  const cnt = new Map(years.map(y => [y, 0]));
  scan('year', (i, dead) => { if (dead) cnt.set(D.year[i], cnt.get(D.year[i]) + 1); });
  const x = d3.scaleLinear([YEAR_MIN, YEAR_MAX + 1], [0, W]);
  const bh = 26, yS = d3.scaleLinear([0, d3.max(cnt.values()) || 1], [0, bh]);
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('width', W).attr('height', H);
  svg.selectAll('*').remove();
  const bw = Math.max(1, x(YEAR_MIN + 1) - x(YEAR_MIN) - 1);
  svg.append('g').selectAll('rect').data(years).join('rect')
    .attr('x', y => x(y)).attr('width', bw).attr('y', y => bh - yS(cnt.get(y))).attr('height', y => yS(cnt.get(y)))
    .attr('rx', Math.min(1.5, bw / 2))
    .attr('fill', y => y >= S.y0 && y <= S.y1 ? 'var(--text-2)' : 'var(--grid)')
    .attr('opacity', y => playing && y === S.y1 ? 1 : 0.85);
  const tickStep = W < 400 ? 40 : 20;
  svg.append('g').selectAll('text').data(years.filter(y => y % tickStep === 0)).join('text')
    .attr('x', y => x(y)).attr('y', H - 1).attr('text-anchor', 'middle').style('font-size', '9.5px').attr('class', 'num').text(d => d);
  const yearAt = px => Math.max(YEAR_MIN, Math.min(YEAR_MAX, Math.round(x.invert(px))));
  const brush = d3.brushX().extent([[0, 0], [W, bh + 2]]).handleSize(8)
    .on('end', e => {
      if (!e.sourceEvent) return;
      if (!e.selection) { S.y0 = YEAR_MIN; S.y1 = YEAR_MAX; }
      else { S.y0 = yearAt(e.selection[0]); S.y1 = Math.max(S.y0, yearAt(e.selection[1]) - 1); }
      stopPlay(); update();
    });
  const g = svg.append('g').attr('class', 'brush').call(brush);
  g.call(brush.move, [x(S.y0), x(S.y1 + 1)]);
  g.select('.overlay').attr('aria-label', 'Year range');
  if (playing) svg.append('line').attr('x1', x(S.y1 + 0.5)).attr('x2', x(S.y1 + 0.5)).attr('y1', -4).attr('y2', bh + 2).attr('stroke', 'var(--accent)').attr('stroke-width', 2);
}

// ---------- memorial card ----------
function memoHtml(i) {
  const p = D.peak[i], ph = D.dict.peak_height[p], h = D.dh[i];
  const sameYear = D.deathIdx.filter(j => D.peak[j] === p && D.year[j] === D.year[i]).length;
  const higherThan = Math.round(d3.bisectLeft(D.allH, h) / D.allH.length * 100);
  const below = ph - h;
  const sex = { M: 'Man', F: 'Woman' }[D.dict.sex[D.sex[i]]] || 'Person';
  const age = D.age[i] > 0 ? `${sex}, ${D.age[i]}` : sex + ', age unknown';
  const frac = ph ? Math.max(0, Math.min(1, (h - 3000) / (ph - 3000))) : 0;
  return `<button class="x" type="button" aria-label="Close">×</button>
  <div class="alt">${fmt(h)} m<small>${below > 0 ? fmt(below) + ' m below the summit' : 'at the summit'}</small></div>
  <div class="cause"><span class="sw" style="background:${colorOf(i)}"></span>${esc(D.dict.death_cause[D.cause[i]] || 'Unknown cause')}</div>
  <dl>
    <dt>Peak</dt><dd>${esc(D.dict.peak_name[p])} <span style="color:var(--text-2)">${fmt(ph)} m</span></dd>
    <dt>When</dt><dd>${esc(D.dict.season[D.season[i]])} ${D.year[i]}</dd>
    <dt>Role</dt><dd>${esc(D.dict.rrole[D.rrole[i]])}${D.hired[i] ? '<span class="badge">hired</span>' : ''}</dd>
    <dt>From</dt><dd>${esc(D.dict.citizenship[D.cit[i]])}</dd>
    <dt>Who</dt><dd>${age}</dd>
  </dl>
  <div class="gauge"><div class="bar"><i style="bottom:calc(${(frac * 100).toFixed(0)}% - 6px);background:${colorOf(i)}"></i></div>
    <div>${sameYear === 1 ? `The only life lost on ${esc(D.dict.peak_name[p])} in ${D.year[i]}.` : `One of <b>${sameYear}</b> lives lost on ${esc(D.dict.peak_name[p])} in ${D.year[i]}.`}<br>Higher than <b>${higherThan}%</b> of the places where others fell.</div></div>`;
}
function showMemo(i, x, W) {
  const el = $('memo');
  el.innerHTML = memoHtml(i);
  el.classList.toggle('left', x > W / 2); el.classList.toggle('right', x <= W / 2);
  const mtnTop = $('mtn').offsetTop;
  el.style.top = (mtnTop + 40) + 'px';
  el.classList.add('on');
  const xb = el.querySelector('.x'); if (xb) xb.onclick = unpin;
}
function hideMemo() { $('memo').classList.remove('on'); }
function pin(i, x, W) {
  const prev = pinned; pinned = i;
  d3.selectAll('#mtn .dot').filter(j => j === prev).attr('transform', j => flowerTf(j, 1)).attr('filter', null);
  d3.selectAll('#mtn .dot').filter(j => j === i).raise().attr('transform', j => flowerTf(j, 2)).attr('filter', 'url(#glow)');
  showMemo(i, x, W); $('memo').classList.add('pinned');
}
function unpin() {
  if (pinned < 0) return;
  const prev = pinned; pinned = -1;
  d3.selectAll('#mtn .dot').filter(j => j === prev).attr('transform', j => flowerTf(j, 1)).attr('filter', null);
  $('memo').classList.remove('pinned'); hideMemo();
}

// ---------- story mode ----------
let story = null;
const STORY_MS = 8000;
let SCENES = [];
function buildScenes() {
  const all = D.deathIdx, withH = all.filter(i => D.dh[i] > 0);
  const ev = D.dict.peak_name.indexOf('Everest');
  const nEv = all.filter(i => D.peak[i] === ev).length;
  const n8 = withH.filter(i => D.dh[i] > DEATH_ZONE).length;
  const av = all.filter(i => D.cg[i] === 0), avH = av.filter(i => D.hired[i]).length;
  const avMed = d3.median(av.filter(i => D.dh[i] > 0), i => D.dh[i]);
  let hm = [0, 0], hd = [0, 0]; for (let i = 0; i < D.n; i++) { hm[D.hired[i]]++; hd[D.hired[i]] += D.died[i]; }
  const ratio = (hd[1] / hm[1]) / (hd[0] / hm[0]);
  const ss = D.dict.peak_name.map((n, k) => [k, all.filter(i => D.peak[i] === k).length]).sort((a, b) => b[1] - a[1]);
  SCENES = [
    { title: `${fmt(all.length)} lives`, body: `Since ${YEAR_MIN}, <b>${fmt(all.length)} people</b> set out for Nepal’s peaks and never came home. Each flower is one of them, laid down in the order they were lost, at the altitude where they fell.`, set: s => {}, drop: true },
    { title: 'Everest’s long shadow', body: `On Everest alone, <b>${nEv} people</b> lost their lives, more than on ${D.dict.peak_name[ss[1][0]]} and ${D.dict.peak_name[ss[2][0]]} together. The dotted ledges mark the camps of the South Col route, where many rested for the last time.`, set: s => { s.peak = ev; } },
    { title: 'Above 8,000 metres', body: `<b>${fmt(n8)} people</b> (${Math.round(n8 / withH.length * 100)}% of those whose altitude is known) were lost above 8,000 m, in the “death zone”, where each breath holds roughly a third of the oxygen at sea level.`, set: s => {}, hl: i => D.dh[i] > DEATH_ZONE },
    { title: 'When the snow gives way', body: `Avalanches took more lives than anything else: <b>${av.length} people</b>, and <b>${Math.round(avH / av.length * 100)}%</b> of them were hired staff. Most were lost around ${fmt(avMed)} m, on the approach slopes and icefalls that Sherpas and porters cross again and again, carrying loads for others.`, set: s => { s.colorBy = 'cause'; }, hl: i => D.cg[i] === 0 },
    { title: 'Those who make the climbs possible', body: `The Sherpas, guides, cooks and porters hired to support expeditions are lost at <b>${fmt1(ratio)}×</b> the rate of the people they work for: ${fmt2(hd[1] / hm[1] * 100)} vs ${fmt2(hd[0] / hm[0] * 100)} in every 100.`, set: s => { s.colorBy = 'hired'; } },
    { title: 'Remember them', body: 'Explore by role, country, season or years. Click a summit to come closer, click a flower to read what is known of that person, or press play to watch the decades unfold.', set: s => {}, end: true }
  ];
}
function startStory() {
  stopPlay(); unpin();
  story = { k: 0, timer: null };
  showScene(0);
}
function showScene(k) {
  if (!story) return;
  clearTimeout(story.timer);
  story.k = k;
  const sc = SCENES[k];
  S = Object.assign(DEFAULT(), { theme: S.theme, y0: YEAR_MIN, y1: YEAR_MAX });
  sc.set(S);
  storyHL = sc.hl || null;
  if (sc.drop) { S._drop = true; d3.select('#mtn .dots').selectAll('*').remove(); }
  renderAll();
  const el = $('story');
  el.innerHTML = `<div class="step">${k + 1} / ${SCENES.length}</div><h3>${sc.title}</h3><p>${sc.body}</p>
    <div class="nav">${k > 0 ? '<button type="button" data-a="prev">Back</button>' : ''}
    ${sc.end ? '<button type="button" class="primary" data-a="end">Start exploring</button>' : '<button type="button" class="primary" data-a="next">Next</button>'}
    <span class="sp"></span>${sc.end ? '' : '<button type="button" data-a="end">Skip</button>'}</div>
    <div class="steps">${SCENES.map((_, j) => `<button type="button" data-a="go" data-k="${j}" aria-label="Scene ${j + 1}" class="${j < k ? 'done' : ''}">${j === k && !sc.end ? `<i class="run" style="--dur:${STORY_MS + (sc.drop ? 2500 : 0)}ms"></i>` : j === k ? '<i style="width:100%"></i>' : ''}</button>`).join('')}</div>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  el.querySelectorAll('button').forEach(b => b.onclick = () => {
    const a = b.dataset.a;
    if (a === 'next') showScene(k + 1); else if (a === 'prev') showScene(k - 1); else if (a === 'go') showScene(+b.dataset.k); else endStory();
  });
  if (!sc.end) {
    const bar = el.querySelector('.steps i.run');
    bar.addEventListener('animationend', () => { if (story && story.k === k) showScene(k + 1); });
  }
}
function endStory() {
  if (!story) return;
  story = null; storyHL = null;
  $('story').classList.remove('on');
  renderAll(); writeUrl();
}
const MTN = {
  dark: { lit: ['#7487a3', '#1c2532'], shade: ['#38465e', '#111821'], snow: '#e9f0f8', snowShade: '#a9b8cd', ridge: '#dfe8f4',
    far1: ['#26344b', '#141b25'], far2: ['#1c283a', '#141b25'], mist: '#142033' },
  light: { lit: ['#c9d5e2', '#eef2f6'], shade: ['#93a5ba', '#d9e1ea'], snow: '#ffffff', snowShade: '#d2dce8', ridge: '#ffffff',
    far1: ['#d3dce7', '#f5f7fa'], far2: ['#e3e9f0', '#f8fafc'], mist: '#ffffff' }
};
function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// midpoint displacement between two points; displacement biased upward so the ridge stays outside the dot envelope
function crag(a, b, depth, rough, r, out) {
  if (depth === 0) { out.push(a); return out; }
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const mid = [(a[0] + b[0]) / 2 + (r() - 0.5) * len * 0.12, (a[1] + b[1]) / 2 - (r() - 0.22) * len * rough];
  crag(a, mid, depth - 1, rough * 0.62, r, out); crag(mid, b, depth - 1, rough * 0.62, r, out);
  return out;
}
const pts2d = pts => 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
function drawPeak(g, o) {
  const MT = MTN[S.theme], r = rng(o.seed), H = o.yBase - o.ySum, hw = o.hw;
  const at = (f, side, push = 0) => [o.cx + side * hw * (1 - f) * (1 + push), o.yBase - H * f];
  const lb = [o.cx - hw * 1.02, o.yBase], rb = [o.cx + hw * (0.94 + r() * 0.08), o.yBase], top = [o.cx, o.ySum];
  const lsh = at(0.42 + r() * 0.12, -1, 0.10 + r() * 0.08), rsh = at(0.6 + r() * 0.15, 1, 0.12 + r() * 0.1);
  const rfs = at(0.86, 1, 0.25); // false summit on the right
  const L = [].concat(crag(lb, lsh, 3, 0.22, r, []), crag(lsh, top, 4, 0.16, r, []));
  const R = [].concat(crag(top, rfs, 2, 0.12, r, []), crag(rfs, rsh, 3, 0.18, r, []), crag(rsh, rb, 3, 0.2, r, []), [rb]);
  const sil = L.concat(R);
  // spine: summit down to base, slightly right of centre, wandering
  const spine = [top];
  for (let k = 1; k <= 8; k++) { const f = 1 - k / 8; spine.push([o.cx + hw * (0.05 + 0.2 * (k / 8)) + (r() - 0.5) * hw * 0.12 * (k / 8), o.yBase - H * f]); }
  const silD = pts2d(sil) + 'Z';
  const cid = 'c-' + o.id;
  g.append('clipPath').attr('id', cid).append('path').attr('d', silD);
  const body = g.append('g').attr('clip-path', `url(#${cid})`);
  body.append('path').attr('d', silD).attr('fill', 'url(#g-lit)');
  // shadow face: spine -> right ridge
  const rightIdx = L.length;
  body.append('path').attr('d', pts2d(spine.concat([rb, [rb[0] + 50, o.yBase], [rb[0] + 50, o.ySum - 50], [o.cx, o.ySum - 50]])) + 'Z').attr('fill', 'url(#g-shade)');
  // rock gullies on both faces
  for (let k = 0; k < 5; k++) {
    const f0 = 0.35 + r() * 0.5, side = k % 2 ? 1 : -1;
    const x0 = o.cx + side * hw * (1 - f0) * (0.3 + r() * 0.5), y0 = o.yBase - H * f0;
    const len = H * (0.12 + r() * 0.18);
    const gp = [[x0, y0]]; for (let j = 1; j <= 4; j++) gp.push([x0 + side * len * 0.18 * j / 4 + (r() - 0.5) * 4, y0 + len * j / 4]);
    body.append('path').attr('d', pts2d(gp)).attr('fill', 'none').attr('stroke', side < 0 ? MT.shade[0] : MT.shade[1]).attr('stroke-width', 1.1).attr('stroke-opacity', 0.55).attr('stroke-linecap', 'round');
  }
  // snow cap with a ragged, dripping lower edge
  const edge = [], x0 = o.cx - hw * 1.1, x1 = o.cx + hw * 1.1, n = Math.max(10, Math.round((x1 - x0) / 7));
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = x0 + (x1 - x0) * t;
    const sd = Math.min(o.ySnow - o.ySum, 90); const drip = r() < 0.22 ? sd * (0.25 + r() * 0.55) : sd * r() * 0.15;
    // snow line sits higher on the shadowed (right) face
    edge.push([x, o.ySnow - (x > o.cx ? (o.ySnow - o.ySum) * 0.18 : 0) + (k % 2 ? drip : -drip * 0.25)]);
  }
  const snowD = pts2d(edge.concat([[x1, o.ySum - 40], [x0, o.ySum - 40]])) + 'Z';
  body.append('path').attr('d', snowD).attr('fill', MT.snow).attr('opacity', S.theme === 'dark' ? 0.82 : 1);
  // shade over the snow on the right face
  const sh = g.append('clipPath').attr('id', cid + 's'); sh.append('path').attr('d', snowD);
  body.append('path').attr('clip-path', `url(#${cid}s)`).attr('d', pts2d(spine.concat([[rb[0] + 50, o.yBase], [rb[0] + 50, o.ySum - 50], [o.cx, o.ySum - 50]])) + 'Z')
    .attr('fill', MT.snowShade).attr('opacity', S.theme === 'dark' ? 0.75 : 0.9);
  // lit ridge highlight along the left skyline
  g.append('path').attr('d', pts2d(L.concat([top]))).attr('fill', 'none').attr('stroke', MT.ridge).attr('stroke-width', 1.1).attr('stroke-opacity', S.theme === 'dark' ? 0.35 : 0.9).attr('stroke-linejoin', 'round');
  g.append('path').attr('d', pts2d(R)).attr('fill', 'none').attr('stroke', MT.shade[0]).attr('stroke-width', 1).attr('stroke-opacity', 0.6).attr('stroke-linejoin', 'round');
}
function farRanges(g, iw, ih, y, seed, lo = Y_MIN, hi = Y_MAX) {
  const span = hi - lo;
  [['far1', lo + span * 0.52, span * 0.2, 0.9, seed], ['far2', lo + span * 0.38, span * 0.14, 1, seed + 7]].forEach(([grad, base, amp, op, sd]) => {
    const r = rng(sd), keys = [[-20, ih]];
    const n = Math.max(6, Math.round(iw / 110));
    for (let k = 0; k <= n; k++) keys.push([-20 + (iw + 40) * k / n, y(base + (r() - 0.4) * amp * 2)]);
    keys.push([iw + 20, ih]);
    let pts = [];
    for (let k = 1; k < keys.length - 2; k++) crag(keys[k], keys[k + 1], 4, 0.25, r, pts);
    pts = [keys[0]].concat(pts, [keys[keys.length - 2], keys[keys.length - 1]]);
    g.append('path').attr('d', pts2d(pts) + 'Z').attr('fill', `url(#g-${grad})`).attr('opacity', op);
  });
}
function mistBand(g, iw, ih) {
  g.append('rect').attr('x', -10).attr('y', ih * 0.62).attr('width', iw + 20).attr('height', ih * 0.38 + 4).attr('fill', 'url(#g-mist)').attr('pointer-events', 'none');
}
function farRange(iw, ih, y, seed) {
  const pts = [[0, ih]];
  const n = 40;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const h = 5200 + 900 * Math.sin(t * 9 + seed) + 600 * Math.sin(t * 23 + seed * 2) + 300 * Math.sin(t * 61 + seed);
    pts.push([t * iw, y(h)]);
  }
  pts.push([iw, ih]);
  return 'M' + pts.map(p => p.join(',')).join('L') + 'Z';
}
function eightThousanders(iw, ih, y) {
  const P = [['Kangchenjunga', 8586], ['Makalu', 8485], ['Lhotse', 8516], ['Everest', 8849], ['Cho Oyu', 8188], ['Manaslu', 8163], ['Annapurna I', 8091], ['Dhaulagiri I', 8167]];
  const pts = [[0, ih], [0, y(5600)]];
  P.forEach(([, h], k) => {
    const cx = (k + 0.5) / P.length * iw, w = iw / P.length;
    pts.push([cx - w * 0.32, y(h - 1600 - (k % 3) * 300)], [cx - w * 0.1, y(h - 500)], [cx, y(h)], [cx + w * 0.12, y(h - 700)], [cx + w * 0.34, y(h - 1900 + (k % 2) * 400)]);
  });
  pts.push([iw, y(5800)], [iw, ih]);
  return 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') + 'Z';
}
function deathTip(i) {
  const age = D.age[i] > 0 ? D.age[i] : '–';
  const sex = { M: 'Male', F: 'Female' }[D.dict.sex[D.sex[i]]] || '–';
  return `<div class="tt"><span class="sw" style="background:${colorOf(i)}"></span>${esc(D.dict.death_cause[D.cause[i]] || 'Unknown cause')} · ${fmt(D.dh[i])} m</div>
  <table>
  <tr><td>Peak</td><td>${esc(D.dict.peak_name[D.peak[i]])} (${fmt(D.dict.peak_height[D.peak[i]])} m)</td></tr>
  <tr><td>When</td><td>${esc(D.dict.season[D.season[i]])} ${D.year[i]}</td></tr>
  <tr><td>Role</td><td>${esc(D.dict.rrole[D.rrole[i]])}${D.hired[i] ? ' · hired' : ''}</td></tr>
  <tr><td>From</td><td>${esc(D.dict.citizenship[D.cit[i]])}</td></tr>
  <tr><td>Age / sex</td><td>${age} · ${sex}</td></tr></table>`;
}

// ---------- roles ----------
function hbarRows(el, rows, opts) {
  // rows: [{key,label,a,b,sel,dim,color,tipHtml,onClick}] ; opts: {aLabel,bLabel,aFmt,bFmt,bRef,bDomain}
  const W = el.clientWidth;
  const labelW = Math.min(150, Math.max(96, W * 0.3));
  const gap = 18, colW = (W - labelW - gap - 8) / 2;
  const rh = 26, H = rows.length * rh + 24;
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('width', W).attr('height', H);
  svg.selectAll('*').remove();
  const ax = d3.scaleLinear([0, d3.max(rows, r => r.a) || 1], [0, colW - 44]);
  const bmax = opts.bDomain || d3.max(rows, r => r.b) || 1;
  const bx = d3.scaleLinear([0, bmax], [0, colW - 44]);
  svg.append('text').attr('x', labelW).attr('y', 11).attr('class', 'bold').text(opts.aLabel);
  svg.append('text').attr('x', labelW + colW + gap).attr('y', 11).attr('class', 'bold').text(opts.bLabel);
  const g = svg.append('g').attr('transform', 'translate(0,20)');
  if (opts.bRef != null && isFinite(opts.bRef)) {
    const rx = labelW + colW + gap + bx(Math.min(opts.bRef, bmax));
    g.append('line').attr('x1', rx).attr('x2', rx).attr('y1', -2).attr('y2', rows.length * rh).attr('stroke', 'var(--text-3)').attr('stroke-dasharray', '3,3');
    g.append('text').attr('x', rx + 3).attr('y', rows.length * rh + 2).attr('dy', '0.7em').style('font-size', '10px').text(`avg ${opts.bFmt(opts.bRef)}`);
  }
  const row = g.selectAll('g.row').data(rows).join('g').attr('class', 'row').attr('transform', (d, k) => `translate(0,${k * rh})`)
    .attr('tabindex', 0).attr('role', 'button').attr('aria-label', d => `${d.label}: ${opts.aFmt(d.a)} ${opts.aLabel}, ${opts.bFmt(d.b)} ${opts.bLabel}`)
    .classed('dim', d => d.dim)
    .on('click', (e, d) => d.onClick && d.onClick())
    .on('keydown', (e, d) => { if ((e.key === 'Enter' || e.key === ' ') && d.onClick) { e.preventDefault(); d.onClick(); } })
    .on('pointerenter', (e, d) => d.tipHtml && showTip(e, d.tipHtml)).on('pointermove', moveTip).on('pointerleave', hideTip);
  row.append('rect').attr('class', 'rowbg').attr('x', 0).attr('width', W).attr('height', rh).attr('rx', 6);
  row.append('circle').attr('cx', 7).attr('cy', rh / 2).attr('r', 4.5).attr('fill', d => d.color);
  row.append('text').attr('x', 18).attr('y', rh / 2 + 4).attr('class', d => 't1' + (d.sel ? ' bold' : '')).text(d => truncate(d.label, Math.floor((labelW - 20) / 6.2)));
  const barH = 12, by = (rh - barH) / 2;
  row.append('path').attr('d', d => barPath(labelW, by, ax(d.a), barH)).attr('fill', d => d.color);
  row.append('text').attr('x', d => labelW + ax(d.a) + 5).attr('y', rh / 2 + 4).attr('class', 'num').text(d => opts.aFmt(d.a));
  row.each(function (d) {
    const r = d3.select(this), x0 = labelW + colW + gap;
    if (d.b == null) { r.append('text').attr('x', x0).attr('y', rh / 2 + 4).text('too few members'); return; }
    const broken = d.b > bmax;
    const w = bx(Math.min(d.b, bmax));
    r.append('path').attr('d', barPath(x0, by, w, barH)).attr('fill', d.color).attr('opacity', 0.85);
    if (broken) {
      r.append('path').attr('d', `M${x0 + w - 16},${by - 2}l4,${barH + 4}M${x0 + w - 10},${by - 2}l4,${barH + 4}`).attr('stroke', 'var(--card)').attr('stroke-width', 3);
    }
    r.append('text').attr('x', x0 + w + 5).attr('y', rh / 2 + 4).attr('class', 'num' + (broken ? ' t1 bold' : '')).text(opts.bFmt(d.b) + (broken ? '*' : ''));
  });
}
function barPath(x, y, w, h) { // 4px rounded data end, square baseline
  w = Math.max(0, w); const r = Math.min(4, w, h / 2);
  return `M${x},${y}h${w - r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 -${r},${r}h-${w - r}z`;
}

function renderRoles() {
  const M = new Array(6).fill(0), Dd = new Array(6).fill(0);
  let tm = 0, td = 0;
  scan('group', (i, dead) => { const g = D.group[i]; M[g]++; Dd[g] += dead; tm++; td += dead; });
  const rates = M.map((m, k) => m >= 30 ? Dd[k] / m * 100 : null);
  const normal = rates.filter((r, k) => r != null && M[k] >= 300);
  const cap = normal.length ? d3.max(normal) * 1.35 : null;
  const rows = GROUPS.map((g, k) => ({
    key: k, label: g, a: Dd[k], b: rates[k], color: pal()[k],
    sel: S.groups.has(k), dim: S.groups.size > 0 && !S.groups.has(k),
    onClick: () => { toggleGroup(k); update(); },
    tipHtml: `<div class="tt"><span class="sw" style="background:${pal()[k]}"></span>${g}</div><table>
      <tr><td>Lives lost</td><td class="n">${fmt(Dd[k])}</td></tr><tr><td>People</td><td class="n">${fmt(M[k])}</td></tr>
      <tr><td>Lost per 100</td><td class="n">${rates[k] != null ? fmt2(rates[k]) : '–'}</td></tr>
      <tr><td>Share of all lost</td><td class="n">${td ? Math.round(Dd[k] / td * 100) : 0}%</td></tr></table>
      ${k === 3 ? '<div style="margin-top:4px;color:var(--text-2)">Porters and base-camp staff are mostly recorded only when an incident happens, so this rate is inflated.</div>' : ''}`
  })).filter(r => r.a > 0 || M[r.key] > 0);
  hbarRows($('roles'), rows, { aLabel: 'Lives lost', bLabel: 'Lost per 100 people', aFmt: fmt, bFmt: fmt2, bRef: tm ? td / tm * 100 : null, bDomain: cap });

  // hired vs not
  const hm = [0, 0], hd = [0, 0];
  scan('hired', (i, dead) => { hm[D.hired[i]]++; hd[D.hired[i]] += dead; });
  const hr = hm.map((m, k) => m ? hd[k] / m * 100 : null);
  const el = $('hiredCmp');
  const ratio = hr[0] && hr[1] ? hr[1] / hr[0] : null;
  el.innerHTML = `<p class="headline">${ratio ? `Hired staff were lost at <b>${fmt1(ratio)}×</b> the rate of the people they supported` : 'Hired vs not hired'}
    <span style="color:var(--text-2)">(${hr[1] != null ? fmt2(hr[1]) : '–'} vs ${hr[0] != null ? fmt2(hr[0]) : '–'} per 100)</span></p><div id="hiredBars"></div>`;
  hbarRows($('hiredBars'), [1, 0].map(k => ({
    key: k, label: k ? 'Hired (Sherpas, porters, cooks…)' : 'Not hired (clients, leaders…)', a: hd[k], b: hr[k], color: pal()[k ? 2 : 0],
    sel: S.hired === k, dim: S.hired >= 0 && S.hired !== k,
    onClick: () => { S.hired = S.hired === k ? -1 : k; update(); },
    tipHtml: `<div class="tt">${k ? 'Hired' : 'Not hired'}</div><table><tr><td>Lives lost</td><td class="n">${fmt(hd[k])}</td></tr><tr><td>People</td><td class="n">${fmt(hm[k])}</td></tr><tr><td>Lost per 100</td><td class="n">${hr[k] != null ? fmt2(hr[k]) : '–'}</td></tr></table>`
  })), { aLabel: 'Lives lost', bLabel: 'Lost per 100 people', aFmt: fmt, bFmt: fmt2 });

  // drill into raw titles when one group is selected
  const dr = $('drill');
  if (S.groups.size === 1) {
    const g = [...S.groups][0];
    const rm = new Map(), rd = new Map();
    scan('rrole', (i, dead) => { if (D.group[i] !== g) return; const r = D.rrole[i]; rm.set(r, (rm.get(r) || 0) + 1); rd.set(r, (rd.get(r) || 0) + dead); });
    const list = [...rm.keys()].sort((a, b) => (rd.get(b) - rd.get(a)) || (rm.get(b) - rm.get(a))).slice(0, 8);
    dr.innerHTML = `<h3>Job titles inside “${GROUPS[g]}”</h3><div id="drillBars"></div>`;
    hbarRows($('drillBars'), list.map(r => ({
      key: r, label: D.dict.rrole[r], a: rd.get(r), b: rm.get(r) >= 30 ? rd.get(r) / rm.get(r) * 100 : null, color: pal()[g],
      sel: S.rrole === r, dim: S.rrole >= 0 && S.rrole !== r,
      onClick: () => { S.rrole = S.rrole === r ? -1 : r; update(); },
      tipHtml: `<div class="tt">${esc(D.dict.rrole[r])}</div><table><tr><td>Lives lost</td><td class="n">${fmt(rd.get(r))}</td></tr><tr><td>People</td><td class="n">${fmt(rm.get(r))}</td></tr></table>`
    })), { aLabel: 'Lives lost', bLabel: 'Lost per 100', aFmt: fmt, bFmt: fmt2 });
  } else {
    dr.innerHTML = `<p class="note">Tip: select a single role to see the job titles inside it (e.g. Sirdar, Cook, Porter).</p>`;
  }
}

// ---------- trend ----------
let brushing = false;
function renderTrend() {
  const el = $('trend'), W = el.clientWidth, H = 200;
  const m = { t: 10, r: 12, b: 22, l: 40 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const mode = COLOR_MODES[S.colorBy], K = mode.keys().length;
  const years = d3.range(YEAR_MIN, YEAR_MAX + 1);
  const deaths = new Map(years.map(y => [y, new Array(K).fill(0)])), members = new Map(years.map(y => [y, 0]));
  scan('year', (i, dead) => { const y = D.year[i]; members.set(y, members.get(y) + 1); if (dead) deaths.get(y)[mode.of(i)]++; });
  const x = d3.scaleBand(years, [0, iw]).paddingInner(years.length > 80 ? 0.1 : 0.2);
  const tot = y => d3.sum(deaths.get(y));
  const yS = d3.scaleLinear([0, d3.max(years, tot) || 1], [ih, 0]).nice();
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('width', W).attr('height', H);
  svg.selectAll('*').remove();
  const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`);
  g.append('g').attr('class', 'axis').call(d3.axisLeft(yS).ticks(4).tickSize(-iw).tickPadding(6)).call(a => a.selectAll('.tick line').attr('stroke', 'var(--grid)'));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${ih})`).call(d3.axisBottom(x).tickValues(years.filter(y => y % (iw < 400 ? 20 : 10) === 0)).tickSizeOuter(0));
  g.append('text').attr('x', 4).attr('y', 2).attr('dy', '0.7em').attr('class', 'bold').text('Lives lost each year');
  const inRange = y => y >= S.y0 && y <= S.y1;
  years.forEach(yr => {
    let acc = 0; const arr = deaths.get(yr);
    arr.forEach((v, k) => {
      if (!v) return;
      g.append('rect').attr('x', x(yr)).attr('width', x.bandwidth()).attr('y', yS(acc + v)).attr('height', Math.max(0, yS(acc) - yS(acc + v) - (acc ? 0.5 : 0)))
        .attr('fill', colorOfKey(k)).attr('opacity', inRange(yr) ? 1 : 0.22);
      acc += v;
    });
  });
  // crosshair + brush
  const cross = g.append('line').attr('y1', 0).attr('y2', ih).attr('stroke', 'var(--text-2)').attr('opacity', 0).attr('pointer-events', 'none');
  const step = x.step();
  const yearAt = px => years[Math.max(0, Math.min(years.length - 1, Math.floor(px / step)))];
  const brush = d3.brushX().extent([[0, 0], [iw, ih]])
    .on('start', () => { brushing = true; hideTip(); })
    .on('end', (e) => {
      brushing = false;
      if (!e.sourceEvent) return;
      if (!e.selection) { return; }
      const [a, b] = e.selection;
      S.y0 = yearAt(a + step * 0.5); S.y1 = yearAt(b - step * 0.5);
      if (S.y1 < S.y0) S.y1 = S.y0;
      stopPlay(); update();
    });
  const bg = g.append('g').attr('class', 'brush').call(brush);
  if (S.y0 !== YEAR_MIN || S.y1 !== YEAR_MAX) bg.call(brush.move, [x(S.y0), x(S.y1) + x.bandwidth()]);
  bg.on('dblclick', () => { S.y0 = YEAR_MIN; S.y1 = YEAR_MAX; stopPlay(); update(); });
  bg.on('pointermove.tip', (e) => {
    if (brushing) return;
    const [px] = d3.pointer(e, g.node()); const yr = yearAt(px);
    cross.attr('x1', x(yr) + x.bandwidth() / 2).attr('x2', x(yr) + x.bandwidth() / 2).attr('opacity', 0.6);
    const arr = deaths.get(yr), t = d3.sum(arr), mm = members.get(yr);
    const parts = arr.map((v, k) => [v, k]).filter(d => d[0]).sort((a, b) => b[0] - a[0]).slice(0, 5)
      .map(([v, k]) => `<tr><td><span class="sw" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${colorOfKey(k)};margin-right:5px"></span>${esc(mode.keys()[k])}</td><td class="n">${v}</td></tr>`).join('');
    showTip(e, `<div class="tt">${yr}</div><table><tr><td>Lives lost</td><td class="n"><b>${t}</b></td></tr><tr><td>People</td><td class="n">${fmt(mm)}</td></tr><tr><td>Lost per 100</td><td class="n">${mm ? fmt2(t / mm * 100) : '–'}</td></tr>${parts}</table>`);
  }).on('pointerleave.tip', () => { cross.attr('opacity', 0); hideTip(); });

  // rate line: 5-yr rolling deaths per 100 members (separate chart, same x)
  const rel = $('rate'), RH = 110;
  const rm = { t: 30, r: 12, b: 20, l: 40 }, rih = RH - rm.t - rm.b;
  const roll = years.map((yr, k) => {
    let d = 0, mm = 0;
    for (let j = Math.max(0, k - 4); j <= k; j++) { d += d3.sum(deaths.get(years[j])); mm += members.get(years[j]); }
    return { yr, v: mm >= 150 ? d / mm * 100 : null };
  });
  const ry = d3.scaleLinear([0, d3.max(roll, d => d.v) || 1], [rih, 0]).nice();
  const rs = d3.select(rel).selectAll('svg').data([0]).join('svg').attr('width', W).attr('height', RH);
  rs.selectAll('*').remove();
  const rg = rs.append('g').attr('transform', `translate(${rm.l},${rm.t})`);
  rg.append('g').attr('class', 'axis').call(d3.axisLeft(ry).ticks(3).tickSize(-iw).tickPadding(6)).call(a => a.selectAll('.tick line').attr('stroke', 'var(--grid)'));
  rg.append('g').attr('class', 'axis').attr('transform', `translate(0,${rih})`).call(d3.axisBottom(x).tickValues(years.filter(y => y % (iw < 400 ? 20 : 10) === 0)).tickSizeOuter(0));
  rs.append('text').attr('x', rm.l + 4).attr('y', 20).attr('class', 'bold').text('Lost per 100 people (5-year rolling)');
  const line = d3.line().defined(d => d.v != null).x(d => x(d.yr) + x.bandwidth() / 2).y(d => ry(d.v)).curve(d3.curveMonotoneX);
  rg.append('path').datum(roll).attr('d', line).attr('fill', 'none').attr('stroke', 'var(--text-3)').attr('stroke-width', 2);
  rg.append('path').datum(roll.filter(d => inRange(d.yr))).attr('d', line).attr('fill', 'none').attr('stroke', 'var(--zone-line)').attr('stroke-width', 2);
  const last = [...roll].reverse().find(d => d.v != null && inRange(d.yr));
  if (last) rg.append('text').attr('x', x(last.yr)).attr('y', ry(last.v) - 6).attr('text-anchor', 'end').attr('class', 't1 num bold').style('font-size', '10px').text(fmt2(last.v));
  const rc = rg.append('line').attr('y1', 0).attr('y2', rih).attr('stroke', 'var(--text-2)').attr('opacity', 0);
  rg.append('rect').attr('width', iw).attr('height', rih).attr('fill', 'transparent')
    .on('pointermove', e => { const [px] = d3.pointer(e); const yr = yearAt(px); const d = roll[yr - YEAR_MIN];
      rc.attr('x1', x(yr) + x.bandwidth() / 2).attr('x2', x(yr) + x.bandwidth() / 2).attr('opacity', 0.6);
      showTip(e, `<div class="tt">${yr - 4}–${yr}</div><table><tr><td>Lost per 100</td><td class="n">${d.v != null ? fmt2(d.v) : 'too few people'}</td></tr></table>`); })
    .on('pointerleave', () => { rc.attr('opacity', 0); hideTip(); });
}

// ---------- country x role grid ----------
function renderGrid() {
  const el = $('grid'), W = el.clientWidth;
  const M = new Map(), Dd = new Map(), tot = new Map();
  scan('country', (i, dead) => {
    if (S.groups.size && !S.groups.has(D.group[i])) return; // keep role filter but show all columns? columns = selected roles
    const c = D.cit[i], key = c * 8 + D.group[i];
    M.set(key, (M.get(key) || 0) + 1); if (dead) { Dd.set(key, (Dd.get(key) || 0) + 1); tot.set(c, (tot.get(c) || 0) + 1); }
  });
  const nRows = W < 500 ? 8 : 12;
  let countries = [...tot.entries()].sort((a, b) => b[1] - a[1]).slice(0, nRows).map(d => d[0]);
  if (S.country >= 0 && !countries.includes(S.country)) countries.push(S.country);
  const cols = d3.range(6).filter(k => !S.groups.size || S.groups.has(k));
  const val = (c, k) => {
    const key = c * 8 + k, m = M.get(key) || 0, d = Dd.get(key) || 0;
    if (S.metric === 'deaths') return d;
    if (S.metric === 'members') return m;
    return m >= 30 ? d / m * 100 : null;
  };
  const vf = S.metric === 'rate' ? fmt2 : fmt;
  const labelW = Math.min(110, W * 0.24), headH = 34, rh = 24;
  const cw = (W - labelW) / Math.max(1, cols.length);
  const H = headH + countries.length * rh + 4;
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('width', W).attr('height', H);
  svg.selectAll('*').remove();
  if (!countries.length) { svg.attr('height', 40).append('text').attr('x', 0).attr('y', 20).text('No one in the records matches these filters.'); $('leaders').textContent = ''; return; }
  const leaders = [];
  cols.forEach((k, ci) => {
    const x0 = labelW + ci * cw;
    const head = svg.append('g').attr('transform', `translate(${x0 + cw / 2},0)`);
    head.append('circle').attr('cx', 0).attr('cy', 8).attr('r', 4).attr('fill', pal()[k]);
    head.append('text').attr('y', 26).attr('text-anchor', 'middle').attr('class', 't1 bold').style('font-size', cw < 70 ? '9.5px' : '11px').text(truncate(GROUP_SHORT[k], Math.floor(cw / 6)));
    const vals = countries.map(c => val(c, k));
    const max = d3.max(vals) || 0;
    // leader is computed over all countries, not just the visible rows
    let lead = -1, leadV = -Infinity;
    for (const c of tot.keys()) { const v = val(c, k); if (v != null && v > leadV && (S.metric !== 'rate' || (Dd.get(c * 8 + k) || 0) >= 3)) { leadV = v; lead = c; } }
    if (lead >= 0 && leadV > 0) leaders.push([k, lead, leadV]);
    const base = d3.color(pal()[k]);
    countries.forEach((c, ri) => {
      const v = vals[ri];
      const cell = svg.append('g').attr('class', 'cell' + (c === lead ? ' leader' : '')).attr('transform', `translate(${x0},${headH + ri * rh})`)
        .attr('tabindex', 0).attr('role', 'button')
        .attr('aria-label', `${D.dict.citizenship[c]}, ${GROUPS[k]}: ${v == null ? 'too few members' : vf(v)}`);
      const t = v == null || !max ? 0 : Math.sqrt(v / max);
      const fill = v == null ? 'var(--card-2)' : t === 0 ? 'var(--card-2)' : d3.interpolateRgb(S.theme === 'dark' ? '#1a2230' : '#f2f5f9', base.formatHex())(0.15 + 0.85 * t);
      cell.append('rect').attr('x', 1).attr('y', 1).attr('width', cw - 2).attr('height', rh - 2).attr('rx', 4).attr('fill', fill);
      cell.append('text').attr('x', cw / 2).attr('y', rh / 2 + 4).attr('text-anchor', 'middle').attr('class', 'num' + (c === lead ? ' bold' : ''))
        .style('fill', t > 0.62 ? (S.theme === 'dark' ? '#0b0f15' : '#ffffff') : 'var(--text-2)')
        .text(v == null ? '·' : (c === lead ? '★ ' : '') + (v ? vf(v) : '–'));
      const m = M.get(c * 8 + k) || 0, d = Dd.get(c * 8 + k) || 0;
      const act = () => { const same = S.country === c && S.groups.size === 1 && S.groups.has(k); S.country = same ? -1 : c; S.groups = same ? new Set() : new Set([k]); S.rrole = -1; update(); };
      cell.on('click', act).on('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } })
        .on('pointerenter', e => showTip(e, `<div class="tt"><span class="sw" style="background:${pal()[k]}"></span>${esc(D.dict.citizenship[c])} · ${GROUPS[k]}</div><table>
          <tr><td>Lives lost</td><td class="n">${fmt(d)}</td></tr><tr><td>People</td><td class="n">${fmt(m)}</td></tr><tr><td>Lost per 100</td><td class="n">${m >= 30 ? fmt2(d / m * 100) : 'too few people'}</td></tr></table>
          ${c === lead ? '<div style="margin-top:4px">★ Most affected in this role</div>' : ''}`))
        .on('pointermove', moveTip).on('pointerleave', hideTip);
    });
  });
  countries.forEach((c, ri) => {
    const sel = S.country === c;
    svg.append('text').attr('x', 0).attr('y', headH + ri * rh + rh / 2 + 4).attr('class', 'row ' + (sel ? 't1 bold' : 't1')).style('cursor', 'pointer')
      .text(truncate(D.dict.citizenship[c], Math.floor(labelW / 6.5))).on('click', () => { S.country = sel ? -1 : c; update(); });
  });
  const mName = { deaths: 'most lives lost', members: 'most people on expeditions', rate: 'highest rate of loss (at least 3 lost)' }[S.metric];
  $('leaders').innerHTML = leaders.length ? `Most affected, by ${mName}: ` + leaders.map(([k, c, v]) => `${GROUP_SHORT[k]} → <b>${esc(D.dict.citizenship[c])}</b> (${vf(v)})`).join(' · ') : '';
}

// ---------- causes ----------
function renderCauses() {
  const cnt = new Array(6).fill(0), hs = d3.range(6).map(() => []);
  scan('cause', (i, dead) => { if (dead) { cnt[D.cg[i]]++; if (D.dh[i] > 0) hs[D.cg[i]].push(D.dh[i]); } });
  const tot = d3.sum(cnt);
  const el = $('causes'), W = el.clientWidth;
  const order = d3.range(6).sort((a, b) => cnt[b] - cnt[a]);
  const labelW = Math.min(190, Math.max(110, W * 0.34)), gap = 18, colW = (W - labelW - gap - 8) / 2, rh = 28;
  const H = order.length * rh + 44;
  const svg = d3.select(el).selectAll('svg').data([0]).join('svg').attr('width', W).attr('height', H);
  svg.selectAll('*').remove();
  svg.append('text').attr('x', labelW).attr('y', 11).attr('class', 'bold').text('Lives lost');
  svg.append('text').attr('x', labelW + colW + gap).attr('y', 11).attr('class', 'bold').text('Median altitude (IQR)');
  const ax = d3.scaleLinear([0, d3.max(cnt) || 1], [0, colW - 60]);
  const hx = d3.scaleLinear([4000, 8900], [0, colW - 10]).clamp(true);
  const g = svg.append('g').attr('transform', 'translate(0,20)');
  const x0 = labelW + colW + gap;
  // altitude axis
  [5000, 6000, 7000, 8000].forEach(v => {
    g.append('line').attr('x1', x0 + hx(v)).attr('x2', x0 + hx(v)).attr('y1', 0).attr('y2', order.length * rh).attr('stroke', v === 8000 ? 'var(--zone-line)' : 'var(--grid)').attr('stroke-dasharray', v === 8000 ? '4,3' : null).attr('opacity', v === 8000 ? 0.6 : 1);
    g.append('text').attr('x', x0 + hx(v)).attr('y', order.length * rh + 12).attr('text-anchor', 'middle').attr('class', 'num').style('font-size', '10px').text(v / 1000 + 'k m');
  });
  const useColor = S.colorBy === 'cause';
  order.forEach((k, ri) => {
    const row = g.append('g').attr('class', 'row').attr('transform', `translate(0,${ri * rh})`).attr('tabindex', 0).attr('role', 'button')
      .classed('dim', S.cause >= 0 && S.cause !== k);
    const col = useColor ? pal()[k] : 'var(--text-2)';
    const act = () => { S.cause = S.cause === k ? -1 : k; update(); };
    row.on('click', act).on('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    row.append('rect').attr('class', 'rowbg').attr('width', W).attr('height', rh).attr('rx', 6);
    row.append('circle').attr('cx', 7).attr('cy', rh / 2).attr('r', 4.5).attr('fill', pal()[k]);
    row.append('text').attr('x', 18).attr('y', rh / 2 + 4).attr('class', 't1' + (S.cause === k ? ' bold' : '')).text(truncate(CAUSES[k], Math.floor((labelW - 20) / 6.2)));
    row.append('path').attr('d', barPath(labelW, (rh - 12) / 2, ax(cnt[k]), 12)).attr('fill', col === 'var(--text-2)' ? pal()[k] : col);
    row.append('text').attr('x', labelW + ax(cnt[k]) + 5).attr('y', rh / 2 + 4).attr('class', 'num').text(`${fmt(cnt[k])} · ${tot ? Math.round(cnt[k] / tot * 100) : 0}%`);
    const h = hs[k].sort(d3.ascending);
    if (h.length >= 3) {
      const q1 = d3.quantileSorted(h, 0.25), md = d3.quantileSorted(h, 0.5), q3 = d3.quantileSorted(h, 0.75);
      row.append('line').attr('x1', x0 + hx(q1)).attr('x2', x0 + hx(q3)).attr('y1', rh / 2).attr('y2', rh / 2).attr('stroke', pal()[k]).attr('stroke-width', 4).attr('stroke-linecap', 'round').attr('opacity', 0.45);
      row.append('circle').attr('cx', x0 + hx(md)).attr('cy', rh / 2).attr('r', 5).attr('fill', pal()[k]).attr('stroke', 'var(--card)').attr('stroke-width', 2);
      row.on('pointerenter', e => showTip(e, `<div class="tt"><span class="sw" style="background:${pal()[k]}"></span>${CAUSES[k]}</div><table>
        <tr><td>Lives lost</td><td class="n">${fmt(cnt[k])}</td></tr><tr><td>Median altitude</td><td class="n">${fmtM(md)}</td></tr>
        <tr><td>Middle half</td><td class="n">${fmt(q1)}–${fmtM(q3)}</td></tr></table>`)).on('pointermove', moveTip).on('pointerleave', hideTip);
    } else {
      row.append('text').attr('x', x0).attr('y', rh / 2 + 4).text(h.length ? 'too few' : '–');
    }
  });
}

// ---------- table + csv ----------
function filteredDeaths() {
  const out = []; scan(null, (i, dead) => { if (dead) out.push(i); });
  return out.sort((a, b) => D.year[b] - D.year[a] || D.dh[b] - D.dh[a]);
}
const COLS = [
  ['Year', i => D.year[i], true], ['Season', i => D.dict.season[D.season[i]]], ['Peak', i => D.dict.peak_name[D.peak[i]]],
  ['Altitude (m)', i => D.dh[i] > 0 ? D.dh[i] : '', true], ['Cause', i => D.dict.death_cause[D.cause[i]]],
  ['Role', i => D.dict.rrole[D.rrole[i]]], ['Role group', i => GROUPS[D.group[i]]], ['Hired', i => D.hired[i] ? 'Yes' : 'No'],
  ['Country', i => D.dict.citizenship[D.cit[i]]], ['Age', i => D.age[i] > 0 ? D.age[i] : '', true], ['Sex', i => D.dict.sex[D.sex[i]]]
];
function openTable() {
  const rows = filteredDeaths(), shown = rows.slice(0, 600);
  $('tableTitle').textContent = `${fmt(rows.length)} ${rows.length === 1 ? 'person' : 'people'} remembered${rows.length > shown.length ? ` (showing latest ${shown.length}; download CSV for all)` : ''}`;
  $('deathTable').innerHTML = `<thead><tr>${COLS.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>` +
    shown.map(i => `<tr>${COLS.map(c => `<td${c[2] ? ' class="n"' : ''}>${esc(String(c[1](i)))}</td>`).join('')}</tr>`).join('') + '</tbody>';
  $('tableDlg').showModal();
}
function downloadCsv() {
  const rows = filteredDeaths();
  const q = v => { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const csv = [COLS.map(c => q(c[0])).join(',')].concat(rows.map(i => COLS.map(c => q(c[1](i))).join(','))).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `himalaya_deaths_${S.y0}-${S.y1}.csv`; document.body.appendChild(a); a.click(); a.remove();
}

// ---------- play ----------
function togglePlay() { if (playing) stopPlay(); else startPlay(); }
function startPlay() {
  if (story) { story = null; storyHL = null; $('story').classList.remove('on'); }
  unpin();
  const end = S.y1 === S.y0 ? YEAR_MAX : S.y1;
  let cur = S.y1 === YEAR_MAX && S.y0 === YEAR_MIN ? 1950 : S.y0;
  S.y1 = cur;
  playing = setInterval(() => {
    cur++;
    if (cur > end) { stopPlay(); return; }
    S.y1 = cur; renderAll();
  }, 160);
  renderAll();
}
function stopPlay() { if (playing) { clearInterval(playing); playing = null; writeUrl(); if (D) renderAll(); } }

// ---------- tooltip ----------
function showTip(e, html) { tip.innerHTML = html; tip.classList.add('on'); moveTip(e); }
function moveTip(e) {
  const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
  let x = e.clientX + pad, y = e.clientY + pad;
  if (x + w > window.innerWidth - 4) x = e.clientX - w - pad;
  if (y + h > window.innerHeight - 4) y = e.clientY - h - pad;
  tip.style.left = Math.max(4, x) + 'px'; tip.style.top = Math.max(4, y) + 'px';
}
function hideTip() { tip.classList.remove('on'); }

// ---------- URL state (lets Tableau URL actions pass filters) ----------
function readUrl() {
  const p = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  const idx = (arr, v) => { if (v == null) return -1; const k = arr.findIndex(a => a.toLowerCase() === v.toLowerCase()); return k; };
  if (p.get('years')) { const [a, b] = p.get('years').split(/[-–]/).map(Number); if (a) S.y0 = Math.max(YEAR_MIN, a); S.y1 = Math.min(YEAR_MAX, b || a); }
  if (p.get('role')) p.get('role').split(',').forEach(r => { const k = /^\d$/.test(r) ? +r : idx(GROUPS, r) >= 0 ? idx(GROUPS, r) : idx(GROUP_SHORT, r); if (k >= 0 && k < 6) S.groups.add(k); });
  if (p.get('hired')) S.hired = /^(1|true|yes|hired)$/i.test(p.get('hired')) ? 1 : 0;
  if (p.get('season')) S.season = idx(SEASONS, p.get('season'));
  if (p.get('country')) S.country = idx(D.dict.citizenship, p.get('country'));
  if (p.get('peak')) S.peak = idx(D.dict.peak_name, p.get('peak'));
  if (p.get('cause')) S.cause = idx(CAUSES, p.get('cause'));
  if (COLOR_MODES[p.get('color')]) S.colorBy = p.get('color');
  if (['peak', 'year'].includes(p.get('layout'))) S.xMode = p.get('layout');
  if (['deaths', 'members', 'rate'].includes(p.get('measure'))) S.metric = p.get('measure');
  if (['dark', 'light'].includes(p.get('theme'))) S.theme = p.get('theme');
  if (MONO[p.get('palette')] || p.get('palette') === 'classic') PAL_NAME = p.get('palette');
  // embed helpers for Tableau overlays: ?view=hero shows only the mountain, ?bg=transparent drops the page background
  if (p.get('view') === 'hero') document.documentElement.classList.add('hero-only');
  if (p.get('bg') === 'transparent') document.documentElement.classList.add('bg-clear');
}
function writeUrl() {
  if (playing || story) return;
  const p = new URLSearchParams();
  if (S.y0 !== YEAR_MIN || S.y1 !== YEAR_MAX) p.set('years', `${S.y0}-${S.y1}`);
  if (S.groups.size) p.set('role', [...S.groups].join(','));
  if (S.hired >= 0) p.set('hired', S.hired);
  if (S.season >= 0) p.set('season', SEASONS[S.season]);
  if (S.country >= 0) p.set('country', D.dict.citizenship[S.country]);
  if (S.peak >= 0) p.set('peak', D.dict.peak_name[S.peak]);
  if (S.cause >= 0) p.set('cause', CAUSES[S.cause]);
  if (S.colorBy !== 'group') p.set('color', S.colorBy);
  if (S.xMode !== 'peak') p.set('layout', S.xMode);
  if (S.metric !== 'deaths') p.set('measure', S.metric);
  if (S.theme !== 'dark') p.set('theme', S.theme);
  if (PAL_NAME !== 'marigold') p.set('palette', PAL_NAME);
  try { history.replaceState(null, '', location.pathname + location.search + (p.toString() ? '#' + p.toString() : '')); } catch (e) { /* sandboxed iframe */ }
}

// ---------- utils ----------
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function truncate(s, n) { return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; }
})();
