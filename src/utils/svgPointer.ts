/**
 * Convierte coordenadas de cliente (ratón/táctil) al sistema de coordenadas interno del SVG,
 * respetando exactamente viewBox y preserveAspectRatio (meet o slice) mediante getScreenCTM().
 */
export function clientToSvgPoint(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const ctm = typeof svg.getScreenCTM === 'function' ? svg.getScreenCTM() : null;
  if (ctm) {
    if (typeof DOMPoint !== 'undefined') {
      const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
      return { x: pt.x, y: pt.y };
    }
    const inv = ctm.inverse();
    return {
      x: inv.a * clientX + inv.c * clientY + inv.e,
      y: inv.b * clientX + inv.d * clientY + inv.f,
    };
  }

  const rect = svg.getBoundingClientRect();
  const vb = svg.viewBox?.baseVal;
  const vbX = vb?.x ?? 0;
  const vbY = vb?.y ?? 0;
  const vbW = vb && vb.width > 0 ? vb.width : rect.width || 1;
  const vbH = vb && vb.height > 0 ? vb.height : rect.height || 1;
  const safeW = rect.width > 0 ? rect.width : 1;
  const safeH = rect.height > 0 ? rect.height : 1;

  return {
    x: vbX + ((clientX - rect.left) / safeW) * vbW,
    y: vbY + ((clientY - rect.top) / safeH) * vbH,
  };
}

/**
 * Determina si un puntero se desplazó más allá del umbral de toque para distinguir
 * un arrastre de puntería de un tap simple.
 */
export function hasSignificantDrag(
  start: { x: number; y: number } | null,
  endX: number,
  endY: number,
  thresholdPx = 10,
): boolean {
  if (!start) return false;
  return Math.hypot(endX - start.x, endY - start.y) > thresholdPx;
}
