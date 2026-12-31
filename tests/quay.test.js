import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import fleet from '../assets/coupe.js';
import blocks from '../src/render/blocks.js';
import { nodes, position } from '../src/core/roads.js';

test('separate coupe, patrol SUV and civilian bodies retain their profiles and lamps', () => {
  const height = parts => Math.max(...parts.flatMap(([, , p]) => p.map(v => v[1])));
  assert.ok(height(fleet.GT) < 1500);
  assert.ok(height(fleet.Unit) > 1900);
  for (const flag of [5, 6]) {
    assert.ok(fleet.Unit.some(([, f, p]) => f === flag && p.some(v => v[1] > 1900) && p.some(v => v[1] < 800)));
    assert.ok(!fleet.GT.some(([, f]) => f === flag));
  }
  const night = JSON.parse(gunzipSync(readFileSync(new URL('../Unity/Models/night.mesh.gz', import.meta.url))));
  const roofs = ['Taxi','Wagon','Sedan'].map(k => height(night[k]));
  assert.ok(roofs[0] > roofs[1] && roofs[1] > roofs[2]);
});

test('exported asphalt fits every junction and spans the canal only on connected roads', () => {
  const paving = blocks.terminal.filter(([, f]) => f === 7).flatMap(([, , v, faces]) =>
    faces.map(face => face.map(i => v[i])));
  const covered = (x,z) => paving.some(poly => {
    const xs = poly.map(p => p[0]/1000), zs = poly.map(p => p[2]/1000);
    return x >= Math.min(...xs) && x <= Math.max(...xs) && z >= Math.min(...zs) && z <= Math.max(...zs);
  });
  for (const n of nodes) {
    const [x,,z] = position(n);
    assert.ok(covered(x,z), 'junction ' + n.id);
    if (n.id % 7 === 4) assert.equal(covered(x+12.5,z), Boolean(n.roads[0]), 'canal at ' + z);
    for (const to of n.roads.slice(0,2)) {
      if (!to) continue;
      const [u,,v] = position(to);
      assert.ok(covered((x+u)/2,(z+v)/2));
    }
  }
  assert.equal(blocks.lights.length, 30);
});
