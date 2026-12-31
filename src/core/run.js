import { cityFleet, advanceFleet, resolveFleet, roadGrip } from './traffic.js';
import { movePatrol, resolveContacts } from './contact.js';
import { wheels } from './wheels.js';
import { follow, pose } from './handling.js';
import { drive } from './drive.js';
import { dx, dy, nodes } from './roads.js';
const car = (i, d) => ({
  x: nodes[i].x,
  y: nodes[i].y,
  spin: [0, 0, 0, 0],
  front: 0,
  roll: 0,
  node: nodes[i],
  dest: null,
  prev: null,
  d,
  heading: (d * Math.PI) / 2,
});
const counts = () => nodes.map(() => [0, 0, 0, 0]);
function create(free = false, {rain=false, city=false}={}) {
  return {
    p: car(14, 0),
    rain, wetness:rain?1:0, fleet:city?cityFleet():[],
    free,
    input: [false, false, false, false],
    vx: 0,
    vy: 0,
    wheel: 0,
    arc: null,
    steering: 0,
    yawRate: 0,
    frontAngle: 0,
    rearAngle: 0,
    lean: 0,
    cameraYaw: 0,
    arm: 6.94,
    armVelocity: 0,
    previous: null,
    impact: 0,
    slip: 0,
    slide: 0,
    slipAngle: 0,
    drifting: false,
    skid: 0,
    lastEdge: null,
    cops: [car(6, 2), car(34, 2)],
    history: counts(),
    traffic: counts(),
    goals: [16, 5, 46, 7, 34],
    score: 0,
    hp: 3,
    time: 90,
    elapsed: 0,
    charge: 1,
    boost: 0,
    protect: 0,
    speed: 0,
    brake: false,
    queued: null,
    status: 'playing',
    events: [],
    notice: '',
    noteTime: 0,
    prediction: null,
  };
}
function steer(s, d) {
  const p = s.p;
  if (s.status !== 'playing' || s.free) return;
  if (s.arc) {
    if (d !== s.arc.exit) s.queued = d;
    return;
  }
  if (p.dest && d === (p.d + 2) % 4) {
    [p.node, p.dest] = [p.dest, p.node];
    p.d = d;
    s.queued = null;
  } else s.queued = d;
}
function boost(s) {
  if (s.status === 'playing' && !s.brake && s.charge >= 0.999) {
    s.boost = 0.85;
    s.charge = 0;
    s.events.push('boost');
  }
}
function notice(s, label) {
  s.notice = label;
  s.noteTime = 1.6;
}
function playerTurn(s, c) {
  const n = c.node;
  let dir = c.d;
  if (s.queued !== null && n.roads[s.queued]) {
    dir = s.queued;
    s.queued = null;
  }
  if (!n.roads[dir]) {
    s.queued = null;
    return;
  }
  record(s, n, dir);
  return dir;
}
function record(s, n, dir) {
  if (++s.history[n.id][dir] === 2) {
    notice(s, 'PATROL LEARNED THIS TURN');
    s.events.push('learn');
  }
  s.traffic[n.id][dir]++;
  s.traffic[n.roads[dir].id][(dir + 2) % 4]++;
}
// A queued right-angle turn joins the two straight lanes tangentially.
// Switch the route and count the delivery only once, at the arc midpoint.
function bend(s, c, left) {
  const arc = s.arc;
  const amount = Math.min(left, arc.radius * (Math.PI / 2 - arc.angle));
  arc.angle = Math.min(Math.PI / 2, arc.angle + amount / arc.radius);
  const along = arc.radius * (Math.sin(arc.angle) - 1);
  const across = arc.radius * (1 - Math.cos(arc.angle));
  c.x = arc.center.x + dx[arc.entry] * along + dx[arc.exit] * across;
  c.y = arc.center.y + dy[arc.entry] * along + dy[arc.exit] * across;
  c.heading = arc.heading + arc.sign * arc.angle;
  if (arc.angle >= Math.PI / 4 && c.dest === arc.center) {
    c.prev = c.node;
    c.node = arc.center;
    c.d = arc.exit;
    c.dest = c.node.roads[c.d];
    record(s, c.node, c.d);
    if (c.node.id === s.goals[s.score]) deliver(s);
  }
  if (arc.angle >= Math.PI / 2 - 1e-8) {
    c.x = arc.center.x + dx[arc.exit] * arc.radius;
    c.y = arc.center.y + dy[arc.exit] * arc.radius;
    s.arc = null;
  }
  return left - amount;
}

