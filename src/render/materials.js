// A periodic, multi-octave height field. Store tangent normals in RGB and height in A.
export function asphalt(size = 256) {
  let seed = 232;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const field = new Float32Array(size * size),
    out = new Uint8Array(size * size * 4);
  for (const [n, gain] of [
    [4, 0.23],
    [8, 0.13],
    [16, 0.12],
    [32, 0.13],
    [64, 0.13],
    [128, 0.12],
    [256, 0.14],
  ]) {
    const lattice = Float32Array.from({ length: n * n }, rand);
    const read = (x, y) => lattice[(y % n) * n + (x % n)];
    const mix = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x * n) / size,
          v = (y * n) / size,
          i = Math.floor(u),
          j = Math.floor(v);
        field[y * size + x] +=
          gain *
          mix(
            mix(read(i, j), read(i + 1, j), u - i),
            mix(read(i, j + 1), read(i + 1, j + 1), u - i),
            v - j,
          );
      }
  }
  const at = (x, y) => field[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const a = (at(x - 1, y) - at(x + 1, y)) * 2.2,
        b = (at(x, y - 1) - at(x, y + 1)) * 2.2;
      const scale = 127 / Math.hypot(a, b, 1),
        i = 4 * (y * size + x);
      out[i] = 128 + a * scale;
      out[i + 1] = 128 + b * scale;
      out[i + 2] = 128 + scale;
      out[i + 3] = 255 * at(x, y);
    }
  return out;
}
export function normalTexture(gl) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, asphalt());
  gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
export function target(gl, shadow = false) {
  const buffer = gl.createFramebuffer(),
    depth = gl.createTexture(),
    color = shadow ? null : gl.createTexture();
  function allocate(w, h) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    for (const texture of [depth, color]) {
      if (!texture) continue;
      const z = texture === depth;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        z ? gl.DEPTH_COMPONENT24 : gl.RGBA8,
        w,
        h,
        0,
        z ? gl.DEPTH_COMPONENT : gl.RGBA,
        z ? gl.UNSIGNED_INT : gl.UNSIGNED_BYTE,
        null,
      );
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, p, z ? gl.NEAREST : gl.LINEAR);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        z ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        texture,
        0,
      );
    }
    if (shadow) {
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
    }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Graphics framebuffer unavailable');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  return { buffer, depth, color, allocate };
}
