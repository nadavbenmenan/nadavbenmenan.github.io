// עובד שירות של "כושר" (באתר בלבד. באפליקציה הקוד ארוז בתוך קובץ ההתקנה).
// הדף נטען קודם מהרשת (הגרסה האחרונה), ובלי רשת מהמטמון.
// מספר הבנייה (kosher-vNN): האפליקציה משווה אותו לזה שבתוכה, וכשכאן גדול יותר מציעה עדכון.
const מטמון = 'kosher-v7';
const קבצים = ['./', 'index.html', 'ליבה.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'badge-96.png'];
const גופנים = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
self.addEventListener('install', e => { e.waitUntil(caches.open(מטמון).then(c => c.addAll(קבצים)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kosher-') && k !== מטמון).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('notificationclick', e => { e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window'}).then(l => { const c = l.find(x => x.url.startsWith(self.registration.scope)); return c ? c.focus() : self.clients.openWindow('./'); })); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if(e.request.method !== 'GET') return;
  if(גופנים.includes(u.origin)){
    e.respondWith(caches.open(מטמון).then(c => c.match(e.request).then(ת => ת || fetch(e.request).then(ר => { if(ר.ok) c.put(e.request, ר.clone()); return ר; }))));
    return;
  }
  if(u.origin !== location.origin || u.pathname.endsWith('.apk')) return;
  e.respondWith(fetch(e.request).then(ת => { const עותק = ת.clone(); caches.open(מטמון).then(c => c.put(e.request, עותק)); return ת; })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(ת => ת || caches.match('index.html'))));
});
