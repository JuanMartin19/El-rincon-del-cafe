# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

# El Rincón del Café - PWA

[![CI/CD Pipeline](https://github.com/TU_USUARIO/mi-proyectoTenis/actions/workflows/ci.yml/badge.svg)](https://github.com/TU_USUARIO/mi-proyectoTenis/actions/workflows/ci.yml)
[![Despliegue GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-success?logo=github)](https://TU_USUARIO.github.io/mi-proyectoTenis/)

Este proyecto es una Progressive Web App (PWA) de alto rendimiento para la gestión de una cafetería de especialidad.
## Funcionalidad PWA

| Pieza | Archivo | Qué hace |
|---|---|---|
| Manifiesto | `public/manifest.webmanifest` | Nombre, iconos (192, 512 y maskable), colores, `display: standalone`, accesos directos (Menú, Carrito, Favoritos) |
| Service Worker | `public/sw.js` | Precarga el App Shell y los bundles de Vite; estrategias Network First (navegación y API pública), Cache First (`/assets/*`) y Stale-While-Revalidate (imágenes) |
| Registro | `src/pwa/registerSW.js` | Registra el SW solo en producción y detecta versiones nuevas |
| Estado PWA | `src/components/PwaStatus.jsx` | Barra "Sin conexión", botón "Instalar app", instrucciones en iOS y aviso de actualización |
| Página offline | `public/offline.html` | Respaldo cuando una ruta no está en caché |
| Cabeceras | `vercel.json` | `sw.js` sin caché, `Content-Type` del manifiesto, assets inmutables |

**Qué funciona sin internet:** inicio, menú (`/api/productos`, destacados, detalle y promociones activas, desde la última vez que se cargaron) e imágenes ya vistas.
**Qué no se cachea, a propósito:** cualquier petición con `Authorization` (carrito, favoritos, pedidos y panel admin), métodos POST/PUT/DELETE, Socket.IO y PayPal. Así no quedan datos privados guardados en el dispositivo.

**Cómo probarlo localmente**
```bash
npm run build
npm run preview        # abre http://localhost:4173
```
En Chrome: DevTools → Application → Manifest / Service Workers / Cache Storage. Para simular sin conexión: Network → Offline y recarga `/catalog`.
