// FASE 1 — core/clubes.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Creación de clubes: objeto club completo con estadio, finanzas, táctica, instalaciones y directiva.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - clausulaPorDefecto: cláusula por defecto según media y nivel.
//   - coloresClub: par de colores determinista por hash del nombre.
//   - nivelInstalacionBase: nivel inicial de instalaciones según fuerza del club.
//   - nuevoClub: crea un club completo (estadio, instalaciones, táctica, directiva, colores).
import { COMPETICIONES } from "../datos/index.js";
import { APELLIDOS, NOMBRES, PALETA } from "./constantes.js";
import { CONT, JG } from "./estadoGlobal.js";
import { pick, rnd, valorDesdeMedia } from "./utilidades.js";

function clausulaPorDefecto(media, club) {
  const mult = club.nivel === 1 ? rnd(3, 8) : club.nivel === 2 ? rnd(3, 6) : rnd(2.5, 5);
  return +(valorDesdeMedia(media, 25) * mult).toFixed(1);
}

function coloresClub(nombre) {
  let h = 0; for (const ch of nombre) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

function nivelInstalacionBase(fuerza) {
  if (fuerza >= 86) return 8;
  if (fuerza >= 80) return 7;
  if (fuerza >= 74) return 5;
  if (fuerza >= 68) return 4;
  if (fuerza >= 62) return 3;
  return 2;
}

function nuevoClub(def, compId) {
  const [nombre, ciudad, estadio, aforoK, presupuestoM, fuerza, filialDe, ccaa] = def;
  const comp = COMPETICIONES.find(c => c.id === compId);
  const c = {
    id: CONT._cid++,
    nombre, ciudad, ccaa: ccaa || "—",
    comp: compId,
    nivel: comp.nivel,
    estadio: { nombre: estadio, aforo: Math.round(aforoK * 1000), nivel: 1 },
    dinero: +(presupuestoM * rnd(1.6, 2.4)).toFixed(1),
    presupuestoFichajes: presupuestoM,
    presupuestoSalarial: 0,
    fuerza,
    filialDe: filialDe || null,
    filialId: null,
    plantilla: [], cantera: [],
    tactica: { formacion: "4-3-3", mentalidad: "equilibrada", presion: "media", onceManual: null,
      lineaDefensiva: "media", anchura: "equilibrada", ritmo: "normal", estilo: "equilibrado", onceV3: null },
    instalaciones: {
      cantera: { nivel: nivelInstalacionBase(fuerza) },
      ciudadDeportiva: { nivel: nivelInstalacionBase(fuerza) },
      tienda: { nivel: 1 },
      marketing: { nivel: nivelInstalacionBase(fuerza) },
      medico: { nivel: nivelInstalacionBase(fuerza) },
    },
    obras: [],   // [{tipo, nivelFinal, diasRestantes}]
    finanzas: { detalle: [], porConcepto: {} },
    entrenamiento: "equilibrado",
    directiva: { presidente: pick(NOMBRES) + " " + pick(APELLIDOS), confianza: 65, objetivo: null },
    reputacion: 50,
    palmares: [],
    historia: [],
    esUsuario: false,
    inventado: false,
    plantillaGenerada: true,   // false = plantilla real 2026/27
    colores: coloresClub(nombre),
  };
  JG.clubes[c.id] = c;
  return c;
}

export { clausulaPorDefecto, coloresClub, nivelInstalacionBase, nuevoClub };
