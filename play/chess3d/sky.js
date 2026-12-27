/* Eight moving skies. Drawn small and stretched, so they cost little; the stars are real points and stay sharp. */
import * as THREE from 'three';
export const SKIES = [
  ['nebula', 'Nebula', '#6a3fd0,#d38b4a'], ['earth', 'Above Earth', '#1f6fd0,#dff2ff'], ['galaxy', 'Galaxy', '#2b2f78,#ffcf7a'], ['zodiac', 'Zodiac', '#0d1a4a,#f2b84b'],
  ['aurora', 'Aurora', '#0b3a4a,#41f0a8'], ['clouds', 'Golden clouds', '#e0705a,#ffd9a0'], ['sea', 'Deep sea', '#04415f,#4fd6d8'], ['calm', 'Calm', '#0a0f2a,#1b2550']];
const FRAG = `
precision highp float; varying vec2 vUv; uniform float uT,uMix; uniform int uA,uB; uniform vec3 uCam,uR,uU,uF;
float h1(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+vec3(1.7,9.2,3.3);a*=.5;}return s;}
float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*ns(p);p=p*2.1+vec3(4.1,1.3,7.7);a*=.5;}return s;}
vec2 ground(vec3 d,float h){return uCam.xz+d.xz*(uCam.y+h)/max(-d.y,.04);}
vec3 nebula(vec3 d){vec3 p=d*2.1+vec3(0,uT*.005,0);vec3 w=vec3(f3(p),f3(p+5.2),f3(p+9.1));float f=fb(p+2.2*w+uT*.006);
 float lane=smoothstep(.62,.40,fb(p*1.7+w*1.2+7.));vec3 c=mix(vec3(.003,.004,.018),vec3(.035,.018,.13),smoothstep(.36,.60,f));c=mix(c,vec3(.20,.055,.26),smoothstep(.50,.72,f)*smoothstep(.3,.6,w.x));
 c+=vec3(.95,.42,.12)*pow(smoothstep(.54,.84,f),2.6)*.85;c+=vec3(.02,.24,.36)*pow(smoothstep(.46,.74,w.y),2.2)*.6;return c*(.35+.75*lane);}
float ridge(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*(1.-abs(2.*ns(p)-1.));p=p*2.1+vec3(3.1,7.7,1.9);a*=.5;}return s;}
vec3 earth(vec3 d){float a=1.30;vec3 o=vec3(0,a,0);float b=dot(o,d),q=b*b-(a*a-1.);vec3 sun=normalize(vec3(-.55,.46,-.42));
 float rim=sqrt(max(a*a-b*b,0.));vec3 air=vec3(.12,.42,1.)*exp(-max(rim-1.,0.)*34.)*1.1*step(b,0.);
 if(q<0.||b>0.)return vec3(.002,.003,.012)+air;
 vec3 n=o+d*(-b-sqrt(q));float ang=uT*.010+.6;mat2 m=mat2(cos(ang),sin(ang),-sin(ang),cos(ang));vec3 g=n;g.yz=m*g.yz;
 float l=fb(g*3.6+1.3)+.10*ns(g*34.)-.05,land=smoothstep(.535,.550,l),day=smoothstep(-.12,.38,dot(n,sun)),hi=ns(g*70.);
 vec3 sea=mix(vec3(.004,.030,.11),vec3(.01,.16,.27),smoothstep(.44,.54,l)),gr=mix(vec3(.035,.11,.035),vec3(.30,.21,.10),smoothstep(.56,.68,l+.10*hi));gr*=.75+.5*hi;
 vec3 c=mix(sea,gr,land);vec3 w=vec3(f3(g*4.+uT*.006),f3(g*4.+4.),f3(g*4.+8.));float cl=smoothstep(.50,.74,fb(g*8.+3.2*w))*(.65+.5*ns(g*60.));
 float spec=pow(max(dot(reflect(d,n),sun),0.),60.)*(1.-land);c=c*(.02+1.15*day)+vec3(1.,.85,.6)*spec*.8;c=mix(c,vec3(.92,.96,1.)*(.02+1.0*day),clamp(cl,0.,1.)*.92);
 c+=vec3(1.,.62,.22)*step(.74,ns(g*210.))*smoothstep(.45,.7,ns(g*22.))*land*(1.-day)*(1.-cl)*1.6;
 float fr=1.-max(dot(n,-d),0.);c=mix(c,vec3(.16,.46,1.)*(.10+day),pow(fr,3.)*.85);return c;}
vec3 galaxy(vec3 d){vec3 c=vec3(.002,.002,.012)+vec3(.014,.008,.04)*f3(d*3.);if(d.y>-.03)return c;vec2 p=ground(d,34.)*.036;p.y+=.50;float r=length(p)+.001,a=atan(p.y,p.x)-uT*.016;
 float n=fb(vec3(p*4.2,1.)),k=a*2.+log(r+.05)*5.2+n*2.2,arm=pow(.5+.5*cos(k),3.),dust=pow(.5+.5*cos(k-.9),5.)*smoothstep(.38,.62,n);float body=exp(-r*1.25);
 vec3 blue=vec3(.20,.38,1.),pink=vec3(1.,.30,.55),knot=pink*pow(smoothstep(.55,.80,fb(vec3(p*11.,3.))),1.5)*2.2;c+=(blue*(.10+2.3*n*n)+knot)*arm*body*1.15;c+=vec3(.22,.20,.34)*body*.10;c*=1.-.78*dust;
 c+=vec3(.9,.95,1.)*pow(smoothstep(.80,1.,ns(vec3(p*120.,2.))),3.)*(arm+.10)*body*3.;c+=vec3(1.,.80,.52)*exp(-r*r*46.)*1.5+vec3(1.,.55,.26)*exp(-r*7.5)*.50;return c*smoothstep(-.03,-.24,d.y)+vec3(.002,.002,.012);}
vec3 au(vec3 d){vec3 c=mix(vec3(.003,.014,.040),vec3(.003,.005,.018),clamp(d.y*1.4,0.,1.));float y=max(d.y,.05);
 for(int i=0;i<18;i++){float h=1.+float(i)*.055;vec2 p=d.xz/y*h*1.35;float w=f3(vec3(p*.55,uT*.02)),b=p.x*.8+2.6*sin(p.y*.55+uT*.05)+5.*(w-.45);float s=exp(-abs(mod(b+3.,6.)-3.)*7.);
  float ray=.35+.9*pow(ns(vec3(p.x*6.,p.y*6.,uT*.10)),2.);c+=mix(vec3(.02,1.,.42),vec3(.62,.10,1.),pow(float(i)/17.,1.3))*s*ray*.085*(1.-float(i)/24.);}return c;}
vec3 aurora(vec3 d){if(d.y>0.)return au(d);vec2 g=ground(d,3.);vec3 r=vec3(d.x,-d.y,d.z);r.xz+=.035*(vec2(ns(vec3(g*1.6,uT*.3)),ns(vec3(g*1.6+9.,uT*.3)))-.5);return au(normalize(r))*.95+vec3(.0,.005,.012);}
const mat3 TURN=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float soft(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*ns(p);p=TURN*p*2.02+vec3(1.7,9.2,3.3);a*=.5;}return s;}
float deck(vec2 g){vec3 p=vec3(g,uT*.010);float w=soft(p*.9+3.);return smoothstep(.34,.74,soft(p*1.5+w*1.7));}
vec3 clouds(vec3 d){vec3 sky=mix(vec3(1.,.56,.30),vec3(.20,.13,.42),smoothstep(0.,.65,d.y));if(d.y>0.)return sky;vec2 g=ground(d,20.)*.085+vec2(uT*.010,uT*.004);
 float h=deck(g);vec2 s=vec2(-.75,-.65);float lit=clamp(.46+(h-deck(g+s*.09))*1.5+(h-deck(g+s*.26))*.7,0.,1.);
 vec3 c=mix(vec3(.030,.030,.115),vec3(.20,.10,.27),smoothstep(.0,.35,h));vec3 sun=mix(vec3(.42,.17,.33),vec3(1.,.52,.28),smoothstep(.22,.60,lit));sun=mix(sun,vec3(1.,.90,.72),smoothstep(.58,.95,lit));c=mix(c,sun,smoothstep(.16,.62,h));
 return mix(c,sky,smoothstep(-.24,-.02,d.y));}
vec3 sea(vec3 d){vec2 g=ground(d,9.)*.16;float t=uT*.35;float a=ns(vec3(g*3.+vec2(t*.3,0),t*.5)),b=ns(vec3(g*3.4-vec2(0,t*.25)+4.,t*.45));float k=pow(1.-abs(a-b),16.);
 float far=exp(-length(g)*.33);vec3 c=mix(vec3(.002,.035,.085),vec3(.01,.22,.27),far)+vec3(.25,.95,.85)*k*far*.42;c+=vec3(.10,.42,.46)*pow(f3(vec3(d.x*7.+d.y*3.,d.z*2.,uT*.05)),4.)*1.6*smoothstep(-.9,.1,d.y);return c;}
vec3 zodiac(vec3 d){float n=fb(d*2.4+3.);vec3 c=mix(vec3(.004,.007,.040),vec3(.018,.040,.170),smoothstep(.3,.75,n));return c+vec3(.30,.17,.04)*pow(smoothstep(.55,.9,fb(d*4.+8.)),3.);}
vec3 calm(vec3 d){float k=smoothstep(-1.,.6,d.y);return mix(vec3(.010,.016,.060),vec3(.022,.032,.105),k);}
vec3 pick(int m,vec3 d){if(m==0)return nebula(d);if(m==1)return earth(d);if(m==2)return galaxy(d);if(m==3)return zodiac(d);if(m==4)return aurora(d);if(m==5)return clouds(d);if(m==6)return sea(d);return calm(d);}
void main(){vec2 q=vUv*2.-1.;vec3 d=normalize(uF+uR*q.x+uU*q.y);vec3 c=pick(uA,d);if(uMix>.001)c=mix(c,pick(uB,d),uMix);gl_FragColor=vec4(max(c,0.),1.);}`;
export class Sky {
  constructor(renderer, scene) {
    this.r = renderer; this.u = { uT: { value: 0 }, uMix: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uCam: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector3() } };
    this.rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false });
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}';
    this.q = new THREE.Mesh(tri, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); this.q.frustumCulled = false;
    this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.Camera();
    this.back = new THREE.Mesh(tri, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', uniforms: { t: { value: this.rt.texture } }, depthTest: false, depthWrite: false }));
    this.back.frustumCulled = false; this.back.renderOrder = -100; scene.add(this.back);
    this.mode = 0; this.want = 0;
    const n = 2600, p = [], col = [], sz = [], rnd = mul(7);
    for (let i = 0; i < n; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - z * z), t = rnd(); p.push(r * Math.cos(a) * 160, z * 160, r * Math.sin(a) * 160); const m = Math.pow(rnd(), 5); sz.push(1.5 + 6.2 * m); const c = t < .25 ? [1, .82, .62] : t < .55 ? [.72, .84, 1] : [1, 1, 1]; col.push(...c.map(v => v * (.5 + 1.1 * m + .35 * rnd()))); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(sz, 1));
    this.su = { uO: { value: 1 }, uT: this.u.uT, uP: { value: 1 } };
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.su, vertexShader: 'attribute float aS;attribute vec3 color;varying vec3 c;uniform float uT,uP;void main(){c=color*(.82+.18*sin(uT*.8+position.x*3.));vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=aS*uP;gl_Position=projectionMatrix*v;}', fragmentShader: 'varying vec3 c;uniform float uO;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*uO*exp(-r*r*5.),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.stars.renderOrder = -90; scene.add(this.stars);
    this.wheel = new THREE.Mesh(new THREE.PlaneGeometry(29, 29), new THREE.MeshBasicMaterial({ map: wheel(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); this.wheel.rotation.x = -Math.PI / 2; this.wheel.position.y = -2.2; this.wheel.renderOrder = -80; scene.add(this.wheel);
  }
  size(w, h, div) { this.rt.setSize(Math.max(64, w / div | 0), Math.max(64, h / div | 0)) }
  set(id, now) { const i = Math.max(0, SKIES.findIndex(s => s[0] === id)); if (now) { this.mode = this.want = i; this.u.uA.value = i; this.u.uMix.value = 0 } else if (i !== this.want) { if (this.u.uMix.value > .5) { this.u.uA.value = this.want } this.want = i; this.u.uB.value = i; this.u.uMix.value = .002 } }
  tick(dt, cam) {
    const u = this.u; u.uT.value += dt; if (u.uMix.value > 0) { u.uMix.value = Math.min(1, u.uMix.value + dt / 1.6); if (u.uMix.value >= 1) { u.uA.value = this.mode = this.want; u.uMix.value = 0 } }
    const f = Math.tan(cam.fov * Math.PI / 360), e = cam.matrixWorld.elements; u.uCam.value.copy(cam.position); u.uR.value.set(e[0], e[1], e[2]).multiplyScalar(f * cam.aspect); u.uU.value.set(e[4], e[5], e[6]).multiplyScalar(f); u.uF.value.set(-e[8], -e[9], -e[10]);
    const id = SKIES[this.want][0], k = Math.min(1, dt * 2), so = { nebula: 1.2, earth: .5, galaxy: 1.1, zodiac: .9, aurora: .55, clouds: 0, sea: 0, calm: .35 }[id]; this.su.uO.value += (so - this.su.uO.value) * k;
    const wm = this.wheel.material; wm.opacity += ((id === 'zodiac' ? 1 : 0) - wm.opacity) * k; this.wheel.visible = wm.opacity > .01; this.wheel.rotation.z += dt * .018;
  }
  draw() { const t = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.r.render(this.s, this.c); this.r.setRenderTarget(t) }
}
export function mul(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
function wheel() { /* the zodiac, drawn in gold, turning under the board */
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), T = Math.PI * 2; x.translate(S / 2, S / 2); x.strokeStyle = x.fillStyle = '#e9ad45'; x.shadowColor = '#ff9d2e'; x.shadowBlur = 14;
  const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, T); x.stroke() }; ring(1000, 6); ring(972, 2); ring(800, 5); ring(560, 3); ring(540, 1.5);
  for (let i = 0; i < 360; i += 2) { const a = i / 360 * T, l = i % 30 === 0 ? 0 : i % 10 === 0 ? 34 : 16; x.lineWidth = i % 10 ? 1.4 : 3; if (l) { x.beginPath(); x.moveTo(Math.cos(a) * 972, Math.sin(a) * 972); x.lineTo(Math.cos(a) * (972 - l), Math.sin(a) * (972 - l)); x.stroke() } }
  for (let i = 0; i < 12; i++) { const a = i / 12 * T; x.lineWidth = 4; x.beginPath(); x.moveTo(Math.cos(a) * 560, Math.sin(a) * 560); x.lineTo(Math.cos(a) * 972, Math.sin(a) * 972); x.stroke(); const b = a + T / 24; x.save(); x.rotate(b); x.translate(872, 0); x.rotate(Math.PI / 2); x.font = '700 128px "DejaVu Sans","Segoe UI Symbol","Noto Sans Symbols",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String.fromCodePoint(0x2648 + i) + '\uFE0E', 0, 4); x.restore() }
  x.globalAlpha = .6; for (const k of [4, 3, 2]) for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * T, b = (i + .5 + k) / 12 * T; x.lineWidth = 2.2; x.strokeStyle = { 4: '#4ad6a0', 3: '#ff7a5c', 2: '#6fb4ff' }[k]; x.beginPath(); x.moveTo(Math.cos(a) * 540, Math.sin(a) * 540); x.lineTo(Math.cos(b) * 540, Math.sin(b) * 540); x.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
