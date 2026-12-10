// Signing in with a user name instead of an e-mail address (AUTH-06). Firebase only knows
// e-mail addresses, so a name becomes an address on the project's own domain, which no one
// else can own: "jacht_visput" signs in as jacht_visput@jacht-visputje.firebaseapp.com.
// No mail ever goes there; the beheerder sets and changes the password in the console.
import { firebaseConfig } from './firebase-config.js';

export const NAME_DOMAIN = firebaseConfig.authDomain;
const NAME = /^[a-z0-9][a-z0-9._-]{1,39}$/;

/** Whether what was typed is a user name rather than an e-mail address. */
export function isUserName(text) {
  return NAME.test(String(text ?? '').trim().toLowerCase());
}

/** The address to sign in with: a name on the project domain, an e-mail address as it is. */
export function signInAddress(text) {
  const t = String(text ?? '').trim();
  return isUserName(t) ? t.toLowerCase() + '@' + NAME_DOMAIN : t;
}

/** How an account is shown: the name for a name account, else the e-mail address. */
export function shownLogin(email) {
  const e = String(email ?? '');
  const suffix = '@' + NAME_DOMAIN;
  return e.toLowerCase().endsWith(suffix) ? e.slice(0, -suffix.length) : e;
}
