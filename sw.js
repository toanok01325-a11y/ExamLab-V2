const CACHE_PREFIX = 'examlab-v2-';
const CACHE_NAME = `${CACHE_PREFIX}cache-25`;
const CORE_FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css?v=25',
  './js/storage.js?v=25',
  './js/telemetry.js?v=25',
  './js/parser.js?v=25',
  './js/exam-engine.js?v=25',
  './js/charts.js?v=25',
  './js/cloud-sync.js?v=25',
  './js/study-plan.js?v=25',
  './js/exam-importer.js?v=25',
  './js/focus-audio.js?v=25',
  './js/app.js?v=25',
  './js/motion.js?v=25',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/media/celebration-poster.jpg',
  './data/exams.json?v=25',
  './data/playlist.json?v=25',
  './data/youtube-presets.json?v=25'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(CORE_FILES.map(url => cache.add(url)));
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(key => key.startsWith('examlab-') && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (
    url.hostname === 'script.google.com'
    || url.hostname.endsWith('.script.google.com')
    || url.hostname === 'script.googleusercontent.com'
    || url.hostname.endsWith('.script.googleusercontent.com')
    || url.hostname === 'youtube.com'
    || url.hostname.endsWith('.youtube.com')
    || url.hostname === 'youtube-nocookie.com'
    || url.hostname.endsWith('.youtube-nocookie.com')
    || url.hostname === 'youtu.be'
    || url.hostname.endsWith('.ytimg.com')
    || url.hostname.endsWith('.googlevideo.com')
  ) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Bypass video, audio, and range/206 requests so seeking works natively on Safari iOS & Chrome.
  const isMedia = request.destination === 'video'
    || request.destination === 'audio'
    || request.headers.has('range')
    || /\.(mp4|webm|mov|mp3|m4a|wav|ogg|aac|flac|opus)(\?|$)/i.test(url.pathname);
  if (isMedia) return;

  const base = new URL('./', self.registration.scope);
  const dataPath = new URL('./data/', base).pathname;
  const cssPath = new URL('./css/', base).pathname;
  const jsPath = new URL('./js/', base).pathname;
  const isData = url.pathname.startsWith(dataPath);
  const isCode = url.pathname.startsWith(cssPath) || url.pathname.startsWith(jsPath);
  const isPage = request.mode === 'navigate' || url.pathname === base.pathname || url.pathname.endsWith('/index.html');

  if (isPage || isData || isCode) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) await cache.put(request, fresh.clone());
        return fresh;
      } catch (_) {
        const cached = await cache.match(request) || (isPage ? (await cache.match('./index.html') || await cache.match('./')) : null);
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