function step(s, c, speed, dt) {
  let left = speed * dt;
  while (left > 1e-8) {
    if (s.arc) {
      left = bend(s, c, left);
      if (s.status === 'won') return;
      continue;
    }
    if (!c.dest) {
      const d = playerTurn(s, c);
      if (d === undefined) break;
      c.d = d;
      c.dest = c.node.roads[d];
    }
    const remaining = Math.hypot(c.dest.x - c.x, c.dest.y - c.y);
    if (
      s.queued !== null &&
      c.dest.roads[s.queued] &&
      c.d % 2 !== s.queued % 2 &&
      remaining > 16
    ) {
      const radius = Math.min(60, remaining);
      if (remaining - left <= radius) {
        const straight = remaining - radius;
        c.x += dx[c.d] * straight;
        c.y += dy[c.d] * straight;
        left -= straight;
        s.arc = {
          center: c.dest,
          entry: c.d,
          exit: s.queued,
          angle: 0,
          radius,
          heading: c.heading,
          sign: (s.queued - c.d + 4) % 4 === 1 ? 1 : -1,
        };
        s.queued = null;
        continue;
      }
    }
    const amount = Math.min(left, remaining);
    c.x += dx[c.d] * amount;
    c.y += dy[c.d] * amount;
    left -= amount;
    if (amount === remaining) {
      c.prev = c.node;
      c.node = c.dest;
      c.dest = null;
      if (c.node.id === s.goals[s.score]) {
        deliver(s);
        if (s.status === 'won') return;
      }
    }
  }
  if (s.arc) return;
  const a = (c.d * Math.PI) / 2 - c.heading;
  const error = Math.atan2(Math.sin(a), Math.cos(a));
  c.heading += Math.max(-4.5 * dt, Math.min(4.5 * dt, error * (1 - Math.exp(-dt * 12))));
}
function deliver(s) {
  s.score++;
  s.events.push('drop');
  s.charge = 1;
  notice(s, 'DELIVERED   +   BOOST READY');
  if (s.score === s.goals.length) {
    s.status = 'won';
    return;
  }
  if (s.score === 3) s.cops.push(car(13, 2));
}
function tick(s, dt) {
  if (s.status !== 'playing') return;
  s.previous = pose(s);
  s.elapsed += dt;
  s.wetness=Math.max(0,Math.min(1,s.wetness+(s.rain ? .85 : -.48)*dt));
  const traction=roadGrip(s.wetness,s.speed/8);
  if(s.fleet.length) advanceFleet(s,dt);
  s.time = Math.max(0, s.time - dt);
  if (s.time <= 0) {
    s.status = 'lost';
    return;
  }
  s.noteTime -= dt;
  s.protect -= dt;
  s.boost -= dt;
  s.charge = Math.min(1, s.charge + dt / 5);
  s.impact = Math.max(0, s.impact - dt);
  if (s.free) {
    drive(s, dt, record);
    const goal = nodes[s.goals[s.score]];
    if (Math.hypot(goal.x - s.p.x, goal.y - s.p.y) < 33) deliver(s);
  } else {
    const requested = s.boost > 0 ? 354 : s.brake ? 0 : 175;
    const acceleration = traction*(s.boost > 0 ? 890 : s.brake ? 365 : 230);
    s.speed +=
      Math.sign(requested - s.speed) * Math.min(Math.abs(requested - s.speed), acceleration * dt);
    if (s.arc) s.speed = Math.min(s.speed, Math.max(90, s.arc.radius * 3.2)*Math.sqrt(traction));
    step(s, s.p, s.speed, dt);
    s.yawRate = (s.p.heading - s.previous.heading) / dt;
    const turn = Math.atan2(2.92 * s.yawRate, Math.max(4, s.speed / 8));
    s.frontAngle += (turn - s.frontAngle) * (1 - Math.exp(-dt * 16));
    if (!s.p.dest && !s.p.node.roads[s.p.d] && s.queued === null) s.speed = 0;
  }
  if (s.status === 'playing') {
    for (const [i, c] of s.cops.entries()) {
      movePatrol(s, c, (102 + s.score * 9 + (i === 1 ? 9 : 0))*Math.sqrt(roadGrip(s.wetness,(c.pace??102)/8)), dt, i);
    }
  } else {
    for (const c of s.cops) c.previous = { x: c.x, y: c.y, heading: c.heading, spin: c.spin, front: c.front, roll: c.roll };
  }
  if(s.fleet.length) resolveFleet(s);
  const hit = resolveContacts(s);
  if (s.status === 'playing' && hit && s.protect <= 0 && s.boost <= 0) {
    s.hp--;
    s.protect = 2.7;
    s.charge = 1;
    s.events.push('hit');
    notice(s, 'HIT   /   BOOST TO ESCAPE');
    if (!s.hp) s.status = 'lost';
  }
  for (const c of s.cops) wheels(c, c.previous, c.front);
  // Subtle low-speed rear steering, neutral at highway speed.
  s.rearAngle = -0.12 * s.frontAngle * Math.max(0, 1 - s.speed / 144);
  wheels(s.p, s.previous, s.frontAngle, s.rearAngle, s.free && s.brake);
  s.wheel = (s.p.spin[0] + s.p.spin[1]) * 0.5;
  follow(s, dt);
}
export { create, steer, boost, tick };
