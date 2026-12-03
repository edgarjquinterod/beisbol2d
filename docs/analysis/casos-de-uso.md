# Casos de Uso — Tablero Béisbol LMP

Especificación formal de casos de uso bajo norma **ISO/IEC/IEEE 29148** y plantilla **Cockburn**.

## Control Documental

| Versión | Fecha | Responsable | Resumen de Cambios |
| :--- | :--- | :--- | :--- |
| `1.0.0` | `2026-11-26` | The Analyst | Especificación inicial `CU-001` a `CU-005`. |
| `2.0.0` | `2026-11-27` | The Analyst | Alineación de `CU-001`–`CU-005` al menú arcade en 2 pasos y adición de `CU-006` (Pausa/Abandono y Relevo de Lanzador) y `CU-007` (Opciones, Audio Independiente y Reglas). |

---

### CU-001 — Configurar e Iniciar Partido de Exhibición
- **Actores:** Jugador Principal (Primario), Motor de IA (Secundario).
- **Precondiciones:** El usuario se encuentra en el menú arcade principal (`MainMenu`).
- **Disparador:** El usuario selecciona **Exhibición**, completa el Paso 1 (modalidad `1P vs IA` o `2P Local` y duración `3`, `5` o `9` entradas), configura el Paso 2 (equipos Visita/Local, bando y lanzadores abridores) y presiona **¡Cantar Play Ball!**.
- **Flujo Principal:**
  1. El sistema valida las franquicias y abridores seleccionados contra el catálogo LMP (`RN-007`).
  2. El sistema inicializa `GameState` con `away.inningScores = [0]`, `home.inningScores = []`, `outs = 0`, `seasonGameId = null` y bases vacías (`RN-006`).
  3. El sistema abre el **Modo Estadio** con la pizarra gigante tipo box score, el público en las gradas, el duelo Bateador vs. Lanzador y el **Lineup en Vivo** en el primer bateador visitante (`RN-010`).
  4. Si inicia bateando la IA, el sistema programa automáticamente la primera tirada de dados.
- **Flujos Alternos y de Excepción:**
  - *A1 (Mismo equipo seleccionado):* Al asignar como Visita la franquicia que ocupaba Local (o viceversa), el selector intercambia automáticamente los clubes para evitar enfrentamientos espejo.
  - *E1 (Partido pausado en `localStorage`):* El menú arcade muestra **Continuar Partido Pausado** para reanudar un encuentro inconcluso (`RN-010`).
- **Postcondiciones:** Existe un partido activo validado y persistido en `localStorage` listo para ejecutar tiradas 2d6.
- **Reglas de Negocio Asociadas:** `RN-006`, `RN-007`, `RN-010`.

---

### CU-002 — Ejecutar Turno al Bat con Dados 2d6 y Reacción de Estadio
- **Actores:** Bateador Humano o Motor de IA (Primario), Sistema de Audio Web Audio (Secundario).
- **Precondiciones:** Partido en curso (`isFinished === false`).
- **Disparador:** El usuario presiona **Lanzar Dados (Espacio)** (o la tecla `Space` fuera de botones/inputs), o vence el temporizador automático del turno de la IA.
- **Flujo Principal:**
  1. El sistema anima ambos dados y reproduce el sonido de lanzamiento (`RN-010`).
  2. El motor valida enteros `1..6` y consulta la tabla oficial de 21 combinaciones (`RN-001`).
  3. El motor actualiza corredores, outs, marcador por entrada, `batterIndex`, historial completo `playLog` y estadísticas individuales aplicando las reglas de hits (`RN-002`), base por bolas (`RN-003`), doble play (`RN-004`), fly de sacrificio (`RN-005`) y fin de entrada/partido (`RN-006`).
  4. La interfaz anima al bateador sincronizado en su caja (sin swing en `BB`), traza la pelota dentro del SVG, muestra el resultado efectivo en el banner, desplaza corredores, actualiza el **Lineup en Vivo** y dispara reacciones de afición/fuegos artificiales finitos en `HR` o Walk-Off (`RN-010`).
