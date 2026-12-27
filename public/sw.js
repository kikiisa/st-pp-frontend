const CACHE = 'etpp-v2'
const PRECACHE = [
  '',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
]

function resolve(path) {
  try {
    return new URL(path, self.registration.scope).toString()
  } catch {
    return path
  }
}

function shouldCache(response) {
  return Boolean(response) && (response.ok || response.type === 'opaque')
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)

      await Promise.all(
        PRECACHE.map(async (path) => {
          const url = resolve(path)

          try {
            const response = await fetch(url, { cache: 'reload' })
            if (shouldCache(response)) {
              await cache.put(url, response.clone())
            }
          } catch {
            // Satu aset gagal tidak boleh menggagalkan instalasi service worker.
          }
        }),
      )

      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('etpp-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

async function staleWhileRevalidate(event) {
  const { request } = event
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request)

  const network = fetch(request)
    .then((response) => {
      if (shouldCache(response)) {
        cache.put(request, response.clone())
      }
      return response
    })
    .catch(() => null)

  if (cached) {
    event.waitUntil(network)
    return cached
  }

  const response = await network
  return response || Response.error()
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (shouldCache(response)) {
            const copy = response.clone()
            caches
              .open(CACHE)
              .then((cache) => cache.put(resolve('index.html'), copy))
          }
          return response
        })
        .catch(async () => {
          const cache = await caches.open(CACHE)
          return (
            (await cache.match(resolve('index.html'))) ||
            (await cache.match(resolve(''))) ||
            Response.error()
          )
        }),
    )
    return
  }

  if (url.origin !== self.location.origin) {
    if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
      event.respondWith(staleWhileRevalidate(event))
    }
    return
  }

  if (url.pathname.endsWith('/sw.js')) return

  event.respondWith(staleWhileRevalidate(event))
})
