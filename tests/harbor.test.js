import test from 'node:test';
import assert from 'node:assert/strict';
import { advancePatrol } from '../src/core/patrol.js';
import { nodes, project } from '../src/core/roads.js';
import { movePatrol } from '../src/core/contact.js';
import { create } from '../src/core/run.js';
import { waterMesh, launch, west, east, bridges } from '../src/render/channel.js';

for (const sign of [-1, 1]) {
  test('patrol follows a tangent bend with steering and speed recovery ' + sign, () => {
    const s = create(true);
    const c = s.cops[0];
    const start = nodes[15], center = nodes[16];
    s.p.node = nodes[16 + 7 * sign];
    Object.assign(c, { node: start, x: start.x, y: start.y, heading: 0, d: 0 });
    let sawBend = false;
    for (let i = 0; i < 352; i++) {
      movePatrol(s, c, 110, 1/120, 0);
      const dx = c.x - c.previous.x, dy = c.y - c.previous.y;
      const angle = Math.atan2(dy, dx);
      assert.ok(Math.hypot(dx, dy) <= 110/120 + 1e-6);
      assert.ok(Math.abs(angle - c.heading) < 0.012);
      assert.ok(Math.abs(c.heading - c.previous.heading) < 0.02);
      assert.equal(project(c.x, c.y, 22).error, 0);
      if (sign * c.heading > 0.65 && sign * c.heading < 0.87) {
        assert.ok(c.x < center.x && sign * (c.y - center.y) > 0);
        assert.ok(c.front * sign > 0.30 && c.roll * sign > 0);
        assert.ok(c.pace < 100);
        sawBend = true;
      }
    }
    assert.ok(sawBend);
    assert.equal(c.node, center);
    assert.equal(c.d, sign === 1 ? 1 : 3);
    assert.ok(Math.abs(c.front) < .001 && c.pace > 105);
    assert.equal(s.score, 0);
    assert.ok(s.history.flat().every(n => !n));
  });
}

test('patrol paths stay on the road without snapping at heading wrap or doubling back', () => {
  const s = create(true);
  for (let k = 0; k < 2; k++) {
    const c = s.cops[k];
    for (let i = 0; i < 4800; i++) {
      if (i % 90 === 0) s.p.node = nodes[(i / 90 * 11) % 49];
      const { heading, x, y } = c;
      advancePatrol(s, c, 145, 1/120, k);
      assert.ok(Math.abs(c.heading - heading) < .025);
      assert.ok(Math.hypot(c.x-x, c.y-y) <= 145/120 + 1e-6);
      assert.equal(project(c.x, c.y, 22).error, 0);
      assert.notEqual(c.dest, c.prev);
    }
  }
});

test('channel has a dense wave surface between banks, with only four crossings', () => {
  const mesh = waterMesh().data;
  assert.ok(mesh.every(Number.isFinite) && launch().data.every(Number.isFinite));
  const levels = new Set();
  for (let i = 0; i < mesh.length; i += 10) {
    if (mesh[i] === (west+east)/2 && mesh[i+2] >= 10 && mesh[i+2] <= 139) {
      assert.equal(mesh[i+9], 2);
      levels.add(mesh[i+2]);
    }
  }
  assert.equal(levels.size, 259);
  assert.deepEqual(nodes.filter(n => n.id%7===4 && n.roads[0]).map(n=>n.y/8), bridges);
});
