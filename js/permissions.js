// Edit rights of the signed-in member in the app (AUTH-05). The database rules enforce
// the same; this only keeps the screen from offering what would be refused.
import { state } from './state.js';
import { TEXT } from './texts.js';
import { toast } from './toast.js';
import { canEdit } from './roles.js';

export function mayEdit() {
  return canEdit(state.role);
}

/** Runs `then` for a bewerker or beheerder, otherwise explains why not. */
export function requireEdit(then) {
  if (mayEdit()) then();
  else toast(TEXT.noEditRight, 4000);
}
