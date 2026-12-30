const dx = [1, 0, -1, 0],
  dy = [0, 1, 0, -1];
const nodes = Array.from({ length: 49 }, (_, i) => ({
  id: i,
  x: 80 + (i % 7) * 200,
  y: 142 + Math.floor(i / 7) * 152,
  roads: [],
}));
for (const n of nodes)
  for (let d = 0; d < 4; d++) {
    const col = (n.id % 7) + dx[d],
      row = Math.floor(n.id / 7) + dy[d];
    if (col < 0 || col > 6 || row < 0 || row > 6) continue;
    if (d % 2 === 0 && Math.min(n.id % 7, col) === 4 && row % 2) continue;
    n.roads[d] = nodes[row * 7 + col];
  }
const distance = nodes.map((n) =>
  nodes.map((m) =>
    n === m ? 0 : n.roads.includes(m) ? Math.hypot(n.x - m.x, n.y - m.y) : Infinity,
  ),
);
for (const k of nodes)
  for (const a of distance)
    for (let b = 0; b < nodes.length; b++) a[b] = Math.min(a[b], a[k.id] + distance[k.id][b]);
export const SCALE = 1 / 8;
export const position = (obj) => [obj.x * SCALE, 0, obj.y * SCALE];
export { dx, dy, nodes, distance };

// Road rectangles overlap at junctions. Keep a car-width clearance at the outer curbs.
const edges = [];
for (const a of nodes)
  a.roads.forEach((b, d) => {
    if (d < 2) edges.push({ a, b, d });
  });
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
export function project(x, y, pad) {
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
