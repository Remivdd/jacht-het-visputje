import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEXT } from '../../js/texts.js';

const asStrings = (value) => {
  if (typeof value === 'function') {
    // Text functions take a number or an error; try both kinds of argument.
    const results = [];
    for (const arg of [1, 1.25, { code: 'permission-denied' }, new Error('x')]) {
      try { results.push(String(value(arg))); } catch { /* not this kind of argument */ }
    }
    return results;
  }
  if (value && typeof value === 'object') return Object.values(value);
  return [value];
};

test('NFR_05_texts_HaveNoDashesAsPunctuation', () => {
  // House style: no em dash or en dash in Dutch sentences.
  for (const [key, value] of Object.entries(TEXT)) {
    for (const s of asStrings(value)) {
      assert.ok(!/[–—]/.test(s), key + ': ' + s);
    }
  }
});

test('L8_texts_DistanceUsesADecimalComma', () => {
  assert.match(TEXT.geoOutside(3.44), /3,4 km/);
  assert.match(TEXT.geoOutside(12), /12,0 km/);
});

test('SYN_03_texts_SaveFailedSaysWhenAccessIsRefused', () => {
  assert.match(TEXT.saveFailed({ code: 'permission-denied' }), /geen toegang/i);
  assert.doesNotMatch(TEXT.saveFailed(new Error('network')), /geen toegang/i);
});
