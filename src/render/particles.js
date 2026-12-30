// Pooled billboard particles. Simulation runs independently of the vehicle integrator.
export const pointVertex = `#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec4 tint;
layout(location=2) in float radius;
uniform mat3 camera;
uniform vec3 eye;
uniform vec4 lens;
uniform float height;
out vec4 rgba;
void main(){
  vec3 p=camera*(pos-eye);
  gl_Position=vec4(p.xy*lens.xy+lens.zw*p.z,1.001*p.z-.20,p.z);
  gl_PointSize=clamp(height*radius/max(.15,p.z),1.,70.);
  rgba=tint;
}`;
export const pointFragment = `#version 300 es
precision highp float;
in vec4 rgba;out vec4 result;
void main(){
  float r=length(gl_PointCoord-.5);
  result=vec4(rgba.rgb,rgba.a*(1.-smoothstep(.03,.5,r)));
}`;

export class Exhaust {
  slots = Array.from({ length: 160 }, () => ({ life: 0 }));
  data = new Float32Array(160 * 8);
  index = 0;
  last = -1;
  update(s, clock, [x, , z], cover) {
    const dt = Math.min(0.075, Math.max(0, clock - this.last));
    this.last = clock;
    const hot = s.boost > 0,
      drift = s.slip > 0.14,
      hit = s.impact > 0;
    if (!cover && dt > 0 && (hot || drift || hit)) {
      const a = s.p.heading,
        fx = Math.cos(a),
        fz = Math.sin(a);
      for (let i = 0; i < (hit ? 10 : 4); i++) {
        const side = i % 2 === 0 ? 0.68 : -0.68;
        const v = hit ? 7 : hot ? 10 : 2,
          life = (hot ? 0.23 : 0.53) * (0.67 + 0.65 * Math.random());
        Object.assign(this.slots[this.index++ % 160], {
          x: x - 2.24 * fx - side * fz,
          y: 0.29,
          z: z - 2.24 * fz + side * fx,
          life,
          total: life,
          vx: -fx * v + (Math.random() - 0.5) * (hit ? 12 : 2),
          vy: Math.random() * (hit ? 6 : 1.65),
          vz: -fz * v + (Math.random() - 0.5) * (hit ? 12 : 2),
          color: hit ? [1, 0.38, 0.04] : hot ? [0.06, 0.68, 1] : [0.44, 0.54, 0.65],
          size: hit ? 0.065 : hot ? 0.23 : 0.56,
        });
      }
    }
    let n = 0;
    for (const p of this.slots) {
      if (cover) p.life = 0;
      if ((p.life -= dt) <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const f = p.life / p.total;
      this.data.set([p.x, p.y, p.z, ...p.color, f * 0.69, p.size * (1.4 - f * 0.6)], n++ * 8);
    }
    return n;
  }
}
