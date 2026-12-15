// Pass consecutive archived Open Bus YYYY/MM/DD/HH/MM.br files in time order.
const fs = require('node:fs');
const zlib = require('node:zlib');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const context = vm.createContext({});
vm.runInContext(fs.readFileSync('docs/estimates.js','utf8'), context);
const {observations, serviceClock, forecast} = context;
const sample = {start:0,recorded:60000,meters:500};
const pattern = {d:[0,1000,2000]};
const times = [0,0,100,100,200,200];
assert(Math.abs(forecast(pattern,times,1,sample,60000)-110000)<1000);
assert.equal(forecast(pattern,times,0,sample,60000),undefined);
assert.equal(forecast(pattern,times,2,sample,241000),undefined);
assert.equal(forecast(pattern,times,2,null,60000),undefined);
console.log('Interpolation, passed stops, stale and missing reports passed');
const files = process.argv.slice(2);
if (!files.length) process.exit(0);
const D = JSON.parse(zlib.gunzipSync(fs.readFileSync('docs/timetable.json.gz')));
const frames = files.map(file => {
  const snapshot = JSON.parse(zlib.brotliDecompressSync(fs.readFileSync(file)));
  // Budget 45 seconds for publication and polling after the response timestamp.
  const now = Date.parse(snapshot.Siri.ServiceDelivery.ResponseTimestamp)+45000;
  return {now, records:observations(snapshot,now)};
});
const date = serviceClock(frames[0].now).date;
const day = (new Date(date).getUTCDay()+6)%7;
const stamp = date.replaceAll('-','');
const trips = new Map();
for (const p of D.patterns) {
  if (D.routes[p.r][2] !== '3') continue;
  for (const [service,t] of p.t) {
    const [a,b,days] = D.calendar[service];
    if (a>stamp || b<stamp || !days[day]) continue;
    const key = p.r+'/'+t[1];
    trips.set(key,trips.has(key) ? null : {p,t});
  }
}
const errors = [], baseline = [];
const first = frames[0];
let predicted = 0;
for (const [key,r] of first.records) {
  if (!r || serviceClock(r.start).date !== date) continue;
  const trip = trips.get(r.route+'/'+serviceClock(r.start).time);
  if (!trip) continue;
  const {p,t} = trip;
  // Choose a single boarding stop per bus using only the original frame.
  const i = p.s.findIndex((id,index) => p.p[index][0] &&
    forecast(p,t,index,r,first.now) >= first.now+4*60000);
  if (i<0) continue;
  const eta = forecast(p,t,i,r,first.now);
  if (eta-first.now > 10*60000) continue;
  predicted++;
  let prev = r;
  for (const frame of frames.slice(1)) {
    const next = frame.records.get(key);
    if (!next || next.vehicle!==r.vehicle || next.recorded<=prev.recorded) continue;
    if (next.meters<prev.meters) break;
    if (next.meters>=p.d[i]) {
      const gap = next.recorded-prev.recorded;
      if (gap>90000 || next.meters-prev.meters>gap*0.035) break;
      const crossing = prev.recorded + gap*(p.d[i]-prev.meters)/(next.meters-prev.meters);
      errors.push(Math.abs(crossing-eta)/1000);
      baseline.push(Math.abs(crossing-(r.start+(t[i*2]-t[1])*1000))/1000);
      break;
    }
    prev=next;
  }
}
function stats(values) {
  values.sort((a,b)=>a-b);
  return {medianSec:Math.round(values[Math.floor(values.length/2)]),
    within2min:Math.round(100*values.filter(n=>n<=120).length/values.length),
    meanSec:Math.round(values.reduce((a,b)=>a+b,0)/values.length)};
}
console.log({date,predicted,matched:errors.length,estimated:stats(errors),scheduled:stats(baseline)});
assert(errors.length>0,'No later crossings found');
