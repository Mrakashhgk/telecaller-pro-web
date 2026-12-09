const CACHE_NAME = 'tcl-pro-web-v1.0.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/main.css',
  './css/components.css',
  './css/leads.css',
  './css/call.css',
  './css/pdf.css',
  './css/dark-mode.css',
  './js/app.js',
  './js/db.js',
  './js/auth.js',
  './js/state.js',
  './js/utils/phone.js',
  './js/utils/date.js',
  './js/utils/score.js',
  './js/utils/helpers.js',
  './js/master/buttons.js',
  './js/master/registers.js',
  './js/master/customFields.js',
  './js/modules/leads.js',
  './js/modules/leadEdit.js',
  './js/modules/call.js',
  './js/modules/truecaller.js',
  './js/modules/kanban.js',
  './js/modules/calendar.js',
  './js/modules/reports.js',
  './js/modules/pdfReports.js',
  './js/modules/tools.js',
  './js/modules/contacts.js',
  './js/modules/backup.js',
  './js/modules/trash.js',
  './js/modules/settings.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((res) => {
          if (res && res.status === 200 && res.type !== 'opaque') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'tcl-sync') {
    event.waitUntil(Promise.resolve());
  }
});
