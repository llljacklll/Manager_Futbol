// FASES 3-5 — engine2.js (5/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 5/19 de temporada: evolución diaria de jugadores, finanzas diarias (sueldos, tienda, TV) y registro de movimientos.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - eventosDiariosJugadores: rutina diaria por jugador: lesiones, recuperación, contratos, entrenamientos y evolución.
//   - aplicarEntrenamiento: progresión diaria de mediaBase para jóvenes según ritmo de entrenamiento.
//   - registrarMovimiento: apunta un ingreso/gasto en finanzas del club (poda a 800 movimientos).
//   - masaSalarialAnual: suma de sueldos de la plantilla propia (cedidos fuera excluidos).
//   - finanzasDiarias: sueldos, mantenimiento, generales, comercial y tienda (1/365 diario).
//   - ingresosTiendaDia: ingreso diario de tienda según aforo, estrellas, nivel y racha.
//   - ingresosTV: ingreso anual de TV estimado por nivel y fuerza.
//   - calcularPresupuestoSalarial: presupuesto salarial anual desde TV+comercial+taquilla (×0.6).
//   - margenSalarial: presupuesto salarial menos masa actual.
import { evolucionAtributosDiaria, indicadoresLesionDiaria, indicadoresSinJugar, recuperarEnergia } from "../cantera/index.js";
import { entrenoAtributoDiario } from "../mundo/index.js";
import { DIAS_ANIO, JG, clamp, minDesdeUltimoPartido } from "../core/index.js";
import { entrenamientoDiario } from "./entrenamientoYCesiones.js"
import { estrellasRelativas } from "../futbol/index.js";;
;

function eventosDiariosJugadores() {
  // jugadores que jugaron hoy ya perdieron energía en el partido
  for (const j of Object.values(JG.jugadores)) {
    // v2.1: guardar el valor de AYER para pintar tendencias (▲▼)
    j._ayerEnergia = j.energia;
    j._ayerForma = j.forma != null ? j.forma : null;
    // lesiones: contar días; v2.1 indicadores completos
    if (j.lesionDias > 0) {
      j.lesionDias--;
      indicadoresLesionDiaria(j);
      if (j.lesionDias === 0) {
        j.lesionTipo = null;
        j.energia = clamp(j.energia, 55, 100);
        j._altaHoy = true;
      }
    } else if (minDesdeUltimoPartido(j) > 10) {
      // sano y sin jugar: pierde ritmo poco a poco (v2.1)
      indicadoresSinJugar(j);
    }
    // v2.1: recuperación de energía según edad, físico, médico, entreno
    const club = j.clubId != null ? JG.clubes[j.clubId] : null;
    if (j.lesionDias === 0 && !j._altaHoy) {
      recuperarEnergia(j, club);
    } else if (j._altaHoy) {
      delete j._altaHoy;
    } else {
      j.energia = clamp(j.energia + 1.0, 0, 100);
    }
    // contratos en días
    if (j.clubId != null && j.contrato > 0) j.contrato--;
    // entrenamiento diario de jóvenes (progresión de media)
    if (club && j.lesionDias === 0 && j.edad <= 23 && j.clubId === club.id) {
      aplicarEntrenamiento(j, club);
    }
    // v1.4: foco de entrenamiento individual (todos los jugadores del club)
    if (club && j.lesionDias === 0 && j.clubId === club.id && j.entreno) {
      entrenamientoDiario(j, club);
    }
    // v2.1: evolución/declive de atributos con curvas de edad
    if (club && j.lesionDias === 0 && j.clubId === club.id) {
      evolucionAtributosDiaria(j, club);
    }
    // v2.2: entrenamiento de atributo concreto (decrecientes)
    if (club && j.lesionDias === 0 && j.clubId === club.id && j.entrenoAtributo) {
      entrenoAtributoDiario(j, club);
    }
  }
}

