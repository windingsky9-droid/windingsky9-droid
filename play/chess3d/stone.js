/* Stone, gold and glass made in the shader, the boards, and the piece sets. */
import * as THREE from 'three';
const N = `varying vec3 vS;uniform vec3 uLo,uMid,uHi,uVe,uRim;uniform float uVw,uVk;
float s_h(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float s_n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(s_h(i),s_h(i+vec3(1,0,0)),f.x),mix(s_h(i+vec3(0,1,0)),s_h(i+vec3(1,1,0)),f.x),f.y),mix(mix(s_h(i+vec3(0,0,1)),s_h(i+vec3(1,0,1)),f.x),mix(s_h(i+vec3(0,1,1)),s_h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float s_f(vec3 p){return .5*s_n(p)+.25*s_n(p*2.03+3.1)+.125*s_n(p*4.1+7.7)+.0625*s_n(p*8.3+1.3);}
vec3 s_stone(vec3 p){vec3 w=vec3(s_n(p*.9),s_n(p*.9+4.),s_n(p*.9+9.));float a=s_f(p+w*1.5),b=s_f(p*.8+w*2.2+11.);vec3 c=a<.47?mix(uLo,uMid,smoothstep(.28,.47,a)):mix(uMid,uHi,smoothstep(.47,.68,a));float v=1.-smoothstep(0.,uVw,abs(b-.47));return mix(c,uVe,v*uVk);}`;
export function stone(o) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: o.rough ?? .2, metalness: o.metal ?? 0, clearcoat: o.coat ?? .8, clearcoatRoughness: .05, envMapIntensity: o.env ?? 1, transparent: !!o.glass, opacity: o.glass ?? 1, emissive: o.glow ?? '#000' }), C = v => ({ value: new THREE.Color(v) });
  const u = m.userData.u = { uLo: C(o.lo), uMid: C(o.mid ?? o.lo), uHi: C(o.hi ?? o.mid ?? o.lo), uVe: C(o.vein ?? o.hi ?? o.lo), uRim: C(o.rim ?? '#000'), uVw: { value: o.vw ?? .02 }, uVk: { value: o.vk ?? .6 } }; u.uRim.value.multiplyScalar(o.rk ?? 1);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vS;').replace('#include <begin_vertex>', `#include <begin_vertex>
 #ifdef USE_INSTANCING
  vS=((instanceMatrix*vec4(position,1.)).xyz+instanceMatrix[3].xyz*2.37)*${(o.scale ?? 1.4).toFixed(2)};
 #else
  vS=position*${(o.scale ?? 1.4).toFixed(2)}+7.;
 #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + N).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=s_stone(vS);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float s_r=1.-abs(dot(normalize(normal),normalize(vViewPosition)));totalEmissiveRadiance+=uRim*pow(s_r,2.6);')
  };
  m.customProgramCacheKey = () => 'stone' + (o.scale ?? 1.4) + (o.glass ? 'g' : ''); return m }
export const metal = (c, r = .2, e) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r, envMapIntensity: 1.15, emissive: e ?? '#000' });
/* light squares, dark squares, frame, trim, letters */
export const BOARDS = {
  ocean: { n: 'Ocean and honey', s: ['#e8c48c', '#14607f'], l: { lo: '#c79a5e', mid: '#e8c48c', hi: '#f8e0b4', vein: '#a87a3e', vk: .5 }, d: { lo: '#07364f', mid: '#105b7a', hi: '#2388a4', vein: '#7fd6e0', vw: .013, vk: .8 }, f: { lo: '#0a0916', mid: '#120f26', hi: '#211a42', vein: '#d9a44e', vw: .008, vk: .9 }, t: '#ffc25a', c: '#fff2cf' },
  lapis: { n: 'Lapis and gold', s: ['#e2b45c', '#1b2f9c'], l: { lo: '#c49a3e', mid: '#e8bf62', hi: '#f8dfa0', vein: '#9a7022' }, d: { lo: '#070d3f', mid: '#142a94', hi: '#2f57d8', vein: '#ffcf7a', vw: .008, vk: .9 }, f: { lo: '#05060f', mid: '#090c20', hi: '#141a3c', vein: '#e8b45a', vw: .010, vk: .9 }, t: '#ffc65e', c: '#fff3d2' },
  emerald: { n: 'Emerald and sand', s: ['#d6b98a', '#0b6b4b'], l: { lo: '#cdb083', mid: '#e8cfa4', hi: '#f8e8c8', vein: '#a88a58' }, d: { lo: '#033724', mid: '#0a6345', hi: '#1f9a6c', vein: '#a4f0cc', vw: .012, vk: .7 }, f: { lo: '#0b120d', mid: '#111d16', hi: '#1d3226', vein: '#e0b45c', vw: .008, vk: .8 }, t: '#f5c66a', c: '#fff6d8' },
  rose: { n: 'Rose and wine', s: ['#e59aa8', '#6b1238'], l: { lo: '#e0949f', mid: '#f3b6bf', hi: '#fcd6da', vein: '#ffffff', vw: .012 }, d: { lo: '#33061a', mid: '#651034', hi: '#9c2354', vein: '#ff9ec2', vw: .010, vk: .7 }, f: { lo: '#12050c', mid: '#200a17', hi: '#3a1329', vein: '#ffc9a0', vw: .007, vk: .8 }, t: '#ffc7a0', c: '#ffeee6' },
  walnut: { n: 'Maple and walnut', s: ['#d9a866', '#5a3018'], l: { lo: '#d0a064', mid: '#e8c08a', hi: '#f6d8ac', vein: '#b48348', vw: .05, vk: .35 }, d: { lo: '#2e160a', mid: '#542c16', hi: '#7a4526', vein: '#28130a', vw: .05, vk: .5 }, f: { lo: '#170b05', mid: '#25130a', hi: '#3a2010', vein: '#8a5a2c', vw: .03, vk: .4 }, t: '#e8b860', c: '#ffedcc' },
  ice: { n: 'Ice and night', s: ['#9fd0e6', '#1b2140'], l: { lo: '#93c6de', mid: '#bfe2f0', hi: '#e8f7fc', vein: '#ffffff', vw: .014 }, d: { lo: '#070a1c', mid: '#141a38', hi: '#273058', vein: '#8fc7ff', vw: .009, vk: .8 }, f: { lo: '#04060e', mid: '#0a0e1e', hi: '#161d38', vein: '#a9dcff', vw: .007, vk: .8 }, t: '#dfeaff', c: '#f2fbff' },
  clear: { n: 'Clear (easy to see)', s: ['#ffd45e', '#0c4a86'], l: { lo: '#ffcf52', mid: '#ffcf52', hi: '#ffcf52', vk: 0 }, d: { lo: '#0b4580', mid: '#0b4580', hi: '#0b4580', vk: 0 }, f: { lo: '#05070f', mid: '#05070f', hi: '#05070f', vk: 0 }, t: '#ffd45e', c: '#ffffff', flat: 1 } };
