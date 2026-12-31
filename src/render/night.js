import { Batch } from './geometry.js?v=0.8.0';
import { circuit } from '../core/traffic.js';

// Blender's right, up, forward coordinates become forward, up, right.
export async function loadNightModels(){
  const response=await fetch(new URL('../../Unity/Models/night.mesh.gz?v=0.8.0',import.meta.url));
  if(!response.ok) throw Error('Cannot load the Night Drive models. Reload the game.');
  const bytes=new Uint8Array(await response.arrayBuffer());
  const stream=new Blob([bytes]).stream();
  const decoded=bytes[0]===31 ? stream.pipeThrough(new DecompressionStream('gzip')) : stream;
  return new Response(decoded).json();
}

export function model(parts,batch=new Batch(),offset=[0,0,0],wheel=false){
  for(const [color,kind,vertices,faces] of parts){
    const pts=vertices.map(([x,y,z])=>[z/10000+offset[0],y/10000+offset[1],x/10000+offset[2]]);
    for(const [a,b,c] of faces){
      const start=batch.data.length;
      batch.polygon([pts[a],pts[b],pts[c]],color,wheel?13:kind);
      if(!Number.isFinite(batch.data[start+3])) batch.data.length=start;
    }
  }
  return batch;
}

export function dashboard(models,upload){
  const dash=upload(model(models.Cabin)),rim=upload(model(models.Steering));
  const led=new Batch();
  led.box(0,0,.028,.003,.004,.056,'ff7027',1);
  const dial=upload(led);
  const digits=[63,6,91,79,102,109,125,7,127,111].map(mask=>{
    const mesh=new Batch();
    for(let j=0;j<7;j++) if(mask&(1<<j)){
      const vertical=j!==0 && j!==3 && j!==6;
      const z=j===1 || j===2 ? .011 : j===4 || j===5 ? -.011 : 0;
      const y=[.028,.014,-.014,-.028,-.014,.014,0][j];
      mesh.box(0,y,z,.001,vertical ? .026 : .004,vertical ? .004 : .023,'ff8225',1);
    }
    return upload(mesh);
  });
  return (eye,yaw,p,speed)=>{
    const at=(right,up,fwd)=>[eye[0]+Math.cos(yaw)*fwd-Math.sin(yaw)*right,
      eye[1]+up,eye[2]+Math.sin(yaw)*fwd+Math.cos(yaw)*right];
    dash(eye,yaw);
    rim(at(0,-.411,.54),yaw,undefined,0,p.frontAngle*5.2);
    const kmh=Math.round(speed*.45);
    for(let i=0;i<3;i++)digits[Math.floor(kmh/10**(2-i))%10](at((i-1)*.034,-.215,.682),yaw);
    for(const side of [-1,1]){
      const ratio=side<0 ? .13+.68*((kmh%54)/54):kmh/240;
      dial(at(.149*side,-.235,.671),yaw,undefined,0,(250*ratio-215)*Math.PI/180);
    }
  };
}

export function fleetModels(models,upload){
  return ['Taxi','Wagon','Sedan'].map(name=>{
    const car=model(models[name]);
    for(const axle of [-1.285,1.285]) for(const side of [-.87,.87])
      model(models.StreetWheel,car,[axle,.352,side],true);
    return upload(car);
  });
}

const route=circuit(15,21.75,140,106,32);
export function launches(time){
  return Array.from({length:4},(_,i)=>{
    const [x,z,h]=route.at(21+i*route.length/4+5.3*time);
    return [x,z,Math.cos(h),Math.sin(h)];
  });
}
