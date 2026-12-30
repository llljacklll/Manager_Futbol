      errores.push("Jugador " + j.nombre + ": clubId " + j.clubId + " ≠ plantilla " + enPlantillas[j.id]);
    }
  }
  for (const c of Object.values(JG.clubes)) {
    if (c.soloGestion) continue;   // clubes de fondo (canteras externas, filiales inventados): no se simulan
    if (c.plantilla.length < 13) errores.push(c.nombre + ": plantilla con solo " + c.plantilla.length + " jugadores");
    const alin = alineacion(c);
    if (alin.once.length !== 11) errores.push(c.nombre + ": alineación con " + alin.once.length + " jugadores");
  }
  const muestra = JG.resultados.slice(-30);
  for (const r of muestra) {
    const gc = r.eventos.filter(e => e.tipo === "gol" && e.esCasa).length;
    const gf = r.eventos.filter(e => e.tipo === "gol" && !e.esCasa).length;
    if (gc !== r.gC || gf !== r.gF) errores.push("Partido " + r.id + ": " + r.gC + "-" + r.gF + " ≠ goles " + gc + "-" + gf);
  }
  const meta = { L1: 20, L2: 22, R1G1: 20, R1G2: 20, R2G1: 18, R2G2: 18, R2G3: 18, R2G4: 18, R2G5: 18 };
  for (const k in meta) {
    const n = Object.values(JG.clubes).filter(c => c.comp === k && !c.soloGestion).length;
    if (n !== meta[k]) errores.push(k + ": " + n + " equipos (esperados " + meta[k] + ")");
  }
  for (const fil of Object.values(JG.clubes)) {
    if (!fil.filialDe) continue;
    const padre = Object.values(JG.clubes).find(p => p.nombre === fil.filialDe);
    if (!padre) continue;
    if (padre.nivel === 4 && fil.nivel === 4) {
      if (fil.comp === padre.comp) errores.push("Filial " + fil.nombre + " en el MISMO grupo que " + padre.nombre);
    } else if (fil.nivel <= padre.nivel) {
      errores.push("Filial " + fil.nombre + " (nivel " + fil.nivel + ") no está por debajo de " + padre.nombre + " (nivel " + padre.nivel + ")");
    }
  }
  for (const c of Object.values(JG.clubes)) {
    if (c.dinero < -50) errores.push(c.nombre + ": deuda extrema " + fmtM(c.dinero));
  }
  // ---- v2.8 AUD-005: verificación por subsistemas ----
  // (los problemas críticos van a errores[]; los cosméticos a avisos)
  validarEstadoSubsistemas(errores, validarEstado._avisos, enPlantillas);
  return errores;
}
// v2.8 AUD-005: checks por subsistema. errores = bloqueantes, avisos = revisar.
function validarEstadoSubsistemas(errores, avisos, enPlantillas) {
  // 1) contratos: sin números absurdos
  let sinContrato = 0;
  for (const j of Object.values(JG.jugadores)) {
    const enPlantillaActiva = enPlantillas[j.id] != null && !JG.clubes[enPlantillas[j.id]].soloGestion;
    if (enPlantillaActiva) {
      // -1 = cantera latente sin debutar (válido); null/negativo otro/6+ años = error
      if (j.contrato == null || j.contrato < -1 || j.contrato > DIAS_ANIO * 6) {
        errores.push("Jugador " + j.nombre + ": contrato inválido (" + j.contrato + ")");
      }
      if (j.contrato === 0) sinContrato++;
    }
    // los sub-16 solo existen en cantera (válido); 46+ sería dato corrupto
    if (j.edad == null || j.edad < 12 || j.edad > 45) avisos.push("Jugador " + j.nombre + ": edad sospechosa (" + j.edad + ")");
    if (j.mediaBase == null || j.mediaBase < 30 || j.mediaBase > 99) avisos.push("Jugador " + j.nombre + ": media fuera de rango (" + j.mediaBase + ")");
  }
  if (sinContrato > 5) avisos.push(sinContrato + " jugadores con plantilla activa con contrato a 0");
  // 2) cesiones: coherencia cedidoA/cedidoDe
  for (const j of Object.values(JG.jugadores)) {
    if (typeof j.cedidoA === "number" && j.cedidoA > 0) {
      const destino = JG.clubes[j.cedidoA];
      if (!destino) errores.push("Cesión de " + j.nombre + ": club destino inexistente");
      else if (!destino.plantilla.includes(j.id)) errores.push("Cesión de " + j.nombre + ": no está en la plantilla de " + destino.nombre);
    }
    if (typeof j.cedidoDe === "number" && j.cedidoDe > 0) {
      const dueño = JG.clubes[j.cedidoDe];
      if (!dueño) errores.push("Cesión de " + j.nombre + ": dueño inexistente");
      else if (dueño.plantilla.includes(j.id)) avisos.push(j.nombre + ": sigue en plantilla de su dueño " + dueño.nombre + " estando cedido");
    }
  }
  // 3) rumores: referencias y estados coherentes (v2.8)
  if (JG.prensa && Array.isArray(JG.prensa.rumores)) {
    for (const r of JG.prensa.rumores) {
      if (r.jugadorId != null && !JG.jugadores[r.jugadorId]) {
        errores.push("Rumor " + r.id + ": jugador inexistente (" + r.jugadorId + ")");
      }
      if (r.clubId != null && !JG.clubes[r.clubId]) avisos.push("Rumor " + r.id + ": club inexistente (" + r.clubId + ")");
      if (r.credibilidad == null || r.credibilidad < 0 || r.credibilidad > 100) errores.push("Rumor " + r.id + ": credibilidad fuera de rango");
      // nota: r.dia es el día DENTRO de la temporada del rumor; tras
      // finDeTemporada los rumores históricos pueden tener dia > JG.dia
      // (solo aplica a vivos de la temporada actual)
      const estaVivo = !["confirmado","desmentido","caducado","cerrado","reconciliado"].includes(r.estado);
      if (r.dia == null || (estaVivo && r.temporada === JG.temporada && r.dia > JG.dia)) {
        errores.push("Rumor " + r.id + ": fecha futura (" + r.dia + " > " + JG.dia + ")");
      }
    }
    // sin efectos económicos de rumores cerrados (regla de oro v2.8)
    const vivosJug = new Set(JG.prensa.rumores.filter(r => !["confirmado","desmentido","caducado","cerrado","reconciliado"].includes(r.estado)).map(r => r.jugadorId));
    for (const j of Object.values(JG.jugadores)) {
      if ((j._precioEndurecido != null || j._extraSalario != null) && !vivosJug.has(j.id)) {
        errores.push("Jugador " + j.nombre + ": efectos de rumor activos sin rumor vivo");
      }
    }
  }
  // 4) calendario: jornadas jugadas dentro de rango
  for (const comp of COMPETICIONES) {
    const jugadas = JG.jornadas[comp.id] || 0;
    if (jugadas > comp.jornadas) errores.push(comp.id + ": " + jugadas + " jornadas jugadas de " + comp.jornadas);
    const plan = JG.plan[comp.id];
    if (plan && plan.some(d => d == null || d <= 0 || d > DIAS_TEMPORADA)) {
      avisos.push(comp.id + ": día de jornada fuera de rango");
    }
  }
  // 5) estadísticas de jugadores: coherencia básica con partidos
  for (const j of Object.values(JG.jugadores)) {
    if (j.goles < 0 || j.asist < 0 || j.minutos < 0 || j.pj < 0) {
      errores.push("Jugador " + j.nombre + ": estadísticas negativas");
    }
    if (j.pj > 0 && j.minutos === 0 && j.clubId === JG.clubUsuario) {
      avisos.push(j.nombre + ": " + j.pj + " partidos con 0 minutos");
    }
  }
  // 6) IDs: sin duplicados (el generador global es compartido)
  const vistos = new Set();
  for (const j of Object.values(JG.jugadores)) {
    if (vistos.has(j.id)) errores.push("ID de jugador duplicado: " + j.id);
    vistos.add(j.id);
  }
  // 7) prensa: periodistas con confianza/relación en rango
  if (JG.prensa && JG.prensa.periodistas) {
    for (const [pid, per] of Object.entries(JG.prensa.periodistas)) {
      if (per.con != null && (per.con < 0 || per.con > 100)) errores.push("Periodista " + pid + ": confianza fuera de rango (" + per.con + ")");
    }
  }
}
// (v3.3 migración ES) validarEstado._avisos se inicializa DENTRO de la
// función (línea de reset); la asignación top-level redundante se retiró
// porque los módulos ES no permiten escribir imports en top-level.

