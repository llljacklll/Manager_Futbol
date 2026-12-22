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
    else if (e.tipo === "cambio") {
      const entra = JG.jugadores[e.entra];
      texto = "Cambio: entra " + (entra ? esc(entra.nombre.split(" ").slice(-1)[0]) : "?") + " por " + esc(apellido);
    }
    html += '<div class="ev ' + (mio ? "mio" : "") + '"><span class="min">' + e.min + "'</span> " + icono + " " + texto + "</div>";
  }
  html += "</div>";
  // v2.0: estadísticas reales del partido
  if (r.stats) {
    const sC = r.stats.casa, sF = r.stats.fuera;
    const fila = (nombre, a, b, pct) => {
      const total = (pct ? 100 : (a + b)) || 1;
      const pa = pct ? a : Math.round(a / total * 100);
      const pb = pct ? b : Math.round(b / total * 100);
      return "<tr><td class='num' style='width:15%'>" + a + "</td><td style='text-align:center;width:70%'><div style='background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden'><div style='background:var(--gold);height:8px;width:" + pa + "%;float:right'></div><div style='background:#4a90d9;height:8px;width:" + pb + "%;float:left'></div></div><div style='font-size:.72rem;color:var(--tx2)'>" + nombre + "</div></div></td><td class='num' style='width:15%'>" + b + "</td></tr>";
    };
    html += "<h3>Estadísticas</h3><div class='tscroll'><table style='font-size:.85rem'>";
    html += "<tr><td class='num' style='color:var(--gold);font-weight:700'>" + sC.posesion + "%</td><td style='text-align:center;color:var(--tx2);font-size:.78rem'>POSESIÓN</td><td class='num' style='color:#4a90d9;font-weight:700'>" + sF.posesion + "%</td></tr>";
    html += fila("xG", sC.xg, sF.xg, true);
    html += fila("Disparos", sC.disparos, sF.disparos);
    html += fila("A puerta", sC.disparosPuerta, sF.disparosPuerta);
    html += fila("Precisión de pase", sC.precision + "%", sF.precision + "%", true);
    html += fila("Pases", sC.pases, sF.pases);
    html += fila("Corners", sC.corners, sF.corners);
    html += fila("Entradas", sC.entradas, sF.entradas);
    html += fila("Intercepciones", sC.intercepciones, sF.intercepciones);
    html += fila("Paradas", sC.paradas, sF.paradas);
    html += fila("Faltas", sC.faltas, sF.faltas);
    html += "</table></div>";
    // botón replay 2D: solo si no se ha visto ya y el partido lo permite
    if (!r._visto && r.snapshots && r.snapshots.length) {
      html += '<div style="margin-top:10px;text-align:center"><button class="btn" onclick="abrirReplay(' + r.id + ')">▶ Ver el partido (2D)</button></div>';
    }
  }
  // alineaciones con notas
  html += "<h3>Once inicial</h3>";
  for (const [clubId, alin, esCasa] of [[r.casa, r.alinC, true], [r.fuera, r.alinF, false]]) {
    const club = JG.clubes[clubId];
    html += "<p style='margin:6px 0 2px'><b>" + (esCasa ? "🏠" : "✈️") + " " + esc(club.nombre) + "</b></p><div class='tscroll'><table><tr><th>Jugador</th><th>Pos</th><th class='num'>Nota</th><th>Min</th><th>G</th><th>A</th></tr>";
    for (const id of alin.once) {
      const j = JG.jugadores[id];
      if (!j) continue;
      const notas = j.notas;
      html += "<tr><td>" + esc(j.nombre.split(" ").slice(-1)[0]) + (alin.repos[id] ? ' <span style="color:var(--tx2);font-size:.72rem">(' + alin.repos[id] + ")</span>" : "") + "</td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td><td class='num'>" + (notas.length ? notas[0].toFixed(1) : "-") + "</td><td class='num'>90'</td><td class='num'>" + "</td><td></td></tr>";
    }
    html += "</table></div>";
  }
  box.innerHTML = html;
  $("modal").classList.add("on");
}
window.abrirPartido = abrirPartido;

