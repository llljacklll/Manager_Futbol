// ============================================================
// v2.2 — ENTRENAMIENTO POR ATRIBUTO CON RENDIMIENTOS DECRECIENTES
// Cada jugador entrena un atributo concreto de su posición:
// mejora diaria con prob. que cae al acercarse al techo (potencial)
// y al llevar muchos días en el mismo foco (monotonía).
// ============================================================
// v15: cabecera de documentación
// Vestuario y mundo IA v2.2-2.4: entrenamiento por atributo con rendimientos decrecientes, liderazgo/capitanes, ánimo, conversaciones, entrenadores IA con destituciones.
// Contenido clave:
//   - asignarEntrenoAtributo: fija el foco de entrenamiento de atributo (reinicia monotonía al cambiar).
//   - entrenoAtributoDiario: mejora diaria del atributo con decrecientes por monotonía y techo.
//   - liderazgo: liderazgo 5-99: madurez, partidos, titularidad, calidad y personalidad.
//   - elegirCapitanes: capitán y segundo por liderazgo entre los no cedidos.
//   - animoVestuario: ánimo del grupo 0-100 ponderado por minutos con bonus del capitán.
//   - descontentos: jugadores con motivo de queja (minutos, moral baja, impaciencia).
//   - conversar: charla del entrenador (apoyo/exigencia/promesa) con cooldown de 7 días.
//   - nuevoEntrenador: genera entrenador IA (táctica, jóvenes, vestuario, física, reputación).
//   - asignarEntrenadoresMundo: asigna entrenador a todo club sin uno.
//   - efectoEntrenador: efecto diario: desarrollo de jóvenes y recuperación de moral.
//   - destitucionesIA: revisión mensual: destituye entrenadores IA con ≤3 puntos en 6 partidos.
"use strict";

// atributos entrenables por posición
const ATRIBUTOS_ENTRENO = {
  POR: [
    { id: "reflejos", nombre: "Reflejos" },
    { id: "pase", nombre: "Saque/juego de pies" },
    { id: "defensa", nombre: "Posicionamiento" },
    { id: "fisico", nombre: "Físico" },
  ],
  LD: [
    { id: "ritmo", nombre: "Ritmo" },
    { id: "defensa", nombre: "Marcaje" },
    { id: "pase", nombre: "Centros/pase" },
    { id: "fisico", nombre: "Físico" },
    { id: "regate", nombre: "Regate" },
  ],
  LI: [
    { id: "ritmo", nombre: "Ritmo" },
    { id: "defensa", nombre: "Marcaje" },
    { id: "pase", nombre: "Centros/pase" },
    { id: "fisico", nombre: "Físico" },
    { id: "regate", nombre: "Regate" },
  ],
  DFC: [
    { id: "defensa", nombre: "Entradas/marcaje" },
    { id: "fisico", nombre: "Juego aéreo/fuerza" },
    { id: "ritmo", nombre: "Ritmo" },
    { id: "pase", nombre: "Salida de balón" },
  ],
  MCD: [
    { id: "defensa", nombre: "Recuperación" },
    { id: "pase", nombre: "Pase" },
    { id: "fisico", nombre: "Resistencia" },
    { id: "ritmo", nombre: "Ritmo" },
  ],
  MC: [
    { id: "pase", nombre: "Pase corto" },
    { id: "regate", nombre: "Regate" },
    { id: "tiro", nombre: "Llegada" },
    { id: "defensa", nombre: "Recuperación" },
    { id: "fisico", nombre: "Resistencia" },
  ],
  MP: [
    { id: "pase", nombre: "Visión/pase" },
    { id: "regate", nombre: "Regate" },
    { id: "tiro", nombre: "Tiro" },
    { id: "ritmo", nombre: "Ritmo" },
  ],
  EI: [
    { id: "regate", nombre: "Regate" },
    { id: "tiro", nombre: "Tiro" },
    { id: "ritmo", nombre: "Ritmo" },
    { id: "pase", nombre: "Centros" },
  ],
  ED: [
    { id: "regate", nombre: "Regate" },
    { id: "tiro", nombre: "Tiro" },
    { id: "ritmo", nombre: "Ritmo" },
    { id: "pase", nombre: "Centros" },
  ],
  DC: [
    { id: "tiro", nombre: "Definición" },
    { id: "fisico", nombre: "Cabeceo/fuerza" },
    { id: "regate", nombre: "Regate" },
    { id: "ritmo", nombre: "Desmarque" },
  ],
};

