import { Batch } from '../src/render/geometry.js';
import { west, east } from '../src/render/channel.js';

// Two breaks in the far shore keep the shipping lanes open. The inner
// ellipse clears the rounded launch course, including both corner arcs.
export function cityShore(port) {
  const b=port.box.bind(port), count=52, step=2*Math.PI/count;
  const shore=(i,y,r=0)=>[85+(142+r)*Math.cos(i*step),y,74.75+(124+r)*Math.sin(i*step)];
  for(let i=0;i<count;i++) {
    if ((i>=9 && i<=12) || (i>=35 && i<=37)) continue;
    const a=shore(i,.72), c=shore(i+1,.72), d=shore(i+1,.72,54), e=shore(i,.72,54);
    port.polygon([a,c,d,e],'34415b');
    for(const [p,q] of [[a,c],[c,d],[e,a]])
      port.polygon([q,p,[p[0],-3,p[2]],[q[0],-3,q[2]]],'293849');
    port.beam(a,c,.23,'8193a6');
    for(const offset of [.25,.75]) {
      const [x,,z]=shore(i+offset,0,1);
      b(x,1.72,z,.16,2,.16,'293248');
      b(x,2.8,z,.44,.47,.44,i%4?'ffa951':'66dcff',1);
    }
    const [x,,z]=shore(i+.5,0,13+(i*7)%6);
    const w=9+i%4, depth=9+i%3, h=10+((i*17+i*i*3)%29);
    const glass=['203250','153458','324360','24405b'][i%4];
    b(x,2.3,z,w+1.8,3.2,depth+1.8,'212d44');
    b(x,3.87,z,w+2,.12,depth+2,i%2?'de8e47':'45aac4',1);
    b(x,3.93+h/2,z,w,h,depth,glass,12);
    let roof=3.93+h;
    if(i%3!==1) {
      b(x,roof+.17,z,w+.5,.34,depth+.5,'59748c');
      b(x,roof+2.4,z,w-2,4.8,depth-2,glass,12);
      roof+=4.8;
    }
    b(x,roof+.7,z,w*.49,1.4,depth*.46,'293751');
    if(i%3===0) {
      b(x,roof+3,z,.23,4.6,.23,'607489');
      b(x,roof+5.44,z,.42,.38,.42,'ff3346',1);
    }
  }
}

// Rectilinear grid with common edge positions at each LOD boundary.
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

// Bollards, service lights and fenders, kept outside the drivable surface.
export function quayDetails(port) {
  for (const [x,z,dx,dz,n] of [[1.5,9.25,1,0,14],[168.5,140.25,-1,0,14],
    [1.5,140.25,0,-1,11],[168.5,9.25,0,1,11]]) {
    for (let j=0;j<n;j++) {
      const a=x+(j+.5)*12*dx, c=z+(j+.5)*12*dz;
      const box=(u,y,v,w,h,d,color,kind=0)=>port.box(a+u*dx-v*dz,y,c+u*dz+v*dx,
        dx?w:d,h,dx?d:w,color,kind);
      box(0,-.63,-.1,.55,1.95,.52,'152433');
      box(0,.1,.31,1.2,.3,.92,'475668',11);
      box(0,.56,.31,.22,.8,.22,'e17f35',11);
      box(0,1,.31,.36,.22,.36,j%3?'ff994e':'52efff',1);
      for (const side of [-1,1]) box(3*side,.08,.22,5.3,.16,.42,'9daabb',11);
    }
  }
}

// Built into each shared building mesh, so every instance reuses the geometry.
export function facade(name,mesh) {
  const b=mesh.box.bind(mesh);
  if (name==='terrace' || name==='signal') {
    const terrace=name==='terrace', width=terrace?5.8:4.8, depth=terrace?4.2:3.9;
    for(const side of [-1,1]){
      for(let j=-4;j<=4;j++)
        b(j*width/4,1.92,side*(depth+.04),.085,2.85,.12,'344356',11);
      b(0,2.85,side*(depth+.38),3.95,.16,.92,'183247',11);
      b(0,2.8,side*(depth+.84),3.84,.078,.05,terrace?'80f3ff':'ffa746',1);
      b(0,1.51,side*(depth+.09),2.6,2.47,.08,'162839',11);
      for(const k of [-1,1]) {
        b(k*.6,1.52,side*(depth+.16),1.12,2.21,.04,'28536b',4);
        b(k*.16,1.31,side*(depth+.22),.046,.67,.08,'ffd988',1);
      }
      if (terrace) {
        for (let floor=0;floor<4;floor++)
          for (let j=-3;j<=3;j++)
            b(j*1.45,4.55+2.1*floor,side*3.55,.071,1.8,.16,'425467',11);
      } else {
        for (let j=0;j<7;j++) b(0,5+j*.47,side*2.78,3.8,.18,.19,'27394c',11);
        b(0,9.08,side*2.8,3.9,.115,.12,'70e2ff',1);
      }
    }
  }
  if(name==='refinery') {
    for(const side of [-1,1]) {
      const x=3.48*side;
      for(let j=0;j<12;j++) {
        const t=j*Math.PI/6;
        b(x+3.07*Math.cos(t),side<0?7.62:9.82,3.07*Math.sin(t),.06,.86,.06,'dd9246',11);
        mesh.beam([x+3.07*Math.cos(t),side<0?8.04:10.24,3.07*Math.sin(t)],
          [x+3.07*Math.cos(t+Math.PI/6),side<0?8.04:10.24,3.07*Math.sin(t+Math.PI/6)],.062,'e6a555',11);
      }
    }
  }
}
