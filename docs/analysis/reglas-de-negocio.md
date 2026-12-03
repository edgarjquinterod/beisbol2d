# Reglas de Negocio — Tablero Béisbol LMP

Especificación formal de reglas del motor de juego y campeonato bajo principios **SBVR** para el proyecto **Tablero Béisbol LMP**.

## Control Documental

| Versión | Fecha | Responsable | Resumen de Cambios |
| :--- | :--- | :--- | :--- |
| `1.0.0` | `2026-11-26` | The Analyst | Formalización inicial de `RN-001` a `RN-010`. |
| `2.0.0` | `2026-11-27` | The Analyst | Formalización de `X` en baja final, localías `1-1-1`/`2-2-1`, persistencia de `seasonGameId`/`aiSpeed`/`vendorsEnabled`, desambiguación `JD` vs `+/-` y nueva `RN-011` (Relevo de lanzadores y MVP). |

---

### RN-001 — Tabla Oficial de 21 Combinaciones 2d6 Sin Orden
- **Tipo de Regla:** Regla de Cálculo
- **Descripción:** Todo turno al bat se resuelve exclusivamente mediante el lanzamiento de dos dados enteros de 6 caras (`d1`, `d2` en el rango entero `1..6`) ordenados como pareja no ordenada `min(d1,d2)-max(d1,d2)` contra las 21 combinaciones exactas del tablero físico:
  - Columna 0: `1-1` HOME RUN (`HR`), `1-2` DOBLE (`2B`), `1-3` FLY OUT (`FO`), `1-4` BASE POR BOLAS (`BB`), `1-5` POP OUT (`PO`), `1-6` SENCILLO (`1B`), `2-2` DOBLE PLAY (`DP`).
  - Columna 1: `2-3` GROUND OUT (`GO`), `2-4` STRIKE OUT (`SO`), `2-5` SENCILLO (`1B`), `2-6` STRIKE OUT (`SO`), `3-3` BASE POR BOLAS (`BB`), `3-4` TRIPLE (`3B`), `3-5` GROUND OUT (`GO`).
  - Columna 2: `3-6` FLY OUT (`FO`), `4-4` BASE POR BOLAS (`BB`), `4-5` POP OUT (`PO`), `4-6` STRIKE OUT (`SO`), `5-5` DOBLE (`2B`), `5-6` FLY DE SACRIFICIO (`SF`), `6-6` HOME RUN (`HR`).
- **Precondiciones:** El partido debe estar en curso (`isFinished === false`) y ambos valores de dado deben cumplir `Number.isInteger(d)` dentro de `1..6`.
- **Consecuencias de Violación:** El motor arroja un error de validación y rechaza la tirada sin mutar el estado del partido.

### RN-002 — Avance de Corredores en Hits (1B, 2B, 3B, HR)
- **Tipo de Regla:** Regla de Cálculo
- **Descripción:** En Sencillo (`1B`), todos los corredores en base avanzan exactamente 1 base (3ª anota, 2ª→3ª, 1ª→2ª, bateador→1ª). En Doble (`2B`), avanzan 2 bases (3ª y 2ª anotan, 1ª→3ª, bateador→2ª). En Triple (`3B`), todos los corredores anotan y el bateador queda en 3ª. En Home Run (`HR`), todos los corredores más el bateador anotan y las bases quedan limpias.
- **Precondiciones:** Resultado efectivo perteneciente a `{1B, 2B, 3B, HR}`.
- **Consecuencias de Violación:** Imposibilidad de acreditar carreras limpias (`R`), carreras producidas (`RBI`) ni hits (`H`) consistentes en el box score.

### RN-003 — Base por Bolas (BB) con Avance Solo por Fuerza
- **Tipo de Regla:** Regla de Cálculo
- **Descripción:** En Base por Bolas (`BB`), el bateador ocupa 1ª base y únicamente avanzan los corredores forzados por ocupación contigua desde 1ª base; con bases llenas anota el corredor de 3ª acreditando `1 RBI` al bateador. No se incrementa el conteo de turnos oficiales (`AB`).
- **Precondiciones:** Resultado efectivo igual a `BB`.
- **Consecuencias de Violación:** Avance indebido de corredores no forzados o alteración errónea del promedio de bateo (`AVG`).

