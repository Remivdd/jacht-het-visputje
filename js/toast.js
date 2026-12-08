import { $ } from './dom.js';

let hideTimer = null;

/** Shows a short message at the top of the map, by default for about two seconds. */
export function toast(message, ms = 2200) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => el.classList.remove('show'), ms);
}
