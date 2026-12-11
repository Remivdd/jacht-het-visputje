import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAME_DOMAIN, isUserName, signInAddress, shownLogin } from '../../js/login-name.js';

test('AUTH_06_loginName_ANameSignsInOnTheProjectDomain', () => {
  assert.equal(NAME_DOMAIN, 'jacht-visputje.firebaseapp.com');
  assert.equal(signInAddress('jacht_visput'), 'jacht_visput@jacht-visputje.firebaseapp.com');
  assert.equal(signInAddress('  Jacht_Visput '), 'jacht_visput@jacht-visputje.firebaseapp.com');
  assert.equal(signInAddress('jan.peeters'), 'jan.peeters@jacht-visputje.firebaseapp.com');
  // An e-mail address stays as it is.
  assert.equal(signInAddress(' iemand@example.be '), 'iemand@example.be');
  // Anything else goes to Firebase as typed, which refuses it.
  assert.equal(signInAddress('jacht visput'), 'jacht visput');
  assert.equal(signInAddress(''), '');
  for (const ok of ['jacht_visput', 'ab', 'a-b.c_9']) assert.equal(isUserName(ok), true, ok);
  for (const wrong of ['a', '_jacht', 'x@y.be', 'met spatie', '', 'é', 'a'.repeat(41)]) assert.equal(isUserName(wrong), false, wrong);
});

test('AUTH_06_loginName_ANameAccountIsShownByItsName', () => {
  assert.equal(shownLogin('jacht_visput@jacht-visputje.firebaseapp.com'), 'jacht_visput');
  assert.equal(shownLogin('iemand@example.be'), 'iemand@example.be');
  assert.equal(shownLogin(null), '');
});
