// Rebuilds map.json: simplified state outlines (us-atlas, public domain US Census shapes) and seeded icon positions.
// Usage: npm i us-atlas@3 topojson-client@3 && node map_shapes.js (reads measles.json for the state names)
const fs=require('fs'),topo=require('topojson-client'),us=require('us-atlas/states-albers-10m.json');
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const names=(d=>new Set(d.places.filter((n,i)=>d.abbr[i])))(JSON.parse(fs.readFileSync(__dirname+'/measles.json')));
const out={};let tot=0;
for(const f of topo.feature(us,us.objects.states).features){const n=f.properties.name;if(!names.has(n))continue;
 const polys=(f.geometry.type=='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates);
 const rings=polys.flat();const segs=[];rings.forEach(r=>{for(let i=1;i<r.length;i++)segs.push([...r[i-1],...r[i]])});
 const inside=(x,y)=>{let c=false;for(const[a,b,d,e]of segs)if((b>y)!=(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c;return c};
 const edge=(x,y)=>{let m=1e9;for(const[a,b,c,d]of segs){const dx=c-a,dy=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));m=Math.min(m,Math.hypot(x-a-t*dx,y-b-t*dy))}return m};
 const xs=rings.flat().map(p=>p[0]),ys=rings.flat().map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const A=(x1-x0)*(y1-y0),r=rng([...n].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)),P=[];
 for(const[R,k]of[[14.5,.05],[10,.12],[7,.25],[4.4,.5],[2.6,.7]]){const tries=Math.min(9000,Math.max(120,A*k));let cap=R>14?Math.max(1,A/2600):1e9;
  for(let t=0;t<tries&&cap>0;t++){const x=x0+r()*(x1-x0),y=y0+r()*(y1-y0);if(P.some(p=>Math.hypot(p[0]-x,p[1]-y)<(p[2]+R)*.98))continue;if(!inside(x,y)||edge(x,y)<R*.85)continue;P.push([+x.toFixed(1),+y.toFixed(1),R]);cap--}}
 // seeded order in which icons turn to flame
 const ord=P.map((p,i)=>[r(),p]).sort((a,b)=>a[0]-b[0]).map(e=>e[1]);tot+=ord.length;
 const d=rings.filter(q=>{let a=0;for(let i=1;i<q.length;i++)a+=q[i-1][0]*q[i][1]-q[i][0]*q[i-1][1];return Math.abs(a)>4}).map(q=>'M'+q.filter((p,i)=>i%2==0||q.length<30).map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L')+'Z').join('');
 out[n]=[d,ord];}
fs.writeFileSync(__dirname+'/map.json',JSON.stringify(out));console.log(tot,'icons',Object.keys(out).length,'states');
