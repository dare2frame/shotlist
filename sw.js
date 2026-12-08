// Service worker : garde l'app en cache pour qu'elle s'ouvre même sans réseau (plateau, campagne).
// VERSION est remplacée automatiquement à chaque mise en ligne (deploy_shotlist.py).
const VERSION = 'shotlist-20261208-1314';
const PHOTOS = 'shotlist-photos';
const ASSETS = [
  './',
  './index.html',
  './config.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];
const CDN = 'https://cdn.jsdelivr.net';
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== PHOTOS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // Photos de repérage (liens signés Supabase) : cache d'abord, pour les voir hors connexion.
  if (url.pathname.includes('/storage/v1/object/sign/')) {
    e.respondWith(
      caches.open(PHOTOS).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
        if (res.ok) c.put(e.request, res.clone());
        return res;
      })))
    );
    return;
  }

  // Page, scripts et polices : réseau d'abord (dernière version), cache en secours.
  // Les données Supabase (dossiers, plans) ne passent jamais par ce cache.
  if (url.origin !== location.origin && url.origin !== CDN && !FONTS.includes(url.origin)) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
