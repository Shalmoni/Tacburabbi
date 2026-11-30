const mapQuery = $('#map-query'), matchesBox = $('#map-matches'), mapCard = $('#map-card');
let mapStop, locationPin, selectedPin, placeRequest;

function closeMapSelection() {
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
  mapCard.replaceChildren();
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
}

function requestMapDepartures() {
  if (!mapStop || !ready) return;
  const clock = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem', year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
  worker.postMessage({type:'departures',mapStop:mapStop[0],stop:mapStop[0],date:[clock.year,clock.month,clock.day].join('-'),time:Number(clock.hour)*3600+Number(clock.minute)*60});
}

function renderMapDepartures(data) {
  if (data.mapStop !== mapStop?.[0]) return;
  const board = $('#map-departures');
  board.textContent = data.items.length ? 'Next scheduled departures' : 'No more scheduled departures today.';
  for (const trip of data.items.slice(0,3)) {
    const row = document.createElement('div');
    row.className = 'board-row';
    for (const value of [rideLabel(trip),trip.head,time(trip.time)]) {
      const item = document.createElement('span');item.dir='auto';item.textContent=value;row.append(item);
    }
    board.append(row);
  }
}

function openPlace(title,lat,lon,city) {
  map.setView([lat,lon],15);
  card(title,city?'CITY':'ADDRESS',lat,lon);
  if (city) mapCard.append(makeButton('Directions here',()=>{tab('plan');chooseCity(city,'to');$('#from').focus()},'card-action'));
  const label=document.createElement('p'); label.textContent='Nearby stops';mapCard.append(label);
  for (const [s,meters] of nearby().slice(0,3))
    mapCard.append(makeButton(nameOf(s)+' · '+Math.round(meters)+' m',()=>openMapStation(s,true)));
}

async function searchAddresses(query,button) {
  placeRequest?.abort();placeRequest=new AbortController();
  button.disabled=true;button.textContent='Searching addresses…';
  try {
    const params=new URLSearchParams({q:query,format:'jsonv2',countrycodes:'il',limit:'5'});
    const response=await fetch('https://nominatim.openstreetmap.org/search?'+params,{signal:placeRequest.signal});
    if (!response.ok) throw Error();
    const places=await response.json();
    if (!button.isConnected) return;
    button.remove();
    if (!places.length) matchesBox.append('No address found. Try a street and city.');
    for (const p of places) matchesBox.append(makeButton('Address · '+p.display_name,()=>openPlace(p.display_name,+p.lat,+p.lon)));
  } catch (error) {
    if(error.name==='AbortError')return;
    button.disabled=false;button.textContent='Address lookup unavailable · Retry';
  }
}

function renderMapMatches() {
  placeRequest?.abort();
  matchesBox.replaceChildren();
  const query=mapQuery.value.trim(), term=clean(query);
  matchesBox.hidden=!term || currentTab!=='map';
  if(matchesBox.hidden)return;
  for(const {city} of cityMatches(query))
    matchesBox.append(makeButton('City · '+city.name,()=>openPlace(city.name,city.lat,city.lon,city)));
  const lineTerm=term.replace(/^(bus|line|קו)\s+/,'');
  const routes=lines.filter(l=>clean(l[1]).startsWith(lineTerm)).sort((a,b)=>Number(b[1]===lineTerm)-Number(a[1]===lineTerm));
  for(const l of routes.slice(0,4)) matchesBox.append(makeButton(rideLabel({routeType:l[4],line:l[1]})+' · '+l[2],()=>{
    tab('lines'); mapQuery.value='';activeLine=l;
    if(ready)openLine(l);else $('#explore').textContent='Loading line timetable…';
  }));
  for(const s of matchesStation(query.replace(/^(stop|station|תחנה)\s+/i,'')).slice(0,5)) matchesBox.append(makeButton('Stop '+s[3]+' · '+nameOf(s),()=>openMapStation(s,true)));
  const address=makeButton('Search addresses for “'+query+'”',()=>searchAddresses(query,address));
  matchesBox.append(address);
}
let activeLine;
worker.addEventListener('message',({data})=>{
  if(data.type==='ready'&&currentTab==='lines'&&activeLine)openLine(activeLine);
});
mapQuery.oninput=()=>{closeMapSelection();renderMapMatches()};
mapQuery.onfocus=renderMapMatches;
mapQuery.onkeydown=e=>{if(e.key==='Escape'){matchesBox.hidden=true;mapQuery.blur()}};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.map-search'))matchesBox.hidden=true});

function locateRider(automatic=false) {
  const note=$('#location-note'),initial=map.getCenter();
  function notice(text){note.textContent=text;note.hidden=!text}
  if(!navigator.geolocation){notice('Location unavailable · Search or move the map');return}
  if(!automatic)notice('Finding your location…');
  navigator.geolocation.getCurrentPosition(({coords})=>{
    const point=[coords.latitude,coords.longitude];
    if(locationPin)locationPin.remove();
    locationPin=L.circleMarker(point,{radius:8,color:'white',weight:3,fillColor:'#2277c8',fillOpacity:1}).addTo(map).bindTooltip('Your location');
    if(!automatic || (currentTab==='map'&&!mapStop&&!mapQuery.value&&map.getCenter().equals(initial)))map.setView(point,16);
    notice('');
  },()=>notice('Location unavailable · Search or move the map'),{enableHighAccuracy:true,maximumAge:60000,timeout:12000});
}
$('#locate').onclick=()=>locateRider();
new ResizeObserver(()=>map.invalidateSize({pan:false})).observe($('#map'));
tab('map');
locateRider(true);
