<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# FASE 0 — Mapa de dependencias (de facto, sin imports)

El proyecto actual NO usa `import`/`export`: 14 ficheros comparten un **scope global único** cargado en orden fijo. Este mapa se ha derivado analizando, para cada símbolo top-level, en qué otros ficheros se usa. Es el mapa que la migración a ES Modules debe respetar.

## 1. Orden de carga (contrato implícito actual)

```
tactica.js → data_real.js → plantillas27.js → plantillas_r1r2.js → libres_reales.js → motor_partido.js → desarrollo.js → vestuario_mundo.js → negociacion.js → prensa.js → rumores.js → engine.js → engine2.js → ui.js
```

Regla real: `tactica` y `data_real` definen constantes que TODOS usan; el motor usa `engine` (mediaEfectiva, disponible…); `engine2` usa motor + engine + extras; `ui` usa todo. Los extras NO se usan entre sí salvo prensa↔rumores↔vestuario (detalles en §2).

## 2. Matriz de uso (fila USA símbolos definidos en columna)

| usa↓ define→ | tactica | data_real | plantillas27 | plantillas_r1r2 | libres_reales | motor_partido | desarrollo | vestuario_mundo | negociacion | prensa | rumores | engine | engine2 | ui |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **tactica** | — | · | · | · | · | 1 | · | · | · | · | · | · | 2 | 2 |
| **data_real** | · | — | · | · | · | · | · | · | · | · | · | · | · | · |
| **plantillas27** | · | · | — | · | · | · | · | · | · | · | · | · | · | 1 |
| **plantillas_r1r2** | · | · | 1 | — | · | · | · | · | · | · | · | · | · | · |
| **libres_reales** | · | · | · | · | — | · | · | · | · | · | · | · | · | · |
| **motor_partido** | 11 | · | · | · | · | — | 1 | · | · | · | · | 7 | 1 | 1 |
| **desarrollo** | · | · | · | · | · | · | — | · | · | · | · | 5 | 3 | 2 |
| **vestuario_mundo** | · | · | · | · | · | · | 4 | — | · | · | · | 5 | 1 | 1 |
| **negociacion** | · | · | · | · | · | · | 1 | · | — | · | 2 | 9 | 7 | 1 |
| **prensa** | · | · | · | · | · | · | · | · | · | — | · | 6 | 2 | 1 |
| **rumores** | · | · | · | · | · | · | · | · | · | 6 | — | 4 | 1 | 2 |
| **engine** | · | 1 | 3 | 2 | · | · | 3 | · | · | · | · | — | 1 | 1 |
| **engine2** | 6 | 2 | · | · | 1 | 4 | 7 | 5 | 8 | 5 | 5 | 28 | — | 3 |
| **ui** | 10 | 2 | · | · | · | 1 | 8 | 9 | 3 | 9 | 4 | 17 | 43 | — |

(Número de símbolos de la columna que la fila usa. `·` = sin dependencia directa.)

## 3. Duplicados de nombres entre ficheros (peligro de sobrescritura)

Ninguno.

## 4. Estado global compartido

