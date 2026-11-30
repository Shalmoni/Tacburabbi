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
}

function requestMapDepartures() {
  if (!mapStop || !ready) return;
  const clock = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem', year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
  worker.postMessage({type:'departures',mapStop:mapStop[0],stop:mapStop[0],date:[clock.year,clock.month,clock.day].join('-'),time:Number(clock.hour)*3600+Number(clock.minute)*60});
}

function renderMapDepartures(data) {
  if (data.mapStop !== mapStop?.[0]) return;
  const board = $('#map-departures');
  board.textContent = data.items.length ? 'Scheduled departures · rest of service day' : 'No more scheduled departures today.';
  const groups=new Map();
  for(const trip of data.items){
    const label=rideLabel(trip), key=JSON.stringify([label,trip.head]);
    if(!groups.has(key))groups.set(key,{label,head:trip.head,times:new Set()});
    groups.get(key).times.add(trip.time);
  }
  for(const group of groups.values()){
    const row=document.createElement('section'),title=document.createElement('strong'),head=document.createElement('span'),strip=document.createElement('div');
    row.className='line-schedule'; title.textContent=group.label;head.dir='auto';head.textContent=group.head;
    strip.className='time-strip';strip.tabIndex=0;strip.setAttribute('role','group');strip.setAttribute('aria-label',group.label+' '+group.head+' departure times');
    for(const departure of group.times){
      const chip=document.createElement('span');chip.textContent=time(departure);strip.append(chip);
    }
    row.append(title,head,strip);board.append(row);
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
    for(const place of places)matchesBox.append(searchResult('Address',place.display_name,()=>openPlace(place.display_name,+place.lat,+place.lon)));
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
  const lineTerm=term.replace(/^(bus|line|קו)\s+/,'');
  const routes=lines.filter(l=>clean(l[1]).startsWith(lineTerm)).sort((a,b)=>Number(b[1]===lineTerm)-Number(a[1]===lineTerm));
  for(const l of routes.slice(0,4)) matchesBox.append(searchResult(rideLabel({routeType:l[4]}),l[1]+' · '+l[2],()=>{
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
