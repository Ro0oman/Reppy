/*
 * Service worker de Reppy: solo avisos push, no guarda nada en caché.
 * Los avisos los crea backend/utils/pushNotifications.js.
 */

const LABELS = {
  es: { open: 'Ver ahora', close: 'Cerrar' },
  en: { open: 'View', close: 'Dismiss' },
};

// Una versión nueva entra en uso al descargarse, sin esperar a que se cierren las pestañas.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const openWindows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

self.addEventListener('push', (event) => {
  let message;
  try {
    message = event.data.json();
  } catch {
    message = { body: event.data?.text() };
  }
  event.waitUntil(show(message));
});

async function show({ lang, title, body, icon, badge, tag, data }) {
  const labels = LABELS[lang] ?? LABELS.es; // sin idioma, el texto va en español
  // Con la app delante el aviso ya sale en ella: el del sistema se muestra (es obligatorio), sin sonar.
  const silent = (await openWindows()).some((client) => client.visibilityState === 'visible');
  await self.registration.showNotification(title || 'Reppy', {
    lang,
    body,
    icon: icon || '/icon-192.png',
    badge: badge || '/badge-96.png',
    silent,
    ...(silent ? {} : { vibrate: [100, 50, 100] }), // las dos cosas a la vez dan error
    ...(tag ? { tag, renotify: true } : {}),
    data: { url: data?.url || '/' },
    actions: [
      { action: 'open', title: labels.open },
      { action: 'close', title: labels.close },
    ],
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action !== 'close') event.waitUntil(open(event.notification.data.url));
});

/** Abre la página en la ventana que ya haya. No la recarga: se perdería un entrenamiento a medias. */
async function open(url) {
  const [app] = await openWindows();
  if (!app) return self.clients.openWindow(url);
  await app.focus();
  app.postMessage({ type: 'open', url }); // lo recoge App.vue
}
