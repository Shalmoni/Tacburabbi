let stations = [], lines = [], stationById = new Map(), lineById = new Map();
const stationMarkers = L.layerGroup().addTo(map);
const lineOverlay = L.layerGroup().addTo(map);
const screenNames = {map:'Explore',plan:'Where to?',stops:'Stations',lines:'Lines',saved:'Your favorites'};
const clean = value => value.toLowerCase().normalize('NFKD').replace(/[\u0591-\u05c7'’".]/g,'').trim();
const nameOf = s => hebrewUI ? nativeName(s[1]) : englishName(s[2] || s[1]);
function makeButton(label, action, css='list-item') {
  const button=document.createElement('button');
  button.type='button';button.className=css;button.textContent=label;button.onclick=event=>{event.stopPropagation();action(event)};
  return button;
}
function favorites(key) {
  try{return JSON.parse(localStorage.getItem('derech-'+key)||'[]')}catch{return []}
}
function toggleFavorite(key,id) {
  let values=favorites(key);
  values=values.includes(id)?values.filter(value=>value!==id):[...values,id];
  localStorage.setItem('derech-'+key,JSON.stringify(values));
}
function selectStation(s,field) {
  chosen[field]={id:s[0],name:nameOf(s),code:s[3],lat:s[4],lon:s[5]};
  $('#'+field).value=nameOf(s);$('#'+field+'-options').replaceChildren();
}
function matchesStation(text) {
  const terms=clean(text).split(/\s+/);
  return stations.filter(s=>terms.every(term=>s[6].includes(term))).sort((a,b)=>Number(b[3]===text)-Number(a[3]===text) || Number(b[3].startsWith(text))-Number(a[3].startsWith(text))).slice(0,15);
}
let cityIndex = [];
function placeKey(text){
  return clean(text).replace(/\p{M}/gu,'').replace(/['״׳’]/g,'').replace(/[-־]/g,' ').replace(/\bbeit\b/g,'bet').replace(/\baleph\b/g,'alef').replace(/\s+/g,' ').trim();
}
function cityMatches(query) {
  const term=placeKey(query);
  if(term.length<2)return [];
  const matches=[];
  for(const city of cityIndex){
    const exact=city.keys.includes(term);
    if(exact||city.keys.some(name=>name.startsWith(term)))matches.push({city,rank:exact?0:1});
  }
  matches.sort((a,b)=>a.rank-b.rank || Number(!a.city.stops)-Number(!b.city.stops) || a.city.name.localeCompare(b.city.name));
  const result=[];
  for(const match of matches){
    if(result.some(({city})=>Math.abs(city.lat-match.city.lat)<0.03 && Math.abs(city.lon-match.city.lon)<0.03 && city.keys.some(key=>match.city.keys.includes(key))))continue;
    result.push(match);if(result.length===5)break;
  }
  return result;
}
for(const source of ['cities.json','places.json'])fetch(source).then(response=>response.json()).then(index=>{
  for(const city of index){city.keys=city.aliases.map(placeKey);
    const he=city.aliases.find(n=>/[א-ת]/.test(n)&&!/[A-Za-z]/.test(n)),en=city.aliases.find(n=>/^[A-Za-z]/.test(n)&&!/[א-ת]/.test(n));
    if(he&&en)namePairs.set(he,en);
    city.name=hebrewUI?(he||nativeName(city.name)):(en||englishName(city.name));
    cityIndex.push(city)}
  window.renderMapMatches?.();
  const input = document.activeElement;
  if (['from','to'].includes(input?.id) && input.value && !chosen[input.id])
    input.dispatchEvent(new Event('input'));
}).catch(() => {});
function chooseCity(city, field) {
  const stops=city.stops || nearbyPlaceStops(city.lat,city.lon).filter(x=>x.meters<=1000).slice(0,20).map(x=>x.s[0]);
  if(!stops.length){$('#'+field+'-options').textContent='No indexed transit stops within 1 km.';return}
  chosen[field] = {id:city.id,lat:city.lat,lon:city.lon,stops,name:city.name+' · '+ui('nearby stops')};
  $('#'+field).value=chosen[field].name;
  $('#'+field+'-options').replaceChildren();
  showPoint(chosen[field]);
}
for(const field of ['from','to']){
  $('#'+field).addEventListener('input',event=>{
    delete chosen[field];const box=$('#'+field+'-options');box.replaceChildren();
    if(!event.target.value.trim())return;
    for(const {city} of cityMatches(event.target.value)){
      box.append(searchResult(city.kind||'City',city.name,()=>chooseCity(city,field)));
    }
    for(const s of matchesStation(event.target.value)){
      box.append(searchResult('Stop',s[3]+' · '+nameOf(s),()=>{selectStation(s,field);showPoint(chosen[field]);}));
    }
    if(!box.childElementCount)box.textContent='No matching stations.';
  });
}
function stationAction(s,field) {
  tab('plan');selectStation(s,field);map.closePopup();$('#'+(field==='from'?'to':'from')).focus();
}
function board(s) {
  openMapStation(s,true);
}
function stationPopup(s) {
  const box=document.createElement('div');box.className='station-popup';
  const title=document.createElement('strong');title.textContent=nameOf(s);box.append(title);
  const meta=document.createElement('small');meta.textContent='Station '+s[3]+' · '+s[1];box.append(meta);
  box.append(makeButton('Departures',()=>board(s)),makeButton('From here',()=>stationAction(s,'from')),makeButton('To here',()=>stationAction(s,'to')));
  const favorite=makeButton('',()=>{toggleFavorite('stations',s[0]);setLabel()});
  function setLabel(){favorite.textContent=favorites('stations').includes(s[0])?'★ Saved station':'☆ Save station'}
  setLabel();box.append(favorite);return box;
}
function nearby(){
  const pt=map.getCenter(),cos=Math.cos(pt.lat*Math.PI/180);
  return stations.map(s=>[s,Math.hypot(s[4]-pt.lat,(s[5]-pt.lng)*cos)*111320]).sort((a,b)=>a[1]-b[1]).slice(0,32);
}
function refreshMap(){
  if(!stations.length)return;
  stationMarkers.clearLayers();
  if(map.getZoom()>=12){
    const bounds=map.getBounds(), center=map.getCenter();
    const visible=stations.filter(s=>bounds.contains([s[4],s[5]]));
    visible.sort((a,b)=>center.distanceTo([a[4],a[5]])-center.distanceTo([b[4],b[5]]));
    for(const s of visible.slice(0,180)){
      const marker=L.circleMarker([s[4],s[5]],{radius:map.getZoom() < 16 ? 8 : 11,color:'#75667d',fillColor:'#fff',weight:1.6,fillOpacity:1,className:'stop-pin'}).addTo(stationMarkers);
      marker.stopRecord=s;
      marker.bindTooltip(nameOf(s));
      marker.on('click',()=>openMapStation(s));
      const pin=marker.getElement();
      pin.setAttribute('role','button');pin.setAttribute('tabindex','0');pin.setAttribute('aria-label','Stop '+s[3]+' '+nameOf(s));
      pin.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openMapStation(s)}};
    }
  }
  if(currentTab==='stops')renderNearby(nearby());
}
function renderNearby(nearest){
  const section=$('#explore');section.hidden=false;section.replaceChildren();
  const title=document.createElement('h3');title.textContent='Near the map center';section.append(title);
  for(const [s,meters] of nearest.slice(0,5))section.append(makeButton(nameOf(s)+' · '+Math.round(meters)+' m',()=>board(s)));
}
let geometryRequest;
async function lineGeometry(routeId, points) {
  if (!geometryRequest) geometryRequest = fetch('shapes.json.gz').then(response => {
    if (!response.ok) throw Error('Geometry unavailable');
    return readPackedJson(response);
  });
  const geometry = await geometryRequest;
  // Draw a published path only when the feed identifies one shape for the route.
  const ids = geometry.routes[routeId];
  return ids?.length === 1 ? geometry.paths[ids[0]] : null;
}
function showLine(data){
  if(currentTab!=='lines'||$('#line-detail')?.dataset.id!==data.id)return;
  const detail=$('#line-detail'),line=lineById.get(data.id);detail.replaceChildren();
  const title=document.createElement('h3');title.textContent=rideLabel({routeType:line[4],line:line[1]});detail.append(title);
  const back=makeButton('All lines',()=>updateScreen('lines'),'text-button');detail.prepend(back);
  const favorite=makeButton('',()=>{toggleFavorite('lines',data.id);label()});
  function label(){favorite.textContent=favorites('lines').includes(data.id)?'★ Saved line':'☆ Save line'}
  label();detail.append(favorite);
  const select=document.createElement('select');select.setAttribute('aria-label','Route variant');
  data.variants.forEach((v,i)=>select.add(new Option((i+1)+'. '+localeName(v.head)+' · '+v.stops.length+' stops',i)));
  const timetable=document.createElement('div');
  const list=document.createElement('ol');list.className='station-list';detail.append(select,timetable,list);
  function variant(){list.replaceChildren();lineOverlay.clearLayers();
    const points=(data.variants[select.selectedIndex]?.stops||[]).map(id=>stationById.get(id)).filter(Boolean);
    const selected=data.variants[select.selectedIndex];
    const variantTimes=selected?.times || [];
    timetable.replaceChildren();
    if (points.length) {
      const caption=document.createElement('p');
      caption.textContent=(hebrewUI?'יציאות מתוכננות מ־':'Scheduled from ')+nameOf(points[selected.first]||points[0]);
      const strip=document.createElement('div');
      strip.className='time-strip';
      strip.tabIndex=0;
      for(const value of new Set(variantTimes)){
        const chip=document.createElement('span');
        if(value<selected.current)chip.className='past';
        chip.textContent=time(value);
        strip.append(chip);
      }
      if(!variantTimes.length)strip.textContent=hebrewUI?'אין שירות היום':'No service today';
      timetable.append(caption,strip);
      const upcoming=strip.querySelector('span:not(.past)');
      if(upcoming)strip.scrollLeft=upcoming.offsetLeft-strip.firstElementChild.offsetLeft;
      else if(variantTimes.length)caption.append(hebrewUI?' · השירות הסתיים להיום':' · Service ended for today');
    }
    for(const s of points){const li=document.createElement('li');li.append(makeButton(nameOf(s)+' · '+s[3],()=>board(s)));list.append(li)}
    if(points.length){const path=L.polyline(points.map(s=>[s[4],s[5]]),{color:'#503A60',weight:5}).addTo(lineOverlay);map.fitBounds(path.getBounds(),{padding:[28,28]});
      lineGeometry(data.id,points).then(coords=>{
        if(coords?.length && lineOverlay.hasLayer(path))path.setLatLngs(coords);
      }).catch(()=>{});}
  }
  select.onchange=variant;variant();
}
function openLine(line){
  const section=$('#explore');section.replaceChildren();const detail=document.createElement('div');
  detail.id='line-detail';detail.dataset.id=line[0];detail.textContent='Loading line timetable…';section.append(detail);
  worker.postMessage({type:'line',id:line[0]});
}
function lineNumber(value) {
  return clean(value).replace(/([0-9])([אבגדהו])$/,(_,digit,letter)=>digit+'abcdef'['אבגדהו'.indexOf(letter)]);
}
function lineBrowser(section){
  const input=document.createElement('input');input.placeholder='Search line number, operator or destination';input.setAttribute('aria-label','Search lines');
  const results=document.createElement('div');section.append(input,results);
  function render(){
    results.replaceChildren();const term=clean(input.value);
    const number = lineNumber(term);
    const filtered=lines.filter(l=>!term || lineNumber(l[1]).startsWith(number) || clean(l.slice(1).join(' ')).includes(term))
      .sort((a,b)=>Number(lineNumber(b[1])===number)-Number(lineNumber(a[1])===number));
    for(const line of filtered.slice(0,45)){
      let button=makeButton('',()=>openLine(line));button.innerHTML='<b class="line-number">'+esc(rideLabel({routeType:line[4],line:line[1]}))+'</b><span dir="auto">'+esc(line[2])+'<small>'+esc(line[3])+'</small></span>';results.append(button)
    }
    if(!filtered.length)results.textContent='No matching lines.';
  }
  input.oninput=render;render();
}
function updateScreen(t){
  if(t==='stops' && chosen.from?.stops){delete chosen.from;$('#from').value='';}
  lineOverlay.clearLayers();const section=$('#explore');section.replaceChildren();section.hidden=t==='plan';
  $('#screen-title').textContent=screenNames[t];$('#section-label').textContent=t==='plan'?'DIRECTIONS':'ISRAEL TRANSIT';
  if(t==='lines')lineBrowser(section);
  if(t==='stops'&&stations.length)renderNearby(nearby());
  if(t==='saved'){
    for(const id of favorites('stations')){const s=stationById.get(id);if(s)section.append(makeButton('Station · '+nameOf(s),()=>board(s)))}
    for(const id of favorites('lines')){const l=lineById.get(id);if(l)section.append(makeButton(rideLabel({routeType:l[4],line:l[1]})+' · '+l[2],()=>{tab('lines');openLine(l)}))}
  }
}
map.on('moveend',refreshMap);
fetch('network.json?v='+document.documentElement.dataset.build).then(r=>r.json()).then(data=>{
  stations=data.stops;lines=data.lines;
  for(const s of stations){s[6]=clean([s[1],s[2],s[3]].join(' '));stationById.set(s[0],s);if(s[2]&&!/[א-ת]/.test(s[2]))namePairs.set(s[1],s[2])}
  for(const l of lines){l[5]=l.slice(1,4).join(' ');l[2]=localeName(l[2]);l[3]=localeName(l[3])}
  lineById=new Map(lines.map(l=>[l[0],l]));window.renderMapMatches?.();refreshMap();updateScreen(currentTab);window.dispatchEvent(new Event('stations-loaded'));
try {
  const activeTrip=JSON.parse(sessionStorage.getItem('derech-guidance'));
  if(activeTrip)startJourney(activeTrip.journey,activeTrip.stops,activeTrip.index);
} catch { sessionStorage.removeItem('derech-guidance'); }

}).catch(()=>{$('#status').textContent='Station index unavailable. Reload to retry.'});

function nearbyPlaceStops(lat,lon){
  const cos=Math.cos(lat*Math.PI/180);
  return stations.map(s=>({s,meters:Math.hypot(s[4]-lat,(s[5]-lon)*cos)*111320})).sort((a,b)=>a.meters-b.meters);
}
for(const field of ['from','to']){
  const input=$('#'+field), options=$('#'+field+'-options');
  let request;
  const lookup=makeButton('⌕',submitAddress,'address-submit');
  lookup.setAttribute('aria-label','Search for an address');lookup.title='Search for an address';
  input.after(lookup);
  input.addEventListener('input',()=>request?.abort());
  input.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!chosen[field]){event.preventDefault();submitAddress()}
  });
  async function submitAddress(){
    const query=input.value.trim();if(!query)return;
    request?.abort();request=new AbortController();
    options.textContent='Searching addresses…';
    try{
      const places=await addressLookup(query,request.signal);
      options.replaceChildren();
      for(const place of places)options.append(searchResult('Address',localeName(place.display_name),()=>{
        options.replaceChildren('Choose a nearby transit stop');
        for(const {s,meters} of nearbyPlaceStops(+place.lat,+place.lon).slice(0,4)){
          options.append(searchResult('Stop',nameOf(s)+' · '+Math.round(meters)+' m',()=>{selectStation(s,field);showPoint(chosen[field])}));
        }
      }));
      if(!places.length)options.textContent='No matching address.';
    }catch(e){if(e.name!=='AbortError')options.textContent='Address search unavailable. Try again.'}
  }
}

async function readPackedJson(response) {
  const blob = await response.blob();
  const header = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const stream = header[0] === 31 && header[1] === 139 ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob.stream();
  return new Response(stream).json();
}
