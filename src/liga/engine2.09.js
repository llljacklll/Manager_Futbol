      }
      resumen.movimientos.push({ id, nombre: c.nombre, de: c.comp, a: destino, tipo: etiqueta });
      c.comp = destino;
      c.nivel = COMPETICIONES.find(x => x.id === destino).nivel;
    }
  };
  mover(desciendenL1, "L2", "descenso");
  mover(subenAL1, "L1", "ascenso");
  mover(subenAL2, "L2", "ascenso");
  repartirGeo(desciendenL2, ["R1G1","R1G2"], "descenso");
  repartirGeo(subenAR1, ["R1G1","R1G2"], "ascenso");
  repartirGeo(desciendenR1, ["R2G1","R2G2","R2G3","R2G4","R2G5"], "descenso");

  reequilibrarLigas();

  // ---- envejecimiento único + evolución ----
  for (const j of Object.values(JG.jugadores)) {
    // cesiones: volver al dueño
    if (j.cedidoDe != null && j.cedidoDe > 0) {
      const dueno = JG.clubes[j.cedidoDe];
      const receptor = j.clubId != null && j.clubId > 0 ? JG.clubes[j.clubId] : null;
      if (receptor && receptor.id !== dueno.id) receptor.plantilla = receptor.plantilla.filter(id => id !== j.id);
      if (dueno) { dueno.plantilla.push(j.id); j.clubId = dueno.id; }
      j.cedidoA = null; j.cedidoDe = null;
    }
    if (j.historial) j.historial.push({ temporada: JG.temporada, club: j.clubId, media: j.mediaBase, pj: j.pj, goles: j.goles });
    const varFija = evolucionMedia(j);
    j.mediaBase = clamp(j.mediaBase + varFija, 40, Math.max(40, Math.min(95, j.potencial)));
    j.valor = valorDesdeMedia(j.mediaBase, j.edad);
    j.edad++;
    j.pj = 0; j.minutos = 0; j.goles = 0; j.asist = 0; j.tarjetasA = 0; j.tarjetasR = 0;
    j.notas = []; j.notaMedia = 0;
    j.energia = 100; j.forma = clamp(50 + rnd(-10, 10), 0, 100);
    j.lesionDias = 0; j.lesionTipo = null; j.sancionPartidos = 0;
    if (j.contrato > 0) j.contrato = Math.max(0, j.contrato);
    // fin de contrato
    if (j.contrato <= 0 && j.clubId != null && j.clubId > 0) {
      const c = JG.clubes[j.clubId];
      const enPlantilla = c && c.plantilla.includes(j.id);
      const perdidos = c ? c.plantilla.filter(id => JG.jugadores[id] && JG.jugadores[id].contrato <= 0).length : 0;
      const probRenovar = perdidos > 5 ? 0.85 : 0.6;   // si se queda sin plantilla, renueva casi todo
      if (c && !c.esUsuario && enPlantilla && Math.random() < probRenovar && j.mediaBase >= c.fuerza - 10) {
        j.contrato = rndInt(2, 4) * DIAS_ANIO;
      } else if (enPlantilla) {
        j.clubId = null; j.sueldo = 0; j.contrato = 0;
        j.cedidoA = null; j.cedidoDe = null;
        c.plantilla = c.plantilla.filter(id => id !== j.id);
      }
    }
    if (j.clubId == null && j.edad > 38) delete JG.jugadores[j.id];
  }

  // canteranos de 18: promoción o salida (clubes IA), aviso al usuario
  for (const c of Object.values(JG.clubes)) {
    for (const id of c.cantera.slice()) {
      const j = JG.jugadores[id];
      if (!j) { c.cantera = c.cantera.filter(x => x !== id); continue; }
      if (j.edad >= 18) {
        if (!c.esUsuario) {
          if (j.mediaBase >= c.fuerza - 12 || c.plantilla.length < 20) promoverCanterano(c, j, "plantilla");
          else liberarCanterano(c, j);
        } else {
          liberarCanterano(c, j);
          JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: j.nombre + " deja la cantera",
            texto: j.nombre + " cumplió 18 años sin ser promocionado y queda como agente libre." });
        }
      }
    }
  }
  // sanear clubes IA endeudados: VENDER (no liberar) hasta -5M€ como mucho,
  // respetando siempre un mínimo de 16 jugadores; después reponer con agentes
  // libres baratos si hiciera falta.
  for (const c of Object.values(JG.clubes)) {
    if (c.esUsuario) continue;
    let guard = 0;
    while (c.dinero < -5 && guard++ < 10 && c.plantilla.length > 16) {
      const vendible = c.plantilla.map(id => JG.jugadores[id])
        .filter(j => j && j.cedidoA == null && !j.cedidoDe)
        .sort((a, b) => b.valor - a.valor)[0];
      if (!vendible) break;
      const compradores = Object.values(JG.clubes).filter(x =>
        !x.esUsuario && x.id !== c.id && x.nivel <= c.nivel && x.dinero > 25 &&
        presupuestoDisponible(x) > valorReal(vendible) && x.plantilla.length < 26);
      if (compradores.length) {
        ejecutarTraspaso(c, compradores[0], vendible, valorReal(vendible), { sueldo: null, anios: 3 });
      } else {
        // sin comprador: bajar sueldo del caro (renovación a la baja)
        vendible.sueldo = +(vendible.sueldo * 0.5).toFixed(3);
        break;   // evitar bucles: una renovación a la baja por temporada
      }
    }
    // reponer si el saneamiento dejó la plantilla corta
    if (c.plantilla.length < 16) rellenarPlantilla(c, 17);
  }

  evaluarDirectivas(resumen);
  // relleno final de emergencia para TODOS los clubes (incluido el usuario)
  for (const c of Object.values(JG.clubes)) {
    if (c.plantilla.length < 15) {
      const antes = c.plantilla.length;
      rellenarPlantilla(c, 16);
      if (c.esUsuario && c.plantilla.length > antes) {
        JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Fichajes de urgencia",
          texto: "La plantilla quedó en " + antes + " jugadores tras el mercado de verano y el club ha incorporado " + (c.plantilla.length - antes) + " refuerzos de emergencia." });
      }
    }
  }
  JG.temporada++;
  iniciarTemporada();
  return resumen;
}

