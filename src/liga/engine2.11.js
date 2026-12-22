    const fil = nuevoClub(def, c.nivel === 1 ? "R1G1" : c.nivel === 2 ? "R2G1" : "R2G1");
    fil.inventado = true;
    fil.plantillaGenerada = true;
    fil.soloGestion = true;          // compite en nada: existe para la gestión
    fil.nivel = c.nivel + 2;         // nivel deportivo aproximado del filial
    generarPlantilla(fil, 18);
    generarCantera(fil, 8);
    fil.tactica.formacion = c.tactica.formacion;
    c.filialId = fil.id;
  }
  // plantillas: reales en L1 + Barça Atlètic; procedurales en el resto.
  // Las cesiones reales pueden dejar clubes de 2ª División con pocos jugadores:
  // rellenar hasta un mínimo con procedurales marcados (plantillaGenerada=true).
  cargarPlantillasReales();
  for (const c of Object.values(JG.clubes)) {
    if (c.plantilla.length === 0) {
      generarPlantilla(c, c.nivel === 1 ? 22 : 20);
    } else if (c.plantilla.length < 18 && c.nivel <= 2) {
      // completar por posiciones que falten
      rellenarPlantilla(c, 20);
    }
    if (c.cantera.length === 0) generarCantera(c, 11);   // ~11 iniciales (feedback)
  }
  // ~100 agentes libres al empezar (feedback: mercado de libres con contenido)
  generarLibresIniciales();
  // v2.4: entrenadores para todo el mundo + capitanes
  asignarEntrenadoresMundo();
  for (const c of Object.values(JG.clubes)) elegirCapitanes(c);
  if (config.sustituirNombreClub && config.nombreEquipoInventado) {
    const objetivo = Object.values(JG.clubes).find(c => c.nombre === config.sustituirNombreClub);
    if (objetivo) {
      const inventado = sustituirPorInventado(objetivo.id, config.nombreEquipoInventado, config.ciudadInventada || "Villa Nueva", config.ccaaInventada);
      config.equipoUsuario = inventado.id;
    }
  }
  if (config.equipoUsuario == null && config.equipoUsuarioNombre) {
    const club = Object.values(JG.clubes).find(c => c.nombre === config.equipoUsuarioNombre);
    if (club) config.equipoUsuario = club.id;
  }
  if (config.equipoUsuario != null) {
    JG.clubes[config.equipoUsuario].esUsuario = true;
    JG.clubUsuario = config.equipoUsuario;
    if (JG.dificultad === "dificil") JG.clubes[config.equipoUsuario].directiva.confianza = 50;
    else if (JG.dificultad === "facil") JG.clubes[config.equipoUsuario].directiva.confianza = 80;
  }
  iniciarTemporada();
}

