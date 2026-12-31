import { interpolateSpin } from '../core/wheels.js';
import { sample } from '../core/handling.js';
import { normalTexture, target as makeTarget } from './materials.js';
import { Exhaust, pointVertex, pointFragment } from './particles.js';
import {
  vertex,
  fragment,
  skyVertex,
  skyFragment,
  depthFragment,
  postFragment,
} from './shaders.js';
import { minus, cross, unit, vehicle, beacon, lamp } from './geometry.js?v=0.8.0';
import { dashboard, fleetModels, launches } from './night.js?v=0.8.0';
import { sea as denseSea } from './waterfront.js?v=0.8.0';
import { launch } from './channel.js?v=0.8.0';
import { Skids } from './skids.js';
import { harbor } from './port.js?v=0.8.0';
import { nodes, position } from '../core/roads.js';

export function view(eye, target) {
  const forward = unit(minus(target, eye)),
    right = unit(cross(forward, [0, 1, 0])),
    up = cross(right, forward);
  return [0, 1, 2].flatMap((i) => [right[i], up[i], forward[i]]);
}

export function createScene(canvas,models) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  if (!gl) throw Error('WebGL 2 is unavailable. Enable graphics acceleration and reload.');
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [stage, code] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const shader = gl.createShader(stage);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    return p;
  }
  const solid = program(vertex, fragment),
    depth = program(vertex, depthFragment),
    sky = program(skyVertex, skyFragment),
    post = program(skyVertex, postFragment),
    particles = program(pointVertex, pointFragment);
  const shadow = makeTarget(gl, true),
    mirror = makeTarget(gl),
    scene = makeTarget(gl),
    normal = normalTexture(gl);
  shadow.allocate(1024, 1024);
  mirror.allocate(480,270);
  const exhaust = new Exhaust();
  const pointArray = gl.createVertexArray(),
    pointBuffer = gl.createBuffer();
  gl.bindVertexArray(pointArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, exhaust.data.byteLength, gl.DYNAMIC_DRAW);
  [3, 4, 1].forEach((size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 32, [0, 12, 28][i]);
  });
  const locations = new Map();
  let current;
  function use(p) {
    current = p;
    gl.useProgram(p);
    if (!locations.has(p)) locations.set(p, new Map());
  }
  function u(key) {
    const m = locations.get(current);
    if (!m.has(key)) m.set(key, gl.getUniformLocation(current, key));
    return m.get(key);
  }
  function texture(key, slot, t) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(u(key), slot);
  }
  function upload(batch, instances) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const dynamic = batch instanceof Skids;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(batch.data), dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    [3, 3, 3, 1].forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, i * 12);
    });
    if (instances) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(instances), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, 0);
      gl.vertexAttribDivisor(4, 1);
    }
    const count = batch.data.length / 10;
    const parked = [0, 0, 0, 0];
    return (offset = [0, 0, 0], yaw = 0, spin = parked, front = 0, lean = 0, rear = 0) => {
      gl.uniform3fv(u('offset'), offset);
      gl.uniform1f(u('yaw'), yaw);
      gl.uniform4fv(u('spinAngles'), spin);
      gl.uniform1f(u('rear'), rear);
      gl.uniform1f(u('front'), front);
      gl.uniform1f(u('lean'), lean);
      gl.uniform1i(u('instanced'), instances ? 1 : 0);
      gl.bindVertexArray(vao);
      if (instances) gl.drawArraysInstanced(gl.TRIANGLES, 0, count, instances.length / 4);
      else if (dynamic) {
        if (batch.dirty) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.data.subarray(0, batch.count));
        }
        gl.drawArrays(gl.TRIANGLES, 0, batch.count / 10);
      } else gl.drawArrays(gl.TRIANGLES, 0, count);
    };
  }
  const portModel = harbor();
  const interior=dashboard(models,upload);
  const fleet=fleetModels(models,upload);
  const port = upload(portModel),
    skids = new Skids(),
    rubber = upload(skids),
    buildings = Object.values(portModel.buildings).map(({ mesh, instances }) => upload(mesh, instances)),
    lights = upload(lamp(), portModel.lamps),
    sea = upload(denseSea()),
    boat = upload(launch()),
    car = upload(vehicle(false)),
    patrol = upload(vehicle(true)),
    mark = upload(beacon());
  let width = 0,
    height = 0;
  function fullscreen() {
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }
  return function render(run, time, cover, chase, alpha = 1) {
    const ratio = Math.min(
      devicePixelRatio || 1,
      1.5,
      1600 / Math.max(1, canvas.clientWidth),
      1000 / Math.max(1, canvas.clientHeight),
    );
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)),
      h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (width !== w || height !== h) {
      canvas.width = width = w;
      canvas.height = height = h;
      scene.allocate(w, h);
    }

    const p = sample(run, alpha),
      carPos = cover ? [122.5, 0, 54.05] : position(p),
      [x, , z] = carPos,
      yaw = p.heading;
    skids.dirty = skids.update(run, p, x, z, cover);
    const units = run.cops.map((c) => {
      const prev = c.previous || c;
      const blend = (key) => prev[key] + alpha * (c[key] - prev[key]);
      return {
        x: blend('x'),
        y: blend('y'),
        heading: blend('heading'),
        front: blend('front'),
        roll: blend('roll'),
        spin: interpolateSpin(c, prev, alpha),
      };
    });
    const end = position(nodes[run.goals[run.score] ?? run.goals.at(-1)]);
    const wide = w / h > 1.08;
    const driverView=!cover && chase==='cockpit';
    const boats=launches(time);
    let eye, target, lens;
    if (cover) {
      // Keep the whole orbit inside the bridge cables and the near guardrail.
      const a = wide ? 0.69 + 0.10 * Math.sin(0.33 * time) : 0.44 + 0.045 * Math.sin(0.33 * time);
      const radius = wide ? 7.3 : 10.8;
      eye = [
        x + Math.cos(a) * radius,
        2.06 + 0.19 * Math.cos(time * 0.4),
        z + Math.sin(a) * radius,
      ];
      target = [x, 0.85, z];
      lens = wide
        ? [Math.min(1.56, 2.5 / (w / h)), 2.5, 0.395, -0.095]
        : [2.67, (2.67 * w) / h, 0, 0.16];
    } else if(driverView) {
      const fx=Math.cos(yaw), fz=Math.sin(yaw);
      eye=[x-.457*fx+.356*fz,1.375,z-.457*fz-.356*fx];
      target=[eye[0]+fx,eye[1]-.079,eye[2]+fz];
      lens=[1.52/Math.max(w/h,.8),1.52,0,0];
    } else if (chase) {
      const fx = Math.cos(p.cameraYaw),
        fz = Math.sin(p.cameraYaw);
      const arm = p.arm,
        look = (5.5 * arm) / 6.94;
      eye = [x - fx * arm, 4.17 + (6.94 - arm) * 0.48, z - fz * arm];
      target = [x + fx * look, 0, z + fz * look];
      lens = [1.38 / Math.max(w / h, 0.76), 1.38, 0, 0];
    } else {
      const dist = run.boost > 0 ? 1.08 : 1;
      eye = [x, 30 * dist, z + 15 * dist];
      target = [x, 0, z];
      lens = [1.54 / Math.max(w / h, 0.7), 1.54, 0, 0.015];
    }
    const cam = view(eye, target);
    function cameraUniforms() {
      gl.uniform3fv(u('eye'), eye);
      gl.uniformMatrix3fv(u('camera'), false, cam);
      gl.uniform4fv(u('lens'), lens);
    }
    function objects(isDepth,reflection=false) {
      use(isDepth ? depth : solid);
      cameraUniforms();
      gl.uniform1i(u('reflectPass'),reflection?1:0);
      gl.uniform1i(u('inCabin'),0);
      gl.uniform1i(u('depthPass'), isDepth ? 1 : 0);
      gl.uniform3fv(u('driver'), carPos);
      gl.uniform1f(u('time'), time);
      if (!isDepth) {
        gl.uniform3fv(u('goal'), end);
        gl.uniform1f(u('heading'), yaw);
        gl.uniform1f(u('boost'), run.boost > 0 ? 1 : 0);
        const [a, b] = units.map(position);
        gl.uniform4f(u('sirens'), a[0], a[2], b[0], b[2]);
        texture('shadowMap', 0, shadow.depth);
        texture('asphaltMap', 1, normal);
        gl.uniform4fv(u('launches[0]'),boats.flat());
        gl.uniform1f(u('rainfall'),run.wetness);
        gl.uniform2f(u('viewport'),w,h);
        texture('puddleMap',2,reflection ? normal : mirror.color);
        if(!reflection) sea();
      }
      if (!isDepth) gl.uniform1i(u('cutaway'), !cover && !reflection && !driverView ? 1 : 0);
      port();
      for (const draw of buildings) draw();
      lights();
      for (const [bx, bz, yaw] of [[117.4, 33, 0], [127.6, 72, 3.14], [117.4, 118, 0]]) {
        const phase = bx*.63 + bz*.94 - time*2.18;
        const heave = .18*Math.sin(phase) + .09*Math.sin(bx*1.27-bz*.52-time*1.72);
        boat([bx, -1.31+heave, bz], yaw, undefined, 0, .045*Math.cos(phase));
      }
      if(!reflection) for(const [bx,bz,dx,dz] of boats) {
        const phase=bx*.63+bz*.94-time*2.18;
        const heave=.18*Math.sin(phase)+.09*Math.sin(bx*1.27-bz*.52-time*1.72);
        boat([bx,-1.31+heave,bz],Math.atan2(dz,dx)-Math.PI/2,undefined,0,.055*Math.cos(phase));
      }
      if (!isDepth && !reflection && skids.count) rubber();
      if (!isDepth) gl.uniform1i(u('cutaway'), 0);
      if (!cover) {
        if (!isDepth && run.score < run.goals.length) mark(end, time * 1.9);
        for (const c of units) patrol(position(c), c.heading, c.spin, c.front, c.roll);
      }
      for(const c of run.fleet) {
        const pos=position(c);
        if(cover && Math.abs(pos[2]-55.75)<4 && Math.abs(pos[0]-x)<16) continue;
        if(Math.hypot(pos[0]-x,pos[2]-z)<90) fleet[c.model](pos,c.heading,[c.roll,c.roll,c.roll,c.roll],c.steer);
      }
      if(!driverView || isDepth || reflection) car(carPos, yaw, p.spin, p.frontAngle, p.lean, p.rearAngle);
      else {
        gl.uniform1i(u('inCabin'),1);
        interior(eye,yaw,p,run.speed);
        gl.uniform1i(u('inCabin'),0);
      }
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.buffer);
    gl.viewport(0, 0, 1024, 1024);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    objects(true);
    if(run.wetness>.005) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,mirror.buffer);
      gl.viewport(0,0,480,270);
      gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
      objects(false,true);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.buffer);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    use(sky);
    gl.uniform1f(u('aspect'), w / h);
    fullscreen();
    objects(false);
    const count = exhaust.update(run, time, carPos, cover);
    if (count) {
      use(particles);
      cameraUniforms();
      gl.uniform1f(u('height'), h);
      gl.bindVertexArray(pointArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, exhaust.data.subarray(0, count * 8));
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    use(post);
    gl.uniform1f(u('rainfall'),run.rain?1:0);
    gl.uniform1f(u('time'),time);
    gl.uniform1i(u('cockpit'),driverView?1:0);
    texture('scene', 0, scene.color);
    texture('zBuffer', 1, scene.depth);
    fullscreen();
  };
}