// asignar entrenamiento de atributo concreto
function asignarEntrenoAtributo(jugadorId, atributoId) {
  const j = JG.jugadores[jugadorId];
  if (!j) return { ok: false, msg: "Jugador no encontrado." };
  const disponibles = (ATRIBUTOS_ENTRENO[j.pos] || []).filter(a => j.attrs[a.id] != null);
  if (!disponibles.some(a => a.id === atributoId)) {
    return { ok: false, msg: "Ese atributo no es entrenable para su posición." };
  }
  if (j.entrenoAtributo === atributoId) return { ok: true, msg: "Ya lo entrenaba." };
  j.entrenoAtributo = atributoId;
  j._diasMismoFoco = 0;      // monotonía se reinicia al cambiar
  const a = disponibles.find(x => x.id === atributoId);
  return { ok: true, msg: j.nombre + " entrena " + a.nombre + "." };
}

// v2.2: mejora diaria del atributo entrenado (con decrecientes)
function entrenoAtributoDiario(j, club) {
  if (!j.entrenoAtributo || j.lesionDias > 0) return;
  const val = j.attrs[j.entrenoAtributo];
  if (val == null) return;
  const techo = Math.min(96, potencialReal(j) + 4);
  const margen = techo - val;
  if (margen <= 0) return;
  j._diasMismoFoco = (j._diasMismoFoco || 0) + 1;
  // probabilidad base según edad y potencial
  let p = probMejoraAtributo(j, club) * 1.6;      // foco concentrado rinde más
  // rendimientos decrecientes por monotonía (a partir de 45 días)
  if (j._diasMismoFoco > 45) p *= clamp(1 - (j._diasMismoFoco - 45) / 90, 0.25, 1);
  // rendimientos decrecientes por cercanía al techo
  p *= clamp(margen / 6, 0.12, 1);
  if (Math.random() < p) {
    j.attrs[j.entrenoAtributo] = clamp(Math.round(val) + 1, 30, 96);
    recalcularMediaBase(j);
  }
}

// ============================================================
// v2.3 — VESTUARIO
//  · Capitán y segundo capitán (mejor liderazgo).
//  · Moral individual ya existe; aquí: estado de ánimo del grupo.
//  · Jugadores descontentos por falta de minutos.
//  · Peticiones de minutos y conversaciones del entrenador.
// ============================================================

