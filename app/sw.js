/* 西综研习台 · Service Worker
   策略：应用外壳预缓存 + 静态资源 stale-while-revalidate
   注意：只接管同源请求，不缓存讲义 PDF（体积大且源可配置） */
const VERSION = 'xz-studio-v21';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/app.css',
  './assets/css/components.css',
  './assets/js/core.js',
  './assets/js/mnemonics.js',
  './assets/data/mnemonics.js',
  './assets/js/theme.js',
  './assets/js/board.js',
  './assets/js/reader.js',
  './assets/js/writing.js',
  './assets/js/poster.js',
  './assets/js/links.js',
  './assets/js/settings.js',
  './assets/js/app.js',
  './assets/data/tasks.js',
  './assets/data/tasks-kb.js',
  './assets/data/toc.js',
  './assets/data/prompt.js',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // 跨域（PDF 源、API）直接放行
  if (/\.pdf($|\?)/i.test(url.pathname)) return;      // 不缓存 PDF

  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
