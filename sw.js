/* Offline cache: the site opens even with no signal. Pages and code come from the network when it answers
   within 4 seconds (so updates show up), otherwise from the cache. Scouting data is never cached here. */
var CACHE = 'nrl138-v2';
var FILES = ['./', 'index.html', 'match.html', 'pit.html', 'sync.html', 'admin.html', 'config.js', 'manifest.json',
  'css/site.css', 'js/core.js', 'js/arena.js', 'js/home.js', 'js/match.js', 'js/pit.js', 'js/sync.js', 'js/admin.js',
  'img/emblem.png', 'img/icon-96.png', 'img/icon-192.png', 'img/icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || /\/api$/.test(url.pathname)) return;
  e.respondWith(new Promise(function (resolve) {
    var settled = false;
    function fromCache() {
      return caches.match(req, { ignoreSearch: true }).then(function (m) { return m || caches.match('index.html'); });
    }
    var timer = setTimeout(function () {
      fromCache().then(function (m) { if (m && !settled) { settled = true; resolve(m); } });
    }, 4000);
    fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      if (!settled) { settled = true; clearTimeout(timer); resolve(res); }
    }, function () {
      clearTimeout(timer);
      fromCache().then(function (m) { if (!settled) { settled = true; resolve(m || Response.error()); } });
    });
  }));
});