/* white side, black side: body and trim */
export const SETS = {
  marble: { n: 'Marble and obsidian', s: ['#f6f2ea', '#15151c'], w: [{ lo: '#d9d2c4', mid: '#f0ebe1', hi: '#fffdf8', vein: '#a89c88', vw: .012, vk: .6 }, '#ffbf52'], b: [{ lo: '#060609', mid: '#0c0c12', hi: '#1a1a24', vein: '#4a4a60', vw: .010, rough: .12, coat: 1, rim: '#8fb6ff', rk: .55 }, '#e4ebfb'] },
  gold: { n: 'Gold and night blue', s: ['#ffc24d', '#16206a'], w: [{ lo: '#ffb63c', mid: '#ffc65c', hi: '#ffdc92', vk: 0, metal: 1, rough: .20, coat: .3, rim: '#ffcf70', rk: .25 }, '#ffffff'], b: [{ lo: '#060b34', mid: '#101c66', hi: '#2438a6', vein: '#7f9cff', vw: .010, rough: .10, coat: 1, rim: '#6fa0ff', rk: .8 }, '#ffbf52'] },
  gems: { n: 'Diamond and ruby', s: ['#d8f2ff', '#b00d33'], w: [{ lo: '#8fd2ff', mid: '#c4e9ff', hi: '#ffffff', vk: 0, rough: .03, coat: 1, glass: .66, rim: '#c8efff', rk: 1.5, env: 2.6 }, '#ffffff'], b: [{ lo: '#5a0014', mid: '#97021f', hi: '#d5133f', vk: 0, rough: .05, coat: 1, glass: .90, rim: '#ff4a6a', rk: .9, env: 1.7 }, '#ffbf52'] },
  jade: { n: 'Pearl and jade', s: ['#fff1e6', '#0a7a58'], w: [{ lo: '#f0dcd2', mid: '#fdeee4', hi: '#ffffff', vein: '#ffd0c4', vw: .03, vk: .4, rough: .16, coat: 1, rim: '#ffd2e8', rk: .35 }, '#ffc25a'], b: [{ lo: '#02402c', mid: '#076046', hi: '#149a70', vein: '#7ef0c2', vw: .012, vk: .6, rough: .14, coat: 1, rim: '#5dffc0', rk: .45 }, '#ffc25a'] },
  neon: { n: 'Neon', s: ['#29e6ff', '#ff2fa8'], w: [{ lo: '#02262e', mid: '#03343e', hi: '#054a58', vk: 0, rough: .18, coat: 1, rim: '#1fe4ff', rk: 5.5, glow: '#006a7a' }, '#e8feff'], b: [{ lo: '#190213', mid: '#26041e', hi: '#380630', vk: 0, rough: .18, coat: 1, rim: '#ff1f9c', rk: 5.5, glow: '#5a0838' }, '#ffd6ee'] },
  clear: { n: 'Clear (easy to see)', s: ['#ffffff', '#000000'], w: [{ lo: '#ffffff', vk: 0, rough: .55, coat: 0, env: .55 }, '#ffffff'], b: [{ lo: '#050505', vk: 0, rough: .5, coat: .1, env: .35 }, '#050505'], line: 1 } };
