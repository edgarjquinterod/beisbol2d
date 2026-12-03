# DESIGN.md — Sistema de Diseño (Modo Estadio LMP)

## Control Documental

| Versión | Fecha | Responsable | Resumen de Cambios |
| :--- | :--- | :--- | :--- |
| `1.0.0` | `2026-11-26` | The Designer | Definición inicial de paleta, tipografía y layout de estadio. |
| `2.0.0` | `2026-11-27` | The Designer | Unificación estricta de tokens CSS, SVG `meet` sin recortes, overlays integrados al SVG, contraste dinámico en clubes LMP, banner apilado y accesibilidad móvil/teclado. |
| `2.1.0` | `2026-12-03` | The Designer / Antigravity | Modo Portrait Responsivo Móvil: encuadres SVG dedicados en `ShowPlayfield` (`220 90 560 470`) y `ShowFieldingView` (`70 90 1060 610`), deck táctil inferior sin latencia, drawer tipo bottom-sheet, pizarra separada en Clásico 2d6, `100dvh` + safe areas y mapeo de puntero por `getScreenCTM()`. |
| `2.2.0` | `2026-12-03` | The Designer / Antigravity | Insignia de versión en inicio (`v1.1.0 + build hash`) y fildeo responsivo automático en móvil (`isMobile \|\| isTouchCoarse`) con pre-selección de base de tiro, manteniendo intacto el fildeo manual en escritorio. |

## 1. Dirección Estética / Punto de Vista
- **Concepto:** *Estadio Nocturno LMP — Broadcast Artesanal*. Se elimina la estética genérica de múltiples tarjetas oscuras para sostener una única vista inmersiva de estadio nocturno bajo reflectores, con pizarra monumental tipo box score, gradas con afición animada, césped franjeado y acabados cálidos en oro/ámbar sobre azul marino profundo.
- **Carga Cognitiva (Cowan <= 4):** La vista en partida se organiza en **4 focos complementarios** sin información duplicada:
  1. **Pizarra Gigante Box Score + Resultado** (arriba-centro): entradas `1..9+`, `C-H-E`, inning, `OUT`, insignia situacional única y banner de resultado apilado debajo sin solapamiento.
  2. **Diamante Central SVG** (centro, `viewBox="0 0 1200 720"`, `preserveAspectRatio="xMidYMid meet"`): bowl curvo con *Batter's Eye*, dugouts, postes de foul, banderines ondeando, cinta LED perimetral, los 7 jugadores de campo persiguiendo la pelota en cada jugada, pelota 3D con sombra y estela, corredores avanzando por senderos reales y fuegos artificiales finitos en SVG.
  3. **Lineup en Vivo** (costado izquierdo en escritorio `>= 1024px` y pestaña en drawer en `< 1024px`): orden de 9 bateadores con desplazamiento activo del turno.
  4. **Controles de Tirada y Duelo** (abajo-derecha): bateador al bat, lanzador activo con botón de relevo, dados y botón sólido **Lanzar Dados (Espacio)**. Tabla 21 y crónica permanecen en el drawer bajo demanda.

## 2. Sistema Tipográfico
- **Títulos, pizarra de estadio y marcadores:** `Bebas Neue` (`1.5rem` a `3.75rem`, `letter-spacing: 0.04em`), alta legibilidad a distancia estilo pizarra LED de estadio.
- **Interfaz y controles:** `Plus Jakarta Sans` (`0.6875rem` a `1rem`, mínimo `11px` en etiquetas secundarias, `line-height: 1.45`, medida máxima de lectura `65ch` en textos narrativos).
- **Estadísticas y box score:** `JetBrains Mono` (`0.75rem` a `0.875rem`) con `font-variant-numeric: tabular-nums` para alineación vertical exacta en `AVG`, `ERA`, `IP`, `JD`, `+/-` y columnas por entrada.

