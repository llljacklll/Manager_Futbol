// FASES 3-5 — rumores.js (4/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 4/5 de rumores: respuesta pública del entrenador a un rumor y filtración de negociaciones reales.
// Procede del monolítico rumores.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - responderRumor: respuesta del entrenador (confirmar/desmentir/evitar/interés/criticar).
//   - filtrarNegociacion: filtra una puja real: endurece precio, abre puja y sube expectativa.
import { PERIODISTAS, medioDe, noticia, periEfecto, periRegistrar } from "../prensa/index.js";
import { fiabilidadPeriodista, rumoresInit } from "./estadoYFiabilidad.js";
import { purgarEfectosRumor } from "./evolucionYEfectos.js";
import { JG, clamp, clubUsuario, pick, rnd } from "../core/index.js";

function responderRumor(rumorId, opcion) {
  const rumores = rumoresInit();
  const r = rumores.find(x => x.id === rumorId);
  if (!r || ["confirmado", "desmentido", "caducado", "cerrado", "reconciliado"].includes(r.estado)) {
    return { ok: false, msg: "El rumor ya no está activo." };
  }
  const j = JG.jugadores[r.jugadorId];
  const p = PERIODISTAS.find(x => x.id === r.periodistaId);
  const c = JG.clubes[JG.clubUsuario];

  const OPCIONES = {
    confirmar: {
      txt: "«Es cierto: hay contacto y queremos cerrarlo.»",
      cred: +12, exposicion: 8,
      efectoPrensa: "confiado",
    },
    desmentir: {
      txt: "«Es rotundamente falso. Aquí no hay nada.»",
      cred: r.esFalso ? -25 : -8,      // desmentir un rumor VERDADERO sale caro
      exposicion: 5,
      efectoPrensa: "cortante",
    },
    evitar: {
      txt: "«No hablo de jugadores de otros clubes / de temas internos.»",
      cred: -2, exposicion: 0,
      efectoPrensa: "evasivo",
    },
    interes: {
      txt: "«Me gusta el jugador, como a muchos entrenadores. Ya veremos.»",
      cred: +6, exposicion: 6,
      efectoPrensa: "sereno",
    },
    criticar: {
      txt: "«Alguien está filtrando para fastidiar. Que el club dé la cara.»",
      cred: -3, exposicion: 4,
      efectoPrensa: "contraataque",
    },
  };
  const op = OPCIONES[opcion];
  if (!op) return { ok: false };

  // 1) credibilidad del rumor
  r.credibilidad = clamp(r.credibilidad + op.cred, 2, 98);
  r.respuestas.push({ dia: JG.dia, opcion, txt: op.txt });
  // 2) memoria del periodista (efectos por personalidad v2.7)
  if (p) {
    periEfecto(p.id, op.efectoPrensa);
    periRegistrar(p.id, "respuesta rumor", "Sobre " + (j ? j.nombre : "un jugador") + " respondiste: " + op.txt, r.jugadorId);
  }
  // 3) exposicion: la afición genera expectativas (sube) o las calma
  const d = JG.prensa.deporte;
  d.expectativa = clamp(d.expectativa + (op.cred > 0 ? Math.round(op.exposicion / 2) : -1), 0, 100);
  // 4) el JUGADOR reacciona si el rumor es sobre tu plantilla
  if (j && j.clubId === JG.clubUsuario) {
    if (opcion === "confirmar" || opcion === "interes") {
      j.moral = clamp((j.moral || 5) - 0.6, 0, 10);   // se siente observado
    } else if (opcion === "desmentir" && !r.esFalso) {
      j.moral = clamp((j.moral || 5) - 0.8, 0, 10);   // desmentir la verdad le irrita
    } else if (opcion === "desmentir" && r.esFalso) {
      j.moral = clamp((j.moral || 5) + 0.5, 0, 10);   // calma al verse apoyado
    }
  }
  // 5) si desmentiste un rumor VERDADERO y luego se confirma → rencor extra
  if (opcion === "desmentir" && !r.esFalso) {
    r._desmentidoMentira = true;
  }
  // 6) noticia de tu respuesta
  const tono = op.cred >= 6 ? "neutral" : op.cred <= -8 ? "negativo" : "neutral";
  JG.noticias.unshift(noticia("rueda", "El entrenador del " + (c ? c.nombre : "club") + ", sobre " + (j ? j.nombre : "el rumor") + ": " + op.txt.slice(1, -1),
    "Preguntado por la información publicada por " + (p ? p.nombre : "la prensa") + ", el técnico respondió: " + op.txt,
    { tono, rumorId: r.id, periodista: r.periodistaId }));
  JG.noticias = JG.noticias.slice(0, 120);
  return { ok: true, opcion };
}

