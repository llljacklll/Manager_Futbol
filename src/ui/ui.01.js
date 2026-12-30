  $("tbConfianza").className = "v " + (conf >= 55 ? "dinero-ok" : conf >= 25 ? "" : "dinero-mal");
  const finTemp = JG.dia > DIAS_TEMPORADA;
  // v3.2: BOTÓN ÚNICO — «Avanzar el día» se convierte en «⚽ Jugar partido»
  // cuando hoy juega mi equipo y el partido sigue pendiente
  const btnAv = $("btnAvanzarUnico");
  const partidoPendiente = !finTemp && miPartidoHoyPendiente();
  const jugadoHoy = !finTemp && JG.resultados.some(r => r.dia === JG.dia && (r.casa === c.id || r.fuera === c.id));
  btnAv.disabled = finTemp;
  btnAv.style.display = finTemp ? "none" : "";
  btnAv.innerHTML = partidoPendiente ? "⚽ Jugar partido" : "▶ Avanzar el día";
  btnAv.title = partidoPendiente
    ? "Hoy juega tu equipo: jugarlo (elige ver la simulación o el resultado directo)"
    : "Avanzar un día" + (jugadoHoy ? " (tu partido de hoy ya se jugó)" : "");
  btnAv.classList.toggle("btnPartido", !!partidoPendiente);
  $("btnFinTemp").style.display = finTemp ? "" : "none";
  const v = $("vista");
  v.innerHTML = "";
  const fn = {
    resumen: vistaResumen, partidos: vistaPartidos, plantilla: vistaPlantilla,
    tactica: vistaTactica, entrenamientos: vistaEntrenamientos, vestuario: vistaVestuario, cantera: vistaCantera, mercado: vistaMercado,
    ofertas: vistaOfertas, finanzas: vistaFinanzas, instalaciones: vistaInstalaciones,
    competiciones: vistaCompeticiones, copa: vistaCopa, historia: vistaHistoria,
    prensa: vistaPrensa,
    noticias: vistaNoticias, ajustes: vistaAjustes,
  }[UI.pestana];
  if (fn) v.appendChild(fn());
  // v2.1 A18: tablas ordenables en la vista activa
  habilitarOrden(v);
  guardarPartida();
}

