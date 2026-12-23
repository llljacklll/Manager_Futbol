// FASES 3-5 — motor_partido.js (5/8). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 5/8 del motor: faltas, tarjetas/expulsiones, penaltis, golpes francos y córners con remate.
// Procede del monolítico motor_partido.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - elegirRematador: rematador aéreo para córner (aerial^3, bonus DFC/atacantes).
//   - elegirCulpable: defensor que comete falta (cercanía, rol defensivo, competitivo).
//   - expulsar: roja directa/doble: saca al jugador y resuelve portería.
//   - tarjetaPorFalta: sortea amarilla/roja según árbitro, zona, localía y antecedentes.
//   - resolverFalta: falta: tarjeta, penalti en área, golpe franco directo o centrado.
//   - ejecutarCorner: córner con lanzador y remate/despeje/segunda jugada.
//   - balonParado: remate de balón parado (cabeceo 80%), despeje y posible contraataque.
//   - regatear: resuelve regate: ok, robo o falta sobre el portador.
import { ARBITRO, CALIB, ejecutarPenalti } from "./arbitrajeYBaseJugador.js";
import { aplicarCambio, dist, q } from "./equiposYCambios.js";
import { lerpV, probRegate } from "./probabilidadesYModeloXG.js";
import { CAB_ATAQUE, _ultimoPasador, elegirPonderado, lanzadorPenalti, mejorLanzador, muertoTras } from "./movimientoYSeleccionAcciones.js";
import { disparar } from "./centrosYRemates.js";
import { clamp, mediaEfectiva, rnd } from "../core/index.js";

function elegirRematador(eq, excl) {
  const c = eq.jug.filter(pl => pl.rol !== "por" && pl !== excl);
  if (!c.length) return null;
  return elegirPonderado(c, pl => Math.pow(q(pl.attrs, pl.fe, "aerial") / 55, 3) * (["dfc", "dfcLib"].includes(pl.rol) ? 1.15 : CAB_ATAQUE.includes(pl.rol) ? 1.25 : 0.8));
}

function elegirCulpable(eqDef, portador) {
  const c = eqDef.jug.filter(pl => pl.rol !== "por")
    .map(pl => ({ pl, d: dist(pl.x, pl.y, portador.x, portador.y) })).sort((a, b) => a.d - b.d).slice(0, 3);
  if (!c.length) return null;
  return elegirPonderado(c, o => (1 / (3 + o.d)) *
    (["dfc", "dfcLib", "mcd", "ld", "li"].includes(o.pl.rol) ? 1.3 : 1) *
    (o.pl.personalidad === "competitivo" ? 1.25 : 1) *
    (1.3 - q(o.pl.attrs, o.pl.fe, "entrada") / 150)).pl;
}

// ---------- tarjetas y expulsiones (v4: DENTRO del partido) ----------

function expulsar(eq, pl, min, sucesos, doble) {
  pl.roja = true; pl.rojaDoble = !!doble; pl.minSale = min;
  const ix = eq.jug.indexOf(pl);
  if (ix >= 0) eq.jug.splice(ix, 1);
  eq.retirados.push(pl); eq.rojas++;
  sucesos.push({ t: "roja", min, x: pl.x, y: pl.y, jug: pl.id, eq: eq.club.id, doble: !!doble });
  if (pl.rol === "por" && eq.jug.length) {
    // portero expulsado: entra el suplente (sacando a un jugador de campo) o improvisa un central
    const ent = eq.banquillo.find(s => !s._usado && s.j.pos === "POR");
    const sac = eq.jug.slice().sort((a, b) => mediaEfectiva(a.j) - mediaEfectiva(b.j))[0];
    if (ent && eq.cambiosHechos < eq.maxCambios && sac) {
      aplicarCambio(eq, sac, ent, min, sucesos, "portero expulsado");
      ent.rol = "por"; ent.posBase = { x: 50, y: 5 }; ent.x = 50; ent.y = 5;
    } else {
      const raro = eq.jug.filter(p => ["dfc", "dfcLib"].includes(p.rol))[0] || sac;
      raro.rol = "por"; raro.posBase = { x: 50, y: 5 };
      raro.attrs = Object.assign({}, raro.attrs, { reflejos: 38, colocacion: 38 });
    }
  }
}

function tarjetaPorFalta(eqDef, culpable, portador, min, sucesos) {
  const arb = ARBITRO.actual || { amarilla: 1 };
  let pAm = CALIB.pAmarilla * arb.amarilla;
  if (portador.y > 70) pAm *= 1.45;                 // falta táctica / ocasión
  if (eqDef.local) pAm *= 0.92;
  if (culpable.personalidad === "competitivo") pAm *= 1.15;
  if (culpable.amarillas) pAm *= 0.40;     // con amarilla, el jugador se frena y el árbitro es más permisivo
  const pRoja = (portador.y > 80 ? 0.005 : 0.0004) * arb.amarilla;
  if (Math.random() < pRoja) { expulsar(eqDef, culpable, min, sucesos, false); return; }
  if (Math.random() < pAm) {
    culpable.amarillas++; eqDef.amarillas++;
    sucesos.push({ t: "amarilla", min, x: portador.x, y: portador.y, jug: culpable.id, eq: eqDef.club.id });
    if (culpable.amarillas >= 2) expulsar(eqDef, culpable, min, sucesos, true);
  }
}

// ---------- falta, golpe franco y penalti ----------