function aplicarEntrenamiento(j, club) {
  const margen = j.potencial - j.mediaBase;
  if (margen <= 0) return;
  let ritmo = j.edad <= 19 ? 0.010 : j.edad <= 21 ? 0.008 : 0.005;
  const modo = club.entrenamiento;
  if (modo === "intenso") ritmo *= 1.25;
  else if (modo === "suave") ritmo *= 0.7;
  ritmo *= 1 + (club.instalaciones.ciudadDeportiva.nivel - 1) * 0.03;
  if (j.minutos > 900) ritmo *= 1.3;
  else if (j.minutos < 180) ritmo *= 0.6;
  if (Math.random() < ritmo) {
    j.mediaBase = clamp(j.mediaBase + 1, 40, Math.max(40, j.potencial));
  }
}

// ---------- sanciones: aplicar tras cada partido del club ----------

// ============================================================
// FINANZAS DIARIAS (conceptos nombrados, feedback usuario)
// ============================================================

function registrarMovimiento(club, concepto, importe, categoria, esNombre) {
  club.dinero = +(club.dinero + importe).toFixed(3);
  club.finanzas.detalle.push({ concepto, importe: +importe.toFixed(3), dia: JG.dia, temporada: JG.temporada });
  if (categoria) {
    club.finanzas.porConcepto[categoria] = +((club.finanzas.porConcepto[categoria] || 0) + importe).toFixed(3);
  }
  if (club.finanzas.detalle.length > 800) club.finanzas.detalle.splice(0, 400);
}

function masaSalarialAnual(club) {
  // sueldos de jugadores que juegan aquí (propios no cedidos + cedidos que llegan
  // pagan el 100% el club receptor; los cedidos fuera no computan)
  return club.plantilla.reduce((s, id) => {
    const j = JG.jugadores[id];
    if (!j) return s;
    if (j.cedidoA != null) return s;         // cedido fuera: no cuenta aquí
    return s + j.sueldo;
  }, 0);
}

function finanzasDiarias(club) {
  const d = 1 / DIAS_ANIO;
  // soporte vital: clubes IA sin caja no pagan sueldos completos (defensa
  // contra espirales de deuda); el usuario sí (su gestión, su riesgo)
  const factorPago = (!club.esUsuario && club.dinero < -5) ? 0.4 : 1;
  // 1) sueldos
  const sueldos = masaSalarialAnual(club) * d * factorPago;
  registrarMovimiento(club, "Sueldos de plantilla", -sueldos, "sueldos");
  // 2) mantenimiento y gastos generales: proporcionales a los ingresos del
  // club (≈8% de los ingresos anuales estimados, ajustado por instalaciones)
  const ingresosAnuales = Math.max(1, club.presupuestoSalarial / 0.6);
  const nivelInstalaciones = Object.values(club.instalaciones).reduce((s, i) => s + i.nivel, 0) + club.estadio.nivel;
  const mantenimiento = ingresosAnuales * 0.05 * (1 + nivelInstalaciones * 0.015) * d;
  const generales = ingresosAnuales * 0.03 * d;
  registrarMovimiento(club, "Mantenimiento de estadio e instalaciones", -mantenimiento, "mantenimiento");
  registrarMovimiento(club, "Gastos generales del club", -generales, "generales");
  // 3) ingresos comerciales (dependen del marketing)
  const baseComercial = [0, 0.9, 0.3, 0.09, 0.028, 0.012][club.nivel] || 0.01;
  const factorMarketing = 1 + (club.instalaciones.marketing.nivel - 1) * 0.09;
  registrarMovimiento(club, "Ingresos comerciales y patrocinios", baseComercial * factorMarketing * d * 38, "comercial");
  // 4) tienda oficial
  registrarMovimiento(club, "Tienda oficial", ingresosTiendaDia(club), "tienda");
}

