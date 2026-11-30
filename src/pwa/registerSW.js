// Registro del Service Worker de la PWA.
// Solo se activa en producción (npm run build / Vercel). En `npm run dev` se omite para
// que la caché no interfiera mientras programas. Para probarlo local: npm run build && npm run preview

export const PWA_UPDATE_EVENT = 'rdc:sw-update';

let registroActual = null;

export function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    console.info('[PWA] Este navegador no soporta Service Workers');
    return;
  }
  if (!import.meta.env.PROD) {
    console.info('[PWA] Service Worker deshabilitado en desarrollo');
    return;
  }

  window.addEventListener('load', async () => {
    try {
      const registro = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      registroActual = registro;
      console.info('[PWA] Service Worker registrado con scope:', registro.scope);

      // Ya había una versión nueva esperando
      if (registro.waiting && navigator.serviceWorker.controller) {
        avisarActualizacion(registro);
      }

      registro.addEventListener('updatefound', () => {
        const nuevo = registro.installing;
        if (!nuevo) return;
        nuevo.addEventListener('statechange', () => {
          // "installed" + ya hay un controlador = es una actualización, no la primera instalación
          if (nuevo.state === 'installed' && navigator.serviceWorker.controller) {
            avisarActualizacion(registro);
          }
        });
      });

      // Buscar actualizaciones cada hora mientras la app esté abierta
      setInterval(() => registro.update().catch(() => {}), 60 * 60 * 1000);
    } catch (err) {
      console.error('[PWA] Error al registrar el Service Worker:', err);
    }
  });

  // Cuando el nuevo SW toma el control, recargamos una sola vez
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recargando) return;
    recargando = true;
    window.location.reload();
  });
}

function avisarActualizacion(registro) {
  window.dispatchEvent(new CustomEvent(PWA_UPDATE_EVENT, { detail: registro }));
}

// Lo llama el botón "Actualizar" de PwaStatus
export function aplicarActualizacion() {
  const esperando = registroActual?.waiting;
  if (esperando) esperando.postMessage({ type: 'SKIP_WAITING' });
}
