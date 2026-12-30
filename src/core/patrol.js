import { distance, nodes } from './roads.js';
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
    const cost =
      distance[m.id][target.id] +
      (m === c.prev ? 235 : 0) +
      (s.cops.some((other) => other !== c && other.dest === m) ? 190 : 0) -
      (k ? Math.min(s.traffic[c.node.id][d], 4) * 36 : 0);
    if (cost < best) {
      best = cost;
      dir = d;
    }
  });
  return dir;
}
export { predict, chase };
