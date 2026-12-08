import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);

test('NFR_04_firebase_AppAndTestsUseTheSameSdkVersion', () => {
  // The app loads the SDK from the CDN; the browser tests serve the npm package instead.
  // Both must be the same version, or the tests check something else than what runs.
  const source = readFileSync(new URL('js/firebase.js', root), 'utf8');
  const versions = new Set([...source.matchAll(/firebasejs\/([\d.]+)\//g)].map((m) => m[1]));
  const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
  assert.deepEqual([...versions], [pkg.devDependencies.firebase]);
});
