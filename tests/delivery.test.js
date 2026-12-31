import test from 'node:test';
import assert from 'node:assert/strict';
import { create, boost, tick } from '../src/core/run.js';
import { nodes, SCALE } from '../src/core/roads.js';

// Follow waypoints with keyboard inputs only. Different approach speeds and
// bridge choices exercise the moving opponents on both road surfaces.
for (const [rain, speed, ids] of [
  [true, 15, [14, 18, 4, 5, 47, 42, 7, 9, 30, 34]],
  [false, 18, [14, 19, 5, 4, 46, 42, 7, 8, 29, 34]],
]) {
  test(`free steering delivers all five packages in ${rain ? 'rain' : 'dry weather'}`, () => {
    const s = create(true, { rain, city: true });
    const path = ids.map(i => nodes[i]);
    let j = 1;
    for (let i = 0; i < 90 * 120 && s.status === 'playing'; i++) {
      const { p } = s;
      const a = path[j - 1], b = path[j], c = path[j + 1] ?? b;
      const x = Math.sign(b.x - a.x), y = Math.sign(b.y - a.y);
      const left = x * (b.x - p.x) + y * (b.y - p.y);
      const before = Math.max(0, left - 50), after = Math.max(0, 50 - left);
      const tx = b.x - x * before + Math.sign(c.x - b.x) * after;
      const ty = b.y - y * before + Math.sign(c.y - b.y) * after;
      const error = Math.atan2(ty - p.y, tx - p.x) - p.heading;
      const angle = Math.atan2(Math.sin(error), Math.cos(error)) - s.yawRate * 0.13;
      const target = Math.min(speed, Math.sqrt(49 + Math.max(0, left - 45) * 2.5));
      const v = s.speed * SCALE;
      s.input = [angle > 0.04, v > target + 1, angle < -0.04, v < target];
      if (left < 8 && j < path.length - 1) j++;
      if (left > 75 && s.cops.some(car => Math.hypot(p.x - car.x, p.y - car.y) < 65)) boost(s);
      tick(s, 1 / 120);
    }
    assert.equal(s.status, 'won');
    assert.equal(s.score, 5);
    assert.ok(s.hp > 0 && s.time > 0);
  });
}
