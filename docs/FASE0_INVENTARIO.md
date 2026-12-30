<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# FASE 0 — Inventario del proyecto (solo lectura)

Análisis estático de `scripts/game/` sin modificar ni un byte del juego. Fuente de verdad: los **14 ficheros monolíticos** (los que cargan los tests y el ensamblador). `src/` son las 82 partes ≤9.8 KB generadas automáticamente (ver §6).

## 1. Resumen general

| Fichero | Módulo | KiB | Líneas | Funciones | const/let top | window.* | Math.random |
|---|---|---|---|---|---|---|---|
| `tactica.js` | core | 8.9 | 181 | 5 | 11 | 0 | 0 |
| `data_real.js` | core | 15.5 | 246 | 0 | 11 | 0 | 0 |
| `plantillas27.js` | datos | 40.9 | 795 | 0 | 3 | 0 | 0 |
| `plantillas_r1r2.js` | datos | 97.5 | 2794 | 0 | 2 | 0 | 0 |
| `libres_reales.js` | datos | 2.8 | 67 | 0 | 1 | 0 | 0 |
| `motor_partido.js` | motor | 45.1 | 948 | 41 | 7 | 0 | 22 |
| `desarrollo.js` | extras | 11.1 | 252 | 19 | 1 | 0 | 4 |
| `vestuario_mundo.js` | extras | 12.6 | 318 | 12 | 3 | 0 | 6 |
| `negociacion.js` | extras | 16.2 | 316 | 12 | 0 | 0 | 4 |
| `prensa.js` | extras | 31.8 | 601 | 17 | 2 | 0 | 8 |
| `rumores.js` | extras | 23.7 | 516 | 14 | 0 | 0 | 15 |
| `engine.js` | sim | 26.9 | 590 | 29 | 12 | 0 | 7 |
| `engine2.js` | liga | 122.1 | 2521 | 99 | 8 | 0 | 22 |
| `ui.js` | ui | 180.1 | 3066 | 75 | 6 | 46 | 0 |
| **TOTAL** | | **635.1** | | **323** | | | **88** |

Convención de tamaños: **KiB** (1 KiB = 1.024 bytes, `os.path.getsize`). Un KiB ≈ 1,05 KB decimales; las cifras en KB de versiones anteriores de este documento usaban la convención decimal y fueron la fuente de la discrepancia señalada en la validación. Límite del auditor: 10.240 bytes = 10,0 KiB.

Además: **5 suites de tests + 2 auditorías** y **5 tools** de medición (§4).

## 2. Inventario por fichero (funciones top-level)

### `tactica.js` (8.9 KiB, 181 líneas, sha256/50f9f041)

Funciones (5): `obtenerHuecosFormacion`, `huecosFormacionValidos`, `posDeHueco`, `nivelDe`, `normalizarTacticaV3`

Constantes/variables top-level (11): `ROLES_TACTICOS`, `ROL_POS`, `ROL_AFIN`, `FORMACIONES_DATA`, `MENTALIDADES_V3`, `PRESIONES_V3`, `LINEAS_DEF`, `ANCHURAS`, `RITMOS`, `ESTILOS_JUEGO`, `NIVEL_TXT`


### `data_real.js` (15.5 KiB, 246 líneas, sha256/6d895f3d)

Constantes/variables top-level (11): `LA_LIGA`, `SEGUNDA_DIV`, `PRIMERA_RFEF_G1`, `PRIMERA_RFEF_G2`, `SEGUNDA_RFEF_G1`, `SEGUNDA_RFEF_G2`, `SEGUNDA_RFEF_G3`, `SEGUNDA_RFEF_G4`, `SEGUNDA_RFEF_G5`, `COMPETICIONES`, `EQUIPOS_POR_COMP`


### `plantillas27.js` (40.9 KiB, 795 líneas, sha256/c2ceb847)

Constantes/variables top-level (3): `PLANTILLAS_L1`, `PLANTILLA_BARCA_ATLETIC`, `PLANTILLAS_L2`


### `plantillas_r1r2.js` (97.5 KiB, 2794 líneas, sha256/76d57c56)

Constantes/variables top-level (2): `PLANTILLAS_R1`, `PLANTILLAS_R2`


### `libres_reales.js` (2.8 KiB, 67 líneas, sha256/5fcabb34)

Constantes/variables top-level (1): `LIBRES_2026`


### `motor_partido.js` (45.1 KiB, 948 líneas, sha256/96eaf987)