- **Flujos Alternos y de Excepción:**
  - *A1 (Simular entrada de IA):* Cuando no hay lanzamiento en curso, el usuario puede presionar **Simular Entrada** para resolver de inmediato los outs restantes de esa media entrada sin colisiones de temporizador.
  - *A2 (Walk-Off o triunfo local con `X`):* Si el local anota la carrera de la ventaja en la baja final gana por Walk-Off (incluyendo DP con 0 outs); si el local ya gana tras la parte alta final, la pizarra registra `X` en la baja (`RN-006`).
  - *A3 (Fin de partido):* El sistema calcula y muestra al **MVP del Partido** junto con el acceso único de retorno (`RN-011`).
- **Postcondiciones:** El estado del partido, el box score y la crónica quedan actualizados y persistidos en `localStorage`.
- **Reglas de Negocio Asociadas:** `RN-001`, `RN-002`, `RN-003`, `RN-004`, `RN-005`, `RN-006`, `RN-010`, `RN-011`.

---

### CU-003 — Gestionar Temporada LMP y Playoffs Top 4
- **Actores:** Jugador Principal (Primario), Motor de Simulación de Liga (Secundario).
- **Precondiciones:** El usuario selecciona **Temporada LMP** en el menú arcade.
- **Disparador:** El usuario continúa una campaña guardada o configura una nueva en 2 pasos (franquicia LMP, calendario de `9` o `18` juegos y duración de `3`, `5` o `9` entradas) y presiona **Iniciar Temporada LMP**.
- **Flujo Principal:**
  1. El sistema crea el calendario round-robin de 10 equipos y los acumuladores de bateo y pitcheo en `0` (`RN-007`, `RN-008`).
  2. El usuario juega su partido de la jornada actual en **Modo Estadio** (conservando `seasonGameId` incluso ante recargas) o presiona **Simular Jornada**.
  3. Al registrar el partido finalizado del usuario (de forma idempotente), el sistema simula automáticamente los otros 4 encuentros de la jornada, suma todas las estadísticas a la liga y recalcula los standings con `JD` y `+/-` (`RN-008`).
  4. Al concluir la última jornada regular, el sistema clasifica al Top 4, cambia automáticamente a la vista de **Playoffs** y genera las Semifinales (`1-1-1`) seguidas de la Serie Final LMP (`2-2-1`) hasta coronar campeón (`RN-009`).
- **Flujos Alternos y de Excepción:**
  - *A1 (Usuario eliminado o fuera de Top 4):* El sistema habilita **Simular Resto de Playoffs** para completar las series restantes y coronar al campeón.
  - *A2 (Reiniciar temporada con confirmación):* El usuario confirma en 2 pasos el reinicio en `SeasonHub` antes de borrar la campaña guardada (`RN-010`).
- **Postcondiciones:** Standings, calendario, líderes, pitcheo por equipo y bracket juego a juego de playoffs quedan persistidos en `localStorage`.
- **Reglas de Negocio Asociadas:** `RN-007`, `RN-008`, `RN-009`, `RN-010`.

---

### CU-004 — Consultar Box Score, Líderes, Pitcheo y Tabla de 21 Combinaciones
- **Actores:** Jugador Principal (Primario).
- **Precondiciones:** Partido activo en **Modo Estadio**, menú de reglas abierto o temporada LMP iniciada.
- **Disparador:** El usuario presiona **Box Score**, **Tabla 21 y Crónica**, **Lineup** (en `< 1024px`), **Reglas y Tabla 21**, o navega por las pestañas de `SeasonHub`.
- **Flujo Principal:**
  1. En **Modo Estadio**, el drawer derecho muestra la **Tabla 21**, la **Crónica** completa y, en pantallas menores a `1024px`, el **Lineup en Vivo** (`RN-010`).
  2. El botón **Box Score** despliega la ventana modal accesible (`Escape` / clic fuera) con bateo individual + fila de totales y todos los lanzadores utilizados por equipo (`RN-007`, `RN-011`).
  3. En `SeasonHub`, la pestaña **Estadísticas y Líderes** muestra líderes calificados dinámicamente (`AVG`, `HR`, `RBI`, `ERA`, `SO`) y tablas completas de bateo y pitcheo por equipo (`RN-007`).
- **Flujos Alternos y de Excepción:**
  - *A1 (Inicio de temporada sin mínimos calificados):* Si ningún jugador alcanza el mínimo dinámico de `AB` o `IP`, el ranking recurre al total disponible sin dejar tarjetas vacías (`RN-007`).
