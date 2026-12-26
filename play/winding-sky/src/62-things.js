/* =====================================================================
   9. Things that stand, swim or fly: one mesh, many copies. Every vertex is
   three groups of four numbers; so is every copy (where and how big, how it
   is turned, and four numbers of its own). One draw call per kind of thing.
   ===================================================================== */
const PLACE = `
in vec4 aPos, aNor, aUv, aI0, aI1, aI2;    // aI0: position, size. aI1: turn. aI2: its own numbers
vec3 turn(vec3 v) { return v + 2. * cross(aI1.xyz, cross(aI1.xyz, v) + aI1.w * v); }
vec3 place(vec3 p) { return aI0.xyz + turn(p) * aI0.w; }
`;
const LIT = `
vec3 lit(vec3 P, vec3 N, vec3 c, vec3 through) {   // sun or moon, the sky, and light that comes through thin things from behind
  vec3 key = keyLight(P) * shadowAt(P, N) * cloudShade(P); float nl = dot(N, uLgt.xyz);
  return c * (key * max(nl, 0.) + skyLight(normalize(P), N)) + through * key * max(-nl, 0.);
}
`;
function herd(v, idx, max) {
  const H = { n: 0, max, data: new Float32Array(max * 12), count: idx.length, vao: gl.createVertexArray(), buf: gl.createBuffer() }, vb = gl.createBuffer(), ib = gl.createBuffer();
  gl.bindVertexArray(H.vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 48, k * 16); }
  gl.bindBuffer(gl.ARRAY_BUFFER, H.buf); gl.bufferData(gl.ARRAY_BUFFER, H.data.byteLength, gl.DYNAMIC_DRAW);
  for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 48, k * 16); gl.vertexAttribDivisor(4 + k, 1); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); gl.bindVertexArray(null); return H;
}
function sendHerd(H) { if (!H.n) return; gl.bindBuffer(gl.ARRAY_BUFFER, H.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, H.data, 0, H.n * 12); }
function drawHerd(H) { if (!H.n) return; gl.bindVertexArray(H.vao); gl.drawElementsInstanced(gl.TRIANGLES, H.count, gl.UNSIGNED_SHORT, 0, H.n); STATS.calls++; STATS.tris += H.n * H.count / 3; }
/* right, up, back (three unit vectors at right angles) as a quaternion written at o[i] */
function quat(o, i, r, u, b) {
  const t = r[0] + u[1] + b[2]; let s;
  if (t > 0) { s = Math.sqrt(t + 1) * 2; o[i] = (u[2] - b[1]) / s; o[i + 1] = (b[0] - r[2]) / s; o[i + 2] = (r[1] - u[0]) / s; o[i + 3] = s / 4; }
  else if (r[0] > u[1] && r[0] > b[2]) { s = Math.sqrt(1 + r[0] - u[1] - b[2]) * 2; o[i] = s / 4; o[i + 1] = (u[0] + r[1]) / s; o[i + 2] = (b[0] + r[2]) / s; o[i + 3] = (u[2] - b[1]) / s; }
  else if (u[1] > b[2]) { s = Math.sqrt(1 + u[1] - r[0] - b[2]) * 2; o[i] = (u[0] + r[1]) / s; o[i + 1] = s / 4; o[i + 2] = (b[1] + u[2]) / s; o[i + 3] = (b[0] - r[2]) / s; }
  else { s = Math.sqrt(1 + b[2] - r[0] - u[1]) * 2; o[i] = (b[0] + r[2]) / s; o[i + 1] = (b[1] + u[2]) / s; o[i + 2] = s / 4; o[i + 3] = (r[1] - u[0]) / s; }
}
const pR = [0, 0, 0], pU = [0, 0, 0], pB = [0, 0, 0];
/* put copy k at p, facing along f, with its top towards up, leaning over by bank */
function putThing(H, k, p, size, f, up, bank, a, b, c, d) {
  const D = H.data, i = k * 12; scale(pB, f, -1); norm(pB, pB); cross(pR, up, pB); norm(pR, pR); cross(pU, pB, pR);
  if (bank) { spin(pU, pU, pB, bank); cross(pR, pU, pB); }
  D[i] = p[0]; D[i + 1] = p[1]; D[i + 2] = p[2]; D[i + 3] = size; quat(D, i + 4, pR, pU, pB); D[i + 8] = a; D[i + 9] = b; D[i + 10] = c; D[i + 11] = d;
}
