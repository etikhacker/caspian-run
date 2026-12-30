import { advancePatrol } from './patrol.js';
import { SCALE, project } from './roads.js';

// Half extents enclose the Caspian GT bumpers, fenders and mirrors, in road units.
const length = 2.46 / SCALE;
const width = 1.17 / SCALE;
const diameter2 = 4 * (length * length + width * width);
const skin = 0.16; // 2 cm of clearance at rest

// Separating axis test for two oriented rectangles. The normal points from a to b.
export function contact(a, b, axes = null) {
  const x = b.x - a.x,
    y = b.y - a.y;
  if (x * x + y * y > diameter2) return null;
  const ax = Math.cos(a.heading),
    ay = Math.sin(a.heading);
  const bx = Math.cos(b.heading),
    by = Math.sin(b.heading);
  const cos = Math.abs(ax * bx + ay * by),
    sin = Math.abs(ax * by - ay * bx);
  const long = length * (1 + cos) + width * sin,
    wide = width * (1 + cos) + length * sin;
  let best = Infinity,
    nx = 0,
    ny = 0;
  for (const [u, v, r] of [
    [ax, ay, long],
    [-ay, ax, wide],
    [bx, by, long],
    [-by, bx, wide],
  ]) {
    const d = x * u + y * v,
      depth = r - Math.abs(d);
    if (depth <= 0) return null;
    if (axes) axes.push({ nx: d < 0 ? -u : u, ny: d < 0 ? -v : v, depth });
    if (depth < best) {
      best = depth;
      const sign = d < 0 ? -1 : 1;
      nx = u * sign;
      ny = v * sign;
    }
  }
  return { nx, ny, depth: best };
}

function push(body, nx, ny, amount) {
  if (amount <= 0) return 0;
  const { px, py } = project(body.x + nx * amount, body.y + ny * amount, 22);
  const moved = (px - body.x) * nx + (py - body.y) * ny;
  body.x = px;
  body.y = py;
  return moved;
}

// At a curb the shallowest axis may point straight into a wall. Try the
// remaining face normals and keep the shortest feasible correction.
function unpin(a, b, share) {
  const axes = [];
  if (!contact(a, b, axes)) return;
  for (const { nx, ny, depth } of axes.sort((p, q) => p.depth - q.depth)) {
    const ca = { x: a.x, y: a.y },
      cb = { x: b.x, y: b.y };
    const amount = depth + skin;
    const da = push(ca, -nx, -ny, amount * share);
    const db = push(cb, nx, ny, amount - da);
    if (share > 0 && da + db < depth) push(ca, -nx, -ny, amount - da - db);
    if (!contact({ ...ca, heading: a.heading }, { ...cb, heading: b.heading })) {
      Object.assign(a, ca);
      Object.assign(b, cb);
      return;
    }
  }
}

// Keep routing on the graph. A patrol's physical center may be pushed away
// from its waypoint, and rejoins it at a bounded speed after contact.
export function movePatrol(s, c, speed, dt, k) {
  const x = c.x,
    y = c.y;
  c.previous = { x, y, heading: c.heading, spin: c.spin, front: c.front, roll: c.roll };
  c.x = c.routeX ?? x;
  c.y = c.routeY ?? y;
  c.yieldTime = Math.max(0, (c.yieldTime || 0) - dt);
  const lag = Math.hypot(c.x - x, c.y - y);
  if (!c.yieldTime && lag < 34) advancePatrol(s, c, speed, dt, k);
  const yaw = (c.heading - c.previous.heading) / dt;
  const velocity = (c.pace ?? speed) * SCALE;
  const lock = Math.atan2(2.92 * yaw, velocity);
  c.front += (lock - c.front) * -Math.expm1(-dt / 0.055);
  c.roll += (yaw * velocity * 0.002 - c.roll) * -Math.expm1(-dt / 0.1);
  c.routeX = c.x;
  c.routeY = c.y;
  let tx = c.x - x,
    ty = c.y - y;
  if (c.yieldTime) {
    // Move to one shoulder so opposing cars can get past one another.
    const across = (tx * c.avoidX + ty * c.avoidY) / 21.5 ** 2;
    tx = c.avoidX * (1 + across);
    ty = c.avoidY * (1 + across);
  }
  const t = Math.min(
    1,
    ((c.yieldTime ? 65 : speed * 1.28) * dt) / Math.max(0.001, Math.hypot(tx, ty)),
  );
  const { px, py } = project(x + tx * t, y + ty * t, 22);
  c.x = px;
  c.y = py;
}

function yieldLane(c, other) {
  if (c.yieldTime > 0) return;
  const nx = -Math.sin(c.heading),
    ny = Math.cos(c.heading);
  const side = (c.x - other.x) * nx + (c.y - other.y) * ny < 0 ? -1 : 1;
  c.avoidX = nx * side * 21.5;
  c.avoidY = ny * side * 21.5;
  c.yieldTime = 0.68;
}

// A pileup can squeeze a patrol between a curb and two other cars. Keep
// already separated cars in place and find the nearest clear spot on the road.
function clearPileup(bodies) {
  for (let i = 1; i < bodies.length; i++) {
    const c = bodies[i],
      fixed = bodies.slice(0, i);
    const clear = (pose) => fixed.every((other) => !contact(other, pose));
    if (clear(c)) continue;
    if (c.previous && clear(c.previous)) {
      c.x = c.previous.x;
      c.y = c.previous.y;
      c.heading = c.previous.heading;
      continue;
    }
    search: for (let radius = 1; radius <= i * Math.sqrt(diameter2) + 2; radius++) {
      for (let j = 0; j < 24; j++) {
        const angle = c.heading + (j * Math.PI) / 12;
        const x = c.x + radius * Math.cos(angle),
          y = c.y + radius * Math.sin(angle);
        if (project(x, y, 22).error === 0 && clear({ x, y, heading: c.heading })) {
          c.x = x;
          c.y = y;
          break search;
        }
      }
    }
  }
}

// Resolve physical contact independently of nitro, damage cooldown and driving mode.
export function resolveContacts(s) {
  const bodies = [s.p, ...s.cops];
  let hit = false;
  for (let pass = 0; pass < 12; pass++) {
    let overlaps = false;
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i],
          b = bodies[j],
          mtv = contact(a, b);
        if (!mtv) continue;
        overlaps = true;
        const { nx, ny, depth } = mtv,
          correction = depth + skin;
        const driver = i === 0;
        const share = !driver ? 0.5 : !s.free ? 0 : s.boost > 0 ? 0.08 : 0.48;
        const da = push(a, -nx, -ny, correction * share);
        const db = push(b, nx, ny, correction - da);
        if (share > 0 && da + db < depth) push(a, -nx, -ny, correction - da - db);
        if (da + db < depth || pass > 5) unpin(a, b, share);
        yieldLane(b, a);
        if (!driver) {
          yieldLane(a, b);
          continue;
        }
        if (!hit) {
          // Preserve tangential velocity for sideswipes. Nitro shoves the patrol.
          const normalSpeed = s.vx * nx + s.vy * ny;
          if (s.free && normalSpeed > 0) {
            const impulse = normalSpeed * (s.boost > 0 ? 0.18 : 1.12);
            s.vx -= nx * impulse;
            s.vy -= ny * impulse;
            s.speed = Math.hypot(s.vx, s.vy) / SCALE;
          } else if (!s.free && s.boost <= 0 && s.protect <= 0) s.speed *= 0.48;
          if (s.protect <= 0) s.impact = 0.16;
        }
        hit = true;
      }
    if (!overlaps) return hit;
  }
  clearPileup(bodies);
  return hit;
}