| Global | Ficheros que lo tocan |
|---|---|
| `JG` | `engine.js`, `engine2.js`, `motor_partido.js`, `negociacion.js`, `prensa.js`, `rumores.js`, `ui.js`, `vestuario_mundo.js` |
| `UI` | `desarrollo.js`, `engine2.js`, `rumores.js`, `ui.js` |
| `_pid` | `engine.js`, `engine2.js`, `ui.js` |
| `_cid` | `engine.js`, `engine2.js`, `ui.js` |
| `_tid` | `engine.js`, `engine2.js`, `ui.js` |
| `_arbitro` | `motor_partido.js` |
| `_cacheFactor` | `motor_partido.js` |
| `_ultimoPasador` | `motor_partido.js` |
| `dragJid` | `ui.js` |
| `globalThis` | `engine2.js`, `motor_partido.js` |
| `COMPETICIONES` | `data_real.js`, `engine.js`, `engine2.js`, `ui.js` |
| `EQUIPOS_POR_COMP` | `data_real.js`, `engine2.js`, `ui.js` |
| `PLANTILLAS_L1` | `engine.js`, `plantillas27.js`, `plantillas_r1r2.js` |
| `LA_LIGA` | `data_real.js` |
| `SEGUNDA_DIV` | `data_real.js` |
| `FORMACIONES_DATA` | `engine2.js`, `motor_partido.js`, `tactica.js` |
| `FOCOS_ENTRENO` | `engine2.js`, `ui.js` |
| `INSTALACIONES_DEF` | `engine2.js`, `ui.js` |
| `LIBRES_2026` | `engine2.js`, `libres_reales.js` |
| `POS_NOMBRE` | `engine.js`, `engine2.js`, `ui.js` |
| `POS_LINEA` | `engine.js`, `engine2.js`, `ui.js` |
| `POS_AFIN` | `engine.js`, `engine2.js` |
| `POSICIONES` | `engine.js`, `engine2.js`, `ui.js` |
| `CALIB` | `motor_partido.js` |
| `ZONA` | `motor_partido.js` |
| `ROL_POS` | `engine2.js`, `motor_partido.js`, `tactica.js`, `ui.js` |
| `MENTALIDADES_V3` | `motor_partido.js`, `tactica.js`, `ui.js` |
| `PRESIONES_V3` | `motor_partido.js`, `tactica.js`, `ui.js` |
| `LINEAS_DEF` | `motor_partido.js`, `tactica.js`, `ui.js` |
| `ANCHURAS` | `motor_partido.js`, `tactica.js`, `ui.js` |
| `RITMOS` | `motor_partido.js`, `tactica.js`, `ui.js` |
| `ESTILOS_JUEGO` | `motor_partido.js`, `tactica.js`, `ui.js` |
| `FORMACIONES` | `engine2.js`, `tactica.js`, `ui.js` |
| `SCHEMA_V` | `ui.js` |
| `PESTANAS` | `ui.js` |
| `NIVEL_TXT` | `tactica.js`, `ui.js` |

`JG` es EL estado: la partida entera. La interfaz lo lee, `engine2` lo escribe en cada `avanzarDia()`, la persistencia lo serializa. Cualquier módulo ES debe recibirlo por parámetro o mediante un único módulo `estadoGlobal.js`.

## 5. Código muerto candidato (definido y sin uso en juego/tests/tools)

| Símbolo | Definido en |
|---|---|
| `zonaDeY` | motor_partido.js |
| `rolJugadorMotor` | motor_partido.js |
| `rolPosicion` | motor_partido.js |
| `jugadorMasCercano` | motor_partido.js |
| `mediaEfectivaV2` | desarrollo.js |
| `actualizarRitmo` | desarrollo.js |
| `comprobarPromesas` | vestuario_mundo.js |
| `rumorActivoSobre` | rumores.js |
| `posicionesTxt` | engine.js |
| `juegaEn` | engine.js |
| `onceTitular` | engine2.js |
| `asignarGoles` | engine2.js |
| `avanzarHastaPartidoUsuario` | engine2.js |
| `aplicarSanciones` | engine2.js |
| `compSiguienteAbajo` | engine2.js |
| `compSiguienteArriba` | engine2.js |
| `subirDelFilial` | engine2.js |
| `cesionPctTexto` | engine2.js |
| `MENTALIDADES` | engine2.js |
| `PRESIONES` | engine2.js |
| `avanzarHastaPartidoUI` | ui.js |

(Verificar manualmente antes de eliminar: los usados solo por `onclick` inline en HTML generado dinámicamente también aparecen aquí si el nombre coincide — se ha excluido a mano la lista corta de handlers `window.*`.)

## 6. Uso por tests y tools (contratos que la migración NO puede romper)

