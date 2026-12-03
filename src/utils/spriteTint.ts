import { useEffect, useState } from 'react';

const tintedSpriteCache = new Map<string, string>();
const inFlightTint = new Map<string, Promise<string>>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const norm =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(norm, 16);
  if (Number.isNaN(num)) return [29, 78, 216];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;

  return [h * 60, s, l];
}

function hueToRgb(p: number, q: number, t: number): number {
  let tn = t;
  if (tn < 0) tn += 1;
  if (tn > 1) tn -= 1;
  if (tn < 1 / 6) return p + (q - p) * 6 * tn;
  if (tn < 1 / 2) return q;
  if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
  return p;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hn = ((h % 360) + 360) % 360 / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hueToRgb(p, q, hn + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, hn) * 255),
    Math.round(hueToRgb(p, q, hn - 1 / 3) * 255),
  ];
}

async function generateTintedSprite(src: string, primaryHex: string): Promise<string> {
  const key = `${src}|${primaryHex.toLowerCase()}`;
  const cached = tintedSpriteCache.get(key);
  if (cached) return cached;

  const existing = inFlightTint.get(key);
  if (existing) return existing;

  const promise = new Promise<string>((resolve) => {
    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      resolve(src);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx || canvas.width === 0 || canvas.height === 0) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        const [tr, tg, tb] = hexToRgb(primaryHex);
        const [targetH, targetS, targetL] = rgbToHsl(tr, tg, tb);
        // Relacion de luminancia respecto al azul cobalto base (#1D4ED8 ~ L=0.48)
        const baseL = 0.46;
        const lShift = targetL - baseL;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 20) continue;

          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const [h, s, l] = rgbToHsl(r, g, b);

          // Banda del uniforme azul cobalto (preserva blanco, piel, cuero café y líneas negras)
          if (h >= 198 && h <= 258 && s >= 0.28 && l >= 0.12 && l <= 0.85) {
            const newS = targetS < 0.14 ? targetS : Math.min(1, s * 0.45 + targetS * 0.55);
            const newL = Math.max(0.06, Math.min(0.92, l + lShift * 0.72));
            const [nr, ng, nb] = hslToRgb(targetH, newS, newL);
            data[i] = nr;
            data[i + 1] = ng;
            data[i + 2] = nb;
          }
        }

        ctx.putImageData(imgData, 0, 0);
        const dataUrl = canvas.toDataURL('image/png');
        tintedSpriteCache.set(key, dataUrl);
        resolve(dataUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });

  inFlightTint.set(key, promise);
  return promise;
}

/**
 * Retinta dinámicamente un sprite anime azul cobalto al color primario del equipo LMP,
 * preservando cel-shading, sombras y contornos originales con caché global en memoria.
 */
export function useTeamSprite(src: string, primaryHex: string): string {
  const key = `${src}|${primaryHex.toLowerCase()}`;
  const [resolved, setResolved] = useState<string>(() => tintedSpriteCache.get(key) ?? src);

  useEffect(() => {
    let active = true;
    const cached = tintedSpriteCache.get(key);
    if (cached) {
      setResolved(cached);
      return;
    }
    void generateTintedSprite(src, primaryHex).then((url) => {
      if (active) setResolved(url);
    });
    return () => {
      active = false;
    };
  }, [key, src, primaryHex]);

  return resolved;
}
