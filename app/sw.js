/* PerfuCalc · Service worker: funcionamiento sin conexión.

   Guarda en el dispositivo todos los archivos de una versión, juntos, en una caché con su número.
   Así la app nunca mezcla el código de una versión con la biblioteca de otra.

   Al publicar una versión nueva:
   1. Subir VERSION aquí y VERSION_APP en js/version.js (deben coincidir; formato mayor.menor.revisión, p. ej. 0.14.0).
   2. Añadir a ARCHIVOS cualquier archivo nuevo. La página de pruebas comprueba que todos existen.
   La versión nueva se descarga en segundo plano y solo se activa cuando el usuario pulsa «Actualizar». */

const VERSION = '0.15.0';
const CACHE = 'perfucalc-' + VERSION;
const ARCHIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/estilos.css',
  'js/version.js',
  'js/motor.js',
  'js/hiponatremia.js',
  'js/aviso.js',
  'js/validar-biblioteca.js',
  'js/ui.js',
  'datos/biblioteca.json',
  'iconos/icono-192.png',
  'iconos/icono-512.png',
  'iconos/icono-maskable-512.png',
  'iconos/apple-touch-icon.png',
  'iconos/favicon-32.png',
  'pruebas/index.html',
  'pruebas/pruebas.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // 'simple-infussion-': cachés del nombre anterior (hasta la 0.14.1)
    for (const k of await caches.keys()) if ((k.startsWith('perfucalc-') || k.startsWith('simple-infussion-')) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data === 'activar') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    return (await c.match(r, { ignoreSearch: true })) || fetch(r);
  })());
});
