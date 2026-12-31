// Builds map.json (state outlines, 975 x 610 Albers) from the us-atlas npm package (US Census Bureau shapes, ISC licence).
// Usage: node make_map.js <topojson-client.js> <states-albers-10m.json>
const fs = require('fs'), topo = require(process.argv[2]), us = JSON.parse(fs.readFileSync(process.argv[3]));
// Thin points along shared borders once, so neighbours still meet exactly.
const abs = topo.feature; const tr = us.transform; us.arcs = us.arcs.map(a => { let x = 0, y = 0; return a.map(p => [x += p[0], y += p[1]]); })
  .map(a => a.filter((p, i) => i === 0 || i === a.length - 1 || a.length < 8 || i % 3 === 0))
  .map(a => a.map(p => [p[0] * tr.scale[0] + tr.translate[0], p[1] * tr.scale[1] + tr.translate[1]])); delete us.transform;
const area = r => Math.abs(r.slice(1).reduce((s, p, i) => s + r[i][0] * p[1] - p[0] * r[i][1], 0)) / 2, out = {};
for (const f of topo.feature(us, us.objects.states).features) {
  const rings = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat(), big = Math.max(...rings.map(area));
  out[f.properties.name] = rings.filter(r => area(r) > 3 || area(r) === big).map(r => 'M' + r.map(p => p.map(v => +v.toFixed(1)).join(' ')).join('L') + 'Z').join('');
}
fs.writeFileSync(__dirname + '/map.json', JSON.stringify(out)); console.log(Object.keys(out).length, fs.statSync(__dirname + '/map.json').size);
