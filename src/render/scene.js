import { vertex, fragment, skyVertex, skyFragment } from './shaders.js';
import { minus, cross, unit, vehicle, beacon } from './geometry.js';
import { harbor } from './port.js';
import { nodes, position } from '../core/roads.js';

export function view(eye, target) {
  const forward = unit(minus(target, eye)),
    right = unit(cross(forward, [0, 1, 0])),
    up = cross(right, forward);
  return [0, 1, 2].flatMap((i) => [right[i], up[i], forward[i]]);
}

export function createScene(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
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
    sky = program(skyVertex, skyFragment);
  const aspectLoc = gl.getUniformLocation(sky, 'aspect');
  const loc = Object.fromEntries(
    [
      'eye',
      'driver',
      'camera',
      'lens',
      'heading',
      'goal',
      'time',
      'offset',
      'yaw',
      'boost',
      'sirens',
    ].map((k) => [k, gl.getUniformLocation(solid, k)]),
  );
  function upload(batch) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(batch.data), gl.STATIC_DRAW);
    [3, 3, 3, 1].forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, i * 12);
    });
    const count = batch.data.length / 10;
    return (offset = [0, 0, 0], yaw = 0) => {
      gl.uniform3fv(loc.offset, offset);
      gl.uniform1f(loc.yaw, yaw);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    };
  }
  const port = upload(harbor()),
    car = upload(vehicle(false)),
    patrol = upload(vehicle(true)),
    mark = upload(beacon());
  gl.enable(gl.DEPTH_TEST);
  return function render(run, time, cover, chase) {
    const ratio = Math.min(devicePixelRatio || 1, 1.8, 1920 / Math.max(canvas.clientWidth, 1));
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)),
      h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sky);
    gl.uniform1f(aspectLoc, w / h);
    gl.bindVertexArray(null);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    gl.useProgram(solid);
    const p = run.p,
      carPos = cover ? [122.5, 0, 55.75] : position(p),
      [x, , z] = carPos,
      yaw = p.heading;
    const end = position(nodes[run.goals[run.score] ?? run.goals.at(-1)]);
    const wide = w / h > 1.08;
    let eye, target, lens;
    if (cover) {
      const a = 0.89 + 0.165 * Math.sin(0.33 * time);
      const radius = wide ? 8.4 : 10.8;
      eye = [
        x + Math.cos(a) * radius,
        2.48 + 0.29 * Math.cos(time * 0.4),
        z + Math.sin(a) * radius,
      ];
      target = [x, 0.85, z];
      lens = wide
        ? [Math.min(1.56, 2.5 / (w / h)), 2.5, 0.395, -0.095]
        : [2.67, (2.67 * w) / h, 0, 0.16];
    } else if (chase) {
      const [fx, fz] = [Math.cos(yaw), Math.sin(yaw)];
      // Pull forward while cornering so the camera clears the inside warehouse.
      const length = 8 - 3.65 * Math.abs(fx * fz * 2);
      eye = [x - fx * length, 5.46, z - fz * length];
      target = [x + fx * 6, 0, z + fz * 6];
      lens = [1.38 / Math.max(w / h, 0.76), 1.38, 0, 0];
    } else {
      const dist = run.boost > 0 ? 1.08 : 1;
      eye = [x, 30 * dist, z + 15 * dist];
      target = [x, 0, z];
      lens = [1.54 / Math.max(w / h, 0.7), 1.54, 0, 0.015];
    }
    gl.uniform3fv(loc.eye, eye);
    gl.uniform3fv(loc.driver, carPos);
    gl.uniform3fv(loc.goal, end);
    gl.uniformMatrix3fv(loc.camera, false, view(eye, target));
    gl.uniform4fv(loc.lens, lens);
    gl.uniform1f(loc.heading, yaw);
    gl.uniform1f(loc.time, time);
    gl.uniform1f(loc.boost, run.boost > 0 ? 1 : 0);
    const [a, b] = run.cops.map(position);
    gl.uniform4f(loc.sirens, a[0], a[2], b[0], b[2]);
    port();
    if (!cover) {
      if (run.score < run.goals.length) mark(end, time * 1.9);
      for (const c of run.cops) patrol(position(c), c.heading);
    }
    car(carPos, yaw);
  };
}
