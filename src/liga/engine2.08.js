    const obj = c.directiva.objetivo;
    if (!pos || !obj) continue;
    const cumplido = pos <= obj.umbral;
    if (c.esUsuario) {
      const delta = cumplido ? 10 + (obj.umbral - pos) : -(6 + (pos - obj.umbral) * 0.8);
      c.directiva.confianza = clamp(c.directiva.confianza + delta, 0, 100);
      if (c.directiva.confianza <= 20) {
        JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "⚠️ La directiva está muy molesta",
          texto: "El presidente " + c.directiva.presidente + " amenaza con destituirte si no mejoran los resultados." });
      }
    } else {
      c.reputacion = clamp(c.reputacion + (cumplido ? 3 : -4) + (pos === 1 ? 8 : 0), 5, 95);
    }
    resumen.variaciones.push({ id: c.id, nombre: c.nombre, pos, objetivo: obj.texto, cumplido, confianza: c.directiva.confianza });
  }
}

function gruposDeNivel(nivel) {
  if (nivel === 3) return ["R1G1","R1G2"];
  if (nivel === 4) return ["R2G1","R2G2","R2G3","R2G4","R2G5"];
  return null;
}
function reequilibrarLigas() {
  // ESTRATEGIA POR NIVELES (determinista):
  // 1) Ajustar filiales (siempre por debajo del padre).
  // 2) Por cada nivel de 1 a 4, ajustar el TOTAL de clubes del nivel al
  //    tamaño requerido (20 + 22 + 40 + 90 = 172):
  //      - sobra: bajar al último clasificado no filial-conflictivo
  //      - falta: subir al mejor clasificado de la categoría inferior
  // 3) Repartir los grupos RFEF por CCAA manteniendo sus tamaños exactos.
  // 4) Verificación final grupo a grupo.
  const meta = { L1: 20, L2: 22, R1G1: 20, R1G2: 20, R2G1: 18, R2G2: 18, R2G3: 18, R2G4: 18, R2G5: 18 };
  const contar = (g) => Object.values(JG.clubes).filter(c => c.comp === g && !c.soloGestion).length;
  const nivelDe = (g) => COMPETICIONES.find(x => x.id === g).nivel;
  const ordenMerito = (g) => clasificacion(g).map(e => e.id);

  // ---- 1) filiales ----
  for (let guard = 0; guard < 6; guard++) {
    let movido = false;
    for (const fil of Object.values(JG.clubes)) {
      if (!fil.filialDe || fil.soloGestion) continue;
      const padre = Object.values(JG.clubes).find(p => p.nombre === fil.filialDe);
      if (!padre || fil.nivel > padre.nivel) continue;
      const nivelDestino = padre.nivel + 1;
      if (nivelDestino > 4) {
        if (padre.nivel === 4 && fil.comp === padre.comp) {
          const otros = gruposDeNivel(4).filter(g => g !== padre.comp && contar(g) < meta[g]);
          if (otros.length) { fil.comp = otros[0]; movido = true; }
        }
        continue;
      }
      const grupos = gruposDeNivel(nivelDestino);
      if (grupos) {
        const destino = grupos.reduce((best, g) =>
          Object.values(JG.clubes).filter(x => x.comp === g && x.ccaa === fil.ccaa).length * 3 - contar(g) * 0.5
          > Object.values(JG.clubes).filter(x => x.comp === best && x.ccaa === fil.ccaa).length * 3 - contar(best) * 0.5 ? g : best, grupos[0]);
        if (destino !== fil.comp) { fil.comp = destino; fil.nivel = nivelDestino; movido = true; }
      } else if (nivelDestino === 2 && fil.comp !== "L2") {
        fil.comp = "L2"; fil.nivel = 2; movido = true;
      }
    }
    if (!movido) break;
  }

  // ---- 2) ajuste por niveles de arriba abajo ----
  const totalNivel = (n) => Object.values(JG.clubes).filter(c => c.nivel === n && !c.soloGestion).length;
  const metaNivel = { 1: 20, 2: 22, 3: 40, 4: 90 };
  for (const nivel of [1, 2, 3]) {
    let guard = 0;
    // sobra en el nivel: bajar al peor
    while (totalNivel(nivel) > metaNivel[nivel] && guard++ < 30) {
      const grupos = nivel === 1 ? ["L1"] : nivel === 2 ? ["L2"] : ["R1G1","R1G2"];
      // elegir el club peor clasificado de todo el nivel (último de la peor tabla)
      let victima = null;
      for (const g of grupos) {
        const orden = ordenMerito(g);
        for (let i = orden.length - 1; i >= 0; i--) {
          const c = JG.clubes[orden[i]];
          if (!c || c.nivel !== nivel || c.soloGestion) continue;
          const padre = c.filialDe ? Object.values(JG.clubes).find(p => p.nombre === c.filialDe) : null;
          if (padre && nivel + 1 <= padre.nivel) continue;   // conflicto filial
          victima = c; break;
        }
        if (victima) break;
      }
      if (!victima) break;
      // destino: grupo del nivel+1 con hueco (por CCAA)
      const gruposDest = nivel + 1 === 2 ? ["L2"] : gruposDeNivel(nivel + 1);
      let destino = gruposDest[0];
      if (gruposDest.length > 1) {
        destino = gruposDest.reduce((best, g) =>
          Object.values(JG.clubes).filter(x => x.comp === g && x.ccaa === victima.ccaa).length * 3 - contar(g) * 0.5
          > Object.values(JG.clubes).filter(x => x.comp === best && x.ccaa === victima.ccaa).length * 3 - contar(best) * 0.5 ? g : best, gruposDest[0]);
      }
      victima.comp = destino;
      victima.nivel = nivel + 1;
    }
    guard = 0;
    // falta en el nivel: subir al mejor de la inferior
    while (totalNivel(nivel) < metaNivel[nivel] && guard++ < 30) {
      const grupos = nivel === 1 ? ["L1"] : nivel === 2 ? ["L2"] : ["R1G1","R1G2"];
      const gruposAbajo = nivel === 1 ? ["L2"] : nivel === 2 ? ["R1G1","R1G2"] : gruposDeNivel(4);
      let mejorCand = null, mejorPts = -1;
      for (const g of gruposAbajo) {
        for (const id of ordenMerito(g)) {
          const c = JG.clubes[id];
          if (!c || c.nivel !== nivel + 1 || c.soloGestion) continue;
          const e = JG.tablas[g] && JG.tablas[g][id];
          const pts = e ? e.pts : 0;
          if (pts <= mejorPts) continue;
          if (c.filialDe) {
            const padre = Object.values(JG.clubes).find(p => p.nombre === c.filialDe);
            if (padre && nivel <= padre.nivel) continue;
          }
          mejorCand = c; mejorPts = pts;
        }
      }
      if (!mejorCand) break;
      const destino = grupos.reduce((best, g) => contar(g) < contar(best) ? g : best, grupos[0]);
      mejorCand.comp = destino;
      mejorCand.nivel = nivel;
    }
  }

  // ---- 3) reparto de grupos RFEF por CCAA (tamaños exactos) ----
  for (const nivel of [3, 4]) {
    const grupos = gruposDeNivel(nivel);
    const metaG = nivel === 3 ? 20 : 18;
    let guard = 0;
    while (guard++ < 40) {
      const tams = grupos.map(g => contar(g));
      if (tams.every(t => t === metaG)) break;
      const iMax = tams.indexOf(Math.max(...tams)), iMin = tams.indexOf(Math.min(...tams));
      if (iMax === iMin || tams[iMax] <= metaG) break;
      const miembros = Object.values(JG.clubes).filter(c => c.comp === grupos[iMax]);
      const candidato = miembros.slice().sort((a, b) =>
        miembros.filter(x => x.ccaa === a.ccaa).length - miembros.filter(x => x.ccaa === b.ccaa).length)[0];
      if (!candidato) break;
      candidato.comp = grupos[iMin];
    }
  }

  // ---- 4) verificación grupo a grupo (garantía) ----
  for (let guard = 0; guard < 40; guard++) {
    const grupos = ["L1","L2","R1G1","R1G2","R2G1","R2G2","R2G3","R2G4","R2G5"];
    const conExceso = grupos.filter(g => contar(g) > meta[g]);
    const conHueco = grupos.filter(g => contar(g) < meta[g]);
    if (!conExceso.length || !conHueco.length) break;
    const destino = conHueco[0];
    const origen = conExceso.reduce((best, g) =>
      Math.abs(nivelDe(g) - nivelDe(destino)) < Math.abs(nivelDe(best) - nivelDe(destino)) ? g : best, conExceso[0]);
    const orden = ordenMerito(origen);
    let movido = null;
    for (let i = orden.length - 1; i >= 0; i--) {
      const c = JG.clubes[orden[i]];
      const padre = c.filialDe ? Object.values(JG.clubes).find(p => p.nombre === c.filialDe) : null;
      if (padre && nivelDe(destino) <= padre.nivel) continue;
      movido = c; break;
    }
    if (!movido) break;
    movido.comp = destino;
    movido.nivel = nivelDe(destino);
  }
}

