import test from 'node:test';
import assert from 'node:assert/strict';
import { boost, create, tick } from '../src/core/run.js';
import { contact, resolveContacts } from '../src/core/contact.js';
import { nodes, SCALE } from '../src/core/roads.js';
import { wheels, interpolateSpin, RADIUS } from '../src/core/wheels.js';
import { vehicle } from '../src/render/geometry.js';

function separated(s) {
  const cars = [s.p, ...s.cops];
  for (const [i, a] of cars.entries())
    for (const b of cars.slice(i + 1)) assert.equal(contact(a, b), null);
}

test('car footprints follow the bumper and sides as the vehicle turns', () => {
  const a = { x: 400, y: 446, heading: 0 };
  const b = { ...a, y: 466 };
  assert.equal(contact(a, b), null);
  b.heading = Math.PI / 2;
  assert.ok(contact(a, b));
  b.y = 446;
  b.x = 440;
  assert.equal(contact(a, b), null);
  b.x = 428;
  assert.ok(contact(a, b));
});

for (const mode of ['normal', 'nitro', 'protected'])
  test('head-on contact keeps cars solid during ' + mode, () => {
    const s = create(true);
    s.goals = [20];
    s.p.x = 490;
    s.vx = 20;
    s.input[3] = true;
    const c = s.cops[0];
    Object.assign(c, { node: nodes[17], dest: nodes[16], d: 2, heading: Math.PI, x: 560, y: 446 });
    if (mode === 'nitro') boost(s);
    if (mode === 'protected') s.protect = 2;
    let impact = false;
    for (let i = 0; i < 150; i++) {
      const speed = s.vx;
      tick(s, 1 / 120);
      separated(s);
      if (!impact && c.yieldTime > 0) {
        assert.ok(s.p.x < c.x && s.vx < speed);
        impact = true;
      }
      if (s.p.x >= c.x) assert.ok(Math.abs(c.y - s.p.y) >= 2.34 / SCALE);
    }
    assert.ok(impact);
    assert.equal(s.hp, mode === 'normal' ? 2 : 3);
    assert.equal(s.events.filter((e) => e === 'hit').length, 3 - s.hp);
  });

test('patrols separate from each other and a third car without leaving the player pinned', () => {
  const s = create(true);
  const [a, b] = s.cops;
  Object.assign(a, { x: 400, y: 446, heading: 0 });
  Object.assign(b, { x: 400, y: 446, heading: 0 });
  assert.equal(resolveContacts(s), false);
  separated(s);
  Object.assign(s.p, { x: 398, y: 446, heading: Math.PI / 6 });
  assert.equal(resolveContacts(s), true);
  separated(s);
});

test('curb at a junction does not pin a patrol through a guided car', () => {
  const s = create();
  Object.assign(s.p, { x: 1080, y: 441.34, heading: Math.PI / 2 });
  Object.assign(s.cops[0], { x: 1054.35, y: 468, heading: 0 });
  assert.ok(resolveContacts(s));
  separated(s);
  assert.equal(s.p.x, 1080);
  assert.equal(s.p.y, 441.34);
});

test('all four tires roll by distance, reverse, and stop while parked', () => {
  const start = { x: 0, y: 0, heading: 0, spin: [0, 0, 0, 0] };
  const end = { ...start, x: RADIUS / SCALE };
  wheels(end, start);
  assert.deepEqual(end.spin, [1, 1, 1, 1]);
  assert.deepEqual(interpolateSpin(end, start, 0.5), [0.5, 0.5, 0.5, 0.5]);
  const parked = { ...end };
  wheels(parked, end);
  assert.deepEqual(parked.spin, end.spin);
  const back = { ...start };
  wheels(back, parked);
  assert.deepEqual(back.spin, start.spin);
});

test('rear wheels follow different arcs on a turn and all wheels have visible rim markers', () => {
  const s = create(true);
  s.input[0] = s.input[3] = true;
  for (let i = 0; i < 52; i++) tick(s, 1 / 120);
  const [left, right, front] = s.p.spin;
  assert.ok(left > right && right > 0);
  assert.notEqual(left, front);
  assert.ok(s.rearAngle < 0 && s.frontAngle > 0);
  for (const police of [false, true]) {
    const { data } = vehicle(police);
    const markers = new Set();
    for (let i = 0; i < data.length; i += 10)
      if (data[i + 9] === 9) markers.add(Math.sign(data[i]) * 2 + Math.sign(data[i + 2]));
    assert.equal(markers.size, 4);
  }
});
