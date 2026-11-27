/* Nabız çevrimdışı önbellek: site internetsiz de açılır (canlı bildirimler için internet gerekir). */
const V = 'nabiz-v3';
const CORE = ['./', 'index.html', 'assets/css/fonts.css', 'assets/css/base.css?v=3', 'assets/css/site.css?v=3', 'assets/css/interact.css?v=10',
  'assets/js/motion.js', 'assets/js/supabase.js', 'assets/js/config.js?v=2', 'assets/js/fx.js?v=3', 'assets/js/alert.js?v=3',
  'assets/js/content.js?v=2', 'assets/js/steps.js?v=2', 'assets/js/site.js?v=3', 'assets/img/favicon.svg', 'assets/audio/gather.mp3', 'assets/audio/break.mp3', 'assets/audio/phones.mp3', 'assets/audio/custom.mp3',
  'assets/fonts/archivo-normal-100-900-latin.woff2', 'assets/fonts/archivo-normal-100-900-latin-ext.woff2',
  'assets/fonts/dm-mono-normal-400-latin.woff2', 'assets/fonts/dm-mono-normal-400-latin-ext.woff2',
  'assets/fonts/dm-mono-normal-500-latin.woff2', 'assets/fonts/dm-mono-normal-500-latin-ext.woff2'];
// one missing file must not break the whole install → add them one by one
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {}))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.mp4')) return;
  // network first, cache fallback (so updates show up immediately)
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
