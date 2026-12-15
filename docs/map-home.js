const mapQuery = $('#map-query'), matchesBox = $('#map-matches'), mapCard = $('#map-card');
let mapStop, locationPin, selectedPin, placeRequest;

let liveTimer, boardTimer, boardRequest=0;
function closeMapSelection() {
  clearTimeout(liveTimer);
  clearTimeout(boardTimer);
  boardRequest++;
  mapStop = null;
  if (selectedPin) { selectedPin.remove(); selectedPin = null; }
  mapCard.hidden = true;
  matchesBox.hidden = true;
  placeRequest?.abort();
}

function card(title, subtitle, lat, lon) {
  closeMapSelection();
  mapQuery.blur();
  mapQuery.value = '';
  mapCard.replaceChildren();mapCard.scrollTop=0;
  const heading = document.createElement('h2'), meta = document.createElement('small');
  heading.dir = 'auto';
  heading.textContent = title;
  meta.textContent = subtitle;
  mapCard.append(makeButton('Close', closeMapSelection, 'card-close'), meta, heading);
  mapCard.hidden = false;
  selectedPin = L.circleMarker([lat,lon], {radius:14,color:'#a06d27',weight:4,fill:false,interactive:false}).addTo(map);
}

function openMapStation(s, center=false) {
  if (currentTab !== 'map') tab('map');
  if (center) map.setView([s[4],s[5]],16);
  card(nameOf(s), 'STOP '+s[3], s[4], s[5]);
  mapStop = s;
  const board = document.createElement('div');
  board.id = 'map-departures';
  board.setAttribute('aria-live','polite');
  board.textContent = ready ? 'Checking departures…' : $('#status').textContent;
  mapCard.append(board, makeButton('Directions here',()=>stationAction(s,'to'),'card-action'), makeButton('From here',()=>stationAction(s,'from'),'card-action'));
  requestMapDepartures();
  attachLiveBoard(s,board);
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
    if(!section.isConnected || mapStop!==stop || mapCard.hidden)return;
    const response=document.hidden?{arrivals:[]}:await provider.arrivals(stop[0]);
    if(!section.isConnected || mapStop!==stop || mapCard.hidden)return;
    const now=Date.now();
    section.replaceChildren();
    const title=document.createElement('strong');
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
  if(!mapStop)return;
  if(document.hidden){
    boardRequest++;
    clearTimeout(boardTimer);
    $('#map-departures').textContent='Checking departures…';
  }else requestMapDepartures();
});

function renderMapDepartures(data) {
  if (data.mapStop !== mapStop?.[0] || data.request!==boardRequest) return;
  const board = $('#map-departures');
  const positions = new Map(Array.from(board.querySelectorAll('.time-strip'),strip=>[strip.dataset.key,strip.scrollLeft]));
  const groups = new Map();
  for(const trip of data.items){
    const label=rideLabel(trip), key=JSON.stringify([label,trip.head]);
    if(!groups.has(key))groups.set(key,{label,head:localeName(trip.head),times:new Map()});
    const times=groups.get(key).times;
    if(trip.eta || !times.has(trip.time))times.set(trip.time,trip);
  }
  const live=data.items.some(trip=>trip.eta);
  board.textContent = live ? (hebrewUI?'ירוק · הערכה לפי מיקום האוטובוס':'Green times use recent bus positions')
    : data.items.length ? 'Scheduled departures · rest of service day' : 'No more scheduled departures today.';
  for(const [key,group] of groups){
    const row=document.createElement('section'),title=document.createElement('strong'),head=document.createElement('span'),strip=document.createElement('div');
    row.className='line-schedule'; title.textContent=group.label;head.dir='auto';head.textContent=group.head;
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
    row.append(title,head,strip);board.append(row);
    strip.scrollLeft=positions.get(key)||0;
  }
}

function openPlace(title,lat,lon,city) {
  map.setView([lat,lon],15);
  card(title,city?(city.kind||'City').toUpperCase():'ADDRESS',lat,lon);
  if (city) mapCard.append(makeButton('Directions here',()=>{tab('plan');chooseCity(city,'to');$('#from').focus()},'card-action'));
  const label=document.createElement('p'); label.textContent='Nearby stops';mapCard.append(label);
  for (const {s,meters} of nearbyPlaceStops(lat,lon).slice(0,3))
    mapCard.append(makeButton(nameOf(s)+' · '+Math.round(meters)+' m',()=>openMapStation(s,true)));
}

async function searchAddresses() {
  const query=mapQuery.value.trim();
  if(!query){mapQuery.focus();return}
  placeRequest?.abort();placeRequest=new AbortController();
  matchesBox.hidden=false; matchesBox.textContent='Searching addresses…';
  try{
    const places=await addressLookup(query,placeRequest.signal);
    matchesBox.replaceChildren();
    for(const place of places)matchesBox.append(searchResult('Address',localeName(place.display_name),()=>openPlace(localeName(place.display_name),+place.lat,+place.lon)));
    if(!places.length)matchesBox.textContent='No matching address.';
  }catch(error){if(error.name!=='AbortError')matchesBox.textContent='Address search unavailable. Try again.'}
}

