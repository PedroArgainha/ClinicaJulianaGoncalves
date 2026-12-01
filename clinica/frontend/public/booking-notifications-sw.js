/* Only notifications: never cache pages, API responses or personal booking data. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* Show a generic notification. */ }
  const tag = typeof data.tag === 'string' && /^booking-push-[0-9]+$/.test(data.tag) ? data.tag : undefined;
  event.waitUntil(self.registration.showNotification('Nova marcação', {
    body: 'Foi confirmada uma nova reserva. Abra o backoffice para consultar.',
    icon: '/icons/backoffice-192.png',
    badge: '/icons/notification-badge.png',
    tag,
    data: { url: '/painel/reservas' },
  }).then(() => self.clients.matchAll({type: 'window', includeUncontrolled: true}))
    .then(clients => { for (const client of clients) client.postMessage({type: 'clinica:new-booking'}); }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL('/painel/reservas', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(async clients => {
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin && new URL(client.url).pathname.startsWith('/painel')) {
        await client.navigate(target); return client.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});
