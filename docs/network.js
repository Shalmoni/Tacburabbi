let stations = [], lines = [], stationById = new Map(), lineById = new Map();
const stationMarkers = L.layerGroup().addTo(map);

const screenNames = {map:'Explore',plan:'Where to?',stops:'Stations',lines:'Station or line',saved:'Your favorites',settings:'Settings'};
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
  window.refreshAreaOptions?.();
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

}
for(const field of ['from','to']){
  $('#'+field).addEventListener('input',event=>{
    delete chosen[field];const box=$('#'+field+'-options');box.replaceChildren();
    if(!event.target.value.trim())return;
    for(const {city} of cityMatches(event.target.value)){
      box.append(searchResult(city.kind||'City',city.name,()=>chooseCity(city,field)));
    }
    for(const s of matchesStation(event.target.value)){
      box.append(searchResult('Stop',s[3]+' · '+nameOf(s),()=>{selectStation(s,field);}));
    }
    if(!box.childElementCount)box.textContent='No matching stations.';
  });
}
function stationAction(s,field) {
  tab('plan');selectStation(s,field);map.closePopup();$('#'+(field==='from'?'to':'from')).focus();
}
function board(s) {
  openSearchStop(s);
}
function showLine(data){
  if(currentTab!=='lines'||$('#line-detail')?.dataset.id!==data.id)return;
  const detail=$('#line-detail'),line=lineById.get(data.id);detail.replaceChildren();
  const title=document.createElement('h3');title.textContent=rideLabel({routeType:line[4],line:line[1]});detail.append(title);
  const back=makeButton('Back to search',()=>lineBrowser($('#explore')),'text-button');detail.prepend(back);
  const favorite=makeButton('',()=>{toggleFavorite('lines',data.id);label()});
  function label(){favorite.textContent=favorites('lines').includes(data.id)?'★ Saved line':'☆ Save line'}
  label();detail.append(favorite);
  const select=document.createElement('select');select.setAttribute('aria-label','Route variant');
  data.variants.forEach((v,i)=>select.add(new Option((i+1)+'. '+localeName(v.head)+' · '+v.stops.length+' stops',i)));
  const timetable=document.createElement('div');
  const list=document.createElement('ol');list.className='station-list';detail.append(select,timetable,list);
  function variant(){list.replaceChildren();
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
  }
  select.onchange=variant;variant();
}
function openLine(line){
  closeMapSelection();
  $('aside').scrollTop=0;
  const section=$('#explore');section.replaceChildren();const detail=document.createElement('div');
  detail.id='line-detail';detail.dataset.id=line[0];detail.textContent='Loading line timetable…';section.append(detail);
  if(ready)worker.postMessage({type:'line',id:line[0]});
}
function lineNumber(value) {
  return clean(value).replace(/([0-9])([אבגדהו])$/,(_,digit,letter)=>digit+'abcdef'['אבגדהו'.indexOf(letter)]);
}
function updateScreen(t){
  if(t==='stops' && chosen.from?.stops){delete chosen.from;$('#from').value='';}
  const section=$('#explore');section.replaceChildren();section.hidden=t==='plan'||t==='settings';
  $('#screen-title').textContent=screenNames[t];$('#section-label').textContent=t==='plan'?'DIRECTIONS':'ISRAEL TRANSIT';
  if(t==='lines')lineBrowser(section);

  if(t==='saved'){
    for(const id of favorites('stations')){const s=stationById.get(id);if(s)section.append(makeButton('Station · '+nameOf(s),()=>board(s)))}
    for(const id of favorites('lines')){const l=lineById.get(id);if(l)section.append(makeButton(rideLabel({routeType:l[4],line:l[1]})+' · '+l[2],()=>{tab('lines');openLine(l)}))}
  }
}

fetch('network.json?v='+document.documentElement.dataset.build).then(r=>r.json()).then(data=>{
  stations=data.stops;lines=data.lines;
  for(const s of stations){s[6]=clean([s[1],s[2],s[3]].join(' '));stationById.set(s[0],s);if(s[2]&&!/[א-ת]/.test(s[2]))namePairs.set(s[1],s[2])}
  for(const l of lines){l[5]=l.slice(1,4).join(' ');l[2]=localeName(l[2]);l[3]=localeName(l[3])}
  lineById=new Map(lines.map(l=>[l[0],l]));if(currentTab==='lines')renderSearch();else if(currentTab==='saved')updateScreen(currentTab);window.dispatchEvent(new Event('stations-loaded'));
try {
  const activeTrip=JSON.parse(sessionStorage.getItem('derech-guidance'));
  if(activeTrip){tab('plan');showRouteMap();startJourney(activeTrip.journey,activeTrip.stops,activeTrip.index);}
} catch { sessionStorage.removeItem('derech-guidance'); }

}).catch(()=>{
  const message='Station index unavailable. Reload to retry.';
  $('#status').textContent=message;
  $('#nearby-content').textContent=message;
  if($('#lookup-results'))$('#lookup-results').textContent=message;
});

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
          options.append(searchResult('Stop',nameOf(s)+' · '+Math.round(meters)+' m',()=>{selectStation(s,field);}));
        }
      }));
      if(!places.length)options.textContent='No matching address.';
    }catch(e){if(e.name!=='AbortError')options.textContent='Address search unavailable. Try again.'}
  }
}
