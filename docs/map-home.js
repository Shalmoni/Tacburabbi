let mapStop, boardTimer, liveTimer, boardRequest=0;
let searchText='';
$('#app-menu').addEventListener('click',event=>{
  if(event.target.closest('button'))$('#app-menu').hidePopover();
});
const snapshotURL=document.querySelector('meta[name="open-bus-snapshot"]').content;
const localText=(english,hebrew)=>hebrewUI?hebrew:english;

function closeMapSelection(){
  clearTimeout(liveTimer);
  clearTimeout(boardTimer);
  boardRequest++;
  mapStop=null;
}

async function attachLiveBoard(stop, scheduledBoard) {
  const endpoint=document.querySelector('meta[name="live-arrivals-endpoint"]').content;
  if(!endpoint)return;
  const section=document.createElement('section');
  section.hidden=true;
  scheduledBoard.before(section);
  const {LiveProvider}=await import('./live-provider.js?v='+document.documentElement.dataset.build);
  const provider=new LiveProvider(endpoint);
  async function refresh(){
    if(!section.isConnected || mapStop!==stop)return;
    const response=document.hidden?{arrivals:[]}:await provider.arrivals(stop[0]);
    if(!section.isConnected || mapStop!==stop)return;
    const now=Date.now();
    section.replaceChildren();
    const title=makeButton(group.label,()=>goToLine(group.route),'route-badge');
    title.textContent=hebrewUI?'תחזיות הגעה בזמן אמת':'Live arrival estimates';
    section.append(title);
    for(const trip of response.arrivals){
      const route=lineById.get(String(trip.routeId));
      if(!route || String(trip.stopId)!==stop[0] || Date.parse(trip.expectedArrival)<now)continue;
      const row=document.createElement('div');
      const eta=new Intl.DateTimeFormat(uiLanguage,{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Jerusalem'}).format(new Date(trip.expectedArrival));
      row.textContent=ui(rideLabel({routeType:route[4],line:route[1]}))+' · '+eta;
      section.append(row);
    }
    section.hidden=section.childElementCount===1;
    liveTimer=setTimeout(refresh,30000);
  }
  refresh();
}
function requestMapDepartures() {
  clearTimeout(boardTimer);
  if (!mapStop || !ready || document.hidden) return;
  const official=document.querySelector('meta[name="live-arrivals-endpoint"]').content;
  const snapshot=document.querySelector('meta[name="open-bus-snapshot"]').content;
  worker.postMessage({type:'board',request:++boardRequest,stop:mapStop[0],
    snapshot:official ? '' : snapshot});
  boardTimer=setTimeout(requestMapDepartures,30000);
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    stopTracking();
    if(!mapStop)return;
    boardRequest++;
    clearTimeout(boardTimer);
    $('#map-departures').textContent='Checking departures…';
  }else {
    if(currentTab==='map')startTracking();
    requestMapDepartures();
  }
});

