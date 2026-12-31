import { Batch } from './geometry.js?v=0.8.0';

// The waterline follows the quay faces. Leave a metre between lane and edge.
export const west = 115, east = 130;
export const bridges = [17.75, 55.75, 93.75, 131.75];

export function waterMesh() {
  const m = new Batch();
  // Share breakpoints at the transition to open water, avoiding T-junctions.
  const axis = (from, to, lo, hi) => {
    const result = [from];
    for (let x = from; x < to;) {
      x = x < lo ? Math.min(lo, x+3) : x < hi ? x+0.5 : x+3;
      result.push(x);
    }
    return result;
  };
  const xs = axis(-112, 330, west-1, east+1);
  const zs = axis(-119, 251, 7, 143);
  for (let i=1; i<xs.length; i++) {
    const x = xs[i-1], w = xs[i]-x;
    for (let j=1; j<zs.length; j++) {
      const z = zs[j-1], d = zs[j]-z;
      // Skip only fully buried tiles beneath the solid quay.
      if (z>=10 && z+d<=139 && ((x>=2 && x+w<=west) || (x>=east && x+w<=168))) continue;
      m.plane(x+w/2, -1.31, z+d/2, w, d, '07617b', 2);
    }
  }
  return m;
}

export function dockDetails(m) {
  const b = m.box.bind(m);
  for (const side of [-1, 1]) {
    const x = side < 0 ? west : east;
    for (let j=0; j<3; j++) {
      const mid = bridges[j]+19;
      b(x+side*.34, .08, mid, .66, .33, 29.4, '8395a1');
      b(x+side*.32, .61, mid, .085, .09, 29.4, '7b929f');
      for (let i=-7; i<=7; i++) {
        const z = mid+i*2;
        b(x+side*.32, .38, z, .11, .64, .12, '65748a');
        if (i%2) {
          b(x-side*.1, -.85, z, .37, 2.05, .4, '1a2938');
          b(x-side*.1, .1, z, .42, .2, .46, 'f39838');
        } else {
          b(x+side*.32, .73, z, .19, .16, .2, side<0?'4ceafa':'ff9940', 1);
        }
      }
    }
  }
  // Suspended beams and pilings make the space below each span readable.
  for (const z of bridges) {
    for (const side of [-1, 1]) {
      b(122.5, -.46, z+side*4.16, 15, .43, .22, '914021');
      for (const x of [115.2,129.8]) b(x, -1.08, z+side*3.34, .68, 2.04, .78, '59626d');
    }
  }
}

// A small, moored harbor launch. The hull, cabin and beacon move as one body.
export function launch() {
  const m = new Batch();
  const rail = [[-1.05,-2.5],[1.05,-2.5],[1.1,1.3],[.72,2.16],[0,2.95],[-.72,2.16],[-1.1,1.3]];
  const deck = rail.map(([x,z])=>[x,.54,z]);
  const keel = rail.map(([x,z])=>[x*.67,-.48,z*.82]);
  m.polygon(deck, 'a8b1bf');
  for (let i=0; i<deck.length; i++) {
    const j=(i+1)%deck.length;
    m.polygon([keel[i],keel[j],deck[j],deck[i]], 'c75221');
    m.beam(deck[i],deck[j],.1,'f2eada');
  }
  m.box(0,.84,-.08,1.68,.6,2.3,'e4dfcd');
  m.box(0,1.35,-.1,1.45,.52,1.82,'113b58',4);
  m.box(0,1.66,-.1,1.8,.14,2.1,'ff893b');
  m.box(0,2.04,-.66,.074,.78,.074,'cbd8dd');
  m.box(0,2.44,-.66,.14,.16,.14,'ffce78',1);
  m.box(0,.53,-2.47,.68,.58,.51,'22314c');
  for (const k of [-1,1]) {
    m.box(k*.82,.95,0,.08,.12,1.95,'ffb268',1);
    m.box(k*.72,1.34,-.34,.05,.57,.09,'e8e1cc');
  }
  return m;
}
