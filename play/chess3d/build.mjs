/* Makes play/chess3d.html, one file with everything inside.
   npm i three@0.170.0 esbuild @fontsource/cinzel && node play/chess3d/build.mjs */
import { build } from 'esbuild';
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const here = import.meta.dirname, mods = process.env.MODS || path.join(process.cwd(), 'node_modules'), J = 'three/examples/jsm/';
const vendor = `export * as THREE from 'three';export {OrbitControls} from '${J}controls/OrbitControls.js';export {RoundedBoxGeometry} from '${J}geometries/RoundedBoxGeometry.js';export {EffectComposer} from '${J}postprocessing/EffectComposer.js';export {RenderPass} from '${J}postprocessing/RenderPass.js';export {UnrealBloomPass} from '${J}postprocessing/UnrealBloomPass.js';export {OutputPass} from '${J}postprocessing/OutputPass.js';`;
const out = async o => (await build({ bundle: true, write: false, charset: 'utf8', legalComments: 'none', target: 'es2022', nodePaths: [mods], ...o })).outputFiles[0].text;
const lib = await out({ stdin: { contents: vendor, resolveDir: mods }, format: 'iife', globalName: 'VENDOR', minify: true });
const app = await out({ entryPoints: [path.join(here, 'main.js')], format: 'esm', plugins: [{ name: 'vendor', setup(b) { b.onResolve({ filter: /^(three|addons)$/ }, a => ({ path: a.path, namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, a => ({ contents: `module.exports=window.VENDOR${a.path === 'three' ? '.THREE' : ''}`, loader: 'js' })) } }] });
const safe = s => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), put = { FONT: fs.readFileSync(path.join(mods, '@fontsource/cinzel/files/cinzel-latin-700-normal.woff2')).toString('base64'), ENGINE: safe(fs.readFileSync(path.join(here, '../war/engine.js'), 'utf8')), VENDOR: '/* three.js r170, MIT licence, threejs.org */\n' + safe(lib), APP: safe(app) };
const html = fs.readFileSync(path.join(here, 'page.html'), 'utf8').replace(/\/\*(FONT|ENGINE|VENDOR|APP)\*\//g, (_, k) => put[k]);
fs.writeFileSync(path.join(here, '../chess3d.html'), html); console.log('play/chess3d.html', (html.length / 1024 | 0) + ' KB', Object.entries(put).map(([k, v]) => k + ' ' + (v.length / 1024 | 0)).join(', '));