// ---------- VISTA: resumen (con MI partido clicable) ----------
function vistaResumen() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const orden = clasificacion(c.comp);
  const pos = orden.findIndex(e => e.id === c.id) + 1;
  const obj = c.directiva.objetivo;
  const alin = alineacion(c);
  const mediaOnce = alin.once.length ? (alin.once.reduce((s, id) => s + mediaEfectiva(JG.jugadores[id]), 0) / alin.once.length).toFixed(1) : "-";
  // TODOS los partidos del equipo (feedback: el usuario quiere ver los suyos)
  const mios = JG.resultados.filter(r => r.comp === c.comp && (r.casa === c.id || r.fuera === c.id)).slice(-8).reverse();
  p.innerHTML = "<h2>Resumen del club</h2>" +
    '<dl class="kv">' +
    "<dt>Ciudad</dt><dd>" + esc(c.ciudad) + " (" + esc(c.ccaa) + ")</dd>" +
    "<dt>Estadio</dt><dd>" + esc(c.estadio.nombre) + " · " + fmtNum(c.estadio.aforo) + " localidades</dd>" +
    "<dt>Posición</dt><dd>" + (pos ? pos + "º de " + orden.length : "-") + " · jornada " + (JG.jornadas[c.comp] || 0) + "</dd>" +
    '<dt>Estrellas</dt><dd class="estrellas">' + estClub(c) + "</dd>" +
    "<dt>Media del once</dt><dd>" + mediaOnce + (alin.manual ? " (XI manual)" : "") + "</dd>" +
    "<dt>Plantilla</dt><dd>" + c.plantilla.filter(id => JG.jugadores[id] && JG.jugadores[id].cedidoA == null).length + " disponibles · masa salarial " + fmtM(masaSalarialAnual(c)) + "/año</dd>" +
    '<dt>Caja / Presupuesto</dt><dd class="' + (c.dinero >= 0 ? "dinero-ok" : "dinero-mal") + '">' + fmtM(c.dinero) + " · " + fmtM(presupuestoDisponible(c)) + "</dd>" +
    (c.filialId ? "<dt>Filial</dt><dd>" + esc(JG.clubes[c.filialId].nombre) + "</dd>" : "") +
    "</dl>" +
    (obj ? '<div class="msg info">🎯 <b>Objetivo de la directiva:</b> ' + esc(obj.texto) + ". Confianza del presidente " + esc(c.directiva.presidente) + ": <b>" + Math.round(c.directiva.confianza) + "%</b></div>" : "");
  frag.appendChild(p);
  // últimos partidos del equipo (clicables → modal)
  const p2 = el("div", "panel");
  let html = "<h2>Mis últimos partidos</h2>";
  if (!mios.length) html += "<p style='color:var(--tx2)'>Aún no se ha jugado ningún partido. Usa «Avanzar día» o «Hasta partido».</p>";
  else {
    html += '<div class="tscroll"><table><tr><th>J</th><th>Partido</th><th>Resultado</th></tr>';
    for (const r of mios) {
      const esCasa = r.casa === c.id;
      const gMio = esCasa ? r.gC : r.gF, gRiv = esCasa ? r.gF : r.gC;
      const res = gMio > gRiv ? "V" : gMio < gRiv ? "D" : "E";
      html += '<tr class="usuario click" data-pid="' + r.id + '"><td>' + r.etiqueta + '</td><td>' + (esCasa ? "🏠" : "✈️") + " " + esc(JG.clubes[esCasa ? r.fuera : r.casa].nombre) + '</td><td><b>' + r.gC + " - " + r.gF + '</b> <span class="tag ' + (res === "V" ? "MD" : res === "D" ? "DEL" : "POR") + '">' + res + "</span></td></tr>";
    }
    html += "</table></div><p style='color:var(--tx2);font-size:.78rem'>Haz clic en un partido para ver su resumen.</p>";
  }
  p2.innerHTML = html;
  frag.appendChild(p2);
  p2.querySelectorAll("tr.click").forEach(tr => tr.onclick = () => abrirPartido(+tr.dataset.pid));
  // v2.1 A12: próximos partidos de TODAS las competiciones, ordenados por fecha
  const p3 = el("div", "panel");
  const prox = [];
  // liga
  const cal = JG.calendarios[c.comp];
  const jAct = JG.jornadas[c.comp] || 0;
  if (cal) {
    for (let j = jAct; j < cal.length && prox.length < 12; j++) {
      for (const [a, b] of cal[j]) {
        if (a === c.id || b === c.id) {
          const dia = JG.plan[c.comp] ? JG.plan[c.comp][j] : null;
          if (dia && dia >= JG.dia) {
            prox.push({ dia, etiqueta: c.comp === "L1" ? "Liga J" + (j + 1) : c.comp === "L2" ? "Liga J" + (j + 1) : "Liga " + c.comp + " J" + (j + 1), rival: JG.clubes[a === c.id ? b : a].nombre, casa: a === c.id });
          }
          break;   // un partido por jornada
        }
      }
    }
  }
  // copa: cruces pendientes
  if (JG.copa && JG.copa.proxRonda) {
    const cr = JG.copa.proxRonda.cruces || [];
    for (const par of cr) {
      if (par && (par[0] === c.id || par[1] === c.id)) {
        prox.push({ dia: JG.copa.proxRonda.dia, etiqueta: "🥇 Copa (" + JG.copa.proxRonda.fase + ")", rival: JG.clubes[par[0] === c.id ? par[1] : par[0]].nombre, casa: par[0] === c.id });
        break;
      }
    }
  }
  // supercopa (día 285: campeón liga vs campeón copa del año pasado)
  if (JG.supercopaPendiente && JG.dia <= 285 && (c.palmares || []).some(x => x.comp === "L1" || x.comp === "COPA")) {
    prox.push({ dia: 285, etiqueta: "🏆 Supercopa", rival: "por definir", casa: true });
  }
  prox.sort((a, b) => a.dia - b.dia);
  let html3 = "<h2>Próximos partidos</h2><div class='tscroll'><table><tr><th>Competición</th><th>Fecha</th><th>Partido</th></tr>";
  if (!prox.length) html3 += "<tr><td colspan='3' style='color:var(--tx2)'>Sin próximos partidos.</td></tr>";
  for (const p of prox.slice(0, 6)) {
    html3 += "<tr><td>" + esc(p.etiqueta) + "</td><td>" + fechaTexto(p.dia) + "</td><td>" + (p.casa ? "🏠" : "✈️") + " " + esc(p.rival) + "</td></tr>";
  }
  html3 += "</table></div>";
  p3.innerHTML = html3;
  frag.appendChild(p3);
  return frag;
}

