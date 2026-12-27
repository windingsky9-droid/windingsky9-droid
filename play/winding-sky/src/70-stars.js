/* =====================================================================
   8. The night. 5,045 stars, brightest first, six bytes each.
   ===================================================================== */
const STAR = { n: 0 };
function buildStars() {
  const raw = Uint8Array.from(atob(STARS64), c => c.charCodeAt(0)), n = raw.length / 6, a = new Float32Array(n * 7); STAR.dir = new Float32Array(n * 3); STAR.mag = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const b = i * 6, ra = (raw[b] | raw[b + 1] << 8) / 65536 * TAU, de = ((raw[b + 2] | raw[b + 3] << 8) / 65535 * 180 - 90) * DEG, m = raw[b + 4] / 255 * 8 - 1.5, bv = raw[b + 5] / 255 * 2.4 - .4;
    const x = Math.cos(de) * Math.cos(ra), y = Math.cos(de) * Math.sin(ra), z = Math.sin(de); STAR.dir.set([x, y, z], i * 3); STAR.mag[i] = m;
    a.set([x, y, z, Math.pow(10, -.4 * m), bv, (i * .618034) % 1, 0], i * 7);
  }
  STAR.n = n; STAR.vao = gl.createVertexArray(); gl.bindVertexArray(STAR.vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16); gl.bindVertexArray(null);
}
function drawStars() {
  if (F.uFx[3] < .02) return; const P = use('stars'), k = RT.h / 900;
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform4f(P.u.uStar, 3.1 * Math.max(k, .8), CAM.alt < 300 ? 1 : 0, mix(4.2, 30, sstep(300, 1000, CAM.alt)), 0); gl.bindVertexArray(STAR.vao); gl.drawArrays(gl.POINTS, 0, STAR.n); STATS.calls++; gl.disable(gl.BLEND);
}