// ============================================================
// v1.4 — ENTRENAMIENTOS INDIVIDUALES
// Cada jugador tiene un foco de entrenamiento:
//   fisico | tecnico | defensivo | ofensivo | forma | recuperacion | ninguno
// Los focos de cualidad suben atributos despacio (con techo en el potencial),
// "forma" sube la forma (0-100%), "recuperacion" recupera energía extra.
// El entrenamiento consume energía salvo "recuperacion", que la repone.
// ============================================================
const FOCOS_ENTRENO = [
  { id: "ninguno", nombre: "Normal", desc: "Sin foco especial: reparto equilibrado", energia: 0 },
  { id: "fisico", nombre: "Físico", desc: "Mejora ritmo y físico", attrs: ["ritmo", "fisico"], energia: -1.2 },
  { id: "tecnico", nombre: "Técnico", desc: "Mejora pase y regate", attrs: ["pase", "regate"], energia: -1.0 },
  { id: "defensivo", nombre: "Defensivo", desc: "Mejora defensa", attrs: ["defensa"], energia: -1.0 },
  { id: "ofensivo", nombre: "Ofensivo", desc: "Mejora tiro", attrs: ["tiro"], energia: -1.2 },
  { id: "forma", nombre: "Puesta a punto", desc: "Sube el estado de forma", attrs: [], energia: -0.8, forma: +1.5 },
  { id: "recuperacion", nombre: "Recuperación", desc: "Recupera energía extra", attrs: [], energia: +2.5 },
  // v3.2 (feedback usuario): reentrenar una posición secundaria/afín
  { id: "posicion", nombre: "Posición", desc: "Adapta al jugador a una nueva posición (tiempo según cercanía)", attrs: [], energia: -1.0 },
];
// días de adaptación necesarios para reentrenar una posición: depende de
// la CERCANÍA (misma banda/línea rápido; cambio de línea mucho más lento),
// de la polivalencia actual y de la edad (jóvenes se adaptan antes)
function diasAdaptacionPosicion(j, posObjetivo) {
  if (posObjetivo === j.pos) return 0;
  if ((j.posicionesAlt || []).includes(posObjetivo)) return 0;   // ya la domina
  const dl = Math.abs(POS_LINEA[j.pos] - POS_LINEA[posObjetivo]);
  const mismaBanda = (["LD", "ED"].includes(j.pos) && ["LD", "ED"].includes(posObjetivo)) ||
    (["LI", "EI"].includes(j.pos) && ["LI", "EI"].includes(posObjetivo));
  let base = dl === 0 ? 10 : dl === 1 ? 28 : 56;          // misma línea / 1 línea / 2 líneas
  if (mismaBanda && dl <= 1) base = 14;                   // extremo↔lateral rápido
  if ((j.posicionesAlt || []).length) base = Math.round(base * 0.75);   // polivalente aprende antes
  const fEdad = j.edad <= 21 ? 0.7 : j.edad <= 25 ? 1.0 : j.edad <= 29 ? 1.35 : 1.8;
  return Math.max(5, Math.round(base * fEdad));
}
function entrenamientoDiario(j, club) {
  if (j.lesionDias > 0) return;
  const foco = FOCOS_ENTRENO.find(f => f.id === j.entreno) || FOCOS_ENTRENO[0];
  if (foco.id === "ninguno") return;
  // coste/beneficio de energía
  j.energia = clamp(j.energia + foco.energia, 5, 100);
  // forma
  if (foco.forma) j.forma = clamp(j.forma + foco.forma, 0, 100);