// ---------- FILTRACIÓN de una NEGOCIACIÓN REAL del usuario ----------
// llamada por el motor de negociación cuando hay una puja activa:
// puede filtrarse (por el club vendedor, el representante o un periodista)
// con consecuencias reales sobre la negociación.

function filtrarNegociacion(jugadorId, compradorNombre, fase) {
  const rumores = rumoresInit();
  const j = JG.jugadores[jugadorId];
  if (!j) return null;
  const yaFiltrada = rumores.some(r => r.jugadorId === jugadorId && r.tipo === "filtracion" && !["confirmado", "desmentido", "caducado", "cerrado"].includes(r.estado));
  if (yaFiltrada) return null;

  // probabilidad de filtración según fase (más avanzada = más probable)
  const prob = fase === "oferta" ? 0.30 : fase === "contraoferta" ? 0.40 : 0.55;
  if (Math.random() > prob) return null;

  // ¿filtración INTERESADA (falsa)? el club vendedor la suelta para subastar
  const interesada = Math.random() < 0.25;

  // quién filtra
  const origenes = interesada
    ? [{ quien: "club vendedor", peso: 3 }, { quien: "representante", peso: 2 }]
    : [{ quien: "periodista", peso: 3 }, { quien: "representante", peso: 2 }, { quien: "club", peso: 1 }];
  let rr = Math.random() * origenes.reduce((s, o) => s + o.peso, 0), origen = origenes[0].quien;
  for (const o of origenes) { rr -= o.peso; if (rr <= 0) { origen = o.quien; break; } }

  const periodista = pick(PERIODISTAS);
  const fiab = fiabilidadPeriodista(periodista);
  const credibilidad = Math.round(clamp((interesada ? 55 : 80) * fiab + rnd(-10, 10), 20, 95));

  const rumor = {
    id: "fil" + JG.dia + "_" + Math.floor(Math.random() * 1e6),
    tipo: "filtracion",
    jugadorId, clubId: j.clubId,
    texto: (interesada
      ? "El " + compradorNombre + " habría ofrecido una cantidad millonaria por " + j.nombre
      : "El " + compradorNombre + " negocia con el " + (JG.clubes[j.clubId] ? JG.clubes[j.clubId].nombre : "club") + " por " + j.nombre) +
      " (" + fase + ")",
    periodistaId: periodista.id,
    fuente: origen === "club vendedor" ? "club" : origen === "periodista" ? "periodista" : "representante",
    credibilidad,
    esFalso: interesada,
    interesada,
    estado: "negociacion",
    urgencia: Math.round(rnd(4, 10)),
    impacto: Math.round(clamp((j.mediaBase - 65) * 3 + 25, 10, 100)),
    dia: JG.dia,
    temporada: JG.temporada,
    respuestas: [],
    evolucion: [{ dia: JG.dia, hito: "filtración (" + origen + ")" }],
  };
  rumores.push(rumor);

  // CONSECUENCIAS REALES de la filtración (mecánicas del motor, no textos):
  // 1) el club vendedor endurece: precio +15/20% — se RECALCULA desde los
  //    rumores vivos (purgarEfectosRumor) para no acumular por duplicado
  purgarEfectosRumor(rumor);
  // 2) la afición y el mercado ya registran la puja
  // 3) otros clubes pueden entrar en la puja: el motor de IA lo consulta
  if (!JG.prensa._pujasAbiertas) JG.prensa._pujasAbiertas = {};
  JG.prensa._pujasAbiertas[jugadorId] = { jugadorId, desde: JG.dia };
  JG.prensa._pujaAbierta = JG.prensa._pujasAbiertas[jugadorId];
  // 4) la afición genera expectativas
  JG.prensa.deporte.expectativa = clamp(JG.prensa.deporte.expectativa + (credibilidad > 60 ? 6 : 3), 0, 100);

  JG.noticias.unshift(noticia("rumor", "FILTRACIÓN | El " + compradorNombre + " se mueve por " + j.nombre,
    rumor.texto + ". La información, atribuida a fuentes " + (origen === "club vendedor" ? "del club propietario" : origen === "representante" ? "del entorno del futbolista" : "cercanas a la operación") +
    ", la publica " + periodista.nombre + " (" + medioDe(periodista) + ")." +
    (fase === "oferta" ? "" : " La operación estaría en fase avanzada."),
    { tono: "neutral", rumorId: rumor.id, periodista: periodista.id }));
  JG.noticias = JG.noticias.slice(0, 120);
  return rumor;
}

// al terminar una negociación (fichaje o abandono), cerrar su filtración

export { filtrarNegociacion, responderRumor };
