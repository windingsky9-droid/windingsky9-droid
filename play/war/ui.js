/* ui.js: small helpers for the page: elements, messages, dialogs and the settings drawer */
import { SCHEMA, GROUPS, O, setOption, showValue, onOption } from './options.js';
import { icon } from './icons.js';
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let tt; export function toast(m, ms = 3200) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), ms) }
export const tell = m => { $('#live').textContent = m };
export function shout(m) { const s = $('#say'); s.textContent = m; s.classList.remove('show'); void s.offsetWidth; s.classList.add('show') }
/* a dialog; buttons carry data-v, the promise gives that value back (null when closed) */
export function ask(html, on) { const d = $('#dlg'); if (d.open) d.close(); d.innerHTML = html; return new Promise(r => { const done = v => { d.onclick = d.onclose = null; if (d.open) d.close(); r(v) }; d.onclick = e => { const b = e.target.closest('[data-v]'); if (b) done(b.dataset.v); else if (e.target === d) done(null) }; d.onclose = () => { d.onclick = d.onclose = null; r(null) }; d.showModal(); on?.(d, done) }) }
export const closeDialog = () => { const d = $('#dlg'); if (d.open) d.close() };
export const options = (map, v) => Object.entries(map).map(([k, n]) => `<option value="${esc(k)}"${k === String(v) ? ' selected' : ''}>${esc(n)}</option>`).join('');
/* one setting as a labelled control; every change goes through setOption */
export const field = (id, label) => { const s = SCHEMA.find(x => x[0] === id); return `<label class="f">${esc(label || s[2])}<select data-o="${id}" id="p-${id}">${options(s[6], O[id])}</select></label>` };
const control = s => { const [id, , label, hint, type, , vals] = s, a = `data-o="${id}" id="o-${id}" aria-label="${esc(label)}"`; return `<div class="o" data-k="${esc([label, hint, s[7] || '', s[1], ...(type === 'choice' ? Object.values(vals) : [])].join(' ').toLowerCase())}"><div><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ''}</div>${type === 'toggle' ? `<button class="sws" role="switch" aria-checked="${!!O[id]}" ${a}></button>` : type === 'range' ? `<div><input type="range" min="${vals[0]}" max="${vals[1]}" step="${vals[2]}" value="${O[id]}" ${a}><output>${esc(showValue(s, O[id]))}</output></div>` : `<select ${a}>${options(vals, O[id])}</select>`}</div>` };
export function buildDrawer(scenes, onScene) {
  $('#shut').innerHTML = icon('x', 22); $('#scenes').innerHTML = scenes.map((s, i) => `<button data-i="${i}" style="background:${s.bg}">${esc(s.name)}</button>`).join('');
  $('#scenes').onclick = e => { const b = e.target.closest('button'); if (b) onScene(scenes[b.dataset.i]) };
  $('#opts').innerHTML = GROUPS.map(g => `<details data-g="${g}"><summary>${g}</summary>${SCHEMA.filter(s => s[1] === g).map(control).join('')}</details>`).join('');
  $('#find').oninput = e => { const q = e.target.value.trim().toLowerCase(); for (const d of $$('#opts details')) { let n = 0; for (const o of $$('.o', d)) { const hit = !q || q.split(/\s+/).every(w => o.dataset.k.includes(w)); o.hidden = !hit; n += hit } d.hidden = !n; d.open = q ? !!n : false } $('#scenes').hidden = !!q };
}
/* every control on the page with data-o follows the setting, wherever it was changed */
export function bindOptions() {
  document.addEventListener('input', e => { const id = e.target.dataset?.o; if (id && e.target.type === 'range') setOption(id, +e.target.value) });
  document.addEventListener('change', e => { const id = e.target.dataset?.o; if (id && e.target.tagName === 'SELECT') setOption(id, e.target.value) });
  document.addEventListener('click', e => { const b = e.target.closest?.('.sws[data-o]'); if (b) setOption(b.dataset.o, !O[b.dataset.o]) });
  onOption((id, v) => { for (const c of $$(`[data-o="${id}"]`)) { if (c.classList.contains('sws')) c.setAttribute('aria-checked', !!v); else { c.value = v; if (c.type === 'range') c.nextElementSibling.textContent = showValue(SCHEMA.find(s => s[0] === id), v) } } });
}
