// The medal, lit live. Every pixel of the relief carries its true slope (exported from Blender), so the gold answers
// the pointer the way metal does: the lamps stay where they are and the reflections slide.
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 res, mid, tilt; uniform float R, turn, shade; uniform vec3 hot, deep, hot0, deep0; uniform float fade;
uniform sampler2D slopeA, tintA, slopeB, tintB;
out vec4 o;
const float PI = 3.14159265, EDGE = 1.012, HALF = 1.1015;
mat3 yaw(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 nod(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
float lamp(vec3 r, vec3 d, float k){ return exp(k * (dot(r, normalize(d)) - 1.)); }
vec3 room(vec3 r, float k){                                   // a dark room with a few soft lamps in it
  vec3 c = mix(vec3(.020, .024, .045), vec3(.11, .13, .20), smoothstep(-.5, 1., r.y));
  c += vec3(1., .85, .62) * 2.9 * lamp(r, vec3(-.62, .66, .50), k);
  c += vec3(1., .80, .55) * .75 * lamp(r, vec3(-.20, .30, .95), k * .35);
  c += vec3(.50, .70, 1.) * 1.5 * lamp(r, vec3(.90, .10, .42), k * .9);
  c += vec3(1., .62, .34) * 1.0 * lamp(r, vec3(.15, -.90, .42), k * .7);
  c += vec3(1., .95, .88) * 5.0 * lamp(r, vec3(.24, .36, .90), k * 9.);
  return c;
}
vec3 film(vec3 x){ return pow(clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.), vec3(1. / 2.2)); }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
vec4 face(vec2 q, mat3 M, bool b){
  vec2 uv = vec2(q.x, q.y + .03) / HALF * .5 + .5; uv.y = 1. - uv.y;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return vec4(0.);
  vec4 t = b ? texture(tintB, uv) : texture(tintA, uv);
  if (t.a < .02) return vec4(0.);
  vec3 g; for (int i = 0; i < 3; i++){ vec2 w = vec2((clamp(uv.x, .001, .999) + float(i)) / 3., uv.y); g[i] = b ? texture(slopeB, w).r : texture(slopeA, w).r; }
  vec2 n = g.xy * 2. - 1.; vec3 N = vec3(n, sqrt(max(.02, 1. - dot(n, n))));
  N = normalize(M * N); vec3 r = 2. * N.z * N - vec3(0., 0., 1.);
  float gold = smoothstep(.5, .72, min(t.r, t.g)), hollow = g.z * g.z;
  vec3 base = lin(t.rgb), c = base * room(r, mix(7., 15., gold)) * mix(.75, 1., gold) * mix(.25, 1., hollow) + base * .035 * hollow;
  c += (1. - gold) * room(r, 30.) * .035;                     // varnish over the enamel
  return vec4(c * 1.12, t.a);
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), q = (px - mid) / R; q.y = -q.y;
  float d = length(q), a = atan(q.y, q.x);
  // the ground: the same engraved enamel, spreading out from under the medal
  float w = 156., s = a * w + 2.6 * sin(d * 6.5), h = cos(s);
  float in1 = smoothstep(1.06, 1.12, d), calm = smoothstep(2.32, 2.36, d), band = in1 * (1. - calm);
  vec2 rad = q / max(d, .001), tan_ = vec2(-rad.y, rad.x);
  vec2 g = (tan_ * h * w / max(d, .2) * .010 + rad * h * 2.6 * 6.5 * cos(d * 6.5) * .010) * calm + rad * cos(d * 150.) * .10 * band;
  float fine = clamp(R * d / w * .32, 0., 1.); g *= fine;
  mat3 T = yaw(tilt.x * .5) * nod(tilt.y * .5);
  vec3 N = normalize(T * normalize(vec3(-g, 1.))), r = 2. * N.z * N - vec3(0., 0., 1.);
  vec3 H = lin(mix(hot0, hot, fade)), D = lin(mix(deep0, deep, fade));
  vec3 c = mix(H * .55, D, smoothstep(.9, 4.4, d)) * room(r, 6.) * mix(1.15, .55, band) + D * .10;
  c *= mix(.22, 1., smoothstep(.92, 1.55, length(q - vec2(.03, -.10))));     // the medal's own shadow
  c *= shade;
  // the medal, which turns over like a coin when you pick another
  float f = turn * PI, cs = cos(f), sn = sin(f); bool b = cs < 0.;
  float ac = max(abs(cs), .012), thick = .10 * sn;
  mat3 M = yaw(tilt.x + (b ? f - PI : f)) * nod(tilt.y);
  vec2 persp = vec2(1. - .05 * q.x * (tilt.x + sn), 1. + .05 * q.y * tilt.y);
  vec2 m = vec2((q.x - thick * .5 * (b ? 1. : -1.)) / ac, q.y / cos(tilt.y)) * persp; m.x /= mix(1., cos(tilt.x), 1. - sn);
  if (sn > .01) {                                             // the rim, seen from the side
    vec2 k = vec2((q.x + thick * .5 * (b ? 1. : -1.)) / ac, q.y);
    float y = sqrt(max(0., EDGE * EDGE - q.y * q.y)) * ac;
    if (abs(q.y) < EDGE && abs(q.x) < y + abs(thick) * .5) {
      vec3 E = normalize(vec3((b ? 1. : -1.) * .9, q.y * .8, .5)); vec3 er = 2. * E.z * E - vec3(0., 0., 1.);
      c = vec3(1., .60, .16) * room(er, 5.) * (.55 + .45 * step(.5, fract(asin(clamp(q.y / EDGE, -1., 1.)) * 30.)));
    }
  }
  vec4 t = face(m, M, b); c = mix(c, t.rgb, t.a);
  o = vec4(film(c), 1.);
}`;

export const STONE = {
  fire: ['#e0202c', '#4a040b'], earth: ['#0fa862', '#02361f'], air: ['#a14fe0', '#2c0a4d'], water: ['#1f74e6', '#04174d'],
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

export function press(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s };
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const U = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(prog, k) });
  const store = new Map();
  const texture = img => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src });
  return {
    gl,
    load: key => { if (!store.has(key)) store.set(key, Promise.all([picture(`zodiac/${key}-n.webp`), picture(`zodiac/${key}-c.webp`)]).then(([n, c]) => ({ n: texture(n), c: texture(c) }))); return store.get(key) },
    draw({ from, to, el0, el, turn = 1, mid, R, tilt = [0, 0], shade = 1, fade = 1 }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      [[from, 0], [to, 2]].forEach(([m, u]) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, m.n); gl.activeTexture(gl.TEXTURE1 + u); gl.bindTexture(gl.TEXTURE_2D, m.c) });
      ['slopeA', 'tintA', 'slopeB', 'tintB'].forEach((n, i) => gl.uniform1i(U[n], i));
      gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform2f(U.mid, ...mid); gl.uniform1f(U.R, R);
      gl.uniform2f(U.tilt, ...tilt); gl.uniform1f(U.turn, turn); gl.uniform1f(U.shade, shade); gl.uniform1f(U.fade, fade);
      gl.uniform3f(U.hot, ...rgb(STONE[el][0])); gl.uniform3f(U.deep, ...rgb(STONE[el][1])); gl.uniform3f(U.hot0, ...rgb(STONE[el0][0])); gl.uniform3f(U.deep0, ...rgb(STONE[el0][1]));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