Funciones (41): `sortearArbitro`, `ejecutarPenalti`, `attrsMotor`, `factorEstado`, `factorEstadoC`, `zonaDeY`, `rolJugadorMotor`, `crearJugadorMotorBase`, `rolPosicion`, `equipoMotor`, `iaSustituciones`, `esPosicionCompatible`, `dist`, `q`, `presionEn`, `probPase`, `probRegate`, `xgDisparo`, `probParada`, `lerpV`, `limitarCampo`, `avanceRol`, `destinoAtacante`, `destinoDefensor`, `moverJugadores`, `voltearMarco`, `jugadorMasCercano`, `jugadorMasCercanoExcepto`, `lineaPaseBloqueada`, `elegirReceptor`, `expulsar`, `sortearLesionesDelMinuto`, `regatear`, `disparar`, `rematadorAereo`, `centrar`, `simularPosesion`, `fuerzaEqMotor`, `simularPartidoAcciones`, `resumenStats`, `notasDelPartido`

Constantes/variables top-level (7): `ARBITROS`, `CALIB`, `_cacheFactor`, `_arbitro`, `ZONA`, `_mco`, `_ultimoPasador`

Campos de `JG` que toca (2): `dia`, `jugadores`


### `desarrollo.js` (11.1 KiB, 252 líneas, sha256/6380c5f9)

Funciones (19): `personalidadDe`, `descPersonalidad`, `perfilDesarrollo`, `edadPico`, `velDesarrollo`, `potencialReal`, `potencialEstimado`, `grlBase`, `grlActual`, `grlEfectivo`, `mediaEfectivaV2`, `probMejoraAtributo`, `evolucionAtributosDiaria`, `moralPct`, `actualizarRitmo`, `indicadoresTrasPartido`, `indicadoresLesionDiaria`, `indicadoresSinJugar`, `recuperarEnergia`

Constantes/variables top-level (1): `PERSONALIDADES`


### `vestuario_mundo.js` (12.6 KiB, 318 líneas, sha256/c9094f32)

Funciones (12): `asignarEntrenoAtributo`, `entrenoAtributoDiario`, `liderazgo`, `elegirCapitanes`, `animoVestuario`, `descontentos`, `conversar`, `comprobarPromesas`, `nuevoEntrenador`, `asignarEntrenadoresMundo`, `efectoEntrenador`, `destitucionesIA`

Constantes/variables top-level (3): `ATRIBUTOS_ENTRENO`, `TIPOS_CONVERSACION`, `NOMBRES_ENTRENADORES`

Campos de `JG` que toca (6): `clubUsuario`, `clubes`, `dia`, `jugadores`, `noticias`, `resultados`


### `negociacion.js` (16.2 KiB, 316 líneas, sha256/14614abd)

Funciones (12): `precioSolicitado`, `flexibilidadVendedor`, `sueldoPide`, `negDe`, `negEnCooldown`, `diasCooldown`, `negociarConClub`, `negociarContratoJugador`, `negociarLibre`, `iaOfertasCesiones`, `aceptarOfertaCesion`, `cederJugadorNegociado`

Campos de `JG` que toca (8): `clubUsuario`, `clubes`, `dia`, `jugadores`, `negociaciones`, `ofertasRecibidas`, `temporada`, `transferencias`


### `prensa.js` (31.8 KiB, 601 líneas, sha256/f1bef8c3)

Funciones (17): `prensaInit`, `medioDe`, `periRegistrar`, `periEfecto`, `tensionConPrensa`, `relacionTexto`, `prensaTrasPartido`, `verificarDeclaraciones`, `prensaFichaje`, `noticia`, `generarRuedaPrensa`, `responderRueda`, `titularDe`, `prometerMinutos`, `prensaLigaDia`, `evolucionPeriodistas`, `animoAficion`

Constantes/variables top-level (2): `PERIODISTAS`, `EFECTOS_PERSONALIDAD`

Campos de `JG` que toca (8): `clubUsuario`, `clubes`, `dia`, `jugadores`, `noticias`, `prensa`, `resultados`, `temporada`


### `rumores.js` (23.7 KiB, 516 líneas, sha256/a968c186)

Funciones (14): `rumoresInit`, `fiabilidadPeriodista`, `generarRumoresDia`, `evolucionarRumores`, `purgarEfectosRumor`, `rumorFichajeReal`, `responderRumor`, `filtrarNegociacion`, `cerrarFiltracion`, `rumoresFinTemporada`, `rumorActivoSobre`, `rumoresVivos`, `estadoRumorTxt`, `fuenteTxt`

