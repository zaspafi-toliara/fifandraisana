/* ZA SPaFi Toliara – service worker
   Keeps the site's files on the phone so pages open quickly, even on a slow
   connection, and the entry app works offline.
   - Photos, logos, libraries, fonts: taken from the phone (cache first).
   - Pages, CSS, JS, texts: downloaded fresh when the connection is good; if
     the network is slow (more than 4 s) or off, the saved copy is shown.
   - Apps Script (the Sheet) is never cached here. */
const CACHE = "zaspafi-v18";
// Change the number above when you replace a photo or logo with the same name.
const SHELL = [
  // public pages only; staff files (entry app, cards, scanner) are saved the
  // first time they are opened
  "index.html", "mombamomba.html", "fanomezana.html", "fanasana.html", "mpikambana.html",
  "assets/css/style.css",
  "assets/js/config.js", "assets/js/app.js", "assets/js/invite.js",
  "assets/img/logo-sm.jpg", "assets/img/logo-192.png", "assets/img/favicon.png",
  "i18n/strings.csv", "data/verses.csv",
  "manifest.webmanifest", "manifest-mpikambana.webmanifest"
];
const TIMEOUT = 4000;

self.addEventListener("install", e => {
  // one missing file must not block the whole install
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function put(req, res) {
  if (res && (res.ok || res.type === "opaque")) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
  return res;
}
// cache first: files that almost never change
function cacheFirst(req) {
  return caches.match(req).then(hit => hit || fetch(req).then(res => put(req, res)));
}
// network first, but do not wait more than TIMEOUT when a saved copy exists
function networkFirst(req) {
  const net = fetch(req).then(res => put(req, res));
  return caches.match(req, { ignoreSearch: true }).then(hit => {
    if (!hit) return net;
    const slow = new Promise(resolve => setTimeout(() => resolve(hit), TIMEOUT));
    return Promise.race([net.catch(() => hit), slow]);
  });
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(cacheFirst(req)); return;
  }
  if (url.origin !== self.location.origin) return;            // Apps Script etc.
  if (/\/assets\/(img|vendor)\//.test(url.pathname) || url.pathname.endsWith(".webmanifest")) {
    e.respondWith(cacheFirst(req)); return;
  }
  e.respondWith(networkFirst(req));
});
