// Offline worker for everything in this folder. Pages come from the network first, so an update shows at once;
// pictures, scripts and fonts come from the cupboard first and are refreshed behind the scenes.
const KEEP = 'wsky-play-1', CDN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com'];
const home = new URL('./', self.location.href);
const mine = u => u.origin === home.origin && u.pathname.startsWith(home.pathname);
const wanted = u => mine(u) || CDN.includes(u.hostname);
const get = (u, req) => mine(u) ? fetch(req || u.href) : fetch(u.href, { mode: 'cors', credentials: 'omit' });
const put = async (u, res) => { if (res && res.ok && res.status === 200) { try { await (await caches.open(KEEP)).put(u.href, res.clone()) } catch (e) { } } return res };
const find = async u => (await caches.open(KEEP)).match(u.href, { ignoreVary: true });

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('wsky-play-') && k !== KEEP) await caches.delete(k);
  await self.clients.claim();
})()));
// the page hands over the list of what it has just used, so the very first visit already works offline
self.addEventListener('message', e => {
  if (e.data && Array.isArray(e.data.keep)) e.waitUntil((async () => {
    for (const s of e.data.keep.slice(0, 200)) { const u = new URL(s); u.hash = ''; if (wanted(u) && !(await find(u))) try { await put(u, await get(u)) } catch (x) { } }
    if (e.source) e.source.postMessage({ kept: true });
  })());
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url); u.hash = ''; if (!wanted(u)) return;
  if (r.mode === 'navigate') {
    const page = new URL(u.origin + u.pathname);           // ?join=CODE and friends are the same page
    return e.respondWith((async () => {
      try { return await put(page, await fetch(r)) } catch (x) { return (await find(page)) || new Response('<!doctype html><meta name=viewport content="width=device-width"><title>Offline</title><body style="background:#0b0c11;color:#f3ecdf;font:18px system-ui;display:grid;place-items:center;height:90vh;text-align:center"><p>No connection, and this page has not been opened here before.<br>Come back once you are online.</p>', { headers: { 'content-type': 'text/html' } }) }
    })());
  }
  e.respondWith((async () => {
    const have = await find(u), fresh = get(u, mine(u) ? r : null).then(x => put(u, x));
    if (have) { e.waitUntil(fresh.catch(() => { })); return have }
    try { return await fresh } catch (x) { return mine(u) ? Response.error() : fetch(r) }
  })());
});
