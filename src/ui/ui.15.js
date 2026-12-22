              fin(true);
            };
            tx.onerror = () => fin(false);
            tx.onabort = () => fin(false);
            // seguridad: si el navegador nunca dispara callbacks (raro), no colgar
            setTimeout(() => fin(false), 8000);
          } catch (e) { fin(false); }
        }).then((r) => {
          if (r.ok) return r;
          // IDB falló → localStorage
          return _guardarLS(data) ? { ok: true, almacen: "localstorage" } : { ok: false, almacen: null };
        });
      } catch (e) { /* caer a localStorage */ }
    }
    return _guardarLS(data) ? { ok: true, almacen: "localstorage" } : { ok: false, almacen: null };
  });
}
function _guardarLS(data) {
  try { localStorage.setItem("managerFE", JSON.stringify(data)); return true; }
  catch (e) {
    try { localStorage.setItem("managerFE", JSON.stringify({ JG: compactarJGParaGuardado(JG, true), _pid: CONT._pid, _cid: CONT._cid, _tid: CONT._tid, version: "2.0", esquema: SCHEMA_V })); return true; }
    catch (e2) { return false; }   // sin espacio
  }
}
// v2.7: compactar JG antes de guardarlo (la cuota de localStorage es finita)
function compactarJGParaGuardado(jg, minimo) {
  const copia = {};
  for (const k of Object.keys(jg)) copia[k] = jg[k];
  // 1) replays: conservar snapshots/sucesos/alineaciones SOLO del ÚLTIMO
  //    partido (el resto se guarda como resumen: marcador + goles + tarjetas)
  const compactarResultado = (r) => {
    if (!r || r._compacto) return r;
    const c2 = Object.assign({}, r);
    delete c2.snapshots;
    if (c2.sucesos) c2.sucesos = c2.sucesos.filter(s => s.t === "gol" || s.t === "roja" || s.t === "cambio");
    delete c2.alinC; delete c2.alinF;
    if (c2.eventos) c2.eventos = c2.eventos.filter(e => e.tipo === "gol" || e.tipo === "roja" || e.tipo === "amarilla" || e.tipo === "lesion" || e.tipo === "cambio");
    delete c2.stats;
    c2._compacto = true;
    return c2;
  };
  if (copia.resultados && copia.resultados.length) {
    const ultimo = copia.resultados.length - 1;
    copia.resultados = copia.resultados.map((r, i) => i === ultimo ? r : compactarResultado(r));
    if (minimo) copia.resultados = copia.resultados.slice(-40);
  }
  // 2) jugadores: recortar historiales, stats voluminosos y esqueletizar
  //    a los de clubes no simulados (cantera latente / solo gestión)
  if (copia.jugadores) {
    const js = {};
    const miClub = jg.clubUsuario;
    for (const [id, j] of Object.entries(copia.jugadores)) {
      const jc = Object.assign({}, j);
      if (jc.notas && jc.notas.length > 30) jc.notas = jc.notas.slice(-30);
      if (jc.historialGoles && jc.historialGoles.length > 60) jc.historialGoles = jc.historialGoles.slice(-60);
      if (jc.statsPartido && jc.statsPartido.length) jc.statsPartido = jc.statsPartido.slice(-5);
      if (jc._golEstePartido != null) delete jc._golEstePartido;
      const c2 = jg.clubes && jg.clubes[jc.clubId];
      if (minimo && c2 && c2.soloGestion && jc.clubId !== miClub) {
        // AUD-008: el esqueleto conserva los atributos ESENCIALES para que
        // rehidratarJugador() no degenere la calidad real del jugador a 55
        js[id] = { id: jc.id, nombre: jc.nombre, clubId: jc.clubId, pos: jc.pos, edad: jc.edad,
                   mediaBase: jc.mediaBase, potencial: jc.potencial, canterano: jc.canterano || false,
                   attrs: jc.attrs || null, personalidad: jc.personalidad != null ? jc.personalidad : null,
                   contrato: jc.contrato != null ? jc.contrato : null, sueldo: jc.sueldo != null ? jc.sueldo : null,
                   valor: jc.valor != null ? jc.valor : null, _grlBase: jc._grlBase != null ? jc._grlBase : jc.mediaBase };
        continue;
      }
      js[id] = jc;
    }
    copia.jugadores = js;
  }
  // 3) prensa: memoria limitada ya por diseño (25/12 entradas)
  return copia;
}
function aplicarDatosPartida(data) {
  Object.assign(JG, data.JG);
  CONT._pid = data._pid || 5000; CONT._cid = data._cid || 200; CONT._tid = data._tid || 10000;   // v3.3 P8-001: contadores compartidos
  // v2.8 AUD-003: esquema de guardado versionado con migraciones SECUENCIALES.
  // `esquema` es la versión del formato de datos (independiente de la versión
  // comercial del juego); las partidas sin esquema son pre-v2.8 (esquema 0).
  const esquemaAntiguo = data.esquema != null ? data.esquema : 0;
  if (esquemaAntiguo < 1 && data.version !== "2.0") migrarPartidaV2();   // v1.x → v2.0
  if (esquemaAntiguo < 2) migrarEsquema2();    // v2.7 → v2.8: prensa/rumores inicializados
  // v2.7: los esqueletos del guardado mínimo recuperan sus campos vitales
  for (const j of Object.values(JG.jugadores)) {
    if (j.ritmo == null || j.attrs == null) rehidratarJugador(j);
  }
}
// v2.8 AUD-003: migración secuencial 1→2 (v2.7 → v2.8): asegura que la
// prensa y los rumores existen en partidas guardadas antes de la v2.8
function migrarEsquema2() {
  if (!JG.prensa) JG.prensa = {};
  if (!JG.prensa.periodistas) { try { prensaInit(); } catch (e) { /* inicialización perezosa */ } }