// v2.1 A20: liderazgo REALISTA — pesa la edad (madurez), los minutos
// reales con el club (titularidad), los años en el club (conocen la
// casa), la calidad y la personalidad. Un canterano de 18 años no
// lidera un vestuario; un capitán de 32 con 300 partidos, sí.
function liderazgo(j) {
  let l = 30;
  // madurez: pico ~30-33 años
  if (j.edad >= 35) l += 22;
  else if (j.edad >= 31) l += 26;
  else if (j.edad >= 27) l += 18;
  else if (j.edad >= 23) l += 8;
  else l -= 4;                       // muy joven
  // experiencia en este club (partidos jugados aquí)
  l += clamp(j.pj * 0.06, 0, 12);
  // titularidad actual (el que juega tiene peso en el grupo)
  if (j.pj >= 5 && j.minutos / j.pj >= 70) l += 8;
  // calidad
  l += clamp((j.mediaBase - 70) * 0.35, -7, 10);
  // personalidad
  if (j.personalidad === "lider") l += 22;
  if (j.personalidad === "profesional") l += 7;
  if (j.personalidad === "trabajador") l += 4;
  if (j.personalidad === "fragil") l -= 4;
  if (j.personalidad === "imponente") l -= 3;
  // moral muy baja resta liderazgo efectivo
  l -= (50 - clamp(moralPct(j), 10, 50)) * 0.08;
  return clamp(Math.round(l), 5, 99);
}
// elegir capitán y segundo automáticamente
function elegirCapitanes(club) {
  const jug = club.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null);
  if (!jug.length) return;
  const orden = jug.slice().sort((a, b) => liderazgo(b) - liderazgo(a));
  club.capitan = orden[0].id;
  club.capitan2 = orden.length > 1 ? orden[1].id : null;
}
// estado de ánimo del vestuario (0-100)
function animoVestuario(club) {
  const jug = club.plantilla.map(id => JG.jugadores[id]).filter(Boolean);
  if (!jug.length) return 50;
  let suma = 0, peso = 0;
  for (const j of jug) {
    // los titulares pesan más en el ánimo del grupo
    const w = 1 + Math.min(j.minutos, 2000) / 2000;
    suma += moralPct(j) * w;
    peso += w;
  }
  let animo = suma / peso;
  // el capitán líder arrastra
  const cap = club.capitan ? JG.jugadores[club.capitan] : null;
  if (cap && cap.personalidad === "lider") animo = clamp(animo + 4, 0, 100);
  return Math.round(clamp(animo, 0, 100));
}
// jugadores descontentos: pocos minutos y moral baja
function descontentos(club) {
  const res = [];
  const jug = club.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null && j.lesionDias === 0);
  for (const j of jug) {
    let motivo = null;
    const esTitular = j.pj >= 3 && j.minutos / Math.max(1, j.pj) >= 60;
    if (!esTitular && j.pj >= 2 && moralPct(j) <= 35) motivo = "Quiere más minutos";
    else if (moralPct(j) <= 25) motivo = "Muy bajo de moral";
    if (j.personalidad === "imponente" && !esTitular && j.pj >= 2 && moralPct(j) <= 45) motivo = "Exige jugar (impaciente)";
    if (motivo) res.push({ j, motivo });
  }
  return res;
}
// conversación del entrenador con un jugador (efecto sobre moral)
const TIPOS_CONVERSACION = [
  { id: "apoyo", nombre: "Dar ánimos", desc: "Sube algo la moral; funciona mejor con frágiles" },
  { id: "exigencia", nombre: "Exigir más", desc: "Puede subir la forma o bajar la moral" },
  { id: "promesa", nombre: "Prometer minutos", desc: "Sube la moral; si incumples, cae fuerte" },
];
function conversar(jugadorId, tipo) {
  const j = JG.jugadores[jugadorId];
  if (!j) return { ok: false, msg: "Jugador no encontrado." };
  const c = JG.clubes[JG.clubUsuario];
  if (!c || !c.plantilla.includes(jugadorId)) return { ok: false, msg: "No es tu jugador." };
  // v2.1: hay que dejar pasar unos días entre charlas (7 días)
  if (j._conversoDia != null && JG.dia - j._conversoDia < 7) {
    const faltan = 7 - (JG.dia - j._conversoDia);
    return { ok: false, msg: "Ya hablaste con " + j.nombre + " hace poco; dale unos días (" + faltan + " más)." };
  }
  j._conversoDia = JG.dia;
  const pers = personalidadDe(j);
  let dMoral = 0, msg = "";
  if (tipo === "apoyo") {
    dMoral = 6 + (pers === "fragil" ? 5 : 0) + rnd(-2, 3);
    msg = j.nombre + " agradece el apoyo.";
  } else if (tipo === "exigencia") {
    if (Math.random() < 0.55 + (pers === "profesional" ? 0.2 : 0)) {
      dMoral = 3; j.forma = clamp(j.forma + 3, 0, 100);
      msg = j.nombre + " responde a la exigencia.";
    } else {
      dMoral = -6; msg = j.nombre + " no toma bien la charla.";
    }
  } else if (tipo === "promesa") {
    dMoral = 10;
    j._promesaMinutos = (j._promesaMinutos || 0) + 1;
    msg = j.nombre + " se ilusiona con la promesa de minutos.";
  }
  j.moralPct = clamp(moralPct(j) + dMoral, 0, 100);
  j.moral = j.moralPct / 10;
  return { ok: true, msg };
}
// comprobar promesas incumplidas (fin de mes)

