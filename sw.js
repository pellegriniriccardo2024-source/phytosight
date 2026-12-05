/* PhytoSight · funziona anche offline: guscio dell'app in cache, meteo con l'ultimo dato salvato */
const CACHE = 'phytosight-v3';
const SHELL = ['./', './index.html', './config.js', './luoghi.js', './italia.js', './leaflet.js', './leaflet.css', './app.js', './serra3d.js', './three.min.js', './OrbitControls.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // meteo e font: prima la rete, se manca uso l'ultima copia
  if (url.hostname.includes('open-meteo.com') || url.hostname.includes('fonts.g')) {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; }).catch(() => caches.match(req)));
    return;
  }
  // file dell'app: prima la cache (veloce e offline), intanto aggiorno
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate('./index.html#avvisi'); return c.focus(); } }
    return self.clients.openWindow('./index.html#avvisi');
  }));
});
