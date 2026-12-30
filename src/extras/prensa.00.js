// ============================================================
// v2.7 — PERIODISTAS CON PERSONALIDAD, MEMORIA Y EVOLUCIÓN
// Sobre la v2.3 (noticias contextuales + ruedas), ahora cada
// periodista tiene 7 atributos que evolucionan de forma
// independiente, recuerda tus respuestas/promesas/evitaciones,
// y usa esa memoria en momentos posteriores. Nunca inventan
// hechos: interpretan, exageran o seleccionan hechos REALES
// del simulador.
// ============================================================

// ---------- PLANTILLA DE PERIODISTAS ----------
// Atributos por periodista (estado en JG.prensa.periodistas):
//   sim (simpatía), con (confianza), res (respeto), ren (rencor),
//   inf (influencia) — evolucionan. Fijos: agresividad,
//   profesionalidad. personalidad: cómo ponderan cada respuesta.
// v15: cabecera de documentación
// Prensa v2.7: 7 periodistas con personalidad, memoria de declaraciones y atributos evolutivos (simpatía/confianza/respeto/rencor/influencia), noticias contextuales y ruedas de prensa interactivas.
// Contenido clave:
//   - prensaInit: inicializa el estado persistente JG.prensa (periodistas, rachas, séquito).
//   - medioDe: medio actual del periodista (respeta traspasos entre temporadas).
//   - periRegistrar: guarda en la memoria del periodista (últimas 25 interacciones).
//   - periEfecto: aplica a los atributos del periodista el efecto de una respuesta.
//   - tensionConPrensa: tensión global con la prensa ponderada por influencia.
//   - prensaTrasPartido: gancho tras el partido: rachas, expectativa, verificación de declaraciones, noticias.
//   - verificarDeclaraciones: contrasta declaraciones pasadas con los hechos (rescates, defensas, exigencias).
//   - prensaFichaje: noticia y expectativa al fichar (bombazo o apuesta de futuro).
//   - noticia: constructor de noticia (id, tipo, título, texto, día, temporada).
//   - generarRuedaPrensa: genera hasta 4 preguntas contextuales con 3 respuestas cada una.
//   - responderRueda: aplica la respuesta elegida: efectos, memoria, moral y noticia con tono.
//   - prometerMinutos: registra promesa de minutos (moral +0.8, memoria de 2 periodistas).
//   - prensaLigaDia: noticias IA diarias del estado de la liga (líder/colista).
//   - evolucionPeriodistas: verano: deriva de influencia, rencor -6 y cambios de medio.
//   - animoAficion: ánimo de la afición según expectativa (eufórica→indignada).
const PERIODISTAS = [
  { id: 1, nombre: "Tomás Roncero", medio: "Diario Deportivo", personalidad: "provocador",
    descripcion: "Busca contradicciones y titulares llamativos. Recuerda sobre todo las respuestas hostiles.",
    agresividad: 85, profesionalidad: 45 },
  { id: 2, nombre: "Marta Sanchís", medio: "Radio Deportiva", personalidad: "incisiva",
    descripcion: "Va al grano y no se conforma con frases hechas. Valora la honestidad sobre la imagen.",
    agresividad: 70, profesionalidad: 80 },
  { id: 3, nombre: "Julián Quintana", medio: "Prensa nacional", personalidad: "profesional",
    descripcion: "Busca información, respeta las respuestas fundamentadas y evita conflictos personales.",
    agresividad: 25, profesionalidad: 95 },
  { id: 4, nombre: "Rocío Almenar", medio: "Diario local", personalidad: "cercana",
    descripcion: "Puede encariñarse contigo y publicar noticias favorables, pero también decepcionarse si incumples promesas.",
    agresividad: 20, profesionalidad: 65 },
  { id: 5, nombre: "Álvaro Roel", medio: "Programa deportivo", personalidad: "sensacionalista",
    descripcion: "Vive de la polémica. Cualquier frase ambigua se convierte en portada.",
    agresividad: 90, profesionalidad: 30 },
  { id: 6, nombre: "Elena Ferrán", medio: "Prensa económica", personalidad: "analista",
    descripcion: "Valora resultados, decisiones y coherencia. No se deja convencer solo por declaraciones.",
    agresividad: 40, profesionalidad: 90 },
  { id: 7, nombre: "Chema Campos", medio: "Diario rival", personalidad: "hostil", medioRival: true,
    descripcion: "El medio de la ciudad rival. Difícil de conquistar; su medio prefiere tu fracaso.",
    agresividad: 75, profesionalidad: 55 },
];