// ============================================================
// v2.4 — ENTRENADORES DEL MUNDO (IA)
// Cada club tiene un entrenador con calidad, desarrollo de jóvenes,
// gestión de vestuario, preparación física y reputación. Los clubes
// de la IA pueden destituir y contratar.
// ============================================================
const NOMBRES_ENTRENADORES = ["Mikel Aguirre","Borja Vidal","Sergio Alarcón","Rafael Cuesta","Toni Ferrer",
  "Iban Otxoa","Julián Sáez","Alberto Roldán","Chapi Ferrer","Diego Cifuentes",
  "Manu Barbosa","Aitor Lasa","Kike Mendoza","Óscar Bruzón","Dani Vázquez"];
function nuevoEntrenador(nivel) {
  return {
    nombre: pick(NOMBRES_ENTRENADORES),
    calidadTactica: clamp(Math.round(rnd(45, 60) + nivel * 4 + rnd(-6, 6)), 30, 95),
    desarrolloJovenes: clamp(Math.round(rnd(45, 62) + rnd(-12, 14)), 25, 95),
    gestionVestuario: clamp(Math.round(rnd(45, 62) + rnd(-12, 14)), 25, 95),
    preparacionFisica: clamp(Math.round(rnd(45, 62) + rnd(-12, 14)), 25, 95),
    reputacion: clamp(Math.round(rnd(35, 55) + nivel * 4 + rnd(-8, 8)), 20, 95),
    diasEnClub: 0,
  };
}
function asignarEntrenadoresMundo() {
  for (const c of Object.values(JG.clubes)) {
    if (!c.entrenador) c.entrenador = nuevoEntrenador(c.nivel);
  }
}
// efecto del entrenador en su club (aplicado diariamente)
function efectoEntrenador(club) {
  const e = club.entrenador;
  if (!e) return;
  e.diasEnClub++;
  // desarrollo de jóvenes
  if (e.desarrolloJovenes > 60) {
    for (const id of club.plantilla) {
      const j = JG.jugadores[id];
      if (j && j.edad <= 21 && Math.random() < (e.desarrolloJovenes - 60) / 2200) {
        const attrs = Object.keys(PESOS_MEDIA[j.pos]).filter(a => j.attrs[a] != null);
        const attr = pick(attrs);
        if (j.attrs[attr] < 96) { j.attrs[attr] = clamp(Math.round(j.attrs[attr]) + 1, 30, 96); recalcularMediaBase(j); }
      }
    }
  }
  // gestión de vestuario: recupera algo de moral a los bajos
  if (e.gestionVestuario > 65) {
    for (const id of club.plantilla) {
      const j = JG.jugadores[id];
      if (j && moralPct(j) < 40 && Math.random() < 0.05) {
        j.moralPct = clamp(moralPct(j) + 2, 0, 100);
        j.moral = j.moralPct / 10;
      }
    }
  }
}
// destituciones IA: racha mala + confianza de directiva baja
function destitucionesIA() {
  for (const c of Object.values(JG.clubes)) {
    if (c.esUsuario) continue;
    if (!c.entrenador) continue;
    if (JG.dia % 30 !== 0) continue;    // revisión mensual
    // forma reciente (últimos 6 partidos propios)
    const mios = JG.resultados.filter(r => r.dia > JG.dia - 45 && (r.casa === c.id || r.fuera === c.id)).slice(-6);
    if (mios.length < 6) continue;
    let puntos = 0;
    for (const r of mios) {
      const esCasa = r.casa === c.id;
      const gf = esCasa ? r.gC : r.gF, gc = esCasa ? r.gF : r.gC;
      puntos += gf > gc ? 3 : gf === gc ? 1 : 0;
    }
    if (puntos <= 3 && Math.random() < 0.30) {
      const viejo = c.entrenador.nombre;
      c.entrenador = nuevoEntrenador(c.nivel);
      c.entrenador.diasEnClub = 0;
      if (c.nivel <= 2 || Math.random() < 0.3) {
        const _txt = c.nombre + " destituye a " + viejo + ". " + c.entrenador.nombre + " toma el banquillo.";
        JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, tipo: "liga", titulo: "Relevo en el banquillo del " + c.nombre, texto: _txt, txt: _txt });
      }
    }
  }
}