| Suite/tool | Símbolos del juego que usa (primeros 40) |
|---|---|
| `test_motor.js` | `COMPETICIONES`, `FORMACIONES`, `JG`, `LIBRES_2026`, `POSICIONES`, `UI`, `alineacion`, `animoVestuario`, `asignarEntreno`, `asignarEntrenoAtributo`, `avanzarDia`, `bajarAlFilial`, `buscarCanterano`, `cederJugador`, `clasificacion`, `clubUsuario`, `contraoferta`, `conversar`, `costeRecuperarCedido`, `descontentos`, `disponible`, `el`, `elegirCapitanes`, `entrenamientoDiario`, `esc`, `estrellasRelativas`, `factorPosicion`, `fechaTexto`, `ficharCanteranoEncontrado`, `fijarEnPrimerEquipo`, `finDeTemporada`, `fmtM`, `generarRuedaPrensa`, `grlActual`, `grlBase`, `grlEfectivo`, `liderazgo`, `listarCedibles`, `listarClubesParaCesion`, `margenSalarial` … (+25) |
| `test_subbuteo.js` | `$`, `FORMACIONES`, `JG`, `UI`, `alineacion`, `clamp`, `el`, `equipoMotor`, `huecosFormacionValidos`, `intercambiar`, `nuevaPartida`, `obtenerHuecosFormacion`, `rnd`, `simularPartidoAcciones` |
| `test_auditoria.js` | `$`, `JG`, `SCHEMA_V`, `_pid`, `_ultimoPasador`, `alineacion`, `centrar`, `clubUsuario`, `compactarJGParaGuardado`, `contraoferta`, `disparar`, `el`, `equipoMotor`, `evolucionarRumores`, `filtrarNegociacion`, `guardarPartida`, `migrarEsquema2`, `nuevaPartida`, `precioSolicitado`, `purgarEfectosRumor`, `rehidratarJugador`, `rndInt`, `rumoresInit`, `simularPartido`, `simularPartidoAcciones`, `simularPosesion`, `validarEstado` |
| `test_prensa.js` | `$`, `JG`, `PERIODISTAS`, `avanzarDia`, `el`, `evolucionPeriodistas`, `generarRuedaPrensa`, `guardarPartida`, `medioDe`, `noticia`, `nuevaPartida`, `periRegistrar`, `prensaInit`, `prensaTrasPartido`, `prometerMinutos`, `q`, `responderRueda` |
| `test_rumores.js` | `JG`, `PERIODISTAS`, `contraoferta`, `el`, `evolucionarRumores`, `fiabilidadPeriodista`, `filtrarNegociacion`, `generarRumoresDia`, `nuevaPartida`, `precioSolicitado`, `responderRumor`, `rumoresFinTemporada`, `rumoresInit`, `sueldoPide` |
| `auditoria_subbuteo.js` | `$`, `FORMACIONES`, `JG`, `alineacion`, `clamp`, `dist`, `el`, `jugarPartidoEquipo`, `mediaEfectiva`, `normalizarTacticaV3`, `nuevaPartida`, `obtenerHuecosFormacion`, `q`, `regatear`, `rnd`, `simularPartidoAcciones` |
| `auditoria_equilibrio.js` | `DIAS_TEMPORADA`, `JG`, `avanzarDia`, `clasificacion`, `finDeTemporada`, `nuevaPartida`, `validarEstado` |
| `calibrar_motor.js` | `$`, `CALIB`, `JG`, `alineacion`, `clamp`, `disparar`, `el`, `nuevaPartida`, `probParada`, `simularPartidoAcciones` |
| `medir_auditoria.js` | `JG`, `alineacion`, `centrar`, `clamp`, `el`, `iaSustituciones`, `normalizarTacticaV3`, `nuevaPartida`, `rnd`, `simularPartidoAcciones`, `simularPosesion` |
| `medir_desgaste.js` | `JG`, `alineacion`, `el`, `nuevaPartida`, `simularPartidoAcciones` |
| `medir_ascensos.js` | `JG`, `avanzarDia`, `clasificacion`, `finDeTemporada`, `nuevaPartida` |
| `diag_e5.js` | `JG`, `alineacion`, `el`, `nuevaPartida`, `obtenerHuecosFormacion`, `simularPartidoAcciones` |

