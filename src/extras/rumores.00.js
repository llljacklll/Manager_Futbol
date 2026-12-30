// ============================================================
// v2.8 — MERCADO PERIODÍSTICO: RUMORES Y FILTRACIONES
// Cada rumor nace de un ESTADO REAL del simulador (descontento,
// contrato corto, sin minutos, crisis económica, oferta rechazada...)
// y tiene 5 atributos: credibilidad, fuente, estado, urgencia e
// impacto. Puede EVOLUCIONAR (descontento → filtración → interés →
// oferta → fichaje/reconciliación) pero NUNCA ejecuta un traspaso
// por sí mismo: eso lo hacen las mecánicas reales del mercado.
// Los 7 periodistas participan según su fiabilidad.
// ============================================================

// ---------- inicialización (persistente en JG.prensa.rumores) ----------
// v15: cabecera de documentación
// Mercado periodístico v2.8: rumores generados desde estados reales del simulador (descontento, contrato corto, sin minutos, crisis económica, oferta rechazada, canterano), con evolución rumor→negociación→acuerdo y filtraciones con consecuencias económicas.
// Contenido clave:
//   - rumoresInit: garantiza JG.prensa.rumores y devuelve el array.
//   - fiabilidadPeriodista: fiabilidad 0.15-0.98 derivada de profesionalidad y confianza.
//   - generarRumoresDia: genera (≤12 vivos, ~30% de días) un rumor desde 6 estados reales.
//   - evolucionarRumores: evolución diaria: caducidad, apagado si el motivo desaparece, cadena de estados.
//   - purgarEfectosRumor: recalcula idempotentemente _precioEndurecido/_extraSalario desde los vivos.
//   - rumorFichajeReal: hook del motor: cierra como confirmado el rumor de un fichaje real.
//   - responderRumor: respuesta del entrenador (confirmar/desmentir/evitar/interés/criticar).
//   - filtrarNegociacion: filtra una puja real: endurece precio, abre puja y sube expectativa.
//   - cerrarFiltracion: cierra la filtración al terminar la negociación y limpia pujas.
//   - rumoresFinTemporada: poda el histórico a 8 y purga efectos huérfanos.
//   - rumoresVivos: rumores no cerrados para la UI.
function rumoresInit() {
  prensaInit();
  if (!JG.prensa.rumores) JG.prensa.rumores = [];
  return JG.prensa.rumores;
}

// fiabilidad de cada periodista para DETECTAR/verificar información
// (derivada de profesionalidad; el sensacionalista publica sin contrastar)
function fiabilidadPeriodista(p) {
  const per = JG.prensa.periodistas[p.id];
  const base = p.profesionalidad / 100;             // 0.30-0.95
  return clamp(base * (per.con / 100) + 0.1, 0.15, 0.98);
}

