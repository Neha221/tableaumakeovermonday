(async function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], q = new URLSearchParams(location.search);
  const [D, SHAPES] = await Promise.all(['data/measles.json', 'data/map.json'].map(u => fetch(u).then(r => r.json())));
  const Y0 = D.y0, Y1 = D.y1, YN = Y1 - Y0 + 1, YEARS = Array.from({length: YN}, (_, j) => Y0 + j);
  const f = n => Math.round(n).toLocaleString('en-US');
  const fr = r => r >= 100 ? f(r) : r >= 10 ? r.toFixed(1) : r >= .1 ? r.toFixed(2) : r > 0 ? (r < .01 ? 'under 0.01' : r.toFixed(2)) : '0';
  const mean = a => { a = a.filter(v => v != null); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null; };
  const sum = a => a.reduce((x, y) => x + (y || 0), 0);
  const people = v => f(v) + (v === 1 ? ' person' : ' people');
  const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const PRE = 1963 - Y0, S2000 = 2000 - Y0;
  const US = {name: 'the United States', cases: YEARS.map((_, j) => sum(D.cases.map(c => c[j])))};

  const P = D.places.map((name, i) => ({name, i, cases: D.cases[i], rate: D.rate[i].map((r, j) => r == null && D.cases[i][j] === 0 && SHAPES[name] ? 0 : r)}));
  const DRAWN = P.filter(p => SHAPES[p.name]);
  // The file has rates for states only. The national view shows the highest state rate of each year, straight from the file.
  const LEAD = YEARS.map((_, j) => DRAWN.reduce((b, p) => (p.rate[j] || 0) > (b.rate[j] || 0) ? p : b));
  US.rate = LEAD.map((p, j) => p.rate[j]);

  if (q.get('view') === 'hero') document.body.classList.add('hero');
  if (q.get('bg') === 'transparent') document.body.classList.add('clear');
  const still = q.get('motion') === '0'; if (still) document.body.classList.add('still');
  let seen = false; // has this visitor opened a map yet?
  const V = {
    yr: YEARS.includes(+(q.get('year') || q.get('stop'))) ? +(q.get('year') || q.get('stop')) : null,
    st: P.find(p => p.name.toLowerCase() === (q.get('state') || '').toLowerCase()) || null,
    m: q.get('measure') === 'rate' ? 'rate' : 'cases',
    tab: q.get('tab') === 'map' ? 'map' : 'road'
  };
  const scope = () => V.st || US, val = (p, j) => p[V.m][j];
  const fmt = v => v == null ? 'No record' : V.m === 'rate' ? fr(v) : f(v);

  // ---- words -----------------------------------------------------------
  const n = y => US.cases[y - Y0];
  // Story points follow Our World in Data, "Measles vaccines save millions of lives each year"; the numbers come from the file.
  const STOPS = [
    [1928, 'ledger', 'The count begins', 'Most states now send in records. Measles travels through the air, and nearly every child catches it.'],
    [1938, 'bed', 'The hardest year', 'No other year has more reports. The real number was far higher: about 3 to 4 million people caught measles every year.'],
    [1954, 'lens', 'The virus is found', 'John Enders and his team isolate the virus from a 13-year-old boy, David Edmonston. A vaccine can now begin.'],
    [1963, 'vial', 'A vaccine at last', 'The first effective vaccine arrives. Until now, measles sent about 50,000 Americans to hospital each year, and hundreds died.'],
    [1968, 'play', 'A gentler vaccine', `Maurice Hilleman’s milder version is licensed. Cases are already ${Math.round(100 * (1 - n(1968) / n(1962)))}% lower than in 1962.`],
    [1971, 'three', 'Three in one', 'Hilleman joins the measles, mumps and rubella vaccines in a single shot, the MMR.'],
    [2000, 'sun', 'Declared eliminated', 'Measles no longer spreads all year round in the United States.'],
    [2019, 'dozen', 'A reminder', `The most cases in this file since ${(() => { let y = 2018; while (n(y) < n(2019)) y--; return y; })()}. One person can pass measles to more than a dozen others who are not protected.`],
    [2022, 'road', 'Where the data ends', '“The best way to stop a measles outbreak is to prevent it from ever starting.” Our World in Data']
  ];
  // Stops whose meaning is national, so they keep their title when a state is chosen.
  const KEEP = {1928: '', 1954: 'Scientists isolate the measles virus this year.', 1963: 'The first effective measles vaccine arrives this year.', 1968: 'A gentler vaccine is licensed this year.', 1971: 'The combined MMR shot arrives this year.', 2000: 'The United States declares measles eliminated this year.', 2022: ''};
  const rankOf = (a, j) => 1 + a.filter(v => v != null && v > a[j]).length;

  function words() {
    const s = scope(), y = V.yr, stop = STOPS.find(t => t[0] === y);
    if (y == null) return ['1928 to 2022', V.st ? 'The road through ' + s.name : 'Ninety-five years on one road', 'Press start to walk it stop by stop, or click any picture to see that year on a map.'];
    if (stop && !V.st) return [y, stop[2], stop[3]];
    const j = y - Y0, v = s.cases[j], b = j ? s.cases[j - 1] : null, kept = V.st && stop && y in KEEP;
    if (v == null) return [y, 'No record', `${s.name} has no measles record for this year in the file.`];
    let ch = '';
    if (b != null && v) {
      if (!b) ch = 'after none the year before';
      else if (v / b >= 2) ch = `${v / b < 10 ? (v / b).toFixed(1).replace('.0', '') : f(v / b)} times as many as the year before`;
      else if (v / b > 1.05) ch = `up ${f(100 * (v / b - 1))}% from the year before`;
      else if (v / b < .95) ch = v / b < .01 ? `down from ${f(b)} the year before` : `down ${f(100 * (1 - v / b))}% from the year before`;
      else ch = 'about the same as the year before';
    }
    const rk = rankOf(s.cases, j);
    const head = kept ? stop[2] : !v ? 'No cases reported' : rk === 1 ? 'The hardest year' : rk <= 10 ? 'One of the ten hardest years' : b && v / b >= 1.5 ? 'Measles surges back' : b && v / b <= .5 ? 'A quieter year' : y < 1963 ? 'Before the vaccine' : y < 2000 ? 'After the vaccine' : 'Since elimination';
    let t = !v ? `No one in ${s.name} is reported ill.` : `${people(v)} in ${s.name} ${v === 1 ? 'is' : 'are'} reported ill${ch ? ', ' + ch : ''}.`;
    if (kept && KEEP[y]) t = KEEP[y] + ' ' + t;
    if (!V.st && v > 50) { const top = P.map(p => p.cases[j] || 0).sort((a, c) => c - a); t += ` Five states hold ${f(100 * sum(top.slice(0, 5)) / v)}% of the cases.`; }
    return [y, head, t];
  }

  function stats() {
    const s = scope(), pre = mean(s.cases.slice(0, PRE)), per = 'per 100,000';
    if (V.yr == null) {
      const late = mean(s.cases.slice(S2000)), has = s.rate.some(v => v), mx = has ? s.rate.reduce((b, v, j) => (v || 0) > (s.rate[b] || 0) ? j : b, 0) : null;
      const tot = sum(s.cases);
      return [['Reported ill in all', tot >= 1e6 ? (tot / 1e6).toFixed(1) + ' million' : f(tot), '1928 to 2022'],
        ['Typical year before 1963', pre == null ? 'No record' : f(pre), 'people a year'],
        ['Typical year since 2000', late == null ? 'No record' : late < 10 ? late.toFixed(1) : f(late), 'people a year'],
        [V.st ? 'Highest case rate' : 'Highest state case rate', mx == null ? 'No rate' : fr(s.rate[mx]), mx == null ? 'not in this file' : `${per}, ${V.st ? '' : LEAD[mx].name + ' '}${V.st ? 'in ' : ''}${Y0 + mx}`]];
    }
    const j = V.yr - Y0, v = s.cases[j], r = s.rate[j], out = [];
    out.push(['Reported ill', v == null ? 'No record' : f(v), v && rankOf(s.cases, j) <= 20 ? (rankOf(s.cases, j) === 1 ? 'the most of any year' : ord(rankOf(s.cases, j)) + ' highest of 95 years') : v == null ? 'in this file' : 'people in ' + (!V.st ? 'the US' : s.name.length > 15 ? 'this place' : s.name)]);
    out.push([V.st ? 'Case rate' : 'Highest state case rate', r == null ? 'No rate' : fr(r), r == null ? 'not in this file' : per + (V.st ? '' : ', ' + LEAD[j].name)]);
    const c = v == null || !pre ? null : v / pre - 1;
    out.push(['Versus before the vaccine', c == null ? 'No record' : c < -.99 && v > 0 ? '−' + (Math.floor(-c * 1000) / 10).toFixed(1) + '%' : (c > 0 ? '+' : c < 0 ? '−' : '') + f(Math.abs(c * 100)) + '%', pre ? `typical year: ${f(pre)}` : 'no earlier records']);
    if (V.st) {
      const sh = v == null || !US.cases[j] ? null : v / US.cases[j], rk = r ? 1 + DRAWN.filter(p => p.rate[j] > r).length : null;
      out.push(['Share of US cases', sh == null ? 'No record' : sh > 0 && sh < .001 ? 'under 0.1%' : (100 * sh).toFixed(sh < .1 && sh ? 1 : 0) + '%', rk ? (rk === 1 ? 'highest rate of any state' : ord(rk) + ' highest state rate') : 'of cases that year']);
    } else {
      const t = P.reduce((b, p) => (p.cases[j] || 0) > (b.cases[j] || 0) ? p : b);
      out.push(['Most cases', t.name, `${f(t.cases[j])}, or ${f(100 * t.cases[j] / v)}% of the total`]);
    }
    return out;
  }

  // ---- colour classes, the same in every year --------------------------
  const CUT = {cases: [1, 100, 1000, 10000, 50000], rate: [1e-9, 1, 10, 100, 1000]};
  const LAB = {cases: ['None', '1 to 99', '100 to 999', '1,000 to 9,999', '10,000 to 49,999', '50,000 or more'], rate: ['None', 'Under 1', '1 to 9', '10 to 99', '100 to 999', '1,000 or more']};
  const cls = v => CUT[V.m].filter(c => v >= c).length;
  // The whole country needs taller steps than one state, or half the decade grid would be one shade.
  const tile = v => V.st || V.m === 'rate' ? cls(v) : [1, 200, 5000, 100000, 500000].filter(c => v >= c).length;

  // ---- road ------------------------------------------------------------
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  // The road's shape never changes, only its dots, so measure it once per layout.
  const SHAPE = {};
  function road() {
    const k = innerWidth < 700 ? 'narrow' : 'wide'; if (SHAPE[k]) return SHAPE[k];
    const L = layout(), at = {};
    for (let i = 0; i < STOPS.length - 1; i++) {
      const a = STOPS[i][0], b = STOPS[i + 1][0], a0 = i ? a + 1 : a;
      path.setAttribute('d', L.d || L.seg(L.pts[i], L.pts[i + 1]));
      const from = L.s ? L.s[i] : 0, len = L.s ? L.s[i + 1] - from : path.getTotalLength();
      for (let y = a0; y <= b; y++) at[y] = path.getPointAtLength(from + L.R + L.gap + (y - a0) / Math.max(1, b - a0) * (len - 2 * L.R - 2 * L.gap));
    }
    return SHAPE[k] = Object.assign(L, {at});
  }
  function layout() {
    if (innerWidth < 700) return {narrow: 1, w: 360, h: 1290, R: 34, gap: 14, max: 8, pts: STOPS.map((_, i) => [i % 2 ? 300 : 60, 46 + i * 145]),
      seg: (a, b) => { const m = (b[1] - a[1]) * .75; return `M${a}C${a[0]} ${a[1] + m} ${b[0]} ${b[1] - m} ${b}`; }};
    // One winding road in four rows. SPOT holds each stop's place as [x, row], spaced so a callout never covers another picture.
    const L = 88, R = 452, row = (x0, x1, y) => { const p = t => x0 + (x1 - x0) * t; return `C${p(.17)} ${y} ${p(.17)} ${y - 11} ${p(.33)} ${y - 11}C${p(.5)} ${y - 11} ${p(.5)} ${y + 11} ${p(.67)} ${y + 11}C${p(.83)} ${y + 11} ${p(.83)} ${y} ${x1} ${y}`; };
    const d = `M36 42${row(36, R, 42)}A50 50 0 0 1 ${R} 142${row(R, L, 142)}A50 50 0 0 0 ${L} 242${row(L, R, 242)}A50 50 0 0 1 ${R} 342${row(R, 60, 342)}`;
    path.setAttribute('d', d); const len = path.getTotalLength(), r = 28, gap = 12;
    const along = Array.from({length: Math.floor(len / 2) + 1}, (_, k) => { const p = path.getPointAtLength(k * 2); return [p.x, p.y, k * 2]; });
    const s = SPOT.map(([x, n]) => along.filter(p => Math.abs(p[1] - 42 - n * 100) < 15).reduce((a, p) => Math.abs(p[0] - x) < Math.abs(a[0] - x) ? p : a)[2]);
    return {w: 540, h: 424, R: r, gap, max: 11, d, s, pts: s.map(v => { const p = path.getPointAtLength(v); return [p.x, p.y]; })};
  }
  const SPOT = [[36, 0], [245, 0], [400, 1], [130, 1], [212, 2], [312, 2], [420, 3], [240, 3], [60, 3]];
  function drawRoad() {
    const L = road(), S = scope()[V.m], M = Math.max(...S.map(v => v || 0)) || 1, svg = $('#road');
    svg.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`);
    let line = '', dots = '', pins = '';
    for (let i = 0; i < STOPS.length - 1; i++) {
      const d = L.d || L.seg(L.pts[i], L.pts[i + 1]), a = STOPS[i][0], b = STOPS[i + 1][0], a0 = i ? a + 1 : a;
      if (!L.d || !i) line += `<path d="${d}" fill="none" stroke="var(--n2)" stroke-width="2.5"/>`;
      for (let y = a0; y <= b; y++) {
        const p = L.at[y];
        const v = S[y - Y0], r = v == null ? 2.4 : v ? Math.max(1.8, Math.sqrt(v / M) * L.max) : 1, c = `data-y="${y}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}"`;
        dots += `<circle class="hit" ${c} r="${Math.max(7, r + 1).toFixed(1)}"/><circle class="dot${v == null ? ' none' : ''}" pointer-events="none" ${c} r="${r.toFixed(1)}"/>`;
      }
    }
    STOPS.forEach((s, i) => {
      const [x, y] = L.pts[i];
      pins += `<g class="pin" data-y="${s[0]}" tabindex="0" role="button" aria-label="${s[0]}: ${s[2]}. Open the map"><g transform="translate(${x} ${y}) scale(${L.R / 100})"><circle r="100" fill="var(--p)"/><g clip-path="url(#cc)">${ART[s[1]]}</g></g><circle class="ring" cx="${x}" cy="${y}" r="${L.R + 5}"/><g class="badge" transform="translate(${x + L.R * .74} ${y + L.R * .7}) scale(${L.narrow ? 1 : .85})"><circle r="11.5"/><path d="M-6 -4L-2 -5.500L2 -4L6 -5.500V4L2 5.500L-2 4L-6 5.500ZM-2 -5.500V4M2 -4V5.500"/></g><text x="${!L.narrow ? x : i % 2 ? x - 68 : x + 68}" y="${!L.narrow ? y + L.R + 17 : y + 6}">${s[0]}</text></g>`;
    });
    svg.innerHTML = '<defs><clipPath id="cc"><circle r="100"/></clipPath></defs>' + line + dots + pins + cta(L);
  }
  // One clear invitation at a time: on the current stop, or on 1938 for someone who has not opened a map yet.
  function cta(L) {
    const i = V.yr == null ? (seen ? -1 : 1) : STOPS.findIndex(s => s[0] === V.yr); if (i < 0) return '';
    const [x, y] = L.pts[i], up = !L.narrow && SPOT[i][1] === 2, t = V.yr == null ? 'Click to see its map' : 'See the map', w = t.length * (L.narrow ? 8.3 : 7.4) + 22, h = L.narrow ? 29 : 25;
    const cx = L.narrow ? (i % 2 ? x - L.R - 9 - w / 2 : x + L.R + 9 + w / 2) : Math.max(w / 2 + 4, Math.min(L.w - w / 2 - 4, x)), top = L.narrow ? y + 14 : up ? y - L.R - 9 - h : y + L.R + 25;
    const tail = L.narrow ? '' : up ? `M${x - 6} ${top + h - 1}h12l-6 7z` : `M${x - 6} ${top + 1}h12l-6 -6z`;
    return `<circle class="pulse" cx="${x}" cy="${y}" r="${L.R + 4}"/><g class="cta" data-y="${STOPS[i][0]}"><path d="M${cx - w / 2 + 5} ${top}h${w - 10}a5 5 0 0 1 5 5v${h - 10}a5 5 0 0 1 -5 5h${10 - w}a5 5 0 0 1 -5 -5v${10 - h}a5 5 0 0 1 5 -5z${tail}"/><text x="${cx}" y="${top + (L.narrow ? 20 : 17)}">${t}</text></g>`;
  }
  let fromTile = false; // the map folds back into the tile, dot or picture it came from
  const SMALL = {transform: 'scale(.08)', opacity: 0}, FULL = {transform: 'none', opacity: 1};
  function originAt(el) { const v = $('#view').getBoundingClientRect(), b = el.getBoundingClientRect(); $('#map').style.transformOrigin = `${b.x + b.width / 2 - v.x}px ${b.y + b.height / 2 - v.y}px`; }
  const spot = () => { const y = V.yr ?? 1938; return fromTile ? $(`#decades [data-y="${y}"]`) : $(`.pin[data-y="${y}"]`) || $(`.hit[data-y="${y}"]`); };
  function closeMap(keys) {
    if (V.tab !== 'map') return;
    V.tab = 'road'; hideTip(); render();
    const m = $('#map'), el = spot();
    if (keys === true) $('#go').focus({preventScroll: true});
    if (still || innerWidth < 700) return;
    m.removeAttribute('hidden'); originAt(el); // the map folds back into its own dot
    m.animate([FULL, {opacity: 1, offset: .8}, SMALL], {duration: 380, easing: 'ease-in'}).onfinish = () => { if (V.tab !== 'map') m.setAttribute('hidden', ''); };
  }
  function openFrom(el, keys) {
    originAt(el); V.yr = +el.dataset.y; V.tab = 'map'; fromTile = !!el.closest('#decades'); hideTip(); render(); $('#duo').removeAttribute('hidden');
    const done = () => { if (V.tab === 'map') $('#duo').setAttribute('hidden', ''); };
    if (still || innerWidth < 700) done(); else $('#map').animate([SMALL, {opacity: 1, offset: .2}, FULL], {duration: 450, easing: 'cubic-bezier(.2,.8,.3,1)'}).onfinish = done;
    if (keys) $('#go').focus({preventScroll: true});
  }
  $('#road').onclick = e => { const el = e.target.closest('.pin,.hit,.cta'); if (el) openFrom(el); };
  $('#road').onkeydown = e => { const el = e.target.closest('.pin'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openFrom(el, true); } };

  // ---- map -------------------------------------------------------------
  $('#us').innerHTML = '<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--n)"/><rect width="2.500" height="7" fill="var(--n2)"/></pattern></defs>' +
    DRAWN.map(p => `<path d="${SHAPES[p.name]}" data-i="${p.i}" tabindex="0" role="button"/>`).join('');
  const pick = el => { const p = P[el.dataset.i]; V.st = V.st === p ? null : p; hideTip(); render(); };
  $('#us').onclick = e => { const el = e.target.closest('path[data-i]'); if (el) pick(el); };
  $('#us').onkeydown = e => { const el = e.target.closest('path[data-i]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(el); } };
  function drawMap() {
    const j = V.yr - Y0;
    $$('#us path[data-i]').forEach(el => {
      const p = P[el.dataset.i], v = val(p, j);
      el.setAttribute('class', (v == null ? 'nr' : '') + (V.st === p ? ' sel' : '')); el.style.fill = v == null ? '' : `var(--c${cls(v)})`;
      el.setAttribute('aria-label', `${p.name}: ${fmt(v)}`);
    });
    const sel = $('#us .sel'); if (sel && document.activeElement !== sel) sel.parentNode.append(sel);
    drawLine(); $('#all').toggleAttribute('hidden', !V.st); $('#prev').disabled = V.yr === Y0; $('#foll').disabled = V.yr === Y1;
    const list = (V.m === 'rate' ? DRAWN : P).filter(p => val(p, j)).sort((a, b) => val(b, j) - val(a, j)), mx = list.length ? val(list[0], j) : 1;
    const show = list.slice(0, 5); if (V.st && !show.includes(V.st) && list.includes(V.st)) show.push(V.st);
    $('#toph').textContent = V.m === 'rate' ? 'Highest rates, per 100,000 people' : `Most cases, and share of the US`;
    $('#top').innerHTML = show.map(p => { const v = val(p, j), k = list.indexOf(p) + 1; return `<li class="${p === V.st ? 'me' : ''}"><span>${k > 5 ? ord(k) + ' ' : ''}${p.name}</span><span>${fmt(v)}${V.m === 'cases' ? ` (${Math.max(1, Math.round(100 * v / US.cases[j]))}%)` : ''}</span><i style="width:${(100 * v / mx).toFixed(1)}%"></i></li>`; }).join('');
    $('#legend').innerHTML = LAB[V.m].map((t, i) => `<span style="--k:var(--c${i})">${t}</span>`).join('') + '<span class="nr">No record</span>';
  }
  $('#prev').onclick = () => { V.yr--; render(); }; $('#foll').onclick = () => { V.yr++; render(); };
  $('#go').onclick = e => V.tab === 'map' ? closeMap(e.detail === 0) : openFrom(spot(), e.detail === 0); $('#all').onclick = () => { V.st = null; render(); $('#state').focus({preventScroll: true}); };
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; const d = $('footer details'); if (d.open) d.open = false; else closeMap(true); });

  // The whole road, pulled straight, stays under the map: it shows where you are and moves you between years.
  let LW = 600; const lx = y => 16 + (y - Y0) / (YN - 1) * (LW - 32);
  function drawLine() {
    const L = $('#line'), S = scope()[V.m], M = Math.max(...S.map(v => v || 0)) || 1; LW = L.clientWidth || 600;
    L.setAttribute('viewBox', `0 0 ${LW} 52`); L.setAttribute('aria-valuenow', V.yr);
    const marks = LW < 420 ? [1928, 1963, 2000, 2022] : [1928, 1938, 1954, 1963, 1971, 2000, 2022], x = lx(V.yr);
    L.innerHTML = `<rect width="${LW}" height="52" fill="transparent"/><path d="M16 18H${LW - 16}" stroke="var(--n2)" stroke-width="2.5"/>` +
      YEARS.map((y, j) => { const v = S[j]; return `<circle cx="${lx(y).toFixed(1)}" cy="18" r="${(v ? Math.max(1.5, Math.sqrt(v / M) * 7) : 1).toFixed(1)}" fill="var(--a)" opacity="${y <= V.yr ? 1 : .5}"/>`; }).join('') +
      marks.filter(y => Math.abs(lx(y) - x) > 42).map(y => `<text x="${lx(y)}" y="46">${y}</text>`).join('') +
      `<g class="here"><circle cx="${x}" cy="18" r="10"/><circle cx="${x}" cy="18" r="6" style="fill:var(--a)"/><rect x="${x - 23}" y="31" width="46" height="20" rx="4"/><text x="${x}" y="46">${V.yr}</text></g>`;
  }
  const slide = e => { const b = $('#line').getBoundingClientRect(), y = Math.max(Y0, Math.min(Y1, Math.round(Y0 + ((e.clientX - b.x) / b.width * LW - 16) / (LW - 32) * (YN - 1)))); if (y !== V.yr) { V.yr = y; render(); } };
  $('#line').addEventListener('pointerdown', e => { $('#line').setPointerCapture(e.pointerId); slide(e); });
  $('#line').addEventListener('pointermove', e => { if (e.buttons) slide(e); });
  $('#line').addEventListener('keydown', e => { const d = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1}[e.key]; if (d) { e.preventDefault(); V.yr = Math.max(Y0, Math.min(Y1, V.yr + d)); render(); } });

  // ---- decades ---------------------------------------------------------
  const small = v => V.m === 'rate' && v < 1000 ? (v >= 10 ? f(v) : v >= .1 ? v.toFixed(1) : v > 0 ? '<0.1' : '0') : v >= 1e4 ? f(v / 1e3) + 'k' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : f(v);
  // Four chapters tie the decades to the story on the road: [first decade, last decade, title]
  const CHAP = [[1920, 1950, 'Almost every child caught it'], [1960, 1970, 'The vaccine arrives'], [1980, 1990, 'Fading, with setbacks'], [2000, 2020, 'Rare, but not gone']];
  function drawDecades() {
    const s = scope(), A = s[V.m], isStop = y => STOPS.some(t => t[0] === y);
    let h = '<table><thead><tr><th class="dl" scope="col">Decade</th>' + [...'0123456789'].map(d => `<th scope="col">${d}</th>`).join('') + '</tr></thead>';
    for (const [from, to, title] of CHAP) {
      const a = mean(YEARS.filter(y => y >= from && y < to + 10).map(y => s.cases[y - Y0])), here = V.yr != null && V.yr >= from && V.yr < to + 10;
      h += `<tbody class="${here ? 'here' : ''}"><tr class="chap"><th colspan="11" scope="rowgroup"><div><b>${title}</b><span>${a == null ? 'no record' : `average ${a && a < 10 ? a.toFixed(1) : f(a)} cases a year`}</span></div></th></tr>`;
      for (let d = from; d <= to; d += 10) {
        h += `<tr><th class="dl" scope="row">${d}s</th>`;
        for (let y = d; y < d + 10; y++) { const v = A[y - Y0]; h += y < Y0 || y > Y1 ? '<td></td>' : `<td><button type="button" data-y="${y}" aria-label="${y}: ${fmt(v)}${isStop(y) ? ', a story stop' : ''}" class="${v == null ? 'nr' : 't' + tile(v)}${y === V.yr ? ' on' : ''}${isStop(y) ? ' st' : ''}${V.yr != null && y > V.yr ? ' later' : ''}" ${v == null ? '' : `style="background:var(--c${tile(v)})"`}>${v == null ? '' : small(v)}</button></td>`; }
        h += '</tr>';
      }
      h += '</tbody>';
    }
    $('#decades').innerHTML = h + '</table>';
  }
  $('#decades').onclick = e => { const b = e.target.closest('[data-y]'); if (b) openFrom(b, e.detail === 0); };
  function csv() {
    const s = scope(), rows = [`place,year,case_count,${V.st ? 'case_rate' : 'highest_state_case_rate,state_with_highest_rate'}`, ...YEARS.map((y, j) => `"${V.st ? s.name : 'United States'}",${y},${s.cases[j] ?? ''},${s.rate[j] ?? ''}${V.st ? '' : ',' + LEAD[j].name}`)];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.join('\n')], {type: 'text/csv'})); a.download = 'measles.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---- everything together ---------------------------------------------
  function render() {
    if (V.tab === 'map') { seen = true; if (V.yr == null) V.yr = 1938; }
    const s = scope(), y = V.yr, stop = STOPS.find(t => t[0] === y), tot = sum(s.cases), w = words();
    $('#about').textContent = `This data holds the measles cases reported ${V.st ? 'in ' + s.name : 'by US states'} from 1928 to 2022, ${tot >= 1e6 ? (tot / 1e6).toFixed(1) + ' million' : f(tot)} in all. Each dot is one year. A vaccine arrived in 1963, and the road shows what changed.`;
    const M = Math.max(...s[V.m].map(v => v || 0)) || 1, art = y == null ? ART.road : stop ? ART[stop[1]] : `<circle r="${Math.max(3, Math.sqrt((val(s, y - Y0) || 0) / M) * 82)}" fill="var(--a)"/>`;
    $('#pic').innerHTML = `<defs><clipPath id="cp"><circle r="100"/></clipPath></defs><circle r="100" fill="var(--p)"/><g clip-path="url(#cp)">${art}</g>`;
    $('#year').textContent = w[0]; $('#head').textContent = w[1]; $('#text').textContent = w[2];
    const at = STOPS.findIndex(t => t[0] === y); $('#where').textContent = y == null ? '' : at < 0 ? 'Between stops' : `Stop ${at + 1} of ${STOPS.length}`;
    $('.year').style.fontSize = y == null ? '34px' : '';
    $('#stats').innerHTML = stats().map(([a, b, c]) => `<div><dt>${a}</dt><dd${String(b).length > 12 ? ' class="long"' : ''}>${b}</dd><span class="sub">${c}</span></div>`).join('');
    $('#duo').toggleAttribute('hidden', V.tab === 'map'); $('#map').toggleAttribute('hidden', V.tab !== 'map');
    
    $('#go').classList.toggle('back', V.tab === 'map');
    $('#gotext').textContent = V.tab === 'map' ? 'Back to road and decades' : y == null ? 'Open the map' : `Open the ${y} map`;
    $('#goicon').setAttribute('d', V.tab === 'map' ? 'M7 0H-7M-2 -5L-7 0L-2 5' : 'M-8 -5L-3 -7L3 -5L8 -7V5L3 7L-3 5L-8 7ZM-3 -7V5M3 -5V7');
    $$('#meas button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === V.m));
    $('#state').value = V.st ? V.st.i : -1;
    const what = V.m === 'rate' ? ' per 100,000' : ' people';
    if (V.tab === 'road') {
      drawRoad();
      $$('.dot').forEach(c => { c.classList.toggle('ahead', y != null && +c.dataset.y > y); c.classList.toggle('now', +c.dataset.y === y && !stop); });
      $$('.pin').forEach(g => g.classList.toggle('on', +g.dataset.y === y));
      drawDecades();
      $('#key').innerHTML = `<b>Click any picture, dot or tile to open its map.</b> <span>Bigger dot, ${V.m === 'rate' ? 'higher rate' : 'more people ill'}. Tiles: ${V.m === 'rate' ? (V.st ? 'case rate per 100,000' : 'highest state rate per 100,000') : 'reported cases'}, k for thousand.</span><button type="button" id="dl">Download</button>`;
      $('#dl').onclick = csv;
    } else if (V.tab === 'map') { drawMap(); $('#key').textContent = `Drag along the road to change the year. ${V.st ? `Following ${V.st.name}.` : 'Click a state to follow it.'} Colours keep the same meaning every year.`; }
    $('#back').disabled = y == null || (y === Y0 && V.tab === 'map');
    const last = y != null && y >= STOPS[STOPS.length - 1][0];
    $('#next').textContent = y == null ? 'Start the road' : last ? 'Start again' : 'Next: ' + STOPS.find(t => t[0] > y)[0];
  }
  function next() { const s = STOPS.find(t => t[0] > (V.yr ?? 0)); V.yr = s ? s[0] : null; if (!s) V.tab = 'road'; render(); }
  function back() { const s = STOPS.filter(t => t[0] < V.yr).pop(); if (!s && V.tab === 'map') return; V.yr = s ? s[0] : null; render(); }
  $('#next').onclick = next; $('#back').onclick = back;
  $$('#meas button').forEach(b => b.onclick = () => { V.m = b.dataset.v; render(); });
  $('#state').innerHTML = '<option value="-1">United States</option>' + P.filter(p => p.cases.some(v => v)).map(p => `<option value="${p.i}">${p.name}</option>`).join('');
  $('#state').onchange = e => { V.st = P[e.target.value] || null; render(); };
  let narrow = innerWidth < 700; addEventListener('resize', () => { if (narrow !== innerWidth < 700) { narrow = !narrow; render(); } });

  $('#mini').innerHTML = DRAWN.map(p => `<path d="${SHAPES[p.name]}"/>`).join(''); const MINI = $$('#mini path');
  const tip = $('#tip'), hideTip = () => { tip.hidden = true; };
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const h = e.target.closest && e.target.closest('.pin,.cta,.hit,#us path[data-i],#decades td [data-y]'); if (!h) return hideTip();
    const map = h.dataset.i != null, p = map ? P[h.dataset.i] : scope(), y = map ? V.yr : +h.dataset.y, j = y - Y0, v = p.cases[j], r = p.rate[j];
    const key = `${map}${p.name}${y}${V.m}${V.st ? V.st.name : ''}`;
    if (tip.dataset.key !== key) {
      tip.dataset.key = key;
      $('#tiptext').innerHTML = `<b>${map ? p.name + ', ' : ''}${y}</b>${v == null ? 'No record' : v ? people(v) + ' reported ill' : 'No cases reported'}${v && r ? '<br>' + (p === US ? `Highest state rate: ${fr(r)}, ${LEAD[j].name}` : `Case rate: ${fr(r)} per 100,000`) : ''}`;
      $('#mini').toggleAttribute('hidden', map);
      if (!map) MINI.forEach((el, k) => { const w = val(DRAWN[k], j); el.setAttribute('class', DRAWN[k] === V.st ? 'sel' : ''); el.style.fill = w == null ? 'var(--n)' : `var(--c${cls(w)})`; });
      $('#tipgo').textContent = map ? (V.st === p ? 'Click to show all states' : 'Click to follow this state') : `Click to open the ${y} map`;
    }
    tip.hidden = false;
    tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14) + 'px'; const up = e.clientY - tip.offsetHeight - 14; tip.style.top = (up > 8 ? up : Math.min(innerHeight - tip.offsetHeight - 8, e.clientY + 18)) + 'px';
  });
  // Point at a year in the road or the grid and it lights up in both.
  let lit = null; const light = y => { if (y === lit) return; lit = y; $$('.lit').forEach(e => e.classList.remove('lit')); if (y) $$(`#duo .dot[data-y="${y}"],#duo .pin[data-y="${y}"],#decades [data-y="${y}"]`).forEach(e => e.classList.add('lit')); };
  $('#duo').addEventListener('pointerover', e => { const h = e.target.closest('[data-y]'); light(h ? h.dataset.y : null); });
  $('#duo').addEventListener('pointerleave', () => light(null));
  $('#decades').addEventListener('focusin', e => light(e.target.dataset.y || null));
  document.addEventListener('click', e => { const d = $('footer details'); if (d.open && !d.contains(e.target)) d.open = false; });
  addEventListener('resize', () => { if (V.tab === 'map') drawLine(); });
  render();
})();