## 7. `Math.random()` por fichero (futuro RNG propio del partido)

| Fichero | usos |
|---|---|
| `motor_partido.js` | 22 |
| `desarrollo.js` | 4 |
| `vestuario_mundo.js` | 6 |
| `negociacion.js` | 4 |
| `prensa.js` | 8 |
| `rumores.js` | 15 |
| `engine.js` | 7 |
| `engine2.js` | 22 |

La inyección del RNG (P1 del auditor) debe sustituir los **del motor**; los de interfaz/mercado/prensa pueden seguir con `Math.random` o usar el mismo RNG global de la partida.

## 8. Sincronía `src/` (82 partes) ↔ monolíticos

| Módulo | Partes | cat(partes)==monolítico |
|---|---|---|
| core | 3 | OK |
| datos | 17 | OK |
| motor | 7 | OK |
| extras | 14 | OK |
| sim | 4 | OK |
| liga | 15 | OK |
| ui | 22 | OK |

Parte más grande: `9.8 KiB` (core/data_real.00.js). Límite del auditor: 10,0 KiB (10.240 bytes).

## 9. Grafo de llamadas entre funciones (por módulo)

Aproximación estática: identificador definido como función top-level y seguido de `(` dentro del cuerpo de otra función. Las llamadas dentro de template strings del HTML dinámico se cubren en §13.

| Módulo | aristas de llamada | Funciones más llamadas desde otros módulos |
|---|---|---|
| (todos) | 1285 | `clamp` (75×), `fmtM` (33×), `rnd` (30×), `pick` (15×), `rndInt` (15×), `sueldoDesdeMedia` (11×), `fechaTexto` (11×), `nombreTemporada` (10×), `moralPct` (9×), `mediaEfectiva` (9×), `presupuestoDisponible` (7×), `valorReal` (6×) |
| `tactica.js` | 6 | |
| `motor_partido.js` | 135 | |
| `desarrollo.js` | 53 | |
| `vestuario_mundo.js` | 37 | |
| `negociacion.js` | 54 | |
| `prensa.js` | 56 | |
| `rumores.js` | 50 | |
| `engine.js` | 77 | |
| `engine2.js` | 345 | |
| `ui.js` | 472 | |

## 10. `JG` por módulo: referencias, escrituras y campos escritos

Aproximación estática (regex). Escritura = asignación `=`, operador compuesto, `++/--`, método mutador (`push/splice/…`) o `delete`. Las escrituras vía paso de referencia (`Object.values(JG.x)`, `f(JG.x)`) no se cuentan aquí: por eso la fase 4 exige JG por parámetro en el motor, no por análisis estático.

| Módulo | refs a `JG` | escrituras directas | campos nivel-1 escritos |
|---|---|---|---|
| `tactica.js` | 0 | 0 | — |
| `data_real.js` | 0 | 0 | — |
| `plantillas27.js` | 0 | 0 | — |
| `plantillas_r1r2.js` | 0 | 0 | — |
| `libres_reales.js` | 0 | 0 | — |
| `motor_partido.js` | 5 | 0 | — |
| `desarrollo.js` | 0 | 0 | — |
| `vestuario_mundo.js` | 24 | 2 | `noticias` |
| `negociacion.js` | 51 | 9 | `negociaciones`, `ofertasRecibidas`, `transferencias` |
| `prensa.js` | 102 | 22 | `noticias`, `prensa` |
| `rumores.js` | 90 | 16 | `noticias` |
| `engine.js` | 30 | 5 | `_mediaEstrellas` |
| `engine2.js` | 404 | 70 | `_mediaEstrellas`, `calendarios`, `campeonLiga`, `clubUsuario`, `clubes`, `copa`, `dia`, `dificultad`, `informeOjeador`, `jornadas`, `jugadores`, `noticias`, `ofertasRecibidas`, `plan`, `resultados`, `resultadosPlayoff`, `subcampeonLiga`, `supercopa`, `supercopaPendiente`, `tablas`, `temporada`, `transferencias` |
| `ui.js` | 304 | 6 | `informeOjeador`, `noticias`, `prensa` |

