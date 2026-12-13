// עובד שירות של "טיול סקי" (באתר בלבד. באפליקציה הקוד ארוז בתוך קובץ ההתקנה).
// הדף נטען קודם מהרשת (הגרסה האחרונה), ובלי רשת מהמטמון. המפה, השטח והתמונות נשמרים כדי לעבוד בלי קליטה.
// רקע המפה (טופוגרפית, לוויין, רחובות): רק אריחים שנצפו נשמרים (הכללים של הספקים אוסרים הורדה מראש של אזור).
// מספר הבנייה (ski-vNN): האפליקציה משווה אותו לזה שבתוכה, וכשכאן גדול יותר מציעה עדכון.
const מטמון = 'ski-v28';
const קבצים = ['./', 'index.html', 'ליבה.js', 'מפה.js', 'שטח.js', 'שטח.jpg', 'תמונות/נוף.jpg', 'תמונות/גולש.jpg', 'resorts/resorts.js', 'resorts/sybelles-map.js', 'resorts/sybelles-terrain.js', 'resorts/sybelles-terrain.jpg', 'fb-app.js', 'fb-auth.js', 'fb-store.js',
  'manifest.json', 'icon-192.png', 'icon-512.png', 'badge-96.png'];
const גופנים = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
self.addEventListener('install', e => { e.waitUntil(caches.open(מטמון).then(c => c.addAll(קבצים)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== מטמון && k !== 'ski-topo').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if(e.request.method !== 'GET') return;
  if(גופנים.includes(u.origin) || /(\.tile\.opentopomap\.org|^tile\.openstreetmap\.org|^server\.arcgisonline\.com)$/.test(u.hostname)){
    const c0 = גופנים.includes(u.origin) ? מטמון : 'ski-topo';
    e.respondWith(caches.open(c0).then(c => c.match(e.request).then(ת => ת || fetch(e.request).then(ר => { if(ר.ok) c.put(e.request, ר.clone()); return ר; }))));
    return;
  }
  if(u.origin !== location.origin || u.pathname.endsWith('.apk')) return;
  e.respondWith(fetch(e.request).then(ת => { const עותק = ת.clone(); caches.open(מטמון).then(c => c.put(e.request, עותק)); return ת; })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(ת => ת || caches.match('index.html'))));
});