// efectos de cada respuesta según la personalidad del periodista
const EFECTOS_PERSONALIDAD = {
  humilde:        { profesional: { sim: +2, con: +3, res: +3 }, incisiva: { sim: +1, con: +2 } },
  sereno:         { profesional: { sim: +2, con: +2, res: +2 }, analista: { con: +2, res: +1 } },
  "auto-crítica": { profesional: { sim: +3, con: +4, res: +3 }, incisiva: { sim: +4, con: +4 }, sensacionalista: { ren: +3 } },
  confiado:       { cercana: { sim: +2, res: +2 }, provocador: { ren: +2 } },
  desafiante:     { hostil: { ren: +6, sim: -4 }, incisiva: { con: +1 }, sensacionalista: { ren: +3 } },
  contraataque:   { hostil: { ren: +8, sim: -5 }, provocador: { sim: +3, ren: +4 }, cercana: { sim: -1 } },
  apoyo:          { cercana: { sim: +3, con: +2 }, profesional: { con: +2, res: +1 } },
  "presión":      { analista: { res: +2 }, incisiva: { con: +1, sim: -1 }, cercana: { sim: -2 } },
  evasivo:        { profesional: { con: -2 }, incisiva: { con: -3, ren: +2 }, analista: { con: -3 }, sensacionalista: { ren: +4 } },
  "promesa mercado": { cercana: { sim: +2, con: +2 }, analista: { con: -1 } },
  prudencia:      { analista: { res: +2 }, cercana: { sim: -1 } },
  distante:       { profesional: { con: -1 }, sensacionalista: { ren: +2 } },
  cortante:       { hostil: { ren: +2 } },
  concesión:      { hostil: { sim: +2 }, provocador: { sim: +3 }, profesional: { res: -2 } },
  "frió":         { profesional: { con: +1 } },
};

// ---------- MEMORIA DE PRENSA (persistente en JG.prensa) ----------
function prensaInit() {
  if (!JG.prensa) JG.prensa = {};
  if (!JG.prensa.deporte) {
    JG.prensa.deporte = {
      rachaV: 0, rachaE: 0, rachaD: 0,
      promesas: [],
      expectativa: 50,
      ruedaPendiente: false,
      ruedaHecha: false,
      tension: 0,
    };
  }
  // v2.7: estado de cada periodista (atributos + memoria)
  if (!JG.prensa.periodistas) JG.prensa.periodistas = {};
  for (const p of PERIODISTAS) {
    if (!JG.prensa.periodistas[p.id]) {
      JG.prensa.periodistas[p.id] = {
        sim: p.medioRival ? 25 : 45,
        con: 45, res: 40, ren: 0,
        inf: 40 + Math.floor(Math.random() * 30),
        memoria: [],           // últimas 25 interacciones
        declaraciones: [],     // frases que pueden volverse en tu contra
        evolucion: null,       // cambio de medio entre temporadas
        _medio: p.medio,       // medio ACTUAL (puede cambiar)
      };
    }
  }
  if (!JG.prensa.sequito) JG.prensa.sequito = {};
  return JG.prensa.deporte;
}

// medio actual del periodista (respeta evoluciones guardadas)
function medioDe(p) {
  const per = JG.prensa && JG.prensa.periodistas && JG.prensa.periodistas[p.id];
  return (per && per._medio) || p.medio;
}