### RN-004 — Doble Play Condicional (2-2)
- **Tipo de Regla:** Flujo de Estados
- **Descripción:** Al obtener `2-2` (`DP`), si existe corredor en 1ª base y `outs < 2`, se registran 2 outs eliminando al corredor de 1ª y al bateador; si tras los 2 outs no se alcanza el 3er out (había 0 outs), el corredor de 3ª anota sin acreditar `RBI` (activando Walk-Off si rompe empate en la baja final) y el corredor de 2ª avanza a 3ª. Si no hay corredor en 1ª base o ya existen 2 outs, la jugada se resuelve como Ground Out (`GO`, 1 out, sin avance de corredores).
- **Precondiciones:** Tirada `2-2` durante un turno activo.
- **Consecuencias de Violación:** Conteo incorrecto de outs (>3) o acreditación inválida de carrera impulsada en jugada de doble matanza.

### RN-005 — Fly de Sacrificio Condicional (5-6)
- **Tipo de Regla:** Flujo de Estados
- **Descripción:** Al obtener `5-6` (`SF`), si existe corredor en 3ª base y `outs < 2`, se registra 1 out, anota el corredor de 3ª base, se acredita `1 RBI` y `1 SF` al bateador sin sumar turno oficial (`AB`), y los demás corredores permanecen en sus bases. En caso contrario, se resuelve como Fly Out (`FO`) acreditando `1 AB` y `1 out` sin avance.
- **Precondiciones:** Tirada `5-6` durante un turno activo.
- **Consecuencias de Violación:** Pérdida de precisión en `AVG`, `SF` y `RBI` individuales.

### RN-006 — Rotación de Orden al Bat, Walk-Off, X y Extra Innings
- **Tipo de Regla:** Flujo de Estados
- **Descripción:** Cada equipo posee un lineup cíclico de 9 bateadores (`batterIndex = (batterIndex + 1) % 9`). Al iniciar un partido, `home.inningScores` inicia vacío hasta comenzar la parte baja de la 1ª entrada. Si en la parte baja de la última entrada (`inning >= totalInnings`) el equipo local toma ventaja en el marcador, el partido termina inmediatamente por **Walk-Off**. Al completarse 3 outs en la parte alta de `inning >= totalInnings` con ventaja del local, el local gana sin batear la baja y la pizarra muestra `X` en esa entrada. Si hay empate al finalizar la parte baja de `inning >= totalInnings`, el juego continúa en entradas extras hasta romper el empate. El lanzador activo del equipo ganador recibe `1 W` y el del equipo perdedor recibe `1 L`.
- **Precondiciones:** Partido configurado con `totalInnings` en `{3, 5, 9}`.
- **Consecuencias de Violación:** Partidos empatados, ceros prematuros en entradas no bateadas o entradas adicionales jugadas tras ventaja local irreversible.

### RN-007 — Catálogo de 10 Franquicias LMP y Estadísticas Acumulables
- **Tipo de Regla:** Restricción de Integridad
- **Descripción:** El sistema administra las 10 franquicias oficiales de la Liga Mexicana del Pacífico (`HMO`, `CUL`, `OBR`, `MAZ`, `JAL`, `MOC`, `MXL`, `GVE`, `NAY`, `NAV`), cada una con colores (con contraste WCAG 2.2 AA calculado dinámicamente), estadio, emblema SVG, 9 bateadores con lateralidad (`R`, `L`, `S`) y 3 lanzadores en rotación (`(jornada - 1) % 3`). Cada partido conserva todo el historial en `playLog` con identificadores monotónicos únicos y registra estadísticas individuales (`JJ`, `AB`, `C`, `H`, `2B`, `3B`, `HR`, `RBI`, `BB`, `SO`, `SF`, `IP`, `W`, `L`, `ERA`) acumulables en Temporada LMP. En líderes de temporada se exige calificación mínima dinámica por jornadas disputadas para `AVG` y `ERA`.
- **Precondiciones:** Identificadores únicos de equipo y jugador presentes en `LMP_TEAMS`.
- **Consecuencias de Violación:** Referencias rotas en box score, standings, pitcheo por equipo o tablas de líderes.

