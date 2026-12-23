const CACHE_PREFIX = 'examlab-v2-';
const CACHE_NAME = `${CACHE_PREFIX}cache-3`;
const CORE_FILES = [
  './', './index.html', './manifest.json', './css/style.css',
  './js/storage.js', './js/parser.js', './js/exam-engine.js', './js/charts.js', './js/app.js', './js/motion.js',
  './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png',
  './assets/media/hero-poster.jpg', './assets/media/celebration-poster.jpg',
  './data/exams.json',
  './data/questions/Thue_99_cau_loc_trung_ExamLab.json',
  './data/questions/Lich_su_Dang_69_cau_ExamLab.json',
  './data/questions/Lich_su_Dang_cuoi_ki_81_cau_thu_tu_goc_ExamLab.json'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
    .map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept or cache video / range requests so mobile playback and HTTP 206 work natively.
  const isVideo = request.destination === 'video'
    || request.headers.has('range')
    || /\.(mp4|webm|mov)(\?|$)/i.test(url.pathname);
  if (isVideo) return;

  const base = new URL('./', self.registration.scope);
  const dataPath = new URL('./data/', base).pathname;
  const isData = url.pathname.startsWith(dataPath);
  const isPage = request.mode === 'navigate' || url.pathname === base.pathname || url.pathname.endsWith('/index.html');

  if (isPage || isData) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) await cache.put(request, fresh.clone());
        return fresh;
      } catch (_) {
        const cached = await cache.match(request) || (isPage ? await cache.match('./index.html') : null);
        return cached || new Response('Offline — nội dung này chưa có trong bộ nhớ đệm.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const fresh = await fetch(request);
      if (fresh && fresh.ok) await cache.put(request, fresh.clone());
      return fresh;
    } catch (_) {
      return new Response('Offline — tài nguyên chưa được lưu.', { status: 503 });
    }
  })());
});
