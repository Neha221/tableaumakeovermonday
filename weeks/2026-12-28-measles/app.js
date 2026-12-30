/* The Flames That Went Still, calm version: one picture, five quiet steps. The picture never moves; only the emphasis does. */
'use strict';
const Q = new URLSearchParams(location.search), $ = s => document.querySelector(s), root = document.documentElement;
const fmt = n => Math.round(n).toLocaleString('en-US'), mean = a => a.reduce((x, y) => x + y, 0) / a.length, VAX = 1963;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
if (Q.get('theme')) root.dataset.theme = Q.get('theme');
if (Q.get('bg') === 'transparent') root.classList.add('clear');
if (Q.get('view') === 'hero') document.body.classList.add('hero');
const MOTION = Q.get('motion') !== '0';
let D, ST, Y0, Y1, NAT, step = 0, state = Q.get('state') || '', STEPS, W = 0, H = 0;

fetch('data/measles.json').then(r => r.json()).then(d => {
  D = d; Y0 = d.y0; Y1 = d.y1; ST = d.places.map((_, i) => i).filter(i => d.abbr[i]);
  NAT = D.cases[0].map((_, j) => D.cases.reduce((s, c) => s + (c[j] || 0), 0));
  if (!D.places.includes(state)) state = '';
  step = Math.min(4, Math.max(0, (+Q.get('scene') || 1) - 1));
  $('#state').innerHTML = '<option value="">All states</option>' + ST.map(i => `<option${D.places[i] === state ? ' selected' : ''}>${D.places[i]}</option>`).join('');
  $('#state').onchange = e => { state = e.target.value; show(); };
  $('#dots').innerHTML = [1, 2, 3, 4, 5].map(k => `<button type="button" aria-label="Step ${k}"><i></i></button>`).join('');
  [...$('#dots').children].forEach((b, k) => b.onclick = () => go(k));
  $('#back').onclick = () => go(step - 1); $('#next').onclick = () => go(step === 4 ? 0 : step + 1);
  addEventListener('resize', fit); more(); show(); fit(); document.fonts && document.fonts.ready.then(fit); requestAnimationFrame(tick);
}).catch(e => { console.error(e); $('#head').textContent = 'The data did not load. Please refresh the page.'; });

const idx = () => D.places.indexOf(state), vals = () => state ? D.cases[idx()] : NAT, n = y => vals()[y - Y0] || 0;
// share of peak-to-peak gaps of two or three years before the vaccine, over states with nearly complete records
function rhythm() {
  let a = 0, b = 0; ST.forEach(i => { const r = D.rate[i].slice(0, 35); if (r.filter(v => v != null).length < 33) return; let last = 0; for (let j = 1; j < 34; j++) if ((r[j] || 0) > (r[j - 1] || 0) && (r[j] || 0) > (r[j + 1] || 0)) { if (last) { b++; if (j - last < 4) a++; } last = j; } }); return Math.round(100 * a / b);
}
function steps() {
  const v = vals(), p = v.slice(0, 35).filter(x => x != null), hi = Math.max(...v.map(x => x || 0)), hy = Y0 + v.indexOf(hi), w = state || 'the country';
  const drop = n(1962) && v[1968 - Y0] != null ? Math.round(100 * (1 - n(1968) / n(1962))) : 0;
  return [
    { h: 'For decades, measles burned.', t: `About ${fmt(Math.round(mean(p) / (state ? 100 : 1000)) * (state ? 100 : 1000))} people ${state ? 'in ' + state : 'in the United States'} were reported ill in an average year before the vaccine.`, x: [Y0, 1962], m: hy < VAX ? hy : 0 },
    { h: 'It always came back.', t: `A quiet year was only a pause. In a typical state, the next peak came within three years, ${rhythm()} times out of 100.`, x: [Y0, 1962] },
    { h: 'Then came a vaccine.', t: drop > 0 ? `It arrived in 1963. By 1968, ${state ? state : 'the country'} reported ${drop}% fewer cases than in 1962.` : 'It arrived in 1963, and within a few years reported cases fell across the country.', x: [1958, 1970], vax: 1 },
    { h: 'The flames went still.', t: `In 2004, ${state ? `${state} reported ${n(2004) ? fmt(n(2004)) + (n(2004) === 1 ? ' case' : ' cases') : 'no cases'}` : `the whole country reported just ${fmt(n(2004))} cases, fewer than one a week`}.`, x: [1968, Y1], m: state ? 0 : 2004 },
    { h: 'But embers remain.', t: 'This data ends in 2022. The CDC has since confirmed 9,934 cases across the country in 2026.', x: [2015, Y1], end: 1 }];
}
let fade;
function go(k) { step = Math.max(0, Math.min(4, k)); clearTimeout(fade); $('.say').classList.add('out'); fade = setTimeout(show, MOTION ? 420 : 0); dock(); draw(); }
function dock() { [...$('#dots').children].forEach((b, k) => b.setAttribute('aria-current', k === step)); $('#back').disabled = !step; $('#next').textContent = step === 4 ? 'Start again' : 'Next'; }
function show() { STEPS = steps(); $('#head').textContent = STEPS[step].h; $('#text').textContent = STEPS[step].t; $('.say').classList.remove('out'); dock(); draw(); }

