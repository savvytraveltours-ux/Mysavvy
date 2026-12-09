/* MySavvy service worker: makes the site installable and opens it offline.
   Always tries the network first, so a new upload shows up straight away.
   Only same-site GET requests are touched; Google Sheet calls go straight through. */
const CACHE = 'mysavvy-v2';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
});

/* Push notifications (sent by the Google Sheet through Firebase Cloud Messaging).
   The message comes as { data: { title, body, tag, url } }. Always show it: iPhone requires that. */
self.addEventListener('push', e => {
  let j = {};
  try { j = e.data ? e.data.json() : {}; } catch (x) { j = { data: { body: e.data ? e.data.text() : '' } }; }
  const m = Object.assign({}, j.notification || {}, j.data || {});
  e.waitUntil(self.registration.showNotification(m.title || 'MySavvy', {
    body: m.body || '', tag: m.tag || undefined, renotify: !!m.tag,
    icon: 'icon-192.png', badge: 'icon-192.png', data: { url: m.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.location.href).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
