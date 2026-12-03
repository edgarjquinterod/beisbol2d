import { describe, expect, it } from 'vitest';
import { clientToSvgPoint, hasSignificantDrag } from '../svgPointer';

function makeMockSvg(options: {
  ctm?: { a: number; b: number; c: number; d: number; e: number; f: number } | null;
  rect?: { left: number; top: number; width: number; height: number };
  viewBox?: { x: number; y: number; width: number; height: number };
}): SVGSVGElement {
  const {
    ctm = null,
    rect = { left: 0, top: 0, width: 390, height: 500 },
    viewBox = { x: 220, y: 90, width: 560, height: 470 },
  } = options;

  const mockMatrix = ctm
    ? {
        ...ctm,
        inverse() {
          const det = ctm.a * ctm.d - ctm.b * ctm.c;
          return {
            a: ctm.d / det,
            b: -ctm.b / det,
            c: -ctm.c / det,
            d: ctm.a / det,
            e: (ctm.c * ctm.f - ctm.d * ctm.e) / det,
            f: (ctm.b * ctm.e - ctm.a * ctm.f) / det,
          };
        },
      }
    : null;

  return {
    getScreenCTM: () => mockMatrix,
    getBoundingClientRect: () => rect,
    viewBox: { baseVal: viewBox },
  } as unknown as SVGSVGElement;
}

describe('svgPointer', () => {
  it('mapea coordenadas usando getScreenCTM() con preserveAspectRatio slice y viewBox portrait', () => {
    // Simula un SVG 390x500 con viewBox (220, 90, 560, 470) bajo slice:
    // scale = 500 / 470 = 1.06383; xOffset = (390 - 560*scale)/2 - 220*scale
    const scale = 500 / 470;
    const e = (390 - 560 * scale) / 2 - 220 * scale;
    const f = 0 - 90 * scale;
    const svg = makeMockSvg({
      ctm: { a: scale, b: 0, c: 0, d: scale, e, f },
    });

    // El centro del viewport (195, 250) debe caer en el centro del viewBox: (500, 325)
    const center = clientToSvgPoint(svg, 195, 250);
    expect(center.x).toBeCloseTo(500, 4);
    expect(center.y).toBeCloseTo(325, 4);
  });

  it('usa fallback por viewBox y getBoundingClientRect cuando getScreenCTM() es null', () => {
    const svg = makeMockSvg({
      ctm: null,
      rect: { left: 10, top: 20, width: 560, height: 470 },
      viewBox: { x: 220, y: 90, width: 560, height: 470 },
    });

    const topLeft = clientToSvgPoint(svg, 10, 20);
    expect(topLeft.x).toBeCloseTo(220, 4);
    expect(topLeft.y).toBeCloseTo(90, 4);

    const bottomRight = clientToSvgPoint(svg, 570, 490);
    expect(bottomRight.x).toBeCloseTo(780, 4);
    expect(bottomRight.y).toBeCloseTo(560, 4);
  });

  it('detecta correctamente arrastre significativo sobre el umbral', () => {
    expect(hasSignificantDrag(null, 100, 100)).toBe(false);
    expect(hasSignificantDrag({ x: 50, y: 50 }, 54, 53, 10)).toBe(false);
    expect(hasSignificantDrag({ x: 50, y: 50 }, 50, 60, 10)).toBe(false);
    expect(hasSignificantDrag({ x: 50, y: 50 }, 62, 50, 10)).toBe(true);
    expect(hasSignificantDrag({ x: 50, y: 50 }, 58, 58, 10)).toBe(true);
  });
});
