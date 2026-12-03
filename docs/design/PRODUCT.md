# PRODUCT.md — Tablero Béisbol LMP

## Control Documental

| Versión | Fecha | Responsable | Resumen de Cambios |
| :--- | :--- | :--- | :--- |
| `1.0.0` | `2026-11-26` | The Designer | Definición inicial del producto y modo de estadio único. |
| `2.0.0` | `2026-11-27` | The Designer | Incorporación de relevo de lanzadores, MVP del partido, accesibilidad responsiva y control independiente de audio. |

## 1. Audiencia / Usuarios
- Aficionados al béisbol mexicano (Liga Mexicana del Pacífico) y jugadores de juegos de mesa clásicos de dados (`2d6`) que buscan partidas rápidas (`1P vs IA` o `2P Local`) o seguimiento de temporadas cortas con estadísticas acumulables.
- Dispositivos objetivo: navegador web moderno en escritorio (`>= 1024px`) y tableta/móvil adaptable con acceso completo al lineup y controles sin desbordamiento.

## 2. Modo de Superficie
- **Modo dominante:** `Experience`
- La pantalla principal de juego es un **estadio nocturno inmersivo único (Modo Estadio)** donde el diamante SVG completo, la pizarra gigante tipo box score, el público animado en las gradas, el duelo Bateador vs. Lanzador y el orden al bat forman una escena cohesiva, legible y sin tarjetas redundantes.

## 3. Objetivos del Producto
1. **Fidelidad mecánica:** Respetar al 100% las 21 combinaciones sin orden del tablero físico original (`2d6`) junto con reglas auténticas de corrido de bases, Doble Play, Fly de Sacrificio, Walk-Off, entrada omitida (`X`) y Extra Innings.
2. **Inmersión sin saturación:** Mantener una escena de estadio limpia organizada en 4 focos complementarios: (a) **Pizarra gigante + resultado**, (b) **Diamante con corredores y trayectoria**, (c) **Lineup en vivo**, y (d) **Duelo completo y dados**.
3. **Atmósfera viva de béisbol y control:** Integrar reacciones de público en las gradas, síntesis Web Audio multicanal (órgano con corte inmediato, efectos/afición y pregones de vendedores independientes) y gestión de relevos desde el bullpen.
4. **Progresión de Temporada LMP:** Permitir jugar temporadas de 9 o 18 jornadas con los 10 clubes LMP, persistencia segura del partido vinculado a temporada, líderes calificados, pitcheo por equipo y Playoffs Top 4 (`1-1-1` y `2-2-1`).

## 4. Restricciones Técnicas
- Aplicación cliente 100% local en React + TypeScript (`strict: true`) + Vite + Tailwind CSS v4 sin dependencia de servidor backend ni APIs externas en tiempo de juego.
- Persistencia validada en `localStorage` para partido activo (incluyendo `seasonGameId`), temporada LMP y preferencias (`soundEnabled`, `musicEnabled`, `vendorsEnabled`, `aiSpeed`).
- Audio generado íntegramente por Web Audio API + SpeechSynthesis opcional para garantizar cero latencia y degradación silenciosa.
- Accesibilidad WCAG 2.2 AA (`>= 4.5:1` en texto normal, incluyendo dorsales sobre colores de franquicia), soporte completo de teclado (`Space`, `Escape`), roles ARIA en diálogos y respeto estricto de `@media (prefers-reduced-motion: reduce)`.
