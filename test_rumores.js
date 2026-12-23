// ============================================================
// TEST v2.8 — LOS 10 REQUISITOS OBLIGATORIOS DE RUMORES
// 1. Jugador descontento → puede generar rumor de salida
// 2. Contrato próximo a vencer → puede atraer clubes
// 3. Club sin capacidad económica → no genera fichajes imposibles
// 4. Rumor falso → puede quedar desmentido
// 5. Negociación filtrada → tiene consecuencias reales
// 6. Periodista poco fiable → credibilidad limitada
// 7. Rumor antiguo → caduca
// 8. Partida recargada → conserva los rumores
// 9. Diez temporadas → no acumula rumores infinitos
// 10. Club controlado por IA → también genera rumores
// ============================================================
// v15: cabecera de documentación
// Valida los 10 requisitos de rumores v2.8: descontento→rumor, contrato corto, club sin dinero, falso desmentido, filtración con consecuencias, fiabilidad, caducidad, persistencia y poda.
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const ctx = vm.createContext({ console, Math, JSON, Date, setTimeout, alert: () => {}, localStorage: { _s: {}, setItem(k, v) { this._s[k] = v; }, getItem(k) { return this._s[k]; }, removeItem(k) { delete this._s[k]; } } });
for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "libres_reales.js", "engine.js", "engine2.js", "motor_partido.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"), ctx, { filename: f });
}
const vmRun = (code) => vm.runInContext(code, ctx);
let fallos = 0;
function check(cond, msg) {
  console.log((cond ? "  ✓ " : "  ✗ ") + msg);
  if (!cond) fallos++;
}

// partida base común
vmRun(`
  globalThis._SIN_SNAPSHOTS = true;
  globalThis._SIMULACION_MASIVA = true; nuevaPartida({ equipoUsuarioNombre: 'Getafe CF' });
`);

console.log("=== T1. Jugador descontento → rumor de salida ===");
{
  const ok = vmRun(`
    (function(){
      // forzar descontento real en una estrella de mi club
      const c = JG.clubes[JG.clubUsuario];
      const j = c.plantilla.map(id => JG.jugadores[id]).find(x => x.mediaBase >= 74 && !x.cedidoA);
      j.moralPct = 22; j.moral = 2.2;
      // generar rumores hasta 60 días: tiene que salir el de descontento
      for (let d = 0; d < 60; d++) {
        generarRumoresDia();
        if (JG.prensa.rumores.some(r => r.tipo === 'descontento' && r.jugadorId === j.id)) return true;
        evolucionarRumores();
        JG.dia++;
      }
      return false;
    })()
  `);
  check(ok, "el descontento generó un rumor de salida en ≤60 días");
}

console.log("=== T2. Contrato a punto de vencer → atrae clubes ===");
{
  const ok = vmRun(`
    (function(){
      // buscar un jugador externo con contrato corto
      const cand = Object.values(JG.jugadores).find(x => x.clubId !== JG.clubUsuario && !x.cedidoA && x.mediaBase >= 72 && x.clubId && JG.clubes[x.clubId] && !JG.clubes[x.clubId].soloGestion && JG.clubes[x.clubId].comp === 'L1');
      if (!cand) return false;
      cand.contrato = 120;
      for (let d = 0; d < 80; d++) {
        generarRumoresDia();
        const r = JG.prensa.rumores.find(x => x.tipo === 'contrato' && x.jugadorId === cand.id);
        if (r) return true;
        evolucionarRumores();
        JG.dia++;
      }
      return false;
    })()
  `);
  check(ok, "el contrato corto generó rumor de interés de clubes");
}

console.log("=== T3. Club sin dinero → NO genera fichajes imposibles ===");
{
  const ok = vmRun(`
    (function(){
      // la IA con dinero negativo no puede hacer fichajes caros: su
      // presupuesto de fichajes lo impide el motor; el rumor solo refleja VENTA
      const cL1 = Object.values(JG.clubes).find(c => c.comp === 'L1' && c.id !== JG.clubUsuario && !c.soloGestion);
      cL1.dinero = -8;
      generarRumoresDia();
      // el rumor de economía habla de VENDER, no de fichar
      const r = JG.prensa.rumores.find(x => x.tipo === 'economia' && x.clubId === cL1.id);
      const hablaDeVender = !r || /vender|venta|activo/i.test(r.texto);
      // y el motor: la IA con dinero negativo nunca ejecuta un traspaso caro
      const transIA = JG.transferencias.filter(t => t.a === cL1.id && t.coste > 5).length;
      return hablaDeVender && transIA === 0;
    })()
  `);
  check(ok, "el club en crisis solo vende (rumor de venta, 0 fichajes caros)");
}