// ---------- VISTA: partidos ----------
// v3.2 — CALENDARIO por mes: todos los partidos de MI equipo (jornada,
// copa, supercopa). Los jugados muestran resultado y al pulsarlos abren
// el resumen; una fecha futura ofrece simular día a día hasta ella.
function vistaPartidos() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  // mapa día → partidos de mi club (de TODAS las competiciones)
  const porDia = {};
  const comps = [c.comp, "CDR", "SUP"];
  const añadirCal = (dia, casa, fuera, comp) => {
    if (casa !== c.id && fuera !== c.id) return;
    (porDia[dia] = porDia[dia] || []).push({ casa, fuera, comp });
  };
  for (const compId of [c.comp, "CDR", "SUP"]) {
    const cal = JG.calendarios && JG.calendarios[compId];
    if (!cal) continue;
    cal.forEach((jornada, j) => {
      for (const [a, b] of jornada) {
        // día de la jornada: EXACTO desde JG.plan (motor), o el del
        // primer resultado ya jugado con esa etiqueta ("J3")
        let diaJ = JG.plan && JG.plan[compId] ? JG.plan[compId][j] : null;
        if (diaJ == null) {
          const jugados = JG.resultados.filter(r => r.comp === compId && r.etiqueta === "J" + (j + 1));
          if (jugados.length) diaJ = jugados[0].dia;
        }
        if (diaJ) añadirCal(diaJ, a, b, compId);
      }
    });
  }
  // resultados reales (fuente de verdad para lo ya jugado)
  for (const r of JG.resultados) {
    if (r.casa !== c.id && r.fuera !== c.id) continue;
    (porDia[r.dia] = porDia[r.dia] || []).forEach(x => { if (x.casa === r.casa && x.fuera === r.fuera && x.comp === r.comp) Object.assign(x, { jugado: true, r }); });
  }
  const diasConPartido = Object.keys(porDia).map(Number).sort((a, b) => a - b);
  // mes mostrado (por defecto el actual)
  const fechaDeDia = (dia) => new Date(2026, 7, 10 + (dia - 1));
  const hoy = fechaDeDia(JG.dia);
  if (UI.calendarioMes == null) UI.calendarioMes = { y: hoy.getFullYear(), m: hoy.getMonth() };
  const { y, m } = UI.calendarioMes;
  const nombreMes = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"][m];
  // construir rejilla del mes (lun-dom)
  const primero = new Date(y, m, 1);
  const desplaz = (primero.getDay() + 6) % 7;   // lunes=0
  const diasMes = new Date(y, m + 1, 0).getDate();
  let html = "<h2>Calendario — " + nombreMes + " " + y + "</h2>" +
    '<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">' +
    '<button class="btn small sec" id="calPrev">◀ Mes anterior</button>' +
    '<button class="btn small sec" id="calHoy">Hoy</button>' +
    '<button class="btn small sec" id="calNext">Mes siguiente ▶</button></div>' +
    '<div class="tscroll"><table class="calendario"><tr><th>Lun</th><th>Mar</th><th>Mié</th><th>Jue</th><th>Vie</th><th>Sáb</th><th>Dom</th></tr><tr>';
  for (let i = 0; i < desplaz; i++) html += "<td class='calvacio'></td>";
  for (let d = 1; d <= diasMes; d++) {
    const fecha = new Date(y, m, d);
    const dia = Math.round((fecha - new Date(2026, 7, 10)) / 86400000) + 1;
    const esHoy = fecha.toDateString() === hoy.toDateString();
    const partidos = (porDia[dia] || []).filter(x => x.jugado || dia >= 1);
    const futuro = dia > JG.dia;
    let cls = "caldia" + (esHoy ? " calhoy" : "") + (futuro ? " calfuturo" : "");
    let contenido = "<b>" + d + "</b>";
    if (partidos.length) {
      for (const x of partidos.slice(0, 2)) {
        const rival = x.casa === c.id ? x.fuera : x.casa;
        const nomRival = JG.clubes[rival] ? JG.clubes[rival].nombre : "?";
        const etiqueta = x.comp === "CDR" ? "Copa" : x.comp === "SUP" ? "Superc" : (x.comp === c.comp ? "Liga" : x.comp);
        if (x.jugado && x.r) {
          const esCasa = x.r.casa === c.id;
          const gMio = esCasa ? x.r.gC : x.r.gF, gRiv = esCasa ? x.r.gF : x.r.gC;
          const res = gMio > gRiv ? "V" : gMio < gRiv ? "D" : "E";
