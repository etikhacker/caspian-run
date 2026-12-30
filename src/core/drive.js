import { turnCar } from './handling.js';
import { nodes, SCALE, project } from './roads.js';

export { cameraClearance } from './roads.js';
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));

export function drive(s, dt, record) {
  const p = s.p,
    [right, down, left, up] = s.input;
  const fx = Math.cos(p.heading),
    fy = Math.sin(p.heading);
  let forward = s.vx * fx + s.vy * fy,
    side = -s.vx * fy + s.vy * fx;
  const throttle = Number(up) - Number(down);
  const braking = forward * throttle < 0;
  const accel = s.boost > 0 ? 39 : throttle * (braking ? 25 : 14);
  forward = clamp(forward + accel * dt, -8, 39);
  const drag = s.brake ? 1.6 : throttle || s.boost > 0 ? 0.07 : 0.62;
  forward *= Math.exp(-drag * dt);
  if (s.boost <= 0) forward = Math.min(forward, 23 + Math.max(0, forward - 23) * Math.exp(-3 * dt));
  if (!throttle && s.boost <= 0 && Math.abs(forward) < 0.1) forward = 0;
  side *= Math.exp(-(s.brake ? 2.4 : 18) * dt);
  s.slip = Math.abs(side) / Math.max(7, Math.abs(forward));
  turnCar(s, forward, dt);
  // Scrub speed progressively in tight corners so a held turn can follow a narrow street.
  forward *= Math.exp(-0.135 * s.yawRate * s.yawRate * dt);
  s.vx = fx * forward - fy * side;
  s.vy = fy * forward + fx * side;
  const x = p.x + (s.vx * dt) / SCALE,
    y = p.y + (s.vy * dt) / SCALE;
  const { px, py } = project(x, y, 22);
  if ((x !== px && Math.abs(s.vx) > 5) || (y !== py && Math.abs(s.vy) > 5)) s.impact = 0.13;
  if (x !== px) s.vx = 0;
  if (y !== py) s.vy = 0;
  p.x = px;
  p.y = py;
  s.speed = Math.hypot(s.vx, s.vy) / SCALE;
  s.wheel += (Math.sign(forward) * s.speed * SCALE * dt) / 0.391;

  // Convert the physical location back to a directed edge for navigation and AI.
  const { a, b, d } = project(px, py, 0).road;
  const da = Math.hypot(px - a.x, py - a.y),
    db = Math.hypot(px - b.x, py - b.y);
  if (Math.min(da, db) < 33) {
    p.node = da < db ? a : b;
    p.dest = null;
    p.d = ((Math.round((p.heading * 2) / Math.PI) % 4) + 4) % 4;
    s.lastEdge = null;
  } else {
    const along = d ? s.vy : s.vx;
    const reverse = Math.abs(along) < 0.1 ? (d ? fy : fx) < 0 : along < 0;
    p.node = reverse ? b : a;
    p.dest = reverse ? a : b;
    p.d = reverse ? d + 2 : d;
    if (s.lastEdge !== p.node.id * 4 + p.d) {
      record(s, p.node, p.d);
      s.lastEdge = p.node.id * 4 + p.d;
    }
  }
}
