import { nodes, distance } from '../core/roads.js';
const $ = (id) => document.getElementById(id);
const directions = ['→', '↓', '←', '↑'];

export function turnKey(direction, current, chase) {
  // In chase mode, up means forward. In overview, directions are absolute.
  return chase ? (current + direction + 1) % 4 : direction;
}

export function route(run) {
  const target = nodes[run.goals[run.score]];
  if (!target) return [];
  let n = run.p.dest || run.p.node;
  const path = [n];
  while (n !== target && path.length <= nodes.length) {
    n = n.roads.filter(Boolean).reduce((a, b) => {
      const score = (m) => distance[n.id][m.id] + distance[m.id][target.id];
      return score(a) <= score(b) ? a : b;
    });
    path.push(n);
  }
  return path;
}

export function drawHud(run, chase) {
  const p = run.p,
    sec = Math.ceil(run.time),
    path = route(run);
  $('time').textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  $('score').textContent = run.score + '/5';
  $('hp').textContent = '◆'.repeat(run.hp) + '◇'.repeat(3 - run.hp);
  $('speed').textContent = Math.round(run.speed * 0.45);
  const drift = $('drift');
  drift.hidden = !(run.brake || run.drifting);
  drift.textContent = run.drifting
    ? 'DRIFT  ' + Math.round(Math.abs(run.slipAngle) * 180 / Math.PI) + '\u00b0'
    : run.free ? 'HANDBRAKE' : 'BRAKE';
  $('charge').value = run.charge;
  $('notice').textContent =
    run.noteTime > 0 ? run.notice : run.elapsed < 3 ? 'FOLLOW THE AMBER ROUTE' : '';
  let command = chase==='cockpit' ? 'COCKPIT' : chase ? 'CHASE' : 'PORT';
  if (path.length > 1) {
    const next = path[0].roads.indexOf(path[1]);
    const arrow = directions[chase ? (next - p.d + 7) % 4 : next];
    command += '  /  ' + arrow + (next === p.d ? ' STRAIGHT' : p.dest ? ' NEXT TURN' : ' TURN NOW');
  } else command += '  /  DROP AHEAD';
  if (run.queued !== null)
    command += '  ·  ' + directions[chase ? (run.queued - p.d + 7) % 4 : run.queued] + ' QUEUED';
  $('instruction').textContent = command;
  const g = $('radar').getContext('2d');
  g.clearRect(0, 0, 400, 240);
  const xy = (n) => [20 + (n.x - 80) * 0.3, 20 + (n.y - 142) * (198 / 912)];
  const line = (a, b, c, w) => {
    g.beginPath();
    g.moveTo(...xy(a));
    g.lineTo(...xy(b));
    g.lineWidth = w;
    g.strokeStyle = c;
    g.stroke();
  };
  const dot = (n, c, r) => {
    g.beginPath();
    g.arc(...xy(n), r, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  };
  // Match the world-space banks at 115 m and 130 m. Draw the bridges last.
  g.fillStyle = '#086480';
  g.fillRect(272, 0, 36, 240);
  g.strokeStyle = '#56d4e3';
  g.lineWidth = 1.6;
  g.beginPath();
  for (let i = 0; i < 15; i++) {
    const z = i * 18 + (run.elapsed * 5) % 18 - 14;
    for (let j = 0; j <= 24; j++) {
      const x = 278 + j, y = z + 1.8 * Math.sin(j * Math.PI / 6);
      if (!j) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
  }
  g.stroke();
  for (const n of nodes)
    n.roads.forEach((m, i) => {
      if (i < 2) {
        if (i === 0 && n.id % 7 === 4) line(n, m, '#90a7b8', 10);
        line(n, m, '#36546c', 6);
      }
    });
  path.forEach((n, i) => line(i ? path[i - 1] : p, n, '#ffab43', 4));
  if (path.length) dot(path.at(-1), '#ffb237', 10);
  if (run.prediction) dot(run.prediction, '#f593c0', 6);
  for (const car of run.cops) dot(car, '#ff335c', 9);
  g.save();
  g.translate(...xy(p));
  g.rotate(p.heading);
  g.beginPath();
  g.moveTo(16, 0);
  g.lineTo(-10, -10);
  g.lineTo(-6, 0);
  g.lineTo(-10, 10);
  g.closePath();
  g.strokeStyle = '#021420';
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = '#60fff0';
  g.fill();
  g.restore();
}
