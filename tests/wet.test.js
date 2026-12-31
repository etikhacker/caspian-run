import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { contact } from '../src/core/contact.js';
import { create, tick } from '../src/core/run.js';
import { cityFleet, roadGrip } from '../src/core/traffic.js';
import { launches,model } from '../src/render/night.js';
import { project } from '../src/core/roads.js';

test('rain lengthens a stop at the same initial velocity and dries gradually',()=>{
  const distances=[];
  for(const rain of [false,true]){
    const s=create(true,{rain});
    const x=s.p.x;
    s.vx=20;
    s.input[1]=true;
    for(let i=0;i<240 && s.vx>0;i++) tick(s,1/120);
    assert.ok(s.vx<=.01);
    distances.push((s.p.x-x)/8);
    assert.equal(roadGrip(s.wetness,-22),roadGrip(s.wetness,22));
    if(rain){
      s.rain=false;
      tick(s,1/120);
      assert.ok(s.wetness>.9 && s.wetness<1);
      for(let i=0;i<260;i++) tick(s,1/120);
      assert.equal(s.wetness,0);
    }
  }
  assert.ok(distances[1]>distances[0]*1.15);
});

test('all ten civilian paths loop on existing roads with continuous heading',()=>{
  const cars=cityFleet();
  assert.equal(cars.length,10);
  for(const path of new Set(cars.map(c=>c.path))){
    let prev=path.at(0);
    for(let t=.25;t<path.length+1;t+=.25){
      const [x,z,yaw]=path.at(t);
      assert.ok(project(x*8,z*8,20).error<.001);
      assert.ok(Math.hypot(x-prev[0],z-prev[1])<.251);
      assert.ok(Math.cos(yaw-prev[2])>.99);
      prev=[x,z,yaw];
    }
  }
  const s=create(true,{rain:true,city:true});
  for(const c of s.fleet){
    for(const body of [s.p,...s.cops,...s.fleet]) if(c!==body) assert.equal(contact(c,body),null);
  }
  for(let i=0;i<300;i++) tick(s,1/120);
  assert.ok(s.fleet.every(c=>c.roll>1));
});

test('patrol wheels rotate independently and follow a curved turn in rain',()=>{
  const s=create(true,{rain:true});
  let lock=0;
  for(let i=0;i<2000;i++){
    tick(s,1/120);
    for(const c of s.cops) lock=Math.max(lock,Math.abs(c.front));
  }
  assert.ok(lock>.1);
  assert.ok(s.cops.every(c=>c.spin.every(w=>Math.abs(w)>1)));
  assert.ok(s.cops.some(c=>Math.abs(c.spin[0]-c.spin[1])>.2));
});

test('shared cockpit and civilian Blender geometry can be decoded by WebGL',()=>{
  const models=JSON.parse(gunzipSync(readFileSync(new URL('../Unity/Models/night.mesh.gz',import.meta.url))));
  for(const key of ['Cabin','Steering','Taxi','Sedan','Wagon','StreetWheel']){
    const {data}=model(models[key]);
    assert.ok(data.length>1000 && data.every(Number.isFinite));
  }
  assert.equal(launches(0).length,4);
  assert.notDeepEqual(launches(0),launches(1));
});
