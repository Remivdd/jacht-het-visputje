import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEXT } from '../../js/texts.js';

const asStrings = (value) => (typeof value === 'function' ? [value(1), value(1.25)] : [value]);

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
