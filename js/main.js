// Entry point: loads the map data, wires up all parts and starts syncing.
import { $ } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { loadWorld } from './world-data.js';
import { subscribe } from './store.js';
import { toast } from './toast.js';
import { setMode } from './mode.js';
import {
  renderWorld, renderBadges, renderPins, renderDrawings, refreshFieldOutlines, renderTraques,
} from './map-render.js';
import { DRAW_COLORS } from './config.js';
import { traqueTextColor } from './traques.js';
import { initMapView, fitToViewport, buildTerritoryTabs } from './map-view.js';
import { handleTap } from './tap.js';
import { initPopover, hidePopover } from './popover.js';
import { initSheet, fillSheetFromData, wireSheetIcons } from './sheet.js';
import { initAccount } from './account.js';
import { mayEdit } from './permissions.js';
import { initPins } from './pins.js';
import { initDrawings, cancelArrowPoint, closeDrawToolbar } from './drawings.js';
import { initGeo, showBanner } from './geo.js';
import { initSyncChip, updateSyncStatus } from './sync-chip.js';
import { initCountsPanel, renderCountsList } from './counts-panel.js';

let syncing = false;

/** Leaves drawing or placing a pin, for example when edit rights are taken away. */
function leaveEditing() {
  cancelArrowPoint();
  setMode('view');
  closeDrawToolbar();
  hidePopover();
}

function startSync() {
  if (syncing) return;
  syncing = true;
  initSyncChip();
  let warned = false;
  subscribe({
    onFields(map) {
      state.fieldsData = map;
      refreshFieldOutlines();
      renderTraques();
      renderBadges();
      renderCountsList();
      if (state.selectedFieldId) fillSheetFromData(state.selectedFieldId);
    },
    onPins(list) {
      state.pins = list;
      renderPins();
    },
    onDrawings(list) {
      state.drawings = list;
      renderDrawings();
    },
    onWater(map) {
      state.waterNotes = map;
    },
    onError(collectionName, err) {
      console.warn(collectionName + ' sync error', err);
      // One message is enough; the status in the header stays visible.
      if (warned) return;
      warned = true;
      toast(err.code === 'permission-denied' ? TEXT.syncDenied : TEXT.syncFailed, 6000);
    },
    onStatus: updateSyncStatus,
  });
}

async function boot() {
  try {
    await loadWorld();
  } catch (e) {
    console.error(e);
    showBanner(TEXT.mapLoadFailed);
    return;
  }

  initMapView({ onTap: handleTap });
  initPopover();
  initSheet();
  initPins();
  initDrawings();
  $('#infoToggle').onclick = () => {
    if ($('#infoPanel').classList.toggle('show')) $('#countsPanel').classList.remove('show');
  };
  initCountsPanel({
    changed() {
      refreshFieldOutlines();
      renderBadges();
    },
  });
  DRAW_COLORS.forEach((color, i) => {
    const dot = document.createElement('span');
    dot.className = 'legend-traque';
    dot.style.background = color;
    dot.style.color = traqueTextColor(color);
    dot.textContent = String(i + 1);
    $('#legendTraques').append(dot);
  });
  initGeo();

  buildTerritoryTabs();
  wireSheetIcons();
  renderWorld();
  fitToViewport();
  // The data only syncs for a signed-in member (AUTH-03, AUTH-04).
  initAccount({
    ready() {
      if (!mayEdit()) leaveEditing();
      startSync();
    },
  });
}

boot();
