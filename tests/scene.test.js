import test from 'node:test';
import assert from 'node:assert/strict';
import { harbor } from '../src/render/port.js';
import { vehicle, beacon } from '../src/render/geometry.js';
import { view } from '../src/render/scene.js';
import { readFileSync } from 'node:fs';

test('harbor, Blender export, patrol and checkpoint are valid triangle batches', () => {
  for (const batch of [harbor(), vehicle(false), vehicle(true), beacon()]) {
    assert.ok(batch.data.length > 0);
    assert.equal(batch.data.length % 30, 0);
    assert.ok(batch.data.every(Number.isFinite));
  }
});
test('camera has orthogonal unit axes', () => {
  const m = view([4, 5, 6], [0, 1, 0]);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const dot = [0, 3, 6].reduce((sum, k) => sum + m[i + k] * m[j + k], 0);
      assert.ok(Math.abs(dot - Number(i === j)) < 1e-7);
    }
});
test('shipped audio has an MP3 header', () => {
  const buf = readFileSync(new URL('../assets/nitro.mp3', import.meta.url));
  assert.equal(buf.toString('ascii', 0, 3), 'ID3');
  assert.ok(buf.length > 4000);
});