Campos de `JG` que toca (8): `clubUsuario`, `clubes`, `dia`, `jugadores`, `noticias`, `ofertasLog`, `prensa`, `temporada`


### `engine.js` (26.9 KiB, 590 líneas, sha256/599a4c75)

Funciones (29): `rnd`, `rndInt`, `pick`, `clamp`, `fmtM`, `fmtNum`, `fechaTexto`, `nombreTemporada`, `nombreAleatorio`, `mediaDesdeAtributos`, `attrsDesdeMedia`, `valorDesdeMedia`, `sueldoDesdeMedia`, `sortearLesion`, `nuevoJugador`, `posicionesDe`, `posicionesTxt`, `mediaEfectiva`, `disponible`, `juegaEn`, `nuevoClub`, `nivelInstalacionBase`, `coloresClub`, `generarPlantilla`, `clausulaPorDefecto`, `generarCantera`, `cargarPlantillasReales`, `estrellasRelativas`, `rellenarPlantilla`

Constantes/variables top-level (12): `JG`, `_pid`, `NOMBRES`, `APELLIDOS`, `POSICIONES`, `POS_LINEA`, `POS_NOMBRE`, `POS_AFIN`, `PESOS_MEDIA`, `TIPOS_LESION`, `DIAS_ANIO`, `PALETA`

Campos de `JG` que toca (3): `_mediaEstrellas`, `clubes`, `jugadores`


### `engine2.js` (122.1 KiB, 2521 líneas, sha256/ff7b7d0f)

Funciones (99): `generarCalendario`, `planificarTemporada`, `sortearDiasJornadas`, `huecosDelClub`, `alineacion`, `completarAlineacion`, `onceTitular`, `factorPosicion`, `fuerzaOnce`, `poisson`, `simularPartido`, `aplicarGolesDelMotor`, `notaJugadorMotor`, `jugarPartidoEquipo`, `asignarGoles`, `avanzarDia`, `avanzarHastaPartidoUsuario`, `proximoDiaPartido`, `eventosDiariosJugadores`, `aplicarEntrenamiento`, `aplicarSanciones`, `registrarMovimiento`, `masaSalarialAnual`, `finanzasDiarias`, `ingresosTiendaDia`, `ingresosTV`, `calcularPresupuestoSalarial`, `margenSalarial`, `costeMejora`, `diasObra`, `factorNivelDinero`, `mejorarInstalacion`, `avanzarObras`, `jugadoresLibres`, `valorReal`, `presupuestoDisponible`, `enVentanaFichajes`, `generarLibresIniciales`, `ofertaUsuarioAJugador`, `negCooldownMsg`, `traspasoLibre`, `ejecutarTraspaso`, `cederJugador`, `listarClubesParaCesion`, `iaFichajes`, `analizarNecesidades`, `iaRefuerzo`, `decisionVendedor`, `registrarOfertaRecibida`, `iaOfertasAUsuario`, `responderOferta`, `iaCesiones`, `nivelOjeadores`, `buscarCanterano`, `resolverBusquedaOjeadores`, `ficharCanteranoEncontrado`, `eventoCantera`, `iniciarCopa`, `goleadorDe`, `jugarCopaSiToca`, `jugarSupercopaSiToca`, `clasificacion`, `playoffEliminar`, `playoffTorneo`, `finDeTemporada`, `premiosIndividuales`, `fijarObjetivos`, `evaluarDirectivas`, `gruposDeNivel`, `compSiguienteAbajo`, `compSiguienteArriba`, `reequilibrarLigas`, `evolucionMedia`, `iniciarTemporada`, `nuevaPartida`, `sustituirPorInventado`, `ponerTransferible`, `renovarJugador`, `promoverCanteranoUsuario`, `subirDelFilial`, `promoverCanterano`, `liberarCanterano`, `validarEstado`, `validarEstadoSubsistemas`, `diasAdaptacionPosicion`, `entrenamientoDiario`, `recalcularMediaBase`, `asignarEntreno`, `asignarEntrenoPosicion`, `costeRecuperarCedido`, `recuperarCedido`, `listarCedibles`, `pedirCesion`, `cesionPctTexto`, `subirAlPrimerEquipo`, `bajarAlFilial`, `fijarEnPrimerEquipo`, `minDesdeUltimoPartido`, `evaluarConfianzaMensual`

Constantes/variables top-level (8): `FORMACIONES`, `MENTALIDADES`, `PRESIONES`, `ENTRENAMIENTOS`, `INSTALACIONES_DEF`, `COPA_FASES`, `DIAS_TEMPORADA`, `FOCOS_ENTRENO`

