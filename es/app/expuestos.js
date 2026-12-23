// FASE 6 — puente globalThis de los handlers onclick inline (diseño 1C.1).
// Generado por tools/generadores/gen_fase6_ui.js desde la lista REAL de window.* de
// ui.js (46 handlers). ÚNICO sitio autorizado de escritura al
// global (condición A del auditor: el módulo ES es la fuente; el global es
// referencia para los onclick="..." de los template strings de la UI).
// v15: cabecera de documentación
// Puente globalThis de los 46 handlers onclick inline de la UI más API de persistencia/render (única escritura autorizada al global).
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
"use strict";

import { abandonarFichaje, abrirFichaJugador, abrirPartido, abrirReplay, aceptarContraCesion, bajarFilialUI, borrarOnceManual, buscarOjeadores, cargarOnceGuardado, cerrarContrato, cerrarModal, contraoferta, devolverCedidoUI, enviarPedirCesion, exportarPartida, ficharOjeado, fijar1erUI, formCeder, formOferta, formRenovar, guardarOnceManual, guardarTacticaPersonalizada, hablarCon, hacerCesion, hacerCesionOferta, hacerConversacion, hacerOferta, hacerRenovar, jugarMiPartidoUI, mPag, mejorar, pedirCesionUI, promover, rechazarCesion, recuperarCedidoUI, reiniciarPartida, responder, responderCesion, responderPrensa, responderRumorUI, subir1erUI, toggleEditarTactica, toggleTransferible, verHistorialPeriodista, verResultadoDirecto, verSimulacionPartido } from "../interfaz/index.js";

globalThis.abandonarFichaje = abandonarFichaje;
globalThis.abrirFichaJugador = abrirFichaJugador;
globalThis.abrirPartido = abrirPartido;
globalThis.abrirReplay = abrirReplay;
globalThis.aceptarContraCesion = aceptarContraCesion;
globalThis.bajarFilialUI = bajarFilialUI;
globalThis.borrarOnceManual = borrarOnceManual;
globalThis.buscarOjeadores = buscarOjeadores;
globalThis.cargarOnceGuardado = cargarOnceGuardado;
globalThis.cerrarContrato = cerrarContrato;
globalThis.cerrarModal = cerrarModal;
globalThis.contraoferta = contraoferta;
globalThis.devolverCedidoUI = devolverCedidoUI;
globalThis.enviarPedirCesion = enviarPedirCesion;
globalThis.exportarPartida = exportarPartida;
globalThis.ficharOjeado = ficharOjeado;
globalThis.fijar1erUI = fijar1erUI;
globalThis.formCeder = formCeder;
globalThis.formOferta = formOferta;
globalThis.formRenovar = formRenovar;
globalThis.guardarOnceManual = guardarOnceManual;
globalThis.guardarTacticaPersonalizada = guardarTacticaPersonalizada;
globalThis.hablarCon = hablarCon;
globalThis.hacerCesion = hacerCesion;
globalThis.hacerCesionOferta = hacerCesionOferta;
globalThis.hacerConversacion = hacerConversacion;
globalThis.hacerOferta = hacerOferta;
globalThis.hacerRenovar = hacerRenovar;
globalThis.jugarMiPartidoUI = jugarMiPartidoUI;
globalThis.mPag = mPag;
globalThis.mejorar = mejorar;
globalThis.pedirCesionUI = pedirCesionUI;
globalThis.promover = promover;
globalThis.rechazarCesion = rechazarCesion;
globalThis.recuperarCedidoUI = recuperarCedidoUI;
globalThis.reiniciarPartida = reiniciarPartida;
globalThis.responder = responder;
globalThis.responderCesion = responderCesion;
globalThis.responderPrensa = responderPrensa;
globalThis.responderRumorUI = responderRumorUI;
globalThis.subir1erUI = subir1erUI;
globalThis.toggleEditarTactica = toggleEditarTactica;
globalThis.toggleTransferible = toggleTransferible;
globalThis.verHistorialPeriodista = verHistorialPeriodista;
globalThis.verResultadoDirecto = verResultadoDirecto;
globalThis.verSimulacionPartido = verSimulacionPartido;

export const EXPUESTOS = Object.freeze(["abandonarFichaje", "abrirFichaJugador", "abrirPartido", "abrirReplay", "aceptarContraCesion", "bajarFilialUI", "borrarOnceManual", "buscarOjeadores", "cargarOnceGuardado", "cerrarContrato", "cerrarModal", "contraoferta", "devolverCedidoUI", "enviarPedirCesion", "exportarPartida", "ficharOjeado", "fijar1erUI", "formCeder", "formOferta", "formRenovar", "guardarOnceManual", "guardarTacticaPersonalizada", "hablarCon", "hacerCesion", "hacerCesionOferta", "hacerConversacion", "hacerOferta", "hacerRenovar", "jugarMiPartidoUI", "mPag", "mejorar", "pedirCesionUI", "promover", "rechazarCesion", "recuperarCedidoUI", "reiniciarPartida", "responder", "responderCesion", "responderPrensa", "responderRumorUI", "subir1erUI", "toggleEditarTactica", "toggleTransferible", "verHistorialPeriodista", "verResultadoDirecto", "verSimulacionPartido"]);

// P8-006: API de persistencia y utilidades de arranque en el puente (el
// juego real las tiene como globales por concatenación; el mundo modular
// las publica aquí — único sitio autorizado de escritura al global).
import { guardarPartida, cargarPartida, cargarPartidaIDB, aplicarDatosPartida } from "../interfaz/index.js";
// funciones de render/navegación (necesarias para interacción y verificación):
import { pintarTodo, pintarMenu, UI } from "../interfaz/index.js"
import { clubUsuario } from "../core/index.js";;
globalThis.pintarTodo = pintarTodo;
globalThis.pintarMenu = pintarMenu;
globalThis.clubUsuario = clubUsuario;
globalThis.UI = UI;   // P8-004: estado de UI accesible para verificación y consola
globalThis.guardarPartida = guardarPartida;
globalThis.cargarPartida = cargarPartida;
globalThis.cargarPartidaIDB = cargarPartidaIDB;
globalThis.aplicarDatosPartida = aplicarDatosPartida;
