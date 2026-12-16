let latestSnapshot;
let pendingSnapshot;
async function fetchVehicles(endpoint) {
  if (!endpoint) return new Map();
  if (latestSnapshot && Date.now()-latestSnapshot.fetched < 25000) return latestSnapshot.records;
  if (!pendingSnapshot) {
    pendingSnapshot = (async () => {
      try {
        const response = await fetch(endpoint,{signal:AbortSignal.timeout(9000),credentials:'omit'});
        if (!response.ok) return new Map();
        const records = observations(await response.json(), Date.now());
        latestSnapshot = {records, fetched:Date.now()};
        return records;
      } catch {
        return new Map();
      } finally {
        pendingSnapshot = null;
      }
    })();
  }
  return pendingSnapshot;
}

function lineTimetable(id, now) {
  const {date,time} = serviceClock(now);
  const variants = [];
  for (const p of D.patterns) {
    if (p.r!==id) continue;
    const first = p.p.findIndex(([pickup])=>pickup);
    if (first<0) continue;
    const times = p.t.filter(([service])=>active(service,date))
      .map(([,t])=>t[first*2+1]).sort((a,b)=>a-b);
    variants.push({head:p.h,stops:p.s,first,times,current:time});
  }
  return variants.sort((a,b)=>b.times.length-a.times.length);
}

async function stopBoard(q) {
  const records = await fetchVehicles(q.snapshot);
  const now = Date.now();
  const clock = serviceClock(now);
  const items = [];
  const candidates = D.patterns.filter(p=>p.s.includes(q.stop));
  const routes = new Set(candidates.map(p=>p.r));
  // Include trips that left their origin before midnight.
  for (const day of [0,1]) {
    const date = new Date(Date.parse(clock.date)-day*86400000).toISOString().slice(0,10);
    const current = clock.time+86400*day;
    const vehicles = serviceRecords(records,date);
    const matches = new Map();
    for (const p of D.patterns) {
      if (!routes.has(p.r)) continue;
      for (const [service,t] of p.t) {
        if (!active(service,date)) continue;
        const key = tripKey(p.r,date,t[1]);
        matches.set(key,(matches.get(key)||0)+1);
      }
    }
    for (const p of candidates) {
      const [line,,routeType] = D.routes[p.r];
      for (const [service,t] of p.t) {
        if (!active(service,date)) continue;
        const key = tripKey(p.r,date,t[1]);
        const record = routeType==='3' && matches.get(key)===1 && vehicles.get(key);
        for (let i=p.s.indexOf(q.stop); i>=0; i=p.s.indexOf(q.stop,i+1)) {
          if (!p.p[i][0]) continue;
          const scheduled = t[i*2+1];
          const eta = forecast(p,t,i,record,now);
          if (!eta && scheduled < current) continue;
          if (record && now-record.recorded<=180000 && p.d?.[i]<=record.meters) continue;
          const offset = eta ? Math.round((eta-now)/1000) : scheduled-current;
          items.push({line,route:p.r,head:p.h,routeType,time:scheduled-day*86400,
            offset,eta,recorded:eta ? record.recorded : undefined});
        }
      }
    }
  }
  items.sort((a,b)=>a.offset-b.offset);
  postMessage({type:'departures',mapStop:q.stop,request:q.request,items});
}