function sustituirPorInventado(clubId, nombre, ciudad, ccaaInv) {
  const c = JG.clubes[clubId];
  for (const id of c.plantilla) JG.jugadores[id].clubId = null;
  c.plantilla = [];
  for (const id of c.cantera) JG.jugadores[id].clubId = null;
  c.cantera = [];
  c.nombre = nombre;
  c.ciudad = ciudad;
  c.ccaa = ccaaInv || "Madrid";
  c.estadio = { nombre: "Estadio " + ciudad, aforo: Math.max(5000, Math.round(c.estadio.aforo * 0.8)), nivel: 1 };
  c.inventado = true;
  c.esUsuario = true;
  c.plantillaGenerada = true;
  c.colores = ["#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase(),
               "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase()];
  generarPlantilla(c, 20);
  generarCantera(c, 11);
  return c;
}

// ---------- acciones del usuario ----------
function ponerTransferible(clubId, jugadorId, estado) {
  const j = JG.jugadores[jugadorId];
  if (!j || j.clubId !== clubId) return { ok: false, msg: "No encontrado." };
  j.transferible = estado;
  return { ok: true, msg: j.nombre + (estado ? " marcado como transferible." : " retirado del mercado.") };
}
function renovarJugador(clubId, jugadorId, anios, sueldo) {
  const c = JG.clubes[clubId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return { ok: false, msg: "No encontrado." };
  // v2.1: también se renueva a jugadores del FILIAL propio (no es fichaje)
  const esMio = j.clubId === clubId || (c.filialId && j.clubId === c.filialId);
  if (!esMio) return { ok: false, msg: "No es jugador de tu club." };
  // el mínimo de sueldo lo marca el club donde juega (el filial paga menos)
  const clubReal = JG.clubes[j.clubId];
  const min = sueldoDesdeMedia(j.mediaBase, clubReal ? clubReal.nivel : c.nivel, j.mediaBase >= 85);
  const pide = min * (j.contrato <= DIAS_ANIO * 0.5 ? 1.15 : 1.0) * (j.edad > 32 ? 0.8 : 1);
  const nuevaMasa = masaSalarialAnual(c) - j.sueldo + sueldo;
  if (nuevaMasa > c.presupuestoSalarial) {
    return { ok: false, msg: "La renovación supera tu presupuesto salarial (" + fmtM(c.presupuestoSalarial) + "/año)." };
  }
  if (sueldo >= pide) {
    j.sueldo = sueldo;
    j.contrato = anios * DIAS_ANIO;
    j.moral = clamp(j.moral + 0.5, 0, 10);
    return { ok: true, msg: j.nombre + " renueva " + anios + " año(s) por " + fmtM(sueldo) + "/año." };
  }
  return { ok: false, msg: j.nombre + " pide al menos " + fmtM(pide) + "/año.", pide: +pide.toFixed(2) };
}
function promoverCanteranoUsuario(clubId, jugadorId, destino) {
  const c = JG.clubes[clubId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return { ok: false, msg: "No encontrado." };
  if (!c.cantera.includes(jugadorId)) return { ok: false, msg: "No está en tu cantera." };
  if (j.edad < 16) return { ok: false, msg: "Debe tener al menos 16 años." };
  if (destino === "filial") {
    if (!c.filialId || !JG.clubes[c.filialId]) return { ok: false, msg: "Tu club no tiene filial en el juego." };
    c.cantera = c.cantera.filter(id => id !== jugadorId);
    const fil = JG.clubes[c.filialId];
    j.canterano = false;
    j.contrato = rndInt(2, 4) * DIAS_ANIO;
    fil.plantilla.push(jugadorId);
    j.clubId = fil.id;
    j.sueldo = sueldoDesdeMedia(j.mediaBase, fil.nivel, false);
    return { ok: true, msg: j.nombre + " promocionado al filial (" + fil.nombre + ")." };
  }
  c.cantera = c.cantera.filter(id => id !== jugadorId);
  j.canterano = false;
  j.contrato = rndInt(2, 4) * DIAS_ANIO;
  c.plantilla.push(jugadorId);
  j.sueldo = sueldoDesdeMedia(j.mediaBase, c.nivel, false);
  return { ok: true, msg: j.nombre + " promocionado al primer equipo." };
}
function promoverCanterano(club, j, destino) {
  club.cantera = club.cantera.filter(id => id !== j.id);
  j.canterano = false;
  j.contrato = rndInt(2, 4) * DIAS_ANIO;
  if (destino === "filial" && club.filialId && JG.clubes[club.filialId]) {
    const fil = JG.clubes[club.filialId];
    fil.plantilla.push(j.id);
    j.clubId = fil.id;
    j.sueldo = sueldoDesdeMedia(j.mediaBase, fil.nivel, false);
  } else {
    club.plantilla.push(j.id);
    j.clubId = club.id;
    j.sueldo = sueldoDesdeMedia(j.mediaBase, club.nivel, false);
  }
}
function liberarCanterano(club, j) {
  club.cantera = club.cantera.filter(id => id !== j.id);
  j.clubId = null;
  j.contrato = 0;
  j.sueldo = 0;
  j.canterano = false;
}

// ---------- validador ----------
function validarEstado() {
  const errores = [];
  validarEstado._avisos = [];
  const enPlantillas = {};
  for (const c of Object.values(JG.clubes)) {
    for (const id of c.plantilla) {
      if (enPlantillas[id] != null && enPlantillas[id] !== c.id) errores.push("Jugador " + id + " en dos plantillas (" + JG.clubes[enPlantillas[id]].nombre + " y " + c.nombre + ")");
      enPlantillas[id] = c.id;
    }
    for (const id of c.cantera) {
      if (enPlantillas[id] != null) errores.push("Canterano " + id + " duplicado en " + JG.clubes[enPlantillas[id]].nombre + " y " + c.nombre);
      enPlantillas[id] = c.id;
    }
  }
  for (const j of Object.values(JG.jugadores)) {
    if (j.clubId != null && j.clubId > 0 && enPlantillas[j.id] !== j.clubId) {
      errores.push("Jugador " + j.nombre + ": clubId " + j.clubId + " ≠ plantilla " + enPlantillas[j.id]);
    }
  }
  for (const c of Object.values(JG.clubes)) {
    if (c.soloGestion) continue;   // clubes de fondo (canteras externas, filiales inventados): no se simulan
    if (c.plantilla.length < 13) errores.push(c.nombre + ": plantilla con solo " + c.plantilla.length + " jugadores");
    const alin = alineacion(c);
    if (alin.once.length !== 11) errores.push(c.nombre + ": alineación con " + alin.once.length + " jugadores");
  }
  const muestra = JG.resultados.slice(-30);
  for (const r of muestra) {
    const gc = r.eventos.filter(e => e.tipo === "gol" && e.esCasa).length;
    const gf = r.eventos.filter(e => e.tipo === "gol" && !e.esCasa).length;
    if (gc !== r.gC || gf !== r.gF) errores.push("Partido " + r.id + ": " + r.gC + "-" + r.gF + " ≠ goles " + gc + "-" + gf);
  }
  const meta = { L1: 20, L2: 22, R1G1: 20, R1G2: 20, R2G1: 18, R2G2: 18, R2G3: 18, R2G4: 18, R2G5: 18 };
  for (const k in meta) {
    const n = Object.values(JG.clubes).filter(c => c.comp === k && !c.soloGestion).length;
    if (n !== meta[k]) errores.push(k + ": " + n + " equipos (esperados " + meta[k] + ")");
  }
  for (const fil of Object.values(JG.clubes)) {
    if (!fil.filialDe) continue;
    const padre = Object.values(JG.clubes).find(p => p.nombre === fil.filialDe);
    if (!padre) continue;
    if (padre.nivel === 4 && fil.nivel === 4) {
      if (fil.comp === padre.comp) errores.push("Filial " + fil.nombre + " en el MISMO grupo que " + padre.nombre);
    } else if (fil.nivel <= padre.nivel) {
      errores.push("Filial " + fil.nombre + " (nivel " + fil.nivel + ") no está por debajo de " + padre.nombre + " (nivel " + padre.nivel + ")");
    }
  }
  for (const c of Object.values(JG.clubes)) {
    if (c.dinero < -50) errores.push(c.nombre + ": deuda extrema " + fmtM(c.dinero));
  }
  // ---- v2.8 AUD-005: verificación por subsistemas ----
  // (los problemas críticos van a errores[]; los cosméticos a avisos)
  validarEstadoSubsistemas(errores, validarEstado._avisos, enPlantillas);
  return errores;
}
// v2.8 AUD-005: checks por subsistema. errores = bloqueantes, avisos = revisar.
function validarEstadoSubsistemas(errores, avisos, enPlantillas) {
  // 1) contratos: sin números absurdos
  let sinContrato = 0;
  for (const j of Object.values(JG.jugadores)) {
