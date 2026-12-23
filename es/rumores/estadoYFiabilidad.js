// FASES 3-5 — rumores.js (1/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 1/5 de rumores: inicialización del mercado de rumores y fiabilidad de periodistas.
// Procede del monolítico rumores.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - rumoresInit: garantiza JG.prensa.rumores y devuelve el array.
//   - fiabilidadPeriodista: fiabilidad 0.15-0.98 derivada de profesionalidad y confianza.
import { prensaInit } from "../prensa/index.js";
import { JG, clamp } from "../core/index.js";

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

export { fiabilidadPeriodista, rumoresInit };
