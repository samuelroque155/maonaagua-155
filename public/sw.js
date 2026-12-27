/* global clients */

// Endereços relativos ao escopo do service worker, para funcionar tanto na
// raiz (domínio próprio/Capacitor) quanto num subcaminho (GitHub Pages).
function enderecoDoApp(caminho = '') {
  try {
    return new URL(caminho, self.registration.scope).href;
  } catch {
    return caminho || '/';
  }
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', () => {
  self.clients.claim();
});

function marcarAviso(id, remover = false) {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open('MaoNaAguaAvisos', 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('exibidos');
    pedido.onerror = () => reject(pedido.error);
    pedido.onsuccess = () => {
      const banco = pedido.result;
      const tx = banco.transaction('exibidos', 'readwrite');
      const loja = tx.objectStore('exibidos');
      // add e a chave única impedem duas entregas simultâneas do mesmo aviso.
      if (remover) loja.delete(id); else loja.add(true, id);
      tx.oncomplete = () => { banco.close(); resolve(true); };
      tx.onabort = tx.onerror = () => {
        banco.close();
        if (tx.error?.name === 'ConstraintError') resolve(false);
        else reject(tx.error);
      };
    };
  });
}

self.addEventListener('push', event => {
  let aviso = {};
  try { aviso = event.data?.json() || {}; } catch { /* Mensagem inválida: aviso genérico. */ }
  event.waitUntil((async () => {
    const id = typeof aviso.id === 'string' && aviso.id.length <= 100 ? aviso.id : null;
    if (id && !await marcarAviso(id)) return;
    try {
      await self.registration.showNotification(typeof aviso.title === 'string' ? aviso.title.slice(0, 80) : 'Mão Na Água — limpeza', {
        body: typeof aviso.body === 'string' ? aviso.body.slice(0, 650) : 'Confira as piscinas pendentes na agenda de hoje.',
        icon: enderecoDoApp('icon-512.png'), badge: enderecoDoApp('icon-192.png'), tag: typeof aviso.tag === 'string' ? aviso.tag.slice(0, 100) : 'limpezas-do-dia', renotify: false
      });
    } catch (erro) {
      if (id) await marcarAviso(id, true);
      throw erro;
    }
  })());
});

// To handle clicks on the notification
self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  // Focus or open the app
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(windowClients => {
      for (var i = 0; i < windowClients.length; i++) {
        var client = windowClients[i];
        if (client.url.includes('/') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(enderecoDoApp());
      }
    })
  );
});
