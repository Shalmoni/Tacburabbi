// Leaflet remains the canonical transit overlay and camera for planner actions.
(() => {
  const pane = document.querySelector('.map-pane');
  const host = document.querySelector('#city-map');
  const status = document.querySelector('#camera-status');
  let cityMap, library, active = false, syncing = false, frame, timeout, popup;
  const followButton = $('#follow-rider');
  let watchId = null, rider, position, following = false, target, staleTimer;
  let gpsMessage = '';
  function riderStatus() {
    const words = [gpsMessage || (position ? (following ? 'Following you' : 'Map exploration') : 'Map preview')];
    if (target) {
      words.push(target.title);
      if (position) {
        const meters = map.distance([position.latitude,position.longitude],target.coords);
        words.push((meters < 1000 ? Math.round(meters/10)*10+' m' : (meters/1000).toFixed(1)+' km')+' straight-line');
      }
    }
    notice(words.join(' · '));
  }
  function aimCamera() {
    if (!position || !cityMap || !following) return;
    const {latitude,longitude,heading,speed} = position;
    let bearing = cityMap.getBearing();
    if (Number.isFinite(heading) && (speed == null || speed > 0.5)) bearing = heading;
    else if (target && map.distance([latitude,longitude],target.coords)>15) {
      const [lat,lon] = target.coords;
      bearing = Math.atan2((lon-longitude)*Math.cos(latitude*Math.PI/180),lat-latitude)*180/Math.PI;
    }
    cityMap.easeTo({center:[longitude,latitude],bearing,pitch:48,zoom:16.6,
      offset:[0,host.clientHeight*0.16],duration:450});
  }
  function stopTracking() {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    clearTimeout(staleTimer);
    watchId=null;position=null;following=false;gpsMessage='';
    rider?.remove();rider=null;followButton.textContent='Use my location';
  }
  followButton.onclick = () => {
    if (!cityMap) return;
    if (watchId !== null) { following=true;aimCamera();riderStatus();followButton.textContent='Following you';return; }
    if (!navigator.geolocation) {notice('Location unavailable · Map preview');return;}
    following=true;gpsMessage='Finding your location…';riderStatus();
    watchId=navigator.geolocation.watchPosition(fix=>{
      if (!active || watchId===null) return;
      position=fix.coords;gpsMessage='';
      if(!rider){
        const pin=document.createElement('div');pin.className='rider-pin';pin.setAttribute('aria-label','Your location');
        pin.innerHTML='<span>You</span>';
        rider=new maplibregl.Marker({element:pin}).setLngLat([position.longitude,position.latitude]).addTo(cityMap);
      }
      rider.setLngLat([position.longitude,position.latitude]);
      followButton.textContent=following?'Following you':'Recenter on me';
      aimCamera();riderStatus();
      clearTimeout(staleTimer);staleTimer=setTimeout(()=>{gpsMessage='Last known location';riderStatus();},30000);
    },error=>{
      stopTracking();
      if(active){gpsMessage=error.code===1?'Location permission off · Map preview':'Location unavailable · Map preview';riderStatus();}
    },{enableHighAccuracy:true,maximumAge:5000,timeout:15000});
  };
  window.addEventListener('trip-target',event=>{
    target=event.detail;
    if(active){aimCamera();riderStatus();}
  });
  const stationLayers = new Map();
  function notice(message) {
    status.textContent = message;
    status.hidden = !message;
  }
  function setMode(enabled) {
    active = enabled;
    host.hidden = !enabled;
    followButton.hidden = !enabled;
    pane.classList.toggle('in-city', enabled);
    $('#city').setAttribute('aria-pressed', String(enabled));
    $('#overhead').setAttribute('aria-pressed', String(!enabled));
  }
  function overhead(message = '') {
    clearTimeout(timeout);
    popup?.remove();stopTracking();
    setMode(false);
    notice(message);
  }
  function loadRenderer() {
    if (!library) library = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'vendor/maplibre-gl.js';
      script.onload = resolve;
      script.onerror = () => { library = null; reject(Error('Renderer unavailable')); };
      document.head.append(script);
    });
    return library;
  }
  function mirrorTransit() {
    if (!active || !cityMap?.getSource('transit')) return;
    const features = [];
    stationLayers.clear();
    map.eachLayer(layer => {
      if (!(layer instanceof L.CircleMarker || layer instanceof L.Polyline)) return;
      const feature = layer.toGeoJSON();
      const id = L.Util.stamp(layer);
      feature.properties = {id, walking: Boolean(layer.options.dashArray), color:layer.options.color || '#503A60'};
      features.push(feature);
      if (layer instanceof L.CircleMarker) stationLayers.set(id, layer);
    });
    cityMap.getSource('transit').setData({type:'FeatureCollection',features});
  }
  function scheduleMirror() {
    if(!active) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(mirrorTransit);
  }
  function focusFromPlanner() {
    if(!active || !cityMap || syncing || (following && position)) return;
    const center = map.getCenter();
    syncing = true;
    try {cityMap.jumpTo({center:[center.lng,center.lat],zoom: map.getZoom()-1});}
    finally {syncing = false;}
    scheduleMirror();
  }
  function syncOverhead() {
    if(!active || syncing) return;
    const center = cityMap.getCenter();
    syncing = true;
    try {map.setView([center.lat,center.lng],Math.round(cityMap.getZoom()+1),{animate:false});}
    finally {syncing = false;}
    scheduleMirror();
  }
  function configure() {
    const m = cityMap;
    if(m.getLayer('building-3d'))m.setLayoutProperty('building-3d','visibility','none');
    m.addSource('transit',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    for(const walking of [false,true]){
      const paint={'line-color':['get','color'],'line-width':5};
      if(walking)paint['line-dasharray']=[1,2];
      m.addLayer({id:walking?'walks':'rides',type:'line',source:'transit',filter:['all',['==',['geometry-type'],'LineString'],['==',['get','walking'],walking]],paint});
    }
    m.addLayer({id:'stations',type:'circle',source:'transit',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':6,'circle-color':'#fff','circle-stroke-color':['get','color'],'circle-stroke-width':3}});
    m.on('click','stations',event=>{
      const layer=stationLayers.get(event.features[0].properties.id);
      if(layer?.stopRecord){openMapStation(layer.stopRecord);return}
      const content=layer?.getPopup()?.getContent();
      if(!content)return;
      popup?.remove();
      popup=new maplibregl.Popup().setLngLat(event.lngLat);
      const value=typeof content==='function'?content(layer):content;
      if(value instanceof Node)popup.setDOMContent(value);else popup.setHTML(value);
      popup.addTo(m);
    });
    mirrorTransit();
    clearTimeout(timeout);
    if(active)riderStatus();
  }
  async function enter() {
    if(active)return;
    setMode(true);notice('Loading rider view…');
    clearTimeout(timeout);
    timeout=setTimeout(()=>overhead('Rider map unavailable. Showing top view.'),25000);
    try {
      await loadRenderer();
      if(!active)return;
      const center=map.getCenter();
      const camera={center:[center.lng,center.lat],zoom:Math.max(15.8,map.getZoom()-1),pitch:48,bearing:0};
      if(!cityMap){
        cityMap=new maplibregl.Map({container:host,style:'https://tiles.openfreemap.org/styles/liberty',...camera,attributionControl:true});
        cityMap.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'bottom-right');
        cityMap.on('load',configure);
        cityMap.on('dragstart',()=>{if(position){following=false;followButton.textContent='Recenter on me';riderStatus();}});
        cityMap.on('moveend',syncOverhead);
        cityMap.on('webglcontextlost',()=>overhead('Rider view paused. Showing top view.'));
      }else{
        cityMap.resize();cityMap.jumpTo(camera);mirrorTransit();
        if(cityMap.getSource('transit')){clearTimeout(timeout);riderStatus();}
      }
      syncOverhead();
    }catch{overhead('Rider view are unavailable here. Showing top view.');}
  }
  map.on('moveend',focusFromPlanner);
  map.on('layeradd layerremove',scheduleMirror);
  document.querySelector('#city').onclick=enter;
  document.querySelector('#overhead').onclick=()=>overhead();
})();