**Corrección al informe anterior**: `JG` lo referencian **8 ficheros**, no los 14. Los 6 restantes (tactica, data_real, plantillas27, plantillas_r1r2, libres_reales) son **puros datos/constantes**: no conocen `JG` y por eso son el punto de partida ideal de la Fase 2. La afirmación "tocado por los 14" era incorrecta.

## 11. Variables globales mutables (fuera de `JG`)

| Global | Tipo (fichero que la declara) | Escritores | Lectores |
|---|---|---|---|
| `_pid` | let/var (engine.js) | `engine`, `engine2`, `ui` | `engine`, `engine2`, `ui` |
| `_arbitro` | let/var (motor_partido.js) | `motor_partido` | `motor_partido` |
| `_idb` | let/var (ui.js) | `ui` | `ui` |
| `dragJid` | let/var (ui.js) | `ui` | `ui` |
| `window.abandonarFichaje` | window (ui.js) | — | `ui` |
| `window.abrirFichaJugador` | window (ui.js) | — | `ui` |
| `window.abrirPartido` | window (ui.js) | — | `ui` |
| `window.abrirReplay` | window (ui.js) | — | `ui` |
| `window.aceptarContraCesion` | window (ui.js) | — | `ui` |
| `window.bajarFilialUI` | window (ui.js) | — | `ui` |
| `window.borrarOnceManual` | window (ui.js) | — | `ui` |
| `window.buscarOjeadores` | window (ui.js) | — | `ui` |
| `window.cargarOnceGuardado` | window (ui.js) | — | `ui` |
| `window.cerrarContrato` | window (ui.js) | — | `ui` |
| `window.cerrarModal` | window (ui.js) | — | `ui` |
| `window.contraoferta` | window (ui.js) | — | `ui`, `negociacion`, `engine2`, `rumores` |
| `window.devolverCedidoUI` | window (ui.js) | — | `ui` |
| `window.enviarPedirCesion` | window (ui.js) | — | `ui` |
| `window.exportarPartida` | window (ui.js) | — | `ui` |
| `window.ficharOjeado` | window (ui.js) | — | `ui` |
| `window.fijar1erUI` | window (ui.js) | — | `ui` |
| `window.formCeder` | window (ui.js) | — | `ui` |
| `window.formOferta` | window (ui.js) | — | `ui` |
| `window.formRenovar` | window (ui.js) | — | `ui` |
| `window.guardarOnceManual` | window (ui.js) | — | `ui` |
| `window.guardarTacticaPersonalizada` | window (ui.js) | — | `ui` |
| `window.hablarCon` | window (ui.js) | — | `ui` |
| `window.hacerCesion` | window (ui.js) | — | `ui` |
| `window.hacerCesionOferta` | window (ui.js) | — | `ui` |
| `window.hacerConversacion` | window (ui.js) | — | `ui` |
| `window.hacerOferta` | window (ui.js) | — | `ui` |
| `window.hacerRenovar` | window (ui.js) | — | `ui` |
| `window.jugarMiPartidoUI` | window (ui.js) | — | `ui` |
| `window.mPag` | window (ui.js) | — | `ui` |
| `window.mejorar` | window (ui.js) | — | `ui`, `prensa` |
| `window.pedirCesionUI` | window (ui.js) | — | `ui` |
| `window.promover` | window (ui.js) | — | `ui` |
| `window.rechazarCesion` | window (ui.js) | — | `ui` |
| `window.recuperarCedidoUI` | window (ui.js) | — | `ui` |
| `window.reiniciarPartida` | window (ui.js) | — | `ui` |
| `window.responder` | window (ui.js) | — | `ui`, `prensa` |
| `window.responderCesion` | window (ui.js) | — | `ui` |
| `window.responderPrensa` | window (ui.js) | — | `ui` |
| `window.responderRumorUI` | window (ui.js) | — | `ui` |
| `window.subir1erUI` | window (ui.js) | — | `ui` |
| `window.toggleEditarTactica` | window (ui.js) | — | `ui` |
| `window.toggleTransferible` | window (ui.js) | — | `ui` |
| `window.verHistorialPeriodista` | window (ui.js) | — | `ui` |
| `window.verResultadoDirecto` | window (ui.js) | — | `ui` |
| `window.verSimulacionPartido` | window (ui.js) | — | `ui` |

