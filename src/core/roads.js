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