- **Postcondiciones:** El jugador consulta las métricas sin alterar el estado del partido o temporada.
- **Reglas de Negocio Asociadas:** `RN-001`, `RN-007`, `RN-010`, `RN-011`.

---

### CU-005 — Controlar Audio de Estadio, Música de Órgano y Lineup en Vivo
- **Actores:** Jugador Principal (Primario).
- **Precondiciones:** Aplicación abierta en **Modo Estadio** o en **Opciones**.
- **Disparador:** El usuario conmuta **Órgano ON/OFF**, **Efectos/Afición** o **Pregones de Vendedores**, o avanza el turno al bat.
- **Flujo Principal:**
  1. El usuario conmuta la música de órgano, los efectos o los pregones ambientales (`RN-010`).
  2. El sistema persiste las preferencias en `localStorage` y ajusta los nodos `GainNode` maestros cortando inmediatamente cualquier melodía activa al apagar el órgano (`RN-010`).
  3. Ante cada turno al bat o cambio de media entrada, **Lineup en Vivo** resalta al bateador `AL BAT` y al siguiente `SIG` (`RN-006`, `RN-010`).
- **Flujos Alternos y de Excepción:**
  - *E1 (AudioContext o SpeechSynthesis no soportados):* El juego continúa con total normalidad sin lanzar excepciones (`RN-010`).
- **Postcondiciones:** Las preferencias de audio persisten entre sesiones sin superposición musical.
- **Reglas de Negocio Asociadas:** `RN-006`, `RN-010`.

---

### CU-006 — Pausar o Abandonar Partido y Relevar Lanzador
- **Actores:** Jugador Principal (Primario).
- **Precondiciones:** Partido en curso (`isFinished === false`) en **Modo Estadio**.
- **Disparador:** El usuario presiona **Inicio** / logotipo en la cabecera, o presiona **Relevar** en la tarjeta de duelo del lanzador.
- **Flujo Principal:**
  1. Para salir, el sistema despliega el diálogo modal de confirmación con las opciones **Pausar y Volver al Inicio**, **Abandonar Partido e Ir al Inicio** o **Seguir Jugando**.
  2. Si pausa, el estado completo (incluyendo `seasonGameId`) permanece guardado en `localStorage` para reanudar exactamente en el mismo turno (`RN-010`).
  3. Para relevar lanzador, el sistema muestra los relevistas no utilizados del equipo defensivo y transfiere la loma al elegido sin permitir el reingreso del lanzador sustituido (`RN-011`).
- **Flujos Alternos y de Excepción:**
  - *A1 (Abandono en partido de temporada):* Al abandonar un juego inconcluso de temporada, se descarta el juego activo y el usuario vuelve a `SeasonHub` con el partido aún marcado como `Pendiente` (`RN-008`, `RN-010`).
  - *E1 (Sin relevistas disponibles):* El botón **Relevar** se oculta automáticamente cuando los 3 lanzadores ya fueron utilizados (`RN-011`).
- **Postcondiciones:** El estado de pausa o el cambio de lanzador queda reflejado en el Box Score y persistido localmente.
- **Reglas de Negocio Asociadas:** `RN-008`, `RN-010`, `RN-011`.

---

### CU-007 — Configurar Opciones, Velocidad de IA y Borrar Datos Locales
- **Actores:** Jugador Principal (Primario).
- **Precondiciones:** El usuario se encuentra en el menú arcade principal (`MainMenu`).
- **Disparador:** El usuario ingresa a **Opciones** desde el menú principal.
- **Flujo Principal:**
  1. El usuario ajusta música de órgano, efectos/afición, pregones de vendedores y ritmo de IA (`Normal` o `Rápido`) (`RN-010`).
  2. El sistema guarda cada preferencia en `localStorage` de forma inmediata (`RN-010`).
  3. El usuario puede consultar la tabla oficial de 21 combinaciones directamente desde la vista de opciones o desde **Reglas y Tabla 21** (`RN-001`).
- **Flujos Alternos y de Excepción:**
  - *A1 (Reiniciar datos locales):* El usuario presiona **Reiniciar Datos** y confirma en un segundo paso (**Confirmar Borrado**) para limpiar `localStorage` de partido pausado y temporada (`RN-010`).
- **Postcondiciones:** Las preferencias quedan guardadas y sincronizadas con el Modo Estadio.
- **Reglas de Negocio Asociadas:** `RN-001`, `RN-010`.