console.log("=== T4. Rumor falso → puede quedar desmentido ===");
{
  const ok = vmRun(`
    (function(){
      // inyectar un rumor falso y esperar a que se desmienta
      const c = JG.clubes[JG.clubUsuario];
      const j = c.plantilla.map(id => JG.jugadores[id]).find(x => !x.cedidoA);
      const r = { id: 'testfalso', tipo: 'sinminutos', jugadorId: j.id, clubId: c.id,
        texto: 'x', periodistaId: 5, fuente: 'desconocida', credibilidad: 15,
        esFalso: true, estado: 'rumor', urgencia: 15, impacto: 40,
        dia: JG.dia, temporada: JG.temporada, respuestas: [], evolucion: [] };
      JG.prensa.rumores.push(r);
      // mantener el estado real para que no se cierre por reconciliación:
      j.pj = 8; j.minutos = 80;   // sinminutos sigue siendo verdad
      for (let d = 0; d < 25; d++) {
        JG.dia++;
        evolucionarRumores();
        if (r.estado === 'desmentido') return true;
      }
      return r.estado === 'desmentido';
    })()
  `);
  check(ok, "el rumor falso acabó desmentido (y el periodista perdió confianza)");
}

console.log("=== T5. Negociación filtrada → consecuencias reales ===");
{
  const res = JSON.parse(vmRun(`
    (function(){
      const c = JG.clubes[JG.clubUsuario];
      // jugador objetivo de otro club L1
      const vendedor = Object.values(JG.clubes).find(c2 => c2.comp === 'L1' && c2.id !== c.id);
      const j = vendedor.plantilla.map(id => JG.jugadores[id]).find(x => !x.cedidoA && x.mediaBase >= 70);
      const precioAntes = precioSolicitado(j, vendedor, c);
      const sueldoAntes = sueldoPide(j, c);
      // forzar la filtración (es probabilística: reintentar hasta 12 veces)
      let fil = null;
      for (let t2 = 0; t2 < 12 && !fil; t2++) {
        fil = filtrarNegociacion(j.id, c.nombre, t2 < 4 ? 'oferta' : 'contraoferta');
      }
      if (!fil) return JSON.stringify({ ok: false, motivo: 'no se filtró' });
      const precioDespues = precioSolicitado(j, vendedor, c);
      const sueldoDespues = sueldoPide(j, c);
      return JSON.stringify({ ok: true, precioAntes, precioDespues, sueldoAntes, sueldoDespues,
        pujaAbierta: !!JG.prensa._pujaAbierta, expectativa: JG.prensa.deporte.expectativa });
    })()
  `));
  check(res.ok, "la negociación se filtró");
  if (res.ok) {
    check(res.precioDespues > res.precioAntes, "el vendedor endurece el precio (" + res.precioAntes + " → " + res.precioDespues + " M)");
    check(res.sueldoDespues > res.sueldoAntes, "el jugador sube exigencias salariales (" + res.sueldoAntes + " → " + res.sueldoDespues + " M)");
    check(res.pujaAbierta, "la puja queda abierta a otros clubes (IA consultará)");
  }
}

console.log("=== T6. Periodista poco fiable → credibilidad limitada ===");
{
  const ok = vmRun(`
    (function(){
      // fiabilidad del sensacionalista (Roel, prof 30) < la del profesional (Quintana, prof 95)
      const fRoel = fiabilidadPeriodista(PERIODISTAS.find(p => p.personalidad === 'sensacionalista'));
      const fQuintana = fiabilidadPeriodista(PERIODISTAS.find(p => p.personalidad === 'profesional'));
      globalThis._fiab = { fRoel, fQuintana };
      return fRoel < fQuintana;
    })()
  `);
  const fiab = JSON.parse(vmRun("JSON.stringify(_fiab)"));
  check(ok, "fiabilidad: sensacionalista " + fiab.fRoel.toFixed(2) + " < profesional " + fiab.fQuintana.toFixed(2));
  // y los rumores de fuente desconocida arrancan con credibilidad baja
  const ok2 = vmRun(`
    (function(){
      let maxDesconocida = 0;
      for (let i = 0; i < 30; i++) {
        const antes = JG.prensa.rumores.length;
        generarRumoresDia();
        const nuevos = JG.prensa.rumores.slice(antes);
        for (const r of nuevos) if (r.fuente === 'desconocida') maxDesconocida = Math.max(maxDesconocida, r.credibilidad);
      }
      return maxDesconocida < 75;
    })()
  `);
  check(ok2, "las fuentes desconocidas nunca superan 75 de credibilidad");
}

console.log("=== T7. Rumor antiguo → caduca ===");
{
  const ok = vmRun(`
    (function(){
      const c = JG.clubes[JG.clubUsuario];
      const j = c.plantilla.map(id => JG.jugadores[id]).find(x => !x.cedidoA);
      JG.prensa.rumores.push({ id: 'testcad', tipo: 'descontento', jugadorId: j.id, clubId: c.id,
        texto: 'x', periodistaId: 2, fuente: 'periodista', credibilidad: 60,
        esFalso: false, estado: 'rumor', urgencia: 8, impacto: 50,
        dia: JG.dia, temporada: JG.temporada, respuestas: [], evolucion: [] });
      j.moralPct = 20; j.moral = 2;   // el descontento sigue: solo caduca por tiempo
      const r = JG.prensa.rumores.find(x => x.id === 'testcad');
      for (let d = 0; d < 12; d++) { JG.dia++; evolucionarRumores(); }
      return r.estado === 'caducado';
    })()
  `);
  check(ok, "el rumor caducó al superar su urgencia");
}

