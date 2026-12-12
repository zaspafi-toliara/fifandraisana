/* ZA SPaFi Toliara – service worker
   Keeps the site's files on the phone so pages open quickly, even on a slow
   connection, and the entry app works offline.
   - Photos, logos, libraries, fonts: taken from the phone (cache first).
   - Pages, CSS, JS, texts: downloaded fresh when the connection is good; if
     the network is slow (more than 4 s) or off, the saved copy is shown.
   - Apps Script (the Sheet) is never cached here. */
const CACHE = "zaspafi-v34";
// Change the number above when you replace a photo or logo with the same name.
const SHELL = [
  // public pages; the staff files are listed in STAFF below
  "index.html", "mombamomba.html", "fanomezana.html", "fanasana.html", "mpikambana.html",
  "assets/css/style.css",
  "assets/js/config.js", "assets/js/app.js", "assets/js/invite.js",
  "assets/img/logo-sm.jpg", "assets/img/logo-192.png", "assets/img/favicon.png",
  "i18n/strings.csv", "data/verses.csv",
  "manifest.webmanifest", "manifest-mpikambana.webmanifest"
];
const TIMEOUT = 4000;

// Files of the staff apps (entry app, members' page, cards). They are saved
// when one of those pages is open while the service worker installs, and
// whenever they are opened online.
const STAFF = [
  "fampidirana.html", "karatra.html", "mpikambana.html",
  "assets/js/entry.js", "assets/js/cards.js", "assets/js/members.js", "assets/js/eticket.js",
  "assets/vendor/qrcode.js", "assets/vendor/html5-qrcode.min.js"
];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const staff = wins.some(w => /(fampidirana|mpikambana|karatra)\.html/.test(w.url));
    const list = staff ? SHELL.concat(STAFF) : SHELL;
    // one missing file must not block the whole install
    await Promise.all(list.map(u => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    // keep what the phone already had (e.g. the entry app) when the version changes,
    // so an update never breaks the offline mode
    const c = await caches.open(CACHE);
    for (const k of await caches.keys()) {
      if (k === CACHE) continue;
      const old = await caches.open(k);
      for (const req of await old.keys()) {
        if (/\/assets\/img\//.test(req.url)) continue;          // photos: take the new ones
        if (!(await c.match(req))) { const res = await old.match(req); if (res) await c.put(req, res); }
      }
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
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
