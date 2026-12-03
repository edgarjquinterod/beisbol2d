# Tablero Béisbol LMP

Aplicación web interactiva de béisbol de tablero con **2 dados (2d6)** basada en las 21 combinaciones clásicas sin orden, ambientada en la **Liga Mexicana del Pacífico (LMP)** con los 10 equipos oficiales, estadísticas acumulables, Modo Temporada con Playoffs, pizarra gigante tipo box score, público animado, audio de estadio independiente, relevo de lanzadores y lineup dinámico en vivo.

## Características Principales
- **Tabla oficial de 21 combinaciones 2d6 puras:** (`1-1` y `6-6` Home Run, `2-2` Doble Play condicional, `5-6` Fly de Sacrificio condicional, Base por Bolas por fuerza, etc.) sin alterar probabilidades.
- **10 Franquicias de la LMP:** Emblemas SVG propios, colores con contraste WCAG 2.2 AA verificado dinámicamente (`getContrastTextColor`), estadio, 9 bateadores con lateralidad (`D`/`Z`/`A`) y rotación de 3 lanzadores (`D`/`Z`).
- **Modo Estadio inmersivo:** Lienzo SVG `meet` sin recortes con pizarra gigante tipo box score (`1..9+ C H E`, `X` en baja final no jugada, indicador de situación clave), público animado en gradas, trayectorias de pelota y fuegos artificiales finitos integrados en el SVG, duelo completo Bateador vs. Lanzador, relevo desde el bullpen y cálculo de **MVP del Partido**.
- **Menú Arcade en 2 Pasos y Drawer Responsivo:** Flujos guiados para Exhibición (con selección de abridores), Temporada LMP, Opciones y **Reglas y Tabla 21**. En pantallas `< 1024px`, el **Lineup en Vivo** es accesible dentro del drawer derecho.
- **Audio de Estadio (Web Audio API + SpeechSynthesis):** Canal maestro de órgano sin superposiciones con corte inmediato, efectos/afición y control independiente para pregones de vendedores.
- **Exhibición y Temporada LMP:** Partidos `1P vs IA` o `2P Local` a `3`, `5` o `9` entradas; temporada de `9` o `18` jornadas con simulación automática del resto de la liga, standings (`G`, `P`, `PCT`, `JD`, `+/-`, `CA`, `CR`, `RACHA`), líderes calificados, pitcheo por equipo y Playoffs Top 4 (`1-1-1` en Semifinales y `2-2-1` en Serie Final).

## Estructura del Proyecto
- `src/types/`: Contratos estrictos de dominio (`baseball.ts`).
- `src/data/`: Catálogo de equipos LMP (`lmpTeams.ts`) y tabla oficial 2d6 (`diceTable.ts`).
- `src/engine/`: Motor puro de béisbol (`gameEngine.ts`) y motor de temporada/playoffs (`seasonEngine.ts`).
- `src/engine/__tests__/`: Pruebas unitarias deterministas (`gameEngine.test.ts`, `seasonEngine.test.ts`).
- `src/components/`: `BaseballBoard.tsx`, `BaseballSprites.tsx`, `LineupSidebar.tsx`, `DiceRoller.tsx`, `DiceTablePanel.tsx`, `BoxScoreModal.tsx`, `MainMenu.tsx`, `SeasonHub.tsx`, `TeamBadge.tsx`, `DiceFace.tsx`.
- `src/utils/`: Síntesis de audio multicanal (`sound.ts`), persistencia validada en `localStorage` (`storage.ts`) y cálculo de contraste WCAG 2.2 AA (`colors.ts`).
- `docs/analysis/`: Documentación formal de análisis (`reglas-de-negocio.md`, `casos-de-uso.md`, `plan-de-despacho.md`).
- `docs/design/`: Documentación UX/UI (`PRODUCT.md`, `DESIGN.md`, `CRITIQUE_UX.md`).

## Comandos
```bash
npm install      # Instalar dependencias
npm run dev      # Iniciar servidor de desarrollo Vite
npm test         # Ejecutar suite de pruebas unitarias (Vitest)
npm run build    # Verificar TypeScript y generar build de producción
```