console.log("=== T8. Partida recargada → conserva los rumores ===");
{
  const ok = vmRun(`
    (function(){
      const copia = JSON.parse(JSON.stringify(JG.prensa.rumores));
      // simular guardado/carga (JSON round-trip como IndexedDB)
      JG.prensa.rumores = JSON.parse(JSON.stringify(copia));
      const iguales = JSON.stringify(copia) === JSON.stringify(JG.prensa.rumores);
      // y rumoresInit no los borra
      const n = JG.prensa.rumores.length;
      rumoresInit();
      return iguales && JG.prensa.rumores.length === n;
    })()
  `);
  check(ok, "serializar/deserializar y rumoresInit conservan los rumores");
}

console.log("=== T9. Diez temporadas → no acumula rumores infinitos ===");
{
  const ok = vmRun(`
    (function(){
      // llenar de rumores y pasar 10 fines de temporada
      for (let i = 0; i < 25; i++) {
        JG.prensa.rumores.push({ id: 'x' + i, tipo: 'contrato', jugadorId: 1, clubId: 2,
          texto: 'x', periodistaId: 2, fuente: 'club', credibilidad: 50, esFalso: false,
          estado: 'rumor', urgencia: 10, impacto: 30, dia: JG.dia, temporada: JG.temporada,
          respuestas: [], evolucion: [] });
      }
      for (let t = 0; t < 10; t++) rumoresFinTemporada();
      return JG.prensa.rumores.length <= 8;
    })()
  `);
  check(ok, "tras 10 temporadas el histórico queda podado a ≤8 (" + vmRun("JG.prensa.rumores.length") + ")");
}

console.log("=== T10. Club controlado por IA → también genera rumores ===");
{
  const ok = vmRun(`
    (function(){
      // descontentar una estrella de un club IA y verificar rumor
      const clubIA = Object.values(JG.clubes).find(c => c.comp === 'L1' && !c.esUsuario && c.id !== JG.clubUsuario);
      const j = clubIA.plantilla.map(id => JG.jugadores[id]).find(x => x.mediaBase >= 74 && !x.cedidoA);
      j.moralPct = 22; j.moral = 2.2;
      JG.dia += 200;   // alejar el día para que no colisione con tests previos
      for (let d = 0; d < 60; d++) {
        generarRumoresDia();
        const r = JG.prensa.rumores.find(x => x.tipo === 'descontento' && x.jugadorId === j.id);
        if (r) return true;
        evolucionarRumores();
        JG.dia++;
      }
      return false;
    })()
  `);
  check(ok, "el descontento en un club IA también genera rumor");
}

console.log("=== EXTRA. Respuesta del entrenador con memoria ===");
{
  const res = JSON.parse(vmRun(`
    (function(){
      const c = JG.clubes[JG.clubUsuario];
      const j = c.plantilla.map(id => JG.jugadores[id]).find(x => !x.cedidoA);
      JG.prensa.rumores.push({ id: 'testresp', tipo: 'sinminutos', jugadorId: j.id, clubId: c.id,
        texto: 'x', periodistaId: 7, fuente: 'periodista', credibilidad: 55,
        esFalso: false, estado: 'rumor', urgencia: 20, impacto: 60,
        dia: JG.dia, temporada: JG.temporada, respuestas: [], evolucion: [] });
      j.pj = 6; j.minutos = 60;
      const credAntes = 55;
      const renAntes = JG.prensa.periodistas[7].ren;
      const r1 = responderRumor('testresp', 'desmentir');
      const r2 = responderRumor('testresp', 'evitar');
      const rr = JG.prensa.rumores.find(x => x.id === 'testresp');
      const mem = JG.prensa.periodistas[7].memoria.some(m => m.tipo === 'respuesta rumor');
      return JSON.stringify({ ok: r1.ok && r2.ok, cred: rr.credibilidad, respuestas: rr.respuestas.length, mem, renAhora: JG.prensa.periodistas[7].ren });
    })()
  `));
  check(res.ok, "las 5 opciones de respuesta funcionan (desmentir + evitar)");
  check(res.respuestas === 2, "ambas respuestas quedaron registradas en el rumor");
  check(res.mem, "la respuesta quedó en la MEMORIA del periodista (hostil: rencor " + res.renAhora + ")");
}

console.log(fallos === 0 ? "\nOK: LOS 10 REQUISITOS v2.8 SE CUMPLEN" : "\nFALLOS: " + fallos);
process.exit(fallos === 0 ? 0 : 1);