function renderMapMatches() {
  placeRequest?.abort();
  matchesBox.replaceChildren();
  const query=mapQuery.value.trim(), term=clean(query);
  matchesBox.hidden=!term || currentTab!=='map';
  if(matchesBox.hidden)return;
  for(const {city} of cityMatches(query))
    matchesBox.append(searchResult(city.kind||'City',city.name,()=>openPlace(city.name,city.lat,city.lon,city)));
  const lineTerm=lineNumber(term.replace(/^(bus|line|קו)\s+/,''));
  const routes=lines.filter(l=>lineNumber(l[1]).startsWith(lineTerm)).sort((a,b)=>Number(lineNumber(b[1])===lineTerm)-Number(lineNumber(a[1])===lineTerm));
  for(const l of routes.slice(0,4)) matchesBox.append(searchResult(rideLabel({routeType:l[4]}),rideLabel({routeType:l[4],line:l[1]}).split(' ').at(-1)+' · '+l[2],()=>{
    tab('lines'); mapQuery.value='';activeLine=l;
    if(ready)openLine(l);else $('#explore').textContent='Loading line timetable…';
  }));
  for(const s of matchesStation(query.replace(/^(stop|station|תחנה)\s+/i,'')).slice(0,5)) matchesBox.append(searchResult('Stop',s[3]+' · '+nameOf(s),()=>openMapStation(s,true)));
  if(!matchesBox.childElementCount)matchesBox.textContent='No local matches. Press Search to look up an address.';
}
let activeLine;
worker.addEventListener('message',({data})=>{
  if(data.type==='ready'&&currentTab==='lines'&&activeLine)openLine(activeLine);
});
mapQuery.oninput=()=>{closeMapSelection();renderMapMatches()};
mapQuery.onfocus=renderMapMatches;
$('#submit-map-search').onclick=searchAddresses;
mapQuery.enterKeyHint='search';
mapQuery.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();searchAddresses()}if(e.key==='Escape'){matchesBox.hidden=true;mapQuery.blur()}};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.map-search'))matchesBox.hidden=true});

let locationAttempt=0, accuracyRing;
const locateButton=$('#locate'), locationNote=$('#location-note');

function locationMessage(text){
  locationNote.textContent=text;
  locationNote.hidden=!text;
}

function locateRider(automatic=false) {
  const attempt=++locationAttempt, initial=map.getCenter();
  if(!automatic){
    closeMapSelection();
    locationMessage('Finding your location…');
  }
  if(!window.isSecureContext || !navigator.geolocation){
    locationMessage('Open the HTTPS app link in your phone browser to use location.');
    return;
  }
  locateButton.setAttribute('aria-busy','true');
  function finish(){locateButton.removeAttribute('aria-busy')}
  function found({coords}){
    if(attempt!==locationAttempt)return;
    finish();
    const point=[coords.latitude,coords.longitude];
    locationPin?.remove();accuracyRing?.remove();
    accuracyRing=L.circle(point,{radius:coords.accuracy,stroke:false,fillColor:'#2277c8',fillOpacity:.12,interactive:false}).addTo(map);
    locationPin=L.circleMarker(point,{radius:8,color:'white',weight:3,fillColor:'#2277c8',fillOpacity:1}).addTo(map).bindTooltip('Your location');
    if(!automatic || (currentTab==='map'&&!mapStop&&!mapQuery.value&&map.getCenter().equals(initial))){
      map.setView(point,16);
    }
    locationMessage(automatic?'':'Location found · accurate to about '+Math.max(1,Math.round(coords.accuracy))+' m');
  }
  function request(precise){
    navigator.geolocation.getCurrentPosition(found,error=>{
      if(attempt!==locationAttempt)return;
      if(precise && error.code!==1){
        if(!automatic)locationMessage('Trying an approximate location…');
        request(false);
        return;
      }
      finish();
      if(automatic){locationMessage('');return}
      locationMessage(error.code===1?'Allow Location for this site in your browser settings, then tap Near me again.':error.code===3?'Location timed out. Tap Near me to retry.':'Check that phone Location Services are on, then tap Near me again.');
    },{enableHighAccuracy:precise,maximumAge:precise?0:60000,timeout:precise?10000:15000});
  }
  request(true);
}
locateButton.onclick=()=>locateRider();
new ResizeObserver(()=>map.invalidateSize({pan:false})).observe($('#map'));
const previousLanguageView=JSON.parse(sessionStorage.getItem('tachbu-language-view')||'null');
sessionStorage.removeItem('tachbu-language-view');
tab('map');
if(previousLanguageView){
  const view=previousLanguageView;map.setView([view.lat,view.lon],view.zoom);
  function restore(){
    for(const [field,point] of Object.entries(view.chosen)){
      const station=stationById.get(point.id);
      if(station)selectStation(station,field);
      else{
        const city=cityIndex.find(c=>c.id===point.id);
        chosen[field]={...point,name:city?city.name:localeName(point.name)};
        $('#'+field).value=chosen[field].name;
      }
    }
    tab(view.tab);
    if(view.stop && stationById.has(view.stop))openMapStation(stationById.get(view.stop));
  }
  if(stations.length)restore();else window.addEventListener('stations-loaded',restore,{once:true});
}
// Only prompt for a new permission when the rider taps Near me.
navigator.permissions?.query({name:'geolocation'}).then(permission=>{
  if(!previousLanguageView && permission.state==='granted' && !locationAttempt && currentTab==='map' && !mapQuery.value && !mapStop)locateRider(true);
}).catch(()=>{});
