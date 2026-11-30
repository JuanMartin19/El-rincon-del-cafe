/* =========================================================================
 * Service Worker · El Rincón del Café
 * -------------------------------------------------------------------------
 * Estrategias de caché (Cache Storage API):
 *  1. App Shell (precache):      index.html, offline.html, manifest, iconos y
 *                                los bundles de Vite (/assets/*) -> instalación.
 *  2. Navegación (HTML):         Network First -> si falla, index.html cacheado
 *                                (la SPA abre sin internet) -> si no, offline.html.
 *  3. Estáticos /assets/*:       Cache First (los nombres llevan hash, no cambian).
 *  4. API pública (GET):         Network First con respaldo en caché:
 *                                productos, destacados, detalle y promociones.
 *  5. Imágenes:                  Stale-While-Revalidate con límite de entradas.
 *  Nunca se cachea: peticiones con Authorization (datos privados del usuario),
 *  métodos distintos de GET, Socket.IO, PayPal, analítica ni /smartwatch/
 *  (el reloj Flutter tiene su propio service worker).
 * ========================================================================= */

const VERSION = 'v1.0.0';
const CACHE_SHELL = `rdc-shell-${VERSION}`;
const CACHE_RUNTIME = `rdc-runtime-${VERSION}`;
const CACHE_API = `rdc-api-${VERSION}`;
const CACHE_IMG = `rdc-img-${VERSION}`;
const CACHES_ACTUALES = [CACHE_SHELL, CACHE_RUNTIME, CACHE_API, CACHE_IMG];

const API_ORIGIN = 'https://rincon-del-cafe-api.onrender.com';
const API_TIMEOUT_MS = 6000;   // Render en frío puede tardar; no dejamos al usuario esperando infinito
const MAX_IMAGENES = 80;

const APP_SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon-48.png',
];

// Endpoints públicos que vale la pena tener sin conexión
const API_CACHEABLE = [
  /^\/api\/productos(\/destacados|\/todos|\/\d+)?\/?$/,
  /^\/api\/promociones\/activas\/?$/,
];

/* ----------------------------- INSTALACIÓN ----------------------------- */
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_SHELL);
    await cache.addAll(APP_SHELL);

    // Vite genera /assets/index-<hash>.js|css. Los leemos del index.html para
    // precachearlos y que la app completa funcione offline desde la primera visita.
    try {
      const html = await (await fetch('/index.html', { cache: 'no-store' })).text();
      const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
      if (assets.length) await cache.addAll([...new Set(assets)]);
    } catch (e) {
      // Si falla, se cachearán en tiempo de ejecución (estrategia Cache First)
    }
  })());
  // No hacemos skipWaiting aquí: la app muestra "Nueva versión disponible"
  // y el usuario decide cuándo actualizar (ver mensaje SKIP_WAITING).
});

/* ----------------------------- ACTIVACIÓN ------------------------------ */
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const nombres = await caches.keys();
    await Promise.all(
      nombres
        .filter((n) => n.startsWith('rdc-') && !CACHES_ACTUALES.includes(n))
        .map((n) => caches.delete(n))
    );
    if (self.registration.navigationPreload) {
      await self.registration.navigationPreload.enable();
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

/* ------------------------------- FETCH --------------------------------- */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;                          // POST/PUT/DELETE siempre a la red
  if (req.headers.get('Authorization')) return;              // datos privados: nunca a caché

  const url = new URL(req.url);
  if (url.pathname.startsWith('/socket.io')) return;         // tiempo real
  if (url.origin === self.location.origin && url.pathname.startsWith('/smartwatch')) return;
  if (/paypal|vercel-insights|_vercel/.test(url.href)) return;

  // 1) Navegación de la SPA
  if (req.mode === 'navigate') {
    event.respondWith(manejarNavegacion(event));
    return;
  }

  // 2) API pública
  if (url.origin === API_ORIGIN && API_CACHEABLE.some((r) => r.test(url.pathname))) {
    event.respondWith(networkFirst(req, CACHE_API, API_TIMEOUT_MS));
    return;
  }

  // 3) Imágenes (locales, del backend o externas)
  if (req.destination === 'image') {
    event.respondWith(staleWhileRevalidate(req, CACHE_IMG, MAX_IMAGENES));
    return;
  }

  // 4) Bundles de Vite con hash
  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(req, CACHE_RUNTIME));
    return;
  }

  // 5) Fuentes y demás estáticos del mismo origen
  if (url.origin === self.location.origin || req.destination === 'font' || req.destination === 'style') {
    event.respondWith(staleWhileRevalidate(req, CACHE_RUNTIME));
  }
});

/* ---------------------------- ESTRATEGIAS ------------------------------ */
async function manejarNavegacion(event) {
  try {
    const preload = await event.preloadResponse;
    if (preload) return preload;
    const res = await fetch(event.request);
    // Guardamos el index.html más reciente como respaldo
    if (res.ok) {
      const cache = await caches.open(CACHE_SHELL);
      cache.put('/index.html', res.clone());
    }
    return res;
  } catch (e) {
    const cache = await caches.open(CACHE_SHELL);
    return (await cache.match('/index.html')) || (await cache.match('/offline.html'));
  }
}

async function networkFirst(req, cacheName, timeoutMs) {
  const cache = await caches.open(cacheName);
  try {
    const res = await conTimeout(fetch(req), timeoutMs);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const cacheada = await cache.match(req);
    if (cacheada) return cacheada;
    return new Response(JSON.stringify({ error: 'Sin conexión', offline: true }), {
      status: 503,
      headers: { 'Content-Type': 'application/json', 'X-Offline': '1' },
    });
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cacheada = await cache.match(req);
  if (cacheada) return cacheada;
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    return Response.error();
  }
}

async function staleWhileRevalidate(req, cacheName, maxEntradas) {
  const cache = await caches.open(cacheName);
  const cacheada = await cache.match(req);
  const red = fetch(req)
    .then(async (res) => {
      if (res && (res.ok || res.type === 'opaque')) {
        await cache.put(req, res.clone());
        if (maxEntradas) await recortarCache(cacheName, maxEntradas);
      }
      return res;
    })
    .catch(() => undefined);
  return cacheada || (await red) || Response.error();
}

async function recortarCache(cacheName, max) {
  const cache = await caches.open(cacheName);
  const llaves = await cache.keys();
  for (let i = 0; i < llaves.length - max; i++) await cache.delete(llaves[i]);
}

function conTimeout(promesa, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promesa.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}
