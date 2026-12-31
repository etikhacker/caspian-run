import { interpolateSpin } from './wheels.js';
import { SCALE, cameraClearance } from './roads.js';

const approach = (a, b, dt, tau) => a + (b - a) * -Math.expm1(-dt / tau);
const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x));

export function turnCar(s, forward, dt, traction=1) {
  const input = Number(s.input[0]) - Number(s.input[2]);
  const speed = Math.abs(forward);
  // The rack winds up under load, recenters faster and responds to countersteer.
  const tau = !input ? 0.044 : input * s.steering < 0 ? 0.038 : s.brake ? 0.058 : 0.087;
  s.steering = approach(s.steering, input, dt, tau);
  const rack = s.steering * (0.62 + 0.38 * Math.abs(s.steering));
  const wheelbase = 2.92;
  const lock = Math.atan((wheelbase * (s.brake ? 0.55 : 0.39)) / (1 + 0.0035 * speed * speed));
  s.frontAngle = lock * rack;
  // Bicycle-model curvature at low speed, bounded yaw at speed. Reverse changes sign.
  const demand = (forward * Math.tan(s.frontAngle)) / wheelbase;
  const limit = traction*(2.94 + s.slide * 0.44);
  s.yawRate = approach(s.yawRate, limit * Math.tanh(demand / limit), dt, (s.brake ? 0.054 : 0.033)/traction);
  s.p.heading += s.yawRate * dt;
}

// Simulate the chase rig at the same fixed rate as the car. Never rotate the
// driver's steering reference with the camera, especially during a slide.
export function follow(s, dt) {
  const p = s.p;
  const difference = p.heading + clamp(s.slipAngle, 0.7) * s.slide * 0.58 - s.cameraYaw;
  s.cameraYaw += approach(0, Math.atan2(Math.sin(difference), Math.cos(difference)), dt, 0.105);
  const fx = Math.cos(s.cameraYaw),
    fz = Math.sin(s.cameraYaw);
  const available = cameraClearance(p.x * SCALE, p.y * SCALE, fx, fz, 7.3);
  const target = Math.max(4.45, available - 0.36);
  const velocity = (target - s.arm) / (target < s.arm ? 0.072 : 0.21);
  s.armVelocity = approach(s.armVelocity, clamp(velocity, 12), dt, 0.05);
  s.arm = Math.max(4.45, Math.min(6.94, s.arm + s.armVelocity * dt));
  const lateralG = (s.yawRate * s.speed * SCALE) / 9.81;
  s.lean = approach(s.lean, clamp(lateralG * 0.012, 0.041), dt, 0.09);
}

export function pose(s) {
  return {
    x: s.p.x,
    y: s.p.y,
    heading: s.p.heading,
    spin: s.p.spin,
    rearAngle: s.rearAngle,
    frontAngle: s.frontAngle,
    lean: s.lean,
    cameraYaw: s.cameraYaw,
    arm: s.arm,
  };
}

// Blend adjacent 120 Hz samples. Physics and route decisions stay authoritative.
export function sample(s, alpha) {
  const current = pose(s);
  if (s.previous && alpha < 1) {
    for (const key in current)
      if (key !== 'spin') current[key] = s.previous[key] + (current[key] - s.previous[key]) * alpha;
  }
  current.spin = interpolateSpin(s.p, s.previous, alpha);
  return current;
}
