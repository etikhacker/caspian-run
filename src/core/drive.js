import { roadGrip } from './traffic.js';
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
  // A locked rear axle cancels nitro. With steering and throttle the front
  // axle keeps pulling. Straight handbraking can bring the car to a full stop.
  if (s.brake) s.boost = 0;
  const corner = s.brake && (right !== left || s.drifting) && forward > 4;
  const target = corner ? Math.min(1, (forward - 4) / 5) : 0;
  s.slide += (target - s.slide) * -Math.expm1(-dt / (corner ? 0.045 : 0.24));
  const traction=roadGrip(s.wetness??0,forward);
  const accel = traction*(s.boost > 0 ? 39 : throttle * (braking ? 25 : 14));
  if (s.brake) {
    const loss = traction*(corner ? 8.5 : 22);
    forward = Math.sign(forward) * Math.max(0, Math.abs(forward) - loss * dt);
  }
  forward = clamp(forward + (s.brake && !corner ? 0 : accel * dt), -8, 39);
  const drag = s.brake ? 0.22 : throttle || s.boost > 0 ? 0.07 : 0.62;
  forward *= Math.exp(-drag * dt);
  if (s.boost <= 0) forward = Math.min(forward, 23 + Math.max(0, forward - 23) * Math.exp(-3 * dt));
  if (!throttle && s.boost <= 0 && Math.abs(forward) < 0.1) forward = 0;
  // Preserve sideways momentum during a slide, recover grip progressively.
  const counter = (Number(right) - Number(left)) * side > 0;
  const grip = 18 - (counter ? 12 : 15.8) * s.slide;
  side *= Math.exp(-grip * traction * dt);
  turnCar(s, forward, dt, traction);
  // Scrub speed progressively in tight corners so a held turn can follow a narrow street.
  forward *= Math.exp(-(0.135 - 0.107 * s.slide) * s.yawRate ** 2 * dt);
  // Redirect part of the remaining momentum with the front tires. Limit
  // sideslip so a sustained handbrake turn does not spin into reverse.
  const velocity = Math.hypot(forward, side);
  let course = Math.atan2(side, forward) - s.yawRate * dt;
  if (s.slide > 0.001 && forward > 0) {
    course = clamp(course, -0.85, 0.85);
    course *= 1 - s.slide * -Math.expm1(-dt * 1.9);
  }
  s.vx = velocity * Math.cos(p.heading + course);
  s.vy = velocity * Math.sin(p.heading + course);
  const x = p.x + (s.vx * dt) / SCALE,
    y = p.y + (s.vy * dt) / SCALE;
  const { px, py } = project(x, y, 22);
  if ((x !== px && Math.abs(s.vx) > 5) || (y !== py && Math.abs(s.vy) > 5)) s.impact = 0.13;
  if (x !== px) s.vx = 0;
  if (y !== py) s.vy = 0;
  p.x = px;
  p.y = py;
  s.speed = Math.hypot(s.vx, s.vy) / SCALE;

  const longitudinal = s.vx * Math.cos(p.heading) + s.vy * Math.sin(p.heading);
  const lateral = s.vy * Math.cos(p.heading) - s.vx * Math.sin(p.heading);
  s.slip = Math.abs(lateral) / Math.max(7, Math.abs(longitudinal));
  s.slipAngle = Math.atan2(lateral, Math.max(0.1, Math.abs(longitudinal)));
  s.drifting = longitudinal > 3 && s.slide > 0.06 &&
    Math.abs(s.slipAngle) > (s.drifting ? 0.14 : 0.21);
  s.skid = s.drifting ? Math.min(1, s.slip * 1.7) :
    s.brake && velocity > 4 ? 0.42 : 0;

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
