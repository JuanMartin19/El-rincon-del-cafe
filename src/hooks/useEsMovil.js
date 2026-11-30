import { useEffect, useState } from 'react';

// true cuando la pantalla mide 820 px o menos (celulares y tablets en vertical).
// Se usa para cambiar los estilos en línea de las páginas a una sola columna (C4 responsivo).
export const BREAKPOINT_MOVIL = '(max-width: 820px)';

export default function useEsMovil() {
  const [esMovil, setEsMovil] = useState(() => window.matchMedia?.(BREAKPOINT_MOVIL).matches ?? false);

  useEffect(() => {
    const mq = window.matchMedia?.(BREAKPOINT_MOVIL);
    if (!mq) return;
    const alCambiar = (e) => setEsMovil(e.matches);
    mq.addEventListener('change', alCambiar);
    return () => mq.removeEventListener('change', alCambiar);
  }, []);

  return esMovil;
}