function renderMapDepartures(data) {
  if (data.mapStop !== mapStop?.[0] || data.request!==boardRequest) return;
  const board = $('#map-departures');
  const positions = new Map(Array.from(board.querySelectorAll('.time-strip'),strip=>[strip.dataset.key,strip.scrollLeft]));
  const groups = new Map();
  for(const trip of data.items){
    const label=rideLabel(trip), key=JSON.stringify([label,trip.head]);
    if(!groups.has(key))groups.set(key,{label,route:trip.route,head:localeName(trip.head),times:new Map()});
    const times=groups.get(key).times;
    if(trip.eta || !times.has(trip.time))times.set(trip.time,trip);
  }
  const expanded = new Set(Array.from(board.querySelectorAll('.time-strip:not([hidden])'),strip=>strip.dataset.key));
  board.textContent=data.items.length?'':'No more scheduled departures today.';
  for(const [key,group] of groups){
    const row=document.createElement('section'),title=makeButton(group.label,()=>goToLine(group.route),'route-badge'),head=document.createElement('span'),strip=document.createElement('div');
    row.className='line-schedule'; head.dir='auto';head.textContent=group.head.replaceAll('_',' ');
    strip.className='time-strip';strip.tabIndex=0;strip.dataset.key=key;
    strip.setAttribute('role','group');strip.setAttribute('aria-label',group.label+' '+group.head+' departure times');
    for(const trip of group.times.values()){
      const chip=document.createElement('span');
      const clockTime=time((trip.time+86400)%86400);
      chip.textContent=trip.time<0 ? clockTime : time(trip.time);
      if(trip.eta){
        const minutes=Math.max(1,Math.ceil((trip.eta-Date.now())/60000));
        const scheduled=document.createElement('small');
        scheduled.textContent=(hebrewUI?'מתוכנן ':'Sched. ')+clockTime;
        chip.className='estimate';
        chip.dir=hebrewUI?'rtl':'ltr';
        chip.textContent=hebrewUI?'כ־'+minutes+' דק׳':'~'+minutes+' min';
        chip.append(scheduled);
      }
      strip.append(chip);
    }
    const summary=makeButton('',()=> {
      strip.hidden=!strip.hidden;
      summary.setAttribute('aria-expanded',String(!strip.hidden));
    },'departure-summary');
    const next=document.createElement('b');
    const first=strip.firstElementChild;
    next.textContent=first.firstChild.textContent;
    if(first.classList.contains('estimate')){
      next.className='predicted';
      next.setAttribute('aria-label',localText('Estimated ','הערכה ')+next.textContent);
    }
    strip.hidden=!expanded.has(key);
    summary.setAttribute('aria-expanded',String(!strip.hidden));
    summary.append(head,next);
    row.append(title,summary,strip);
    board.append(row);
    strip.scrollLeft=positions.get(key)||0;
  }
}

function stopDetail(stop, container, nearbyIndex) {
  closeMapSelection();
  mapStop=stop;
  container.replaceChildren();
  const top=document.createElement('div');
  top.className='stop-top';
  const name=document.createElement('div');
  const heading=document.createElement('h2');
  heading.textContent=nameOf(stop);
  heading.dir='auto';
  const meta=document.createElement('small');
  meta.textContent=ui('Stop')+' '+stop[3];
  name.append(meta,heading);
  const favorite=makeButton('',()=>{
    toggleFavorite('stations',stop[0]);
    labelFavorite();
  },'favorite');
  function labelFavorite(){
    const on=favorites('stations').includes(stop[0]);
    favorite.textContent=on?'★':'☆';
    favorite.setAttribute('aria-label',ui(on?'★ Saved station':'☆ Save station'));
    favorite.setAttribute('aria-pressed',String(on));
  }
  labelFavorite();
  meta.append(favorite);
  top.append(name);
  if(nearbyIndex!==undefined){
    const distance=Math.round(localCenter.distanceTo([stop[4],stop[5]]));
    meta.insertBefore(document.createTextNode(' · '+distance+localText(' m',' מ׳')),favorite);
    const arrows=document.createElement('div');
    arrows.className='arrows';
    const previous=makeButton('‹',()=>stepStation(-1),'prev');
    const next=makeButton('›',()=>stepStation(1),'next');
    previous.setAttribute('aria-label',ui('Previous station'));
    next.setAttribute('aria-label',ui('Next station'));
    previous.disabled=next.disabled=localStops.length<2;
    arrows.append(previous,next);
    top.append(arrows);
  }
  const board=document.createElement('div');
  board.id='map-departures';
  board.textContent=ready?'Checking departures…':$('#status').textContent;
  const contents=document.createElement('div');
  contents.className='board-content';
  contents.append(board,makeButton('Directions here',()=>stationAction(stop,'to'),'card-action'),
    makeButton('From here',()=>stationAction(stop,'from'),'card-action'));
  container.append(top,contents);
  requestMapDepartures();
  attachLiveBoard(stop,board);
}

function goToLine(id){
  const line=lineById.get(id);
  if(!line)return;
  if(currentTab!=='lines') {
    searchText=line[1];
    tab('lines');
  }
  openLine(line);
}

function openSearchStop(stop){
  if(currentTab!=='lines')tab('lines');
  const section=$('#explore');
  const detail=document.createElement('div');
  const back=makeButton('Back to search',()=>lineBrowser(section),'text-button');
  const live=makeButton('View nearby',()=>setArea([stop[4],stop[5]],nameOf(stop)),'text-button');
  section.replaceChildren(back,live,detail);
  $('aside').scrollTop=0;
  stopDetail(stop,detail);
}

