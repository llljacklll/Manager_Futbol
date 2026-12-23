// FASE 6 — punto de entrada del entorno modular experimental: TODO el juego
// en módulos ES (datos 1B+2, lógica 3-5, interfaz 6). Publica los puentes
// globalThis (expuestos.js: 46 handlers onclick) y arranca la aplicación.
//
// El juego REAL (HTML autocontenido) sigue cargando los monolíticos: la
// paridad funcional es la prueba de equivalencia entre ambos mundos.
// Nunca ambos en la misma página (aislamiento, condición A del auditor).
// v15: cabecera de documentación
// Punto de entrada modular: publica puentes globalThis de solo lectura (familias ES y funciones clave) y ejecuta arranque().
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
"use strict";

export * from "./expuestos.js";
import { arranque } from "./arranque.js";
import { CONT, JG, clasificacion } from "../core/index.js";
import { COMPETICIONES, LIBRES_2026 } from "../datos/index.js";
import { alineacion, obtenerHuecosFormacion } from "../futbol/index.js";
import { FORMACIONES } from "../temporada/index.js";
import { nuevaPartida, avanzarDia } from "../temporada/index.js";
import { simularPartidoAcciones } from "../motor/index.js";
import * as datos from "../datos/index.js";
import * as futbol from "../futbol/index.js";
import * as motor from "../motor/index.js";
import * as cantera from "../cantera/index.js";
import * as mundo from "../mundo/index.js";
import * as fichajes from "../fichajes/index.js";
import * as prensa from "../prensa/index.js";
import * as rumores from "../rumores/index.js";
import * as core from "../core/index.js";
import * as temporada from "../temporada/index.js";
import * as interfaz from "../interfaz/index.js";

// puentes globalThis de solo lectura (para legacy y consola)
globalThis.ES_FAMILIAS = { datos, futbol, motor, cantera, mundo, fichajes, prensa, rumores, core, temporada, interfaz };
globalThis.JG = JG;
globalThis.CONT = CONT;
globalThis.COMPETICIONES = COMPETICIONES;
globalThis.LIBRES_2026 = LIBRES_2026;
globalThis.FORMACIONES = FORMACIONES;
globalThis.obtenerHuecosFormacion = obtenerHuecosFormacion;
globalThis.nuevaPartida = nuevaPartida;
globalThis.avanzarDia = avanzarDia;
globalThis.alineacion = alineacion;
globalThis.simularPartidoAcciones = simularPartidoAcciones;
globalThis.clasificacion = clasificacion;

// arranque (IIFE de ui.js → función explícita)
arranque();

export const FASE = {
  fase: "6",
  fecha: "2026-12-20",
  descripcion: "juego completo en módulos ES: datos+lógica+interfaz+persistencia+app. Paridad funcional verificada.",
};
export function infoAndamio() { return Object.freeze({ ...FASE }); }