function evolucionMedia(j) {
  const minJugados = j.minutos > 900 ? 15 : j.minutos > 300 ? 5 : j.pj >= 5 ? 3 : 0;
  let d = 0;
  if (j.edad <= 21) d = minJugados >= 15 ? rnd(1, 3.5) : minJugados >= 5 ? rnd(0.5, 2) : rnd(-0.5, 1.2);
  else if (j.edad <= 24) d = minJugados >= 15 ? rnd(0.5, 2.2) : minJugados >= 5 ? rnd(0, 1.5) : rnd(-0.5, 0.5);
  else if (j.edad <= 28) d = minJugados >= 10 ? rnd(-0.3, 1.2) : rnd(-1, 0.5);
  else if (j.edad <= 31) d = minJugados >= 10 ? rnd(-1.5, 0.6) : rnd(-2, 0);
  else d = minJugados >= 10 ? rnd(-3, 0) : rnd(-3.5, -0.5);
  if (j.mediaBase >= j.potencial) d = Math.min(d, 0);
  if (j.notaMedia >= 7.2 && j.pj >= 10) d += 0.8;
  if (j.notaMedia < 5.8 && j.pj >= 10) d -= 0.8;
  return Math.round(d);
}

// ============================================================
// ARRANQUE DE TEMPORADA E INICIO DE PARTIDA
// ============================================================
function caducarOfertasRecibidas() {
  if (!Array.isArray(JG.ofertasRecibidas)) return;
  const clubId = JG.clubUsuario;
  for (const of of JG.ofertasRecibidas) {
    if (of.estado === "pendiente") {
      const j = JG.jugadores && JG.jugadores[of.jugador];
      if ((of.expira != null && JG.dia > of.expira) || !j || j.clubId !== clubId) {
        of.estado = "caducada";
      }
    }
    if (of.tipo === "cesion" && !of.resuelta) {
      const j = JG.jugadores && JG.jugadores[of.jugador];
      if (!j || j.clubId !== clubId || j.cedidoA != null || (of.dia != null && JG.dia - of.dia > 30)) {
        of.resuelta = true;
      }
    }
  }
}

function iniciarTemporada() {
  JG.dia = 1;
  JG.resultados = [];
  JG.resultadosPlayoff = [];
  JG.tablas = {};
  JG.calendarios = {};
  JG.jornadas = {};
  JG.plan = planificarTemporada();     // días ALEATORIOS por jornada (feedback usuario)
  for (const comp of COMPETICIONES) {
    const ids = Object.values(JG.clubes).filter(c => c.comp === comp.id && !c.soloGestion).map(c => c.id);
    if (ids.length < 2) continue;
    const ida = generarCalendario(ids);
    const vuelta = ida.map(jor => jor.map(p => [p[1], p[0]]));
    // barajar el orden de las jornadas de ida y vuelta para más variedad
    for (const bloq of [ida, vuelta]) {
      for (let i = bloq.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [bloq[i], bloq[k]] = [bloq[k], bloq[i]];
      }
    }
    JG.calendarios[comp.id] = ida.concat(vuelta);
    JG.jornadas[comp.id] = 0;
