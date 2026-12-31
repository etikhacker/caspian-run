import { blenderBatch } from './geometry.js?v=0.8.0';
import blocks from './blocks.js?v=0.8.0';

export function harbor({ skyline = true } = {}) {
  const mesh = blenderBatch(blocks.terminal);
  if (skyline) blenderBatch(blocks.skyline, mesh);
  mesh.lamps = blocks.lights.flat();
  mesh.buildings = Object.fromEntries(
    Object.entries(blocks.buildings).map(([key, [parts, poses]]) => [
      key, { mesh: blenderBatch(parts), instances: poses.flat() },
    ]),
  );
  return mesh;
}