## 3. Paleta y Tokens de Color
Tokens centralizados en `src/index.css` bajo `:root` y `@theme`:
- `--bg-base: #07101c` (fondo nocturno de estadio)
- `--bg-surface: #0d192b` (paneles HUD, pizarra, lineup y modales)
- `--bg-elevated: #13233a` (estados elevados y filas seleccionadas)
- `--fg-primary: #f8fafc` (texto principal, contraste >= 14:1 sobre `--bg-base`)
- `--fg-secondary: #cbd5e1` (texto secundario de alta legibilidad)
- `--fg-muted: #94a3b8` (metadatos, contraste >= 5.5:1 sobre `--bg-base` y `--bg-surface`)
- `--accent-gold: #fbbf24` (acción principal, turno al bat, jonrones y foco visible)
- `--accent-emerald: #34d399` (hits, avances positivos, clasificación)
- `--accent-sky: #38bdf8` (bases por bolas, pitcheo y relevos)
- `--border-subtle: rgba(148, 163, 184, 0.22)` (bordes sutiles de 1px y divisores)
- **Contraste en colores de franquicia:** `getContrastTextColor(bgHex)` calcula la luminancia relativa WCAG 2.2 para seleccionar `#09111e` o `#ffffff` garantizando `>= 4.5:1` en los 10 clubes LMP.

## 4. Escala Espacial y Layout
- **Lienzo responsivo (`viewBox="0 0 1200 720"`, `preserveAspectRatio="xMidYMid meet"`):** En escritorio ocupa `calc(100dvh - 56px)` sin recortar el home plate ni las gradas; en móvil vertical (`< 1024px`) la pizarra se separa arriba del diamante (`max-h-[44dvh]`) dejando visibles el ticker y los dados sin solapamientos.
- **Modo Portrait Móvil (`useViewportMode`):**
  - *MLB The Show 2.5D (`ShowPlayfield`):* Cabecera en una sola fila + scorebug superior fijo + escenario SVG centrado en `viewBox="220 90 560 470"` + deck ergonómico inferior (`pb-safe`) con selector de 4 pitcheos/swings y disparo sin latencia (`onPointerDown`). El arrastre táctil del PCI/objetivo aplica un desplazamiento vertical (`-24` unidades SVG) y usa `getScreenCTM().inverse()` (`clientToSvgPoint`) para mapear con exactitud sobre `slice`.
  - *Fildeo en Vivo (`ShowFieldingView`):* Encuadre aéreo `viewBox="70 90 1060 610"` (`meet`) con los 7 fildeadores y bases visibles, persecución por toque/arrastre y barra inferior para lance o tiro rápido a `1B/2B/3B/HOME`.
  - *Drawer tipo Bottom-Sheet:* En `< 1024px`, Tabla 21, Crónica y Lineup emergen desde abajo con backdrop interactivo y altura máxima `80dvh`.
- **Agrupación limpia:** Menús de opciones, líderes y calendarios usan listas con `divide-y` dentro de un contenedor único evitando tarjetas anidadas.
- **Zonas seguras:** Pizarra + banner apilados arriba-centro; lineup a la izquierda en escritorio o drawer en móvil; ticker abajo-izquierda (`aria-live="polite"`); dados abajo-derecha; drawer derecho bajo demanda.

## 5. Estados Interactivos y Superficies
- Todos los botones y controles definen estados explícitos de `:hover`, `:focus-visible` (anillo dorado `2px`), `:active` (`scale-[0.98]`), `disabled` (`opacity-60`, `cursor-wait`), estados vacíos (`empty`) y cierre con `Escape`/backdrop + `role="dialog"` en modales.
- Superficies nativas estilizadas: `::selection`, `caret-color` y scrollbars finos coherentes con el tema oscuro.
- Cero uso de emojis como íconos de interfaz (solo SVG `lucide-react` y emblemas vectoriales propios).

## 6. Accesibilidad y Movimiento
- Contraste mínimo `4.5:1` en texto normal y `3.0:1` en marcadores grandes y gráficos esenciales.
- Todas las animaciones (pelota SVG, swing condicional del bateador, desplazamiento de corredores, partículas finitas de fuegos artificiales) respetan `@media (prefers-reduced-motion: reduce)`.
