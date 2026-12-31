// Reuse the exact indexed Blender exports and harbor generator from the web game.
import { readFileSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { harbor } from '../src/render/port.js';
import { vehicle, lamp, beacon } from '../src/render/geometry.js';
import { sea, quayDetails, facade, cityShore } from './waterfront.mjs';
import { launch } from '../src/render/channel.js';
import { nodes, position } from '../src/core/roads.js';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
mkdirSync('Assets/Resources',{recursive:true});
const chunks=[];
function number(n){
  const b=Buffer.alloc(4);
  b.writeInt32LE(n);
  chunks.push(b);
}
function floats(ns){
  assert(ns.every(Number.isFinite));
  const b=Buffer.alloc(ns.length*4);
  ns.forEach((v,i)=>b.writeFloatLE(v,i*4));
  chunks.push(b);
}
function text(s){
  const b=Buffer.from(s,'utf8');
  number(b.length);
  chunks.push(b);
}
const meshes=[];
function add(name,data,instances=[0,0,0,0]){
  assert(data.length>0 && data.length%30===0 && instances.length%4===0);
  meshes.push({name,data,instances});
}
const port=harbor({skyline:false});
cityShore(port);
quayDetails(port);
add('Quay',port.data);
add('Lamp',lamp().data,port.lamps);
for(const [id,{mesh,instances}] of Object.entries(port.buildings)) {
  facade(id,mesh);
  add(id,mesh.data,instances);
}
add('Sea',sea().data);
add('Launch',launch().data,[117.4,0,33,0,127.6,0,72,Math.PI,117.4,0,118,0]);
add('Drop',beacon().data);
for(const police of [false,true]){
  const data=vehicle(police).data;
  const parts=[[],[],[],[],[]];
  for(let i=0;i<data.length;i+=30){
    const wheel=data[i+9]===8||data[i+9]===9;
    const front=data[i]>0, right=data[i+2]>0;
    const part=wheel?1+(front?2:0)+(right?1:0):0;
    for(let j=i;j<i+30;j+=10){
      const [x,y,z,nx,ny,nz,r,g,b,kind]=data.slice(j,j+10);
      parts[part].push(z-(wheel?(right ? .94:-.94):0),y-(wheel ? .391:0),
        x-(wheel?(front?1.46:-1.46):0),nz,ny,nx,r,g,b,kind);
    }
  }
  parts.forEach((p,i)=>add((police?'Unit':'GT')+i,p));
}
// Blender export is right / up / forward in tenths of a millimetre.
const night=JSON.parse(gunzipSync(readFileSync('Models/night.mesh.gz')).toString());
for (const [key,parts] of Object.entries(night)) {
  const data=[];
  for (const [tint,kind,points,faces] of parts) {
    const rgb=tint.match(/../g).map(s=>parseInt(s,16)/255);
    for (const face of faces) {
      const [a,b,c]=face.map(i=>points[i].map(n=>n/10000));
      const u=b.map((v,i)=>v-a[i]), v=c.map((w,i)=>w-a[i]);
      const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const area=Math.hypot(...normal);
      if (area<1e-10) continue;
      for (const p of [a,b,c]) data.push(...p,...normal.map(n=>n/area),...rgb,kind);
    }
  }
  add(key,data);
}
text('CASPIAN-1');
number(nodes.length);
for(const n of nodes){
  const [x,,z]=position(n);
  floats([x,-z]);
  for(let i=0;i<4;i++)number(n.roads[i]?.id??-1);
}
number(meshes.length);
for(const {name,data,instances} of meshes){
  text(name);
  number(instances.length/4);
  floats(instances);
  number(data.length/10);
  const packed=Buffer.alloc(data.length/10*28);
  for(let i=0,o=0;i<data.length;i+=10,o+=28){
    const flip=(Object.hasOwn(night,name)||/^(GT|Unit)/.test(name))?1:-1;
    assert(data[i+9]>=0 && data[i+9]<=12);
    for(let k=0;k<6;k++){
      assert(Number.isFinite(data[i+k]));
      packed.writeFloatLE(data[i+k]*(k%3===2?flip:1),o+4*k);
    }
    for(let k=0;k<3;k++)packed[o+24+k]=Math.round(data[i+6+k]*255);
    packed[o+27]=data[i+9];
  }
  chunks.push(packed);
}
const packed=gzipSync(Buffer.concat(chunks),{level:6});
writeFileSync('Assets/Resources/Harbor.bytes',packed);
copyFileSync('../assets/nitro.mp3','Assets/Resources/Nitro.mp3');
console.log(nodes.length,'nodes,',meshes.length,'meshes,',packed.length,'bytes');
