// Makes a page installable: starts the offline worker and shows an Install button when the browser allows one.
// <script defer src="app/install.js" data-at="nav"></script>   data-at: where the button goes; without it, a small pill bottom left (data-spot="top": top left; on phones top right, or top left with data-spot, data-top moves it down). data-cls: with data-at, use the page's own button class instead of the gold pill.
(function () {
  var me = document.currentScript, at = me && me.dataset.at, name = (me && me.dataset.name) || document.title;
  if (!me || !('serviceWorker' in navigator) || location.protocol.indexOf('http') !== 0 || window.top !== window) return;
  navigator.serviceWorker.register(new URL('../sw.js', me.src).href).then(function () { return navigator.serviceWorker.ready }).then(function (r) {
    setTimeout(function () { var l = [location.href.split(/[?#]/)[0]]; performance.getEntriesByType('resource').forEach(function (x) { l.push(x.name) }); if (r.active) r.active.postMessage({ keep: l }) }, document.readyState === 'complete' ? 2500 : 5000);
  }).catch(function () { });
  var app = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1), ask = null, box = null;
  if (app) return;
  function no() { try { return Date.now() - (+localStorage.getItem('wsky-install-no') || 0) < 2592e6 } catch (e) { return false } }
  function show() {
    if (box || (!at && no())) return; var host = at && document.querySelector(at); var own = host && me.dataset.cls != null; box = document.createElement('span');
    box.innerHTML = '<button type="button"' + (own ? ' class="' + me.dataset.cls + '"' : '') + ' title="Install ' + name.replace(/[<>"&]/g, '') + ' as an app"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-5-5m5 5l5-5M4 20h16"/></svg>Install app</button>' + (host ? '' : '<button type="button" aria-label="Not now">✕</button>');
    var css = document.createElement('style'); css.textContent = '.wsky-own{display:inline-flex}.wsky-own button{display:inline-flex;align-items:center;gap:7px}.wsky-in{display:inline-flex;z-index:70;font:600 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif}.wsky-in.f{position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));background:rgba(14,14,20,.86);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,223,142,.4);border-radius:999px;box-shadow:0 8px 26px rgba(0,0,0,.45)}.wsky-in button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:7px;padding:10px 14px;color:#ffdf8e;white-space:nowrap}.wsky-in.f button+button{color:#c9bfae;padding:10px 14px 10px 4px}.wsky-in.f.t{bottom:auto;top:calc(12px + env(safe-area-inset-top,0px))}@media(max-width:700px){.wsky-in.f{position:absolute;left:auto;right:10px;bottom:auto;top:calc(var(--wt,10px) + env(safe-area-inset-top,0px))}.wsky-in.f.t{left:10px;right:auto}.wsky-in.f button{padding:8px 12px;font-size:12px}.wsky-in.f button+button{display:none}}.wsky-in:not(.f){border:1px solid rgba(255,223,142,.45);border-radius:999px;background:rgba(17,17,24,.74)}.wsky-in button:focus-visible{outline:2px solid #ffdf8e;outline-offset:-3px;border-radius:999px}.wsky-how{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:99;width:min(340px,calc(100vw - 32px));box-sizing:border-box;padding:16px 18px;border-radius:16px;background:#fff8e6;color:#1d1406;font:500 15px/1.45 system-ui,-apple-system,sans-serif;box-shadow:0 18px 60px rgba(0,0,0,.6)}';
    document.head.appendChild(css); box.className = own ? 'wsky-own' : 'wsky-in' + (host ? '' : ' f' + (me.dataset.spot === 'top' ? ' t' : '')); if (me.dataset.top) box.style.setProperty('--wt', me.dataset.top + 'px'); (host || document.body).appendChild(box); var b = box.querySelectorAll('button');
    b[0].onclick = function () {
      if (ask) { ask.prompt(); ask.userChoice.then(function (c) { if (c.outcome === 'accepted') { box.remove() } ask = null }); return }
      var h = document.createElement('div'); h.className = 'wsky-how'; h.innerHTML = 'Tap the <b>Share</b> button of your browser, then <b>Add to Home Screen</b>. It opens like any other app, also without a connection.'; document.body.appendChild(h); setTimeout(function () { addEventListener('pointerdown', function x() { h.remove(); removeEventListener('pointerdown', x) }) }, 50);
    };
    if (b[1]) b[1].onclick = function () { try { localStorage.setItem('wsky-install-no', Date.now()) } catch (e) { } box.remove() };
  }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; show() });
  addEventListener('appinstalled', function () { if (box) box.remove() });
  if (ios) addEventListener('load', function () { setTimeout(show, 1500) });
})();