function premiosIndividuales() {
  const premios = { pichichi: null, mejorJoven: null, porComp: {} };
  const jugadores = Object.values(JG.jugadores).filter(j => j.pj >= 10);
  const goleadores = jugadores.slice().sort((a, b) => b.goles - a.goles);
  if (goleadores.length) premios.pichichi = { id: goleadores[0].id, nombre: goleadores[0].nombre, goles: goleadores[0].goles };
  const jovenes = jugadores.filter(j => j.edad <= 21).sort((a, b) => b.notaMedia - a.notaMedia);
  if (jovenes.length) premios.mejorJoven = { id: jovenes[0].id, nombre: jovenes[0].nombre, nota: +jovenes[0].notaMedia.toFixed(1) };
  for (const comp of COMPETICIONES) {
    const idsClub = new Set(Object.values(JG.clubes).filter(cl => cl.comp === comp.id).map(cl => cl.id));
    const g = jugadores.filter(j => j.clubId != null && idsClub.has(j.clubId))
      .sort((a, b) => b.goles - a.goles).slice(0, 3)
      .map(j => ({ id: j.id, nombre: j.nombre, goles: j.goles, club: j.clubId }));
    if (g.length) premios.porComp[comp.id] = g;
  }
  return premios;
}
function fijarObjetivos() {
  for (const c of Object.values(JG.clubes)) {
    const tam = clasificacion(c.comp).length || 20;
    const fuerzaRel = c.fuerza - (c.nivel === 1 ? 80 : c.nivel === 2 ? 66 : 59);
    let objetivo;
    if (fuerzaRel > 5) objetivo = { tipo: "titulo", texto: "luchar por el título", umbral: 3 };
    else if (fuerzaRel > 0) objetivo = { tipo: "arriba", texto: "clasificarse en la parte alta", umbral: Math.ceil(tam * 0.25) };
    else if (fuerzaRel > -5) objetivo = { tipo: "mitad", texto: "quedar en la mitad de la tabla", umbral: Math.ceil(tam * 0.55) };
    else objetivo = { tipo: "salvacion", texto: "mantener la categoría", umbral: tam - 3 };
    c.directiva.objetivo = objetivo;
  }
}
function evaluarDirectivas(resumen) {
  for (const c of Object.values(JG.clubes)) {
    const orden = clasificacion(c.comp);
    const pos = orden.findIndex(e => e.id === c.id) + 1;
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
