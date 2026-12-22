/**
 * Service Worker for JurisActe Legal Suite (Version v19)
 * - Complete offline resilience for 487 anonymized procedural acts, 487 anonymized standard models, and 460 OHADA corporate templates.
 * - Precaches built Vite JS/CSS bundles + HTML shell + JSON databases + icons.
 * - Stale-While-Revalidate for offline JSON datasets with safe offline fallback.
 * - Network-first with cached index.html fallback for navigation.
 * - Explicit UPDATE_CACHE message support for runtime JS/CSS bundle & dataset refresh.
 */

const CACHE_NAME = 'jurisacte-pwa-v19';

const BUILD_ASSETS = ["./assets/index-C-pi6uR8.js","./assets/index-CE0urbjN.css","./assets/index.es-CBeNFxuH.js","./assets/purify.es-BKhw-OoW.js"];

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.ico',
  './data/compiled-acts.json',
  './data/standard-templates-490.json',
  './data/ohada-societes-templates.json',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png'
];

async function discoverAndCacheShell(cache, cacheMode = 'no-cache') {
  const discovered = [];
  try {
    const indexRes = await fetch('./index.html', { cache: cacheMode });
    if (indexRes && indexRes.ok) {
      await cache.put('./index.html', indexRes.clone());
      await cache.put('./', indexRes.clone());
      const html = await indexRes.text();
      const matches = html.matchAll(/(?:src|href)=["']([^"']+)["']/gi);
      for (const m of matches) {
        const raw = m[1];
        if (
          raw &&
          !raw.startsWith('http://') &&
          !raw.startsWith('https://') &&
          !raw.startsWith('data:') &&
          !raw.startsWith('#')
        ) {
          if (raw.endsWith('.js') || raw.endsWith('.css') || raw.endsWith('.tsx')) {
            discovered.push(raw.startsWith('/') ? `.${raw}` : raw);
          }
        }
      }
    }
  } catch {
    // Offline during SW update check
  }
  return discovered;
}

async function cacheUrls(urls, cacheMode = 'no-cache') {
  const cache = await caches.open(CACHE_NAME);
  const discovered = await discoverAndCacheShell(cache, cacheMode);
  const uniqueUrls = Array.from(new Set([...urls, ...BUILD_ASSETS, ...discovered].filter(Boolean)));
  const results = await Promise.allSettled(
    uniqueUrls.map(async (asset) => {
      const res = await fetch(asset, { cache: cacheMode });
      if (res && res.ok) {
        await cache.put(asset, res.clone());
        return true;
      }
      return false;
    })
  );
  return results;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    cacheUrls(CORE_ASSETS, 'no-cache').then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'UPDATE_CACHE') {
    const extraUrls = Array.isArray(data.urls) ? data.urls : [];
    event.waitUntil(
      cacheUrls([...CORE_ASSETS, ...extraUrls], 'reload')
        .then(() => self.skipWaiting())
        .then(() => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ ok: true, cacheName: CACHE_NAME });
          }
        })
        .catch((err) => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({
              ok: false,
              error: err && err.message ? err.message : 'Cache update failed',
            });
          }
        })
    );
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // External origins: cache Google Fonts only; bypass Firebase/auth/external APIs
  if (url.origin !== self.location.origin) {
    if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
      event.respondWith(
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request)
            .then((response) => {
              if (response && response.status === 200) {
                const clone = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
              }
              return response;
            })
            .catch(() => Response.error());
        })
      );
    }
    return;
  }

  if (url.pathname.includes('/api/')) return;

  // 1. Data JSON & manifest: Stale-While-Revalidate with safe offline fallback
  if (url.pathname.endsWith('.json') || url.pathname.endsWith('.webmanifest')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cachedResponse =
          (await cache.match(event.request)) ||
          (await cache.match(event.request, { ignoreSearch: true }));

        const forceNetwork =
          event.request.cache === 'reload' || event.request.cache === 'no-store';

        const networkPromise = fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          })
          .catch(() => null);

        if (forceNetwork) {
          const fresh = await networkPromise;
          if (fresh) return fresh;
          if (cachedResponse) return cachedResponse;
        } else if (cachedResponse) {
          event.waitUntil(networkPromise);
          return cachedResponse;
        } else {
          const fresh = await networkPromise;
          if (fresh) return fresh;
        }

        return new Response('[]', {
          status: 503,
          statusText: 'Offline cache unavailable',
          headers: { 'Content-Type': 'application/json' },
        });
      })
    );
    return;
  }

  // 2. Navigation requests: Network-first, fallback to cached index.html
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            const indexClone = response.clone();
            const rootClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, clone);
              cache.put('./index.html', indexClone);
              cache.put('./', rootClone);
            });
          }
          return response;
        })
        .catch(async () => {
          return (
            (await caches.match(event.request)) ||
            (await caches.match('./index.html')) ||
            (await caches.match('./')) ||
            Response.error()
          );
        })
    );
    return;
  }

  // 3. Vite dev-mode unbundled modules: Network-first, fallback to cache offline
  if (
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.includes('node_modules')
  ) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(async () => (await caches.match(event.request)) || Response.error())
    );
    return;
  }

  // 4. Production hashed static assets & icons: Cache-first, fallback to Network
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => Response.error());
    })
  );
});
