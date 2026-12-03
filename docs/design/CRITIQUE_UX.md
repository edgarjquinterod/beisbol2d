# CRITIQUE_UX.md — Auditoría de Usabilidad y Anti-AI-Slop (Tablero Béisbol LMP)

## Control Documental

| Versión | Fecha | Responsable | Resumen de Cambios |
| :--- | :--- | :--- | :--- |
| `1.0.0` | `2026-11-27` | The Designer | Auditoría UX integral post-revisión v2.0 y remediación de hallazgos `P0`–`P3`. |

---

## 1. Evaluación de Carga Cognitiva
La experiencia en partida opera bajo el modo `Experience` (Modo Estadio Único) con **4 áreas visuales primarias** claramente delimitadas en el lienzo:
1. **Pizarra y Resultado (Arriba-Centro):** Concentra entrada, outs, situación táctica máxima de 1 insignia y marcador por entrada (`1..9+ C H E`).
2. **Diamante Central (Centro):** Comunica ocupación de bases, lateralidad del bateador/lanzador y trayectoria de la pelota integrada en coordenadas SVG exactas.
3. **Lineup en Vivo (Izquierda en escritorio / Drawer en móvil):** Permite anticipar el turno actual (`AL BAT`) y el siguiente (`SIG`) sin saturar el diamante.
4. **Duelo y Dados (Abajo-Derecha):** Reúne bateador, lanzador (con acceso a relevo), dados y botón principal **Lanzar Dados (Espacio)**.

Las consultas secundarias (**Tabla 21**, **Crónica** y **Box Score**) permanecen bajo demanda en drawer o modal para preservar la lectura inmediata del juego.

---

## 2. Memoria de Trabajo (Regla <= 4)
- **Menú Principal:** Reducido exactamente a **4 opciones** de igual peso visual (**Exhibición**, **Temporada LMP**, **Opciones**, **Reglas y Tabla 21**), eliminando el botón artificial *"Salir"* en navegador web y evitando sobrepasar los `4` ítems simultáneos de Cowan.
- **Modo Estadio:** Mantiene `4` focos activos en pantalla y máximo `1` etiqueta situacional en la cabecera de la pizarra (*Bases Llenas*, *Walk-Off en Puerta*, *Extra Innings* o *Empate en Base*).
- **SeasonHub:** Organizado en `4` pestañas directas (**Posiciones**, **Estadísticas y Líderes**, **Calendario**, **Playoffs**) con un máximo de `2` acciones primarias visibles en cabecera.

---

## 3. Evaluación Heurística
1. **Visibilidad del estado del sistema:** Resuelta mediante el banner apilado debajo de la pizarra (mostrando el resultado efectivo `GO`/`FO` en lugar del código base), indicador `X` en bajas no jugadas, luz activa de entrada y ticker `aria-live="polite"`.
2. **Correspondencia con el mundo real:** Bateadores zurdos/derechos posicionados en su caja correcta, lanzadores reflejados por mano de lanzar, marcador con `X` cuando el local no batea la 9ª baja y formato `1-1-1` / `2-2-1` en Playoffs.
3. **Control y libertad del usuario:** Confirmación de 2 pasos al reiniciar temporada o borrar datos, diálogo modal de Pausa/Abandono con cierre por `Escape`/clic fuera, y conmutadores independientes para órgano, efectos/afición y pregones de vendedores.
4. **Prevención de errores:** Bloqueo de doble lanzamiento durante animación, protección en `Simular Entrada` mientras `isRolling === true`, persistencia de `seasonGameId` ante recargas e idempotencia al registrar partidos de temporada.
5. **Estética y diseño minimalista:** Eliminación de gradientes aurora SaaS, tarjetas anidadas en opciones/líderes/calendario, micro-textos `< 11px` y fuegos artificiales en bucle infinito.

---

## 4. Hallazgos Priorizados (P0-P3)

| ID | Severidad | Hallazgo Detectado | Estado |
| :--- | :---: | :--- | :--- |
| `UX-01` | `P0` | Contraste WCAG AA insuficiente (`< 4.5:1`) en dorsales e insignias con texto blanco sobre naranja/ámbar (`HMO`, `NAY`) y textos `slate-500`. | **Resuelto** (`getContrastTextColor` + `slate-300/400`) |
| `UX-02` | `P0` | Pérdida del vínculo partido-temporada (`activeSeasonGameId`) tras pausa o recarga. | **Resuelto** (`seasonGameId` persistido en `GameState`) |
| `UX-03` | `P1` | Recorte del home plate/catcher con SVG `slice` y desfase de pelota/sello `K` en overlays HTML por porcentaje. | **Resuelto** (`meet` + pelota/K/fuegos integrados en `<svg>`) |
| `UX-04` | `P1` | Lineup en vivo inaccesible en `< 1024px` y ausencia de información del pitcher en modo `compact`. | **Resuelto** (pestaña `Lineup` en drawer + duelo completo visible) |
| `UX-05` | `P1` | Modales sin `role="dialog"`, `aria-modal`, `Escape` ni cierre en backdrop; secuestro de `Space` sobre botones. | **Resuelto** |
| `UX-06` | `P2` | Tarjetas anidadas (`SLOP-03`), 9 azules hardcodeados sin usar tokens `:root` (`SLOP-07`) y botón artificial *"Salir"*. | **Resuelto** |
| `UX-07` | `P2` | Fuegos artificiales infinitos, banner solapado con extra innings y animación de swing en `BB` sobre el bateador siguiente. | **Resuelto** |
| `UX-08` | `P3` | Redundancia en etiqueta de botón final de temporada y falta de desglose de juegos de playoff y pitcheo por equipo. | **Resuelto** |
| `UX-09` | `P0` | Encimamiento del `<header>` con la barra de estado en iPhone Safari por `viewport-fit=cover` sin holgura y cálculo rígido `calc(100dvh - 48px)`. | **Resuelto** (viewport estándar + shell `flex h-[100dvh] flex-col`) |
| `UX-10` | `P0` | Píldoras de duelo y mazo derecho cubriendo Home, bateador, receptor, 3B y 1B en móvil portrait. | **Resuelto** (banda dedicada `Duelo + Mazo` debajo del estadio en `< lg` + `viewBox` portrait `120 96 960 612`) |
| `UX-11` | `P0` | Cartas del abanico táctico tapando el encabezado `TU MANO TÁCTICA` / `FASE DEFENSIVA` por posicionamiento absoluto. | **Resuelto** (encabezado en flujo flex normal encima del abanico y altura calibrada de cartas) |
| `UX-12` | `P1` | Broadcast Bug cubriendo gradas superiores en portrait y selector dual exponiendo `Modo The Show` frente a experiencia única de cartas. | **Resuelto** (Broadcast Bug separado en `< lg` y portada directa a Modo Cartas) |

---

## 5. Plan de Acción
1. Mantener todos los tokens de superficie y color centralizados en `:root` y `@theme` dentro de `src/index.css` sin reintroducir literales hexadecimales dispersos en `.tsx`.
2. Ejecutar `detect_ui_slop.py --strict`, `audit_design_system.py --strict` y `npm test && npm run build` después de cada cambio en componentes visuales o reglas de negocio.
3. Conservar la regla de carga cognitiva (Cowan `<= 4` focos) y el contraste dinámico WCAG 2.2 AA en cualquier nueva franquicia o componente que se incorpore en futuras iteraciones.
