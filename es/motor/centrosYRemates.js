// FASES 3-5 — motor_partido.js (6/8). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 6/8 del motor: resolución del disparo (bloqueo/fuera/parada/gol con VAR) y centros al área.
// Procede del monolítico motor_partido.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - disparar: dispara: bloqueo→córner, fuera, parada→córner, VAR (7%) o gol con asistente.
//   - rematadorAereo: alias de elegirRematador sin exclusión.
//   - centrar: centro desde banda: remate del destinatario, córner o despeje.
import { CALIB } from "./arbitrajeYBaseJugador.js";
import { q } from "./equiposYCambios.js";
import { lerpV, presionEn, probParada, xgDisparo } from "./probabilidadesYModeloXG.js";
import { PESO_TIRO_ROL, _ultimoPasador, elegirPonderado, jugadorMasCercanoExcepto } from "./movimientoYSeleccionAcciones.js";
import { ejecutarCorner, elegirRematador } from "./faltasTarjetasYCorners.js";
import { clamp, rnd } from "../core/index.js";

function disparar(eqAtk, eqDef, disparador, balon, min, sucesos, marcador, esCasa, opts) {
  opts = opts || {};
  const presion = presionEn(eqDef, disparador.x, disparador.y);
  const cabeceo = opts.cabeceo != null ? opts.cabeceo : Math.random() < 0.14;
  const xgBruto = opts.xgFijo != null ? opts.xgFijo : xgDisparo(disparador.x, disparador.y, presion, disparador, cabeceo, eqDef);
  disparador.disparos++; eqAtk.disparos++;
  const por = eqDef.jug.find(pl => pl.rol === "por");
  const pParada = por ? probParada(por, xgBruto) : 0;
  const pAPuerta = clamp((CALIB.aPuertaBase + xgBruto * CALIB.aPuertaXg) * CALIB.convXg, 0.22, 0.80);
  const xg = clamp(pAPuerta * (1 - pParada), 0.004, 0.70);
  disparador.xg += xg; eqAtk.xg += xg;
  const tipoTxt = opts.tipo || (cabeceo ? "cabeceo" : "disparo");
  if (Math.random() >= pAPuerta) {
    if (!cabeceo && Math.random() < CALIB.pBloqueo) {
      const blk = jugadorMasCercanoExcepto(eqDef, disparador.x, disparador.y, "por");
      if (blk) { blk.bloqueos++; blk.notaBase += 0.04; }
      eqDef.bloqueados++;
      sucesos.push({ t: "disparo_bloqueado", min, x: disparador.x, y: disparador.y, jug: disparador.id, jug2: blk ? blk.id : null, eq: eqAtk.club.id, xg: +xg.toFixed(3) });
      if ((opts.prof || 0) < 2 && Math.random() < CALIB.pCornerBloqueo) return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, (opts.prof || 0) + 1);
      return { cambio: true, motivo: "bloqueado" };
    }
    sucesos.push({ t: "disparo_fuera", min, x: disparador.x, y: disparador.y, jug: disparador.id, eq: eqAtk.club.id, xg: +xg.toFixed(3), tipo: tipoTxt });
    return { cambio: true, motivo: "disparo_fuera" };
  }
  disparador.disparosPuerta++; eqAtk.disparosPuerta++;
  if (por && Math.random() < pParada) {
    por.paradas++; eqDef.paradas++;
    por.notaBase += 0.10 + xg * 0.4;
    sucesos.push({ t: "parada", min, x: disparador.x, y: disparador.y, jug: por.id, jug2: disparador.id, eq: eqDef.club.id, xg: +xg.toFixed(3) });
    if ((opts.prof || 0) < 2 && Math.random() < CALIB.pCornerParada) return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, (opts.prof || 0) + 1);
    return { cambio: true, motivo: "parada" };
  }
  // GOL — el VAR puede anularlo por fuera de juego (~7%)
  if (Math.random() < 0.07) {
    sucesos.push({ t: "gol_anulado", min, x: disparador.x, y: disparador.y, jug: disparador.id, eq: eqAtk.club.id, det: "fuera de juego (VAR)" });
    return { cambio: true, motivo: "gol_anulado" };
  }
  disparador.goles++;
  disparador.notaBase += 1.1;
  if (esCasa) marcador.gC++; else marcador.gF++;
  const asistente = _ultimoPasador.get(disparador.id);
  if (asistente && asistente !== disparador) { asistente.asist++; asistente.notaBase += 0.55; }
  if (por) por.notaBase -= 0.15;
  sucesos.push({ t: "gol", min, x: disparador.x, y: disparador.y, jug: disparador.id, asist: asistente && asistente !== disparador ? asistente.id : null, eq: eqAtk.club.id, xg: +xg.toFixed(3), tipo: tipoTxt });
  return { cambio: true, motivo: "gol" };
}

function rematadorAereo(eqAtk) { return elegirRematador(eqAtk, null); }

// ---------- centro ----------

function centrar(eqAtk, eqDef, centrador, balon, min, sucesos, marcador, esCasa) {
  centrador.centros++; eqAtk.centros++;
  const qc = q(centrador.attrs, centrador.fe, "centro") / 97;
  const rematador = elegirPonderado(eqAtk.jug.filter(pl => pl.rol !== "por" && pl !== centrador),
    pl => Math.pow(Math.max(1, pl.y) / 60, 1) * Math.pow(q(pl.attrs, pl.fe, "aerial") / 55, 1.5) * Math.pow(PESO_TIRO_ROL[pl.rol] || 0.3, 0.8));
  if (!rematador) return { cambio: false, motivo: "sin_rematador" };
  const pLlega = clamp(0.58 + qc * 0.3 - presionEn(eqDef, rematador.x, rematador.y) * 0.2, 0.22, 0.86);
  if (Math.random() < pLlega) {
    const objX = clamp(rematador.x + rnd(-3, 3), 35, 65), objY = clamp(rematador.y + 6, 88, 97);
    rematador.x = lerpV(rematador.x, objX, 0.55);
    rematador.y = lerpV(rematador.y, objY, Math.min(0.6, 14 / Math.max(6, objY - rematador.y)));
    _ultimoPasador.set(rematador.id, centrador);
    return disparar(eqAtk, eqDef, rematador, balon, min, sucesos, marcador, esCasa, {});
  } else if (Math.random() < 0.34) {
    return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, 0);
  }
  const despejador = jugadorMasCercanoExcepto(eqDef, rematador.x, rematador.y, "por");
  if (despejador) {
    despejador.despejes++; despejador.notaBase += 0.03;
    sucesos.push({ t: "despeje", min, x: rematador.x, y: rematador.y, jug: despejador.id, eq: eqDef.club.id });
    balon.x = despejador.x; balon.y = Math.max(8, despejador.y - 22);
  }
  return { cambio: true, motivo: "despeje" };
}

// ---------- UNA JUGADA (cadena de acciones hasta que acaba la posesión) ----------
// Devuelve { cambio, motivo, seg (tiempo con balón), muerto (balón parado) }

export { centrar, disparar, rematadorAereo };
