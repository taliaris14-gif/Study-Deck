// Keeps a copy of the app on the phone so it opens without signal.
// Always tries the internet first, so edits to words.js show up right away.
var CACHE = 'study-deck-v1';
var ASSETS = ['./', 'index.html', 'styles.css', 'app.js', 'words.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u = new URL(e.request.url);
  var scope = new URL(self.registration.scope).pathname;
  var mine = u.origin === location.origin && u.pathname.indexOf(scope) === 0;
  var fonts = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!mine && !fonts) return; // leave Korean Speak and other sites alone
  e.respondWith(
    fetch(e.request).then(function (r) {
      var copy = r.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return r;
    }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); })
  );
});
