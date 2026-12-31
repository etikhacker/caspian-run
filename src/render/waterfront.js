import { Batch } from './geometry.js?v=0.8.0';
import { west, east } from './channel.js?v=0.8.0';

export function sea() {
  const mesh = new Batch();
  const axis = (start, bands) => {
    const values = [start];
    for (const [end, step] of bands) {
      const from = values.at(-1), n = Math.ceil((end-from)/step);
      for (let i=1;i<=n;i++) values.push(from+(end-from)*i/n);
    }
    return values;
  };
  const xs = axis(-145,[[-32,3],[2,.85],[114,1.35],[131,.5],[168,1.35],[202,.85],[315,3]]);
  const zs = axis(-140,[[-25,3],[10,.85],[139,.55],[175,.85],[290,3]]);
  for(let i=1;i<xs.length;i++) for(let j=1;j<zs.length;j++){
    const x=xs[i-1], z=zs[j-1], x1=xs[i], z1=zs[j];
    if(z>=10 && z1<=139 && ((x>=2 && x1<=west) || (x>=east && x1<=168))) continue;
    mesh.plane((x1+x)/2,-1.31,(z+z1)/2,x1-x,z1-z,'07617b',2);
  }
  return mesh;
}
