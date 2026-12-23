// FASES 3-5 — vestuario_mundo.js (1/2). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Entrenamiento por atributo con rendimientos decrecientes, liderazgo/capitanes y ánimo del vestuario.
// Procede del monolítico vestuario_mundo.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - asignarEntrenoAtributo: fija el foco de entrenamiento de atributo (reinicia monotonía al cambiar).
//   - entrenoAtributoDiario: mejora diaria del atributo con decrecientes por monotonía y techo.
//   - liderazgo: liderazgo 5-99: madurez, partidos, titularidad, calidad y personalidad.
//   - elegirCapitanes: capitán y segundo por liderazgo entre los no cedidos.
//   - animoVestuario: ánimo del grupo 0-100 ponderado por minutos con bonus del capitán.
//   - descontentos: jugadores con motivo de queja (minutos, moral baja, impaciencia).
import { potencialReal, probMejoraAtributo } from "../cantera/index.js";
import { JG, clamp, moralPct } from "../core/index.js";
import { recalcularMediaBase } from "../temporada/index.js";
;

// ============================================================
// v2.2 — ENTRENAMIENTO POR ATRIBUTO CON RENDIMIENTOS DECRECIENTES
// Cada jugador entrena un atributo concreto de su posición:
// mejora diaria con prob. que cae al acercarse al techo (potencial)
// y al llevar muchos días en el mismo foco (monotonía).
// ============================================================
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

export { ATRIBUTOS_ENTRENO, TIPOS_CONVERSACION, animoVestuario, asignarEntrenoAtributo, descontentos, elegirCapitanes, entrenoAtributoDiario, liderazgo };
