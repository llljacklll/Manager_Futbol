<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# MAPA DE FUNCIONES Y ARCHIVOS — v3.3 (propuesta)

Generado desde `docs/auditoria/DATOS_FUNCIONES.json` v3 (389 entradas: 348 del
inventario v1 + 41 handlers window descubiertos; ver CONCILIACION.json) + 67 constantes.
Columnas: función | origen (fichero:línea) | destino propuesto | nº funciones que usa |
efectos que escribe (JG, memoización, CONT/UI, plataforma) | globales | estado | tests que la usan.

Destinos = árbol de `AUDITORIA_ARQUITECTURA.md` §5. Las funciones muertas se
mantienen IDENTIFICADAS (no se eliminan en esta reorganización).

Total filas: 456 = 389 funciones (326 vivas en es/ + 41 handlers window + 22 históricas) + 67 constantes.

| Función | Origen | Destino | Usa | JG escribe | Globales | Estado | Prueba |
|---|---|---|---|---|---|---|---|
| actualizarRitmo | desarrollo.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| mediaEfectivaV2 | desarrollo.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| personalidadDe | desarrollo.js:32 | core/jugadoresComunes.js | 1 | j.personalidad | — | viva (mono+es) — fase por familia | test_motor |
| descPersonalidad | desarrollo.js:38 | core/jugadoresComunes.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| perfilDesarrollo | desarrollo.js:45 | cantera/perfiles.js | 0 | _perfilDev | Math | viva (mono+es) — fase por familia | — |
| edadPico | desarrollo.js:52 | cantera/perfiles.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| velDesarrollo | desarrollo.js:59 | cantera/perfiles.js | 3 | _velDev | — | viva (mono+es) — fase por familia | — |
| potencialReal | desarrollo.js:70 | cantera/perfiles.js | 2 | _potReal | Math | viva (mono+es) — fase por familia | test_motor |
| potencialEstimado | desarrollo.js:79 | cantera/perfiles.js | 4 | — | Math | viva (mono+es) — fase por familia | test_motor |
| grlBase | desarrollo.js:87 | core/jugadoresComunes.js | 0 | _grlBase | — | viva (mono+es) — fase por familia | test_motor |
| grlActual | desarrollo.js:92 | core/jugadoresComunes.js | 1 | — | Math | viva (mono+es) — fase por familia | test_motor |
| grlEfectivo | desarrollo.js:96 | core/jugadoresComunes.js | 2 | — | Math | viva (mono+es) — fase por familia | test_motor |
| probMejoraAtributo | desarrollo.js:112 | cantera/evolucion.js | 5 | — | — | viva (mono+es) — fase por familia | — |
| evolucionAtributosDiaria | desarrollo.js:129 | cantera/evolucion.js | 5 | — | Math,Object | viva (mono+es) — fase por familia | — |
| moralPct | desarrollo.js:163 | core/jugadoresComunes.js | 1 | j.moralPct | Math | viva (mono+es) — fase por familia | — |
| indicadoresTrasPartido | desarrollo.js:169 | cantera/indicadores.js | 3 | _golEstePartido,_racha,_sinMarcar | Math | viva (mono+es) — fase por familia | — |
| indicadoresLesionDiaria | desarrollo.js:216 | cantera/indicadores.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| indicadoresSinJugar | desarrollo.js:222 | cantera/indicadores.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| recuperarEnergia | desarrollo.js:232 | cantera/indicadores.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| juegaEn | engine.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| posicionesTxt | engine.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| rnd | engine.js:18 | core/utilidades.js | 0 | — | Math | viva (mono+es) — fase por familia | test_subbuteo,auditoria_subbuteo,medir_auditoria |
| rndInt | engine.js:19 | core/utilidades.js | 1 | — | Math | viva (mono+es) — fase por familia | test_auditoria |
| pick | engine.js:20 | core/utilidades.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| clamp | engine.js:21 | core/utilidades.js | 0 | — | Math | viva (mono+es) — fase por familia | test_subbuteo,auditoria_subbuteo,calibrar_motor,medir_auditoria |
| fmtM | engine.js:22 | core/utilidades.js | 0 | — | Math | viva (mono+es) — fase por familia | test_motor |
| fmtNum | engine.js:29 | core/utilidades.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| fechaTexto | engine.js:30 | core/utilidades.js | 0 | — | — | viva (mono+es) — fase por familia | test_motor |
| nombreTemporada | engine.js:38 | core/utilidades.js | 0 | — | — | viva (mono+es) — fase por familia | test_motor |
| nombreAleatorio | engine.js:45 | core/utilidades.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| mediaDesdeAtributos | engine.js:82 | core/utilidades.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| attrsDesdeMedia | engine.js:87 | core/utilidades.js | 3 | — | Math | viva (mono+es) — fase por familia | — |
| valorDesdeMedia | engine.js:104 | core/utilidades.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| sueldoDesdeMedia | engine.js:128 | core/utilidades.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| sortearLesion | engine.js:155 | core/jugadores.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| nuevoJugador | engine.js:169 | core/jugadores.js | 9 | jugadores | Math | viva (mono+es) — fase por familia | — |
| posicionesDe | engine.js:216 | core/jugadores.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| mediaEfectiva | engine.js:219 | core/jugadores.js | 1 | — | — | viva (mono+es) — fase por familia | auditoria_subbuteo |
| disponible | engine.js:225 | core/jugadores.js | 0 | — | — | viva (mono+es) — fase por familia | test_motor |
| nuevoClub | engine.js:229 | core/clubes.js | 4 | clubes | Math | viva (mono+es) — fase por familia | — |
| nivelInstalacionBase | engine.js:269 | core/clubes.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| coloresClub | engine.js:282 | core/clubes.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| generarPlantilla | engine.js:288 | temporada/generarMundo.js | 6 | — | Math,Object | viva (mono+es) — fase por familia | — |
| clausulaPorDefecto | engine.js:313 | core/clubes.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| generarCantera | engine.js:317 | temporada/generarMundo.js | 5 | — | Math | viva (mono+es) — fase por familia | — |
| cargarPlantillasReales | engine.js:336 | temporada/generarMundo.js | 5 | jugadores,j.cedidoDe | Array,Math,Object | viva (mono+es) — fase por familia | — |
| estrellasRelativas | engine.js:541 | futbol/alineaciones.js | 3 | _mediaEstrellas,_mediaEstrellas | Math,Object | viva (mono+es) — fase por familia | test_motor |
| rellenarPlantilla | engine.js:564 | core/generarMundo.js | 5 | — | Math | viva (mono+es) — fase por familia | — |
| aplicarSanciones | engine2.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| asignarGoles | engine2.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| avanzarHastaPartidoUsuario | engine2.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| cesionPctTexto | engine2.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| compSiguienteAbajo | engine2.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| compSiguienteArriba | engine2.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| onceTitular | engine2.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| subirDelFilial | engine2.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| generarCalendario | engine2.js:9 | temporada/planificarTemporada.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| planificarTemporada | engine2.js:58 | temporada/planificarTemporada.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| sortearDiasJornadas | engine2.js:73 | temporada/planificarTemporada.js | 2 | — | Math | viva (mono+es) — fase por familia | — |
| huecosDelClub | engine2.js:114 | futbol/alineaciones.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| alineacion | engine2.js:124 | futbol/alineaciones.js | 6 | — | Array | viva (mono+es) — fase por familia | test_motor,test_subbuteo,test_auditoria,auditoria_subbuteo,calibrar_motor,medir_auditoria,medir_desgaste,diag_e5 |
| completarAlineacion | engine2.js:244 | futbol/alineaciones.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| factorPosicion | engine2.js:272 | futbol/alineaciones.js | 0 | — | Math | viva (mono+es) — fase por familia | test_motor |
| fuerzaOnce | engine2.js:283 | futbol/alineaciones.js | 3 | — | — | viva (mono+es) — fase por familia | — |
| poisson | engine2.js:298 | motor/simularPartido.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| simularPartido | engine2.js:305 | temporada/simularJornada.js | 8 | resultados,_dispPartido | Math | viva (mono+es) — fase por familia | test_auditoria |
| aplicarGolesDelMotor | engine2.js:384 | temporada/simularJornada.js | 0 | — | Object | viva (mono+es) — fase por familia | — |
| notaJugadorMotor | engine2.js:412 | temporada/simularJornada.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| jugarPartidoEquipo | engine2.js:432 | temporada/simularJornada.js | 6 | _golEstePartido,_ultimoPartidoDia | Math | viva (mono+es) — fase por familia | auditoria_subbuteo |
| avanzarDia | engine2.js:491 | temporada/avanzarDia.js | 20 | jornadas,noticias,_prensa | Object,globalThis | viva (mono+es) — fase por familia | test_motor,test_prensa,auditoria_equilibrio,medir_ascensos |
| proximoDiaPartido | engine2.js:567 | temporada/avanzarDia.js | 0 | — | — | viva (mono+es) — fase por familia | test_motor |
| eventosDiariosJugadores | engine2.js:586 | temporada/avanzarDia.js | 9 | _ayerEnergia,_ayerForma | Object | viva (mono+es) — fase por familia | — |
| aplicarEntrenamiento | engine2.js:633 | temporada/avanzarDia.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| registrarMovimiento | engine2.js:653 | economia/finanzas.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| masaSalarialAnual | engine2.js:662 | economia/finanzas.js | 0 | — | — | viva (mono+es) — fase por familia | test_motor |
| finanzasDiarias | engine2.js:673 | economia/finanzas.js | 3 | — | Math,Object | viva (mono+es) — fase por familia | — |
| ingresosTiendaDia | engine2.js:697 | economia/finanzas.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| ingresosTV | engine2.js:708 | economia/finanzas.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| calcularPresupuestoSalarial | engine2.js:714 | economia/presupuesto.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| margenSalarial | engine2.js:725 | economia/presupuesto.js | 1 | — | — | viva (mono+es) — fase por familia | test_motor |
| costeMejora | engine2.js:740 | economia/instalaciones.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| diasObra | engine2.js:745 | economia/instalaciones.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| factorNivelDinero | engine2.js:750 | economia/instalaciones.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| mejorarInstalacion | engine2.js:752 | economia/instalaciones.js | 4 | — | — | viva (mono+es) — fase por familia | test_motor |
| avanzarObras | engine2.js:766 | economia/instalaciones.js | 0 | noticias | Object | viva (mono+es) — fase por familia | — |
| jugadoresLibres | engine2.js:789 | fichajes/consultasMercado.js | 0 | — | Object | viva (mono+es) — fase por familia | — |
| valorReal | engine2.js:792 | core/consultas.js | 0 | — | — | viva (mono+es) — fase por familia | test_motor |
| presupuestoDisponible | engine2.js:800 | economia/presupuesto.js | 0 | — | Math | viva (mono+es) — fase por familia | test_motor |
| enVentanaFichajes | engine2.js:801 | core/consultas.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| generarLibresIniciales | engine2.js:808 | fichajes/consultasMercado.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| ofertaUsuarioAJugador | engine2.js:823 | fichajes/traspasos.js | 12 | — | Math | viva (mono+es) — fase por familia | test_motor |
| negCooldownMsg | engine2.js:880 | fichajes/consultasMercado.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| traspasoLibre | engine2.js:884 | fichajes/traspasos.js | 4 | noticias,transferencias | Math | viva (mono+es) — fase por familia | — |
| ejecutarTraspaso | engine2.js:898 | fichajes/traspasos.js | 7 | noticias,transferencias | Math | viva (mono+es) — fase por familia | — |
| cederJugador | engine2.js:922 | fichajes/traspasos.js | 1 | — | — | viva (mono+es) — fase por familia | test_motor |
| listarClubesParaCesion | engine2.js:926 | fichajes/traspasos.js | 0 | — | Object | viva (mono+es) — fase por familia | test_motor |
| iaFichajes | engine2.js:936 | fichajes/iaMercado.js | 3 | — | Math,Object | viva (mono+es) — fase por familia | — |
| analizarNecesidades | engine2.js:950 | fichajes/iaMercado.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| iaRefuerzo | engine2.js:964 | fichajes/iaMercado.js | 12 | — | Math,Object | viva (mono+es) — fase por familia | — |
| decisionVendedor | engine2.js:998 | fichajes/iaMercado.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| registrarOfertaRecibida | engine2.js:1010 | fichajes/iaMercado.js | 1 | noticias,ofertasRecibidas | — | viva (mono+es) — fase por familia | — |
| iaOfertasAUsuario | engine2.js:1021 | fichajes/iaMercado.js | 6 | — | Math,Object | viva (mono+es) — fase por familia | — |
| responderOferta | engine2.js:1036 | fichajes/iaMercado.js | 3 | — | — | viva (mono+es) — fase por familia | test_motor |
| iaCesiones | engine2.js:1056 | fichajes/cesiones.js | 1 | transferencias,j.cedidoA | Math,Object | viva (mono+es) — fase por familia | — |
| nivelOjeadores | engine2.js:1083 | cantera/buscarCanterano.js | 1 | _ojeadores | Math | viva (mono+es) — fase por familia | — |
| buscarCanterano | engine2.js:1089 | cantera/buscarCanterano.js | 5 | _busquedaEnCurso | — | viva (mono+es) — fase por familia | test_motor |
| resolverBusquedaOjeadores | engine2.js:1106 | cantera/buscarCanterano.js | 6 | informeOjeador,noticias,_busquedaEnCurso,UI.informeOjeador | Math | viva (mono+es) — fase por familia | — |
| ficharCanteranoEncontrado | engine2.js:1149 | cantera/buscarCanterano.js | 2 | — | — | viva (mono+es) — fase por familia | test_motor |
| eventoCantera | engine2.js:1171 | cantera/buscarCanterano.js | 5 | — | Math,Object | viva (mono+es) — fase por familia | — |
| iniciarCopa | engine2.js:1200 | temporada/copa.js | 0 | copa | Math,Object | viva (mono+es) — fase por familia | — |
| goleadorDe | engine2.js:1215 | temporada/copa.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| jugarCopaSiToca | engine2.js:1223 | temporada/copa.js | 7 | noticias,supercopaPendiente | Math | viva (mono+es) — fase por familia | — |
| jugarSupercopaSiToca | engine2.js:1271 | temporada/copa.js | 4 | noticias,supercopa,supercopaPendiente | Math | viva (mono+es) — fase por familia | — |
| clasificacion | engine2.js:1298 | core/consultas.js | 0 | — | Object | viva (mono+es) — fase por familia | test_motor,auditoria_equilibrio,medir_ascensos |
| playoffEliminar | engine2.js:1304 | temporada/playoff.js | 2 | resultadosPlayoff | Math | viva (mono+es) — fase por familia | — |
| playoffTorneo | engine2.js:1323 | temporada/playoff.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| finDeTemporada | engine2.js:1336 | temporada/finDeTemporada.js | 19 | campeonLiga,jugadores,noticias,resultadosPlayoff,subcampeonLiga,j.cedidoA,j.cedidoDe,j.clubId | Math,Object | viva (mono+es) — fase por familia | test_motor,auditoria_equilibrio,medir_ascensos |
| premiosIndividuales | engine2.js:1523 | temporada/finDeTemporada.js | 0 | — | Object | viva (mono+es) — fase por familia | — |
| fijarObjetivos | engine2.js:1539 | temporada/finDeTemporada.js | 1 | — | Math,Object | viva (mono+es) — fase por familia | — |
| evaluarDirectivas | engine2.js:1551 | temporada/finDeTemporada.js | 2 | noticias | Object | viva (mono+es) — fase por familia | — |
| gruposDeNivel | engine2.js:1572 | temporada/finDeTemporada.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| reequilibrarLigas | engine2.js:1577 | temporada/reequilibrarLigas.js | 3 | — | Math,Object | viva (mono+es) — fase por familia | — |
| evolucionMedia | engine2.js:1720 | temporada/reequilibrarLigas.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| iniciarTemporada | engine2.js:1737 | temporada/iniciarTemporada.js | 8 | _mediaEstrellas,calendarios,dia,jornadas,noticias,ofertasRecibidas,plan,resultados,resultadosPlayoff,supercopaPendiente,tablas,transferencias,_mediaEstrellas | Math,Object | viva (mono+es) — fase por familia | — |
| nuevaPartida | engine2.js:1782 | temporada/iniciarTemporada.js | 10 | clubUsuario,clubes,dificultad,jugadores,noticias,ofertasRecibidas,temporada,transferencias,_cid,_pid,_tid,CONT | Math,Object | viva (mono+es) — fase por familia | test_motor,test_subbuteo,test_auditoria,test_prensa,test_rumores,auditoria_subbuteo,auditoria_equilibrio,calibrar_motor,medir_auditoria,medir_desgaste,medir_ascensos,diag_e5 |
| sustituirPorInventado | engine2.js:1863 | temporada/generarMundo.js | 2 | — | Math | viva (mono+es) — fase por familia | — |
| ponerTransferible | engine2.js:1884 | temporada/iniciarTemporada.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| renovarJugador | engine2.js:1890 | fichajes/renovar.js | 4 | — | — | viva (mono+es) — fase por familia | test_motor |
| promoverCanteranoUsuario | engine2.js:1913 | cantera/promocion.js | 2 | c.cantera | — | viva (mono+es) — fase por familia | — |
| promoverCanterano | engine2.js:1937 | cantera/promocion.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| liberarCanterano | engine2.js:1952 | cantera/promocion.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| validarEstado | engine2.js:1961 | temporada/validarEstado.js | 3 | _avisos | Object | viva (mono+es) — fase por familia | test_motor,test_auditoria,auditoria_equilibrio |
| validarEstadoSubsistemas | engine2.js:2016 | temporada/validarEstado.js | 0 | — | Array,Object | viva (mono+es) — fase por familia | — |
| diasAdaptacionPosicion | engine2.js:2127 | temporada/validarEstado.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| entrenamientoDiario | engine2.js:2139 | temporada/entrenamientos.js | 4 | noticias,_diasPos,j.posicionesAlt | Math | viva (mono+es) — fase por familia | test_motor |
| recalcularMediaBase | engine2.js:2172 | cantera/evolucion.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| asignarEntreno | engine2.js:2178 | temporada/entrenamientos.js | 1 | — | Math | viva (mono+es) — fase por familia | test_motor |
| asignarEntrenoPosicion | engine2.js:2188 | temporada/entrenamientos.js | 1 | _diasPos | Object | viva (mono+es) — fase por familia | — |
| costeRecuperarCedido | engine2.js:2206 | fichajes/traspasos.js | 0 | — | Math | viva (mono+es) — fase por familia | test_motor |
| recuperarCedido | engine2.js:2217 | fichajes/traspasos.js | 4 | j.cedidoA | — | viva (mono+es) — fase por familia | test_motor |
| listarCedibles | engine2.js:2241 | fichajes/traspasos.js | 1 | — | Object | viva (mono+es) — fase por familia | test_motor |
| pedirCesion | engine2.js:2266 | fichajes/traspasos.js | 6 | transferencias,j.clubId | Math | viva (mono+es) — fase por familia | test_motor |
| subirAlPrimerEquipo | engine2.js:2350 | cantera/promocion.js | 1 | — | Math | viva (mono+es) — fase por familia | test_motor |
| bajarAlFilial | engine2.js:2365 | cantera/promocion.js | 1 | j.delFilial | — | viva (mono+es) — fase por familia | test_motor |
| fijarEnPrimerEquipo | engine2.js:2381 | cantera/promocion.js | 0 | j.delFilial | — | viva (mono+es) — fase por familia | test_motor |
| minDesdeUltimoPartido | engine2.js:2393 | core/consultas.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| evaluarConfianzaMensual | engine2.js:2401 | temporada/validarEstado.js | 2 | noticias | Object | viva (mono+es) — fase por familia | — |
| arranque | motor v4.1 / es-app:None | interfaz/eventosInterfaz.js | 7 | UI.pestana,localStorage | localStorage | nueva v4.1/andamio — vive solo en es/ | — |
| infoAndamio | motor v4.1 / es-app:None | app/iniciarAplicacion.js | 0 | — | Object | nueva v4.1/andamio — vive solo en es/ | — |
| tamanoLibres | motor v4.1 / es-datos:None | datos/libresReales.js | 0 | — | — | nueva v4.1/andamio — vive solo en es/ | — |
| fuerzaEqMotor | motor_partido.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| iaSustituciones | motor_partido.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | medir_auditoria |
| jugadorMasCercano | motor_partido.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| rolJugadorMotor | motor_partido.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| rolPosicion | motor_partido.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| sortearLesionesDelMinuto | motor_partido.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| zonaDeY | motor_partido.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| sortearArbitro | motor_partido.js:26 | motor/contextoPartido.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| ejecutarPenalti | motor_partido.js:38 | motor/balonParado.js | 2 | — | Math | viva (mono+es) — fase por familia | — |
| attrsMotor | motor_partido.js:67 | motor/contextoPartido.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| factorEstado | motor_partido.js:89 | motor/contextoPartido.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| factorEstadoC | motor_partido.js:101 | motor/contextoPartido.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| crearJugadorMotorBase | motor_partido.js:124 | motor/contextoPartido.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| feActual | motor_partido.js:143 | motor/contextoPartido.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| refrescarFe | motor_partido.js:148 | motor/contextoPartido.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| rollLesion | motor_partido.js:153 | motor/sustituciones.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| equipoMotor | motor_partido.js:161 | motor/contextoPartido.js | 7 | _yaLesionados | — | viva (mono+es) — fase por familia | test_subbuteo,test_auditoria |
| aplicarCambio | motor_partido.js:213 | motor/sustituciones.js | 2 | _usado | Math | viva (mono+es) — fase por familia | — |
| mismoPuesto | motor_partido.js:230 | motor/sustituciones.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| elegirEntrante | motor_partido.js:231 | motor/sustituciones.js | 4 | — | — | viva (mono+es) — fase por familia | — |
| cambioPorLesion | motor_partido.js:247 | motor/sustituciones.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| ventanaCambios | motor_partido.js:252 | motor/sustituciones.js | 4 | _sinRelevo | — | viva (mono+es) — fase por familia | — |
| esPosicionCompatible | motor_partido.js:278 | motor/probabilidades.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| dist | motor_partido.js:284 | motor/geometria.js | 0 | — | Math | viva (mono+es) — fase por familia | auditoria_subbuteo |
| q | motor_partido.js:285 | motor/geometria.js | 0 | — | — | viva (mono+es) — fase por familia | test_prensa,auditoria_subbuteo |
| presionEn | motor_partido.js:289 | motor/geometria.js | 2 | — | Math | viva (mono+es) — fase por familia | — |
| probPase | motor_partido.js:315 | motor/probabilidades.js | 3 | — | — | viva (mono+es) — fase por familia | — |
| probRegate | motor_partido.js:323 | motor/probabilidades.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| xgDisparo | motor_partido.js:330 | motor/probabilidades.js | 3 | — | Math | viva (mono+es) — fase por familia | — |
| probParada | motor_partido.js:353 | motor/probabilidades.js | 2 | — | — | viva (mono+es) — fase por familia | calibrar_motor |
| lerpV | motor_partido.js:369 | motor/geometria.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| limitarCampo | motor_partido.js:370 | motor/geometria.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| avanceRol | motor_partido.js:374 | motor/movimientos.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| destinoAtacante | motor_partido.js:392 | motor/movimientos.js | 6 | — | Math | viva (mono+es) — fase por familia | — |
| destinoDefensor | motor_partido.js:451 | motor/movimientos.js | 4 | — | — | viva (mono+es) — fase por familia | — |
| moverJugadores | motor_partido.js:478 | motor/movimientos.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| voltearMarco | motor_partido.js:495 | motor/movimientos.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| jugadorMasCercanoExcepto | motor_partido.js:502 | motor/geometria.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| lineaPaseBloqueada | motor_partido.js:514 | motor/movimientos.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| elegirReceptor | motor_partido.js:526 | motor/movimientos.js | 5 | — | — | viva (mono+es) — fase por familia | — |
| segAccion | motor_partido.js:564 | motor/balonParado.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| muertoTras | motor_partido.js:567 | motor/balonParado.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| elegirPonderado | motor_partido.js:582 | motor/movimientos.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| mejorLanzador | motor_partido.js:588 | motor/balonParado.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| lanzadorPenalti | motor_partido.js:595 | motor/balonParado.js | 2 | — | Math | viva (mono+es) — fase por familia | — |
| elegirTirador | motor_partido.js:605 | motor/balonParado.js | 4 | — | Math | viva (mono+es) — fase por familia | — |
| elegirRematador | motor_partido.js:617 | motor/resolverAcciones.js | 2 | — | Math | viva (mono+es) — fase por familia | — |
| elegirCulpable | motor_partido.js:622 | motor/resolverAcciones.js | 3 | — | — | viva (mono+es) — fase por familia | — |
| expulsar | motor_partido.js:633 | motor/resolverAcciones.js | 2 | — | Object | viva (mono+es) — fase por familia | — |
| tarjetaPorFalta | motor_partido.js:653 | motor/resolverAcciones.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| resolverFalta | motor_partido.js:670 | motor/resolverAcciones.js | 10 | — | Math | viva (mono+es) — fase por familia | — |
| ejecutarCorner | motor_partido.js:706 | motor/balonParado.js | 2 | — | Math | viva (mono+es) — fase por familia | — |
| balonParado | motor_partido.js:713 | motor/balonParado.js | 8 | _contraataque | Math | viva (mono+es) — fase por familia | — |
| regatear | motor_partido.js:737 | motor/resolverAcciones.js | 1 | — | Math | viva (mono+es) — fase por familia | test_motor,auditoria_subbuteo |
| disparar | motor_partido.js:757 | motor/resolverAcciones.js | 6 | — | Math | viva (mono+es) — fase por familia | test_auditoria,calibrar_motor |
| rematadorAereo | motor_partido.js:803 | motor/resolverAcciones.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| centrar | motor_partido.js:806 | motor/resolverAcciones.js | 9 | — | Math | viva (mono+es) — fase por familia | test_auditoria,medir_auditoria |
| simularPosesion | motor_partido.js:833 | motor/simularPosesion.js | 16 | _anterior,_contraataque | Math | viva (mono+es) — fase por familia | test_auditoria,medir_auditoria |
| desgaste | motor_partido.js:960 | motor/sustituciones.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| gestionLesiones | motor_partido.js:971 | motor/sustituciones.js | 3 | pl.lesionado | — | viva (mono+es) — fase por familia | — |
| simularPartidoAcciones | motor_partido.js:984 | motor/simularPartido.js | 12 | _rival | Math,globalThis | viva (mono+es) — fase por familia | test_motor,test_subbuteo,test_auditoria,auditoria_subbuteo,calibrar_motor,medir_auditoria,medir_desgaste,diag_e5 |
| resumenStats | motor_partido.js:1063 | motor/simularPartido.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| notasDelPartido | motor_partido.js:1077 | motor/simularPartido.js | 2 | — | Math | viva (mono+es) — fase por familia | test_motor |
| precioSolicitado | negociacion.js:23 | fichajes/negociar.js | 1 | — | — | viva (mono+es) — fase por familia | test_auditoria,test_rumores |
| flexibilidadVendedor | negociacion.js:36 | fichajes/negociar.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| sueldoPide | negociacion.js:46 | fichajes/negociar.js | 2 | negociaciones | — | viva (mono+es) — fase por familia | test_motor,test_rumores |
| negDe | negociacion.js:60 | fichajes/negociar.js | 0 | negociaciones | — | viva (mono+es) — fase por familia | — |
| negEnCooldown | negociacion.js:68 | fichajes/negociar.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| diasCooldown | negociacion.js:72 | fichajes/negociar.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| negociarConClub | negociacion.js:80 | fichajes/negociar.js | 11 | ofertasRecibidas | Math | viva (mono+es) — fase por familia | — |
| negociarContratoJugador | negociacion.js:137 | fichajes/negociar.js | 7 | negociaciones,neg.rondasJug,neg.sueldoPide | Math | viva (mono+es) — fase por familia | test_motor |
| negociarLibre | negociacion.js:182 | fichajes/negociar.js | 6 | neg.sueldoPide | Math | viva (mono+es) — fase por familia | — |
| iaOfertasCesiones | negociacion.js:217 | fichajes/cesiones.js | 5 | ofertasRecibidas | Math,Object | viva (mono+es) — fase por familia | — |
| aceptarOfertaCesion | negociacion.js:243 | fichajes/cesiones.js | 3 | transferencias | Math | viva (mono+es) — fase por familia | — |
| cederJugadorNegociado | negociacion.js:289 | fichajes/cesiones.js | 6 | transferencias | Math | viva (mono+es) — fase por familia | — |
| prensaInit | prensa.js:60 | prensa/periodistas.js | 0 | prensa | Math | viva (mono+es) — fase por familia | test_prensa |
| medioDe | prensa.js:92 | prensa/periodistas.js | 0 | — | — | viva (mono+es) — fase por familia | test_prensa |
| periRegistrar | prensa.js:98 | prensa/periodistas.js | 1 | — | — | viva (mono+es) — fase por familia | test_prensa |
| periEfecto | prensa.js:111 | prensa/periodistas.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| tensionConPrensa | prensa.js:127 | prensa/periodistas.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| relacionTexto | prensa.js:140 | prensa/periodistas.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| prensaTrasPartido | prensa.js:149 | prensa/prensaTrasPartido.js | 5 | noticias,p.cumplida | — | viva (mono+es) — fase por familia | test_prensa |
| verificarDeclaraciones | prensa.js:238 | prensa/noticias.js | 4 | noticias | Object | viva (mono+es) — fase por familia | — |
| prensaFichaje | prensa.js:304 | prensa/noticias.js | 4 | noticias | — | viva (mono+es) — fase por familia | — |
| noticia | prensa.js:324 | prensa/noticias.js | 0 | — | Math,Object | viva (mono+es) — fase por familia | test_prensa |
| generarRuedaPrensa | prensa.js:333 | prensa/ruedasPrensa.js | 4 | — | Math | viva (mono+es) — fase por familia | test_motor,test_prensa |
| responderRueda | prensa.js:453 | prensa/ruedasPrensa.js | 7 | noticias | — | viva (mono+es) — fase por familia | test_motor,test_prensa |
| titularDe | prensa.js:490 | prensa/ruedasPrensa.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| prometerMinutos | prensa.js:514 | prensa/ruedasPrensa.js | 3 | — | — | viva (mono+es) — fase por familia | test_motor,test_prensa |
| prensaLigaDia | prensa.js:530 | prensa/noticias.js | 2 | noticias | Math | viva (mono+es) — fase por familia | — |
| evolucionPeriodistas | prensa.js:560 | prensa/periodistas.js | 6 | noticias,_medio | Math | viva (mono+es) — fase por familia | test_prensa |
| animoAficion | prensa.js:594 | prensa/noticias.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| rumorActivoSobre | rumores.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| rumoresInit | rumores.js:13 | rumores/generarRumores.js | 1 | — | — | viva (mono+es) — fase por familia | test_auditoria,test_rumores |
| fiabilidadPeriodista | rumores.js:21 | rumores/generarRumores.js | 1 | — | — | viva (mono+es) — fase por familia | test_rumores |
| generarRumoresDia | rumores.js:29 | rumores/generarRumores.js | 7 | noticias | Math,Object | viva (mono+es) — fase por familia | test_rumores |
| evolucionarRumores | rumores.js:198 | rumores/evolucionarRumores.js | 4 | noticias | Math | viva (mono+es) — fase por familia | test_auditoria,test_rumores |
| purgarEfectosRumor | rumores.js:279 | rumores/evolucionarRumores.js | 1 | _extraSalario,_precioEndurecido | — | viva (mono+es) — fase por familia | test_auditoria |
| rumorFichajeReal | rumores.js:296 | rumores/evolucionarRumores.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| responderRumor | rumores.js:309 | rumores/responderRumores.js | 5 | noticias,_desmentidoMentira | Math | viva (mono+es) — fase por familia | test_rumores |
| filtrarNegociacion | rumores.js:388 | rumores/responderRumores.js | 8 | noticias,_pujaAbierta | Math | viva (mono+es) — fase por familia | test_auditoria,test_rumores |
| cerrarFiltracion | rumores.js:456 | rumores/responderRumores.js | 3 | _pujaAbierta | — | viva (mono+es) — fase por familia | — |
| rumoresFinTemporada | rumores.js:481 | rumores/responderRumores.js | 1 | _extraSalario,_precioEndurecido | Object | viva (mono+es) — fase por familia | test_rumores |
| rumoresVivos | rumores.js:502 | rumores/evolucionarRumores.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| estadoRumorTxt | rumores.js:505 | rumores/responderRumores.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| fuenteTxt | rumores.js:510 | rumores/responderRumores.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| obtenerHuecosFormacion | tactica.js:117 | futbol/huecosFormacion.js | 0 | — | — | viva (mono+es) — fase por familia | test_subbuteo,auditoria_subbuteo,diag_e5 |
| huecosFormacionValidos | tactica.js:125 | futbol/huecosFormacion.js | 1 | — | Math | viva (mono+es) — fase por familia | test_subbuteo |
| posDeHueco | tactica.js:140 | futbol/huecosFormacion.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| nivelDe | tactica.js:152 | futbol/normalizarTactica.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| normalizarTacticaV3 | tactica.js:157 | futbol/normalizarTactica.js | 0 | — | module | viva (mono+es) — fase por familia | auditoria_subbuteo,medir_auditoria |
| $ | ui.js:None | interfaz/dom.js | 0 | — | — | nueva v4.1/andamio — vive solo en es/ | test_subbuteo,test_auditoria,test_prensa,auditoria_subbuteo,calibrar_motor |
| avanzarHastaPartidoUI | ui.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| el | ui.js:35 | interfaz/dom.js | 0 | — | document | viva (mono+es) — fase por familia | test_motor,test_subbuteo,test_auditoria,test_prensa,test_rumores,auditoria_subbuteo,calibrar_motor,medir_auditoria,medir_desgaste,diag_e5 |
| esc | ui.js:41 | interfaz/dom.js | 0 | — | — | viva (mono+es) — fase por familia | test_motor |
| medCls | ui.js:42 | interfaz/dom.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| estrellasHTML | ui.js:43 | interfaz/dom.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| clubUsuario | ui.js:48 | core/consultas.js | 0 | — | — | viva (mono+es) — fase por familia | test_motor,test_auditoria |
| estClub | ui.js:49 | interfaz/dom.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| contratoTexto | ui.js:51 | interfaz/dom.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| etiquetaCesion | ui.js:61 | interfaz/pantallaPlantilla.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| estadoJugador | ui.js:68 | interfaz/pantallaPlantilla.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| pintarInicio | ui.js:76 | interfaz/pintarInicio.js | 4 | UI.clubSel | Math | viva (mono+es) — fase por familia | — |
| iniciarPartida | ui.js:99 | interfaz/pintarInicio.js | 5 | UI.pestana | — | viva (mono+es) — fase por familia | — |
| pintarMenu | ui.js:122 | interfaz/pintarInicio.js | 3 | UI.pestana | — | viva (mono+es) — fase por familia | — |
| pintarTodo | ui.js:139 | interfaz/pintarTodo.js | 11 | — | Math | viva (mono+es) — fase por familia | — |
| vistaResumen | ui.js:190 | interfaz/pintarTodo.js | 13 | — | Math,document | viva (mono+es) — fase por familia | — |
| abrirPartido | ui.js:277 | interfaz/pantallaPartidos.js | 6 | _visto | window | viva (mono+es) — fase por familia | — |
| vistaPartidos | ui.js:370 | interfaz/pantallaPartidos.js | 8 | UI.calendarioMes | Math,Object,confirm,document | viva (mono+es) — fase por familia | — |
| vistaPlantilla | ui.js:473 | interfaz/pantallaPlantilla.js | 15 | — | Math,Object,document | viva (mono+es) — fase por familia | — |
| moralTxt | ui.js:536 | interfaz/dom.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| pctTxt | ui.js:540 | interfaz/dom.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| formaTxt | ui.js:545 | interfaz/dom.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| tendencia | ui.js:551 | interfaz/dom.js | 0 | — | Math | viva (mono+es) — fase por familia | — |
| energiaTxt | ui.js:558 | interfaz/dom.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| abrirFichaJugador | ui.js:565 | interfaz/pantallaPlantilla.js | 21 | — | Math,Object | viva (mono+es) — fase por familia | — |
| cerrarModal | ui.js:630 | interfaz/dom.js | 1 | — | window | viva (mono+es) — fase por familia | — |
| msgFicha | ui.js:634 | interfaz/pantallaPlantilla.js | 1 | — | — | viva (mono+es) — fase por familia | — |
| toggleTransferible | ui.js:639 | interfaz/handlersDinamicos.js | 4 | — | window | handler window (46 expuestos) | — |
| formRenovar | ui.js:644 | interfaz/handlersDinamicos.js | 5 | — | Math,window | handler window (46 expuestos) | — |
| hacerRenovar | ui.js:655 | interfaz/handlersDinamicos.js | 5 | — | window | handler window (46 expuestos) | — |
| formCeder | ui.js:661 | interfaz/handlersDinamicos.js | 3 | — | window | handler window (46 expuestos) | — |
| hacerCesion | ui.js:669 | interfaz/handlersDinamicos.js | 6 | — | window | handler window (46 expuestos) | — |
| formOferta | ui.js:674 | interfaz/handlersDinamicos.js | 9 | — | Math,window | handler window (46 expuestos) | — |
| hacerOferta | ui.js:698 | interfaz/handlersDinamicos.js | 3 | — | window | handler window (46 expuestos) | — |
| contraoferta | ui.js:705 | interfaz/handlersDinamicos.js | 3 | — | window | handler window (46 expuestos) | — |
| pintarRespuestaOferta | ui.js:713 | interfaz/pantallaOfertas.js | 5 | — | setTimeout | viva (mono+es) — fase por familia | — |
| opcionesLista | ui.js:747 | interfaz/pantallaMercado.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| sincronizarOnceV3 | ui.js:752 | interfaz/eventosInterfaz.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| vistaTactica | ui.js:756 | interfaz/pantallaTactica.js | 20 | _onceGuardado,_onceVista,UI._onceGuardado,_onceVista,selBanquillo,selCampo,tacticaModo | Math,document,setTimeout,window | viva (mono+es) — fase por familia | — |
| guardarTacticaPersonalizada | ui.js:1034 | interfaz/editorTactico.js | 1 | — | window | handler window (46 expuestos) | — |
| toggleEditarTactica | ui.js:1038 | interfaz/editorTactico.js | 1 | — | window | handler window (46 expuestos) | — |
| cargarOnceGuardado | ui.js:1039 | interfaz/editorTactico.js | 4 | — | window | handler window (46 expuestos) | — |
| intercambiar | ui.js:1050 | interfaz/editorTactico.js | 3 | — | — | viva (mono+es) — fase por familia | test_subbuteo |
| entrarAlOnce | ui.js:1060 | interfaz/editorTactico.js | 3 | — | window | viva (mono+es) — fase por familia | — |
| habilitarDrag | ui.js:1075 | interfaz/editorTactico.js | 4 | — | — | viva (mono+es) — fase por familia | — |
| soltarEnCampo | ui.js:1115 | interfaz/editorTactico.js | 4 | — | window | viva (mono+es) — fase por familia | — |
| alertaTactica | ui.js:1138 | interfaz/editorTactico.js | 2 | — | setTimeout | viva (mono+es) — fase por familia | — |
| guardarOnceManual | ui.js:1143 | interfaz/editorTactico.js | 5 | — | window | handler window (46 expuestos) | — |
| borrarOnceManual | ui.js:1151 | interfaz/editorTactico.js | 2 | — | window | handler window (46 expuestos) | — |
| vistaCantera | ui.js:1159 | interfaz/pantallaCantera.js | 13 | — | Math,document | viva (mono+es) — fase por familia | — |
| informeOjeadoresHTML | ui.js:1228 | interfaz/pantallaCantera.js | 2 | — | — | viva (mono+es) — fase por familia | — |
| buscarOjeadores | ui.js:1242 | interfaz/handlersDinamicos.js | 3 | informeOjeador | window | handler window (46 expuestos) | — |
| ficharOjeado | ui.js:1249 | interfaz/handlersDinamicos.js | 3 | — | window | handler window (46 expuestos) | — |
| promover | ui.js:1255 | interfaz/handlersDinamicos.js | 3 | — | window | handler window (46 expuestos) | — |
| subir1erUI | ui.js:1260 | interfaz/handlersDinamicos.js | 4 | — | document,window | handler window (46 expuestos) | — |
| bajarFilialUI | ui.js:1266 | interfaz/handlersDinamicos.js | 4 | — | window | handler window (46 expuestos) | — |
| fijar1erUI | ui.js:1271 | interfaz/handlersDinamicos.js | 4 | — | window | handler window (46 expuestos) | — |
| alerta | ui.js:1276 | interfaz/dom.js | 3 | — | setTimeout | viva (mono+es) — fase por familia | — |
| vistaMercado | ui.js:1284 | interfaz/pantallaMercado.js | 9 | — | document | viva (mono+es) — fase por familia | — |
| renderMercado | ui.js:1336 | interfaz/pantallaMercado.js | 8 | — | Math,Object | viva (mono+es) — fase por familia | — |
| pedirCesionUI | ui.js:1393 | interfaz/handlersDinamicos.js | 3 | — | window | handler window (46 expuestos) | — |
| enviarPedirCesion | ui.js:1410 | interfaz/handlersDinamicos.js | 5 | — | setTimeout,window | handler window (46 expuestos) | — |
| aceptarContraCesion | ui.js:1428 | interfaz/handlersDinamicos.js | 5 | — | setTimeout,window | handler window (46 expuestos) | — |
| mPag | ui.js:1434 | interfaz/handlersDinamicos.js | 1 | — | window | handler window (46 expuestos) | — |
| vistaOfertas | ui.js:1440 | interfaz/pantallaOfertas.js | 7 | — | Math,document | viva (mono+es) — fase por familia | — |
| responder | ui.js:1508 | interfaz/handlersDinamicos.js | 3 | — | window | handler window (46 expuestos) | — |
| responderCesion | ui.js:1513 | interfaz/handlersDinamicos.js | 3 | — | window | handler window (46 expuestos) | — |
| hacerCesionOferta | ui.js:1528 | interfaz/handlersDinamicos.js | 6 | — | window | handler window (46 expuestos) | — |
| rechazarCesion | ui.js:1547 | interfaz/handlersDinamicos.js | 2 | — | window | handler window (46 expuestos) | — |
| vistaFinanzas | ui.js:1555 | interfaz/pantallaFinanzas.js | 9 | — | document | viva (mono+es) — fase por familia | — |
| vistaInstalaciones | ui.js:1598 | interfaz/pantallaFinanzas.js | 7 | — | Array,document | viva (mono+es) — fase por familia | — |
| mejorar | ui.js:1632 | interfaz/handlersDinamicos.js | 3 | — | window | handler window (46 expuestos) | — |
| vistaCompeticiones | ui.js:1639 | interfaz/pantallaPartidos.js | 6 | UI.statComp | Math,Object,document | viva (mono+es) — fase por familia | — |
| vistaCopa | ui.js:1734 | interfaz/pantallaPartidos.js | 4 | — | Math,Object,document | viva (mono+es) — fase por familia | — |
| vistaHistoria | ui.js:1802 | interfaz/pantallaPartidos.js | 4 | — | Object,document | viva (mono+es) — fase por familia | — |
| vistaNoticias | ui.js:1830 | interfaz/pantallaNoticias.js | 4 | — | document | viva (mono+es) — fase por familia | — |
| vistaAjustes | ui.js:1867 | interfaz/pantallaAjustes.js | 5 | localStorage | JSON,Math,document,localStorage,location | viva (mono+es) — fase por familia | — |
| exportarPartida | ui.js:1902 | interfaz/handlersDinamicos.js | 2 | — | Blob,JSON,URL,document,window | handler window (46 expuestos) | — |
| reiniciarPartida | ui.js:1911 | interfaz/handlersDinamicos.js | 1 | localStorage,IDB | confirm,localStorage,location,setTimeout,window | handler window (46 expuestos) | — |
| avanzarDiaUI | ui.js:1934 | interfaz/jugarMiPartido.js | 6 | noticias | — | viva (mono+es) — fase por familia | — |
| finTemporadaUI | ui.js:1964 | interfaz/jugarMiPartido.js | 6 | — | Math,confirm | viva (mono+es) — fase por familia | — |
| idbDB | ui.js:1996 | persistencia/indexedDB.js | 0 | IDB | indexedDB | viva (mono+es) — fase por familia | — |
| guardarPartida | ui.js:2011 | persistencia/guardarPartida.js | 3 | localStorage,IDB | JSON,localStorage,setTimeout | viva (mono+es) — fase por familia | test_auditoria,test_prensa |
| _guardarLS | ui.js:2046 | persistencia/guardarPartida.js | 1 | localStorage | JSON,localStorage | viva (mono+es) — fase por familia | — |
| compactarJGParaGuardado | ui.js:2054 | persistencia/guardarPartida.js | 0 | _compacto | Object | viva (mono+es) — fase por familia | test_auditoria |
| aplicarDatosPartida | ui.js:2104 | persistencia/cargarPartida.js | 3 | _cid,_pid,_tid,CONT | Object | viva (mono+es) — fase por familia | — |
| migrarEsquema2 | ui.js:2120 | persistencia/migrarPartida.js | 1 | prensa,_extraSalario,_precioEndurecido | Object | viva (mono+es) — fase por familia | test_auditoria |
| cargarPartida | ui.js:2129 | persistencia/cargarPartida.js | 1 | localStorage | JSON,localStorage | viva (mono+es) — fase por familia | — |
| cargarPartidaIDB | ui.js:2141 | persistencia/cargarPartida.js | 2 | IDB | JSON | viva (mono+es) — fase por familia | — |
| rehidratarJugador | ui.js:2168 | persistencia/cargarPartida.js | 2 | j.attrs | Math,Object | viva (mono+es) — fase por familia | test_auditoria |
| migrarPartidaV2 | ui.js:2194 | persistencia/migrarPartida.js | 7 | _grlBase,c.entrenador,c.filialId,j.confianza,j.moralPct,j.ritmoComp | Math,Object | viva (mono+es) — fase por familia | — |
| iniciarEventos | ui.js:2225 | interfaz/eventosInterfaz.js | 11 | UI.pestana,localStorage | document,localStorage | viva (mono+es) — fase por familia | — |
| vistaEntrenamientos | ui.js:2258 | interfaz/pantallaEntrenamientos.js | 14 | — | Object,document | viva (mono+es) — fase por familia | — |
| accionesExtraFicha | ui.js:2350 | interfaz/pantallaPlantilla.js | 3 | — | — | viva (mono+es) — fase por familia | — |
| recuperarCedidoUI | ui.js:2374 | interfaz/handlersDinamicos.js | 5 | — | window | handler window (46 expuestos) | — |
| devolverCedidoUI | ui.js:2379 | interfaz/handlersDinamicos.js | 5 | j.cedidoDe | setTimeout,window | handler window (46 expuestos) | — |
| abrirReplay | ui.js:2400 | interfaz/replay.js | 7 | _visto | Math,document,setTimeout,window | viva (mono+es) — fase por familia | — |
| jugarMiPartidoUI | ui.js:2609 | interfaz/jugarMiPartido.js | 7 | — | — | viva (mono+es) — fase por familia | — |
| jugarMiPartidoPendiente | ui.js:2631 | interfaz/jugarMiPartido.js | 4 | — | — | viva (mono+es) — fase por familia | — |
| abrirModalPartidoJugado | ui.js:2647 | interfaz/jugarMiPartido.js | 4 | — | — | viva (mono+es) — fase por familia | — |
| verSimulacionPartido | ui.js:2661 | interfaz/jugarMiPartido.js | 3 | — | window | handler window (46 expuestos) | — |
| verResultadoDirecto | ui.js:2665 | interfaz/jugarMiPartido.js | 2 | — | window | handler window (46 expuestos) | — |
| miPartidoHoyPendiente | ui.js:2674 | interfaz/jugarMiPartido.js | 1 | — | Math | viva (mono+es) — fase por familia | — |
| habilitarOrden | ui.js:2706 | interfaz/pantallaPlantilla.js | 0 | _ord | — | viva (mono+es) — fase por familia | — |
| vistaVestuario | ui.js:2743 | interfaz/pantallaVestuario.js | 12 | — | Math,document | viva (mono+es) — fase por familia | — |
| nombrePersonalidad | ui.js:2801 | interfaz/pantallaVestuario.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| hablarCon | ui.js:2805 | interfaz/handlersDinamicos.js | 5 | — | Math,window | handler window (46 expuestos) | — |
| hacerConversacion | ui.js:2819 | interfaz/handlersDinamicos.js | 4 | — | window | handler window (46 expuestos) | — |
| cerrarContrato | ui.js:2826 | interfaz/handlersDinamicos.js | 5 | — | setTimeout,window | handler window (46 expuestos) | — |
| abandonarFichaje | ui.js:2835 | interfaz/handlersDinamicos.js | 2 | negociaciones | window | handler window (46 expuestos) | — |
| vistaPrensa | ui.js:2848 | interfaz/pantallaPrensa.js | 13 | _rueda,_ruedaId,_ruedaResp,UI._rueda,_ruedaId,_ruedaResp | Math,document | viva (mono+es) — fase por familia | — |
| responderPrensa | ui.js:2990 | interfaz/handlersDinamicos.js | 4 | — | window | handler window (46 expuestos) | — |
| diaActual | ui.js:3006 | interfaz/dom.js | 0 | — | — | viva (mono+es) — fase por familia | — |
| responderRumorUI | ui.js:3010 | interfaz/handlersDinamicos.js | 2 | — | window | handler window (46 expuestos) | — |
| verHistorialPeriodista | ui.js:3017 | interfaz/handlersDinamicos.js | 3 | UI.modal | Math,window | handler window (46 expuestos) | — |
| pintarModal | ui.js:3059 | interfaz/dom.js | 0 | — | document | viva (mono+es) — fase por familia | — |
| comprobarPromesas | vestuario_mundo.js:None | — (histórica: no se migra) | 0 | — | — | histórica (eliminada pre-v4.1; no existe; no se migra) | — |
| asignarEntrenoAtributo | vestuario_mundo.js:77 | mundo/vestuario.js | 0 | _diasMismoFoco | — | viva (mono+es) — fase por familia | test_motor |
| entrenoAtributoDiario | vestuario_mundo.js:92 | mundo/vestuario.js | 4 | _diasMismoFoco | Math | viva (mono+es) — fase por familia | — |
| liderazgo | vestuario_mundo.js:124 | mundo/vestuario.js | 2 | — | Math | viva (mono+es) — fase por familia | test_motor |
| elegirCapitanes | vestuario_mundo.js:149 | mundo/vestuario.js | 1 | — | — | viva (mono+es) — fase por familia | test_motor |
| animoVestuario | vestuario_mundo.js:157 | mundo/vestuario.js | 2 | — | Math | viva (mono+es) — fase por familia | test_motor |
| descontentos | vestuario_mundo.js:174 | mundo/vestuario.js | 1 | — | Math | viva (mono+es) — fase por familia | test_motor |
| conversar | vestuario_mundo.js:193 | mundo/conversar.js | 4 | _conversoDia,_promesaMinutos | Math | viva (mono+es) — fase por familia | test_motor |
| nuevoEntrenador | vestuario_mundo.js:236 | mundo/entrenadores.js | 3 | — | Math | viva (mono+es) — fase por familia | — |
| asignarEntrenadoresMundo | vestuario_mundo.js:247 | mundo/entrenadores.js | 1 | c.entrenador | Object | viva (mono+es) — fase por familia | — |
| efectoEntrenador | vestuario_mundo.js:253 | mundo/entrenadores.js | 4 | — | Math,Object | viva (mono+es) — fase por familia | — |
| destitucionesIA | vestuario_mundo.js:280 | mundo/entrenadores.js | 1 | noticias,c.entrenador | Math,Object | viva (mono+es) — fase por familia | — |
| const ANCHURAS | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const APELLIDOS | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const ARBITROS | motor_partido.js | motor/constantesMotor.js | 0 | — | — | constante | — |
| const ATRIBUTOS_ENTRENO | vestuario_mundo.js | mundo/vestuario.js | 0 | — | — | constante | — |
| const CALIB | motor_partido.js | motor/constantesMotor.js | 0 | — | — | constante | — |
| const COMPETICIONES | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const COPA_FASES | engine2.js | temporada/copa.js | 0 | — | — | constante | — |
| const DIAS_ANIO | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const DIAS_TEMPORADA | engine2.js | core/constantes.js | 0 | — | — | constante | — |
| const EFECTOS_PERSONALIDAD | prensa.js | prensa/periodistas.js | 0 | — | — | constante | — |
| const ENTRENAMIENTOS | engine2.js | temporada/validarEstado.js | 0 | — | — | constante | — |
| const EQUIPOS_POR_COMP | data_real.js | datos/equiposPorComp.js | 0 | — | — | constante | — |
| const ESTILOS_JUEGO | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const FOCOS_ENTRENO | engine2.js | temporada/validarEstado.js | 0 | — | — | constante | — |
| const FORMACIONES | engine2.js | temporada/planificarTemporada.js | 0 | — | — | constante | — |
| const FORMACIONES_DATA | tactica.js | futbol/formaciones.js | 0 | — | — | constante | — |
| const INSTALACIONES_DEF | engine2.js | economia/instalaciones.js | 0 | — | — | constante | — |
| const JG | engine.js | core/estadoGlobal.js | 0 | — | — | constante | — |
| const LA_LIGA | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const LIBRES_2026 | libres_reales.js | datos/libresReales.js | 0 | — | — | constante | — |
| const LINEAS_DEF | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const MENTALIDADES | engine2.js | temporada/validarEstado.js | 0 | — | — | constante | — |
| const MENTALIDADES_V3 | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const NIVEL_TXT | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const NOMBRES | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const NOMBRES_ENTRENADORES | vestuario_mundo.js | mundo/entrenadores.js | 0 | — | — | constante | — |
| const ORDEN_POS | ui.js | interfaz/pantallaPlantilla.js | 0 | — | — | constante | — |
| const PALETA | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const PERIODISTAS | prensa.js | prensa/periodistas.js | 0 | — | — | constante | — |
| const PERSONALIDADES | desarrollo.js | core/jugadoresComunes.js | 0 | — | — | constante | — |
| const PESOS_MEDIA | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const PESTANAS | ui.js | interfaz/pintarInicio.js | 0 | — | — | constante | — |
| const PLANTILLAS_L1 | plantillas27.js | datos/plantillasL1.js | 0 | — | — | constante | — |
| const PLANTILLAS_L2 | plantillas27.js | datos/plantillasL2.js | 0 | — | — | constante | — |
| const PLANTILLAS_R1 | plantillas_r1r2.js | datos/plantillasR1.js | 0 | — | — | constante | — |
| const PLANTILLAS_R2 | plantillas_r1r2.js | datos/plantillasR2.js | 0 | — | — | constante | — |
| const PLANTILLA_BARCA_ATLETIC | plantillas27.js | datos/plantillasL1.js | 0 | — | — | constante | — |
| const POSICIONES | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const POS_AFIN | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const POS_LINEA | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const POS_NOMBRE | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const PRESIONES | engine2.js | temporada/validarEstado.js | 0 | — | — | constante | — |
| const PRESIONES_V3 | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const PRIMERA_RFEF_G1 | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const PRIMERA_RFEF_G2 | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const RITMOS | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const ROLES_TACTICOS | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const ROL_AFIN | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const ROL_POS | tactica.js | futbol/constantesTacticas.js | 0 | — | — | constante | — |
| const SCHEMA_V | ui.js | persistencia/guardarPartida.js | 0 | — | — | constante | — |
| const SEGUNDA_DIV | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const SEGUNDA_RFEF_G1 | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const SEGUNDA_RFEF_G2 | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const SEGUNDA_RFEF_G3 | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const SEGUNDA_RFEF_G4 | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const SEGUNDA_RFEF_G5 | data_real.js | datos/competiciones.js | 0 | — | — | constante | — |
| const TIPOS_CONVERSACION | vestuario_mundo.js | mundo/vestuario.js | 0 | — | — | constante | — |
| const TIPOS_LESION | engine.js | core/constantes.js | 0 | — | — | constante | — |
| const UI | ui.js | interfaz/pintarInicio.js | 0 | — | — | constante | — |
| const ZONA | motor_partido.js | motor/constantesMotor.js | 0 | — | — | constante | — |
| const _arbitro | motor_partido.js | motor/constantesMotor.js | 0 | — | — | constante | — |
| const _cacheFactor | motor_partido.js | motor/constantesMotor.js | 0 | — | — | constante | — |
| const _idb | ui.js | persistencia/indexedDB.js | 0 | — | — | constante | — |
| const _mco | motor_partido.js | motor/constantesMotor.js | 0 | — | — | constante | — |
| const _pid | engine.js | ⚠ sin destino | 0 | — | — | constante | — |
| const _ultimoPasador | motor_partido.js | motor/constantesMotor.js | 0 | — | — | constante | — |
| const dragJid | ui.js | interfaz/editorTactico.js | 0 | — | — | constante | — |