### RN-008 — Calendario Round-Robin, Simulación Automática e Idempotencia de Jornada
- **Tipo de Regla:** Regla de Cálculo
- **Descripción:** El Modo Temporada genera un calendario round-robin equilibrado para los 10 equipos (5 juegos por jornada, 9 jornadas en formato corto o 18 jornadas ida/vuelta). Al finalizar o simular el partido del usuario en una jornada, los otros 4 encuentros de esa misma jornada se simulan automáticamente usando exactamente `RN-001`–`RN-006`, acumulando sus estadísticas en la liga y actualizando la tabla de posiciones (`W`, `L`, `PCT`, `JD` Juegos de Diferencia, `+/-` diferencial `RS - RA`, `CA`, `CR`, `Racha`). Un partido ya registrado (`played === true`) no puede aplicarse dos veces.
- **Precondiciones:** Temporada en fase `regular` y partido destino con `played === false`.
- **Consecuencias de Violación:** Desfase entre jornadas jugadas, récords duplicados o estadísticas inconsistentes.

### RN-009 — Clasificación Top 4 y Localías de Playoffs LMP
- **Tipo de Regla:** Flujo de Estados
- **Descripción:** Al completarse todas las jornadas del rol regular, se ordenan los equipos por porcentaje de victorias (`PCT`), desempate por diferencial de carreras (`RS - RA`) y carreras anotadas (`RS`). Los 4 mejores avanzan a Semifinales (`#1 vs #4` y `#2 vs #3`, series a ganar 2 de 3 juegos con formato de localía `1-1-1`: Juegos 1 y 3 en casa del mejor sembrado), y los ganadores disputan la Serie Final LMP (a ganar 3 de 5 juegos con formato `2-2-1`: Juegos 1, 2 y 5 en casa del mejor sembrado) hasta coronar al campeón.
- **Precondiciones:** Todos los juegos del calendario regular marcados como `played === true`.
- **Consecuencias de Violación:** Series de postemporada con sembrados o localías decisivas incorrectas.

### RN-010 — Persistencia Local Validada, Audio Multicanal y Modo Estadio Único
- **Tipo de Regla:** Restricción de Integridad
- **Descripción:** El partido activo (incluyendo `seasonGameId`, `playSeq` y `usedPitcherIds`), la temporada LMP y las preferencias (`soundEnabled`, `musicEnabled`, `vendorsEnabled`, `aiSpeed`) se persisten en `localStorage` con validación estructural defensiva al deserializar. El sintetizador Web Audio separa el canal de órgano (con cancelación inmediata al silenciar y sin solapamiento entre melodías), efectos/afición y pregones ambientales de vendedores. En Modo Estadio se muestran pizarra gigante, diamante sin recortes, duelo Bateador vs. Lanzador, lineup en vivo (lateral en escritorio y accesible en drawer en `< 1024px`) y tabla de 21 combinaciones bajo demanda.
- **Precondiciones:** Navegador con soporte de `localStorage` y Web Audio API (con degradación silenciosa si no está disponible).
- **Consecuencias de Violación:** Pérdida del vínculo partido-temporada tras recarga, solapamiento de pistas de audio o inaccesibilidad del lineup en móvil.

### RN-011 — Gestión de Relevo de Lanzadores y MVP del Partido
- **Tipo de Regla:** Flujo de Estados
- **Descripción:** En cualquier momento del partido en curso (`isFinished === false`), el equipo defensivo controlado por un jugador humano puede relevar al lanzador en la loma por otro pitcher disponible de su roster de 3 lanzadores. Todo lanzador retirado queda registrado en `usedPitcherIds` y no puede reingresar en el mismo partido; sus estadísticas parciales (`IP`, `H`, `C`, `BB`, `SO`, `HR`) se conservan por separado en el Box Score y se acumulan en temporada. Al finalizar el partido, el sistema calcula automáticamente el **MVP del Partido** entre los jugadores del equipo ganador ponderando ofensiva y pitcheo.
- **Precondiciones:** Partido activo con relevistas no utilizados en el roster defensivo.
- **Consecuencias de Violación:** Reingreso ilegal de lanzadores sustituidos o estadísticas de pitcheo atribuidas al pitcher incorrecto.