Campos de `JG` que toca (23): `_mediaEstrellas`, `calendarios`, `campeonLiga`, `clubUsuario`, `clubes`, `copa`, `dia`, `dificultad`, `informeOjeador`, `jornadas`, `jugadores`, `noticias`, `ofertasRecibidas`, `plan`, `prensa`, `resultados`, `resultadosPlayoff`, `subcampeonLiga`, `supercopa`, `supercopaPendiente`, `tablas`, `temporada`, `transferencias`


### `ui.js` (180.1 KiB, 3066 líneas, sha256/ecc69725)

Funciones (75): `$`, `el`, `esc`, `medCls`, `estrellasHTML`, `clubUsuario`, `estClub`, `contratoTexto`, `etiquetaCesion`, `estadoJugador`, `pintarInicio`, `iniciarPartida`, `pintarMenu`, `pintarTodo`, `vistaResumen`, `abrirPartido`, `vistaPartidos`, `vistaPlantilla`, `moralTxt`, `pctTxt`, `formaTxt`, `tendencia`, `energiaTxt`, `abrirFichaJugador`, `cerrarModal`, `msgFicha`, `pintarRespuestaOferta`, `opcionesLista`, `sincronizarOnceV3`, `vistaTactica`, `intercambiar`, `entrarAlOnce`, `habilitarDrag`, `soltarEnCampo`, `alertaTactica`, `vistaCantera`, `informeOjeadoresHTML`, `alerta`, `vistaMercado`, `renderMercado`, `vistaOfertas`, `vistaFinanzas`, `vistaInstalaciones`, `vistaCompeticiones`, `vistaCopa`, `vistaHistoria`, `vistaNoticias`, `vistaAjustes`, `avanzarDiaUI`, `avanzarHastaPartidoUI`, `finTemporadaUI`, `idbDB`, `guardarPartida`, `_guardarLS`, `compactarJGParaGuardado`, `aplicarDatosPartida`, `migrarEsquema2`, `cargarPartida`, `cargarPartidaIDB`, `rehidratarJugador`, `migrarPartidaV2`, `iniciarEventos`, `vistaEntrenamientos`, `accionesExtraFicha`, `abrirReplay`, `jugarMiPartidoUI`, `jugarMiPartidoPendiente`, `abrirModalPartidoJugado`, `miPartidoHoyPendiente`, `habilitarOrden`, `vistaVestuario`, `nombrePersonalidad`, `vistaPrensa`, `diaActual`, `pintarModal`

Constantes/variables top-level (6): `UI`, `SCHEMA_V`, `PESTANAS`, `dragJid`, `_idb`, `ORDEN_POS`

Expuestas en `window` (46): `window.abrirPartido`, `window.cerrarModal`, `window.abrirFichaJugador`, `window.toggleTransferible`, `window.formRenovar`, `window.hacerRenovar`, `window.formCeder`, `window.hacerCesion`, `window.formOferta`, `window.hacerOferta`, `window.contraoferta`, `window.guardarTacticaPersonalizada`, `window.toggleEditarTactica`, `window.cargarOnceGuardado`, `window.guardarOnceManual`, `window.borrarOnceManual`, `window.buscarOjeadores`, `window.ficharOjeado`, `window.promover`, `window.subir1erUI`, `window.bajarFilialUI`, `window.fijar1erUI`, `window.pedirCesionUI`, `window.enviarPedirCesion`, `window.aceptarContraCesion`, `window.mPag`, `window.responder`, `window.responderCesion`, `window.hacerCesionOferta`, `window.rechazarCesion`, `window.mejorar`, `window.exportarPartida`, `window.reiniciarPartida`, `window.recuperarCedidoUI`, `window.devolverCedidoUI`, `window.abrirReplay`, `window.verSimulacionPartido`, `window.verResultadoDirecto`, `window.jugarMiPartidoUI`, `window.hablarCon`, `window.hacerConversacion`, `window.cerrarContrato`, `window.abandonarFichaje`, `window.responderPrensa`, `window.responderRumorUI`, `window.verHistorialPeriodista`

Campos de `JG` que toca (21): `calendarios`, `campeonLiga`, `clubUsuario`, `clubes`, `copa`, `dia`, `dificultad`, `informeOjeador`, `jornadas`, `jugadores`, `negociaciones`, `noticias`, `ofertasRecibidas`, `plan`, `prensa`, `resultados`, `supercopa`, `supercopaPendiente`, `tablas`, `temporada`, `transferencias`

