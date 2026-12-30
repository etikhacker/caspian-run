import test from 'node:test';
import assert from 'node:assert/strict';
import { create, tick, boost } from '../src/core/run.js';
import { Skids } from '../src/render/skids.js';
import { harbor } from '../src/render/port.js';

const steps = (s, n) => {
  for (let i = 0; i < n; i++) tick(s, 1 / 120);
};

for (const sign of [-1, 1]) {
  test('drift through the first junction and recover, direction ' + sign, () => {
    const s = create(true);
    const dir = sign > 0 ? 0 : 2;
    s.input[3] = true;
    steps(s, 175);
    const spin = s.p.spin;
    s.input[dir] = s.brake = true;
    steps(s, 51);
    assert.equal(s.drifting, true);
    assert.ok(-sign * s.slipAngle > 0.45);
    assert.deepEqual(s.p.spin.slice(0, 2), spin.slice(0, 2));
    assert.ok(s.p.spin[2] > spin[2]);
    s.brake = false;
    steps(s, 20);
    assert.ok(s.p.spin[0] > spin[0]);
    s.input[dir] = false;
    steps(s, 59);
    assert.ok(Math.abs(s.p.x / 8 - 35) < 1);
    assert.ok(Math.abs(s.p.heading * sign - Math.PI / 2) < 0.06);
    assert.ok(Math.abs(s.slipAngle) < 0.04 && !s.drifting);
    assert.ok(s.speed * 0.45 > 55);
    assert.equal(s.impact, 0);
  });
}

test('straight handbrake stops the car, cancels nitro and holds against throttle', () => {
  const s = create(true);
  s.input[3] = true;
  steps(s, 80);
  boost(s);
  s.brake = true;
  steps(s, 120);
  assert.equal(s.boost, 0);
  assert.equal(s.speed, 0);
  assert.equal(s.skid, 0);
  assert.equal(s.drifting, false);
  s.brake = false;
  steps(s, 10);
  assert.ok(s.speed > 0);
});

test('skids are bounded, disconnected on release and cleared on restart', () => {
  const pool = new Skids();
  const s = create(true);
  s.skid = 1;
  for (let i = 0; i < 900; i++) pool.update(s, s.p, i, 8, false);
  assert.equal(pool.count, pool.data.length);
  s.skid = 0;
  pool.update(s, s.p, 900, 8, false);
  s.skid = 1;
  assert.equal(pool.update(s, s.p, 901, 8, false), false);
  pool.update(create(true), s.p, 0, 0, false);
  assert.equal(pool.count, 0);
});

test('all Blender blocks use repeated, finite triangle meshes with valid normals', () => {
  const { buildings } = harbor();
  assert.equal(Object.keys(buildings).length, 3);
  for (const { mesh, instances } of Object.values(buildings)) {
    assert.ok(instances.length >= 8 && instances.length % 4 === 0);
    assert.ok(mesh.data.every(Number.isFinite) && mesh.data.length % 30 === 0);
    for (let i = 3; i < mesh.data.length; i += 30)
      assert.ok(Math.abs(Math.hypot(...mesh.data.slice(i, i + 3)) - 1) < 0.001);
  }
});
