import test from 'node:test';
import assert from 'node:assert/strict';
import { create, tick, steer } from '../src/core/run.js';
import { sample, follow } from '../src/core/handling.js';
import { nodes } from '../src/core/roads.js';

function step(s, n = 1) {
  for (let i = 0; i < n; i++) tick(s, 1 / 120);
}

test('a tap ramps up, centers quickly and does not change yaw in one step', () => {
  const s = create(true);
  s.input[3] = true;
  step(s, 130);
  s.input[0] = true;
  step(s);
  assert.ok(s.yawRate > 0 && s.yawRate < 0.15);
  step(s, 8);
  const held = s.yawRate;
  assert.ok(held > 0.5 && s.steering < 0.7);
  s.input[0] = false;
  step(s);
  assert.ok(s.yawRate > held * 0.8);
  step(s, 30);
  assert.ok(s.yawRate < 0.05 && s.steering < 0.01);
});

test('right and left turns mirror each other without hitting the first corner', () => {
  for (const sign of [-1, 1]) {
    const s = create(true);
    s.input[3] = true;
    step(s, 175);
    const dir = sign > 0 ? 0 : 2;
    for (let k = 0; k < 210; k++) {
      s.input[dir] = s.p.heading * sign < 1.42;
      step(s);
      assert.equal(s.impact, 0);
      if (k === 40) {
        assert.ok(s.cameraYaw * sign > 0 && s.cameraYaw * sign < s.p.heading * sign);
        assert.ok(s.frontAngle * sign > 0);
      }
    }
    assert.ok(Math.abs(s.p.heading * sign - Math.PI / 2) < 0.06);
    assert.ok(Math.abs(s.p.x - nodes[15].x) < 12);
    assert.ok((s.p.y - nodes[15].y) * sign > 152);
  }
});

test('steering can countersteer quickly and reverses correctly in reverse gear', () => {
  const s = create(true);
  s.input[3] = true;
  step(s, 100);
  s.input[0] = true;
  step(s, 18);
  s.input[0] = false;
  s.input[2] = true;
  step(s, 15);
  assert.ok(s.yawRate < 0);
  const r = create(true);
  Object.assign(r.p, { x: nodes[15].x, node: nodes[15] });
  r.input[1] = true;
  r.input[0] = true;
  step(r, 30);
  assert.ok(r.p.heading < 0 && r.frontAngle > 0);
});

test('assisted mode follows a continuous bend and records the exit once', () => {
  const s = create();
  step(s, 40);
  steer(s, 1);
  let diagonal = false;
  for (let i = 0; i < 210; i++) {
    const h = s.p.heading;
    step(s);
    assert.ok(Math.abs(s.p.heading - h) < 0.04);
    if (s.p.heading > 0.6 && s.p.heading < 0.95) {
      diagonal = true;
      assert.ok(s.p.x < nodes[15].x && s.p.y > nodes[15].y);
    }
  }
  assert.ok(diagonal);
  assert.equal(s.history[15][1], 1);
  assert.equal(s.p.x, nodes[15].x);
  assert.ok(Math.abs(s.p.heading - Math.PI / 2) < 1e-6);
});

test('camera zoom and sub-frame sampling stay continuous', () => {
  const s = create(true);
  s.input[3] = true;
  step(s, 30);
  const a = sample(s, 0),
    b = sample(s, 0.5),
    c = sample(s, 1);
  assert.ok(a.x < b.x && b.x < c.x);
  assert.equal(b.x, (a.x + c.x) / 2);
  s.p.x = 20 * 8;
  s.p.heading = s.cameraYaw = Math.PI / 2;
  for (let i = 0; i < 110; i++) {
    const prev = s.arm;
    follow(s, 1 / 120);
    assert.ok(Math.abs(s.arm - prev) <= 0.101);
  }
  assert.ok(s.arm < 5 && s.arm >= 4.45);
});
