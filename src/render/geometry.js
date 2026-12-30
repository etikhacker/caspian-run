import coupe from '../../assets/coupe.js';

export const minus = (a, b) => a.map((v, i) => v - b[i]);
export const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u];
export const unit = (v) => {
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
};
export function color(hex) {
  const n = parseInt(hex, 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// Interleaved position, flat normal, albedo and surface flag.
export class Batch {
  data = [];
  polygon(points, hex, flag = 0) {
    const [a, b, c] = points;
    const normal = unit(cross(minus(b, a), minus(c, a)));
    const rgb = color(hex);
    for (let i = 2; i < points.length; i++) {
      for (const v of [a, points[i - 1], points[i]]) this.data.push(...v, ...normal, ...rgb, flag);
    }
  }
  box(x, y, z, w, h, d, hex, flag = 0) {
    const p = Array.from({ length: 8 }, (_, i) => [
      x + (i & 1 ? w : -w) / 2,
      y + (i & 2 ? h : -h) / 2,
      z + (i & 4 ? d : -d) / 2,
    ]);
    for (const face of [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [2, 6, 7, 3],
      [0, 1, 5, 4],
      [0, 4, 6, 2],
      [1, 3, 7, 5],
    ])
      this.polygon(
        face.map((i) => p[i]),
        hex,
        flag,
      );
  }
  plane(x, y, z, w, d, hex, flag = 0) {
    this.polygon(
      [
        [x - w / 2, y, z - d / 2],
        [x - w / 2, y, z + d / 2],
        [x + w / 2, y, z + d / 2],
        [x + w / 2, y, z - d / 2],
      ],
      hex,
      flag,
    );
  }
  beam(a, b, width, hex) {
    const u = unit(minus(b, a)),
      v = unit(cross(u, Math.abs(u[1]) > 0.96 ? [1, 0, 0] : [0, 1, 0])),
      w = cross(u, v);
    const ring = (p) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([j, k]) => p.map((x, i) => x + (width * (j * v[i] + k * w[i])) / 2));
    const p = ring(a),
      q = ring(b);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      this.polygon([p[i], p[j], q[j], q[i]], hex);
    }
  }
}
export function vehicle(police) {
  const mesh = new Batch();
  const pts = coupe.points.map((v) => v.map((a) => a / 1000));
  const paint = {
    ...coupe.colors,
    ...(police ? { paint: 'c5e4f7', accent: '1077eb', trim: '121f4d' } : {}),
  };
  // Smooth adjacent body panels, keeping hard creases at material boundaries.
  for (const [tag, faces] of Object.entries(coupe.faces)) {
    const wheel = tag.startsWith('wheel_');
    const flag = wheel
      ? 8
      : tag === 'light' || tag === 'tail'
        ? 1
        : tag === 'glass'
          ? 4
          : tag === 'paint'
            ? 3
            : 0;
    const smooth = tag === 'paint' || tag === 'glass';
    const sums = new Map();
    const ranges = [];
    for (const face of faces) {
      const start = mesh.data.length;
      mesh.polygon(
        face.map((i) => pts[i]),
        paint[tag.replace('wheel_', '')],
        flag,
      );
      if (smooth) {
        const n = mesh.data.slice(start + 3, start + 6);
        for (const id of face) {
          const old = sums.get(id) || [0, 0, 0];
          sums.set(
            id,
            old.map((v, i) => v + n[i]),
          );
        }
        ranges.push({ face, start, n });
      }
    }
    for (const { face, start, n } of ranges) {
      let a = start;
      for (let j = 2; j < face.length; j++)
        for (const id of [face[0], face[j - 1], face[j]]) {
          const avg = unit(sums.get(id));
          if (avg.reduce((s, x, k) => s + x * n[k], 0) > 0.72)
            for (let k = 0; k < 3; k++) mesh.data[a + 3 + k] = avg[k];
          a += 10;
        }
    }
  }
  // Asymmetric rim stripe and tread blocks break the repeating spoke pattern.
  for (const axle of [-1.46, 1.46])
    for (const side of [-1, 1]) {
      const at = (angle, r, z) => [
        axle + Math.cos(angle) * r,
        0.391 + Math.sin(angle) * r,
        z * side,
      ];
      for (let i = 0; i < 6; i++) {
        const a = i * 0.09,
          b = a + 0.09;
        mesh.polygon(
          [at(a, 0.274, 1.064), at(a, 0.326, 1.064), at(b, 0.326, 1.064), at(b, 0.274, 1.064)],
          police ? '66cdff' : 'ff922c',
          9,
        );
      }
      for (let i = 0; i < 23; i++) {
        const a = (i * Math.PI * 2) / 23;
        mesh.polygon(
          [
            at(a, 0.393, 0.815),
            at(a + 0.04, 0.393, 0.815),
            at(a + 0.11, 0.393, 0.992),
            at(a + 0.07, 0.393, 0.992),
          ],
          '374153',
          8,
        );
      }
    }
  if (police) {
    mesh.box(0, 1.47, 0, 0.32, 0.09, 1.55, '121c32');
    for (const k of [-1, 1])
      mesh.box(0, 1.57, k * 0.385, 0.29, 0.15, 0.74, k < 0 ? 'ff1646' : '16a5ff', k < 0 ? 5 : 6);
  }
  return mesh;
}
export function beacon() {
  const mesh = new Batch();
  for (let i = 0; i < 32; i++) {
    const p = (j, r) => [r * Math.cos((j * Math.PI) / 16), 0.08, r * Math.sin((j * Math.PI) / 16)];
    mesh.polygon([p(i, 2.55), p(i, 2.97), p(i + 1, 2.97), p(i + 1, 2.55)], 'ffaf34', 1);
  }
  for (const k of [-1, 1])
    for (const d of [-1, 1]) {
      mesh.polygon(
        [
          [0, 3, 0],
          [k * 0.82, 4.3, 0],
          [0, 4.3, d * 0.82],
        ],
        k === d ? 'ff7928' : 'ffbc47',
        1,
      );
      mesh.polygon(
        [
          [0, 5.6, 0],
          [k * 0.82, 4.3, 0],
          [0, 4.3, d * 0.82],
        ],
        k === d ? 'ffea97' : 'ffaf23',
        1,
      );
    }
  return mesh;
}

export function waves() {
  const m = new Batch();
  for (let z = -120; z < 251; z += 3)
    for (let x = -110; x < 332; x += 3) m.plane(x, -1.72, z, 3, 3, '0c3649', 2);
  return m;
}
export function lamp() {
  const m = new Batch();
  m.box(0, 2.54, 0, 0.13, 5.1, 0.13, '344353');
  m.box(0, 5.04, -0.7, 0.13, 0.12, 1.58, '748391');
  m.box(0, 4.95, -1.39, 0.45, 0.13, 0.85, 'ffe3a1', 1);
  return m;
}