## 12. Orden de inicialización: riesgos detectados

Llamadas en código top-level a funciones definidas en ficheros cargados DESPUÉS. Solo son seguras si la llamada es diferida (callback/timeout). Lista completa:

No se han detectado dependencias de orden inseguras en la carga actual de los monolíticos. La conversión a ES Modules requiere una **nueva validación** de los nueve ficheros con efectos de carga (§13): el orden de evaluación de un grafo de imports (profundidad primero, evaluación única por módulo, TDZ de `const`/`let`) no es equivalente al orden lineal de `<script>` concatenados, así que este resultado no es extrapolable a la arquitectura nueva.


## 13. Efectos secundarios al cargar cada fichero

Statements top-level ejecutables (excluyendo declaraciones const/let/function/class). Estos bloques se ejecutan SOLO por importar el fichero:

| Fichero | nº | Efectos (primeros 6, truncados a 70 chars) |
|---|---|---|
| `tactica.js` | 73 | `"use strict";`<br>`por: "Portero", lib: "Portero-líbero", ld: "Lateral derecho", li: "Lat`<br>`dfc: "Central", dfcLib: "Central-líbero", carr: "Carrilero", mcd: "Piv`<br>`mc: "Mediocentro", box: "Interior-box to box", org: "Organizador",`<br>`mp: "Mediapunta", ei: "Extremo izquierdo", ed: "Extremo derecho",`<br>`dc: "Delantero centro", seg: "Segundo delantero",` … |
| `data_real.js` | 0 | — (solo declaraciones) |
| `plantillas27.js` | 0 | — (solo declaraciones) |
| `plantillas_r1r2.js` | 0 | — (solo declaraciones) |
| `libres_reales.js` | 0 | — (solo declaraciones) |
| `motor_partido.js` | 4 | `"use strict";`<br>`"Mateu Feijóo", "Ricardo Vargas", "Javier Iglesias", "César Soto",`<br>`"Aitor Delgado", "Guillermo Cuadra", "Pablo Moreno", "Sergio Ruiz",`<br>`"Ismael Torres", "Adrián Castaño",` |
| `desarrollo.js` | 11 | `"use strict";`<br>`{ id: "profesional", nombre: "Profesional", desc: "Progresa mejor entr`<br>`{ id: "ambicioso", nombre: "Ambicioso", desc: "Rinde más en partidos g`<br>`{ id: "leal", nombre: "Leal", desc: "Difícil que quiera marcharse del `<br>`{ id: "imponente", nombre: "Impaciente", desc: "Se enfada si no juega `<br>`{ id: "inconstante", nombre: "Inconstante", desc: "Mayores altibajos d` … |
| `vestuario_mundo.js` | 54 | `"use strict";`<br>`POR: [`<br>`{ id: "reflejos", nombre: "Reflejos" },`<br>`{ id: "pase", nombre: "Saque/juego de pies" },`<br>`{ id: "defensa", nombre: "Posicionamiento" },`<br>`{ id: "fisico", nombre: "Físico" },` … |
| `negociacion.js` | 1 | `"use strict";` |
| `prensa.js` | 36 | `{ id: 1, nombre: "Tomás Roncero", medio: "Diario Deportivo", personali`<br>`descripcion: "Busca contradicciones y titulares llamativos. Recuerda s`<br>`agresividad: 85, profesionalidad: 45 },`<br>`{ id: 2, nombre: "Marta Sanchís", medio: "Radio Deportiva", personalid`<br>`descripcion: "Va al grano y no se conforma con frases hechas. Valora l`<br>`agresividad: 70, profesionalidad: 80 },` … |
| `rumores.js` | 0 | — (solo declaraciones) |
| `engine.js` | 1 | `"use strict";` |
| `engine2.js` | 1 | `"use strict";` |
| `ui.js` | 18 | `"use strict";`<br>`{ id: "resumen", nombre: "🏠 Resumen" },`<br>`{ id: "partidos", nombre: "📅 Calendario" },`<br>`{ id: "plantilla", nombre: "👥 Plantilla" },`<br>`{ id: "tactica", nombre: "👥 Alineación inicial" },`<br>`{ id: "entrenamientos", nombre: "🏃 Entrenamientos" },` … |

