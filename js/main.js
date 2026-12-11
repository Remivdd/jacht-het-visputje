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
import { initCountsPanel, renderCountsList, showCount } from './counts-panel.js';
import { initLegacyFix, refreshLegacyFix } from './legacy-fix-panel.js';
import { groupEntries } from './counts.js';
import { loadActiveCount, dropClosedActiveCount } from './active-count.js';
import { initPrint, refreshPrintBar, printCount } from './print.js';
import { initFieldSplit, cancelSplit, dragCutHandle, renderCutLayer } from './field-split.js';
import { loadHiddenDays, renderDayToggles } from './traque-days.js';

let syncing = false;

/** Leaves drawing or placing a pin, for example when edit rights are taken away. */
function leaveEditing() {
  cancelArrowPoint();
  cancelSplit();
  // Choosing what to print needs no edit rights: that goes on.
  if (state.mode !== 'print-select') setMode('view');
  renderCutLayer();
  closeDrawToolbar();
  hidePopover();
}

/** After a day was shown or hidden in the legend (TRQ-05). */
function daysChanged() {
  refreshFieldOutlines();
  renderTraques();
  renderBadges();
  renderDrawings();
}

/** After counts or what was counted changed: the overview, the map and the open panel. */
function countsChanged() {
  refreshFieldOutlines();
  renderBadges();
  renderCountsList();
  if (state.selectedFieldId) fillSheetFromData(state.selectedFieldId);
}

function startSync() {
  if (syncing) return;
  syncing = true;
  initSyncChip();
  let warned = false;
  let warnedCounts = false;
  subscribe({
    onFields(map) {
      state.fieldsData = map;
      refreshFieldOutlines();
      renderTraques();
      renderBadges();
      // Arrows and dots belong to a traque by place and colour: they follow its fields.
      renderDrawings();
      renderDayToggles(daysChanged);
      renderCountsList();
      refreshLegacyFix();
      refreshPrintBar();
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
    onCounts(list) {
      state.counts = list;
      state.countsLoaded = true;
      // The count of this phone was closed, here or elsewhere: stop counting in it (CNT-06).
      const ended = dropClosedActiveCount();
      if (ended) toast(TEXT.countEnded(ended.name), 4500);
      countsChanged();
    },
    onCountEntries(list) {
      state.countEntries = groupEntries(list);
      countsChanged();
    },
    onError(collectionName, err) {
      console.warn(collectionName + ' sync error', err);
      // Rules from before the counts with a date: the rest of the app keeps working.
      if (['counts', 'countEntries'].includes(collectionName) && err.code === 'permission-denied') {
        if (!warnedCounts) toast(TEXT.countsNeedRules, 6000);
        warnedCounts = true;
        return;
      }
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

  initMapView({ onTap: handleTap, onDragStart: dragCutHandle });
  initFieldSplit();
  initPopover();
  initSheet();
  initPins();
  initDrawings();
  $('#infoToggle').onclick = () => {
    if ($('#infoPanel').classList.toggle('show')) $('#countsPanel').classList.remove('show');
  };
  // Counting goes on in the count of this phone after a restart (CNT-06), and shows it.
  loadActiveCount();
  state.shownCount = state.activeCountId;
  loadHiddenDays();
  initCountsPanel({
    changed() {
      refreshFieldOutlines();
      renderBadges();
    },
    print: printCount,
  });
  DRAW_COLORS.forEach((color, i) => {
    const dot = document.createElement('span');
    dot.className = 'legend-traque';
    dot.style.background = color;
    dot.style.color = traqueTextColor(color);
    dot.textContent = String.fromCharCode(65 + i);
    $('#legendTraques').append(dot);
  });
  initGeo();
  initPrint();
  // Once turned into a count with a date, the old count is shown as that count.
  initLegacyFix({ done: (id) => showCount(id) });

  buildTerritoryTabs();
  wireSheetIcons();
  renderWorld();
  fitToViewport();
  // The data only syncs for a signed-in member (AUTH-03, AUTH-04).
  initAccount({
    ready() {
      if (!mayEdit()) leaveEditing();
      startSync();
      // What may be done with a count depends on the role.
      renderCountsList();
      refreshLegacyFix();
    },
  });
}

boot();
