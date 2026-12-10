// Pan and zoom of the map, and turning pointer input into taps.
import { $ } from './dom.js';
import { WORLD } from './world-data.js';
import { state } from './state.js';
import { TERRITORY_NAMES } from './config.js';
import { zoomAround, screenToWorld as toWorld, keepCenterOnResize } from './geometry.js';
import { updateMeMarker } from './geo.js';
import { updateTraqueLines, updateStreetLabels, updateCountAreaLabels } from './map-render.js';
import { boundsOf } from './traques.js';

const viewport = () => $('#viewport');
const worldEl = () => $('#world');

const zoomListeners = [];

/** Calls `fn` after every pan or zoom, for things drawn at a fixed size on screen. */
export function onZoom(fn) {
  zoomListeners.push(fn);
}

export function applyTransform() {
  worldEl().style.transform = 'translate(' + state.tx + 'px,' + state.ty + 'px) scale(' + state.scale + ')';
  updateStreetLabels();
  updateTraqueLines();
  updateCountAreaLabels();
  if (state.lastGeo) updateMeMarker(state.lastGeo.lat, state.lastGeo.lon, state.lastGeo.accuracy);
  zoomListeners.forEach((fn) => fn());
}

function animatedTransform(change) {
  worldEl().classList.add('animate');
  change();
  applyTransform();
  setTimeout(() => worldEl().classList.remove('animate'), 520);
}

/** Shows all hunting grounds. */
export function fitToViewport() {
  const vw = viewport().clientWidth;
  const vh = viewport().clientHeight;
  const b = WORLD.contentBounds;
  const bw = b.x1 - b.x0;
  const bh = b.y1 - b.y0;
  const s = Math.min(vw / bw, vh / bh) * 0.9;
  state.minScale = s * 0.4;
  state.maxScale = 40;
  state.scale = s;
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  state.tx = vw / 2 - cx * s;
  state.ty = vh / 2 - cy * s;
  applyTransform();
}

// `below` screen pixels at the bottom stay free, for example for a bar over the map.
function fitBounds(b, pad = 0.12, below = 0) {
  const vw = viewport().clientWidth;
  const vh = Math.max(100, viewport().clientHeight - below);
  const bw = b.x1 - b.x0;
  const bh = b.y1 - b.y0;
  const s = Math.min(vw / (bw * (1 + pad * 2)), vh / (bh * (1 + pad * 2)));
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  animatedTransform(() => {
    state.scale = Math.max(state.minScale, Math.min(state.maxScale, s));
    state.tx = vw / 2 - cx * state.scale;
    state.ty = vh / 2 - cy * state.scale;
  });
}

/** Shows these fields (WORLD.fields entries) above `below` free pixels at the bottom. */
export function flyToFields(fields, below = 0) {
  const b = boundsOf(fields);
  if (b) fitBounds({ x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h }, 0.15, below);
}

export function flyToTerritory(id) {
  const b = WORLD.territoryBounds[id];
  if (b) fitBounds(b, 0.1);
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active-tab', t.dataset.id === id));
}

/** One button per hunting ground in the header (MAP-03). */
export function buildTerritoryTabs() {
  const tabs = $('#tabs');
  tabs.innerHTML = '';
  Object.keys(WORLD.territoryBounds).forEach((id) => {
    const b = document.createElement('button');
    b.className = 'tab';
    b.dataset.id = id;
    b.innerHTML = id + '<small>' + (TERRITORY_NAMES[id] || '') + '</small>';
    b.onclick = () => flyToTerritory(id);
    tabs.appendChild(b);
  });
}

function zoomTo(newScale, cx, cy) {
  Object.assign(state, zoomAround(state, newScale, cx, cy));
  applyTransform();
}

/** Converts a screen position (clientX/Y) to world coordinates. */
export function screenToWorld(clientX, clientY) {
  const r = viewport().getBoundingClientRect();
  const lx = clientX - r.left;
  const ly = clientY - r.top;
  return { ...toWorld(state, lx, ly), lx, ly };
}

