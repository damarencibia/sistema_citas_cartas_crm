/* Service Worker de Nexo Platform.
   Precarga el app shell (assets del build) y maneja notificaciones push. */

interface ManifestEntry {
  url: string;
  revision: string | null;
}

interface WindowClientLike {
  type: string;
  focus(): Promise<void>;
  navigate(url: string): Promise<void>;
}

interface ExtendableEventLike {
  waitUntil(promise: Promise<unknown>): void;
}

interface FetchEventLike extends ExtendableEventLike {
  request: Request;
  respondWith(response: Promise<Response>): void;
}

interface PushEventLike extends ExtendableEventLike {
  data: { json(): unknown; text(): string } | null;
}

interface NotificationClickEventLike extends ExtendableEventLike {
  notification: { close(): void; data?: unknown };
  action?: string;
}

interface ServiceWorkerScope {
  __WB_MANIFEST: Array<ManifestEntry | string>;
  location: Location;
  registration: {
    showNotification(title: string, options?: NotificationOptions): Promise<void>;
  };
  clients: {
    matchAll(opts?: { type?: string; includeUncontrolled?: boolean }): Promise<WindowClientLike[]>;
    openWindow(url: string): Promise<WindowClientLike | null>;
    claim(): Promise<void>;
  };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install', handler: (event: ExtendableEventLike) => void): void;
  addEventListener(type: 'activate', handler: (event: ExtendableEventLike) => void): void;
  addEventListener(type: 'fetch', handler: (event: FetchEventLike) => void): void;
  addEventListener(type: 'push', handler: (event: PushEventLike) => void): void;
  addEventListener(
    type: 'notificationclick',
    handler: (event: NotificationClickEventLike) => void,
  ): void;
}

const ctx = self as unknown as ServiceWorkerScope;

// OJO: el plugin inyecta el manifiesto buscando el literal `self.__WB_MANIFEST`
// en el JS compilado; no reemplazar esta expresión por una variable intermedia.
const manifestEntries = (self as unknown as ServiceWorkerScope).__WB_MANIFEST.map((entry) =>
  typeof entry === 'string' ? { url: entry, revision: null as string | null } : entry,
);
const manifestUrls = manifestEntries.map((entry) => new URL(entry.url, ctx.location.origin).href);
const precacheUrls = [...new Set(manifestUrls)];

// Caché versionada por build (hash del manifiesto de precache): cada deploy
// genera un nombre nuevo y el handler 'activate' borra las cachés anteriores.
// Con un nombre fijo ('nexo-v2') los assets viejos se acumulaban por siempre.
function hashString(value: string): string {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16);
}
const CACHE_NAME = `nexo-${hashString(
  manifestEntries.map((entry) => `${entry.url}:${entry.revision ?? ''}`).join('|'),
)}`;

const appShellUrl = new URL('index.html', ctx.location.origin).href;

ctx.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      // Precache resiliente: cache.addAll() es atómico — si UN archivo falla
      // (red móvil, deploy en curso), la instalación entera se aborta y el
      // navegador conserva el SW viejo indefinidamente. Con allSettled, los
      // que falten se piden por red en modo online y el SW sí se actualiza.
      .then((cache) =>
        Promise.allSettled(precacheUrls.map((url) => cache.add(url).catch(() => undefined))),
      )
      .then(() => ctx.skipWaiting()),
  );
});

ctx.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => ctx.clients.claim()),  );
});

ctx.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== ctx.location.origin) return;
  // La API propia nunca se cachea (p. ej. el .ics de una cita cambia si la cita se reprograma).
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Nunca cachear ni servir como app shell una respuesta de error
          // (401/5xx transitorio de Vercel durante un deploy): quedaría
          // envenenando las siguientes cargas. Servir el shell cacheado.
          if (!response.ok) {
            return caches
              .match(appShellUrl)
              .then((cached) => cached ?? response)
              .catch(() => response);
          }
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(appShellUrl, copy)).catch(() => undefined);
          return response;
        })
        .catch(() =>
          caches.match(appShellUrl).then((cached) => cached ?? new Response('', { status: 503 })),
        ),
    );
    return;
  }

  event.respondWith(
    caches
      .match(request)
      .then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        });
      })
      // Sin este catch, un fallo de red/aborto deja la promesa rechazada
      // sin capturar ("Uncaught (in promise) TypeError: Failed to fetch").
      .catch(() => new Response('', { status: 503 })),
  );
});

interface PushPayload {
  title?: string;
  body?: string;
  icon?: string;
  badge?: string;
  url?: string;
}

interface NexoNotificationAction {
  action: string;
  title: string;
}

interface NexoNotificationOptions extends NotificationOptions {
  vibrate: number[];
  renotify: boolean;
  actions: NexoNotificationAction[];
}

ctx.addEventListener('push', (event) => {
  let payload: PushPayload = {};
  try {
    payload = event.data ? (event.data.json() as PushPayload) : {};
  } catch {
    payload = { body: event.data?.text() ?? '' };
  }

  const title = payload.title || 'Nexo Platform';
  const tag = typeof (payload as Record<string, unknown>).tag === 'string'
    ? (payload as Record<string, unknown>).tag as string
    : 'nexo-notification';
  const options: NexoNotificationOptions = {
    body: payload.body || '',
    icon: new URL('icons/pwa-512x512.png', ctx.location.origin).href,
    badge: new URL('icons/pwa-64x64.png', ctx.location.origin).href,
    data: { url: payload.url || '/' },
    vibrate: [200, 100, 200],
    tag,
    renotify: true,
    actions: [{ action: 'open', title: 'Abrir' }],
  };

  event.waitUntil(ctx.registration.showNotification(title, options));
});

ctx.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action && event.action !== 'open') return;
  const targetUrl = (event.notification.data as { url?: string } | undefined)?.url || '/';

  event.waitUntil(
    ctx.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.type === 'window') {
          client.focus();
          client.navigate(targetUrl);
          return;
        }
      }
      return ctx.clients.openWindow(targetUrl);
    }),
  );
});