// registrar en memoria del periodista
function periRegistrar(pid, tipo, texto, ref) {
  prensaInit();   // garantiza JG.prensa.periodistas
  const per = JG.prensa.periodistas[pid];
  if (!per) return;
  per.memoria.unshift({ dia: JG.dia, temporada: JG.temporada, tipo, texto, ref: ref || null });
  if (per.memoria.length > 25) per.memoria.length = 25;
  if (tipo === "defensa" || tipo === "promesa" || tipo === "exigencia") {
    per.declaraciones.unshift({ dia: JG.dia, temporada: JG.temporada, tipo, texto, ref: ref || null, usada: false });
    if (per.declaraciones.length > 12) per.declaraciones.length = 12;
  }
}

// aplicar efecto de respuesta según personalidad
function periEfecto(pid, efecto) {
  prensaInit();
  const per = JG.prensa.periodistas[pid];
  const p = PERIODISTAS.find(x => x.id === pid);
  if (!per || !p) return;
  const delta = (EFECTOS_PERSONALIDAD[efecto] || {})[p.personalidad] || {};
  per.sim = clamp(per.sim + (delta.sim || 0), 0, 100);
  per.con = clamp(per.con + (delta.con || 0), 0, 100);
  per.res = clamp(per.res + (delta.res || 0), 0, 100);
  per.ren = clamp(per.ren + (delta.ren || 0), 0, 100);
  // la DISCULPA sincera (auto-crítica) reduce el rencor de cualquiera:
  // es la única vía de reconciliación universal
  if (efecto === "auto-crítica") per.ren = clamp(per.ren - 8, 0, 100);
}

// tensión relacional con el conjunto de la prensa (ponderada por influencia)
function tensionConPrensa() {
  let s = 0, w = 0;
  for (const p of PERIODISTAS) {
    const per = JG.prensa.periodistas[p.id];
    if (!per) continue;
    const peso = per.inf / 100;
    s += (100 - per.sim + per.ren) * peso;
    w += peso;
  }
  return w ? Math.round(s / w) : 0;
}

// relación en texto
function relacionTexto(per) {
  if (per.ren >= 55 || per.sim <= 20) return "rencorosa";
  if (per.sim >= 70 && per.con >= 60) return "excelente";
  if (per.sim >= 55) return "cordial";
  if (per.sim >= 35) return "templada";
  return "fría";
}

// ---------- GANCHO: tras cada partido del club del usuario ----------
function prensaTrasPartido(r) {
  const d = prensaInit();
  const c = JG.clubes[JG.clubUsuario];
  const esCasa = r.casa === c.id;
  const gMio = esCasa ? r.gC : r.gF, gRiv = esCasa ? r.gF : r.gC;
  if (gMio > gRiv) { d.rachaV++; d.rachaE = 0; d.rachaD = 0; }
  else if (gMio === gRiv) { d.rachaE++; }
  else { d.rachaD++; d.rachaE = 0; d.rachaV = 0; }
  const deltaExp = gMio > gRiv ? 6 : gMio === gRiv ? 0 : -7;
  d.expectativa = clamp(d.expectativa + deltaExp, 0, 100);
  d.tension = clamp(d.tension + (gMio < gRiv ? 12 : gMio === gRiv ? 3 : -8), 0, 100);

  // ===== verificación de DECLARACIONES COMPROMETIDAS contra la realidad =====
  verificarDeclaraciones(gMio, gRiv, r);

  // ===== noticias CONTEXTUALES =====
  const nuevas = [];
  if (d.rachaV >= 3) {
    nuevas.push(noticia("elogio", "¡" + d.rachaV + " victorias seguidas!",
      "El " + c.nombre + " encadena " + d.rachaV + " triunfos consecutivos. La prensa empieza a comparar al equipo con los mejores de la categoría y el nombre del entrenador suena para premios individuales.",
      { tono: "positivo" }));
  }
  if (d.rachaD >= 3) {
    nuevas.push(noticia("critica", "Tercera derrota seguida: empiezan las críticas",
