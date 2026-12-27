// @ts-check
// La web con cuentas estuvo en /cuentas/ hasta el 30-12-2026. Este fichero sustituye allí al service worker de entonces: se quita solo y
// manda a la misma página en la raíz. Las visitas sin él las lleva el 404.html.
const sw = /** @type {any} */ (globalThis);
const enLaRaiz = (/** @type {string} */ url) => url.replace('/cuentas/', '/');

sw.addEventListener('install', () => sw.skipWaiting());
sw.addEventListener('activate', (/** @type {any} */ e) =>
  e.waitUntil(
    (async () => {
      await sw.clients.claim();
      const abiertas = await sw.clients.matchAll({ type: 'window' });
      await sw.registration.unregister();
      for (const c of abiertas) c.navigate(enLaRaiz(c.url)).catch(() => {});
    })(),
  ),
);
sw.addEventListener('fetch', (/** @type {any} */ e) => {
  if (e.request.mode === 'navigate') e.respondWith(Response.redirect(enLaRaiz(e.request.url), 303));
});
