// Backup button for the beheerder (DAT-02). Reads all data from the server and saves it
// as a JSON file: a computer downloads it, a phone offers it to the share sheet, from
// where it can go to Google Drive. The database rules decide who may read members.
import { $ } from './dom.js';
import { TEXT } from './texts.js';
import { firebaseConfig } from './firebase-config.js';
import { EXPORT_COLLECTIONS, buildExport, exportFilename, exportCounts } from './export.js';
import { readFromServer } from './store.js';

// A file that is ready to share. Sharing needs a fresh tap: reading the data takes too
// long for the browser to still count the first tap, so a phone gets a second button.
let prepared = null;
let busy = false;
// Whether a backup was saved since the app was opened: turning the old count into a count
// with a date asks for one first (CNT-13, DAT-03).
let made = false;

export function backupMade() {
  return made;
}

function showInfo(text) {
  $('#exportInfo').textContent = text;
}

/** Back to the start: the next tap reads the data again. */
export function resetBackup() {
  if (busy) return;
  prepared = null;
  const btn = $('#exportBtn');
  btn.disabled = false;
  btn.textContent = TEXT.exportStart;
  showInfo('');
}

function download(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function shareable(file) {
  return matchMedia('(pointer: coarse)').matches
    && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
}

function finish(message) {
  made = true;
  resetBackup();
  showInfo(message);
}

async function share({ file, contents }) {
  try {
    await navigator.share({ files: [file], title: file.name });
    finish(TEXT.exportShared(contents));
  } catch (e) {
    // Closing the share sheet is no error: the button stays ready.
    if (e.name === 'AbortError') return;
    console.warn('share', e);
    download(file);
    finish(TEXT.exportDownloaded(contents));
  }
}

async function makeBackup() {
  if (!navigator.onLine) {
    showInfo(TEXT.exportOffline);
    return;
  }
  const btn = $('#exportBtn');
  busy = true;
  btn.disabled = true;
  btn.textContent = TEXT.exportBusy;
  showInfo('');
  try {
    const collections = {};
    for (const name of EXPORT_COLLECTIONS) collections[name] = await readFromServer(name);
    const when = new Date();
    const json = JSON.stringify(buildExport(collections, when, firebaseConfig.projectId), null, 2);
    const file = new File([json], exportFilename(when), { type: 'application/json' });
    const contents = TEXT.exportContents(exportCounts(collections));
    busy = false;
    if (shareable(file)) {
      prepared = { file, contents };
      btn.disabled = false;
      btn.textContent = TEXT.exportSave;
      showInfo(TEXT.exportReady(contents));
    } else {
      download(file);
      finish(TEXT.exportDownloaded(contents));
    }
  } catch (e) {
    console.warn('export', e);
    busy = false;
    resetBackup();
    showInfo(e.code === 'unavailable' ? TEXT.exportOffline : TEXT.exportFailed(e));
  }
}

export function initBackup() {
  $('#exportBtn').onclick = () => (prepared ? share(prepared) : makeBackup());
}
