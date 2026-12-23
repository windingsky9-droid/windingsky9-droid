/* =====================================================================
   2. A thin WebGL2 layer: programs that compile in parallel, two uniform
   blocks described once and shared by JavaScript and GLSL, and textures.
   ===================================================================== */
const canvas = document.getElementById('view');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
const EXT = gl ? {
  f32: gl.getExtension('EXT_color_buffer_float'), f16: gl.getExtension('EXT_color_buffer_half_float'),
  par: gl.getExtension('KHR_parallel_shader_compile'), aniso: gl.getExtension('EXT_texture_filter_anisotropic'),
  timer: gl.getExtension('EXT_disjoint_timer_query_webgl2'), info: gl.getExtension('WEBGL_debug_renderer_info'),
} : {};

/* One list describes each block; it becomes both the GLSL text and the views JavaScript writes through. */
function block(name, slot, fields) {
  let n = 0, src = `layout(std140) uniform ${name} {\n`; const at = {};
  for (const [type, id, count] of fields) {
    const size = (type === 'mat4' ? 16 : 4) * (count || 1);
    at[id] = [n, size]; n += size; src += `  ${type} ${id}${count ? `[${count}]` : ''};\n`;
  }
  const data = new Float32Array(n), v = {};
  for (const id in at) v[id] = data.subarray(at[id][0], at[id][0] + at[id][1]);
  const buf = gl && gl.createBuffer();
  if (gl) { gl.bindBuffer(gl.UNIFORM_BUFFER, buf); gl.bufferData(gl.UNIFORM_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, slot, buf); }
  return { name, slot, v, src: src + '};\n', push() { gl.bindBuffer(gl.UNIFORM_BUFFER, buf); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data); } };
}
const FRAME = block('Frame', 0, [
  ['mat4', 'uVP'], ['mat4', 'uIVP'], ['mat4', 'uPVP'], ['mat4', 'uShA'], ['mat4', 'uShB'], ['mat4', 'uEnvM'], ['mat4', 'uSkyM'],
  ['vec4', 'uCam'], ['vec4', 'uCamR'], ['vec4', 'uCamU'], ['vec4', 'uCamF'],
  ['vec4', 'uSun'], ['vec4', 'uMoon'], ['vec4', 'uLgt'], ['vec4', 'uTime'], ['vec4', 'uRes'], ['vec4', 'uBird'], ['vec4', 'uFx'], ['vec4', 'uWind'], ['vec4', 'uMisc']]);
const WORLD = block('World', 1, [
  ['vec4', 'uSeed'], ['vec4', 'uLand'], ['vec4', 'uRel'], ['vec4', 'uRel2'], ['vec4', 'uClim'], ['vec4', 'uVolc'],
  ['vec4', 'uPal', 10], ['vec4', 'uLeaf', 8], ['vec4', 'uWatA'], ['vec4', 'uWatS'],
  ['vec4', 'uBR'], ['vec4', 'uBM'], ['vec4', 'uBO'], ['vec4', 'uCl'], ['vec4', 'uCl2'], ['vec4', 'uRivA'], ['vec4', 'uRivG']]);
const F = FRAME.v, W = WORLD.v;

const PROGS = {}, PROGS_SRC = {}, SAMPLERS = {};           // sampler name -> texture unit, fixed for the whole program
let nextUnit = 0;
const unit = name => SAMPLERS[name] ??= nextUnit++;
function program(name, vs, fs) {
  PROGS_SRC[name + 'V'] = vs; const p = gl.createProgram(), mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; };
  PROGS[name] = { name, p, v: mk(gl.VERTEX_SHADER, vs), f: mk(gl.FRAGMENT_SHADER, fs), ready: false, u: {} };
  ['aPos', 'aNor', 'aUv', 'aMat', 'aI0', 'aI1', 'aI2'].forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p); return PROGS[name];
}
const linked = P => !EXT.par || gl.getProgramParameter(P.p, EXT.par.COMPLETION_STATUS_KHR);
function finish(P) {
  if (P.ready) return P;
  if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) {
    const log = (gl.getShaderInfoLog(P.v) || '') + (gl.getShaderInfoLog(P.f) || '') + (gl.getProgramInfoLog(P.p) || '');
    throw new Error(`Shader "${P.name}": ${log.slice(0, 900)}`);
  }
  gl.useProgram(P.p);
  for (const b of [FRAME, WORLD]) { const i = gl.getUniformBlockIndex(P.p, b.name); if (i !== gl.INVALID_INDEX) gl.uniformBlockBinding(P.p, i, b.slot); }
  const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(P.p, i), id = a.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(P.p, a.name);
    if (!loc) continue;
    P.u[id] = loc;
    if ([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW].includes(a.type)) gl.uniform1i(loc, unit(id));
  }
  gl.deleteShader(P.v); gl.deleteShader(P.f); P.ready = true; return P;
}
const bound = [];                         // skip redundant texture binds
function bind(name, target, tex) {
  const u = unit(name);
  if (bound[u] === tex) return;
  gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(target, tex); bound[u] = tex;
}
const unbindAll = () => { for (let i = 0; i < bound.length; i++) bound[i] = undefined; };

function tex2D(w, h, ifmt, fmt, type, filter, wrap, data = null, levels = 1) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, levels, ifmt, w, h);
  if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, fmt, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}
function texCube(n, ifmt, levels) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP, levels, ifmt, n, n);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t;
}
const mips = (target, t) => { gl.activeTexture(gl.TEXTURE31); gl.bindTexture(target, t); gl.generateMipmap(target); };
function fbo(colors, depth) {
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  colors.forEach((c, i) => c.rb ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, c.rb) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0));
  if (depth) depth.rb ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth.rb) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
  return f;
}
const emptyVAO = gl && gl.createVertexArray();
const STATS = { calls: 0, tris: 0 };
function fullscreen() { gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); STATS.calls++; }
