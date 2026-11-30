// Leaflet owns gestures and transit overlays. Only the street layer needs WebGL.
function addStreetMap(map) {
  const osm = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  const credits = '<a href="https://openfreemap.org/">OpenFreeMap</a> · © <a href="https://openmaptiles.org/">OpenMapTiles</a> · ' + osm;
  const streets = L.maplibreGL({
    style: 'https://tiles.openfreemap.org/styles/positron',
    attributionControl: {customAttribution: credits},
    interactive: false
  });
  let timer, fallback;
  function useRaster() {
    if (fallback) return;
    clearTimeout(timer);
    fallback = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: osm, maxZoom: 19, className: 'fallback-streets'
    }).addTo(map);
    if (streets.getMaplibreMap()) map.removeLayer(streets);
  }
  try {
    streets.addTo(map);
    const renderer = streets.getMaplibreMap();
    timer = setTimeout(useRaster, 20000);
    renderer.once('load', () => clearTimeout(timer));
    renderer.on('webglcontextlost', useRaster);
  } catch { useRaster(); }
}
