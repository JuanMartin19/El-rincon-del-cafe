import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { PayPalScriptProvider } from '@paypal/react-paypal-js'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { registrarServiceWorker } from './pwa/registerSW'

// Leemos el Client ID de las variables de entorno
const paypalOptions = {
  "client-id": import.meta.env.VITE_PAYPAL_CLIENT_ID, 
  currency: "MXN",
  intent: "capture"
};

// PWA: registra el Service Worker (solo en producción)
registrarServiceWorker()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PayPalScriptProvider options={paypalOptions}>
      <App />
      <SpeedInsights />
    </PayPalScriptProvider>
  </StrictMode>,
)