/**
 * Wires up buttons, pointer, wheel and resize handling. `onTap(clientX, clientY)` is
 * called for a short touch or click that did not move the map. `onDragStart(clientX,
 * clientY, target)` may return `{ move(clientX, clientY), end() }` to take over a drag
 * that starts there instead of panning the map (the handles of a split line, TRQ-06).
 */
export function initMapView({ onTap, onDragStart = () => null }) {
  const vp = viewport();

  $('#zoomIn').onclick = () => { const r = vp.getBoundingClientRect(); zoomTo(state.scale * 1.35, r.width / 2, r.height / 2); };
  $('#zoomOut').onclick = () => { const r = vp.getBoundingClientRect(); zoomTo(state.scale / 1.35, r.width / 2, r.height / 2); };
  $('#zoomFit').onclick = fitToViewport;

  const pointers = new Map();
  let dragMoved = false;
  let lastDist = null;
  let downPos = null;
  let handle = null;

  vp.addEventListener('pointerdown', (e) => {
    const target = e.target;
    vp.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMoved = false;
    downPos = { x: e.clientX, y: e.clientY };
    handle = pointers.size === 1 ? onDragStart(e.clientX, e.clientY, target) : null;
    if (pointers.size === 1 && !handle) vp.classList.add('grabbing');
  });

  vp.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (handle) {
      if (pointers.size === 1) {
        dragMoved = true;
        handle.move(e.clientX, e.clientY);
        return;
      }
      // A second finger: stop dragging the handle and zoom instead.
      handle.end(false);
      handle = null;
    }

    if (pointers.size === 2) {
      // Pinch zoom around the midpoint of both fingers.
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const r = vp.getBoundingClientRect();
      if (lastDist != null) zoomTo(state.scale * (dist / lastDist), mid.x - r.left, mid.y - r.top);
      lastDist = dist;
      dragMoved = true;
      return;
    }

    // Moving more than 12 px turns a tap into a pan (docs/flow.md section 1).
    if (downPos && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 12) dragMoved = true;
    state.tx += e.clientX - prev.x;
    state.ty += e.clientY - prev.y;
    applyTransform();
  });

  function endPointer(e) {
    const wasSingle = pointers.size === 1;
    pointers.delete(e.pointerId);
    if (handle) {
      const h = handle;
      handle = null;
      h.end(e.type === 'pointerup' && dragMoved);
      return;
    }
    lastDist = null;
    vp.classList.remove('grabbing');
    if (e.type === 'pointerup' && wasSingle && pointers.size === 0 && !dragMoved) onTap(e.clientX, e.clientY);
  }
  vp.addEventListener('pointerup', endPointer);
  vp.addEventListener('pointercancel', endPointer);

  // The browser still synthesizes a 'click' after pointerup even though taps are handled
  // above; because of setPointerCapture it can land back on the viewport and reach the
  // document-level "click outside closes popover" listener, instantly closing whatever
  // onTap just opened. Swallow it here: nothing else listens for 'click' on the viewport.
  vp.addEventListener('click', (e) => e.stopPropagation());

  // The map area never scrolls. A browser can still scroll a box with overflow:hidden,
  // for example to bring a button or a focused field in a panel into view; after that
  // every tap would land that far off. Put it straight back.
  const main = vp.parentElement;
  main.addEventListener('scroll', () => {
    if (main.scrollTop || main.scrollLeft) main.scrollTo(0, 0);
  });

  vp.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = vp.getBoundingClientRect();
    zoomTo(state.scale * Math.pow(1.0016, -e.deltaY), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });

  // MAP-06: when the map area changes size (keyboard opens, phone turns), keep the
  // same spot in the middle at the same zoom instead of jumping back to the overview.
  let size = { width: vp.clientWidth, height: vp.clientHeight };
  new ResizeObserver(() => {
    const next = { width: vp.clientWidth, height: vp.clientHeight };
    if (next.width === size.width && next.height === size.height) return;
    if (size.width === 0 || size.height === 0) {
      size = next;
      fitToViewport();
      return;
    }
    Object.assign(state, keepCenterOnResize(state, size, next));
    size = next;
    applyTransform();
  }).observe(vp);
}
