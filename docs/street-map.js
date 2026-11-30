// Leaflet owns gestures and transit overlays. Only the street layer needs WebGL.
async function addStreetMap(map) {
  const osm = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  const credits = '<a href="https://openfreemap.org/">OpenFreeMap</a> · © <a href="https://openmaptiles.org/">OpenMapTiles</a> · ' + osm;
  let streets;
  let timer, fallback;
  try {
    await maplibregl.setRTLTextPlugin(new URL('vendor/rtl-text.js',document.baseURI).href, false);
    const response=await fetch('https://tiles.openfreemap.org/styles/positron');
    if(!response.ok)throw Error('Map style unavailable');
    const style=await response.json();
    for(const layer of style.layers){
      const field=layer.layout?.['text-field'];
      if(!field || !JSON.stringify(field).includes('name'))continue;
      layer.layout['text-field']=hebrewUI
        ? ['coalesce',['get','name:he'],['get','name_he'],['get','name:nonlatin'],['get','name']]
        : ['coalesce',['get','name:en'],['get','name_en'],['get','name:latin'],''];
    }
    streets = L.maplibreGL({
    style,
    attributionControl: {customAttribution: credits},
    interactive: false
  });
  } catch {useRaster();return}
  function useRaster() {
    if (fallback) return;
    clearTimeout(timer);
    fallback = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: osm, maxZoom: 19, className: 'fallback-streets'
    }).addTo(map);
    if (streets?.getMaplibreMap()) map.removeLayer(streets);
  }
  try {
    streets.addTo(map);
    const renderer = streets.getMaplibreMap();
    timer = setTimeout(useRaster, 20000);
    renderer.once('load', () => clearTimeout(timer));
    renderer.on('webglcontextlost', useRaster);
  } catch { useRaster(); }
}
