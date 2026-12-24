// Business Manager service worker: opens the app with no internet, and also supplies
// manifest + icons if those files are not in the repo. Rarely needs changes.
const CDN = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
];
const CACHE = 'bm-shell-v59-offline';
const ROOT = self.registration.scope;
const MANIFEST = {"name": "Business Manager", "short_name": "Business Manager", "description": "Manage business income, expenses, loans and vehicles in one place.", "start_url": "./", "scope": "./", "display": "standalone", "orientation": "portrait", "background_color": "#0b6b5f", "theme_color": "#0b6b5f", "icons": [{"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"}, {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"}, {"src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]};
const BA_ICON = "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";
const ICONS = { "apple-touch-icon.png": BA_ICON, "icon-192.png": BA_ICON, "icon-512.png": BA_ICON, "icon-maskable-512.png": BA_ICON };

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(CDN.map((u) => fetch(u, { mode: 'cors' }).then((r) => r.ok && c.put(u, r)).catch(() => {})));
    // If the app page cannot be saved, installing fails and the previous offline copy stays.
    const page = await fetch(ROOT, { cache: 'reload' });
    if (!page.ok) throw new Error('App page not saved');
    await c.put(ROOT, page.clone());
    await c.put(ROOT + 'index.html', page);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('bm-shell-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

const b64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

async function builtin(req, name, kind) {
  try {
    const r = await fetch(req);
    const ct = r.headers.get('content-type') || '';
    if (r.ok && (kind === 'json' ? /json|manifest/.test(ct) : /^image\//.test(ct))) return r;
  } catch (e) { /* use the built-in copy */ }
  if (kind === 'json') return new Response(JSON.stringify(MANIFEST), { headers: { 'Content-Type': 'application/manifest+json' } });
  return new Response(b64(ICONS[name]), { headers: { 'Content-Type': 'image/png' } });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    if (/\/manifest\.webmanifest$/.test(url.pathname)) return e.respondWith(builtin(req, '', 'json'));
    const m = url.pathname.match(/\/icons\/([\w.-]+\.png)$/);
    if (m && ICONS[m[1]]) return e.respondWith(builtin(req, m[1], 'img'));
  }

  if (req.mode === 'navigate' && url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const cached = await c.match(ROOT, { ignoreSearch: true }) || await c.match(ROOT + 'index.html', { ignoreSearch: true }) || await c.match(req, { ignoreSearch: true });
      if (!navigator.onLine && cached) return cached;
      try {
        const ctl = new AbortController(); const t = cached && setTimeout(() => ctl.abort(), 4000);
        const r = await fetch(req, { signal: ctl.signal }); clearTimeout(t);
        if (r.ok) { c.put(ROOT, r.clone()); c.put(ROOT + 'index.html', r.clone()); }
        return r;
      } catch (err) {
        return cached || Response.error();
      }
    })());
    return;
  }

  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req.url);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) c.put(req.url, r.clone());
      return r;
    })());
  }
});