const X = y => 4 + (y - Y0) * (W - 8) / (Y1 - Y0);
// smooth curve through the yearly values, never dipping below the base line
function curve(p) { let s = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], m = (b[0] - a[0]) * .42; s += `C${(a[0] + m).toFixed(1)} ${a[1].toFixed(1)} ${(b[0] - m).toFixed(1)} ${b[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`; } return s; }
const flame = (v, base, k, scale, t) => { const p = []; for (let y = Y0; y <= VAX + 5; y++) { const h = (v[y - Y0] || 0) * k * scale; p.push([X(y) + (MOTION ? Math.sin(t * .9 + y * 1.3) * h * .014 : 0), base - h]); } return curve(p) + `L${X(VAX + 5)} ${base}L${X(Y0)} ${base}Z`; };
let built = '';
function draw() {
  if (!W || !D) return; const s = (STEPS || (STEPS = steps()))[step], base = H - 30, k = (base - 34) / Math.max(1, ...vals().map(v => v || 0)), key = [W, H, state, step].join();
  if (key === built) return; built = key; let o = `<defs><clipPath id="on"><rect x="${X(s.x[0]) - 6}" y="-20" width="${X(s.x[1]) - X(s.x[0]) + 12}" height="${H + 20}"/></clipPath></defs>`;
  const calm = `M` + range(VAX + 5, Y1).map(y => X(y).toFixed(1) + ' ' + (base - n(y) * k).toFixed(1)).join('L');
  const art = c => `<path class="fl" data-s="1" style="fill:var(--f1)"/><path class="fl" data-s=".68" style="fill:var(--f2)"/><path class="fl" data-s=".34" style="fill:var(--f3)"/><path d="${calm}" fill="none" style="stroke:var(--ice)" stroke-width="3" stroke-linecap="round"/>`;
  o += `<g opacity=".2">${art()}</g><g clip-path="url(#on)">${art()}</g>`;
  for (const y of [1930, 1950, 1970, 1990, 2010]) o += `<text x="${X(y)}" y="${H - 4}" text-anchor="middle">${y}</text>`;
  if (s.vax) o += `<path d="M${X(VAX)} 14V${base}" style="stroke:var(--ink)" stroke-width="2"/><text class="k" x="${X(VAX) + 10}" y="28">1963: first vaccine</text>`;
  if (s.m) { const y = base - n(s.m) * k, l = s.m === 2004; o += `<circle cx="${X(s.m)}" cy="${y}" r="5" style="fill:var(${l ? '--ice' : '--ink'})"/><text class="k" x="${X(s.m) + (l ? 0 : 12)}" y="${y + (l ? -16 : 2)}" text-anchor="${l ? 'middle' : 'start'}">${s.m}: ${fmt(n(s.m))}</text>`; }
  if (s.end) o += `<circle cx="${X(Y1)}" cy="${base - n(Y1) * k}" r="6" style="fill:var(--f2)"/><text class="k" x="${X(Y1)}" y="${base - 20}" text-anchor="end">2022: ${fmt(n(Y1))}</text>`;
  $('#art').setAttribute('viewBox', `0 0 ${W} ${H}`); $('#art').innerHTML = o; sway(0);
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
function sway(t) { const base = H - 30, v = vals(), k = (base - 34) / Math.max(1, ...v.map(q => q || 0)); document.querySelectorAll('.fl').forEach(p => p.setAttribute('d', flame(v, base, k, +p.dataset.s, t + +p.dataset.s * 2))); }
let last = 0; function tick(t) { requestAnimationFrame(tick); if (!MOTION || document.hidden || t - last < 45) return; last = t; sway(t / 1000); }

function more() {
  const a = mean(NAT.slice(0, 35)), after = NAT.slice(VAX - Y0).reduce((x, y) => x + y, 0), saved = a * (Y1 - VAX + 1) - after;
  const share = (f, t) => Math.round(100 * mean(range(f, t).map(y => Math.max(...ST.map(i => D.cases[i][y - Y0] || 0)) / NAT[y - Y0])));
  const wi = D.places.indexOf('Wisconsin');
  $('#more').innerHTML = [[`${(saved / 1e6).toFixed(1)} million`, 'more people would have been reported ill since 1963 if the old average had continued. A simple estimate that ignores population growth.'], [`1 in ${Math.round(1e5 / D.rate[wi][1938 - Y0])}`, 'people in Wisconsin were reported ill in 1938, one of the hardest years any state had.'], [`${share(1928, 1962)}% to ${share(2000, 2022)}%`, "is how the hardest-hit state's share of cases changed in a typical year, before the vaccine and since 2000. Measles went from everywhere to a few places."]].map(m => `<div><b>${m[0]}</b><p>${m[1]}</p></div>`).join('');
}
function fit() { const p = $('#pic'), other = p.offsetTop + $('.dock').offsetHeight + 16 + 24; p.style.height = Math.max(250, Math.min(560, innerHeight - other)) + 'px'; W = p.clientWidth; H = p.clientHeight; draw(); }
$('#pic').onmousemove = e => { if (!D) return; const b = $('#pic').getBoundingClientRect(), y = Math.max(Y0, Math.min(Y1, Math.round(Y0 + (e.clientX - b.left - 4) / (W - 8) * (Y1 - Y0)))), t = $('#tip'), v = vals()[y - Y0]; t.hidden = false; t.innerHTML = `<b>${y}</b> ${v == null ? 'no figure reported' : fmt(v) + (v === 1 ? ' person' : ' people') + ' reported ill'}`; t.style.left = Math.min(W - t.offsetWidth, Math.max(0, X(y) - t.offsetWidth / 2)) + 'px'; t.style.top = Math.max(0, e.clientY - b.top - 48) + 'px'; };
$('#pic').onmouseleave = () => { $('#tip').hidden = true; };
addEventListener('keydown', e => { if (e.target.tagName === 'SELECT') return; if (e.key === 'ArrowRight' && step < 4) go(step + 1); if (e.key === 'ArrowLeft' && step) go(step - 1); });
