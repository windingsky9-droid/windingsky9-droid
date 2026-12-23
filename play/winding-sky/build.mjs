import { readFileSync, writeFileSync, readdirSync } from 'fs';
const dev = process.argv[2] === 'dev';
const S = new URL('./src/', import.meta.url).pathname, rd = f => readFileSync(S + f, 'utf8');
const js = readdirSync(S).filter(f => f.endsWith('.js')).sort().filter(f => dev || !f.startsWith('99-dev')).map(rd).join('\n');
const data = `const STARS64 = '${readFileSync(new URL('./stars.b64', import.meta.url), 'utf8')}';\nconst FIGURES = ${JSON.stringify(readFileSync(new URL('./lines.txt', import.meta.url), 'utf8'))};\nconst GLYPHS = ${readFileSync(new URL('./glyphs12.json', import.meta.url), 'utf8')};\n`;
let html = readFileSync(S + (process.argv[3] || 'page.html'), 'utf8');
html = html.replace('/*SCRIPT*/', () => js).replace('/*DATA*/', () => data);
writeFileSync(process.argv[4] || new URL('./out.html', import.meta.url), html); console.log('built', html.length);
