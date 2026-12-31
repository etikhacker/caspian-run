import { Batch } from './geometry.js';
import { nodes, position } from '../core/roads.js';

import { dockDetails, west, east } from './channel.js';
import blocks from './blocks.js';

// Indexed ring pairs share an identical topology, including tapered walls.
export function building(parts) {
  const m = new Batch();
  for (const [vertices, tint, flag] of parts) {
    const v = vertices.map((p) => p.map((a) => a / 1000));
    const n = v.length / 2;
    m.polygon(v.slice(0, n).reverse(), tint, flag);
    m.polygon(v.slice(n), tint, flag);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      m.polygon([v[i], v[j], v[j + n], v[i + n]], tint, flag);
    }
  }
  return m;
}

export function harbor({ skyline = true } = {}) {
  const m = new Batch(),
    b = m.box.bind(m),
    floor = m.plane.bind(m);
  let seed = 71;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  m.lamps = [];
  m.buildings = Object.fromEntries(Object.entries(blocks).map(([name, parts]) =>
    [name, { mesh: building(parts), instances: [] }]));
  for (const [x, width] of [
    [(1.5 + west) / 2, west - 1.5],
    [(168.5 + east) / 2, 168.5 - east],
  ])
    b(x, -1.36, 74.75, width, 2.54, 131, '24344b');
  dockDetails(m);
  // Paint each edge once. Bridges span the unpaved channel between columns 4 and 5.
  for (const n of nodes) {
    const [x, , z] = position(n);
    floor(x, 0, z, 8, 8, '273144', 7);
    n.roads.forEach((next, d) => {
      if (d > 1) return;
      const [xx, , zz] = position(next),
        mx = (xx + x) / 2,
        mz = (zz + z) / 2,
        len = d ? 19 : 25;
      const bridge = !d && n.id % 7 === 4;
      if (!bridge && n.id % 3 === 0)
        for (let i = -3; i <= 3; i++) {
          floor(
            x + (d ? i : 5),
            0.032,
            z + (d ? 5 : i),
            d ? 0.53 : 1.25,
            d ? 1.25 : 0.53,
            '8998a8',
          );
        }
      if (bridge) b(mx, -0.34, mz, 17, 0.62, 8.5, '304866');
      floor(mx, 0, mz, d ? 8 : 17, d ? 11 : 8, '273144', 7);
      for (let i = 5.3; i < len - 4; i += 3)
        floor(x + (d ? 0 : i), 0.021, z + (d ? i : 0), d ? 0.115 : 1.4, d ? 1.4 : 0.115, 'bac7ce');
      for (const k of [-1, 1]) {
        floor(
          mx + (d ? k * 3.6 : 0),
          0.022,
          mz + (d ? 0 : k * 3.6),
          d ? 0.13 : len - 8,
          d ? len - 8 : 0.13,
          'f5ab53',
        );
        b(
          mx + (d ? k * 4.08 : 0),
          0.08,
          mz + (d ? 0 : k * 4.08),
          d ? 0.27 : len - 8,
          0.24,
          d ? len - 8 : 0.27,
          '65768a',
        );
        if (bridge) {
          b(mx, 0.68, mz + k * 4, 17, 0.12, 0.18, '90a1b4');
          for (let j = -8; j <= 8; j += 2) {
            b(mx + j, 0.4, mz + k * 4, 0.12, 1, 0.2, '69809a');
            b(mx + j, 0.94, mz + k * 4, 0.17, 0.12, 0.2, 'ffb556', 1);
          }
        }
      }
    });
    if (n.id >= 42 || [4, 6].includes(n.id % 7)) continue;
    const a = x + 12.5,
      c = z + 9.5;
    b(a, 0.11, c, 16.7, 0.32, 10.7, '435268');
    const design = [
      'signal', 'terrace', '', 'refinery', '', '',
      'terrace', '', 'signal', '', '', 'terrace',
      '', 'refinery', '', 'terrace', '', 'signal',
      'refinery', '', 'terrace', '', '', '',
      'terrace', 'signal', '', 'refinery', '', 'terrace',
      '', 'terrace', 'refinery', 'signal', '', '',
    ][Math.floor(n.id / 7) * 6 + n.id % 7];
    if (design) {
      m.buildings[design].instances.push(a, 0, c, n.id % 2 ? Math.PI : 0);
    } else if (rand() < 0.42 && n.id !== 14) {
      const paints = ['176584', 'a94b3b', '176058', 'ad7036', '494781'];
      for (let i = -1; i <= 1; i++)
        for (const k of [-1, 1]) {
          const cx = a + 3.28 * k,
            cz = c + i * 2.94;
          const h = rand() > 0.68 ? 4.35 : 2.22;
          b(cx, h / 2 + 0.27, cz, 6.22, h, 2.58, paints[Math.floor(rand() * paints.length)]);
          for (let r = -2.8; r <= 3; r += 0.55)
            b(cx + r, h + 0.295, cz, 0.085, 0.06, 2.49, '728094');
          for (const side of [-1, 1])
            b(cx + side * 3.13, h * 0.56, cz, 0.08, h * 0.8, 0.1, 'bcc4cd');
        }
    } else {
      const h = 3.2 + rand() * 3;
      b(a, 0.27 + h / 2, c, 14, h, 8, '324159');
      // Pitched sheet-metal roofing with exposed trusses and gable end panels.
      const eave = h + 0.27;
      for (const k of [-1, 1]) {
        const edge = c + k * 4.38;
        // Displace ridge vertices so the corrugation casts actual shadows.
        const sheet = (i, ridge) => [
          a - 7.4 + 14.8 * i / 80,
          eave + (ridge ? 1.84 : 0) + (i % 2) * 0.052,
          ridge ? c : edge,
        ];
        for (let i = 0; i < 80; i++)
          m.polygon([sheet(i, false), sheet(i+1, false), sheet(i+1, true), sheet(i, true)], '405879', 11);
        const end = a + k * 7;
        m.polygon([[end,eave,c-4], [end,eave,c+4], [end,eave+1.84,c]], '263952', 11);
        for (let j=-7; j<=7; j+=2)
          m.beam([a+j,eave,edge], [a+j,eave+1.86,c], 0.13, '8695a8');
        b(end+k*.03,eave+.6,c,.07,.34,2.65,'ffbe68',1);
        for (let j=-6; j<=6; j+=2)
          b(a+j, h/2+.27, c+k*4.1,.16,h,.22,'5f7591',11);
      }
      b(a, eave + 1.88, c, 14.9, 0.2, 0.28, '6c87a4');
      for (const k of [-1, 1]) {
        for (let j = -5; j <= 5; j += 2)
          b(a + j, h - 0.44, c + 4.02 * k, 1.43, 0.49, 0.05, rand() > 0.3 ? '8ceefa' : 'feac60', 1);
        b(a - 7.03 * k, 1.54, c, 0.13, 2.6, 4.8, '162132');
        b(a - 7.12 * k, 3, c, 0.12, 0.12, 4.85, 'ff9557', 1);
        for (let j = 0; j < 7; j++) b(a - 7.11 * k, 0.5 + 0.32 * j, c, 0.05, 0.058, 4.8, '364e6c');
        for (const side of [-1, 1]) {
          b(a - 7.13 * k, 1.61, c + side * 2.5, 0.14, 2.79, 0.15, 'db7143');
          for (let j = 0; j < 4; j++)
            b(a - 7.22 * k, 0.55 + 0.59 * j, c + side * 2.5, 0.06, 0.21, 0.17, '182b43');
        }
        b(a, 1.68, c + 4.05 * k, 13.9, 0.075, 0.07, '208a99', 1);
      }
    }
    m.lamps.push(x + 4.7, 0, z + 4.7, 0);
  }
  // Working port silhouette, lattice cranes, skyline and lit windows.
  for (const [x, z] of [
    [-3, 34],
    [34, 1],
    [112, 5],
    [173, 46],
    [76, 145],
    [142, 147],
  ]) {
    for (const side of [-1, 1]) {
      m.beam([x + side * 4, -2, z], [x + side * 1.3, 13, z], 0.64, 'e16336');
      m.beam([x + side * 1.3, 13, z], [x, 19, z], 0.34, 'eb743e');
    }
    b(x, 12.4, z, 11, 1.25, 3, 'a94727');
    b(x, 13.6, z, 3.2, 1.8, 2.9, 'ff9937');
    b(x + 3, 14, z, 23, 0.6, 0.83, 'de6c39');
    for (const dx of [-8, 6, 14]) m.beam([x, 19, z], [x + dx, 14, z], 0.11, '93a6b2');
    b(x + 12, 10, z, 0.08, 8, 0.09, '9fabb9');
    b(x + 12, 6, z, 0.54, 0.78, 0.56, 'dd773b');
    b(x, 19.1, z, 0.28, 0.4, 0.28, 'ff3847', 1);
  }
  if (!skyline) return m;
  for (let i = 0; i < 82; i++) {
    const angle = (i / 82) * 6.283,
      x = 85 + Math.cos(angle) * (139 + rand() * 30),
      z = 75 + Math.sin(angle) * (122 + rand() * 28);
    const h = 8 + rand() * 34;
    b(x, h / 2 - 2, z, 10, h, 10, '1b2b4c');
    for (let j = 3; j < h - 3; j += 3) {
      if (rand() < 0.58) b(x, j, z - Math.sign(z - 75) * 5.04, 7.6, 0.42, 0.1, '78a3c9', 1);
      if (rand() < 0.51) b(x - Math.sign(x - 85) * 5.04, j, z, 0.1, 0.42, 6.3, 'e89265', 1);
    }
    if (h > 30) b(x, h - 1.75, z, 0.28, 0.57, 0.33, 'fd3350', 1);
  }
  return m;
}
