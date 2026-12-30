import test from 'node:test';
import assert from 'node:assert/strict';
import { create, tick, boost } from '../src/core/run.js';
import { nodes } from '../src/core/roads.js';
import { cameraClearance } from '../src/core/drive.js';
import { asphalt } from '../src/render/materials.js';
import { Exhaust } from '../src/render/particles.js';
const advance = (s, n) => {
  for (let i = 0; i < n; i++) tick(s, 1 / 120);
};

test('free drive waits for throttle, tracks wheels and records the first delivery', () => {
  const s = create(true);
  advance(s, 20);
  assert.equal(s.speed, 0);
  s.input[3] = true;
  advance(s, 380);
  assert.ok(s.wheel > 0);
  assert.equal(s.score, 1);
  assert.equal(s.history[14][0], 1);
  assert.equal(s.history[15][0], 1);
});
test('handbrake trades traction for yaw and lateral slip', () => {
  const run = (brake) => {
    const s = create(true);
    s.input[3] = true;
    advance(s, 110);
    s.input[0] = true;
    s.brake = brake;
    advance(s, 22);
    return s;
  };
  const drift = run(true),
    regular = run(false);
  assert.ok(drift.slip > 0.14 && drift.slip > regular.slip);
  assert.ok(drift.p.heading > regular.p.heading);
});
test('a missing bridge stops a boosted car and allows a reverse', () => {
  const s = create(true);
  Object.assign(s.p, { node: nodes[11], x: nodes[11].x, y: nodes[11].y });
  s.input[3] = true;
  boost(s);
  advance(s, 110);
  assert.equal(s.p.x, nodes[11].x + 22);
  s.input[3] = false;
  s.input[1] = true;
  advance(s, 120);
  assert.ok(s.p.x < nodes[11].x);
});
test('camera keeps its distance over water and retracts near buildings', () => {
  assert.equal(cameraClearance(10, 55.75, 1, 0, 7), 7);
  assert.ok(cameraClearance(20, 55.75, 0, 1, 7) < 5);
});
test('asphalt normals are deterministic and the height field varies', () => {
  const map = asphalt(64);
  assert.deepEqual(map, asphalt(64));
  const height = map.filter((_, i) => i % 4 === 3);
  assert.ok(Math.max(...height) - Math.min(...height) > 40);
});
test('boost particles stay bounded and expire after the throttle closes', () => {
  const s = create(true),
    pool = new Exhaust();
  boost(s);
  for (let i = 0; i < 100; i++) {
    const count = pool.update(s, i / 60, [0, 0, 0], false);
    assert.ok(count > 0 && count <= 160);
  }
  s.boost = 0;
  for (let i = 100; i < 160; i++) pool.update(s, i / 60, [0, 0, 0], false);
  assert.equal(pool.update(s, 3, [0, 0, 0], false), 0);
});
