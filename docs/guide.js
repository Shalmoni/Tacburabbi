function journeySteps(journey, stops) {
  const steps = [];
  const name = id => stationById.has(id)?nameOf(stationById.get(id)):localeName(stops[id][0]);
  const stopLabel = id => [name(id), stops[id][3] && 'Stop ' + stops[id][3]].filter(Boolean).join(' · ');
  let previous = null;
  for (const leg of journey.legs) {
    if (leg.kind === 'walk') {
      steps.push({point:leg.to,title:walkLabel(leg) + ' to ' + name(leg.to), detail:'From ' + stopLabel(leg.from) + ' · About ' + leg.meters + ' m, estimated', at:leg.depart, action:'At the stop'});
    } else {
      const count = leg.stops.length - 1;
      const wait = previous ? Math.floor((leg.depart - previous.arrive) / 60) : 0;
      steps.push({point:leg.from,title:'Board ' + rideLabel(leg), detail:stopLabel(leg.from) + (leg.head ? ' · Toward ' + localeName(leg.head) : '') + (wait > 0 ? ' · ' + wait + ' min scheduled connection' : ''), at:leg.depart, action:'I’ve boarded'});
      steps.push({point:leg.to,title:'Ride ' + count + (count === 1 ? ' stop' : ' stops'), detail:rideLabel(leg) + ' to ' + name(leg.to), stations:leg.stops.slice(1).map(stopLabel), at:leg.arrive, action:'At my stop'});
      steps.push({point:leg.to,title:'Get off at ' + name(leg.to), detail:stopLabel(leg.to), at:leg.arrive, action:'I’m off'});
    }
    previous = leg;
  }
  steps.push({point:previous.to,title:'Arrive at ' + name(previous.to), detail:'End of this itinerary', at:previous.arrive, action:'Finish trip'});
  return steps;
}

function startJourney(journey, stops, initialStep=0) {
  document.querySelector(".trip-guide")?.close();
  window.scrollTo(0,0);
  const steps = journeySteps(journey, stops);
  const guide = document.createElement('dialog');
  guide.className = 'trip-guide';
  guide.setAttribute('aria-labelledby','guide-title');
  document.body.append(guide);
  let index = Math.max(0, Math.min(initialStep,steps.length-1));
  let marker;
  function render() {
    const step = steps[index];
    const point = stops[step.point];
    if (marker) map.removeLayer(marker);
    marker = L.circleMarker([point[1],point[2]],{radius:10,color:'#291F34',fillColor:'white',fillOpacity:1,weight:4}).addTo(map);
    map.setView([point[1],point[2]],15);
    window.dispatchEvent(new CustomEvent('trip-target',{detail:{title:step.title,coords:[point[1],point[2]]}}));
    sessionStorage.setItem('derech-guidance', JSON.stringify({journey,stops,index}));
    guide.innerHTML = '<div class="guide-top"><span>Trip directions</span><button class="end">End trip</button></div>' +
      '<progress aria-label="Trip progress" max="' + steps.length + '" value="' + (index + 1) + '"></progress>' +
      '<section aria-live="polite"><p class="eyebrow">STEP ' + (index + 1) + ' OF ' + steps.length + '</p>' +
      '<h2 id="guide-title" dir="auto">' + esc(step.title) + '</h2><p dir="auto">' + esc(step.detail) + '</p>' +
      '<p class="scheduled">' + (step.stations ? 'Scheduled arrival ' : 'Scheduled ') + time(step.at) + '</p>' +
      (step.stations ? '<details><summary>Stops on this ride</summary><ol>' + step.stations.map(s=>'<li dir="auto">'+esc(s)+'</li>').join('')+'</ol></details>' : '') +
      (steps[index+1] ? '<p class="up-next">Up next · ' + esc(steps[index+1].title) + '</p>' : '') +
      '</section><div class="guide-controls"><button class="previous">Back</button><button class="primary advance">' + esc(step.action) + '</button></div>';
    guide.querySelector('.end').onclick = () => guide.close();
    guide.querySelector('.previous').disabled = index === 0;
    guide.querySelector('.previous').onclick = () => { index--; render(); };
    guide.querySelector('.advance').onclick = () => {
      if (index === steps.length - 1) guide.close();
      else { index++; render(); }
    };
    guide.querySelector('.advance').focus();
  }
  guide.addEventListener('close', () => { guide.remove(); if(!document.querySelector('.trip-guide'))hideRouteMap(); if(!document.querySelector('.trip-guide'))window.dispatchEvent(new CustomEvent('trip-target',{detail:null})); if(marker)map.removeLayer(marker); sessionStorage.removeItem('derech-guidance'); }, {once:true});
  render();
  guide.show();
}
