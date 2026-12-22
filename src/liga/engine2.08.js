    }
    JG.resultadosPlayoff.push({ a: aId, b: bId, ida: [ida.gC, ida.gF], vuelta: [vuelta.gC, vuelta.gF], ganador, det });
    ganadores.push(ganador);
  }
  return ganadores;
}
function playoffTorneo(candidatos, nGanadores) {
  let ronda = candidatos.filter(c => c != null);
  let guard = 0;
  while (ronda.length > nGanadores && guard++ < 10) {
    const pares = [];
    for (let i = 0; i + 1 < ronda.length; i += 2) pares.push([ronda[i], ronda[i + 1]]);
    const gan = playoffEliminar(pares);
    if (ronda.length % 2 === 1) gan.push(ronda[ronda.length - 1]);
    ronda = gan;
  }
  return ronda.slice(0, nGanadores);
}

function finDeTemporada() {
  const resumen = { temporada: JG.temporada, movimientos: [], titulos: [], variaciones: [], premios: null };
  evolucionPeriodistas();   // v2.7: la prensa también vive el verano
  rumoresFinTemporada();    // v2.8: el mercado de rumores se renueva
  // higiene de plantillas: sin duplicados dentro de un mismo club
  for (const c of Object.values(JG.clubes)) {
    const vistos = new Set();
    c.plantilla = c.plantilla.filter(id => {
      if (vistos.has(id)) return false;
      vistos.add(id);
      return true;
    });
  }
  for (const comp of COMPETICIONES) {
    const orden = clasificacion(comp.id);
    if (orden.length) {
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
