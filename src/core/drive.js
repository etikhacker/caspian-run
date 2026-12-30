import { nodes, SCALE } from './roads.js';

// Road rectangles overlap at junctions. Keep a car-width clearance at the outer curbs.
const edges = [];
for (const a of nodes)
  a.roads.forEach((b, d) => {
    if (d < 2) edges.push({ a, b, d });
  });
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
function project(x, y, pad) {
  let best = Infinity,
    road,
    px,
    py;
  for (const e of edges) {
    const u = clamp(x, e.a.x - pad, e.b.x + pad),
      v = clamp(y, e.a.y - pad, e.b.y + pad);
    const cost = (x - u) ** 2 + (y - v) ** 2;
    if (cost < best) {
      best = cost;
      road = e;
      px = u;
      py = v;
      if (cost === 0) break;
    }
  }
  return { road, px, py, error: best };
}

// Raise the chase camera when reversing into an alley or rotating beside a wall.
export function cameraClearance(x, z, fx, fz, length) {
  for (let r = 0.5; r < length; r += 0.25) {
    const u = (x - r * fx) / SCALE,
      v = (z - r * fz) / SCALE;
    if (u < nodes[0].x || v < nodes[0].y || u > nodes.at(-1).x || v > nodes.at(-1).y) continue;
    if (u > nodes[4].x && u < nodes[5].x) continue;
    if (project(u, v, 0).error > 31 * 31) return r;
  }
  return length;
}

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
  side *= Math.exp(-(s.brake ? 2.4 : 16) * dt);
  s.slip = Math.abs(side) / Math.max(7, Math.abs(forward));
  const steer = Number(right) - Number(left);
  const rate =
    ((s.brake ? 4.3 : 2.8) * clamp(forward / 5, -1, 1)) / (1 + 0.019 * Math.abs(forward));
  p.heading += steer * rate * dt;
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
