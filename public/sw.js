const CACHE = 'pancing-v14';
const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/bg/laut.jpg',
  '/bg/pantai.jpg',
  '/bg/sungai.jpg',
  '/maps/laut.png',
  '/maps/pantai.png',
  '/maps/sungai.png',
  '/sprites/IMG_20261213_063021.png',
  '/fish/alu-alu-laut.png',
  '/fish/amberjack.png',
  '/fish/arwana.png',
  '/fish/bandeng.png',
  '/fish/barakuda.png',
  '/fish/baronang.png',
  '/fish/baung.png',
  '/fish/bawal-hitam.png',
  '/fish/bawal-putih.png',
  '/fish/belanak.png',
  '/fish/belida.png',
  '/fish/betok.png',
  '/fish/cakalang.png',
  '/fish/ekor-kuning.png',
  '/fish/gabus.png',
  '/fish/gindara.png',
  '/fish/gurame.png',
  '/fish/hiu-macan.png',
  '/fish/hiu-martil.png',
  '/fish/hiu-putih.png',
  '/fish/ikan-layaran.png',
  '/fish/ikan-mas.png',
  '/fish/ikan-pari.png',
  '/fish/ikan-todak.png',
  '/fish/kakap-merah.png',
  '/fish/kakap-putih.png',
  '/fish/kakatua.png',
  '/fish/kembung.png',
  '/fish/kerapu.png',
  '/fish/kudu-kudu.png',
  '/fish/kurisi.png',
  '/fish/kuwei-gerong.png',
  '/fish/layang.png',
  '/fish/lele.png',
  '/fish/lemadang.png',
  '/fish/malalugis.png',
  '/fish/manyung.png',
  '/fish/marlin-biru.png',
  '/fish/marlin-hitam.png',
  '/fish/mola-mola.png',
  '/fish/napoleon.png',
  '/fish/nila.png',
  '/fish/oarfish.png',
  '/fish/opah.png',
  '/fish/pari-manta.png',
  '/fish/patin.png',
  '/fish/peperek.png',
  '/fish/raja-laut.png',
  '/fish/selar.png',
  '/fish/sembilang.png',
  '/fish/senangin.png',
  '/fish/sunglir.png',
  '/fish/tenggiri.png',
  '/fish/terbang.png',
  '/fish/teri.png',
  '/fish/tongkol.png',
  '/fish/tuna-gigi-anjing.png',
  '/fish/tuna-sirip-biru.png',
  '/fish/tuna-sirip-kuning.png',
  '/fish/wahoo.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // addAll gagal bila satu file hilang; pakai add satu per satu agar tahan.
        Promise.all(
          PRECACHE.map((url) =>
            cache.add(url).catch(() => {
              /* abaikan aset yang gagal di-cache */
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

// Cache-First untuk aset statis (gambar, css, js, font).
// Network-First dengan fallback cache untuk navigasi (HTML).
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/ws')) return;

  const isNavigate = req.mode === 'navigate';

  if (isNavigate) {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res && res.ok) {
            const cache = await caches.open(CACHE);
            cache.put(req, res.clone());
          }
          return res;
        } catch (err) {
          const cached =
            (await caches.match(req, { ignoreSearch: true })) ||
            (await caches.match('/index.html')) ||
            (await caches.match('/'));
          if (cached) return cached;
          return new Response('Offline', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })()
    );
    return;
  }

  // Cache-First (Stale-While-Revalidate ringan): kembalikan cache bila ada,
  // lalu perbarui di latar belakang.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req, { ignoreSearch: true });
      const networkPromise = fetch(req)
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);

      if (cached) {
        // Perbarui cache di latar belakang tanpa memblokir respons.
        networkPromise.catch(() => {});
        return cached;
      }
      const res = await networkPromise;
      if (res) return res;
      return new Response('Offline', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    })()
  );
});
