import React, { useEffect, useState } from 'react';
import { PWA_UPDATE_EVENT, aplicarActualizacion } from '../pwa/registerSW';
import { showToast } from './ToastProvider';

// Muestra el estado de la PWA:
//  - Barra superior cuando no hay conexión (y aviso al recuperarla)
//  - Botón flotante "Instalar app" (evento beforeinstallprompt) o instrucciones en iOS
//  - Aviso cuando hay una nueva versión del Service Worker lista
export default function PwaStatus() {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [promptInstalar, setPromptInstalar] = useState(null);
  const [mostrarIOS, setMostrarIOS] = useState(false);
  const [hayActualizacion, setHayActualizacion] = useState(false);

  const yaInstalada =
    window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

  // Conexión
  useEffect(() => {
    const alConectar = () => {
      setOnline(true);
      showToast({ icon: '📶', title: 'Conexión recuperada', sub: 'Sincronizando con el servidor' });
    };
    const alDesconectar = () => setOnline(false);
    window.addEventListener('online', alConectar);
    window.addEventListener('offline', alDesconectar);
    return () => {
      window.removeEventListener('online', alConectar);
      window.removeEventListener('offline', alDesconectar);
    };
  }, []);

  // Instalación
  useEffect(() => {
    const antesDeInstalar = (e) => {
      e.preventDefault(); // guardamos el evento para lanzarlo con nuestro botón
      setPromptInstalar(e);
    };
    const instalada = () => {
      setPromptInstalar(null);
      showToast({ icon: '☕', title: 'App instalada', sub: 'Ya puedes abrirla desde tu pantalla de inicio' });
    };
    window.addEventListener('beforeinstallprompt', antesDeInstalar);
    window.addEventListener('appinstalled', instalada);

    // iOS Safari no tiene beforeinstallprompt: mostramos instrucciones manuales
    const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    let descartado = false;
    try { descartado = localStorage.getItem('rdc_ios_tip') === '1'; } catch { /* sin storage */ }
    if (esIOS && !yaInstalada && !descartado) setMostrarIOS(true);

    return () => {
      window.removeEventListener('beforeinstallprompt', antesDeInstalar);
      window.removeEventListener('appinstalled', instalada);
    };
  }, [yaInstalada]);

  // Actualizaciones del Service Worker
  useEffect(() => {
    const alActualizar = () => setHayActualizacion(true);
    window.addEventListener(PWA_UPDATE_EVENT, alActualizar);
    return () => window.removeEventListener(PWA_UPDATE_EVENT, alActualizar);
  }, []);

  const instalar = async () => {
    if (!promptInstalar) return;
    promptInstalar.prompt();
    await promptInstalar.userChoice;
    setPromptInstalar(null);
  };

  const cerrarIOS = () => {
    setMostrarIOS(false);
    try { localStorage.setItem('rdc_ios_tip', '1'); } catch { /* sin storage */ }
  };

  return (
    <>
      {!online && (
        <div role="status" aria-live="polite" style={s.offline}>
          Sin conexión · Estás viendo el menú guardado. Los pedidos y el carrito se activan al reconectar.
        </div>
      )}

      {hayActualizacion && (
        <div role="alert" style={s.update}>
          <span>Hay una nueva versión de la app.</span>
          <button style={s.btnSmall} onClick={aplicarActualizacion}>Actualizar</button>
        </div>
      )}

      {promptInstalar && !yaInstalada && (
        <button style={s.install} onClick={instalar} aria-label="Instalar la aplicación">
          <img src="/icons/icon-192.png" alt="" style={s.installIcon} />
          Instalar app
        </button>
      )}

      {mostrarIOS && (
        <div style={s.ios}>
          <span>Para instalar: toca <b>Compartir</b> y luego <b>Agregar a pantalla de inicio</b>.</span>
          <button style={s.close} onClick={cerrarIOS} aria-label="Cerrar">✕</button>
        </div>
      )}
    </>
  );
}

const s = {
  offline: {
    position: 'fixed', top: 0, left: 0, right: 0, zIndex: 300,
    background: '#8A2E2D', color: '#F9F6F0', textAlign: 'center',
    fontSize: 13, fontWeight: 600, padding: '8px 16px',
  },
  update: {
    position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 300,
    background: '#16110F', border: '1px solid #D4A373', color: '#F9F6F0', borderRadius: 10,
    padding: '10px 14px', display: 'flex', gap: 12, alignItems: 'center', fontSize: 13,
    boxShadow: '0 8px 24px rgba(0,0,0,.4)', maxWidth: 'calc(100vw - 32px)',
  },
  btnSmall: {
    background: '#D4A373', color: '#16110F', border: 0, borderRadius: 6, padding: '6px 12px',
    fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em', cursor: 'pointer',
  },
  install: {
    position: 'fixed', bottom: 24, left: 24, zIndex: 250, display: 'flex', alignItems: 'center', gap: 8,
    background: '#D4A373', color: '#16110F', border: 0, borderRadius: 999, padding: '10px 18px 10px 10px',
    fontWeight: 700, fontSize: 12, textTransform: 'uppercase', letterSpacing: '.08em', cursor: 'pointer',
    boxShadow: '0 8px 24px rgba(0,0,0,.4)',
  },
  installIcon: { width: 28, height: 28, borderRadius: 8 },
  ios: {
    position: 'fixed', bottom: 16, left: 16, right: 16, zIndex: 250, background: '#16110F',
    border: '1px solid #3A2E2A', color: '#F9F6F0', borderRadius: 10, padding: '12px 14px',
    fontSize: 13, display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between',
  },
  close: { background: 'none', border: 0, color: '#B0A39C', fontSize: 16, cursor: 'pointer' },
};
