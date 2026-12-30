// A bounded ring of tire ribbons, in world metres. Each segment is two quads.
const stride = 12 * 10;
export class Skids {
  data = new Float32Array(256 * stride);
  count = 0;
  cursor = 0;
  update(run, p, x, z, cover) {
    if (this.run !== run || cover) {
      this.run = run;
      this.count = this.cursor = 0;
      this.last = null;
    }
    if (cover || !run.skid) {
      this.last = null;
      return false;
    }
    const c = Math.cos(p.heading), s = Math.sin(p.heading);
    const rear = { x: x - 1.46*c, z: z - 1.46*s, c, s };
    const prev = this.last;
    if (prev && Math.hypot(prev.x - rear.x, prev.z - rear.z) < 0.22) return false;
    this.last = rear;
    if (!prev || Math.hypot(prev.x - rear.x, prev.z - rear.z) > 4) return false;
    let i = this.cursor;
    const vertex = (at, d) => {
      this.data.set([at.x - d * at.s, 0.038, at.z + d * at.c, 0, 1, 0, 0.05, 0.06, 0.09, 10], i);
      i += 10;
    };
    for (const d of [-0.94, 0.94]) {
      vertex(prev, d - 0.125);
      vertex(prev, d + 0.125);
      vertex(rear, d + 0.125);
      vertex(prev, d - 0.125);
      vertex(rear, d + 0.125);
      vertex(rear, d - 0.125);
    }
    this.count = Math.max(i, this.count);
    this.cursor = i % this.data.length;
    return true;
  }
}
