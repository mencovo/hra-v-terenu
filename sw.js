// Service worker: aplikace se načítá z mezipaměti (rychlé spuštění), stránka hry se aktualizuje ze sítě.
// Volání serveru (Apps Script) a mapové dlaždice se neukládají.
const CACHE = 'hra-2026-12-10-1';
const ZAKLAD = ['./', 'index.html', 'manifest.webmanifest', 'ikony/obecna-192.png', 'ikony/obecna-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ZAKLAD)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;                                   // POST na server vždy přímo
  if (url.hostname.indexOf('script.google') >= 0 || url.hostname.indexOf('googleusercontent') >= 0) return;
  if (url.hostname.indexOf('mapy.com') >= 0 || url.hostname.indexOf('openstreetmap') >= 0) return;
  if (e.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('config.js')) {
    // stránka a config: nejdřív síť (aktuální verze), bez signálu z mezipaměti
    e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