function resolverFalta(eqAtk, eqDef, portador, culpable, min, sucesos, marcador, esCasa, balon) {
  const arb = ARBITRO.actual || { penal: 1 };
  if (!culpable) return { cambio: true, motivo: "robo", seg: 3, muerto: 0 };
  culpable.faltas++; eqDef.faltas++; portador.faltasRec++; eqAtk.faltasRec++;
  const enArea = portador.y > 85 && Math.abs(portador.x - 50) < 22;
  sucesos.push({ t: "falta", min, x: portador.x, y: portador.y, jug: culpable.id, jug2: portador.id, eq: eqDef.club.id });
  tarjetaPorFalta(eqDef, culpable, portador, min, sucesos);
  if (enArea && Math.random() < 0.80 * arb.penal) {
    const lanz = lanzadorPenalti(eqAtk) || portador;
    sucesos.push({ t: "penalti", min, x: 50, y: 92, jug: lanz.id, jug2: culpable.id, jug3: portador.id, eq: eqAtk.club.id });
    ejecutarPenalti(eqAtk, eqDef, lanz, min, sucesos, marcador, esCasa);
    return { cambio: true, motivo: "penalti", seg: 5, muerto: muertoTras("penalti") };
  }
  // golpe franco: conserva el balón el equipo que sufre la falta
  balon.x = portador.x; balon.y = portador.y;
  const d = dist(portador.x, portador.y, 50, 100);
  if (d < 34 && Math.abs(portador.x - 50) < 30) {
    const lanz = mejorLanzador(eqAtk);
    if (lanz) {
      if (d > 15 && d < 30 && Math.random() < 0.48) {
        const qd = q(lanz.attrs, lanz.fe, "definicion") / 97;
        const xgF = clamp((0.135 - d * 0.0028) * (0.62 + qd * 0.75), 0.025, 0.15);
        lanz.x = portador.x; lanz.y = portador.y;
        const r = disparar(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, { xgFijo: xgF, cabeceo: false, tipo: "falta" });
        return { cambio: r.cambio, motivo: r.motivo, seg: 5, muerto: muertoTras("falta") };
      }
      if (Math.random() < 0.55) {
        const r = balonParado(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, "falta", 0);
        return { cambio: r.cambio, motivo: r.motivo, seg: 6, muerto: muertoTras("falta") };
      }
    }
  }
  return { cambio: false, motivo: "falta_a_favor", seg: 3, muerto: muertoTras("falta") };
}

// ---------- balón parado: córner / falta lateral al área ----------

function ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, prof) {
  eqAtk.corners++;
  const lanz = mejorLanzador(eqAtk);
  sucesos.push({ t: "corner", min, x: Math.random() < 0.5 ? 3 : 97, y: 97, jug: lanz ? lanz.id : null, eq: eqAtk.club.id });
  if (!lanz) return { cambio: true, motivo: "corner" };
  return balonParado(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, "corner", prof || 0);
}

function balonParado(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, tipo, prof) {
  const qc = q(lanz.attrs, lanz.fe, "centro") / 97;
  const pRemate = clamp(CALIB.pRemateCorner + (qc - 0.7) * 0.5, 0.08, 0.34);
  if (Math.random() < pRemate) {
    const rem = elegirRematador(eqAtk, lanz);
    if (rem) {
      rem.x = lerpV(rem.x, clamp(50 + rnd(-8, 8), 38, 62), 0.6);
      rem.y = lerpV(rem.y, rnd(89, 96), 0.7);
      _ultimoPasador.set(rem.id, lanz);
      return disparar(eqAtk, eqDef, rem, balon, min, sucesos, marcador, esCasa, { cabeceo: Math.random() < 0.8, prof: (prof || 0) + 1 });
    }
  }
  const desp = elegirPonderado(eqDef.jug.filter(pl => pl.rol !== "por"), pl => Math.pow(q(pl.attrs, pl.fe, "aerial") / 55, 2));
  if (desp) {
    desp.despejes++; desp.notaBase += 0.03;
    sucesos.push({ t: "despeje", min, x: 50, y: 90, jug: desp.id, eq: eqDef.club.id });
    balon.x = desp.x; balon.y = Math.max(8, desp.y - 20);
    if (Math.random() < 0.22) eqDef._contraataque = true;
  }
  if ((prof || 0) < 2 && Math.random() < 0.10) return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, (prof || 0) + 1);
  return { cambio: true, motivo: "despeje" };
}

// ---------- regate ----------

function regatear(eqAtk, eqDef, portador, defensor, min, sucesos) {
  portador.regatesTotal++; eqAtk.regatesTotal++;
  const p = probRegate(portador, defensor);
  if (Math.random() < p) {
    portador.regatesOk++; eqAtk.regatesOk++;
    portador.notaBase += 0.05;
    return "ok";
  }
  defensor.entradas++; eqDef.entradas++;
  defensor.notaBase += 0.04;
  portador.balonesPerdidos++;
  if (Math.random() < 0.20 * (ARBITRO.actual ? ARBITRO.actual.falta : 1) * (eqDef.local ? 0.92 : 1.04)) return "falta";
  sucesos.push({ t: "robo", min, x: portador.x, y: portador.y, jug: defensor.id, jug2: portador.id, eq: eqDef.club.id });
  return "robo";
}

// ---------- disparo ----------
// v4: devuelve SIEMPRE un resultado (antes podía devolver undefined si no
// había portero y rompía el bucle); admite xG fijo (golpe franco), cabeceo
// forzado y disparos bloqueados con córner posterior.

export { balonParado, ejecutarCorner, elegirCulpable, elegirRematador, expulsar, regatear, resolverFalta, tarjetaPorFalta };
