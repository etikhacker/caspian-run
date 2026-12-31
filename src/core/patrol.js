import { distance, nodes, dx, dy } from './roads.js';
// Online transition counts predict the driver's next turns. The interceptor
// looks further ahead when a repeated pattern is found, while the first unit pursues.
function predict(s) {
  const p = s.p;
  let n = p.dest || p.node,
    dir = p.d,
    known = false;
  for (let i = 0; i < 3; i++) {
    let best = -Infinity,
      next;
    n.roads.forEach((m, d) => {
      let score =
        s.history[n.id][d] * 3 +
        s.traffic[n.id][d] * 0.4 +
        (d === dir ? 1 : 0) -
        (d === (dir + 2) % 4 ? 5 : 0);
      if (score > best) {
        best = score;
        next = d;
      }
    });
    if (s.history[n.id][next] > 0) known = true;
    if (!known && i > 0) break;
    n = n.roads[next];
    dir = next;
  }
  s.prediction = known ? n : null;
  return n;
}
function chase(s, c, k) {
  const player = s.p.dest || s.p.node;
  // The third unit cuts across to the drop, switching to pursuit on approach.
  const target =
    k === 2 && distance[player.id][s.goals[s.score]] > 400
      ? nodes[s.goals[s.score]]
      : k === 1
        ? predict(s)
        : player;
  let best = Infinity,
    dir;
  c.node.roads.forEach((m, d) => {
    // Every junction in this port has at least two exits. Route around
    // the block instead of snapping into a U-turn on a single lane.
    if (m === c.prev) return;
    const cost =
      distance[m.id][target.id] +
      (s.cops.some((other) => other !== (c.self ?? c) && other.dest === m) ? 190 : 0) -
      (k ? Math.min(s.traffic[c.node.id][d], 4) * 36 : 0);
    if (cost < best) {
      best = cost;
      dir = d;
    }
  });
  return dir;
}
export { predict, chase };

const radius = 58; // road units, 7.25 metres
const quarter = Math.PI / 2;

// Commit to an exit on approach. The direction is unwrapped so crossing
// north never produces a full revolution in the renderer.
export function advancePatrol(s, c, speed, dt, k) {
  if (!c.dest) {
    c.dest = c.node.roads[c.d];
    if (!c.dest) return;
  }
  const remaining = Math.hypot(c.dest.x - c.x, c.dest.y - c.y);
  if (c.exit == null && remaining <= 126)
    c.exit = chase(s, { node: c.dest, prev: c.node, self: c }, k);
  const turns = c.exit != null && c.exit !== c.d;
  const turnRadius = c.bend?.radius ?? Math.min(radius, remaining);
  const easing = Math.min(1, Math.max(0, (remaining - radius) / 48));
  const cornerSpeed=78*Math.sqrt(1-.22*(s.wetness??0));
  const target = turns ? Math.min(speed, cornerSpeed + (speed - cornerSpeed) * easing) : speed;
  const current = c.pace ?? speed;
  c.pace = current + Math.max(-176 * dt, Math.min(90 * dt, target - current));
  let travel = c.pace * dt;
  if (!c.bend) {
    const approach = Math.max(0, remaining - (turns ? turnRadius : 0));
    const straight = Math.min(approach, travel);
    c.x += dx[c.d] * straight;
    c.y += dy[c.d] * straight;
    if (straight < approach) return;
    travel -= straight;
    if (turns) {
      c.bend = {
        angle: 0, heading: c.heading, radius: turnRadius,
        sign: (c.exit - c.d + 4) % 4 === 1 ? 1 : -1,
      };
    }
  }
  const bend = c.bend;
  if (bend) {
    const swept = Math.min(travel / Math.max(0.001, bend.radius), quarter - bend.angle);
    bend.angle += swept;
    const along = bend.radius * (Math.sin(bend.angle) - 1);
    const across = bend.radius * (1 - Math.cos(bend.angle));
    c.x = c.dest.x + dx[c.d] * along + dx[c.exit] * across;
    c.y = c.dest.y + dy[c.d] * along + dy[c.exit] * across;
    c.heading = bend.heading + bend.sign * bend.angle;
    if (bend.angle < quarter - 1e-9) return;
    travel = Math.max(0, travel - swept * bend.radius);
  }
  c.prev = c.node;
  c.node = c.dest;
  c.d = c.exit ?? c.d;
  c.dest = c.node.roads[c.d];
  const offset = (bend?.radius ?? 0) + travel;
  c.x = c.node.x + dx[c.d] * offset;
  c.y = c.node.y + dy[c.d] * offset;
  c.bend = c.exit = null;
}