function lineBrowser(section){
  closeMapSelection();
  const input=document.createElement('input');
  input.id='lookup';
  input.type='search';
  input.placeholder=ui('Station name, stop number or line');
  input.setAttribute('aria-label',input.placeholder);
  input.value=searchText;
  const results=document.createElement('div');
  results.id='lookup-results';
  section.replaceChildren(input,results);
  input.oninput=()=>{
    searchText=input.value;
    renderSearch();
  };
  renderSearch();
}

function renderSearch(){
  const box=$('#lookup-results');
  if(!box)return;
  box.replaceChildren();
  const text=searchText.trim();
  if(!stations.length){
    box.textContent='Loading national timetable…';
    return;
  }
  const number=lineNumber(text.replace(/^(bus|line|קו)\s+/i,''));
  const matchedStops=text?matchesStation(text.replace(/^(stop|station|תחנה)\s+/i,'')):nearbyPlaceStops(localCenter.lat,localCenter.lng).filter(x=>x.meters<1200).slice(0,8).map(x=>x.s);
  const matchedLines=text?lines.filter(l=>lineNumber(l[1]).startsWith(number)||clean(l.slice(2).join(' ')).includes(clean(text)))
    .sort((a,b)=>Number(lineNumber(b[1])===number)-Number(lineNumber(a[1])===number)):[];
  const addStop=s=>box.append(searchResult('Stop',s[3]+' · '+nameOf(s),()=>openSearchStop(s)));
  const addLine=l=>box.append(searchResult(rideLabel({routeType:l[4]}),rideLabel({routeType:l[4],line:l[1]})+' · '+l[2],()=>openLine(l)));
  if(!text){
    const title=document.createElement('h3');
    title.textContent=manualArea?manualArea.name:ui('Nearby stations');
    box.append(title);
  }
  for(const s of matchedStops.filter(s=>s[3]===text))addStop(s);
  for(const l of matchedLines.filter(l=>lineNumber(l[1])===number))addLine(l);
  for(const s of matchedStops.filter(s=>s[3]!==text))addStop(s);
  for(const l of matchedLines.filter(l=>lineNumber(l[1])!==number).slice(0,18))addLine(l);
  if(!matchedLines.length&&!matchedStops.length)box.append(ui('No matching stations.'));
}

const vehiclePins=L.layerGroup().addTo(map);
const livePanel=$('#nearby-content');
const startPoint=[32.074,34.781];
let manualArea={point:startPoint,name:localText('Tel Aviv · example','תל אביב · דוגמה')};
let localCenter=L.latLng(startPoint),localStops=[],selectedStop,locationPin;
let vehicles=[],vehicleTimer,vehicleRequest=0,viewMode='stops',watchId;
const gestures=[map.dragging,map.touchZoom,map.doubleClickZoom,map.scrollWheelZoom,map.boxZoom,map.keyboard];

function leaveView(){
  stopTracking();
  closeMapSelection();
  locationMessage('');
  hideRouteMap();
  stationMarkers.clearLayers();
  locationPin?.remove();
  livePanel.replaceChildren();
}
function showRouteMap(){
  document.body.classList.add('route-open');
  gestures.forEach(handler=>handler.enable());
  map.invalidateSize({pan:false});
}
function hideRouteMap(){
  document.body.classList.remove('route-open');
  layers.forEach(layer=>layer.remove());
  layers=[];
}
$('#hide-route').onclick=hideRouteMap;

function enterLive(){
  gestures.forEach(handler=>handler.disable());
  map.closePopup();
  livePanel.textContent='Loading national timetable…';
  map.invalidateSize({pan:false});
  map.setView(localCenter,16,{animate:false});
  $('#area').textContent=manualArea?.name||localText('My location','המיקום שלי');
  refreshNearby();
  startTracking();
}

function refreshNearby(){
  if(currentTab!=='map'||!stations.length)return;
  const bounds=map.getBounds().pad(-0.045);
  localStops=stations.filter(s=>bounds.contains([s[4],s[5]]))
    .sort((a,b)=>localCenter.distanceTo([a[4],a[5]])-localCenter.distanceTo([b[4],b[5]]));
  if(!localStops.includes(selectedStop))selectedStop=localStops[0];
  if(!manualArea){
    locationPin?.remove();
    locationPin=L.circleMarker(localCenter,{radius:8,color:'#fff',weight:3,fillColor:'#2176db',fillOpacity:1,interactive:false}).addTo(map);
  }
  renderNearbyPanel();
  requestVehicles();
}

