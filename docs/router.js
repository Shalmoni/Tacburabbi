if (typeof importScripts === 'function') {
  const version = new URL(self.location.href).search;
  importScripts('estimates.js'+version,'stop-board.js'+version);
}
let D,stopList;const distance=(a,b)=>{let x=(a[1]-b[1])*111320,y=(a[2]-b[2])*111320*Math.cos(a[1]*Math.PI/180);return Math.hypot(x,y)};
onmessage=async({data:q})=>{try{if(q.type==='load'){let r=await fetch('timetable.json.gz'+new URL(self.location.href).search);if(!r.ok)throw Error('Timetable download failed');D=await readPackedJson(r);stopList=Object.entries(D.stops);postMessage({type:'ready',count:stopList.length,built:D.built,range:[Object.values(D.calendar).reduce((v,c)=>c[0]<v?c[0]:v,'99999999'),Object.values(D.calendar).reduce((v,c)=>c[1]>v?c[1]:v,'00000000')]});return}if(!D)throw Error('Timetable is still loading');if(q.type==='search'){let term=q.text.toLowerCase();postMessage({type:'search',field:q.field,items:stopList.filter(([id,s])=>(s[0]+' '+s[3]+' '+s[4]).toLowerCase().includes(term)).slice(0,14).map(([id,s])=>({id,name:s[0],code:s[3],desc:s[4],lat:s[1],lon:s[2]}))});return}if(q.type==='vehicles'){
  const records=await fetchVehicles(q.snapshot);
  const now=Date.now();
  const vehicles=[];
  for (const record of records.values()) {
    if (!record || now-record.recorded>180000) continue;
    const type=D.routes[record.route]?.[2];
    if (type!=='2' && type!=='3') continue;
    if (!(record.lat>=q.south && record.lat<=q.north && record.lon>=q.west && record.lon<=q.east)) continue;
    vehicles.push({id:record.route+'/'+record.start,route:record.route,lat:record.lat,lon:record.lon,
      recorded:record.recorded,number:type==='2'?record.trainNumber:null});
  }
  postMessage({type:'vehicles',request:q.request,vehicles,available:records.size>0});
  return;
}
if(q.type==='board'){
  await stopBoard(q);
  return;
}
if(q.type==='line'){
  postMessage({type:'line',id:q.id,variants:lineTimetable(q.id,Date.now())});
  return;
}
if(q.type==='plan'){postMessage({type:'result',...plan(q)});return}if(q.type==='departures'){const out=[];
for(const pattern of D.patterns){
  for(let i=pattern.s.indexOf(q.stop);i>=0;i=pattern.s.indexOf(q.stop,i+1)){
    if(!pattern.p[i][0])continue;
    for(const [service,times] of pattern.t){
      const departure=times[2*i+1];
      if(departure>=q.time && active(service,q.date)){
        const route=D.routes[pattern.r];
        out.push({routeType:route[2],line:route[0],head:pattern.h,time:departure});
      }
    }
  }
}
out.sort((a,b)=>a.time-b.time);
postMessage({type:'departures',mapStop:q.mapStop,items:q.mapStop?out:out.slice(0,25)});}}catch(e){postMessage({type:'error',message:e.message})}};
// Use local geographic buckets so walking transfers only inspect nearby stops.
let indexedStops, grid;
function nearbyStops(stop) {
  if (indexedStops !== stopList) {
    indexedStops = stopList;
    grid = new Map();
    for (const entry of stopList) {
      const key = Math.floor(entry[1][1] * 200) + ',' + Math.floor(entry[1][2] * 200);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(entry);
    }
  }
  const y = Math.floor(stop[1] * 200), x = Math.floor(stop[2] * 200);
  const candidates = [];
  for (let dy=-1; dy<=1; dy++) for (let dx=-1; dx<=1; dx++) {
    const bucket=grid.get((y+dy)+','+(x+dx));
    if(bucket)candidates.push(...bucket);
  }
  return candidates;
}
function active(svc,date){let c=D.calendar[svc],d=new Date(date+'T12:00:00'),key=date.replaceAll('-','');return c&&key>=c[0]&&key<=c[1]&&c[2][(d.getDay()+6)%7]}
function plan(q){let reverse=q.mode==='arrive',start=reverse?q.to:q.from,end=reverse?q.from:q.to,limit=q.time-(reverse?q.buffer*60:0),labels={},answers=[];let valid=Object.fromEntries(Object.keys(D.calendar).map(k=>[k,active(k,q.date)]));if(!Object.values(valid).some(Boolean))return {journeys:[],reason:'This date is outside the loaded timetable. Refresh the GTFS data or choose another date.'};
 const better=(a,b)=>reverse?a>b:a<b;const update=(next,id,time,legs)=>{if(Math.abs(time-limit)>86400)return;if(!next[id]||better(time,next[id].time))next[id]={time,legs}};
 function walk(next,base){for(let [id,l]of Object.entries(base)){let a=D.stops[id];for(let [other,b]of nearbyStops(a)){if(other===id||Math.abs(a[1]-b[1])>.003)continue;let dist=distance(a,b);if(dist>q.walk)continue;let duration=Math.ceil(dist*1.35/1.15),time=l.time+(reverse?-duration:duration),leg={kind:'walk',from:reverse?other:id,to:reverse?id:other,depart:Math.min(time,l.time),arrive:Math.max(time,l.time),meters:Math.round(dist*1.35)};update(next,other,time,reverse?[leg,...l.legs]:[...l.legs,leg])}}}
 const starts = (reverse?q.toStops:q.fromStops)||[start];
 const ends = (reverse?q.fromStops:q.toStops)||[end];
 for(const id of starts) if(D.stops[id])labels[id]={time:limit,legs:[]};
 // Each label owns an immutable itinerary; rounds bound the number of boardings.
 walk(labels,{...labels});for(let round=0;round<q.transfers+1;round++){let next={...labels};for(let p of D.patterns){if(!p.s.some(id=>labels[id]))continue;for(let [svc,t]of p.t){if(!valid[svc])continue;let board=null;for(let k=0;k<p.s.length;k++){let i=reverse?p.s.length-1-k:k,id=p.s[i],a=t[i*2],d=t[i*2+1];if(board!==null&&(reverse?p.p[i][0]:p.p[i][1])&&(!next[id]||better(reverse?d:a,next[id].time))){let from=reverse?id:p.s[board.i],to=reverse?p.s[board.i]:id,leg={kind:'transit',routeType:D.routes[p.r][2],line:D.routes[p.r][0],route:p.r,head:p.h,from,to,depart:reverse?d:board.depart,arrive:reverse?board.arrive:a,stops:p.s.slice(Math.min(i,board.i),Math.max(i,board.i)+1)};update(next,id,reverse?d:a,reverse?[leg,...board.label.legs]:[...board.label.legs,leg])}let l=labels[id];if(l&&(reverse?p.p[i][1]:p.p[i][0])&&(reverse?a<=l.time-(l.legs.length?120:0):d>=l.time+(l.legs.length?120:0)))board={i,label:l,depart:d,arrive:a};}}}walk(next,{...next});labels=next;let candidates=ends.map(id=>labels[id]).filter(label=>label?.legs.some(leg=>leg.kind==='transit'));if(candidates.length){let l=candidates.reduce((best,item)=>better(item.time,best.time)?item:best);if(!answers.some(a=>JSON.stringify(a.legs)===JSON.stringify(l.legs)))answers.push(l)}}
 return {journeys:answers.map(a=>({legs:a.legs,depart:a.legs[0].depart,arrive:a.legs.at(-1).arrive})),stops:Object.fromEntries([...new Set(answers.flatMap(a=>a.legs.flatMap(l=>l.stops||[l.from,l.to])))].map(id=>[id,D.stops[id]]))};}

async function readPackedJson(response) {
  const blob = await response.blob();
  const header = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const stream = header[0] === 31 && header[1] === 139 ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob.stream();
  return new Response(stream).json();
}
