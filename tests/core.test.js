import test from 'node:test';
import assert from 'node:assert/strict';
import { create, steer, tick, boost } from '../src/core/run.js';
import { nodes, distance } from '../src/core/roads.js';
import { predict } from '../src/core/patrol.js';
import { route, turnKey } from '../src/ui/hud.js';
const step = (s, n = 1) => {
  for (let i = 0; i < n; i++) tick(s, 1 / 120);
};

test('connected road graph and exactly four eastbound bridges', () => {
  for (const n of nodes) {
    assert.ok(distance[n.id].every(Number.isFinite));
    n.roads.forEach((m, d) => assert.equal(m.roads[(d + 2) % 4], n));
  }
  assert.equal(nodes.filter((n) => n.id % 7 === 4 && n.roads[0]).length, 4);
});
function completeRoute(s) {
  for (let i = 0; i < 10801 && s.status === 'playing'; i++) {
    const path = route(s);
    if (path.length > 1) steer(s, path[0].roads.indexOf(path[1]));
    if (s.cops.some((c) => Math.hypot(s.p.x - c.x, s.p.y - c.y) < 85)) boost(s);
    step(s);
  }
  assert.equal(s.score, 5);
  assert.equal(s.status, 'won');
  const result = s.elapsed;
  step(s, 30);
  assert.equal(s.elapsed, result);
}
test('all five beacons are reachable under live pursuit', () => {
  completeRoute(create());
});
for (const rain of [true, false]) {
  test(`five guided deliveries in ${rain ? 'rain' : 'dry weather'} with patrols and city traffic`, () => {
    const s = create(false, { rain, city: true });
    completeRoute(s);
    assert.equal(s.fleet.length, 10);
    assert.equal(s.cops.length, 3);
    assert.ok(s.hp > 0 && s.time > 0);
    assert.equal(s.events.filter(event => event === 'drop').length, 5);
  });
}
test('interceptor prediction responds to prior choices and resets per run', () => {
  const s = create();
  step(s);
  const prior = predict(s);
  s.history[15][3] = 3;
  assert.notEqual(predict(s), prior);
  assert.ok(s.prediction);
  assert.equal(create().history[15][3], 0);
});
test('charge, temporary protection and a fatal collision', () => {
  const s = create();
  s.hp = 1;
  s.cops[0] = { ...s.p };
  boost(s);
  step(s);
  assert.equal(s.hp, 1);
  assert.ok(s.charge < 0.01);
  assert.ok(Math.hypot(s.p.x - s.cops[0].x, s.p.y - s.cops[0].y) > 18);
  s.boost = 0;
  step(s);
  assert.equal(s.hp, 1); // the first contact has already been resolved
  s.cops[0] = { ...s.p, x: s.p.x + 40, heading: Math.PI, d: 2, node: nodes[15], dest: nodes[14] };
  step(s);
  assert.equal(s.status, 'lost');
});
test('timeout and brake', () => {
  const s = create();
  step(s, 75);
  assert.ok(s.speed > 100);
  s.brake = true;
  step(s, 90);
  assert.equal(s.speed, 0);
  s.time = 0.001;
  step(s);
  assert.equal(s.status, 'lost');
});
test('reverse mid-edge, then queue a valid turn', () => {
  const s = create();
  step(s, 23);
  steer(s, 2);
  steer(s, 1);
  step(s, 40);
  assert.equal(s.p.x, 80);
  assert.ok(s.p.y > nodes[14].y);
});
test('chase inputs are relative and map inputs are absolute', () => {
  for (let d = 0; d < 4; d++) {
    assert.equal(turnKey(3, d, true), d);
    assert.equal(turnKey(0, d, true), (d + 1) % 4);
    assert.equal(turnKey(2, d, false), 2);
  }
});
