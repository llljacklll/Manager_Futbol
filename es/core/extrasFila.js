// v4.3 — extras de Transfermarkt (nacionalidad y fin de contrato) para el cargador de plantillas.
import { DIAS_TEMPORADA } from "./constantes.js";

// v4.3: extras de Transfermarkt en las filas de plantilla: {n: nacionalidad, ns: [todas], c: "AAAA-MM-DD", id: id Transfermarkt}
export const USAR_CONTRATOS_TM = false;  // true = usa el vencimiento real de TM para el contador de contrato (ver LEEME_DATOS.md); false = contratos aleatorios como antes
export function contratoDesdeFecha(fin) {
  // el calendario del juego tiene 300 días por temporada (10 ago → fin de temporada = 30 jun):
  // un contrato que vence el 30-jun-Y caduca justo al acabar la temporada Y.
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fin || "");
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const finT = y => Date.UTC(y, 5, 30);
  let y = 2027;
  while (t > finT(y) && y < 2045) y++;
  const ini = y === 2027 ? Date.UTC(2026, 7, 10) : finT(y - 1);
  const frac = Math.max(0.05, Math.min(1, (t - ini) / (finT(y) - ini)));
  return Math.max(15, Math.round(DIAS_TEMPORADA * ((y - 2027) + frac)));
}
export function aplicarExtrasFila(j, fila) {
  const ex = fila.find(x => x && typeof x === "object" && !Array.isArray(x));
  if (!ex) return;
  if (ex.n) { j.nacionalidad = ex.n; j.nacionalidades = ex.ns || [ex.n]; }
  if (ex.id) j.tmId = ex.id;
  if (ex.c) j.finContratoTM = ex.c;   // el vencimiento real de TM se guarda siempre (dato de la BD)
  if (USAR_CONTRATOS_TM && ex.c) { const d = contratoDesdeFecha(ex.c); if (d != null) j.contrato = d; }
}
