// The beheerder turns the old count without a date into the count of September 2026, once
// (CNT-13). First a backup, then a preview of every change, then one write.
import { $ } from './dom.js';
import { state } from './state.js';
import { TEXT } from './texts.js';
import { toast } from './toast.js';
import { formatDate, countTotals } from './counts.js';
import { legacyFixPlan, FIX_NAME, FIX_DATE } from './legacy-fix.js';
import { startCount, applyLegacyFix, closeCount } from './store.js';
import { backupMade } from './backup.js';

let onDone = () => {};
let busy = false;

const isAdmin = () => state.role === 'beheerder';
const hasOldCount = () => countTotals(state.fieldsData).fields > 0;

/** Shows the button in the account panel only while there is an old count to fix. */
export function refreshLegacyFix() {
  $('#legacyFixBtn').hidden = !(isAdmin() && hasOldCount());
  if (!$('#legacyFix').hidden) fillPreview();
}

function cell(tag, text, className) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.textContent = text;
  return el;
}

function fillPreview() {
  const plan = legacyFixPlan(state.fieldsData, $('#legacyFixReplace').checked);
  $('#legacyFixWhat').textContent = TEXT.legacyFixWhat(FIX_NAME, formatDate(FIX_DATE), plan.totals);
  $('#legacyFixTraques').textContent = TEXT.legacyFixTraques(plan.traques, plan.kept, plan.skipped);
  $('#legacyFixReplaceRow').hidden = plan.kept === 0 && !$('#legacyFixReplace').checked;
  const body = $('#legacyFixRows');
  body.innerHTML = '';
  for (const f of plan.fields) {
    const entry = plan.entries.find((e) => e.fieldId === f.fieldId);
    const tr = document.createElement('tr');
    tr.dataset.id = f.fieldId;
    const traque = f.traque || (f.kept ? TEXT.legacyFixKept(f.current) : (f.current || ''));
    tr.append(
      cell('td', f.fieldId),
      cell('td', f.old.hazen + ' / ' + f.old.patrijzen + ' / ' + f.old.fazanten, 'num'),
      cell('td', entry.hazen + ' / ' + entry.patrijzen + ' / ' + entry.fazanten, 'num'),
      cell('td', traque),
    );
    body.append(tr);
  }
  const ready = backupMade();
  $('#legacyFixBackup').hidden = ready;
  $('#legacyFixGo').disabled = busy || !ready || plan.entries.length === 0;
}

function open() {
  if (!isAdmin()) return;
  $('#accountPanel').classList.remove('show');
  $('#legacyFixReplace').checked = false;
  $('#legacyFixInfo').textContent = '';
  $('#legacyFix').hidden = false;
  fillPreview();
}

function close() {
  if (busy) return;
  $('#legacyFix').hidden = true;
}

/** A count from an earlier try that stopped halfway: open, same name and date, nothing in it. */
function earlierTry() {
  return state.counts.find((c) => c.name === FIX_NAME && c.date === FIX_DATE && c.status === 'open'
    && Object.keys(state.countEntries[c.id] || {}).length === 0);
}

async function run() {
  if (busy || !isAdmin() || !backupMade()) return;
  if (!navigator.onLine) {
    $('#legacyFixInfo').textContent = TEXT.legacyFixOffline;
    return;
  }
  const plan = legacyFixPlan(state.fieldsData, $('#legacyFixReplace').checked);
  if (!plan.entries.length) return;
  busy = true;
  $('#legacyFixGo').disabled = true;
  $('#legacyFixCancel').disabled = true;
  $('#legacyFixInfo').textContent = TEXT.legacyFixBusy;
  try {
    // One step at a time, each confirmed by the server: the rules only accept what was
    // counted in a count that exists and is open.
    let id = earlierTry() && earlierTry().id;
    if (!id) {
      const started = startCount(FIX_NAME, FIX_DATE);
      await started.saved;
      id = started.id;
    }
    await applyLegacyFix(id, plan);
    await closeCount(id);
    busy = false;
    $('#legacyFixCancel').disabled = false;
    $('#legacyFix').hidden = true;
    toast(TEXT.legacyFixDone(FIX_NAME), 5000);
    onDone(id);
  } catch (e) {
    console.warn('legacy fix', e);
    busy = false;
    $('#legacyFixCancel').disabled = false;
    $('#legacyFixInfo').textContent = TEXT.legacyFixFailed(e);
    fillPreview();
  }
}

/** `done(countId)` runs once the old count was turned into the new one. */
export function initLegacyFix({ done }) {
  onDone = done;
  $('#legacyFixBtn').onclick = open;
  $('#legacyFixCancel').onclick = close;
  $('#legacyFixGo').onclick = run;
  $('#legacyFixReplace').onchange = fillPreview;
}