function ingresosTiendaDia(club) {
  const aficionados = club.estadio.aforo / 1000;
  const estrellas = estrellasRelativas(club);
  const nivelTienda = club.instalaciones.tienda.nivel;
  const racha = club.plantilla.length
    ? club.plantilla.reduce((s, id) => s + (JG.jugadores[id] ? (JG.jugadores[id].forma || 50) : 50), 0) / club.plantilla.length / 100 : 0.5;
  const superestrellas = club.plantilla.filter(id => JG.jugadores[id] && JG.jugadores[id].mediaBase >= 85 && JG.jugadores[id].cedidoA == null).length;
  const ventasDia = aficionados * 0.00035 * nivelTienda * (1 + estrellas * 0.35) * (1 + superestrellas * 0.18) * (0.8 + racha * 0.4);
  return +ventasDia.toFixed(4);
}

function ingresosTV(club) {
  const base = { 1: [40, 160], 2: [6, 20], 3: [0.3, 1.0], 4: [0.08, 0.3], 5: [0.05, 0.2] }[club.nivel];
  if (!base) return 0;
  const t = clamp((club.fuerza - 55) / 35, 0, 1);
  return +(base[0] + (base[1] - base[0]) * Math.pow(t, 1.3)).toFixed(2);
}

function calcularPresupuestoSalarial(club) {
  // ingresos anuales estimados del club:
  //  · TV: tabla por nivel (L1 40-160M€, L2 6-20, R1 0.3-1, R2 0.08-0.3)
  //  · comercial base por nivel
  //  · taquilla: ~19 partidos en casa × aforo × ocupación 70% × precio medio
  const tv = ingresosTV(club);
  const comercialAnual = [0, 34, 11, 3.4, 1.1, 0.45][club.nivel] * (1 + (club.instalaciones.marketing.nivel - 1) * 0.09);
  const precioMedio = [0, 45, 28, 15, 9, 6][club.nivel] || 8;      // € por partido
  const taquillaAnual = club.estadio.aforo * 0.7 * precioMedio * 19 / 1e6;  // M€
  return +Math.max(0.5, (tv + comercialAnual + taquillaAnual) * 0.6).toFixed(2);
}

function margenSalarial(club) {
  return +(club.presupuestoSalarial - masaSalarialAnual(club)).toFixed(2);
}

// ============================================================
// OBRAS DE INSTALACIONES (con días de construcción)
// ============================================================

const INSTALACIONES_DEF = {
  estadio: { nombre: "Estadio", icono: "🏟️", desc: "+5.000 localidades por nivel: más taquilla y tienda", costeBase: 12, crecimiento: 1.75, max: 10, diasBase: 90 },
  cantera: { nombre: "Cantera", icono: "🎓", desc: "Más y mejores canteranos con mayor potencial", costeBase: 8, crecimiento: 1.7, max: 10, diasBase: 60 },
  ciudadDeportiva: { nombre: "Ciudad deportiva", icono: "🏢", desc: "Mejor progresión de jóvenes y recuperación de energía", costeBase: 9, crecimiento: 1.7, max: 10, diasBase: 75 },
  tienda: { nombre: "Tienda oficial", icono: "🛒", desc: "Más ingresos por merchandising", costeBase: 3, crecimiento: 1.6, max: 10, diasBase: 30 },
  marketing: { nombre: "Marketing", icono: "📣", desc: "Más ingresos comerciales y patrocinios", costeBase: 6, crecimiento: 1.65, max: 10, diasBase: 45 },
  medico: { nombre: "Servicio médico", icono: "🏥", desc: "Menos lesiones y recuperación más rápida", costeBase: 5, crecimiento: 1.65, max: 10, diasBase: 45 },
};

export { INSTALACIONES_DEF, aplicarEntrenamiento, calcularPresupuestoSalarial, eventosDiariosJugadores, finanzasDiarias, ingresosTV, ingresosTiendaDia, margenSalarial, masaSalarialAnual, registrarMovimiento };