// ---------- modal de partido (resumen clicable) ----------
function abrirPartido(pid) {
  const r = JG.resultados.find(x => x.id === pid);
  if (!r) return;
  r._visto = true;   // v2.2: resultado visto (para el bloqueo del día de partido)
  const c = clubUsuario();
  const box = $("modalBox");
  const esCasaUsuario = r.casa === c.id;
  const gMio = esCasaUsuario ? r.gC : r.gF, gRiv = esCasaUsuario ? r.gF : r.gC;
  const resTxt = gMio > gRiv ? "Victoria" : gMio < gRiv ? "Derrota" : "Empate";
  let html = '<button class="close" onclick="cerrarModal()">✕</button>';
  html += "<h3>" + esc(r.etiqueta) + " · " + esc(JG.clubes[r.casa].nombre) + " " + r.gC + " - " + r.gF + " " + esc(JG.clubes[r.fuera].nombre) + ' <span class="tag ' + (gMio > gRiv ? "MD" : gMio < gRiv ? "DEL" : "POR") + '">' + resTxt + "</span></h3>";
  html += "<p style='color:var(--tx2);font-size:.85rem'>" + fechaTexto(r.dia) + " · " + (r.comp === "COPA" ? "Copa del Rey" : r.comp === "SUPERCOPA" ? "Supercopa" : r.comp === "PLAYOFF" ? "Playoff" : COMPETICIONES.find(x => x.id === r.comp).nombre) + (r.arbitro ? " · 👨‍⚖️ " + esc(r.arbitro.nombre) + " (" + r.arbitro.criterio + ")" : "") + (r.asistencia ? " · " + fmtNum(r.asistencia) + " espectadores" : "") + "</p>";
  // crónica
  html += '<div class="cronica">';
  if (!r.eventos.length) html += "<div class='ev'>Sin eventos destacables.</div>";
  for (const e of r.eventos) {
    const jug = JG.jugadores[e.jug];
    if (!jug && e.tipo !== "gol") continue;
    const apellido = jug ? jug.nombre.split(" ").slice(-1)[0] : "?";
    const mio = e.club === c.id;
    let iconoTxt = "";
    const icono = { gol: "⚽", amarilla: "🟨", roja: "🟥", lesion: "🚑", cambio: "🔁", penalti: "🎯", penalti_fallado: "🎯", gol_anulado: "📺" }[e.tipo] || "·";
    let texto = "";
    if (e.tipo === "gol") {
      const asist = e.asist != null ? JG.jugadores[e.asist] : null;
      texto = "<b>¡GOL de " + esc(apellido) + (asist ? " (asistencia de " + esc(asist.nombre.split(" ").slice(-1)[0]) + ")" : "") + "!</b>";
    } else if (e.tipo === "amarilla") texto = "Amarilla para " + esc(apellido);
    else if (e.tipo === "penalti") texto = (e.fallado ? "🎯 Penalti fallado por " + esc(apellido) : "🎯 Penalti para su equipo transformado por " + esc(apellido));
    else if (e.tipo === "gol_anulado") texto = "📺 Gol anulado a " + esc(apellido) + " por " + esc(e.det || "revisión del VAR");
    else if (e.tipo === "cambio") {
      const entra = JG.jugadores[e.jug];
      const sale = JG.jugadores[e.sale];
      texto = "🔁 Entra " + (entra ? esc(entra.nombre.split(" ").slice(-1)[0]) : "?") + " por " + (sale ? esc(sale.nombre.split(" ").slice(-1)[0]) : "?");
      iconoTxt = "🔁";
    }
    else if (e.tipo === "roja") texto = "<b>¡EXPULSADO " + esc(apellido) + (e.doble ? " (doble amarilla)" : "") + "!</b>";
    else if (e.tipo === "lesion") texto = "Lesión de " + esc(apellido) + ": " + esc(e.detalle) + " (" + e.dias + " días)";
    html += '<div class="ev ' + (mio ? "mio" : "") + '"><span class="min">' + e.min + "'</span> " + icono + " " + texto + "</div>";
  }
  html += "</div>";
  // v2.0: estadísticas reales del partido
  if (r.stats) {
    const sC = r.stats.casa, sF = r.stats.fuera;
    const fila = (nombre, a, b, pct) => {
