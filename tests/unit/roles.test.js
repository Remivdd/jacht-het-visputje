import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canEdit, isKnownRole, accountView } from '../../js/roles.js';
import { TEXT } from '../../js/texts.js';

const signedIn = { authReady: true, user: { uid: 'u1' }, member: { role: 'lid' }, memberError: null };

test('AUTH_05_canEdit_OnlyBewerkerAndBeheerder', () => {
  assert.equal(canEdit('lid'), false);
  assert.equal(canEdit('bewerker'), true);
  assert.equal(canEdit('beheerder'), true);
  assert.equal(canEdit(undefined), false);
  assert.equal(canEdit('Beheerder'), false);
  assert.equal(isKnownRole('admin'), false);
});

test('AUTH_04_accountView_SignInWhenNobodyIsSignedIn', () => {
  assert.equal(accountView({ ...signedIn, authReady: false }), 'checking');
  assert.equal(accountView({ ...signedIn, user: null }), 'signIn');
});

test('AUTH_04_accountView_WaitsForTheMembership', () => {
  assert.equal(accountView({ ...signedIn, member: undefined }), 'checking');
  assert.equal(accountView(signedIn), 'ready');
});

test('AUTH_04_accountView_AccountWithoutMembershipIsNotActivated', () => {
  assert.equal(accountView({ ...signedIn, member: null }), 'notActivated');
  assert.equal(accountView({ ...signedIn, member: { role: 'gast' } }), 'notActivated');
});

test('SYN_03_accountView_RefusedMembershipSaysNoAccess', () => {
  assert.equal(accountView({ ...signedIn, memberError: 'permission-denied' }), 'denied');
  assert.equal(accountView({ ...signedIn, memberError: 'unavailable' }), 'error');
});

test('AUTH_04_texts_SignInErrorsAreExplained', () => {
  for (const code of ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email']) {
    assert.match(TEXT.authError(code), /klopt niet/, code);
  }
  assert.match(TEXT.authError('auth/network-request-failed'), /verbinding/i);
  assert.match(TEXT.authError('auth/too-many-requests'), /pogingen/);
  assert.match(TEXT.authError('auth/something-new'), /mislukt/);
  for (const view of ['checking', 'notActivated', 'denied', 'error']) {
    assert.equal(typeof TEXT.account[view], 'string', view);
  }
  for (const role of ['lid', 'bewerker', 'beheerder']) assert.equal(typeof TEXT.roleLabel[role], 'string');
});
