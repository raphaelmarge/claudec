/* ============================================================
   TORQUE FITNESS — Service Worker (PWA offline)
   Estratégia NETWORK-FIRST para os arquivos do app (mesma origem):
   quando online, sempre baixa a versão mais nova (assim correções
   entram na hora); o cache serve só de reserva para uso offline.
   Chamadas externas (Supabase, CDN, fontes) passam direto pela rede.
   Suba o número da versão ao mudar a estratégia.
   ============================================================ */
const CACHE = 'torque-app-v10-product-pages';
const SHELL = [
  './index.html',
  './css/site.css?v=20260718d',
  './css/premium.css?v=20261122b',
  './js/premium.js?v=20260905',
  './css/product-page.css?v=20261205',
  './css/product-gallery.css?v=20261205',
  './js/product-gallery.js?v=20261205',
  './js/product-feedback.js?v=20261205',
  './js/site.js?v=20261205',
  './js/config.js?v=20260718d',
  './js/products.js?v=20260718d',
  './js/nomes.js?v=20260718d',
  './js/descricoes.js?v=20260718d',
  './app.html',
  './css/styles.css',
  './js/config.js',
  './js/cloud.js?v=20261122fx',
  './js/products.js',
  './js/secure.js',
  './js/app.js?v=20261205',
  './assets/logo-torque.svg',
  './assets/hero-torque-fitness.jpg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './app.webmanifest'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('torque-app-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                      // não mexe em POST/auth
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;       // Supabase/CDN/fontes: rede direta

  // mesma origem: NETWORK-FIRST com {cache:'no-store'} — ignora o cache HTTP
  // do GitHub Pages e sempre traz a versão mais nova quando online; cai no
  // cache do SW (e em app.html na navegação) apenas quando offline.
  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(c => c || (req.mode === 'navigate' ? caches.match(url.pathname.endsWith('/app.html') ? './app.html' : './index.html') : Response.error())))
  );
});
