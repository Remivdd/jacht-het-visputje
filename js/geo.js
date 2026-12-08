// Live location (LOC-01 to LOC-03). The position is only drawn on the map; it is never
// stored or sent anywhere.
import { $, svgEl } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { projectLatLon, isInsideBbox, distanceKm } from './geometry.js';

// Approximate metres per map pixel, used to size the accuracy circle.
const METRES_PER_PIXEL = 0.6;

/** Shows a message in the banner at the top of the map. Also used for load errors. */
export function showBanner(message) {
  const b = $('#locBanner');
  b.textContent = message;
  b.classList.add('show');
}

function hideBanner() {
  $('#locBanner').classList.remove('show');
}

export function updateMeMarker(lat, lon, accuracyM) {
  const g = document.getElementById('meG');
  if (!g) return;
  g.innerHTML = '';
  const bb = WORLD.bbox;
  if (!isInsideBbox(bb, lat, lon)) {
    const km = distanceKm(lat, lon, (bb.latMin + bb.latMax) / 2, (bb.lonMin + bb.lonMax) / 2);
    showBanner(TEXT.geoOutside(km));
    return;
  }
  hideBanner();
  const p = projectLatLon(WORLD, lat, lon);
  const accPx = Math.max(6, (accuracyM || 15) / METRES_PER_PIXEL);
  // Keep the dot findable at any zoom: its on-screen radius never drops below about 15 px.
  const dotR = Math.max(11, 15 / Math.max(state.scale, 0.001));
  g.appendChild(svgEl('circle', {
    cx: p.x, cy: p.y, r: accPx, fill: 'rgba(255,102,0,.18)', stroke: 'rgba(255,102,0,.4)',
  }));
  g.appendChild(svgEl('circle', {
    cx: p.x, cy: p.y, r: dotR, fill: '#ff6600', stroke: '#fff', 'stroke-width': 3.5,
    'vector-effect': 'non-scaling-stroke',
  }));
}

function onGeoUpdate(pos) {
  const { latitude: lat, longitude: lon, accuracy } = pos.coords;
  state.lastGeo = { lat, lon, accuracy };
  updateMeMarker(lat, lon, accuracy);
}

function onGeoError(err) {
  let message = TEXT.geoUnavailable(err.code);
  if (err.code === 1) message = TEXT.geoDenied;
  if (err.code === 2) message = TEXT.geoNoSignal;
  if (err.code === 3) message = TEXT.geoTimeout;
  showBanner(message);
  $('#fabLoc').classList.remove('on');
  state.watchId = null;
}

function stopTracking() {
  navigator.geolocation.clearWatch(state.watchId);
  state.watchId = null;
  state.lastGeo = null;
  $('#fabLoc').classList.remove('on');
  const g = document.getElementById('meG');
  if (g) g.innerHTML = '';
  hideBanner();
}

export function initGeo() {
  $('#fabLoc').onclick = () => {
    if (state.watchId) { stopTracking(); return; }
    if (!('geolocation' in navigator)) { showBanner(TEXT.geoUnsupported); return; }
    $('#fabLoc').classList.add('on');
    showBanner(TEXT.geoSearching);
    state.watchId = navigator.geolocation.watchPosition(onGeoUpdate, onGeoError, {
      enableHighAccuracy: true, maximumAge: 4000, timeout: 20000,
    });
  };
}
