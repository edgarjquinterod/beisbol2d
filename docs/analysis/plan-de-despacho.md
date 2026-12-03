# Plan de Despacho y Arquitectura — Tablero Béisbol LMP

Documento de coordinación generado por **The Analyst** para alinear diseño UX, implementación, pruebas y documentación del proyecto tras la auditoría integral v2.0.

## 1. Mapa de Componentes y Responsabilidades

| Capa | Archivos | Responsable | Estado |
| :--- | :--- | :--- | :--- |
| **Análisis y Reglas** | `docs/analysis/reglas-de-negocio.md`, `casos-de-uso.md` | The Analyst | Actualizado v2.0 (`RN-001`–`RN-011`, `CU-001`–`CU-007`) |
| **Sistema de Diseño** | `docs/design/PRODUCT.md`, `DESIGN.md`, `CRITIQUE_UX.md` | The Designer | Actualizado v2.0 y auditado |
| **Dominio y Motor** | `src/types/baseball.ts`, `src/data/*`, `src/engine/*` | The Developer | Consolidado (`X`, relevos, MVP, localías `1-1-1`/`2-2-1`) |
| **Experiencia Estadio UI** | `src/components/*`, `src/App.tsx`, `src/index.css` | The Designer + Developer | Consolidado sin AI slop y WCAG 2.2 AA |
| **Utilidades y Audio** | `src/utils/sound.ts`, `storage.ts`, `colors.ts` | The Developer | Consolidado (canales audio, validación storage, contraste) |
| **Pruebas Automatizadas** | `src/engine/__tests__/*.test.ts` | The Tester | Suite ampliada y verificada (`vitest`) |

## 2. Contrato de Trazabilidad

- Toda modificación al reglamento de dados (`RN-001` a `RN-006`) o gestión de relevos/MVP (`RN-011`) debe validarse con pruebas unitarias deterministas en `src/engine/__tests__/gameEngine.test.ts`.
- Toda modificación al calendario, registro idempotente o localías de playoffs (`RN-008`, `RN-009`) debe validarse en `src/engine/__tests__/seasonEngine.test.ts`.
- Todo cambio visual en `src/components/` o `src/index.css` debe pasar la auditoría `detect_ui_slop.py --strict` con 0 hallazgos `P0`/`P1`, conservar tokens CSS centralizados y garantizar contraste WCAG 2.2 AA (`>= 4.5:1`) incluso en colores dinámicos de franquicia.
- Toda modificación documental en `docs/analysis/` y `docs/design/` debe aprobar `validate_analysis_docs.py --strict` y `audit_design_system.py --strict` con cero placeholders.

## 3. Despacho Coordinado — Iteración 2.1 (Portrait Anti-Overlap, Ritmo -20%, Modo Cartas Exclusivo)

| Frente | Responsable | Entregables y Criterio de Aceptación |
| :--- | :--- | :--- |
| **Organización y Alcance** | The Analyst | Coordinar frentes sin regresiones en motor de cartas ni liga de 10 clubes ficticios (*Liga del Barrio*). |
| **Layout Portrait Anti-Overlap** | The Designer | Eliminar solapamiento del `<header>` en iOS, separar Broadcast Bug arriba del estadio en `< lg`, reubicar Duelo + Mazo en banda dedicada debajo del campo en `< lg` y sacar el título `TU MANO TÁCTICA` del abanico (`UX-09`–`UX-12`). |
| **Ritmo (-20%) y Modo Cartas Único** | The Developer | Escalar coreografía (`k=0.78`), timers de revelación/Auto-IA y transiciones CSS (~1.25× duración); ocultar `Modo The Show` en `MainMenu.tsx` y normalizar `storage.ts` / `App.tsx` a `'cards'`. |
| **Certificación y Evidencia** | The Tester | `npm test -- --run`, `npm run build` en verde y verificación visual en navegador real (`390x844` portrait y `1280x800` desktop). |