// ---------- GENERACIÓN: rumores desde estados reales ----------
// llamada desde avanzarDia() con probabilidad limitada
function generarRumoresDia() {
  const rumores = rumoresInit();
  // no acumular: máx 12 rumores VIVOS a la vez
  const vivos = rumores.filter(r => r.estado !== "caducado" && r.estado !== "desmentido" && r.estado !== "cerrado");
  if (vivos.length >= 12) return;
  if (Math.random() > 0.30) return;   // ~2 días sí / 5 días no

  const candidatos = [];

  // --- 1. jugador DESCONTENTO (moral baja) → rumor de salida ---
  for (const j of Object.values(JG.jugadores)) {
    if (!j.clubId || j.cedidoA != null) continue;
    const c = JG.clubes[j.clubId];
    if (!c || c.soloGestion) continue;
    if ((j.moralPct != null ? j.moralPct : j.moral * 10) <= 30 && j.mediaBase >= 72) {
      candidatos.push({
        tipo: "descontento", jugadorId: j.id, clubId: c.id,
        peso: 3 + (j.mediaBase - 72) / 6,
        texto: j.nombre + " no atraviesa su mejor momento en el " + c.nombre +
               " y su bajo estado anímico ha encendido las alarmas. Su entorno comienza a barajar una salida",
      });
    }
  }

  // --- 2. CONTRATO a menos de 6 meses → clubes siguen sus pasos ---
  for (const j of Object.values(JG.jugadores)) {
    if (!j.clubId || j.cedidoA != null || j.clubId === JG.clubUsuario) continue;
    if (j.contrato != null && j.contrato < 180 && j.mediaBase >= 70) {
      const c = JG.clubes[j.clubId];
      candidatos.push({
        tipo: "contrato", jugadorId: j.id, clubId: j.clubId,
        peso: 2 + (j.mediaBase - 70) / 8,
        texto: "El contrato de " + j.nombre + " con el " + c.nombre + " termina en menos de seis meses" +
               " y varios clubes siguen sus pasos para ficharlo libre",
      });
    }
  }

  // --- 3. jugador SIN MINUTOS → busca oportunidades ---
  for (const id of JG.clubes[JG.clubUsuario] ? JG.clubes[JG.clubUsuario].plantilla.slice(0, 30) : []) {
    const j = JG.jugadores[id];
    if (!j || j.cedidoA != null) continue;
    const pjLiga = j.pj;
    if (pjLiga >= 5 && j.minutos / pjLiga < 25 && j.mediaBase >= 70) {
      candidatos.push({
        tipo: "sinminutos", jugadorId: j.id, clubId: JG.clubUsuario,
        peso: 2.5,
        texto: j.nombre + " apenas está contando con minutos esta temporada y buscaría una salida para tener continuidad",
      });
    }
  }

  // --- 4. club con problemas económicos → vendería estrellas ---
  for (const c of Object.values(JG.clubes)) {
    if (c.soloGestion || c.id === JG.clubUsuario || c.comp !== "L1") continue;
    if (c.dinero < -3) {
      const estrella = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && !j.cedidoA).sort((a, b) => b.mediaBase - a.mediaBase)[0];
      if (estrella && estrella.mediaBase >= 76) {
        candidatos.push({
          tipo: "economia", jugadorId: estrella.id, clubId: c.id,
          peso: 2,
          texto: "La delicada situación económica del " + c.nombre + " obligaría a vender a sus piezas más valiosas y " +
                 estrella.nombre + " es el activo más cotizado",
        });
      }
    }
  }

  // --- 5. OFERTA RECHAZADA recientemente → el comprador insiste ---
  const ofertasRecientes = (JG.ofertasLog || []).filter(o => o.dia >= JG.dia - 10 && o.rechazada && o.por === JG.clubUsuario);
  for (const o of ofertasRecientes) {
    const j = JG.jugadores[o.jugadorId];
    if (!j) continue;
    candidatos.push({
      tipo: "insistencia", jugadorId: j.id, clubId: o.compradorId,
      peso: 2,
      texto: "Tras ver rechazada su oferta por " + j.nombre + ", el " + (JG.clubes[o.compradorId] ? JG.clubes[o.compradorId].nombre : "club interesado") +
             " prepara una nueva propuesta mejorada",
    });
  }

  // --- 6. CANTERANO destacado → ojeadores siguen su evolución ---
  const cU = JG.clubes[JG.clubUsuario];
  if (cU) {
    const canterano = cU.plantilla.map(id => JG.jugadores[id])
      .filter(j => j && j.canterano && j.pj >= 3 && j.notaMedia >= 6.8 && j.edad <= 21)[0];
    if (canterano) {
      candidatos.push({
        tipo: "canterano", jugadorId: canterano.id, clubId: JG.clubUsuario,
        peso: 1.5,
        texto: "Los ojeadores de varios clubes de Primera siguen de cerca la evolución de " + canterano.nombre +
               ", la perla de la cantera que está cuajando actuaciones destacadas",
      });
    }
  }

  if (!candidatos.length) return;

  // elegir ponderado por peso
  const total = candidatos.reduce((s, c) => s + c.peso, 0);
  let r = Math.random() * total, elegido = candidatos[0];
  for (const c of candidatos) { r -= c.peso; if (r <= 0) { elegido = c; break; } }

  // no duplicar: mismo jugador+tipo vivo
  if (vivos.some(v => v.jugadorId === elegido.jugadorId && v.tipo === elegido.tipo)) return;

  // elegir PERIODISTA que lo publica (si es del club del usuario, mejor)
  const esSobreMiClub = elegido.clubId === JG.clubUsuario;
  let periodista;
  if (esSobreMiClub && Math.random() < 0.6) {
    // los que cubren tu club: mayor prob. del sensacionalista/hostil
    const pool = PERIODISTAS.filter(p => p.agresividad >= 70 || Math.random() < 0.3);
    periodista = pick(pool.length ? pool : PERIODISTAS);
  } else {
    periodista = pick(PERIODISTAS);
  }
  const fiab = fiabilidadPeriodista(periodista);

  // FUENTE del rumor (4 tipos) — condiciona credibilidad inicial
  const fuentes = [
    { tipo: "periodista", peso: 3, cred: fiab * 100 },
    { tipo: "representante", peso: 2, cred: 45 + rnd(0, 25) },     // le interesa mover a su jugador
    { tipo: "club", peso: 1, cred: 60 + rnd(0, 25) },              // presionar en negociaciones
    { tipo: "desconocida", peso: 1.5, cred: 20 + rnd(0, 25) },
  ];
  let rr = Math.random() * fuentes.reduce((s, f) => s + f.peso, 0), fuente = fuentes[0];
  for (const f of fuentes) { rr -= f.peso; if (rr <= 0) { fuente = f; break; } }

  // CREDIBILIDAD 0-100: fuente + fiabilidad del periodista
  let credibilidad = Math.round(clamp(fuente.cred * 0.75 + fiab * 25 + rnd(-8, 8), 5, 97));
  // ¿rumor FALSO? los de credibilidad baja pueden ser directamente falsos
  const esFalso = credibilidad < 38 && Math.random() < 0.55;

  // IMPACTO: repercusión sobre jugador/club/afición
  const j = JG.jugadores[elegido.jugadorId];
  const impacto = Math.round(clamp((j ? (j.mediaBase - 65) * 3 : 20) + (esSobreMiClub ? 15 : 0) + (elegido.tipo === "canterano" ? 10 : 0), 5, 100));

  const rumor = {
    id: "rum" + JG.dia + "_" + Math.floor(Math.random() * 1e6),
    tipo: elegido.tipo,
    jugadorId: elegido.jugadorId,
    clubId: elegido.clubId,
    texto: elegido.texto,
    periodistaId: periodista.id,
    fuente: fuente.tipo,
    credibilidad,
    esFalso,           // oculto para el jugador: solo se revela al desmentirse
    estado: "rumor",   // rumor → negociacion → acuerdo → confirmado | desmentido | reconciliado
    urgencia: Math.round(rnd(6, 21)),   // días de vida útil
    impacto,
    dia: JG.dia,
    temporada: JG.temporada,
    respuestas: [],    // historial de tus respuestas públicas
    evolucion: [],     // hitos de la cadena descontento→...→fichaje
  };
  rumores.push(rumor);
  if (rumores.length > 40) rumores.splice(0, rumores.length - 40);   // poda histórica

  // NOTICIA en el feed
  const jn = j ? j.nombre : "un jugador";
  const medioNombre = medioDe(periodista);
  JG.noticias.unshift(noticia("rumor", "RUMOR | " + (credibilidad >= 60 ? "Según fuentes " + (fuente.tipo === "periodista" ? "cercanas al club" : fuente.tipo === "representante" ? "del entorno del jugador" : "del propio club") : "Fuentes " + fuente.tipo) + ": " + jn + ", objeto de deseo",
    elegido.texto + ". Lo publica " + periodista.nombre + " (" + medioNombre + ").",
