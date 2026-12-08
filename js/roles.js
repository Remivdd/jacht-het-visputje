// Roles from members/{uid} (AUTH-05) and what the account part of the screen shows.
// Pure: no DOM, no Firebase. The database rules enforce the same (firestore.rules).

export const ROLES = ['lid', 'bewerker', 'beheerder'];

export function isKnownRole(role) {
  return ROLES.includes(role);
}

/** Counting, pins and drawings: bewerker and beheerder. Notes: every member. */
export function canEdit(role) {
  return role === 'bewerker' || role === 'beheerder';
}

/**
 * @param {object} s
 * @param {boolean} s.authReady   Firebase Auth has said whether someone is signed in
 * @param {object|null} s.user    the signed-in user
 * @param {object|null|undefined} s.member  members/{uid}: undefined while loading, null if missing
 * @param {string|null} s.memberError  Firestore error code while reading the membership
 * @returns {'checking'|'signIn'|'notActivated'|'denied'|'error'|'ready'}
 */
export function accountView({ authReady, user, member, memberError }) {
  if (!authReady) return 'checking';
  if (!user) return 'signIn';
  if (memberError === 'permission-denied') return 'denied';
  if (memberError) return 'error';
  if (member === undefined) return 'checking';
  if (!member || !isKnownRole(member.role)) return 'notActivated';
  return 'ready';
}