function renderNearbyPanel(){
  const stopsMode=viewMode==='stops';
  $('#by-stop').setAttribute('aria-pressed',String(stopsMode));
  $('#by-vehicle').setAttribute('aria-pressed',String(!stopsMode));
  stationMarkers.clearLayers();
  closeMapSelection();
  livePanel.scrollTop=0;
  let highlighted;
  for(const s of stopsMode?localStops:[]){
    const selected=stopsMode&&s===selectedStop;
    const marker=L.circleMarker([s[4],s[5]],{radius:selected?14:4,color:selected?'#25182f':'#887a94',
      fillColor:'#fff',weight:selected?3:2,fillOpacity:1,className:selected?'stop-pin':'stop-dot'}).addTo(stationMarkers);
    marker.on('click',()=>selectLocal(s));
    const pin=marker.getElement();
    pin.setAttribute('role','button');
    pin.setAttribute('aria-label',ui('Stop')+' '+s[3]+' '+nameOf(s));
    pin.setAttribute('tabindex','0');
    pin.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectLocal(s)}};
    if(selected)highlighted=marker.bindTooltip(s[3],{permanent:true,direction:'top',offset:[0,-12],className:'stop-code'});
  }
  highlighted?.bringToFront();
  if(locationPin&&!manualArea)locationPin.bringToFront();
  drawVehiclePins();
  if(!stopsMode){renderVehicleList();return}
  if(selectedStop)stopDetail(selectedStop,livePanel,localStops.indexOf(selectedStop));
  else livePanel.textContent=stations.length?localText('No stations in this area.','אין תחנות באזור זה.'):'Loading national timetable…';
}
function selectLocal(s){
  selectedStop=s;
  viewMode='stops';
  renderNearbyPanel();
}
function stepStation(delta){
  if(localStops.length)selectLocal(localStops[(localStops.indexOf(selectedStop)+delta+localStops.length)%localStops.length]);
}
let swipeStart;
livePanel.addEventListener('touchstart',event=>{
  swipeStart=event.touches.length===1&&!event.target.closest('.time-strip')?event.touches[0]:null;
},{passive:true});
livePanel.addEventListener('touchend',event=>{
  if(!swipeStart||viewMode!=='stops')return;
  const end=event.changedTouches[0],dx=end.clientX-swipeStart.clientX;
  if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(end.clientY-swipeStart.clientY))stepStation((dx<0?1:-1)*(hebrewUI?-1:1));
  swipeStart=null;
},{passive:true});
$('#by-stop').onclick=()=>{viewMode='stops';renderNearbyPanel()};
$('#by-vehicle').onclick=()=>{viewMode='vehicles';renderNearbyPanel()};
function requestVehicles(){
  clearTimeout(vehicleTimer);
  if(currentTab!=='map'||document.hidden||!ready||!stations.length)return;
  if(!snapshotURL){
    $('#feed-state').textContent=localText('Schedule only','לוח זמנים בלבד');
    return;
  }
  const bounds=map.getBounds();
  worker.postMessage({type:'vehicles',snapshot:snapshotURL,request:++vehicleRequest,
    south:bounds.getSouth(),north:bounds.getNorth(),west:bounds.getWest(),east:bounds.getEast()});
  vehicleTimer=setTimeout(requestVehicles,30000);
}
function vehicleName(v){
  const line=lineById.get(v.route);
  return ui(rideLabel({routeType:line[4],line:v.number||line[1]}));
}
function renderVehicles(data){
  if(currentTab!=='map'||data.request!==vehicleRequest||document.hidden)return;
  vehicles=data.vehicles.filter(v=>lineById.has(v.route)&&Date.now()-v.recorded<=180000)
    .sort((a,b)=>localCenter.distanceTo([a.lat,a.lon])-localCenter.distanceTo([b.lat,b.lon]));
  const status=$('#feed-state');
  status.classList.toggle('connected',data.available);
  status.textContent=data.available?localText('Live','זמן אמת'):localText('Schedule only','לוח זמנים בלבד');
  drawVehiclePins();
  if(viewMode==='vehicles')renderVehicleList();
}
function drawVehiclePins(){
  vehiclePins.clearLayers();
  if(viewMode==='stops')return;
  const size=map.getSize();
  const taken=[];
  if(!manualArea)taken.push(map.latLngToContainerPoint(localCenter));
  // Keep overlapping vehicle reports in the list, with one legible label per cluster.
  const priority=vehicles.slice().sort((a,b)=>Number(!!b.number)-Number(!!a.number));
  for(const v of priority){
    const point=map.latLngToContainerPoint([v.lat,v.lon]);
    if(point.x<26 || point.x>size.x-26 || point.y<63 || point.y>size.y-27)continue;
    if(taken.some(other=>Math.abs(point.x-other.x)<79 && Math.abs(point.y-other.y)<48))continue;
    taken.push(point);
    const name=vehicleName(v),train=lineById.get(v.route)[4]==='2';
    const label=document.createElement('span');
    label.innerHTML=transitIcon(train?'Train':'Bus');
    label.append(train ? v.number||ui('Train') : name.split(' ').at(-1));
    const icon=L.divIcon({className:'vehicle-pin'+(train?' rail':''),html:label,iconSize:[49,25],iconAnchor:[24,12]});
    const age=Math.max(0,Math.round((Date.now()-v.recorded)/1000));
    const description=name+' · '+localText(age+'s ago','לפני '+age+' שנ׳');
    const marker=L.marker([v.lat,v.lon],{icon,title:description,alt:description,riseOnHover:true,autoPanOnFocus:false}).addTo(vehiclePins);
    marker.on('click',()=>{
      viewMode='vehicles';
      renderNearbyPanel();
      const row=Array.from(livePanel.querySelectorAll('button')).find(b=>b.dataset.vehicle===v.id);
      row?.focus({preventScroll:true});
      if(row)livePanel.scrollTop=row.offsetTop;
    });
  }
}
function renderVehicleList(){
  const scroll=livePanel.scrollTop;
  livePanel.replaceChildren();
  if(!vehicles.length)livePanel.textContent=!snapshotURL||!$('#feed-state').classList.contains('connected')
    ?localText('Vehicle positions unavailable. Check Stations for scheduled times.','אין נתוני מיקום כרגע. לוח הזמנים מופיע בתחנות.')
    :localText('No recent vehicle reports in this area.','אין דיווחים עדכניים על כלי רכב באזור.');
  for(const v of vehicles){
    const row=makeButton('',()=>goToLine(v.route),'list-item nearby-vehicle');
    row.dataset.vehicle=v.id;
    const badge=document.createElement('b'),destination=document.createElement('span'),age=document.createElement('small');
    badge.textContent=vehicleName(v);
    destination.dir='auto';
    destination.textContent=lineById.get(v.route)[2].split(/ ↔ |<->/).at(-1).replace(/\s*-\s*\d+$/,'');
    const seconds=Math.max(0,Math.round((Date.now()-v.recorded)/1000));
    age.textContent=hebrewUI?'לפני '+seconds+' שנ׳':seconds+'s ago';
    row.append(badge,destination,age);
    livePanel.append(row);
  }
  livePanel.scrollTop=scroll;
}
function stopTracking(){
  clearTimeout(vehicleTimer);
  locationRevision++;
  vehicleRequest++;
  $('#feed-state').classList.remove('connected');
  $('#feed-state').textContent='';
  if(viewMode==='vehicles')livePanel.replaceChildren();
  vehicles=[];
  vehiclePins.clearLayers();
  if(watchId!==undefined)navigator.geolocation.clearWatch(watchId);
  watchId=undefined;
}
function startTracking(){
  if(document.hidden||currentTab!=='map')return;
  requestVehicles();
  if(!manualArea)locateRider();
}
function locationMessage(message){
  $('#location-note').hidden=!message;
  $('#location-note').textContent=message;
}
let locationRevision=0;
function locateRider(){
  if(!window.isSecureContext||!navigator.geolocation){
    locationMessage(localText('GPS needs HTTPS. Choose an area or stop.','נדרש חיבור מאובטח למיקום. בחרו אזור או תחנה.'));
    areaDialog.showModal();
    return;
  }
  if(watchId!==undefined)navigator.geolocation.clearWatch(watchId);
  const revision=++locationRevision;
  locationMessage('Finding your location…');
  watchId=navigator.geolocation.watchPosition(({coords})=>{
    if(revision!==locationRevision||currentTab!=='map'||document.hidden)return;
    locationMessage('');
    const point=L.latLng(coords.latitude,coords.longitude);
    if(!manualArea&&localCenter.distanceTo(point)<18&&locationPin&&map.hasLayer(locationPin))return;
    if(manualArea)selectedStop=null;
    manualArea=null;
    localCenter=point;
    $('#area').textContent=localText('My location','המיקום שלי');
    map.setView(point,16,{animate:false});
    vehiclePins.clearLayers();
    vehicles=[];
    refreshNearby();
  },error=>{
    if(revision!==locationRevision||currentTab!=='map')return;
    locationMessage(error.code===1?localText('Location blocked. Choose an area.','המיקום חסום. בחרו אזור.'):
      localText('Location unavailable. Retry or choose an area.','המיקום לא זמין. נסו שוב או בחרו אזור.'));
  },{enableHighAccuracy:true,maximumAge:15000,timeout:12000});
}
function setArea(point,name){
  locationRevision++;
  areaDialog.close();
  locationMessage('');
  manualArea={point,name};
  viewMode='stops';
  localCenter=L.latLng(point);
  selectedStop=null;
  tab('map');
}
const areaDialog=$('#area-dialog');
$('#area').onclick=()=>areaDialog.showModal();
$('#close-area').onclick=()=>areaDialog.close();
$('#locate').onclick=locateRider;
function refreshAreaOptions(){
  const query=$('#area-query').value.trim();
  const box=$('#area-options');
  box.replaceChildren();
  if(!query)return;
  for(const {city} of cityMatches(query))box.append(searchResult('City',city.name,()=>setArea([city.lat,city.lon],city.name)));
  for(const s of matchesStation(query))box.append(searchResult('Stop',s[3]+' · '+nameOf(s),()=>setArea([s[4],s[5]],nameOf(s))));
  if(!box.childElementCount)box.textContent='No matching stations.';
}
$('#area-query').oninput=refreshAreaOptions;
function onTransitReady(){
  requestMapDepartures();
  requestVehicles();
  const detail=$('#line-detail');
  if(detail)worker.postMessage({type:'line',id:detail.dataset.id});
}
const previousLanguageView=JSON.parse(sessionStorage.getItem('tachbu-language-view')||'null');
sessionStorage.removeItem('tachbu-language-view');
if(previousLanguageView){
  searchText=previousLanguageView.query||'';
  const area=previousLanguageView.area;
  if(area&&(area.point[0]!==startPoint[0]||area.point[1]!==startPoint[1])){
    manualArea={point:area.point,name:localeName(area.name)};
    localCenter=L.latLng(area.point);
  }
}
tab('map');
window.addEventListener('stations-loaded',()=>{
  refreshAreaOptions();
  if(previousLanguageView){
    for(const [field,point] of Object.entries(previousLanguageView.chosen)){
      const station=stationById.get(point.id);
      if(station)selectStation(station,field);
      else{
        const city=cityIndex.find(c=>c.id===point.id);
        chosen[field]={...point,name:city?city.name:localeName(point.name)};
        $('#'+field).value=chosen[field].name;
      }
    }
    if(previousLanguageView.tab!=='map')tab(previousLanguageView.tab);
    const stop=stationById.get(previousLanguageView.stop);
    if(stop&&currentTab==='lines')openSearchStop(stop);
    if(stop&&currentTab==='map')selectedStop=stop;
  }
  refreshNearby();
},{once:true});
new ResizeObserver(()=>{
  map.invalidateSize({pan:false});
  if(currentTab==='map'){
    map.setView(localCenter,16,{animate:false});
    refreshNearby();
  }
}).observe($('#map'));
const initialRevision=locationRevision;
navigator.permissions?.query({name:'geolocation'}).then(permission=>{
  if(permission.state==='granted'&&!previousLanguageView?.area&&currentTab==='map'&&locationRevision===initialRevision)locateRider();
}).catch(()=>{});
