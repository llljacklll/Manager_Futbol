      resumen.titulos.push({ comp: comp.id, campeon: orden[0].id, nombre: orden[0].nombre });
      const club = JG.clubes[orden[0].id];
      const nombreTitulo = comp.id === "L1" ? "Liga EA Sports" : comp.id === "L2" ? "Liga Hypermotion" : comp.nombre;
      club.palmares.push({ temporada: JG.temporada, titulo: nombreTitulo });
    }
  }
  JG.campeonLiga = clasificacion("L1")[0] ? clasificacion("L1")[0].id : null;
  JG.subcampeonLiga = clasificacion("L1")[1] ? clasificacion("L1")[1].id : null;
  resumen.premios = premiosIndividuales();
  JG.resultadosPlayoff = [];

  const ordenL1 = clasificacion("L1"), ordenL2 = clasificacion("L2");
  const desciendenL1 = ordenL1.slice(-3).map(e => e.id);
  const subenAL1 = ordenL2.slice(0, 2).map(e => e.id).concat(playoffTorneo(ordenL2.slice(2, 6).map(e => e.id), 1));
  const subenAL1Set = new Set(subenAL1.filter(x => x != null));
  const desciendenL2 = ordenL2.slice(-4).map(e => e.id).filter(id => !subenAL1Set.has(id));
  const subenAL2 = [];
  for (const g of ["R1G1","R1G2"]) {
    const noFil = clasificacion(g).filter(e => !JG.clubes[e.id].filialDe);
    subenAL2.push((noFil[0] || clasificacion(g)[0]).id);
  }
  const playoffR1 = [];
  for (const g of ["R1G1","R1G2"]) playoffR1.push(...clasificacion(g).filter(e => !JG.clubes[e.id].filialDe).slice(1, 5).map(e => e.id));
  subenAL2.push(...playoffTorneo(playoffR1, 2));
  const subenAL2Set = new Set(subenAL2.filter(x => x != null));
  const desciendenR1 = [];
  for (const g of ["R1G1","R1G2"]) desciendenR1.push(...clasificacion(g).slice(-4).map(e => e.id).filter(id => !subenAL2Set.has(id)));
  const subenAR1 = [];
  for (const g of ["R2G1","R2G2","R2G3","R2G4","R2G5"]) {
    const noFil = clasificacion(g).filter(e => !JG.clubes[e.id].filialDe);
    subenAR1.push((noFil[0] || clasificacion(g)[0]).id);
  }
  const playoffR2 = [];
  for (const g of ["R2G1","R2G2","R2G3","R2G4","R2G5"]) playoffR2.push(...clasificacion(g).filter(e => !JG.clubes[e.id].filialDe).slice(1, 5).map(e => e.id));
  subenAR1.push(...playoffTorneo(playoffR2, 3));

  const yaMovidos = new Set();
  const mover = (ids, destino, etiqueta) => {
    for (const id of ids) {
      if (id == null || yaMovidos.has(id)) continue;
      const c = JG.clubes[id];
      if (!c) continue;
      yaMovidos.add(id);
      resumen.movimientos.push({ id, nombre: c.nombre, de: c.comp, a: destino, tipo: etiqueta });
      c.comp = destino;
      c.nivel = COMPETICIONES.find(x => x.id === destino).nivel;
    }
  };
  const repartirGeo = (ids, grupos, etiqueta) => {
    for (const id of ids) {
      if (id == null || yaMovidos.has(id)) continue;
      const c = JG.clubes[id];
      if (!c) continue;
      yaMovidos.add(id);
      let destino = grupos[0], mejor = -Infinity;
      for (const g of grupos) {
        const miembros = Object.values(JG.clubes).filter(x => x.comp === g);
        const score = miembros.filter(x => x.ccaa === c.ccaa).length * 3 - miembros.length * 0.5;
        if (score > mejor) { mejor = score; destino = g; }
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
