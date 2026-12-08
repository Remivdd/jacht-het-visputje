// Telling the user whether a change was saved (SYN-03: never fail silently).
import { TEXT } from './texts.js';
import { toast } from './toast.js';

/**
 * Shows a message when a write is refused. `onFailed` can put the screen back.
 * The write itself is not awaited by callers: offline it only resolves once the
 * connection is back, while the change is already visible and kept locally.
 */
export function reportFailure(promise, onFailed) {
  promise.catch((e) => {
    console.warn(e);
    toast(TEXT.saveFailed(e), 4500);
    if (onFailed) onFailed(e);
  });
}

/** "Saved", or "kept and sent later" when the phone has no connection. */
export function savedMessage() {
  return navigator.onLine ? TEXT.saved : TEXT.savedOffline;
}
