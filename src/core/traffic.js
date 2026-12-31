import { contact } from './contact.js';
import { project, SCALE } from './roads.js';

// Metres along consecutive lines and tangent quarter circles. The two
// bridge crossings use different lanes from the clockwise perimeter.
export function circuit(x,z,width,height,radius,backwards=false) {
  const arc=radius*Math.PI/2, length=2*(width+height)+4*arc;
  const corners=[[x,z],[x+width,z],[x+width,z+height],[x,z+height]];
  function at(distance){
    let left=(((backwards?-distance:distance)%length)+length)%length;
    for(let i=0;i<4;i++){
      const straight=i%2===0?width:height;
      const a=i*Math.PI/2;
      if(left<=straight){
        const [cx,cz]=corners[i];
        return [cx+Math.cos(a)*left+radius*Math.sin(a),
          cz+Math.sin(a)*left-radius*Math.cos(a),a+(backwards?Math.PI:0),0];
      }
      left-=straight;
      if(left<=arc || i===3){
        const heading=a+left/radius, [cx,cz]=corners[(i+1)%4];
        return [cx+radius*Math.sin(heading),cz-radius*Math.cos(heading),
          heading+(backwards?Math.PI:0),(backwards?-1:1)*Math.atan(2.57/radius)];
      }
      left-=arc;
    }
  }
  return {length,at};
}

export function cityFleet(){
  const cars=[];
  for(const [path,count,start] of [[circuit(15,22.75,140,104,3.68),5,12],
    [circuit(40,41.75,40,66,3.68),3,19],[circuit(115,60.75,40,28,6.62,true),2,16]]){
    for(let i=0;i<count;i++){
      // Leave the east end of bridge 34 clear for the interceptor.
      const distance=start+path.length*i/count-(cars.length===2?12:0);
      const [x,z,heading]=path.at(distance);
      cars.push({path,distance,x:x/SCALE,y:z/SCALE,heading,steer:0,speed:0,roll:0,model:cars.length%3});
    }
  }
  return cars;
}

export function advanceFleet(s,dt) {
  for(const c of s.fleet){
    const grip=1-.22*s.wetness;
    const look=4+c.speed*.46+c.speed*c.speed/(15*grip);
    const [tx,tz]=c.path.at(c.distance+look);
    const ahead={x:tx/SCALE,y:tz/SCALE,heading:c.heading};
    const blocked=other=>other!==c && contact(ahead,other);
    const halt=blocked(s.p)||s.cops.some(blocked)||s.fleet.some(blocked);
    const corner=c.path.at(c.distance+4)[3];
    const goal=halt?0:(corner?4.15:6.8+c.model*.68)*Math.sqrt(grip);
    c.speed+=Math.min(2.8*grip*dt,Math.max(-9*grip*dt,goal-c.speed));
    const ds=c.speed*dt, [x,z,heading,steer]=c.path.at(c.distance+ds);
    const next={x:x/SCALE,y:z/SCALE,heading};
    if(contact(next,s.p)||s.cops.some(p=>contact(next,p))){
      c.speed=0;
      continue;
    }
    c.distance+=ds;
    c.roll+=ds/.348;
    c.steer+=(steer-c.steer)*-Math.expm1(-dt*10);
    Object.assign(c,next);
  }
}

// Protect the assisted path from displacement. In free steering, resolve the
// normal component of an impact without dragging the player along the route.
export function resolveFleet(s){
  for(const c of s.fleet){
    for(const body of [s.p,...s.cops]){
      const hit=contact(body,c);
      if(!hit) continue;
      c.speed=0;
      if(body===s.p && s.free){
        const {nx,ny,depth}=hit;
        const {px,py}=project(body.x-nx*(depth+.1),body.y-ny*(depth+.1),22);
        body.x=px; body.y=py;
        const impact=Math.max(0,nx*s.vx+ny*s.vy);
        s.vx-=impact*nx; s.vy-=impact*ny;
        if(impact>3) s.impact=.13;
      }
      if(contact(body,c)){
        const {px,py}=project(c.x+hit.nx*(hit.depth+.2),c.y+hit.ny*(hit.depth+.2),22);
        c.x=px; c.y=py;
      }
    }
  }
}

export function roadGrip(wet,speed){
  return 1-wet*(.22+.095*Math.min(1,Math.max(0,(Math.abs(speed)-6)/23)));
}