### 13b. Clasificación de los efectos por categoría de riesgo en ES Modules

Cada efecto de §13 clasificado según la taxonomía del auditor (condición B de la FASE 1A). Un mismo fichero puede caer en varias categorías; "orden" = presupone que otro fichero ya se ha evaluado (solo es riesgo si se reordena la concatenación o se convierte a imports con otro orden de evaluación):

| Fichero | Crea/modifica globals | Datos construidos al importar | Registra eventos/DOM | Presupone orden | Evaluación multiple |
|---|---|---|---|---|---|
| `tactica.js` | — | 45 | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `data_real.js` | — | — | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `plantillas27.js` | — | — | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `plantillas_r1r2.js` | — | — | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `libres_reales.js` | — | — | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `motor_partido.js` | — | — | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `desarrollo.js` | — | 10 | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `vestuario_mundo.js` | — | 43 | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `negociacion.js` | — | — | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `prensa.js` | — | 7 | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `rumores.js` | — | — | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `engine.js` | — | — | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `engine2.js` | — | — | — | — | no (1 evaluación por módulo, garantizada por la spec) |
| `ui.js` | — | 17 | — | 1 | no (1 evaluación por módulo, garantizada por la spec) |

Lectura para la FASE 1A/1B: los 73 efectos de `tactica.js` y los 54 de `vestuario_mundo.js` son **literales de objetos dentro de una declaración `const`** (POSCAMPOS, POR[...], ATRIBUTOS_ENTRENO, TIPOS_CONVERSACION, NOMBRES_ENTRENADORES, PERIODISTAS…): se evalúan al importar pero solo pueblan la propia constante del módulo → sin fuga de globals, sin DOM, sin dependencia de orden. Las 46 asignaciones `window.X = fn` de `ui.js` **NO son efectos de carga**: están dentro de funciones (se ejecutan al llamarse, no al importar); sí son propiedades de globals a documentar en §14.2. El `if (typeof module !== "undefined")` de `data_real.js:242` es el único efecto **condicionado al entorno** (en navegador es no-op; en Node exporta) y desaparecerá al convertir a ES Modules (lo sustituye `export`). Ningún fichero registra eventos ni toca el DOM al cargar.

## 14. Referencias indirectas (HTML, window.*, handlers dinámicos)

El análisis estático de símbolos NO ve estas referencias: son el mayor riesgo de pérdida de funciones al migrar a ES Modules. Inventario completo:

### 14.1 Handlers en `index.html` estático

Ninguno (todo va por `addEventListener` en ui.js).


### 14.2 Expuestos en `window.*` (46 en total)

- **ui.js** (46): `abrirPartido`, `cerrarModal`, `abrirFichaJugador`, `toggleTransferible`, `formRenovar`, `hacerRenovar`, `formCeder`, `hacerCesion`, `formOferta`, `hacerOferta`, `contraoferta`, `guardarTacticaPersonalizada`, `toggleEditarTactica`, `cargarOnceGuardado`, `guardarOnceManual`, `borrarOnceManual`, `buscarOjeadores`, `ficharOjeado`, `promover`, `subir1erUI`, `bajarFilialUI`, `fijar1erUI`, `pedirCesionUI`, `enviarPedirCesion`, `aceptarContraCesion`, `mPag`, `responder`, `responderCesion`, `hacerCesionOferta`, `rechazarCesion`, `mejorar`, `exportarPartida`, `reiniciarPartida`, `recuperarCedidoUI`, `devolverCedidoUI`, `abrirReplay`, `verSimulacionPartido`, `verResultadoDirecto`, `jugarMiPartidoUI`, `hablarCon`, `hacerConversacion`, `cerrarContrato`, `abandonarFichaje`, `responderPrensa`, `responderRumorUI`, `verHistorialPeriodista`

