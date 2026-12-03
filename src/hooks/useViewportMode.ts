import { useEffect, useState } from 'react';

export interface ViewportMode {
  width: number;
  height: number;
  isMobile: boolean;
  isPortrait: boolean;
  isCompactLandscape: boolean;
  isTouchCoarse: boolean;
}

function readViewportMode(): ViewportMode {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 800,
      isMobile: false,
      isPortrait: false,
      isCompactLandscape: false,
      isTouchCoarse: false,
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const isMobile = width < 1024;
  const isPortrait = isMobile && height > width;
  const isCompactLandscape = isMobile && width >= height;
  const isTouchCoarse =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;

  return {
    width,
    height,
    isMobile,
    isPortrait,
    isCompactLandscape,
    isTouchCoarse,
  };
}

/**
 * Detecta tamaño de pantalla, orientación vertical (portrait) en móviles/tabletas
 * y dispositivos táctiles de puntero grueso para adaptar encuadres SVG y controles.
 */
export function useViewportMode(): ViewportMode {
  const [viewport, setViewport] = useState<ViewportMode>(() => readViewportMode());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const update = () => {
      setViewport((prev) => {
        const next = readViewportMode();
        if (
          prev.width === next.width &&
          prev.height === next.height &&
          prev.isTouchCoarse === next.isTouchCoarse
        ) {
          return prev;
        }
        return next;
      });
    };

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    if (mql) {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', update);
      } else if (typeof mql.addListener === 'function') {
        mql.addListener(update);
      }
    }

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', update);
        } else if (typeof mql.removeListener === 'function') {
          mql.removeListener(update);
        }
      }
    };
  }, []);

  return viewport;
}
