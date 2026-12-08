// Entry point: loads the map data, wires up all parts and starts syncing.
import { $ } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { loadWorld } from './world-data.js';
import { subscribe } from './store.js';
import { toast } from './toast.js';
import { setMode } from './mode.js';
import {
  renderWorld, renderBadges, renderPins, renderDrawings, refreshFieldOutlines,
} from './map-render.js';
import { initMapView, fitToViewport, buildTerritoryTabs } from './map-view.js';
import { handleTap } from './tap.js';
import { initPopover, hidePopover } from './popover.js';
import { initSheet, fillSheetFromData, wireSheetIcons } from './sheet.js';
import { initLock } from './lock.js';
import { initPins } from './pins.js';
import { initDrawings, cancelArrowPoint, closeDrawToolbar } from './drawings.js';
import { initGeo, showBanner } from './geo.js';
import { initSyncChip, updateSyncStatus } from './sync-chip.js';

function startSync() {
  let warned = false;
  subscribe({
    onFields(map) {
      state.fieldsData = map;
      refreshFieldOutlines();
      renderBadges();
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
  initLock({
    onLocked() {
      cancelArrowPoint();
      setMode('view');
      closeDrawToolbar();
      hidePopover();
    },
  });
  initPins();
  initDrawings();
  $('#infoToggle').onclick = () => $('#infoPanel').classList.toggle('show');
  initGeo();
  initSyncChip();

  buildTerritoryTabs();
  wireSheetIcons();
  renderWorld();
  fitToViewport();
  startSync();
}

boot();