### 14.3 Handlers en HTML generado dinámicamente (`onclick="fn(…)`" en template strings)

| Fichero que genera el HTML | Handlers no definidos como función top-level |
|---|---|
| `ui.js` | `abandonarFichaje`, `aceptarContraCesion`, `bajarFilialUI`, `borrarOnceManual`, `buscarOjeadores`, `cargarOnceGuardado`, `cerrarContrato`, `contraoferta`, `devolverCedidoUI`, `enviarPedirCesion`, `exportarPartida`, `ficharOjeado`, `fijar1erUI`, `formCeder`, `formOferta`, `formRenovar`, `guardarOnceManual`, `hablarCon`, `hacerCesion`, `hacerCesionOferta`, `hacerConversacion`, `hacerOferta`, `hacerRenovar`, `mPag`, `mejorar`, `pedirCesionUI`, `promover`, `rechazarCesion`, `recuperarCedidoUI`, `reiniciarPartida`, `responder`, `responderCesion`, `responderPrensa`, `responderRumorUI`, `subir1erUI`, `toggleEditarTactica`, `toggleTransferible`, `verHistorialPeriodista`, `verResultadoDirecto`, `verSimulacionPartido` |

Estos handlers DEBEN existir en `window` (los atributos `onclick` solo ven el scope global): la Fase 1C los convierte a `addEventListener` o los concentra en un módulo puente `app/expuestos.js`.

## 15. Propiedad de estado (target post-migración)

Cada campo de `JG` con sus escritores actuales y el módulo propietario propuesto. Regla: un solo módulo ESCRIBE (dueño); el resto lee mediante `estadoGlobal.js`:

| Campo JG | Escritores actuales | Propietario propuesto |
|---|---|---|
| `_mediaEstrellas` | `engine`, `engine2` | core/estadoGlobal (transversal: engine, engine2) |
| `calendarios` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `campeonLiga` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `clubUsuario` | `engine2` | core/crearPartida (inmutable) |
| `clubes` | `engine2` | temporada/finDeTemporada (estructura) + economia (campos finanzas) |
| `copa` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `dia` | `engine2` | temporada/avanzarDia (ÚNICO escritor) |
| `dificultad` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `informeOjeador` | `engine2`, `ui` | core/estadoGlobal (transversal: engine2, ui) |
| `jornadas` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `jugadores` | `engine2` | mundo/evolucionarJugadores + motor (solo durante partido) |
| `negociaciones` | `negociacion` | core/estadoGlobal (transversal: negociacion) |
| `noticias` | `engine2`, `prensa`, `rumores`, `ui`, `vestuario_mundo` | prensar/generarNoticias |
| `ofertasRecibidas` | `engine2`, `negociacion` | core/estadoGlobal (transversal: engine2, negociacion) |
| `plan` | `engine2` | temporada/crearCalendario (inmutable tras crear) |
| `prensa` | `prensa`, `ui` | core/estadoGlobal (transversal: prensa, ui) |
| `resultados` | `engine2` | temporada/jugarJornada (via aplicarGolesDelMotor) |
| `resultadosPlayoff` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `subcampeonLiga` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `supercopa` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `supercopaPendiente` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `tablas` | `engine2` | core/estadoGlobal (transversal: engine2) |
| `temporada` | `engine2` | temporada/cerrarTemporada |
| `transferencias` | `engine2`, `negociacion` | core/estadoGlobal (transversal: engine2, negociacion) |

(Transversal = campo escrito por varios sistemas hoy; la migración debe elegir un único propietario o encapsular el campo detrás de funciones setter.)
