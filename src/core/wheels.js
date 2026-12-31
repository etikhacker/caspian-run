import { SCALE } from './roads.js';

export const RADIUS = 0.39;
// Rear left, rear right, front left, front right. Rotation is unwrapped
// so rendering can interpolate across the boundary of a full revolution.
export function wheels(body, previous, frontAngle = 0, rearAngle = 0, locked = false) {
  const old = previous.spin || [0, 0, 0, 0];
  const delta=body.heading-previous.heading;
  const yaw=Math.atan2(Math.sin(delta),Math.cos(delta));
  const heading = previous.heading + yaw * 0.5;
  const dx = (body.x - previous.x) * SCALE,
    dz = (body.y - previous.y) * SCALE;
  const forward = dx * Math.cos(heading) + dz * Math.sin(heading);
  const sideways = -dx * Math.sin(heading) + dz * Math.cos(heading);
  body.spin = old.map((angle, i) => {
    const front = i >= 2,
      steer = front ? frontAngle : rearAngle;
    if (locked && !front) return angle;
    const along = forward - (i % 2 ? 1 : -1) * 0.94 * yaw;
    const lateral = sideways + (front ? 1 : -1) * 1.46 * yaw;
    return angle + (along * Math.cos(steer) + lateral * Math.sin(steer)) / RADIUS;
  });
}

export function interpolateSpin(body, previous, alpha) {
  if (!previous?.spin || alpha === 1) return body.spin;
  return body.spin.map((value, i) => previous.spin[i] + alpha * (value - previous.spin[i]));
}
