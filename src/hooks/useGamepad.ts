import { useEffect, useRef, useState } from 'react';

export interface GamepadInputFrame {
  moveX: number; // -1..1 (Stick izquierdo o D-pad)
  moveY: number; // -1..1
  justPressed: Set<number>; // Índices de botones recién presionados (0=A, 1=B, 2=X, 3=Y, 4=LB, 5=RB)
}

export function useGamepad(
  enabled: boolean,
  onFrame: (frame: GamepadInputFrame) => void,
): { connected: boolean; gamepadName: string | null } {
  const [connected, setConnected] = useState(false);
  const [gamepadName, setGamepadName] = useState<string | null>(null);
  const onFrameRef = useRef(onFrame);
  const prevButtonsRef = useRef<boolean[]>([]);

  onFrameRef.current = onFrame;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

    const syncConnection = () => {
      const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
      const first = pads[0] ?? null;
      setConnected(Boolean(first));
      setGamepadName(first ? first.id : null);
    };

    syncConnection();
    window.addEventListener('gamepadconnected', syncConnection);
    window.addEventListener('gamepaddisconnected', syncConnection);
    return () => {
      window.removeEventListener('gamepadconnected', syncConnection);
      window.removeEventListener('gamepaddisconnected', syncConnection);
    };
  }, []);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || !navigator.getGamepads) return;

    let rafId = 0;

    const tick = () => {
      const pads = navigator.getGamepads();
      let activePad: Gamepad | null = null;
      for (const p of pads) {
        if (p && p.connected) {
          activePad = p;
          break;
        }
      }

      if (activePad) {
        const ax0 = activePad.axes[0] ?? 0;
        const ax1 = activePad.axes[1] ?? 0;
        let moveX = Math.abs(ax0) > 0.16 ? ax0 : 0;
        let moveY = Math.abs(ax1) > 0.16 ? ax1 : 0;

        // Soporte D-pad (12=Arriba, 13=Abajo, 14=Izquierda, 15=Derecha)
        if (activePad.buttons[14]?.pressed) moveX = -0.85;
        if (activePad.buttons[15]?.pressed) moveX = 0.85;
        if (activePad.buttons[12]?.pressed) moveY = -0.85;
        if (activePad.buttons[13]?.pressed) moveY = 0.85;

        const justPressed = new Set<number>();
        const prev = prevButtonsRef.current;
        for (let i = 0; i < activePad.buttons.length; i++) {
          const pressed = Boolean(activePad.buttons[i]?.pressed);
          if (pressed && !prev[i]) {
            justPressed.add(i);
          }
          prev[i] = pressed;
        }

        if (moveX !== 0 || moveY !== 0 || justPressed.size > 0) {
          onFrameRef.current({ moveX, moveY, justPressed });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [enabled]);

  return { connected, gamepadName };
}
