// ============================================================
// UI v1.3 — Parte 1: base, resumen con partidos clicables,
// plantilla con etiquetas de cesión, ficha, mercado paginado.
// ============================================================
// v15: cabecera de documentación
// Interfaz completa: pantallas (inicio, resumen, calendario, plantilla, táctica drag&drop, entrenamientos, vestuario, prensa, cantera, mercado, ofertas, finanzas, instalaciones, competiciones, copa, historia, noticias, ajustes), replay 2D, guardado/carga IndexedDB+localStorage con migraciones y flujo de jugar mi partido.
// Contenido clave:
//   - pintarInicio: pantalla de selección de equipo con filtro de búsqueda.
//   - iniciarPartida: arranca nuevaPartida con club elegido/inventado.
//   - pintarMenu: pestañas del menú con badge de ofertas pendientes.
//   - pintarTodo: repintado completo: topbar, botón único Avanzar/Jugar, vista activa y autoguardado.
//   - vistaResumen: resumen del club y últimos/próximos partidos clicables.
//   - abrirPartido: modal de partido: crónica, stats, alineaciones y botón de replay.
//   - vistaPartidos: calendario mensual con resultados y simulación hasta fecha.
//   - vistaPlantilla: tabla de plantilla con indicadores y sección de cedidos.
//   - abrirFichaJugador: ficha completa: GRLs, atributos, historial y acciones.
//   - vistaTactica: pantalla táctica: alineación drag&drop + editor de posiciones.
//   - vistaCantera: cantera, ojeadores y filial.
//   - vistaMercado: mercado con filtros y paginación.
//   - vistaOfertas: ofertas recibidas, cierre de fichajes y ofertas de cesión.
//   - vistaFinanzas: caja, masa salarial, conceptos y movimientos.
//   - vistaInstalaciones: estadio y 5 instalaciones con obras.
//   - vistaCompeticiones: clasificaciones con zonas y estadísticas.
//   - vistaCopa: bracket de copa, Supercopa y palmarés.
//   - vistaHistoria: palmarés, leyendas y títulos del año pasado.
//   - vistaNoticias: noticias deduplicadas y movimientos.
//   - vistaAjustes: exportar/importar JSON y borrar partida.
//   - avanzarDiaUI: avanza un día bloqueando si el partido de hoy está pendiente/sin ver.
//   - finTemporadaUI: simula el resto y muestra modal de cierre de temporada.
//   - guardarPartida: guardado asíncrono: IndexedDB con espejo localStorage y fallback.
//   - cargarPartida: carga desde localStorage.
//   - aplicarDatosPartida: aplica datos cargados con migraciones por esquema y rehidratación.
//   - abrirReplay: replay 2D en canvas: interpola snapshots con overlays.
//   - jugarMiPartidoUI: avanza hasta el partido, lo simula y ofrece ver simulación o resultado.
//   - vistaVestuario: ánimo, capitanes, cuerpo técnico, descontentos y conversaciones.
//   - vistaPrensa: sala de prensa: rueda, radar de rumores, relaciones y titulares.
//   - vistaEntrenamientos: focos individuales + ritmo global + foco colectivo.
"use strict";

const UI = { pestana: "resumen", clubSel: null, filtros: {}, mercado: { pagina: 1, porPagina: 20 } };

// v2.8 AUD-003: versión del ESQUEMA de guardado (formato de los datos),
// independiente de la versión comercial. Cada cambio de formato suma 1 y
// añade su migración secuencial en aplicarDatosPartida().
const SCHEMA_V = 2;

const PESTANAS = [
  { id: "resumen", nombre: "🏠 Resumen" },
  { id: "partidos", nombre: "📅 Calendario" },
  { id: "plantilla", nombre: "👥 Plantilla" },
  { id: "tactica", nombre: "👥 Alineación inicial" },
  { id: "entrenamientos", nombre: "🏃 Entrenamientos" },
  { id: "vestuario", nombre: "🧢 Vestuario" },
  { id: "prensa", nombre: "📰 Prensa" },
  { id: "cantera", nombre: "🎓 Cantera y filial" },
  { id: "mercado", nombre: "💰 Mercado" },
  { id: "ofertas", nombre: "📥 Ofertas" },
  { id: "finanzas", nombre: "🏦 Finanzas" },
  { id: "instalaciones", nombre: "🏗️ Instalaciones" },
  { id: "competiciones", nombre: "🏆 Competiciones" },
  { id: "copa", nombre: "🥇 Copa" },
  { id: "historia", nombre: "📜 Historia" },
  { id: "noticias", nombre: "📰 Noticias" },
  { id: "ajustes", nombre: "⚙️ Ajustes" },
];

function $(id) { return document.getElementById(id); }
function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
function medCls(m) { return m >= 90 ? "m90" : m >= 85 ? "m85" : m >= 80 ? "m80" : m >= 75 ? "m75" : m >= 70 ? "m70" : "mlow"; }
function estrellasHTML(n) {
  const llenas = Math.floor(n);
  const media = n - llenas >= 0.5;
  return "★".repeat(llenas) + (media ? "⯨" : "") + "☆".repeat(5 - llenas - (media ? 1 : 0));
}
function clubUsuario() { return JG.clubes[JG.clubUsuario]; }
function estClub(club) { return estrellasHTML(estrellasRelativas(club)); }

function contratoTexto(j) {
  if (j.contrato === -1) return "Cantera";
  if (j.contrato === 0) return "Libre";
  const anios = Math.floor(j.contrato / 365);
  const meses = Math.round((j.contrato % 365) / 30.4);
  if (anios <= 0 && meses <= 6) return meses + " m ⚠️";
  if (anios <= 0) return meses + " m";
  return (meses > 6 ? anios + 1 : anios) + " a";
}
// etiqueta de cesión para nombre de jugador (feedback usuario)
function etiquetaCesion(j) {
  if (j.cedidoA === -1) return ' <span class="tag ces" title="' + esc(j.cedidoAExterno || "") + '">Cedido a ' + esc(j.cedidoAExterno || "otro club") + "</span>";
  if (j.cedidoA != null && j.cedidoA > 0) return ' <span class="tag ces" title="' + esc(JG.clubes[j.cedidoA] ? JG.clubes[j.cedidoA].nombre : "") + '">Cedido a ' + esc(JG.clubes[j.cedidoA] ? JG.clubes[j.cedidoA].nombre : "?") + "</span>";
  if (j.cedidoDe === -2) return ' <span class="tag cesd" title="' + esc(j.cedidoDeExterno || "") + '">Cedido por ' + esc(j.cedidoDeExterno || "otro club") + "</span>";
  if (j.cedidoDe != null && j.cedidoDe > 0) return ' <span class="tag cesd" title="' + esc(JG.clubes[j.cedidoDe] ? JG.clubes[j.cedidoDe].nombre : "") + '">Cedido por ' + esc(JG.clubes[j.cedidoDe] ? JG.clubes[j.cedidoDe].nombre : "?") + "</span>";
  return "";
}
function estadoJugador(j) {
  // v3.2: textos completos (antes "Les…"/"Sa…" se cortaban por espacio)
  if (j.lesionDias > 0) return '<span class="tag DEL" style="white-space:nowrap">Lesión ' + j.lesionDias + "d</span>";
  if (j.sancionPartidos > 0) return '<span class="tag POR" style="white-space:nowrap">Sanción ' + j.sancionPartidos + "p</span>";
  return "—";
}

// ---------- pantalla de inicio ----------
function pintarInicio() {
  const box = $("selEquipo");
  box.innerHTML = "";
  const q = ($("inpBuscar").value || "").toLowerCase();
  for (const comp of COMPETICIONES) {
    const defs = EQUIPOS_POR_COMP[comp.id];
    const filtrados = defs.filter(d => !q || d[0].toLowerCase().includes(q) || d[1].toLowerCase().includes(q));
    if (!filtrados.length) continue;
    box.appendChild(el("div", "cat", esc(comp.nombre)));
    for (const d of filtrados) {
      const row = el("div", "eq");
      row.innerHTML = "<span>" + esc(d[0]) + ' <span style="color:var(--tx2);font-size:.75rem">' + esc(d[1]) + "</span></span><span class=\"est\">" + "★".repeat(clamp(Math.round((d[5] - 55) / 7), 0, 5)) + "</span>";
      row.onclick = () => {
        box.querySelectorAll(".eq.sel").forEach(x => x.classList.remove("sel"));
        row.classList.add("sel");
        UI.clubSel = d[0];
        $("btnEmpezar").disabled = false;
      };
      box.appendChild(row);
    }
  }
}

function iniciarPartida() {
  const nombreClub = UI.clubSel;
  if (!nombreClub) return;
  const inventado = $("chkInventado").checked;
  const nombreInv = $("inpNombreInv").value.trim();
  const ciudadInv = $("inpCiudadInv").value.trim();
  if (inventado && (!nombreInv || !ciudadInv)) { alert("Pon nombre y ciudad al club inventado."); return; }
  nuevaPartida({
    equipoUsuarioNombre: nombreClub,
    nombreEquipoInventado: inventado ? nombreInv : null,
    ciudadInventada: inventado ? ciudadInv : null,
    sustituirNombreClub: inventado ? nombreClub : null,
    dificultad: $("selDificultad").value,
  });
  $("pantallaInicio").style.display = "none";
  $("pantallaJuego").style.display = "block";
  UI.pestana = "resumen";
  pintarMenu();
  pintarTodo();
  guardarPartida();
}

// ---------- menú y topbar ----------
function pintarMenu() {
  const nav = $("menu");
  nav.innerHTML = "";
  for (const p of PESTANAS) {
    const b = el("button", null, p.nombre);
    if (p.id === "ofertas") {
      // v2.2 D13: ofertas de compra pendientes + cesiones + cierres de fichaje
      const pend = (JG.ofertasRecibidas || []).filter(o =>
        !o.resuelta && (o.estado === "pendiente" || o.tipo === "cesion" || o.tipo === "miFichaje")).length;
      if (pend) b.innerHTML += ' <span class="badge">' + pend + "</span>";
    }
    if (p.id === UI.pestana) b.classList.add("act");
    b.onclick = () => { UI.pestana = p.id; pintarMenu(); pintarTodo(); };
    nav.appendChild(b);
  }
}

function pintarTodo() {
  if (!JG.clubUsuario || !JG.clubes[JG.clubUsuario]) return;
  const c = clubUsuario();
  const comp = COMPETICIONES.find(x => x.id === c.comp);
  $("tbClub").textContent = c.nombre;
  $("tbComp").textContent = comp.nombre + " · " + nombreTemporada(JG.temporada);
  $("tbDia").textContent = fechaTexto(JG.dia);
  const orden = clasificacion(c.comp);
  const pos = orden.findIndex(e => e.id === c.id) + 1;
  $("tbPos").textContent = pos ? pos + "º/" + orden.length : "-";
  $("tbDinero").textContent = fmtM(c.dinero);
  $("tbDinero").className = "v " + (c.dinero >= 0 ? "dinero-ok" : "dinero-mal");
  $("tbPresu").textContent = fmtM(presupuestoDisponible(c));
  $("tbEstrellas").innerHTML = estClub(c);
  const esc1 = $("escudo");
  esc1.style.background = "linear-gradient(135deg," + c.colores[0] + " 50%," + c.colores[1] + " 50%)";
  esc1.textContent = c.nombre.split(" ").map(w => w[0]).join("").slice(0, 3).toUpperCase();
  const conf = c.directiva.confianza;
  $("tbConfianza").textContent = Math.round(conf) + "%";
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
  p2.querySelectorAll("tr.click").forEach(tr => tr.onclick = () => { const v = tr.dataset.pid; abrirPartido(/^\d+$/.test(v) ? +v : v); });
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
  const r = JG.resultados.find(x => x && (x.id === pid || String(x.id) === String(pid)))
    || (typeof pid === 'string' && pid.includes('|') ? JG.resultados.find(x => x && [x.comp, x.etiqueta, x.dia, x.casa, x.fuera].join('|') === pid) : null);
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
    const lineasClub = (r.jugadores && Array.isArray(r.jugadores[clubId])) ? r.jugadores[clubId] : [];
    const porId = Object.fromEntries(lineasClub.map(x => [x.id, x]));
    const golesEv = {}, asistEv = {};
    for (const ev of (r.eventos || [])) {
      if (ev.tipo === "gol" || (ev.tipo === "penalti" && !ev.fallado)) {
        if (ev.jug != null) golesEv[ev.jug] = (golesEv[ev.jug] || 0) + 1;
        if (ev.asist != null) asistEv[ev.asist] = (asistEv[ev.asist] || 0) + 1;
      }
    }
    const idsEntrantes = (r.eventos || []).filter(ev => ev.tipo === "cambio" && ev.club === clubId && ev.jug != null).map(ev => ev.jug);
    const idsLineas = lineasClub.filter(x => (x.min || 0) > 0 || x.entra > 0).map(x => x.id);
    const idsMostrar = [...new Set([...(alin.once || []), ...idsEntrantes, ...idsLineas])];
    const entraInfo = {}, saleInfo = {};
    for (const ev of (r.eventos || [])) {
      if (ev.tipo === "cambio" && ev.club === clubId) {
        const saleJug = ev.sale != null ? JG.jugadores[ev.sale] : null;
        const entraJug = ev.jug != null ? JG.jugadores[ev.jug] : null;
        if (ev.jug != null) entraInfo[ev.jug] = { min: ev.min, por: saleJug ? saleJug.nombre.split(" ").slice(-1)[0] : null };
        if (ev.sale != null) saleInfo[ev.sale] = { min: ev.min, entra: entraJug ? entraJug.nombre.split(" ").slice(-1)[0] : null };
      }
    }
    html += "<p style='margin:6px 0 2px'><b>" + (esCasa ? "🏠" : "✈️") + " " + esc(club.nombre) + "</b></p><div class='tscroll'><table><tr><th>Jugador</th><th>Pos</th><th class='num'>Nota</th><th>Min</th><th>G</th><th>A</th></tr>";
    for (const id of idsMostrar) {
      const j = JG.jugadores[id];
      if (!j) continue;
      const ln = porId[id] || {};
      const minVal = ln.min != null ? ln.min : (ln.sale != null ? Math.max(0, ln.sale - (ln.entra || 0)) : (ln.entra ? Math.max(0, 90 - ln.entra) : ((alin.once || []).includes(id) ? 90 : 0)));
      const notaTxt = ln.nota != null ? Number(ln.nota).toFixed(1) : (j.notas && j.notas.length ? j.notas[j.notas.length - 1].toFixed(1) : "-");
      const g = ln.g != null ? ln.g : (golesEv[id] || 0);
      const a = ln.a != null ? ln.a : (asistEv[id] || 0);
      const repo = (alin.repos && alin.repos[id]) ? ' <span style="color:var(--tx2);font-size:.72rem">(' + alin.repos[id] + ")</span>" : "";
      const eInfo = entraInfo[id];
      const sInfo = saleInfo[id];
      let subTxt = "";
      if (eInfo) subTxt += ' <span style="color:var(--tx2);font-size:.72rem">↑ ' + eInfo.min + "'" + (eInfo.por ? " por " + esc(eInfo.por) : "") + "</span>";
      if (sInfo) subTxt += ' <span style="color:var(--tx2);font-size:.72rem">↓ ' + sInfo.min + "'</span>";
      html += "<tr><td>" + esc(j.nombre.split(" ").slice(-1)[0]) + repo + subTxt + "</td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td><td class='num'>" + notaTxt + "</td><td class='num'>" + (minVal > 0 ? minVal + "'" : "—") + "</td><td class='num'>" + (g || "") + "</td><td class='num'>" + (a || "") + "</td></tr>";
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
const CAL_MS_DIA = 86400000;
const CAL_BASE_UTC = Date.UTC(2026, 7, 10);
const CAL_MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const fechaDeDia = (dia) => new Date(CAL_BASE_UTC + (dia - 1) * CAL_MS_DIA);
const diaDeFecha = (y, m, d) => Math.round((Date.UTC(y, m, d) - CAL_BASE_UTC) / CAL_MS_DIA) + 1;

function escudoHtml(clubId) {
  const cl = JG.clubes && JG.clubes[clubId];
  const cols = (cl && Array.isArray(cl.colores) && cl.colores.length >= 2) ? cl.colores : ["#334155", "#1e293b"];
  const sig = esc(((cl && cl.nombre) || "?").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase());
  return `<span class="calmini" style="background:linear-gradient(135deg,${esc(cols[0])} 50%,${esc(cols[1])} 50%)">${sig}</span>`;
}
function vistaPartidos() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const porDia = {};
  const addCal = (dia, casa, fuera, comp) => {
    if (casa !== c.id && fuera !== c.id) return;
    (porDia[dia] = porDia[dia] || []).push({ casa, fuera, comp });
  };
  for (const compId of [c.comp, "CDR", "SUP"]) {
    const cal = JG.calendarios && JG.calendarios[compId];
    if (!cal) continue;
    cal.forEach((jornada, j) => {
      for (const [a, b] of jornada) {
        let diaJ = JG.plan && JG.plan[compId] ? JG.plan[compId][j] : null;
        if (diaJ == null) {
          const jug = JG.resultados.find(r => r.comp === compId && r.etiqueta === "J" + (j + 1));
          if (jug) diaJ = jug.dia;
        }
        if (diaJ) addCal(diaJ, a, b, compId);
      }
    });
  }
  for (const r of JG.resultados) {
    if (r.casa !== c.id && r.fuera !== c.id) continue;
    (porDia[r.dia] = porDia[r.dia] || []).forEach(x => {
      if (x.casa === r.casa && x.fuera === r.fuera && x.comp === r.comp) Object.assign(x, { jugado: true, r });
    });
  }
  const diasPart = Object.keys(porDia).map(Number).sort((a, b) => a - b);
  const proxDia = diasPart.find(d => d >= JG.dia && (porDia[d] || []).some(x => !x.jugado));
  const hoy = fechaDeDia(JG.dia);
  if (!UI.calendarioMes) UI.calendarioMes = { y: hoy.getUTCFullYear(), m: hoy.getUTCMonth() };
  const { y, m } = UI.calendarioMes;
  const primero = new Date(Date.UTC(y, m, 1));
  const desplaz = (primero.getUTCDay() + 6) % 7;
  const diasMes = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  let v = 0, e = 0, dRes = 0, nPartMes = 0;

  let rows = "<tr>";
  for (let i = 0; i < desplaz; i++) rows += "<td class='calvacio'></td>";
  for (let d = 1; d <= diasMes; d++) {
    const dia = diaDeFecha(y, m, d);
    const esHoy = dia === JG.dia;
    const futuro = dia > JG.dia;
    const esProx = dia === proxDia;
    const partidos = (porDia[dia] || []).filter(x => x.jugado || dia >= 1);
    const cls = "caldia" + (esHoy ? " calhoy" : "") + (futuro ? " calfut" : "") + (esProx ? " calprox" : "");
    let cell = "<b>" + d + "</b>" + (esProx ? " <span class='tag POR' style='font-size:.58rem;padding:0 4px'>PRÓX</span>" : "");
    for (const x of partidos) {
      nPartMes++;
      const nomC = JG.clubes[x.casa] ? JG.clubes[x.casa].nombre : "?";
      const nomF = JG.clubes[x.fuera] ? JG.clubes[x.fuera].nombre : "?";
      const et = x.comp === "CDR" ? "Copa" : x.comp === "SUP" ? "Superc" : "Liga";
      if (x.jugado && x.r) {
        const esCasa = x.r.casa === c.id;
        const gM = esCasa ? x.r.gC : x.r.gF, gR = esCasa ? x.r.gF : x.r.gC;
        const res = gM > gR ? (v++, "V") : gM < gR ? (dRes++, "D") : (e++, "E");
        const tagCls = res === "V" ? "MD" : res === "D" ? "DEL" : "POR";
        cell += `<div class="calcard caljugado" data-pid="${esc(x.r.id != null ? x.r.id : [x.r.comp, x.r.etiqueta, x.r.dia, x.r.casa, x.r.fuera].join("|"))}" title="Ver resumen"><div class="calhead"><span>${esc(et)}</span><span class="tag ${tagCls}">${res}</span></div><div class="calescudos">${escudoHtml(x.r.casa)}<span class="calvs">${x.r.gC}-${x.r.gF}</span>${escudoHtml(x.r.fuera)}</div><div class="calnames">${esc(nomC)} — ${esc(nomF)}</div></div>`;
      } else {
        cell += `<div class="calcard${futuro ? " calfut" : ""}"><div class="calhead"><span>${esc(et)}</span><span>${x.casa === c.id ? "🏠" : "✈️"}</span></div><div class="calescudos">${escudoHtml(x.casa)}<span class="calvs">vs</span>${escudoHtml(x.fuera)}</div><div class="calnames">${esc(nomC)} — ${esc(nomF)}</div></div>`;
      }
    }
    rows += `<td class="${cls}"${futuro ? ` data-dia="${dia}" title="Pulsar para simular hasta ${esc(fechaTexto(dia))}"` : ""}>${cell}</td>`;
    if ((desplaz + d) % 7 === 0) rows += "</tr><tr>";
  }
  rows += "</tr>";

  p.innerHTML = `<h2>Calendario — ${CAL_MESES[m]} ${y}</h2>` +
    `<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap">` +
    `<button class="btn small sec" id="calPrev">◀ Mes anterior</button>` +
    `<button class="btn small sec" id="calHoy">Hoy</button>` +
    (proxDia ? `<button class="btn small sec" id="calProx">Próx. partido (${esc(fechaTexto(proxDia))})</button>` : "") +
    `<button class="btn small sec" id="calNext">Mes siguiente ▶</button></div>` +
    `<div class="calmeta"><span>Partidos mes: <b>${nPartMes}</b></span><span>Balance: <b class="dinero-ok">${v}V</b> · <b>${e}E</b> · <b class="dinero-mal">${dRes}D</b></span><span>Liga · Copa · Superc</span></div>` +
    `<div class="tscroll"><table class="calendario"><tr><th>Lun</th><th>Mar</th><th>Mié</th><th>Jue</th><th>Vie</th><th>Sáb</th><th>Dom</th></tr>${rows}</table></div>` +
    `<p style="color:var(--tx2);font-size:.8rem;margin-top:8px">Pulsa un partido jugado para ver su resumen. Pulsa cualquier día futuro para simular hasta esa fecha.</p>`;
  frag.appendChild(p);

  const irMes = (f) => { UI.calendarioMes = { y: f.getUTCFullYear(), m: f.getUTCMonth() }; pintarTodo(); };
  p.querySelector("#calPrev").onclick = () => irMes(new Date(Date.UTC(y, m - 1, 1)));
  p.querySelector("#calNext").onclick = () => irMes(new Date(Date.UTC(y, m + 1, 1)));
  p.querySelector("#calHoy").onclick = () => irMes(fechaDeDia(JG.dia));
  const btnProx = p.querySelector("#calProx");
  if (btnProx && proxDia) btnProx.onclick = () => irMes(fechaDeDia(proxDia));
  p.querySelectorAll(".caljugado").forEach(elJ => {
    elJ.onclick = (ev) => { ev.stopPropagation(); const v = elJ.dataset.pid; abrirPartido(/^\d+$/.test(v) ? +v : v); };
  });
  p.querySelectorAll("td.calfut[data-dia]").forEach(td => {
    td.onclick = async () => {
      const dia = +td.dataset.dia;
      if (dia <= JG.dia) return;
      if (!confirm("¿Simular todos los partidos día a día hasta el " + fechaTexto(dia) + "?")) return;
      const diaIni = JG.dia;
      const resAntes = JG.resultados.length;
      const box = el("div", "panel");
      box.style.cssText = "margin-bottom:10px;border-color:var(--gold);background:rgba(245,197,66,.08)";
      const totalDias = Math.max(1, dia - diaIni);
      let partSim = 0;
      box.innerHTML = `⏳ <b>Simulando partidos...</b> hasta <b>${esc(fechaTexto(dia))}</b> (<b id="simPct">0%</b> · día <span id="simDia">${JG.dia}</span>/${dia} · <span id="simPart">0</span> partidos)` + `<div style="margin-top:6px;height:6px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden"><div id="simBar" style="height:100%;width:0%;background:var(--gold);transition:width .12s"></div></div>`;
      p.prepend(box);
      const yieldFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
      let guard = 0;
      let detenidoPorPartido = false;
      while (JG.dia < dia && JG.dia <= DIAS_TEMPORADA && guard++ < 400) {
        if (miPartidoHoyPendiente() && typeof simularPartido === "function") {
          const cu = clubUsuario();
          const cal = JG.calendarios && JG.calendarios[cu.comp];
          const jAct = JG.jornadas && JG.jornadas[cu.comp] ? JG.jornadas[cu.comp] : 0;
          const par = cal && cal[jAct - 1] && cal[jAct - 1].find(pr => pr[0] === cu.id || pr[1] === cu.id);
          if (par && JG.clubes[par[0]] && JG.clubes[par[1]]) {
            simularPartido(JG.clubes[par[0]], JG.clubes[par[1]], cu.comp, "J" + jAct, false);
          }
        }
        if (!avanzarDia()) break;
        partSim = Math.max(0, JG.resultados.length - resAntes);
        if (guard % 2 === 0 || JG.dia >= dia) {
          const pct = Math.min(100, Math.round(((JG.dia - diaIni) / totalDias) * 100));
          const sd = box.querySelector("#simDia"); if (sd) sd.textContent = String(JG.dia);
          const sp = box.querySelector("#simPct"); if (sp) sp.textContent = pct + "%";
          const sn = box.querySelector("#simPart"); if (sn) sn.textContent = String(partSim);
          const sb = box.querySelector("#simBar"); if (sb) sb.style.width = pct + "%";
          await yieldFrame();
        }
      }
      pintarTodo();
      const aviso = document.createElement("div");
      aviso.className = "panel";
      aviso.style.cssText = "margin-bottom:10px;border-color:#2e9e57;background:rgba(46,158,87,.12)";
      const avanzados = Math.max(0, JG.dia - diaIni);
      const totalPart = Math.max(partSim, JG.resultados.length - resAntes);
      aviso.innerHTML = `✅ <b>Simulación completada</b> (100%) hasta <b>${esc(fechaTexto(JG.dia))}</b> · ${avanzados} día(s) · <b>${totalPart}</b> partido(s) simulados${detenidoPorPartido ? " · <i>pausado por partido pendiente</i>" : ""}.`;
      const v = document.getElementById("vista");
      if (v) v.prepend(aviso);
    };
  });
  return frag;
}

// ---------- VISTA: plantilla ----------
function vistaPlantilla() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const jugadores = c.plantilla.map(id => JG.jugadores[id]).filter(Boolean);
  // propios cedidos a otros clubes: juegan fuera pero son del club (feedback)
  const cedidosFuera = Object.values(JG.jugadores).filter(j =>
    j.cedidoDe === c.id && j.cedidoA != null && j.cedidoA > 0 && j.clubId !== c.id);
  const disponibles = jugadores.filter(j => j.cedidoA == null);
  const finContrato = disponibles.filter(j => j.contrato > 0 && j.contrato <= 183);
  let html = "<h2>Plantilla (" + disponibles.length + " jugadores)</h2>";
  if (finContrato.length) {
    html += '<div class="msg bad">⚠️ ' + finContrato.length + " jugador(es) con contrato &lt;6 meses: " + finContrato.slice(0, 4).map(j => esc(j.nombre)).join(", ") + (finContrato.length > 4 ? "…" : "") + "</div>";
  }
  html += '<div class="tscroll"><table>' +
    "<tr><th>Nombre</th><th>Pos</th><th class='num'>Edad</th><th class='num' title='Media efectiva hoy (energía, forma, moral); entre paréntesis la media base'>OVR (base)</th><th class='num'>Pot.</th><th class='num'>Energía</th><th class='num'>Forma</th><th class='num'>Moral</th><th class='num'>Ritmo</th><th class='num'>Conf.</th><th class='num'>Valor</th><th class='num'>Sueldo</th><th>Contrato</th><th class='num'>Cláusula</th><th class='num'>PJ</th><th class='num'>Min</th><th class='num'>G</th><th class='num'>A</th><th class='num'>Nota</th><th>Estado</th></tr>";
  const ordenPos = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
  jugadores.sort((a, b) => (a.cedidoA != null) - (b.cedidoA != null) || ordenPos[a.pos] - ordenPos[b.pos] || b.mediaBase - a.mediaBase);
  for (const j of jugadores) {
    const fuera = j.cedidoA != null;
    html += '<tr class="jrow' + (fuera ? " cedido-fuera" : "") + '" data-jid="' + j.id + '">' +
      "<td><b>" + esc(j.nombre) + "</b>" + (j.canterano ? " 🎓" : "") + (j.delFilial && !j.fijoPrimero ? ' <span class="tag fil" title="Subido del filial">🎽 filial</span>' : "") + etiquetaCesion(j) + "</td>" +
      '<td><span class="tag ' + j.pos + '">' + j.pos + "</span>" + (j.posicionesAlt || []).map(p => ' <span class="tag ' + p + '" style="opacity:.65">' + p + "</span>").join("") + "</td>" +
      "<td class='num'>" + j.edad + "</td>" +
      '<td class="num"><span class="media ' + medCls(mediaEfectiva(j)) + '">' + Math.round(mediaEfectiva(j)) + "</span> <span class='forma'>(" + j.mediaBase + ")</span></td>" +
      "<td class='num'>" + j.potencial + "</td>" +
      '<td class="num">' + energiaTxt(j) + "</td>" +
      '<td class="num">' + formaTxt(j) + "</td>" +
      '<td class="num">' + moralTxt(j) + "</td>" +
      '<td class="num">' + pctTxt(j.ritmoComp, 45) + "</td>" +
      '<td class="num">' + pctTxt(j.confianza, 45) + "</td>" +
      "<td class='num'>" + fmtM(j.valor) + "</td>" +
      "<td class='num'>" + fmtM(j.sueldo) + "/a</td>" +
      "<td>" + contratoTexto(j) + "</td>" +
      "<td class='num'>" + (j.clausula ? fmtM(j.clausula) : "—") + "</td>" +
      "<td class='num'>" + j.pj + "</td><td class='num'>" + j.minutos + "</td><td class='num'>" + j.goles + "</td><td class='num'>" + j.asist + "</td>" +
      "<td class='num'>" + (j.notaMedia ? j.notaMedia.toFixed(1) : "—") + "</td>" +
      "<td>" + estadoJugador(j) + "</td></tr>";
  }
  html += "</table></div>";
  // sección: cedidos a otros clubes
  if (cedidosFuera.length) {
    html += "<h3 style='margin-top:16px'>Cedidos a otros clubes (no disponibles para partidos)</h3>" +
      '<div class="tscroll"><table><tr><th>Nombre</th><th>Pos</th><th class="num">Edad</th><th class="num">Media</th><th class="num">Valor</th><th class="num">Sueldo</th><th>Cedido a</th><th>Vuelve</th><th></th></tr>';
    for (const j of cedidosFuera) {
      html += '<tr class="jrow cedido-fuera" data-jid="' + j.id + '"><td><b>' + esc(j.nombre) + "</b></td>" +
        '<td><span class="tag ' + j.pos + '">' + j.pos + "</span></td>" +
        "<td class='num'>" + j.edad + "</td>" +
        '<td class="num"><span class="media ' + medCls(j.mediaBase) + '">' + j.mediaBase + "</span></td>" +
        "<td class='num'>" + fmtM(j.valor) + "</td>" +
        "<td class='num'>" + fmtM(j.sueldo) + "</td>" +
        '<td><span class="tag ces">Cedido a ' + esc(j.cedidoA > 0 && JG.clubes[j.cedidoA] ? JG.clubes[j.cedidoA].nombre : j.cedidoAExterno || "?") + "</span></td>" +
        "<td>Fin de temporada</td>" +
        '<td><button class="btn small" onclick="recuperarCedidoUI(' + j.id + ')">↩ Recuperar (' + fmtM(costeRecuperarCedido(j, c)) + ")</button></td></tr>";
    }
    html += "</table></div>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  p.querySelectorAll(".jrow").forEach(row => row.onclick = () => abrirFichaJugador(+row.dataset.jid));
  return frag;
}

function moralTxt(j) {
  const m = j.moralPct != null ? j.moralPct : Math.round((j.moral || 5) * 10);
  return pctTxt(m, 45);
}
function pctTxt(v, umbralMal) {
  if (v == null) return "—";
  const color = v >= 65 ? "dinero-ok" : v < (umbralMal || 40) ? "dinero-mal" : "";
  return '<span class="' + color + '">' + Math.round(v) + "%</span>";
}
function formaTxt(j) {
  const f = j.forma != null ? j.forma : 50;
  const color = f >= 70 ? "dinero-ok" : f >= 40 ? "" : "dinero-mal";
  return '<span class="' + color + '">' + Math.round(f) + "%" + tendencia(f, j._ayerForma) + "</span>";
}
// v2.1: tendencia diaria (vs ayer) — flecha si cambió
function tendencia(actual, ayer, invertir) {
  if (ayer == null || actual == null) return "";
  const d = actual - ayer;
  if (Math.abs(d) < 0.8) return "";
  const bien = invertir ? d < 0 : d > 0;
  return ' <span style="font-size:.62rem">' + (d > 0 ? "▲" : "▼") + "</span>";
}
function energiaTxt(j) {
  const e = j.energia;
  const color = e >= 75 ? "dinero-ok" : e >= 50 ? "" : "dinero-mal";
  return '<span class="' + color + '">' + Math.round(e) + "%" + tendencia(e, j._ayerEnergia) + "</span>";
}

// ---------- ficha de jugador ----------
function abrirFichaJugador(jid) {
  const j = JG.jugadores[jid];
  if (!j) return;
  const c = clubUsuario();
  const esMio = j.clubId === c.id && j.cedidoA == null;
  const box = $("modalBox");
  const attrsHTML = Object.entries(j.attrs).map(([k, v]) => "<div class='at'><b>" + Math.round(v) + "</b><span>" + k + "</span></div>").join("");
  const historial = (j.historial || []).slice(-5).reverse().map(h =>
    "<tr><td>" + nombreTemporada(h.temporada) + "</td><td>" + (h.club != null && JG.clubes[h.club] ? esc(JG.clubes[h.club].nombre) : "Libre") + "</td><td class='num'>" + h.media + "</td><td class='num'>" + h.pj + "</td><td class='num'>" + h.goles + "</td></tr>").join("");
  box.innerHTML =
    '<button class="close" onclick="cerrarModal()">✕</button>' +
    "<h3>" + esc(j.nombre) + ' <span class="tag ' + j.pos + '">' + j.pos + "</span>" + etiquetaCesion(j) + "</h3>" +
    "<p style='color:var(--tx2);font-size:.9rem'>" + (j.clubId != null && JG.clubes[j.clubId] ? esc(JG.clubes[j.clubId].nombre) : "Agente libre") + " · " + j.edad + " años · " + POS_NOMBRE[j.pos] + ((j.posicionesAlt || []).length ? " · también " + j.posicionesAlt.map(p => POS_NOMBRE[p]).join(", ") : "") + " · potencial " + j.potencial + "</p>" +
    '<div class="barras">' +
    '<div>GRL base <b>' + grlBase(j) + '</b> · GRL actual <b class="media ' + medCls(grlActual(j)) + '">' + grlActual(j) + '</b> · GRL efectivo <b class="media ' + medCls(grlEfectivo(j)) + '">' + grlEfectivo(j) + "</b> · Potencial est. <b>" + potencialEstimado(j, c) + "</b></div>" +
    '<div class="bar"><i style="width:' + grlEfectivo(j) + '%"></i></div></div>' +
    '<div class="grid3" style="margin:8px 0">' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">FORMA</div><div style="font-weight:800" class="' + ((j.forma || 50) >= 65 ? "dinero-ok" : (j.forma || 50) < 40 ? "dinero-mal" : "") + '">' + Math.round(j.forma || 50) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">ENERGÍA</div><div style="font-weight:800" class="' + (j.energia >= 65 ? "dinero-ok" : j.energia < 40 ? "dinero-mal" : "") + '">' + Math.round(j.energia) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">MORAL</div><div style="font-weight:800" class="' + (moralPct(j) >= 65 ? "dinero-ok" : moralPct(j) < 40 ? "dinero-mal" : "") + '">' + Math.round(moralPct(j)) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">RITMO</div><div style="font-weight:800" class="' + ((j.ritmoComp || 50) >= 65 ? "dinero-ok" : (j.ritmoComp || 50) < 40 ? "dinero-mal" : "") + '">' + Math.round(j.ritmoComp || 50) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">CONFIANZA</div><div style="font-weight:800" class="' + ((j.confianza || 50) >= 65 ? "dinero-ok" : (j.confianza || 50) < 40 ? "dinero-mal" : "") + '">' + Math.round(j.confianza || 50) + '%</div></div>' +
    (j._racha ? '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">RACHA</div><div style="font-weight:800">' + (j._racha > 0 ? "🔥 x" + j._racha : "❄️ x" + Math.abs(j._racha)) + '</div></div>' : "") +
    "</div>" +
    (j.personalidad ? '<p style="font-size:.75rem;color:var(--tx2);margin:4px 0">Personalidad: <b>' + nombrePersonalidad(j.personalidad) + "</b> — " + descPersonalidad(j.personalidad) + "</p>" : "") +
    '<div class="atributos">' + attrsHTML + "</div>" +
    '<dl class="kv">' +
    "<dt>Valor de mercado</dt><dd>" + fmtM(j.valor) + "</dd>" +
    "<dt>Sueldo</dt><dd>" + fmtM(j.sueldo) + "/año</dd>" +
    "<dt>Contrato</dt><dd>" + contratoTexto(j) + (j.contrato > 0 ? " (" + j.contrato + " días)" : "") + "</dd>" +
    "<dt>Cláusula</dt><dd>" + (j.clausula ? fmtM(j.clausula) : "sin cláusula") + "</dd>" +
    "<dt>Temporada</dt><dd>" + j.pj + " PJ · " + j.minutos + "' · " + j.goles + " G · " + j.asist + " A · " + j.tarjetasA + "🟨 " + j.tarjetasR + "🟥 · nota " + (j.notaMedia ? j.notaMedia.toFixed(1) : "—") + "</dd>" +
    "</dl>" +
    (j.lesionDias > 0 ? '<div class="msg bad">🚑 Lesionado: ' + esc(j.lesionTipo) + " · le quedan " + j.lesionDias + " días de baja</div>" : "") +
    (j.sancionPartidos > 0 ? '<div class="msg bad">🟥 Sancionado: ' + j.sancionPartidos + " partido(s)</div>" : "") +
    (j.historial && j.historial.length ? "<h3>Historial</h3><div class='tscroll'><table><tr><th>Temp</th><th>Club</th><th class='num'>Media</th><th class='num'>PJ</th><th class='num'>G</th></tr>" + historial + "</table></div>" : "") +
    (esMio
      ? '<div style="margin-top:14px">' +
        '<button class="btn small sec" onclick="toggleTransferible(' + j.id + ')">' + (j.transferible ? "Quitar del mercado" : "Poner transferible") + "</button> " +
        '<button class="btn small sec" onclick="formRenovar(' + j.id + ')">Renovar</button> ' +
        '<button class="btn small sec" onclick="formCeder(' + j.id + ')">Ceder</button>' +
        "</div>" + accionesExtraFicha(j) +
        (esMio && !j.canterano ? '<div style="margin-top:12px"><label style="font-size:.8rem;color:var(--tx2)">Entrenar atributo (v2.2):<br><select class="selEntrenoAttr" data-jid="' + j.id + '">' +
          '<option value="">— Sin foco de atributo —</option>' +
          (ATRIBUTOS_ENTRENO[j.pos] || []).filter(a => j.attrs[a.id] != null).map(a => '<option value="' + a.id + '"' + (j.entrenoAtributo === a.id ? " selected" : "") + ">" + a.nombre + " (" + Math.round(j.attrs[a.id]) + ")</option>").join("") +
          "</select></label></div>" : "") +
        "<div id='zonaRenovar' style='margin-top:10px'></div>"
      : j.clubId != null && j.cedidoA == null && !j.canterano
        ? '<div style="margin-top:14px" id="zonaOferta"></div><button class="btn small" onclick="formOferta(' + j.id + ')">Hacer oferta</button>' +
          (c.filialId ? ' <button class="btn small sec" onclick="formOferta(' + j.id + ', true)">Fichar para el filial</button>' : "")
        : j.clubId == null
          ? '<div style="margin-top:14px" id="zonaOferta"></div><button class="btn small" onclick="formOferta(' + j.id + ')">Fichar (agente libre)</button>' +
            (c.filialId ? ' <button class="btn small sec" onclick="formOferta(' + j.id + ', true)">Fichar para el filial</button>' : "")
          : "") +
    "<div id='zonaMsgFicha' style='margin-top:10px'></div>";
  $("modal").classList.add("on");
  // v2.2: selector de entrenamiento por atributo
  const selAttr = box.querySelector(".selEntrenoAttr");
  if (selAttr) {
    selAttr.onchange = () => {
      const r = asignarEntrenoAtributo(+selAttr.dataset.jid, selAttr.value);
      msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
    };
  }
}
function cerrarModal() { $("modal").classList.remove("on"); }
window.cerrarModal = cerrarModal;
window.abrirFichaJugador = abrirFichaJugador;

function msgFicha(html, tipo) {
  const z = $("zonaMsgFicha");
  if (z) z.innerHTML = '<div class="msg ' + tipo + '">' + html + "</div>";
}

window.toggleTransferible = (jid) => {
  const r = ponerTransferible(JG.clubUsuario, jid, !JG.jugadores[jid].transferible);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  pintarTodo();
};
window.formRenovar = (jid) => {
  const j = JG.jugadores[jid];
  const c = clubUsuario();
  const min = sueldoDesdeMedia(j.mediaBase, c.nivel, j.mediaBase >= 85);
  $("zonaRenovar").innerHTML =
    '<div class="msg info">Pide alrededor de ' + fmtM(min) + "/año. Actual: " + fmtM(j.sueldo) + ". Presupuesto salarial: " + fmtM(c.presupuestoSalarial) + " (margen " + fmtM(margenSalarial(c)) + ").</div>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
    '<label>Sueldo (M€/año)<br><input type="number" id="renSueldo" value="' + Math.max(0.05, min * 1.1).toFixed(2) + '" step="0.01" min="0.02" style="width:130px"></label>' +
    '<label>Años<br><input type="number" id="renAnios" value="3" min="1" max="5" style="width:80px"></label>' +
    '<button class="btn small" onclick="hacerRenovar(' + jid + ')">Ofrecer renovación</button></div>';
};
window.hacerRenovar = (jid) => {
  const sueldo = +$("renSueldo").value, anios = +$("renAnios").value;
  const r = renovarJugador(JG.clubUsuario, jid, anios, sueldo);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  if (r.ok) pintarTodo();
};
window.formCeder = (jid) => {
  const destinos = listarClubesParaCesion(jid);
  $("zonaRenovar").innerHTML =
    '<div class="msg info">Elige club de destino (hasta final de temporada; juega y se desarrolla allí, y su sueldo deja de contar aquí).</div>' +
    '<select id="selCesion" style="max-width:100%">' +
    destinos.map(d => '<option value="' + d.id + '">' + esc(d.nombre) + " (" + esc(COMPETICIONES.find(x => x.id === d.comp).nombre) + ")</option>").join("") +
    '</select> <button class="btn small" style="margin-left:8px" onclick="hacerCesion(' + jid + ')">Ceder</button>';
};
window.hacerCesion = (jid) => {
  const r = cederJugador(JG.clubUsuario, jid, +$("selCesion").value);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  if (r.ok) { cerrarModal(); pintarTodo(); }
};
window.formOferta = (jid, paraFilial) => {
  const j = JG.jugadores[jid];
  const c = clubUsuario();
  const destino = paraFilial && c.filialId ? JG.clubes[c.filialId] : c;
  const valor = j.clubId != null && j.clubId > 0 ? valorReal(j) : 0;
  const sueldoMin = j.clubId == null ? (j.sueldoPide || sueldoDesdeMedia(j.mediaBase, destino.nivel, false)) : sueldoDesdeMedia(j.mediaBase, destino.nivel, j.mediaBase >= 85);
  const neg = JG.negociaciones && JG.negociaciones[jid];
  const enCd = neg && neg.cooldownHasta && JG.dia < neg.cooldownHasta;
  // v2.2: si ya hay acuerdo con el club, indicar que se negocia en Ofertas
  const faseJug = neg && neg.fase === "jugador";
  $("zonaOferta").innerHTML =
    (enCd ? '<div class="msg bad">⛔ ' + esc(negCooldownMsg(j)) + "</div>" : "") +
    (faseJug ? '<div class="msg ok">✅ Acuerdo con su club por <b>' + fmtM(neg.precioAcordado) + '</b>. Termina de cerrar el contrato en la pestaña <b>Ofertas</b>.</div>' : "") +
    '<div class="msg info">Destino: <b>' + esc(destino.nombre) + "</b> · Presupuesto: <b>" + fmtM(presupuestoDisponible(destino)) + "</b> · Margen salarial: <b>" + fmtM(margenSalarial(destino)) + "</b>." +
    (j.clubId != null && j.clubId > 0 ? " Valor: " + fmtM(valor) + " · Cláusula: " + (j.clausula ? fmtM(j.clausula) : "sin cláusula") + ". <b>Primero se negocia con el club</b>; cuando acepte, cerrarás el contrato con el jugador." : " Agente libre: se negocia solo el sueldo.") + "</div>" +
    (enCd ? "" :
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
    (j.clubId != null && j.clubId > 0 && !faseJug ? '<label>Traspaso (M€)<br><input type="number" id="ofImporte" value="' + Math.max(0.1, valor * 1.2).toFixed(1) + '" step="0.1" min="0" style="width:130px"></label>' : "") +
    (j.clubId == null ? '<label>Sueldo (M€/año)<br><input type="number" id="ofSueldo" value="' + Math.max(0.05, sueldoMin * 1.15).toFixed(2) + '" step="0.01" min="0.02" style="width:130px"></label>' +
      '<label>Años<br><input type="number" id="ofAnios" value="3" min="1" max="5" style="width:80px"></label>' : "") +
    (faseJug ? "" : '<button class="btn small" onclick="hacerOferta(' + jid + (paraFilial ? ", true" : "") + ')">Enviar oferta al club</button>') +
    "</div>") +
    '<div id="zonaMsgOferta" style="margin-top:8px"></div>';
};
window.hacerOferta = (jid, paraFilial) => {
  const importe = $("ofImporte") ? +$("ofImporte").value : 0;
  const sueldo = $("ofSueldo") ? +$("ofSueldo").value : 1;
  const anios = $("ofAnios") ? +$("ofAnios").value : 3;
  const r = ofertaUsuarioAJugador(jid, importe, sueldo, anios, paraFilial);
  pintarRespuestaOferta(r, jid, paraFilial);
};
window.contraoferta = (jid, paraFilial) => {
  const importe = $("ofImporte2") ? +$("ofImporte2").value : ($("ofImporte") ? +$("ofImporte").value : 0);
  const sueldo = $("ofSueldo") ? +$("ofSueldo").value : 1;
  const anios = $("ofAnios") ? +$("ofAnios").value : 3;
  const r = ofertaUsuarioAJugador(jid, importe, sueldo, anios, paraFilial);
  pintarRespuestaOferta(r, jid, paraFilial);
};
// pintar la respuesta de una negociación (club o agente libre)
function pintarRespuestaOferta(r, jid, paraFilial) {
  const zona = $("zonaMsgOferta");
  if (!zona) return msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  let html = '<div class="msg ' + (r.ok ? "ok" : "bad") + '">' + esc(r.msg) + "</div>";
  // estabilidad / ánimo de la negociación
  if (!r.ok && r.estabilidad != null) {
    const est = r.estabilidad;
    const color = est >= 60 ? "dinero-ok" : est >= 30 ? "" : "dinero-mal";
    html += '<div style="margin:6px 0"><span style="font-size:.78rem">Ánimo de la negociación:</span> ' +
      '<span style="display:inline-block;width:110px;height:10px;border-radius:6px;background:#333;vertical-align:middle;margin:0 6px;overflow:hidden">' +
      '<span style="display:block;height:100%;width:' + est + '%;background:' + (est >= 60 ? "var(--ok)" : est >= 30 ? "#c9a02b" : "var(--bad)") + '"></span></span>' +
      '<b class="' + color + '">' + est + "%</b>" +
      (est >= 60 ? " — tranquilo, sigue regateando" : est >= 30 ? " — empiezan a cansarse" : " — a punto de romperse") + "</div>";
  }
  // nueva contraoferta editable
  if (!r.ok && r.contra != null && !r.roto && !r.cooldown) {
    html += '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px">' +
      '<label style="font-size:.78rem">Tu nueva oferta (M€)<br><input type="number" id="ofImporte2" value="' + r.contra.toFixed(1) + '" step="0.1" min="0" style="width:110px"></label>' +
      '<button class="btn small" onclick="contraoferta(' + jid + (paraFilial ? ", true" : "") + ')">Enviar</button></div>';
  }
  // agente libre: mostrar lo que pide y repetir
  if (!r.ok && r.pide != null && r.libre) {
    html += '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px">' +
      '<label style="font-size:.78rem">Tu oferta de sueldo (M€/año)<br><input type="number" id="ofSueldo" value="' + r.pide.toFixed(2) + '" step="0.01" min="0.02" style="width:110px"></label>' +
      '<label>Años<br><input type="number" id="ofAnios" value="3" min="1" max="5" style="width:70px"></label>' +
      '<button class="btn small" onclick="hacerOferta(' + jid + (paraFilial ? ", true" : "") + ')">Ofrecer</button></div>';
  }
  if (r.ok || r.faseJugador) setTimeout(() => { cerrarModal(); pintarTodo(); }, 1100);
  zona.innerHTML = html;
}

// ---------- VISTA: táctica (campo con drag & drop) ----------
let dragJid = null;
// opciones con etiqueta legible (para los selectores tácticos v3)
function opcionesLista(arr, actual, etiquetas) {
  return arr.map(o => '<option value="' + o + '"' + (o === actual ? " selected" : "") + ">" + (etiquetas && etiquetas[o] ? etiquetas[o] : o) + "</option>").join("");
}
// SUBBUTEO 3.0: guardar el once como onceV3 = [{id, hueco:ix}] y limpiar
// el formato antiguo (onceManual ya no arrastra posiciones naturales)
function sincronizarOnceV3(c, onceIds) {
  c.tactica.onceV3 = onceIds.slice(0, 11).map((id, i) => ({ id, hueco: i }));
  c.tactica.onceManual = null;
}
function vistaTactica() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const opciones = (arr, actual) => arr.map(o => '<option value="' + o + '"' + (o === actual ? " selected" : "") + ">" + o + "</option>").join("");
  const alin = alineacion(c);
  // v2.2 D3: modo edición — mover al jugador cambia su zona/puesto.
  // Sin edición, arrastrar INTERCAMBIA jugadores sin tocar posiciones.
  // v2.2 D3: el once guardado se conserva aunque se pulse "Automático"
  if (alin.manual && alin.once && alin.once.length === 11) UI._onceGuardado = alin.once.slice();
  const unaVezGuardado = UI._onceGuardado && UI._onceGuardado.length === 11 &&
    UI._onceGuardado.every(id => JG.jugadores[id] && JG.jugadores[id].clubId === c.id && disponible(JG.jugadores[id]));
  // v3.2: dos subapartados — (a) Alineación inicial (once + banquillo),
  // (b) Editor de táctica (posiciones arrastrables por zona del campo)
  if (UI.tacticaModo == null) UI.tacticaModo = "alineacion";
  p.innerHTML = "<h2>Alineación inicial</h2>" +
    '<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">' +
    '<button class="btn small' + (UI.tacticaModo === "alineacion" ? "" : " sec") + '" id="tabAlin">👥 Alineación</button>' +
    '<button class="btn small' + (UI.tacticaModo === "tacticajson" ? "" : " sec") + '" id="tabTacticaEd">📋 Táctica</button></div>' +
    (UI.tacticaModo === "tacticajson" ? "" :
    '<div class="tactsel">' +
    '<label>Formación<br><select id="selFormacion">' + opciones(FORMACIONES, c.tactica.formacion) + "</select></label>" +
    '<label>Mentalidad<br><select id="selMentalidad">' + opcionesLista(MENTALIDADES_V3, c.tactica.mentalidad, NIVEL_TXT) + "</select></label>" +
    '<label>Presión<br><select id="selPresion">' + opcionesLista(PRESIONES_V3, c.tactica.presion, NIVEL_TXT) + "</select></label>" +
    '<label>Línea defensiva<br><select id="selLinea">' + opcionesLista(LINEAS_DEF, c.tactica.lineaDefensiva, NIVEL_TXT) + "</select></label>" +
    '<label>Anchura<br><select id="selAnchura">' + opcionesLista(ANCHURAS, c.tactica.anchura, NIVEL_TXT) + "</select></label>" +
    '<label>Ritmo<br><select id="selRitmo">' + opcionesLista(RITMOS, c.tactica.ritmo, NIVEL_TXT) + "</select></label>" +
    '<label>Estilo de juego<br><select id="selEstilo">' + opcionesLista(ESTILOS_JUEGO, c.tactica.estilo, NIVEL_TXT) + "</select></label>" +
    // v3.3 FIX (bug preexistente v3.2): ENTRENAMIENTOS nunca existió (quedó
    // huérfano al migrar a entrenamientos individuales v1.4) y rompía la
    // pestaña con ReferenceError. Selector desde FOCOS_ENTRENO (engine2), el
    // modo global del club; el foco individual vive en la pestaña Entrenamientos.
    '<label>Entrenamiento<br><select id="selEntrenamiento">' + FOCOS_ENTRENO.map(f => '<option value="' + f.id + '"' + (c.entrenamiento === f.id ? " selected" : "") + ">" + f.nombre + "</option>").join("") + "</select></label>" +
    '<div style="display:flex;gap:6px;align-items:flex-end;flex-wrap:wrap">' +
    '<button class="btn small sec" onclick="guardarOnceManual()">💾 Guardar once</button>' +
    '<button class="btn small sec" onclick="borrarOnceManual()">↺ Automático</button>' +
    (unaVezGuardado && !alin.manual ? '<button class="btn small" onclick="cargarOnceGuardado()">📂 Cargar once guardado</button>' : "") +
    '<button class="btn small sec" id="btnEditarPos" onclick="toggleEditarTactica()">ℹ️ Cómo funciona</button></div>' +
    "</div>" +
    '<div id="msgTactica" style="margin:6px 0"></div>' +
    '<div class="msg info">Arrastra un jugador sobre otro para <b>intercambiar sus posiciones</b>, o a una zona libre del campo para enviarlo al <b>hueco</b> más cercano (el motor usará EXACTAMENTE esa posición). Desde el banquillo: toca un suplente y luego al jugador al que sustituye.</div>' +
    '<div class="tactwrap">' +
      '<div class="banqlist" id="banquilloTactica"></div>' +
      '<div class="campo2" id="campoTactica">' +
        '<div class="c2linea c2medio"></div><div class="c2circulo"></div>' +
        '<div class="c2area c2arSup"></div><div class="c2area c2arInf"></div>' +
        '<div class="c2areaCh c2arChSup"></div><div class="c2areaCh c2arChInf"></div>' +
        '<div class="c2punto"></div>' +
      "</div>" +
    "</div>" +
    '<p style="color:var(--tx2);font-size:.78rem;margin-top:10px">Deja el cursor sobre un jugador para ver sus posiciones (primaria y secundarias) y su rendimiento en cada una. Toca/arrastra para <b>intercambiar</b> jugadores; suelta un suplente en una zona para meterlo en el once.</p>');

  // ---- v3.2 SUBAPARTADO: EDITOR DE TÁCTICA (posiciones arrastrables) ----
  // Solo posiciones, sin nombres ni medias; zonas del campo diferenciadas
  // por franja; arrastrar una posición a otra zona cambia su rol al soltar.
  const rolNombre = { por: "Portero", ld: "Lateral dcho", li: "Lateral izq", dfc: "Central", mcd: "Pivote", mc: "Mediocentro", mi: "Interior izq", md: "Interior dcho", mco: "Mediocentro organizador", mp: "Mediapunta", ei: "Extremo izq", ed: "Extremo dcho", dc: "Delantero centro" };
  if (UI.tacticaModo === "tacticajson") {
    p.innerHTML = "<h2>Táctica del equipo</h2>" +
      '<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">' +
      '<button class="btn small sec" id="tabAlin">👥 Alineación</button>' +
      '<button class="btn small" id="tabTacticaEd">📋 Táctica</button></div>' +
      '<div class="msg info">Edita la <b>disposición de posiciones</b> sobre el campo: arrastra cada posición a otra zona y, al soltarla, se convierte en la posición dominante de esa zona. No hay nombres ni medias — eso va en <b>Alineación</b>. El resto de instrucciones (formación base, mentalidad, presión…) están debajo.</div>' +
      '<div class="tactsel" style="margin-top:10px">' +
      '<label>Formación base<br><select id="selFormacion">' + opciones(FORMACIONES, c.tactica.formacion) + "</select></label></div>" +
      '<div class="tactwrap"><div class="campo2" id="campoEditorTact" style="cursor:crosshair">' +
      '<div class="c2linea c2medio"></div><div class="c2circulo"></div>' +
      '<div class="c2area c2arSup"></div><div class="c2area c2arInf"></div>' +
      '<div class="c2areaCh c2arChSup"></div><div class="c2areaCh c2arChInf"></div><div class="c2punto"></div>' +
      [
        [0,0,25,20,"EI"],[0,25,50,20,"DC"],[0,75,25,20,"ED"],
        [20,0,20,20,"MI"],[20,20,30,20,"MCO"],[20,50,30,20,"MP"],[20,80,20,20,"MD"],
        [40,0,20,20,"MI"],[40,20,30,20,"MCD"],[40,50,30,20,"MC"],[40,80,20,20,"MD"],
        [60,0,25,22,"LI"],[60,25,50,22,"DFC"],[60,75,25,22,"LD"],[82,0,100,18,"POR"]
      ].map(([tp,l,w,h,txt],i)=>{
        const bTop = tp>0 ? ";border-top:1px dashed rgba(255,255,255,.16)" : "";
        const bRight = (txt!=="POR" && l+w<100) ? ";border-right:1px dashed rgba(255,255,255,.16)" : "";
        return '<div class="zonatac" style="top:'+tp+'%;left:'+l+'%;width:'+w+'%;height:'+h+'%'+bTop+bRight+'>'+txt+'</div>';
      }).join("") +
      "</div></div>" +
      '<p style="color:var(--tx2);font-size:.78rem;margin-top:8px">Franjas (arriba→abajo): ataque · creación · mediocampo · defensa · portero. Al soltar una posición dentro de una franja se reasigna al rol típico de esa zona.</p>';
    // pintar los huecos (solo el rol, sin jugador) — efectivos: si hay
    // posiciones editadas se muestran esas (huecosCustom)
    const campoEd = p.querySelector("#campoEditorTact");
    const huecosEd = huecosDelClub(c);
    huecosEd.forEach((h, i) => {
      const d = el("div", "huedit");
      d.style.left = h.x + "%";
      d.style.top = (100 - h.y) + "%";
      d.dataset.ix = i;
      d.style.touchAction = "none";
      d.innerHTML = '<span class="dot2">' + ({ por: "POR", ld: "LD", li: "LI", dfc: "DFC", mcd: "MCD", mc: "MC", mi: "MI", md: "MD", mco: "MCO", mp: "MP", ei: "EI", ed: "ED", dc: "DC" }[h.rol] || h.rol.toUpperCase()) + "</span>";
      d.title = (rolNombre[h.rol] || h.rol) + " — arrastra a otra zona";
      campoEd.appendChild(d);
    });
      const aplicarHuecoEn = (ix, clientX, clientY) => {
          if (ix == null || Number.isNaN(ix)) return;
          const rect = campoEd.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const x = clamp(((clientX - rect.left) / rect.width) * 100, 4, 96);
          const yVis = clamp(((clientY - rect.top) / rect.height) * 100, 4, 96);
          const yLog = 100 - yVis;
          const rolDeZona = yVis < 20 ? (x < 25 ? "ei" : x > 75 ? "ed" : "dc")
            : yVis < 40 ? (x < 20 || x > 80 ? "mc" : "mp")
            : yVis < 60 ? (x >= 20 && x < 50 ? "mcd" : "mc")
            : yVis < 82 ? (x < 25 ? "li" : x > 75 ? "ld" : "dfc")
            : "por";
          const huecos = huecosDelClub(c).slice();
          huecos[ix] = { x: Math.round(x), y: Math.round(yLog), rol: rolDeZona };
          guardarTacticaPersonalizada(c, huecos);
          pintarTodo();
        };

      let ptrIx = null;
      let ptrId = null;
      let ptrMoved = false;
      let ptrStartX = 0;
      let ptrStartY = 0;
      let ptrEl = null;

      const limpiarPointer = () => {
        const moved = ptrMoved;
        ptrIx = null;
        ptrId = null;
        ptrMoved = false;
        ptrEl = null;
        return moved;
      };

      const onDocMove = e => {
        if (ptrIx === null || e.pointerId !== ptrId || !ptrEl) return;
        const rect = campoEd.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dx = e.clientX - ptrStartX;
        const dy = e.clientY - ptrStartY;
        if (!ptrMoved && Math.hypot(dx, dy) < 3) return;
        ptrMoved = true;
        const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
        const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
        ptrEl.style.left = x + "%";
        ptrEl.style.top = y + "%";
        e.preventDefault();
      };

      const onDocUp = e => {
        if (ptrIx === null || e.pointerId !== ptrId) return;
        document.removeEventListener("pointermove", onDocMove);
        document.removeEventListener("pointerup", onDocUp);
        document.removeEventListener("pointercancel", onDocCancel);
        const ix = ptrIx;
        const moved = limpiarPointer();
        if (moved) aplicarHuecoEn(ix, e.clientX, e.clientY);
      };

      const onDocCancel = e => {
        if (ptrIx === null || e.pointerId !== ptrId) return;
        document.removeEventListener("pointermove", onDocMove);
        document.removeEventListener("pointerup", onDocUp);
        document.removeEventListener("pointercancel", onDocCancel);
        const moved = limpiarPointer();
        if (moved) pintarTodo();
      };

      campoEd.querySelectorAll(".huedit").forEach(hd => {
        hd.addEventListener("pointerdown", e => {
          if (!e.isPrimary || ptrIx !== null) return;
          if (e.pointerType === "mouse" && e.button !== 0) return;
          ptrIx = Number(hd.dataset.ix);
          ptrId = e.pointerId;
          ptrMoved = false;
          ptrStartX = e.clientX;
          ptrStartY = e.clientY;
          ptrEl = hd;
          e.preventDefault();
          document.addEventListener("pointermove", onDocMove, { passive: false });
          document.addEventListener("pointerup", onDocUp);
          document.addEventListener("pointercancel", onDocCancel);
        });
      });

    p.querySelector("#selFormacion").onchange = e => {
      c.tactica.formacion = e.target.value;
      c.tactica.huecosCustom = null;   // cambiar formación descarta las posiciones editadas
      sincronizarOnceV3(c, alineacion(c).once.slice());
      pintarTodo();
    };
    frag.appendChild(p);
    // selects tácticos comunes (mentalidad etc.)
    const p2 = el("div", "panel");
    p2.innerHTML = "<h3>Instrucciones de equipo</h3>" +
      '<div class="tactsel">' +
      '<label>Mentalidad<br><select id="selMentalidad">' + opcionesLista(MENTALIDADES_V3, c.tactica.mentalidad, NIVEL_TXT) + "</select></label>" +
      '<label>Presión<br><select id="selPresion">' + opcionesLista(PRESIONES_V3, c.tactica.presion, NIVEL_TXT) + "</select></label>" +
      '<label>Línea defensiva<br><select id="selLinea">' + opcionesLista(LINEAS_DEF, c.tactica.lineaDefensiva, NIVEL_TXT) + "</select></label>" +
      '<label>Anchura<br><select id="selAnchura">' + opcionesLista(ANCHURAS, c.tactica.anchura, NIVEL_TXT) + "</select></label>" +
      '<label>Ritmo<br><select id="selRitmo">' + opcionesLista(RITMOS, c.tactica.ritmo, NIVEL_TXT) + "</select></label>" +
      '<label>Estilo de juego<br><select id="selEstilo">' + opcionesLista(ESTILOS_JUEGO, c.tactica.estilo, NIVEL_TXT) + "</select></label>" +
      "</div>";
    frag.appendChild(p2);
    p2.querySelector("#selMentalidad").onchange = e => { c.tactica.mentalidad = e.target.value; pintarTodo(); };
    p2.querySelector("#selPresion").onchange = e => { c.tactica.presion = e.target.value; pintarTodo(); };
    p2.querySelector("#selLinea").onchange = e => { c.tactica.lineaDefensiva = e.target.value; pintarTodo(); };
    p2.querySelector("#selAnchura").onchange = e => { c.tactica.anchura = e.target.value; pintarTodo(); };
    p2.querySelector("#selRitmo").onchange = e => { c.tactica.ritmo = e.target.value; pintarTodo(); };
    p2.querySelector("#selEstilo").onchange = e => { c.tactica.estilo = e.target.value; pintarTodo(); };
    // (si hay táctica personalizada, mostrar aviso)
    if (c.tactica.huecosCustom && c.tactica.huecosCustom.length) {
      const av = el("div", "msg ok");
      av.innerHTML = "✅ Usando <b>posiciones personalizadas</b> (" + c.tactica.huecosCustom.length + " huecos guardados). El motor usa exactamente estas coordenadas y roles. <button class='btn small sec' id='btnResetHuecos'>Volver a la formación estándar</button>";
      frag.insertBefore(av, p2);
      av.querySelector("#btnResetHuecos").onclick = () => { c.tactica.huecosCustom = null; pintarTodo(); };
    }
    // botones de cambio de subapartado
    const tabA2 = p.querySelector("#tabAlin"), tabT2 = p.querySelector("#tabTacticaEd");
    if (tabA2) tabA2.onclick = () => { UI.tacticaModo = "alineacion"; pintarTodo(); };
    if (tabT2) tabT2.onclick = () => { UI.tacticaModo = "tacticajson"; pintarTodo(); };
    return frag;
  }
  frag.appendChild(p);

  // --- campo con los jugadores del once: cada jugador en su HUECO v3 ---
  // (las coordenadas del dibujo y del motor SON las mismas — AUD-TAC-001)
  const campo = p.querySelector("#campoTactica");
  const huecosV3 = alin.huecos || obtenerHuecosFormacion(c.tactica.formacion);
  const onceActual = alin.once.slice();
  UI._onceVista = onceActual;   // para el drag desde el banquillo
  onceActual.forEach((jid, i) => {
    const j = JG.jugadores[jid];
    if (!j) return;
    const base = huecosV3[i] ? { x: huecosV3[i].x, y: huecosV3[i].y } : { x: 50, y: 50 };
    const pos = base;
    const jug = el("div", "jug2");
    jug.style.left = pos.x + "%";
    jug.style.top = (100 - pos.y) + "%";
    jug.dataset.jid = jid;
    jug.dataset.idx = i;
    const repos = alin.repos[jid];
    // v3: etiqueta = ROL del hueco (lo que el motor usará de verdad)
    const rolTxt = { por: "POR", ld: "LD", li: "LI", dfc: "DFC", mcd: "MCD", mc: "MC", mi: "MI", md: "MD", mco: "MCO", mp: "MP", ei: "EI", ed: "ED", dc: "DC" }[huecosV3[i].rol] || huecosV3[i].rol.toUpperCase();
    const puesto = rolTxt;
    const factor = factorPosicion(j, ROL_POS[huecosV3[i].rol]);
    jug.title = j.nombre + " · " + j.pos + (j.posicionesAlt && j.posicionesAlt.length ? " / " + j.posicionesAlt.join(" / ") : "") +
      "\nRinde al " + Math.round(factor * 100) + "% como " + rolTxt +
      (repos ? "\n(reubicado: " + repos + ")" : "") + "\nEnergía " + Math.round(j.energia) + "% · Forma " + Math.round(j.forma || 50) + "%";
    const mediaPos = Math.round(mediaEfectiva(j) * factor);
    jug.innerHTML = '<div class="dot2' + (factor < 1 ? " dotwarn" : "") + '">' + mediaPos + "</div>" +
      '<span class="jpuesto">' + esc(puesto) + "</span><span>" + esc(j.nombre.split(" ").slice(-1)[0]) + "</span>";
    if (factor < 0.95) jug.classList.add("fueraPuesto");
    habilitarDrag(jug, true);
    campo.appendChild(jug);
  });
  // --- banquillo (columna izquierda) ---
  const banco = p.querySelector("#banquilloTactica");
  const enOnce = new Set(onceActual);
  const suplentes = c.plantilla.map(id => JG.jugadores[id])
    .filter(j => j && j.cedidoA == null && disponible(j) && !enOnce.has(j.id))
    .sort((a, b) => POS_LINEA[a.pos] - POS_LINEA[b.pos] || mediaEfectiva(b) - mediaEfectiva(a));
  let htmlB = '<div class="banqtitulo">Banquillo (' + suplentes.length + ")</div>";
  for (const j of suplentes) {
    htmlB += '<div class="banqjug' + (UI.selBanquillo === j.id ? " sel" : "") + '" draggable="true" data-jid="' + j.id + '" title="' + esc(j.nombre + " · " + j.pos + (j.posicionesAlt && j.posicionesAlt.length ? " / " + j.posicionesAlt.join(" / ") : "")) + '">' +
      '<span class="tag ' + j.pos + '">' + j.pos + "</span> <b>" + esc(j.nombre.split(" ").slice(-1)[0]) + '</b> <span class="num">' + Math.round(mediaEfectiva(j)) + "</span>" +
      '<span class="banqest">' + estadoJugador(j) + "</span></div>";
  }
  banco.innerHTML = htmlB;

  // ---- interacción ----
  banco.querySelectorAll(".banqjug").forEach(bj => {
    bj.addEventListener("dragstart", e => { dragJid = +bj.dataset.jid; e.dataTransfer.setData("text/plain", "" + dragJid); });
    bj.onclick = () => {
      const jid = +bj.dataset.jid;
      if (UI.selBanquillo === jid) { UI.selBanquillo = null; pintarTodo(); return; }
      if (UI.selCampo != null) {
        intercambiar(UI.selCampo, jid, onceActual);
        UI.selCampo = null; UI.selBanquillo = null;
        return;
      }
      UI.selBanquillo = jid;
      pintarTodo();
      setTimeout(() => {
        const z = $("msgTactica");
        if (z) z.innerHTML = '<div class="msg info">Ahora toca el jugador del campo al que sustituye…</div>';
      }, 0);
    };
  });
  campo.querySelectorAll(".jug2").forEach(jug => {
    jug.onclick = (e) => {
      e.stopPropagation();
      const jid = +jug.dataset.jid;
      if (UI.selBanquillo != null) {
        intercambiar(jid, UI.selBanquillo, onceActual);
        UI.selBanquillo = null; UI.selCampo = null;
        return;
      }
      UI.selCampo = UI.selCampo === jid ? null : jid;
      campo.querySelectorAll(".jug2").forEach(x => x.classList.remove("sel"));
      if (UI.selCampo != null) jug.classList.add("sel");
    };
  });
  campo.onclick = (e) => {
    if (e.target.closest(".jug2")) return;
    const rect = campo.getBoundingClientRect();
    const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
    const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
    if (UI.selBanquillo != null) {
      entrarAlOnce(UI.selBanquillo, x, y, onceActual);
      UI.selBanquillo = null;
    }
  };
  campo.ondragover = e => e.preventDefault();
  campo.ondrop = e => {
    e.preventDefault();
    if (dragJid == null) return;
    const rect = campo.getBoundingClientRect();
    const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
    const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
    soltarEnCampo(x, y, dragJid, onceActual);
    dragJid = null;
  };
  // v3: el hueco más cercano a un punto del campo (para "mover de zona")
  window.huecoMasCercano = (x, y) => {
    let mejor = 0, md = 1e9;
    huecosV3.forEach((h, i) => {
      const d = (h.x - x) ** 2 + (h.y - y) ** 2;
      if (d < md) { md = d; mejor = i; }
    });
    return mejor;
  };
  p.querySelector("#selFormacion").onchange = e => {
    c.tactica.formacion = e.target.value;
    // SUBBUTEO 3.0: cambiar de formación reasigna los huecos conservando
    // a los elegidos (por orden) — nunca se pierde el once
    sincronizarOnceV3(c, alineacion(c).once.slice());
    pintarTodo();
  };
  p.querySelector("#selMentalidad").onchange = e => { c.tactica.mentalidad = e.target.value; pintarTodo(); };
  p.querySelector("#selPresion").onchange = e => { c.tactica.presion = e.target.value; pintarTodo(); };
  p.querySelector("#selLinea").onchange = e => { c.tactica.lineaDefensiva = e.target.value; pintarTodo(); };
  p.querySelector("#selAnchura").onchange = e => { c.tactica.anchura = e.target.value; pintarTodo(); };
  p.querySelector("#selRitmo").onchange = e => { c.tactica.ritmo = e.target.value; pintarTodo(); };
  p.querySelector("#selEstilo").onchange = e => { c.tactica.estilo = e.target.value; pintarTodo(); };
  p.querySelector("#selEntrenamiento").onchange = e => { c.entrenamiento = e.target.value; pintarTodo(); };
  // v3.2: cambio de subapartado (Alineación ↔ Táctica)
  const tabA = p.querySelector("#tabAlin"), tabT = p.querySelector("#tabTacticaEd");
  if (tabA) tabA.onclick = () => { UI.tacticaModo = "alineacion"; pintarTodo(); };
  if (tabT) tabT.onclick = () => { UI.tacticaModo = "tacticajson"; pintarTodo(); };
  return frag;
}
// v3.2: guardar posiciones editadas en el subapartado Táctica; el motor
// las usará tal cual (mismo contrato que las formaciones estándar)
window.guardarTacticaPersonalizada = (club, huecos) => {
  club.tactica.huecosCustom = huecos.map(h => ({ x: h.x, y: h.y, rol: h.rol }));
  alerta("ok", "Posición movida a la nueva zona. El motor usará estas coordenadas.");
};
window.toggleEditarTactica = () => { alerta("info", "Arrastra jugadores para intercambiar posiciones. El motor usa exactamente las posiciones que ves."); };
window.cargarOnceGuardado = () => {
  const c = clubUsuario();
  if (UI._onceGuardado && UI._onceGuardado.length === 11) {
    sincronizarOnceV3(c, UI._onceGuardado);
    alerta("ok", "Once guardado cargado.");
    pintarTodo();
  }
};

// intercambiar un jugador del once con uno del banquillo: el nuevo
// OCUPA EL MISMO HUECO (rol y coordenadas) que dejaba el salido
function intercambiar(jidCampo, jidBanca, onceActual) {
  const c = clubUsuario();
  const idx = onceActual.indexOf(jidCampo);
  if (idx < 0) return;
  onceActual[idx] = jidBanca;
  sincronizarOnceV3(c, onceActual);
  pintarTodo();
}
// meter al once en (x,y): ocupa el HUECO más cercano (sustituye al
// jugador que esté allí si el once está completo)
function entrarAlOnce(jid, x, y, onceActual) {
  const c = clubUsuario();
  if (onceActual.length >= 11) {
    const huecoIx = window.huecoMasCercano ? window.huecoMasCercano(x, y) : 0;
    const salido = onceActual[huecoIx];
    onceActual[huecoIx] = jid;
    if (salido == null) onceActual.pop();
  } else {
    onceActual.push(jid);
  }
  sincronizarOnceV3(c, onceActual);
  pintarTodo();
}

// posiciones x/y para los huecos de una formación (vista desde arriba)
function habilitarDrag(jug, enCampo) {
  jug.draggable = true;
  jug.addEventListener("dragstart", e => {
    dragJid = +jug.dataset.jid;
    jug.classList.add("drag");
    e.dataTransfer.setData("text/plain", "" + dragJid);
    e.dataTransfer.effectAllowed = "move";
  });
  jug.addEventListener("dragend", () => jug.classList.remove("drag"));
  if (enCampo) {
    jug.ondragover = e => e.preventDefault();
    jug.ondrop = e => {
      e.preventDefault();
      e.stopPropagation();
      if (dragJid == null || +jug.dataset.jid === dragJid) return;
      // ¿viene del banquillo o del campo?
      const enOnce = UI._onceVista ? UI._onceVista.includes(dragJid) : true;
      if (enOnce) {
        // v3: arrastrar sobre otro jugador = INTERCAMBIAR SUS HUECOS
        if (UI._onceVista) {
          const c = clubUsuario();
          const a = UI._onceVista.indexOf(dragJid);
          const b = UI._onceVista.indexOf(+jug.dataset.jid);
          if (a >= 0 && b >= 0 && a !== b) {
            const tmp = UI._onceVista[a];
            UI._onceVista[a] = UI._onceVista[b];
            UI._onceVista[b] = tmp;
            sincronizarOnceV3(c, UI._onceVista);
          }
        }
        pintarTodo();
      } else if (UI._onceVista) {
        // del banquillo sobre un jugador del campo: intercambio directo
        intercambiar(+jug.dataset.jid, dragJid, UI._onceVista);
      }
      dragJid = null;
    };
  }
}

function soltarEnCampo(x, y, jid, onceActual) {
  const c = clubUsuario();
  const j = JG.jugadores[jid];
  if (!j) return;
  const idx = onceActual.indexOf(jid);
  if (idx >= 0) {
    // el jugador del campo se mueve al HUECO más cercano a donde lo
    // sueltes: intercambia su hueco con quien lo ocupaba (modo edición
    // y modo normal: la posición táctica SIEMPRE es la del hueco)
    const huecoIx = window.huecoMasCercano ? window.huecoMasCercano(x, y) : idx;
    if (huecoIx !== idx && onceActual[huecoIx] != null) {
      const otro = onceActual[huecoIx];
      onceActual[huecoIx] = jid;
      onceActual[idx] = otro;
    }
  } else {
    entrarAlOnce(jid, x, y, onceActual);
    return;
  }
  sincronizarOnceV3(c, onceActual);
  pintarTodo();
}

function alertaTactica(msg) {
  const z = $("msgTactica");
  if (z) z.innerHTML = '<div class="msg bad">' + esc(msg) + "</div>";
  setTimeout(() => { if (z) z.innerHTML = ""; }, 4000);
}
window.guardarOnceManual = () => {
  const c = clubUsuario();
  const alin = alineacion(c);
  sincronizarOnceV3(c, alin.once);
  alertaTactica("");
  const z = $("msgTactica");
  if (z) z.innerHTML = '<div class="msg ok">Once guardado. Se usará en los próximos partidos mientras los 11 estén disponibles.</div>';
};
window.borrarOnceManual = () => {
  const c = clubUsuario();
  c.tactica.onceManual = null;
  c.tactica.onceV3 = null;
  pintarTodo();
};

// ---------- VISTA: cantera, filial y ojeadores ----------
function vistaCantera() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  // cantera
  const p = el("div", "panel");
  let html = "<h2>Cantera propia</h2>" +
    "<p style='color:var(--tx2);font-size:.85rem;margin-bottom:10px'>Nivel de cantera: <b>" + c.instalaciones.cantera.nivel + "/10</b> · ojeadores: <b>nivel " + nivelOjeadores(c) + "/5</b>. Los canteranos que cumplan 18 años sin promocionar quedarán libres.</p>" +
    '<div class="tscroll"><table><tr><th>Nombre</th><th>Pos</th><th class="num">Edad</th><th class="num">Media</th><th class="num">Potencial</th><th></th></tr>';
  const ordenPosC = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
  const canteranos = c.cantera.map(id => JG.jugadores[id]).filter(Boolean)
    .sort((a, b) => ordenPosC[a.pos] - ordenPosC[b.pos] || b.mediaBase - a.mediaBase);
  for (const j of canteranos) {
    html += "<tr><td><b>" + esc(j.nombre) + "</b> 🎓</td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td>" +
      "<td class='num'>" + j.edad + "</td><td class='num'><span class='media " + medCls(j.mediaBase) + "'>" + j.mediaBase + "</span></td>" +
      "<td class='num'>" + j.potencial + "</td>" +
      "<td>" + (j.edad >= 16 ? '<button class="btn small" onclick="promover(' + j.id + ',\'primer equipo\')">⬆ 1er equipo</button> <button class="btn small sec" onclick="promover(' + j.id + ',\'filial\')">⬆ Filial</button>' : "<span style='color:var(--tx2);font-size:.78rem'>esperar a los 16</span>") + "</td></tr>";
  }
  html += "</table></div>";
  p.innerHTML = html;
  frag.appendChild(p);
  // ojeadores
  const pOj = el("div", "panel");
  pOj.innerHTML = "<h2>🔎 Ojeadores</h2>" +
    "<p style='color:var(--tx2);font-size:.85rem'>Lanza búsquedas de jóvenes (14-16 años) por zona: los ojeadores tardan <b>3-6 días</b> en volver y el informe llega como noticia. Estiman el potencial con un margen de error que mejora con el nivel de ojeadores. Si te interesa, págale la prima de formación.</p>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">' +
    '<label>Zona<br><select id="ojZona">' + ["Cataluña","Madrid","Andalucía","País Vasco","Galicia","C. Valenciana","Canarias","Extranjero"].map(z => '<option>' + z + "</option>").join("") + "</select></label>" +
    '<label>Posición<br><select id="ojPos"><option>CUALQUIERA</option>' + POSICIONES.map(p2 => '<option>' + p2 + "</option>").join("") + "</select></label>" +
    '<button class="btn small" onclick="buscarOjeadores()">Buscar talento</button></div>' +
    '<div id="ojResult" style="margin-top:10px">' + informeOjeadoresHTML() + '</div>';
  frag.appendChild(pOj);
  // filial
  const p2 = el("div", "panel");
  if (c.filialId && JG.clubes[c.filialId]) {
    const fil = JG.clubes[c.filialId];
    let html2 = "<h2>Filial: " + esc(fil.nombre) + " (" + esc(COMPETICIONES.find(x => x.id === fil.comp).nombre) + ")</h2>" +
      "<p style='color:var(--tx2);font-size:.8rem'>«⬆ Subir al primer equipo» trae al jugador a tu plantilla (aparece marcado con 🎽). Solo esos jugadores pueden <b>bajar al filial</b> o <b>fijarse</b> en el primer equipo; una vez fijados, ya no bajan.</p>" +
      '<div class="tscroll"><table><tr><th>Nombre</th><th>Pos</th><th class="num">Edad</th><th class="num" title="Media efectiva hoy (energía, forma, moral)">OVR</th><th class="num">Pot.</th><th class="num">Energía</th><th class="num">Forma</th><th class="num">Valor</th><th class="num">Sueldo</th><th>Contrato</th><th class="num">PJ</th><th class="num">Min</th><th class="num">G</th><th class="num">Nota</th><th>Estado</th><th></th></tr>';
    // v2.1: ordenados por posición (portero → delantero) y luego por media
    const ordenPos = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
    const jugFil = fil.plantilla.map(id => JG.jugadores[id]).filter(Boolean)
      .sort((a, b) => ordenPos[a.pos] - ordenPos[b.pos] || mediaEfectiva(b) - mediaEfectiva(a));
    for (const j of jugFil) {
      html2 += "<tr class='jrow' data-fjid='" + j.id + "'><td><b>" + esc(j.nombre) + "</b>" + etiquetaCesion(j) + "</td>" +
        '<td><span class="tag ' + j.pos + '">' + j.pos + "</span>" + (j.posicionesAlt || []).map(pp => ' <span class="tag ' + pp + '" style="opacity:.65">' + pp + "</span>").join("") + "</td>" +
        "<td class='num'>" + j.edad + "</td><td class='num'><span class='media " + medCls(mediaEfectiva(j)) + "'>" + Math.round(mediaEfectiva(j)) + "</span> <span class='forma'>(" + j.mediaBase + ")</span></td>" +
        "<td class='num'>" + j.potencial + "</td>" +
        '<td class="num">' + energiaTxt(j) + "</td>" +
        '<td class="num">' + formaTxt(j) + "</td>" +
        "<td class='num'>" + fmtM(j.valor) + "</td>" +
        "<td class='num'>" + fmtM(j.sueldo) + "/a</td>" +
        "<td>" + contratoTexto(j) + "</td>" +
        "<td class='num'>" + j.pj + "</td><td class='num'>" + j.minutos + "</td><td class='num'>" + j.goles + "</td>" +
        "<td class='num'>" + (j.notaMedia ? j.notaMedia.toFixed(1) : "—") + "</td>" +
        "<td>" + estadoJugador(j) + "</td>" +
        "<td><button class='btn small' onclick='subir1erUI(" + j.id + ")'>⬆ Subir al primer equipo</button></td></tr>";
    }
    html2 += "</table></div>";
    p2.innerHTML = html2;
    p2.querySelectorAll("tr[data-fjid]").forEach(row => row.onclick = (e) => {
      if (e.target.tagName === "BUTTON") return;
      abrirFichaJugador(+row.dataset.fjid);
    });
  } else {
    p2.innerHTML = "<h2>Filial</h2><p style='color:var(--tx2)'>Tu club no tiene filial entre los clubes del juego. Los canteranos promocionan directamente al primer equipo.</p>";
  }
  frag.appendChild(p2);
  return frag;
}

function informeOjeadoresHTML() {
  // v2.1: el informe vive en JG (persiste); UI solo como respaldo
  const inf = JG.informeOjeador || UI.informeOjeador;
  if (!inf) return "";
  // (inf ya obtenido arriba)
  let html = '<div class="msg ' + (inf.datos ? "ok" : "info") + '">' + esc(inf.msg) + "</div>";
  if (inf.datos) {
    const e = inf.datos;
    html += '<div class="tscroll"><table><tr><th>Jugador</th><th>Pos</th><th class="num">Edad</th><th class="num">Media</th><th class="num">Potencial (estimado)</th><th class="num">Prima</th><th></th></tr>' +
      "<tr><td><b>" + esc(e.nombre) + "</b></td><td><span class='tag " + e.pos + "'>" + e.pos + "</span></td><td class='num'>" + e.edad + "</td><td class='num'>" + e.media + "</td><td class='num'>~" + e.potencialEstimado + "</td><td class='num'>" + fmtM(e.costeFichaje) + "</td>" +
      '<td><button class="btn small" onclick="ficharOjeado(' + e.id + ')">Fichar para la cantera</button></td></tr></table></div>';
  }
  return html;
}
window.buscarOjeadores = () => {
  const zona = $("ojZona").value, pos = $("ojPos").value;
  const r = buscarCanterano(JG.clubUsuario, zona, pos);
  // v2.1: la búsqueda tarda días; el informe llega como noticia
  JG.informeOjeador = { msg: r.msg, datos: null };
  pintarTodo();
};
window.ficharOjeado = (jid) => {
  const r = ficharCanteranoEncontrado(JG.clubUsuario, jid);
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};

window.promover = (jid, destino) => {
  const r = promoverCanteranoUsuario(JG.clubUsuario, jid, destino);
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};
window.subir1erUI = (jid) => {
  const r = subirAlPrimerEquipo(JG.clubUsuario, jid);
  alerta(r.ok ? "ok" : "bad", r.msg);
  if (r.ok && document.getElementById("modal").classList.contains("on")) { cerrarModal(); }
  pintarTodo();
};
window.bajarFilialUI = (jid) => {
  const r = bajarAlFilial(JG.clubUsuario, jid);
  alerta(r.ok ? "ok" : "bad", r.msg);
  if (r.ok) { cerrarModal(); pintarTodo(); } else pintarTodo();
};
window.fijar1erUI = (jid) => {
  const r = fijarEnPrimerEquipo(JG.clubUsuario, jid);
  alerta(r.ok ? "ok" : "bad", r.msg);
  if (r.ok) { cerrarModal(); pintarTodo(); } else pintarTodo();
};
function alerta(tipo, msg) {
  const v = $("vista");
  const d = el("div", "msg " + tipo, esc(msg));
  v.insertBefore(d, v.firstChild);
  setTimeout(() => d.remove(), 6000);
}

// ---------- VISTA: mercado (paginado, filtros, orden) ----------
function vistaMercado() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  if (!UI.filtros.mercado) UI.filtros.mercado = { tipo: "libres", pos: "TODAS", q: "", orden: "media", dir: "desc", minMedia: "", maxValor: "", maxClausula: "", minEdad: "", maxEdad: "" };
  const f = UI.filtros.mercado;
  const enVentana = enVentanaFichajes();
  p.innerHTML = "<h2>Mercado de fichajes</h2>" +
    (enVentana ? "" : '<div class="msg info">El mercado está <b>cerrado</b> (ventanas: días 1-30 agosto y 180-225 enero). Puedes explorar y negociar, pero los fichajes se cierran en ventana.</div>') +
    "<p style='color:var(--tx2);font-size:.85rem;margin-bottom:10px'>Presupuesto: <b>" + fmtM(presupuestoDisponible(c)) + "</b> · Margen salarial: <b>" + fmtM(margenSalarial(c)) + "</b>. Tus jugadores y los canteranos de otros clubes no aparecen (no son fichables).</p>" +
    '<div class="mercadoFiltros">' +
    '<label style="font-size:.8rem;color:var(--tx2)">Ver<br><select id="mTipo">' +
    '<option value="libres"' + (f.tipo === "libres" ? " selected" : "") + ">Agentes libres</option>" +
    '<option value="transferibles"' + (f.tipo === "transferibles" ? " selected" : "") + ">Transferibles</option>" +
    '<option value="fincontrato"' + (f.tipo === "fincontrato" ? " selected" : "") + ">Fin de contrato (&lt;6 meses)</option>" +
    '<option value="clausula"' + (f.tipo === "clausula" ? " selected" : "") + ">Cláusula asequible</option>" +
    '<option value="cedibles"' + (f.tipo === "cedibles" ? " selected" : "") + ">Cedibles (cesión)</option>" +
    '<option value="todos"' + (f.tipo === "todos" ? " selected" : "") + ">Todos</option>" +
    "</select></label>" +
    '<label style="font-size:.8rem;color:var(--tx2)">Posición<br><select id="mPos"><option>TODAS</option>' + POSICIONES.map(pp => '<option' + (f.pos === pp ? " selected" : "") + ">" + pp + "</option>").join("") + "</select></label>" +
    '<label style="font-size:.8rem;color:var(--tx2)">Buscar<br><input type="text" id="mQ" value="' + esc(f.q) + '" placeholder="Nombre..."></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Media mín.<br><input type="number" id="mMinMedia" value="' + f.minMedia + '" min="40" max="95" style="width:70px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Valor máx. (M€)<br><input type="number" id="mMaxValor" value="' + f.maxValor + '" min="0" step="0.5" style="width:90px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Cláusula máx. (M€)<br><input type="number" id="mMaxClausula" value="' + f.maxClausula + '" min="0" step="0.5" style="width:90px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Edad mín.<br><input type="number" id="mMinEdad" value="' + f.minEdad + '" min="16" max="40" style="width:64px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Edad máx.<br><input type="number" id="mMaxEdad" value="' + f.maxEdad + '" min="16" max="40" style="width:64px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Ordenar por<br><select id="mOrden">' +
    '<option value="media"' + (f.orden === "media" ? " selected" : "") + ">Media</option>" +
    '<option value="valor"' + (f.orden === "valor" ? " selected" : "") + ">Valor</option>" +
    '<option value="clausula"' + (f.orden === "clausula" ? " selected" : "") + ">Cláusula</option>" +
    '<option value="edad"' + (f.orden === "edad" ? " selected" : "") + ">Edad</option>" +
    '<option value="potencial"' + (f.orden === "potencial" ? " selected" : "") + ">Potencial</option>" +
    "</select></label>" +
    '<label style="font-size:.8rem;color:var(--tx2)">Dirección<br><select id="mDir"><option value="desc"' + (f.dir === "desc" ? " selected" : "") + '>↓</option><option value="asc"' + (f.dir === "asc" ? " selected" : "") + '>↑</option></select></label>' +
    '<button class="btn small" id="mBuscar">Buscar</button></div>' +
    '<div id="mResultados"></div>';
  frag.appendChild(p);
  const q = sel => p.querySelector(sel);
  const cargar = () => {
    f.tipo = q("#mTipo").value; f.pos = q("#mPos").value; f.q = q("#mQ").value;
    f.minMedia = q("#mMinMedia").value; f.maxValor = q("#mMaxValor").value; f.maxClausula = q("#mMaxClausula").value;
    f.minEdad = q("#mMinEdad").value; f.maxEdad = q("#mMaxEdad").value;
    f.orden = q("#mOrden").value; f.dir = q("#mDir").value;
    renderMercado(q("#mResultados"), f);
  };
  q("#mBuscar").onclick = cargar;
  for (const id of ["#mTipo","#mPos","#mOrden","#mDir"]) q(id).onchange = cargar;
  q("#mQ").onkeydown = e => { if (e.key === "Enter") cargar(); };
  cargar();
  return frag;
}

function renderMercado(zona, f) {
  const c = clubUsuario();
  // base: todos menos mis jugadores y canteranos de cualquier club
  const cedibles = f.tipo === "cedibles" ? listarCedibles(c) : null;
  const setCedibles = cedibles ? new Set(cedibles.map(j => j.id)) : null;
  let lista = Object.values(JG.jugadores).filter(j => {
    if (j.canterano) return false;                       // canteranos no fichables
    if (j.clubId === c.id) return false;                 // mis jugadores: no aparecen
    if (j.cedidoA != null) return false;                 // cedidos fuera: no fichables
    if (f.tipo === "libres") return j.clubId == null;
    if (j.clubId == null) return false;
    if (f.tipo === "cedibles") return setCedibles.has(j.id);
    if (f.tipo === "transferibles") return !!j.transferible;
    if (f.tipo === "fincontrato") return j.contrato > 0 && j.contrato <= 183;
    if (f.tipo === "clausula") return j.clausula > 0 && j.clausula <= presupuestoDisponible(c) * 1.2;
    return true;   // todos
  });
  if (f.pos !== "TODAS") lista = lista.filter(j => j.pos === f.pos);
  if (f.q) lista = lista.filter(j => j.nombre.toLowerCase().includes(f.q.toLowerCase()));
  if (f.minMedia !== "" && !isNaN(+f.minMedia)) lista = lista.filter(j => j.mediaBase >= +f.minMedia);
  if (f.maxValor !== "" && !isNaN(+f.maxValor)) lista = lista.filter(j => valorReal(j) <= +f.maxValor);
  if (f.maxClausula !== "" && !isNaN(+f.maxClausula)) lista = lista.filter(j => j.clausula > 0 && j.clausula <= +f.maxClausula);
  if (f.minEdad !== "" && !isNaN(+f.minEdad)) lista = lista.filter(j => j.edad >= +f.minEdad);
  if (f.maxEdad !== "" && !isNaN(+f.maxEdad)) lista = lista.filter(j => j.edad <= +f.maxEdad);
  // ordenación
  const clave = { media: j => j.mediaBase, valor: j => valorReal(j), clausula: j => j.clausula || 1e9, edad: j => j.edad, potencial: j => j.potencial }[f.orden];
  lista.sort((a, b) => f.dir === "desc" ? clave(b) - clave(a) : clave(a) - clave(b));
  // paginación
  const porPag = UI.mercado.porPagina;
  const totalPags = Math.max(1, Math.ceil(lista.length / porPag));
  UI.mercado.pagina = clamp(UI.mercado.pagina, 1, totalPags);
  const ini = (UI.mercado.pagina - 1) * porPag;
  const pagina = lista.slice(ini, ini + porPag);
  if (!lista.length) { zona.innerHTML = "<p style='color:var(--tx2)'>No hay jugadores con estos filtros.</p>"; return; }
  let html = "<p style='color:var(--tx2);font-size:.8rem'>" + lista.length + " jugadores · página " + UI.mercado.pagina + "/" + totalPags + "</p>";
  html += '<div class="tscroll"><table><tr><th>Nombre</th><th>Pos</th><th class="num">Edad</th><th class="num">Media</th><th class="num">Pot.</th><th class="num">Valor</th><th class="num">Sueldo</th><th>Club</th><th>Contrato</th><th class="num">Cláusula</th><th></th></tr>';
  for (const j of pagina) {
    html += "<tr><td><b>" + esc(j.nombre) + "</b></td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td>" +
      "<td class='num'>" + j.edad + "</td><td class='num'><span class='media " + medCls(j.mediaBase) + "'>" + j.mediaBase + "</span></td>" +
      "<td class='num'>" + j.potencial + "</td>" +
      "<td class='num'>" + fmtM(valorReal(j)) + "</td><td class='num'>" + fmtM(j.sueldo) + "</td>" +
      "<td>" + (j.clubId != null && JG.clubes[j.clubId] ? esc(JG.clubes[j.clubId].nombre) : "<i style='color:var(--ok)'>Libre</i>") + "</td>" +
      "<td>" + contratoTexto(j) + "</td>" +
      "<td class='num'>" + (j.clausula ? fmtM(j.clausula) : "—") + "</td>" +
      '<td><button class="btn small" onclick="abrirFichaJugador(' + j.id + ')">Ficha / Oferta</button>' +
      (f.tipo === "cedibles" ? ' <button class="btn small sec" onclick="pedirCesionUI(' + j.id + ')">Pedir cesión</button>' : "") + "</td></tr>";
  }
  html += "</table></div>";
  // controles de paginación
  html += '<div style="display:flex;gap:6px;align-items:center;margin-top:10px;flex-wrap:wrap">' +
    '<button class="btn small sec" onclick="mPag(1)"' + (UI.mercado.pagina === 1 ? " disabled" : "") + ">⏮</button>" +
    '<button class="btn small sec" onclick="mPag(' + (UI.mercado.pagina - 1) + ')"' + (UI.mercado.pagina === 1 ? " disabled" : "") + ">◀</button>" +
    "<span style='font-size:.85rem'>Página " + UI.mercado.pagina + " de " + totalPags + "</span>" +
    '<button class="btn small sec" onclick="mPag(' + (UI.mercado.pagina + 1) + ')"' + (UI.mercado.pagina >= totalPags ? " disabled" : "") + ">▶</button>" +
    '<button class="btn small sec" onclick="mPag(' + totalPags + ')"' + (UI.mercado.pagina >= totalPags ? " disabled" : "") + ">⏭</button></div>";
  zona.innerHTML = html;
}
window.pedirCesionUI = (jid) => {
  // v2.2 D8: negociación previa de la cesión con el club dueño
  const j = JG.jugadores[jid];
  const dueño = JG.clubes[j.clubId];
  const box = $("modalBox");
  box.innerHTML = '<button class="close" onclick="cerrarModal()">✕</button>' +
    "<h3>Pedir cesión · " + esc(j.nombre) + "</h3>" +
    '<p style="color:var(--tx2);font-size:.85rem">' + esc(dueño.nombre) + " · sueldo " + fmtM(j.sueldo) + "/año. Negocia el % del sueldo que pagas, la duración y una opción de compra.</p>" +
    '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">' +
    '<label style="font-size:.8rem">% del sueldo que pagas<br><input type="number" id="cesPct" value="100" min="10" max="100" step="5" style="width:110px"></label>' +
    '<label style="font-size:.8rem">Duración<br><select id="cesDur" style="width:150px"><option value="media">Media temporada</option><option value="1">1 temporada</option><option value="2">2 temporadas</option></select></label>' +
    '<label style="font-size:.8rem">Opción de compra (M€)<br><input type="number" id="cesOpc" value="0" min="0" step="0.5" style="width:110px"></label></div>' +
    '<div style="display:flex;gap:8px;margin-top:12px">' +
    '<button class="btn small" onclick="enviarPedirCesion(' + jid + ')">Proponer cesión</button></div>' +
    '<div id="msgCesionPedida" style="margin-top:10px"></div>';
  $("modal").classList.add("on");
};
window.enviarPedirCesion = (jid) => {
  const pct = +$("cesPct").value;
  const duracion = $("cesDur").value;
  const opcion = +$("cesOpc").value || 0;
  const r = pedirCesion(JG.clubUsuario, jid, { pctSueldoMio: pct, duracion, opcionCompra: opcion });
  const zona = $("msgCesionPedida");
  if (!zona) return;
  let html = '<div class="msg ' + (r.ok ? "ok" : r.contra ? "info" : "bad") + '">' + esc(r.msg) + "</div>";
  if (r.contra) {
    // el dueño contraoferta: aceptar sus condiciones o insistir
    html += '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' +
      '<button class="btn small" onclick="aceptarContraCesion(' + jid + "," + r.contra.pctSueldoMio + ",'" + r.contra.duracion + "'," + r.contra.opcionCompra + ')">Aceptar sus condiciones</button>' +
      '<button class="btn small sec" onclick="pedirCesionUI(' + jid + ')">Reformular</button></div>';
  } else if (r.ok) {
    setTimeout(() => { cerrarModal(); pintarTodo(); }, 1200);
  }
  zona.innerHTML = html;
};
window.aceptarContraCesion = (jid, pct, duracion, opcion) => {
  const r = pedirCesion(JG.clubUsuario, jid, { pctSueldoMio: pct, duracion, opcionCompra: opcion });
  const zona = $("msgCesionPedida");
  if (zona) zona.innerHTML = '<div class="msg ' + (r.ok ? "ok" : "bad") + '">' + esc(r.msg) + "</div>";
  if (r.ok) setTimeout(() => { cerrarModal(); pintarTodo(); }, 1200);
};
window.mPag = (n) => {
  UI.mercado.pagina = n;
  pintarTodo();
};

// ---------- VISTA: ofertas recibidas ----------
function vistaOfertas() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const ofertas = (JG.ofertasRecibidas || []).slice().reverse().slice(0, 25);
  let html = "<h2>Ofertas recibidas</h2>";
  if (!ofertas.length) html += "<p style='color:var(--tx2)'>Ningún club ha hecho ofertas todavía. Marca jugadores como <b>transferibles</b> o deja que sus contratos se acerquen al final.</p>";
  else {
    html += '<div class="tscroll"><table><tr><th>Fecha</th><th>Jugador</th><th>Club interesado</th><th class="num">Oferta</th><th class="num">Valor real</th><th>Estado</th><th></th></tr>';
    for (const o of ofertas) {
      const j = JG.jugadores[o.jugador];
      const comprador = JG.clubes[o.clubComprador];
      if (!j || !comprador) continue;
      const estadoTxt = { pendiente: "⏳ Pendiente", aceptada: "✔ Aceptada", rechazada: "✖ Rechazada", expirada: "⌛ Expirada", caducada: "⌛ Caducada" }[o.estado];
      html += "<tr><td>" + fechaTexto(o.dia) + "</td><td><b>" + esc(j.nombre) + "</b> (" + j.pos + ", " + Math.round(mediaEfectiva(j)) + ")</td>" +
        "<td>" + esc(comprador.nombre) + "</td><td class='num'><b>" + fmtM(o.importe) + "</b></td><td class='num'>" + fmtM(valorReal(j)) + "</td>" +
        "<td>" + estadoTxt + "</td>" +
        "<td>" + (o.estado === "pendiente" ? '<button class="btn small" onclick="responder(' + o.id + ', true)">Aceptar</button> <button class="btn small danger" onclick="responder(' + o.id + ', false)">Rechazar</button>' : "") + "</td></tr>";
    }
    html += "</table></div>";
  }
  // v2.2 D7: negociaciones de MIS fichajes (contrato con el jugador)
  const misFich = (JG.ofertasRecibidas || []).filter(o => o.tipo === "miFichaje" && !o.resuelta);
  let htmlF = "<h2 style='margin-top:18px'>Cierre de fichajes</h2>";
  if (!misFich.length) htmlF += "<p style='color:var(--tx2)'>Cuando un club acepte tu oferta por un jugador, cierras aquí su contrato.</p>";
  else {
    htmlF += '<div class="tscroll"><table><tr><th>Jugador</th><th>Club vendedor</th><th class="num">Acordado</th><th>Contrato</th><th></th></tr>';
    for (const o of misFich) {
      const j = JG.jugadores[o.jugador];
      if (!j) continue;
      const neg = JG.negociaciones && JG.negociaciones[j.id];
      const pide = neg && neg.sueldoPide ? neg.sueldoPide : sueldoPide(j, JG.clubes[JG.clubUsuario]);
      const rondas = neg && neg.rondasJug ? neg.rondasJug : 0;
      htmlF += "<tr><td><b>" + esc(j.nombre) + "</b> (" + j.pos + ", " + Math.round(mediaEfectiva(j)) + ")</td>" +
        "<td>" + esc(JG.clubes[o.de] ? JG.clubes[o.de].nombre : "?") + "</td>" +
        '<td class="num"><b>' + fmtM(o.importe) + "</b></td>" +
        '<td><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap" id="zonaContrato' + j.id + '">' +
        '<label style="font-size:.75rem">Sueldo<br><input type="number" id="cfSueldo' + j.id + '" value="' + (pide * 1.02).toFixed(2) + '" step="0.01" min="0.02" style="width:100px"></label>' +
        '<label style="font-size:.75rem">Años<br><input type="number" id="cfAnios' + j.id + '" value="4" min="1" max="5" style="width:60px"></label>' +
        '<button class="btn small" onclick="cerrarContrato(' + j.id + ')">Ofrecer contrato</button></div>' +
        '<div id="msgCf' + j.id + '" style="font-size:.78rem;margin-top:4px"></div></td>' +
        '<td><button class="btn small danger" onclick="abandonarFichaje(' + j.id + ')">✖ Abandonar</button></td></tr>';
    }
    htmlF += "</table></div><p style='color:var(--tx2);font-size:.75rem'>El jugador negocia en rondas (máx. 4). Si no cerráis, habrá que esperar 7 días y renegotiar con el club.</p>";
  }
  html += htmlF;

  // v2.1: ofertas de CESIÓN recibidas (sección propia)
  const cesiones = (JG.ofertasRecibidas || []).filter(o => o.tipo === "cesion" && !o.resuelta).slice(-8).reverse();
  let htmlC = "<h2 style='margin-top:18px'>Ofertas de cesión</h2>";
  if (!cesiones.length) htmlC += "<p style='color:var(--tx2)'>Nadie ha pedido jugadores cedidos todavía. Los clubes se interesan por futbolistas con pocos minutos o marcados como transferibles.</p>";
  else {
    htmlC += '<div class="tscroll"><table><tr><th>Fecha</th><th>Jugador</th><th>Club interesado</th><th class="num">Pagan</th><th></th></tr>';
    for (const o of cesiones) {
      const j = JG.jugadores[o.jugador];
      const comprador = JG.clubes[o.de];
      if (!j || !comprador) continue;
      htmlC += "<tr><td>" + fechaTexto(o.dia) + "</td><td><b>" + esc(j.nombre) + "</b> (" + j.pos + ", " + Math.round(mediaEfectiva(j)) + ")</td>" +
        "<td>" + esc(comprador.nombre) + "</td><td class='num'><b>" + fmtM(o.coste) + "</b></td>" +
        '<td><button class="btn small" onclick="responderCesion(\'' + o.id + '\')">Aceptar / negociar</button> ' +
        '<button class="btn small danger" onclick="rechazarCesion(\'' + o.id + '\')">Rechazar</button></td></tr>';
    }
    htmlC += "</table></div>";
  }
  html += htmlC;
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}
window.responder = (idOferta, aceptar) => {
  const r = responderOferta(idOferta, aceptar);
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};
window.responderCesion = (idOferta) => {
  const o = JG.ofertasRecibidas.find(x => x.id === idOferta);
  if (!o) return;
  const j = JG.jugadores[o.jugador];
  const box = $("modalBox");
  box.innerHTML = '<button class="close" onclick="cerrarModal()">✕</button>' +
    "<h3>Oferta de cesión · " + esc(j.nombre) + "</h3>" +
    '<p style="color:var(--tx2);font-size:.85rem">' + esc(JG.clubes[o.de].nombre) + " quiere llevarse a " + esc(j.nombre) + " cedido y paga <b>" + fmtM(o.coste) + "</b>.</p>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
    '<label style="font-size:.8rem">Pedir más por la cesión (M€)<br><input type="number" id="cesCoste" value="' + o.coste.toFixed(2) + '" step="0.05" min="0" style="width:120px"></label>' +
    '<button class="btn small" onclick="hacerCesionOferta(\'' + o.id + '\')">Enviar propuesta</button></div>' +
    '<div id="msgCesionOferta" style="margin-top:8px"></div>' +
    '<p style="font-size:.72rem;color:var(--tx2);margin-top:6px">Si pides demasiado, ' + esc(JG.clubes[o.de].nombre) + " puede retirar su interés.</p>";
  $("modal").classList.add("on");
};
window.hacerCesionOferta = (idOferta) => {
  const coste = +$("cesCoste").value;
  const r = aceptarOfertaCesion(idOferta, coste > 0 ? coste : null);
  if (r.ok) {
    cerrarModal();
    alerta("ok", r.msg);
  } else if (r.contra != null) {
    // el club contraoferta: seguir negociando en el mismo modal
    const zona = $("msgCesionOferta");
    if (zona) zona.innerHTML = '<div class="msg info">' + esc(r.msg) + "</div>";
    const inp = $("cesCoste");
    if (inp) inp.value = r.contra.toFixed(2);
    return;
  } else {
    cerrarModal();
    alerta("bad", r.msg);
  }
  pintarTodo();
};
window.rechazarCesion = (idOferta) => {
  const o = JG.ofertasRecibidas.find(x => x.id === idOferta);
  if (o) { o.resuelta = true; o.rechazada = true; }
  alerta("ok", "Oferta de cesión rechazada.");
  pintarTodo();
};

// ---------- VISTA: finanzas (conceptos nombrados) ----------
function vistaFinanzas() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const masa = masaSalarialAnual(c);
  const concepto = c.finanzas.porConcepto;
  // los conceptos se registran con su SIGNO real (obras, ojeadores,
  // fichajes y sueldos ya son negativos): mostrarlos tal cual
  const filasConcepto = [
    ["📺 TV y patrocinios", concepto.tv],
    ["🎟️ Taquilla de partidos", concepto.taquilla],
    ["📣 Comercial y marketing", concepto.comercial],
    ["🛒 Tienda oficial", concepto.tienda],
    ["💰 Fichajes (neto)", concepto.fichajes],
    ["💵 Ventas de jugadores", concepto.ventas],
    ["🏆 Premios de copa", concepto.copa],
    ["🎓 Ojeadores y cantera", (concepto.ojeadores || 0) + (concepto.cantera || 0)],
    ["👷 Sueldos de plantilla", concepto.sueldos],
    ["🏢 Gastos generales", concepto.generales],
    ["🔧 Mantenimiento", concepto.mantenimiento],
    ["🏗️ Obras e instalaciones", concepto.instalaciones],
  ].filter(fx => fx[1] != null && fx[1] !== 0);
  const detalle = c.finanzas.detalle.slice(-40).reverse();
  const totalIngresos = filasConcepto.reduce((acc, [, v]) => acc + (v > 0 ? v : 0), 0);
  const totalGastos = filasConcepto.reduce((acc, [, v]) => acc + (v < 0 ? Math.abs(v) : 0), 0);
  const balanceTemp = totalIngresos - totalGastos;
  const totalVol = totalIngresos + totalGastos;
  const pctIng = totalVol > 0 ? Math.round((totalIngresos / totalVol) * 100) : 0;
  const pctGas = totalVol > 0 ? 100 - pctIng : 0;
  const rCirc = 36, circ = 2 * Math.PI * rCirc;
  const dashIng = totalVol > 0 ? (totalIngresos / totalVol) * circ : 0;
  const dashGas = totalVol > 0 ? (totalGastos / totalVol) * circ : 0;
  const balanceHtml = '<div class="grid3" style="margin-top:10px">' +
    '<div class="inst"><h4>Ingresos temporada</h4><div class="dinero-ok" style="font-size:1.2rem;font-weight:700">+' + fmtM(totalIngresos) + '</div><p>' + pctIng + '% del volumen</p></div>' +
    '<div class="inst"><h4>Gastos temporada</h4><div class="dinero-mal" style="font-size:1.2rem;font-weight:700">-' + fmtM(totalGastos) + '</div><p>' + pctGas + '% del volumen</p></div>' +
    '<div class="inst"><h4>Balance temporada</h4><div class="' + (balanceTemp >= 0 ? "dinero-ok" : "dinero-mal") + '" style="font-size:1.2rem;font-weight:700">' + (balanceTemp >= 0 ? "+" : "") + fmtM(balanceTemp) + '</div><p>Ingresos − gastos</p></div>' +
    '</div>' +
    '<div class="inst" style="margin-top:10px;display:flex;align-items:center;gap:18px;flex-wrap:wrap">' +
    '<svg width="96" height="96" viewBox="0 0 96 96" aria-label="Balance ingresos y gastos">' +
    '<circle cx="48" cy="48" r="' + rCirc + '" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="14"/>' +
    '<circle cx="48" cy="48" r="' + rCirc + '" fill="none" stroke="#2ecc71" stroke-width="14" stroke-dasharray="' + dashIng.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 48 48)"/>' +
    '<circle cx="48" cy="48" r="' + rCirc + '" fill="none" stroke="#e74c3c" stroke-width="14" stroke-dasharray="' + dashGas.toFixed(1) + ' ' + circ.toFixed(1) + '" stroke-dashoffset="' + (-dashIng).toFixed(1) + '" transform="rotate(-90 48 48)"/>' +
    '<text x="48" y="45" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">' + (balanceTemp >= 0 ? "+" : "") + esc(fmtM(balanceTemp)) + '</text>' +
    '<text x="48" y="59" text-anchor="middle" fill="rgba(255,255,255,.65)" font-size="9">BALANCE</text>' +
    '</svg>' +
    '<div style="font-size:.86rem;line-height:1.6">' +
    '<div><span style="color:#2ecc71;font-weight:700">● Ingresos:</span> +' + fmtM(totalIngresos) + ' (' + pctIng + '%)</div>' +
    '<div><span style="color:#e74c3c;font-weight:700">● Gastos:</span> -' + fmtM(totalGastos) + ' (' + pctGas + '%)</div>' +
    '<div><b>Resultado neto:</b> <span class="' + (balanceTemp >= 0 ? "dinero-ok" : "dinero-mal") + '">' + (balanceTemp >= 0 ? "+" : "") + fmtM(balanceTemp) + '</span></div>' +
    '</div></div>';
  const claseCaja = c.dinero >= 0 ? "dinero-ok" : "dinero-mal";
  p.innerHTML = "<h2>Finanzas · " + nombreTemporada(JG.temporada) + "</h2>" +
    '<div class="grid3">' +
    '<div class="inst"><h4>Caja actual</h4><div class="' + claseCaja + '" style="font-size:1.5rem;font-weight:800">' + fmtM(c.dinero) + "</div></div>" +
    '<div class="inst"><h4>Masa salarial</h4><div style="font-size:1.2rem;font-weight:700">' + fmtM(masa) + "/año</div>" +
    "<p>Presupuesto: " + fmtM(c.presupuestoSalarial) + " · Margen: <b class='" + (margenSalarial(c) >= 0 ? "dinero-ok" : "dinero-mal") + "'>" + fmtM(margenSalarial(c)) + "</b></p></div>" +
    '<div class="inst"><h4>Presupuesto fichajes</h4><div style="font-size:1.2rem;font-weight:700">' + fmtM(presupuestoDisponible(c)) + "</div></div></div>" +
      balanceHtml +
    "<h3>Por concepto (temporada actual)</h3>" +
    '<div class="tscroll"><table><tr><th>Concepto</th><th class="num">Importe</th></tr>' +
    filasConcepto.map(([n, v]) => "<tr><td>" + n + "</td><td class='num " + (v >= 0 ? "dinero-ok" : "dinero-mal") + "'>" + (v >= 0 ? "+" : "") + fmtM(v) + "</td></tr>").join("") +
    "</table></div>" +
    "<h3>Últimos movimientos</h3>" +
    '<div class="tscroll"><table><tr><th>Fecha</th><th>Concepto</th><th class="num">Importe</th></tr>' +
    detalle.map(d => "<tr><td>" + fechaTexto(d.dia) + "</td><td>" + esc(d.concepto) + "</td><td class='num " + (d.importe >= 0 ? "dinero-ok" : "dinero-mal") + "'>" + (d.importe >= 0 ? "+" : "") + fmtM(d.importe) + "</td></tr>").join("") +
    "</table></div>";
  frag.appendChild(p);
  return frag;
}

// ---------- VISTA: instalaciones (obras con días) ----------
function vistaInstalaciones() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const filas = [];
  const obraEnCurso = (tipo) => c.obras.find(o => o.tipo === tipo);
  const nivelDe = (tipo) => tipo === "estadio" ? c.estadio.nivel : c.instalaciones[tipo].nivel;
  const nombreNivel = { estadio: "Estadio", cantera: "Cantera", ciudadDeportiva: "Ciudad deportiva", tienda: "Tienda oficial", marketing: "Marketing", medico: "Servicio médico" };
  // estadio
  const obraE = obraEnCurso("estadio");
  const costeE = costeMejora(c, "estadio");
  filas.push('<div class="inst"><h4>🏟️ ' + esc(c.estadio.nombre) + "</h4>" +
    "<p>Nivel " + c.estadio.nivel + "/10 · " + fmtNum(c.estadio.aforo) + " localidades. Cada nivel: +5.000 localidades.</p>" +
    '<div class="niveles">' + Array.from({ length: 10 }, (_, i) => "<i class='" + (i < c.estadio.nivel ? "on" : "") + "'></i>").join("") + "</div>" +
    (obraE ? '<div class="msg info">🚧 En obras: nivel ' + obraE.nivelFinal + " en " + obraE.diasRestantes + " días</div>"
      : c.estadio.nivel >= 10 ? "<span style='color:var(--ok);font-size:.85rem'>Nivel máximo</span>"
        : '<button class="btn small" onclick="mejorar(\'estadio\')">Ampliar (' + fmtM(costeE) + " · " + diasObra(c, "estadio") + " días)</button>") +
    "</div>");
  for (const tipo of ["cantera", "ciudadDeportiva", "tienda", "marketing", "medico"]) {
    const def = INSTALACIONES_DEF[tipo];
    const obra = obraEnCurso(tipo);
    const coste = costeMejora(c, tipo);
    filas.push('<div class="inst"><h4>' + def.icono + " " + def.nombre + "</h4>" +
      "<p>" + def.desc + " · Nivel " + c.instalaciones[tipo].nivel + "/" + def.max + "</p>" +
      '<div class="niveles">' + Array.from({ length: def.max }, (_, i) => "<i class='" + (i < c.instalaciones[tipo].nivel ? "on" : "") + "'></i>").join("") + "</div>" +
      (obra ? '<div class="msg info">🚧 En obras: nivel ' + obra.nivelFinal + " en " + obra.diasRestantes + " días</div>"
        : c.instalaciones[tipo].nivel >= def.max ? "<span style='color:var(--ok);font-size:.85rem'>Nivel máximo</span>"
          : '<button class="btn small" onclick="mejorar(\'' + tipo + '\')">Mejorar (' + fmtM(coste) + " · " + diasObra(c, tipo) + " días)</button>") +
      "</div>");
  }
  p.innerHTML = "<h2>Instalaciones del club</h2><div class='grid3'>" + filas.join("") + "</div>";
  frag.appendChild(p);
  return frag;
}
window.mejorar = (tipo) => {
  const r = mejorarInstalacion(JG.clubUsuario, tipo);
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};

// ---------- VISTA: competiciones ----------
function vistaCompeticiones() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const sel = UI.filtros.comp || clubUsuario().comp;
  let html = "<h2>Competiciones</h2><div class='mercadoFiltros'><label style='font-size:.8rem;color:var(--tx2)'>Competición<br>";
  html += '<select id="selComp">' + COMPETICIONES.map(cp => '<option value="' + cp.id + '"' + (cp.id === sel ? " selected" : "") + ">" + esc(cp.nombre) + "</option>").join("") + "</select></label></div>";
  const orden = clasificacion(sel);
  html += '<div class="tscroll"><table><tr><th>#</th><th>Equipo</th><th class="num">PJ</th><th class="num">PG</th><th class="num">PE</th><th class="num">PP</th><th class="num">GF</th><th class="num">GC</th><th class="num">Pts</th><th>Estrellas</th></tr>';
  const tam = orden.length;
  orden.forEach((e, i) => {
    const club = JG.clubes[e.id];
    let zona = "";
    if (sel === "L1") {
      if (i < 4) zona = "zonaAsc";
      else if (i === 4) zona = "zonaEuropa";
    } else if (sel === "L2") {
      if (i < 2) zona = "zonaAsc";
      else if (i < 6) zona = "zonaEuropa";
      else if (i >= tam - 4) zona = "zonaDesc";
    } else if (sel.startsWith("R1")) {
      if (i === 0) zona = "zonaAsc";
      else if (i >= 1 && i < 5) zona = "zonaEuropa";
      else if (i >= tam - 4) zona = "zonaDesc";
    } else if (sel.startsWith("R2")) {
      if (i === 0) zona = "zonaAsc";
      else if (i >= 1 && i < 5) zona = "zonaEuropa";
    }
    html += '<tr class="' + (e.id === JG.clubUsuario ? "usuario " : "") + zona + '">' +
      "<td>" + (i + 1) + "</td><td><b>" + esc(e.nombre) + "</b>" + (club.inventado ? " ✨" : "") + (club.filialDe ? " <span style='font-size:.7rem;color:var(--tx2)'>(filial)</span>" : "") + "</td>" +
      "<td class='num'>" + e.pj + "</td><td class='num'>" + e.pg + "</td><td class='num'>" + e.pe + "</td><td class='num'>" + e.pp + "</td>" +
      "<td class='num'>" + e.gf + "</td><td class='num'>" + e.gc + "</td><td class='num'><b>" + e.pts + "</b></td>" +
      '<td class="estrellas">' + estClub(club) + "</td></tr>";
  });
  html += "</table></div>";
  let leyenda;
  if (sel === "L1") leyenda = "🟩 Puestos de Champions · 🟦 Europa League · Descienden los 3 últimos";
  else if (sel === "L2") leyenda = "🟩 Ascenso directo (1-2) · 🟦 Playoff (3-6) · 🟥 Descenso (últimos 4)";
  else if (sel.startsWith("R1")) leyenda = "🟩 Campeón (ascenso directo) · 🟦 Playoff (2º-5º) · 🟥 Descenso (últimos 4)";
  else leyenda = "🟩 Campeón (ascenso directo) · 🟦 Playoff (2º-5º) · Sin descensos (no hay 3ª RFEF)";
  html += "<p style='color:var(--tx2);font-size:.78rem;margin-top:8px'>" + leyenda + " · ✨ club inventado</p>";
  // v2.1 A15: desplegable de estadísticas individuales y de equipo
  const idsClub = new Set(Object.values(JG.clubes).filter(cl => cl.comp === sel && !cl.soloGestion).map(cl => cl.id));
  const enComp = Object.values(JG.jugadores).filter(j => j.clubId != null && idsClub.has(j.clubId));
  const tipoStat = UI.statComp || "goleadores";
  const stats = {
    goleadores: { titulo: "⚽ Máximos goleadores", filas: enComp.filter(j => j.goles > 0).sort((a, b) => b.goles - a.goles).slice(0, 10),
      cols: ["Jugador", "Club", "Goles"], val: j => [esc(j.nombre), esc(JG.clubes[j.clubId].nombre), "<b>" + j.goles + "</b>"] },
    asistencias: { titulo: "🎯 Máximos asistentes", filas: enComp.filter(j => j.asist > 0).sort((a, b) => b.asist - a.asist).slice(0, 10),
      cols: ["Jugador", "Club", "Asist."], val: j => [esc(j.nombre), esc(JG.clubes[j.clubId].nombre), "<b>" + j.asist + "</b>"] },
    zamora: { titulo: "🧤 Trofeo Zamora (porteros menos goleados)", filas: (() => {
        const pors = enComp.filter(j => j.pos === "POR" && j.pj >= 2);
        // goles encajados: aproximación desde el equipo (gc del club repartido por partidos del portero)
        return pors.map(j => {
          const club = JG.clubes[j.clubId];
          const tabla = JG.tablas[sel] && JG.tablas[sel][j.clubId];
          const gc = tabla ? tabla.gc : 0;
          const ratio = j.pj ? gc * (j.pj / Math.max(1, tabla ? tabla.pj : 1)) : 0;
          return { j, coef: +(ratio / Math.max(1, j.pj)).toFixed(2) };
        }).sort((a, b) => a.coef - b.coef).slice(0, 10);
      })(),
      cols: ["Portero", "Club", "Goles/partido"],
      val: e => [esc(e.j.nombre), esc(JG.clubes[e.j.clubId].nombre), "<b>" + e.coef + "</b> (" + e.j.pj + " PJ)"] },
    tarjetas: { titulo: "🟨 Más tarjetas", filas: enComp.filter(j => j.tarjetasA > 0).sort((a, b) => (b.tarjetasA + b.tarjetasR * 2) - (a.tarjetasA + a.tarjetasR * 2)).slice(0, 10),
      cols: ["Jugador", "Club", "🟨/🟥"], val: j => [esc(j.nombre), esc(JG.clubes[j.clubId].nombre), "<b>" + j.tarjetasA + "</b>/" + j.tarjetasR] },
    notas: { titulo: "⭐ Mejores notas", filas: enComp.filter(j => j.notaMedia && j.pj >= 2).sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 10),
      cols: ["Jugador", "Club", "Nota media"], val: j => [esc(j.nombre), esc(JG.clubes[j.clubId].nombre), "<b>" + j.notaMedia.toFixed(1) + "</b> (" + j.pj + " PJ)"] },
    ataques: { titulo: "💥 Equipos más goleadores", filas: (() => {
        const ordenG = [...orden].sort((a, b) => b.gf - a.gf).slice(0, 10);
        return ordenG.map(e => ({ nombre: e.nombre, gf: e.gf, pj: e.pj }));
      })(),
      cols: ["Equipo", "Goles a favor", "Goles/partido"], val: e => [esc(e.nombre), "<b>" + e.gf + "</b>", (e.gf / Math.max(1, e.pj)).toFixed(2)] },
  };
  html += '<div style="margin-top:14px"><label style="font-size:.8rem;color:var(--tx2)">Estadísticas<br><select id="selStatComp">' +
    Object.entries(stats).map(([k, v]) => '<option value="' + k + '"' + (k === tipoStat ? " selected" : "") + ">" + v.titulo.split(" ")[0] + " " + v.titulo.replace(/^[^ ]+ /, "") + "</option>").join("") +
    "</select></label></div>";
  const st = stats[tipoStat];
  html += "<h3 style='margin-top:8px'>" + st.titulo + "</h3>";
  if (st.filas.length) {
    html += '<div class="tscroll"><table><tr>' + st.cols.map(c2 => "<th" + (c2 !== "Jugador" && c2 !== "Club" && c2 !== "Portero" && c2 !== "Equipo" ? " class='num'" : "") + ">" + c2 + "</th>").join("") + "</tr>";
    for (const f of st.filas) {
      const vals = st.val(f);
      html += "<tr>" + vals.map((v, ix) => "<td" + (ix > 1 ? " class='num'" : "") + ">" + v + "</td>").join("") + "</tr>";
    }
    html += "</table></div>";
  } else {
    html += "<p style='color:var(--tx2)'>Aún no hay datos suficientes.</p>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  p.querySelector("#selComp").onchange = e => { UI.filtros.comp = e.target.value; pintarTodo(); };
  p.querySelector("#selStatComp").onchange = e => { UI.statComp = e.target.value; pintarTodo(); };
  return frag;
}

// ---------- VISTA: copa ----------
function vistaCopa() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  let html = "<h2>Copa del Rey y Supercopa · " + nombreTemporada(JG.temporada) + "</h2>";
  if (!JG.copa) html += "<p style='color:var(--tx2)'>La copa aún no ha arrancado.</p>";
  else {
    const fases = JG.copa.historial || [];
    if (!fases.length) html += "<p style='color:var(--tx2)'>La primera eliminatoria se juega el " + fechaTexto(COPA_FASES[0].dia) + ".</p>";
    // v2.1 A16: BRACKET de cruces + resultados por ronda en desplegables.
    // Copa y Supercopa quedan en secciones separadas.
    html += "<h3 style='margin-bottom:4px'>Esquema de cruces</h3>";
    html += '<div class="tscroll"><table style="font-size:.8rem"><tr>' +
      fases.map(f => "<th style='padding:4px 8px'>" + esc(f.fase) + "</th>").join("") + "</tr>";
    const maxPartidos = Math.max(1, ...fases.map(f => f.resultados.length));
    for (let i = 0; i < maxPartidos; i++) {
      html += "<tr>";
      for (const f of fases) {
        const r = f.resultados[i];
        if (!r) { html += "<td style='padding:3px 8px'></td>"; continue; }
        if (r.fuera == null) {
          html += "<td style='padding:3px 8px'>✅ " + esc(JG.clubes[r.casa].nombre) + " <span style='color:var(--tx2)'>(libre)</span></td>";
        } else {
          const ganaCasa = r.ganador === r.casa;
          html += "<td style='padding:3px 8px' class='" + (r.casa === JG.clubUsuario || r.fuera === JG.clubUsuario ? "usuario" : "") + "'>" +
            (ganaCasa ? "<b>" + esc(JG.clubes[r.casa].nombre) + "</b> - " + esc(JG.clubes[r.fuera].nombre)
                      : esc(JG.clubes[r.casa].nombre) + " - <b>" + esc(JG.clubes[r.fuera].nombre) + "</b>") +
            " <span style='color:var(--gold)'>" + r.gC + "-" + r.gF + "</span></td>";
        }
      }
      html += "</tr>";
    }
    html += "</table></div>";
    // resultados detallados en desplegables (de la final hacia atrás)
    html += "<h3 style='margin-top:14px'>Resultados por ronda</h3>";
    for (const f of fases.slice().reverse()) {
      html += "<details style='margin:6px 0'><summary style='cursor:pointer;font-weight:600;color:var(--gold)'>" + esc(f.fase) + " (" + f.resultados.filter(r => r.fuera != null).length + " partidos)</summary>" +
        "<div class='tscroll' style='margin-top:6px'><table><tr><th>Partido</th><th>Resultado</th><th>Ganador</th></tr>";
      for (const r of f.resultados) {
        if (r.fuera == null) { html += "<tr><td>" + esc(JG.clubes[r.casa].nombre) + "</td><td>—</td><td>Pasa directamente</td></tr>"; continue; }
        html += '<tr class="' + (r.casa === JG.clubUsuario || r.fuera === JG.clubUsuario ? "usuario" : "") + '"><td>' + esc(JG.clubes[r.casa].nombre) + " - " + esc(JG.clubes[r.fuera].nombre) + "</td><td><b>" + r.gC + " - " + r.gF + "</b></td><td>" + esc(JG.clubes[r.ganador].nombre) + (r.det || "") + "</td></tr>";
      }
      html += "</table></div></details>";
    }
    if (JG.copa.campeon) html += '<div class="msg ok">🏆 Campeón de Copa: <b>' + esc(JG.clubes[JG.copa.campeon].nombre) + "</b></div>";
    // Supercopa en sección propia
    html += "<h3 style='margin-top:16px'>Supercopa de España</h3>";
    if (JG.supercopa && JG.supercopa.ganador) {
      html += '<div class="msg info">🇪🇸 ' + esc(JG.clubes[JG.supercopa.a].nombre) + " vs " + esc(JG.clubes[JG.supercopa.b].nombre) + " → campeón <b>" + esc(JG.clubes[JG.supercopa.ganador].nombre) + "</b></div>";
    } else if (JG.supercopaPendiente) {
      html += "<p style='color:var(--tx2)'>Se jugará el " + fechaTexto(285) + " entre el campeón de Liga y el de Copa.</p>";
    } else {
      html += "<p style='color:var(--tx2)'>Sin datos todavía.</p>";
    }
  }
  const conCopa = Object.values(JG.clubes).filter(cl => cl.palmares.some(t => t.titulo === "Copa del Rey"));
  if (conCopa.length) {
    html += "<h3>Palmarés de Copa</h3><div class='tscroll'><table><tr><th>Club</th><th>Copas</th></tr>";
    for (const cl of conCopa.sort((a, b) => b.palmares.filter(t => t.titulo === "Copa del Rey").length - a.palmares.filter(t => t.titulo === "Copa del Rey").length).slice(0, 6)) {
      html += "<tr><td>" + esc(cl.nombre) + "</td><td class='num'><b>" + cl.palmares.filter(t => t.titulo === "Copa del Rey").length + "</b></td></tr>";
    }
    html += "</table></div>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}

// ---------- VISTA: historia ----------
function vistaHistoria() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  let html = "<h2>Historia del club</h2>";
  if (c.palmares.length) {
    html += "<h3>Palmarés</h3><div class='tscroll'><table><tr><th>Temporada</th><th>Título</th></tr>";
    for (const t of c.palmares.slice().reverse()) html += "<tr><td>" + nombreTemporada(t.temporada) + "</td><td><b>" + esc(t.titulo) + "</b></td></tr>";
    html += "</table></div>";
  } else html += "<p style='color:var(--tx2)'>Aún no has ganado títulos con este club. ¡A por ello!</p>";
  const enClub = Object.values(JG.jugadores).filter(j => j.clubId === c.id || (j.historial || []).some(h => h.club === c.id));
  const destacados = enClub.sort((a, b) => (b.historial.reduce((s, h) => s + h.goles, 0) + b.goles) - (a.historial.reduce((s, h) => s + h.goles, 0) + a.goles)).slice(0, 8);
  if (destacados.length) {
    html += "<h3>Leyendas del club (máximos goleadores)</h3><div class='tscroll'><table><tr><th>Jugador</th><th>Pos</th><th class='num'>Media</th><th class='num'>Goles totales</th><th>Estado</th></tr>";
    for (const j of destacados) {
      const total = j.historial.reduce((s, h) => s + h.goles, 0) + j.goles;
      html += "<tr><td>" + esc(j.nombre) + "</td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td><td class='num'>" + j.mediaBase + "</td><td class='num'><b>" + total + "</b></td><td>" + (j.clubId === c.id ? "En plantilla" : j.clubId != null ? "Se marchó" : "Libre") + "</td></tr>";
    }
    html += "</table></div>";
  }
  const campL1 = JG.campeonLiga ? JG.clubes[JG.campeonLiga] : null;
  if (campL1) html += '<div class="msg info">🏆 Títulos ' + nombreTemporada(JG.temporada - 1) + ": Liga <b>" + esc(campL1.nombre) + "</b>" + (JG.copa && JG.copa.campeon ? " · Copa <b>" + esc(JG.clubes[JG.copa.campeon].nombre) + "</b>" : "") + "</div>";
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}

// ---------- VISTA: noticias ----------
function vistaNoticias() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  let html = "<h2>Noticias</h2>";
  // v3.2 (feedback Gemini): guard contra noticias rotas (undefined) y
  // deduplicación por título en los últimos 60 días (plantillas repetidas)
  const vistas = new Set();
  const limpias = (JG.noticias || []).filter(n => n && typeof n.titulo === "string" && n.titulo.trim() && typeof n.texto === "string" && n.texto.trim());
  const unicas = [];
  for (let i = limpias.length - 1; i >= 0 && unicas.length < 40; i--) {
    const n = limpias[i];
    const clave = n.titulo + "|" + (n.texto || "").slice(0, 60);
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    unicas.push(n);
  }
  if (!unicas.length) html += "<p style='color:var(--tx2)'>Todavía no hay noticias.</p>";
  for (const n of unicas) html += '<div class="noticia"><b>' + esc(n.titulo) + "</b><div style='font-size:.85rem'>" + esc(n.texto) + "</div></div>";
  const trans = (JG.transferencias || []).slice(-15).reverse();
  if (trans.length) {
    html += "<h3>Últimos movimientos del mercado</h3><div class='tscroll'><table><tr><th>Fecha</th><th>Jugador</th><th>De</th><th>A</th><th class='num'>Coste</th><th>Tipo</th></tr>";
    for (const t of trans) {
      const j = JG.jugadores[t.jugador];
      if (!j) continue;
      const de = typeof t.de === "string" ? t.de : (JG.clubes[t.de] ? JG.clubes[t.de].nombre : "?");
      const a = JG.clubes[t.a] ? JG.clubes[t.a].nombre : "?";
      const tipoTxt = { traspaso: "Traspaso", libre: "Agente libre", cesion: "Cesión" }[t.tipo] || t.tipo;
      html += "<tr><td>" + fechaTexto(t.dia || 1) + "</td><td>" + esc(j.nombre) + "</td><td>" + esc(de) + "</td><td>" + esc(a) + "</td><td class='num'>" + (t.coste ? fmtM(t.coste) : "—") + "</td><td>" + tipoTxt + "</td></tr>";
    }
    html += "</table></div>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}

// ---------- VISTA: ajustes ----------
function vistaAjustes() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  p.innerHTML = "<h2>Ajustes del juego</h2>" +
    "<h3>Partida</h3><dl class='kv'>" +
    "<dt>Club</dt><dd>" + esc(c.nombre) + "</dd>" +
    "<dt>Temporada</dt><dd>" + nombreTemporada(JG.temporada) + " (T" + JG.temporada + ") · día " + JG.dia + " (" + fechaTexto(JG.dia) + ")</dd>" +
    "<dt>Dificultad</dt><dd>" + (JG.dificultad || "normal") + "</dd>" +
    "<dt>Presidente</dt><dd>" + esc(c.directiva.presidente) + "</dd>" +
    "<dt>Confianza</dt><dd>" + Math.round(c.directiva.confianza) + "%</dd></dl>" +
    "<h3>Guardar y compartir</h3>" +
    "<p style='color:var(--tx2);font-size:.85rem'>La partida se guarda automáticamente. Exportala para hacer copia o continuarla en otro dispositivo.</p>" +
    '<button class="btn small" onclick="exportarPartida()">⬇ Exportar partida</button> ' +
    '<label class="btn small sec" style="display:inline-block;cursor:pointer">⬆ Importar partida<input type="file" id="fileImport" accept=".json" style="display:none"></label>' +
    "<h3>Zona peligrosa</h3>" +
    '<button class="btn small danger" onclick="reiniciarPartida()">🗑️ Borrar partida y empezar de cero</button>';
  frag.appendChild(p);
  const fi = p.querySelector("#fileImport");
  fi.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !data.JG || !data.JG.clubes) throw new Error("formato");
        localStorage.setItem("managerFE", reader.result);
        location.reload();
      } catch (err) { alert("El archivo no es una partida válida."); }
    };
    reader.readAsText(file);
  };
  return frag;
}
window.exportarPartida = () => {
  const data = JSON.stringify({ JG, _pid: CONT._pid, _cid: CONT._cid, _tid: CONT._tid, version: "1.3" });   // v3.3: contadores compartidos (CONT)
  const blob = new Blob([data], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "manager-fe-" + clubUsuario().nombre.replace(/\s+/g, "-").toLowerCase() + "-T" + JG.temporada + ".json";
  a.click();
  alerta("ok", "Partida exportada.");
};
window.reiniciarPartida = () => {
  if (!confirm("¿Borrar la partida guardada y empezar de cero?")) return;
  // v3.2: borrar TAMBIÉN IndexedDB (almacén principal desde v2.7);
  // antes solo se limpiaba localStorage y la partida reaparecía
  const terminar = () => {
    localStorage.removeItem("managerFE");
    try { localStorage.removeItem("managerFE_v1"); } catch (e) {}
    location.reload();
  };
  idbDB().then((db) => {
    if (!db) return terminar();
    try {
      const tx = db.transaction("saves", "readwrite");
      tx.objectStore("saves").clear();
      tx.oncomplete = terminar;
      tx.onerror = terminar;
      tx.onabort = terminar;
      setTimeout(terminar, 3000);   // no colgar si el navegador no dispara
    } catch (e) { terminar(); }
  }).catch(terminar);
};

// ---------- avance: día, hasta partido, fin de temporada ----------
function avanzarDiaUI() {
  if (JG.dia > DIAS_TEMPORADA) return;
  const c = clubUsuario();
  // v2.2 D11: bloquear SOLO si queda un partido MÍO hoy sin jugar.
  // Si ya se jugó (está en resultados y lo he visto), se puede avanzar.
  const jugadoHoy = JG.resultados.filter(r => r.dia === JG.dia && (r.casa === c.id || r.fuera === c.id));
  const pendienteHoy = miPartidoHoyPendiente();
  if (pendienteHoy && !jugadoHoy.length) {
    alerta("info", "¡Hoy juega tu equipo! Pulsa «⚽ Jugar mi partido».");
    return;
  }
  if (pendienteHoy && jugadoHoy.length && !jugadoHoy.every(r => r._visto)) {
    // hay resultado de hoy todavía sin ver
    const r = jugadoHoy.find(x => !x._visto);
    if (r) { abrirPartido(r.id); return; }
  }
  avanzarDia();
  // noticia del resultado de MI partido si jugué hoy
  const miosHoy = JG.resultados.filter(r => r.dia === JG.dia && (r.casa === c.id || r.fuera === c.id));
  for (const r of miosHoy.slice(-1)) {
    const esCasa = r.casa === c.id;
    const gMio = esCasa ? r.gC : r.gF, gRiv = esCasa ? r.gF : r.gC;
    JG.noticias.push({ titulo: r.etiqueta + ": " + JG.clubes[r.casa].nombre + " " + r.gC + "-" + r.gF + " " + JG.clubes[r.fuera].nombre,
      texto: gMio > gRiv ? "¡Victoria!" : gMio < gRiv ? "Derrota..." : "Empate." });
  }
  if (JG.noticias.length > 300) JG.noticias.splice(0, 150);
  pintarTodo();
}


function finTemporadaUI() {
  if (JG.dia <= DIAS_TEMPORADA) {
    if (!confirm("¿Simular el resto de la temporada de golpe?")) return;
    let guard = 0;
    while (JG.dia <= DIAS_TEMPORADA && guard++ < 400) avanzarDia();
  }
  const resumen = finDeTemporada();
  const box = $("modalBox");
  let html = '<button class="close" onclick="cerrarModal()">✕</button><h3>Resumen de la temporada ' + nombreTemporada(resumen.temporada) + "</h3>";
  html += "<h3 style='color:var(--gold)'>Campeones</h3><div class='tscroll'><table><tr><th>Competición</th><th>Campeón</th></tr>";
  for (const t of resumen.titulos) html += "<tr><td>" + esc(COMPETICIONES.find(x => x.id === t.comp).nombre) + "</td><td><b>" + esc(t.nombre) + "</b></td></tr>";
  if (JG.copa && JG.copa.campeon) html += "<tr><td>Copa del Rey</td><td><b>" + esc(JG.clubes[JG.copa.campeon].nombre) + "</b></td></tr>";
  html += "</table></div>";
  if (resumen.premios && resumen.premios.pichichi) {
    html += "<h3 style='color:var(--gold)'>Premios individuales</h3><div class='msg info'>⚽ Pichichi: <b>" + esc(resumen.premios.pichichi.nombre) + "</b> (" + resumen.premios.pichichi.goles + " goles)" +
      (resumen.premios.mejorJoven ? " · 🌟 Mejor joven: <b>" + esc(resumen.premios.mejorJoven.nombre) + "</b> (nota " + resumen.premios.mejorJoven.nota + ")" : "") + "</div>";
  }
  html += "<h3 style='color:var(--gold)'>Ascensos y descensos</h3><div class='tscroll'><table><tr><th>Equipo</th><th>Movimiento</th></tr>";
  for (const m of resumen.movimientos) {
    html += "<tr><td>" + esc(m.nombre) + "</td><td>" + (m.tipo === "ascenso" ? "⬆ " : "⬇ ") + esc(COMPETICIONES.find(x => x.id === m.de).nombre) + " → " + esc(COMPETICIONES.find(x => x.id === m.a).nombre) + "</td></tr>";
  }
  html += "</table></div>";
  const variacion = resumen.variaciones.find(v => v.id === JG.clubUsuario);
  if (variacion) html += '<div class="msg ' + (variacion.cumplido ? "ok" : "bad") + '">Tu equipo acabó ' + variacion.pos + "º. Objetivo: " + esc(variacion.objetivo) + " → " + (variacion.cumplido ? "✔ cumplido" : "✖ no cumplido") + ". Confianza: " + Math.round(variacion.confianza) + "%.</div>";
  html += "<p style='color:var(--tx2);font-size:.85rem;margin-top:10px'>Empieza la temporada " + nombreTemporada(JG.temporada) + ": nuevos calendarios con jornadas aleatorias, ingresos de TV, mercado de agosto y Copa del Rey.</p>";
  box.innerHTML = html;
  $("modal").classList.add("on");
  pintarTodo();
}

// ---------- guardar / cargar ----------
let _idb = null;
function idbDB() {
  if (_idb) return _idb;
  _idb = new Promise((res) => {
    try {
      const rq = indexedDB.open("managerFE", 1);
      rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains("saves")) rq.result.createObjectStore("saves"); };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  return _idb;
}
// v2.8 AUD-002/009: guardado asíncrono — la promesa solo se resuelve cuando la
// transacción de IndexedDB confirma la escritura (oncomplete), gestionando
// onerror/onabort. Devuelve { ok, almacen }.
function guardarPartida() {
  const data = { JG: compactarJGParaGuardado(JG), _pid: CONT._pid, _cid: CONT._cid, _tid: CONT._tid, version: "2.0", esquema: SCHEMA_V };
  // v2.7: IndexedDB (cuota grande) como almacén principal; localStorage
  // como fallback para navegadores sin IndexedDB
  return idbDB().then((db) => {
    let usoIDB = false;
    if (db) {
      try {
        return new Promise((res) => {
          let resuelto = false;
          const fin = (ok) => { if (!resuelto) { resuelto = true; res({ ok, almacen: ok ? "indexeddb" : null }); } };
          try {
            const tx = db.transaction("saves", "readwrite");
            tx.objectStore("saves").put(JSON.stringify(data), "principal");
            tx.oncomplete = () => {
              usoIDB = true;
              // espejo en localStorage si cabe (compatibilidad hacia atrás)
              try { localStorage.setItem("managerFE", JSON.stringify(data)); } catch (e) { /* solo IDB */ }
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
  // 3) prensa y colecciones largas en modo minimo
  if (minimo) {
    if (Array.isArray(copia.noticias) && copia.noticias.length > 80) copia.noticias = copia.noticias.slice(-80);
    if (Array.isArray(copia.transferencias) && copia.transferencias.length > 150) copia.transferencias = copia.transferencias.slice(-150);
  }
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
  if (!JG.prensa.rumores) JG.prensa.rumores = [];
  for (const j of Object.values(JG.jugadores)) {
    if (j._precioEndurecido == null) j._precioEndurecido = 1;
    if (j._extraSalario == null) j._extraSalario = 0;
  }
}
function cargarPartida() {
  try {
    const raw = localStorage.getItem("managerFE");
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !data.JG || !data.JG.clubes) return false;
    if (data.version === "1.2") { localStorage.removeItem("managerFE"); return false; }   // incompatible
    aplicarDatosPartida(data);
    return true;
  } catch (e) { return false; }
}
// v2.7: carga asíncrona desde IndexedDB (más reciente que localStorage)
function cargarPartidaIDB() {
  return idbDB().then((db) => {
    if (!db) return false;
    return new Promise((res) => {
      try {
        const rq = db.transaction("saves", "readonly").objectStore("saves").get("principal");
        rq.onsuccess = () => {
          const raw = rq.result;
          if (!raw) return res(false);
          try {
            const data = JSON.parse(raw);
            if (data && data.JG && data.JG.clubes) {
              aplicarDatosPartida(data);
              return res(true);
            }
          } catch (e) { }
          res(false);
        };
        rq.onerror = () => res(false);
      } catch (e) { res(false); }
    });
  });
}
// v2.7: reconstruir un jugador esqueletizado por el guardado mínimo
// v2.8 AUD-008: si el esqueleto conserva attrs/personalidad (ver
// compactarJGParaGuardado), se usan; el 55 genérico solo aplica cuando el
// dato no existía de verdad (nunca degrada a un jugador real).
function rehidratarJugador(j) {
  const base = { ritmo: 60, energia: 100, moral: 5, moralPct: 50, confianza: 50, forma: 50,
    pj: 0, minutos: 0, goles: 0, asist: 0, tarjetasA: 0, tarjetasR: 0, lesionDias: 0,
    sancionPartidos: 0, notas: [], golesTemporadaAnterior: null, _grlBase: j.mediaBase,
    attrs: null, personalidad: null };
  for (const k of Object.keys(base)) {
    if (j[k] == null) j[k] = base[k];
  }
  if (!j.attrs) {
    // attrs derivados de la media real (no un 55 plano): variación por posición
    const m = j.mediaBase != null ? j.mediaBase : 55;
    const esp = { POR: { def: 8, tir: -12 }, DFC: { def: 8, tir: -8 }, LD: { pac: 5, tir: -6 }, LI: { pac: 5, tir: -6 },
      MCD: { def: 6, tir: -5 }, MC: {}, MP: { pas: 6, def: -6 }, EI: { pac: 6, def: -8 }, ED: { pac: 6, def: -8 }, DC: { tir: 7, def: -10 } }[j.pos] || {};
    j.attrs = {
      pac: Math.round(clamp(m + (esp.pac || 0), 30, 95)),
      tir: Math.round(clamp(m + (esp.tir || 0), 30, 95)),
      pas: Math.round(clamp(m + (esp.pas || 0), 30, 95)),
      reg: Math.round(clamp(m + (esp.reg || 0), 30, 95)),
      def: Math.round(clamp(m + (esp.def || 0), 30, 95)),
      fis: Math.round(clamp(m + (esp.fis || 0), 30, 95)),
    };
  }
  if (j.personalidad == null) personalidadDe(j);
  return j;
}
// migración v1.x → v2.0: rellena lo nuevo sin perder el progreso
function migrarPartidaV2() {
  for (const j of Object.values(JG.jugadores)) {
    // indicadores v2.1
    if (j.moralPct == null) j.moralPct = Math.round(clamp((j.moral != null ? j.moral : 5) * 10, 0, 100));
    if (j.confianza == null) j.confianza = clamp(50 + (j.forma != null ? (j.forma - 50) * 0.5 : 0), 5, 95);
    if (j.ritmoComp == null) j.ritmoComp = j.pj > 3 ? 70 : 45;
    if (j._grlBase == null) j._grlBase = j.mediaBase;
    if (j.personalidad == null) personalidadDe(j);
  }
  for (const c of Object.values(JG.clubes)) {
    if (!c.entrenador) c.entrenador = nuevoEntrenador(c.nivel);
    if (c.capitan == null) elegirCapitanes(c);
    // filiales globales para quien no tenga (nivel 1-3)
    if ((c.nivel <= 3) && !c.filialId && !c.filialDe) {
      const nombreFil = (c.nombre.length > 18 ? c.nombre.split(" ")[0] : c.nombre) + " B";
      let nFinal = nombreFil, k = 2;
      while (Object.values(JG.clubes).some(x => x.nombre === nFinal)) nFinal = nombreFil + " " + (k++);
      const def = [nFinal, c.ciudad, "Ciudad Deportiva " + c.nombre.split(" ")[0], 3, 1, Math.max(50, c.fuerza - 14), c.nombre, c.ccaa];
      const fil = nuevoClub(def, c.nivel === 1 ? "R1G1" : "R2G1");
      fil.inventado = true;
      fil.plantillaGenerada = true;
      fil.soloGestion = true;
      fil.nivel = c.nivel + 2;
      generarPlantilla(fil, 18);
      generarCantera(fil, 8);
      c.filialId = fil.id;
    }
  }
}

// ---------- eventos ----------
function iniciarEventos() {
  $("inpBuscar").oninput = pintarInicio;
  $("chkInventado").onchange = e => { $("boxInventado").style.display = e.target.checked ? "block" : "none"; };
  $("btnEmpezar").onclick = iniciarPartida;
  // v3.2: botón único de avance — decide según el día (¿hoy juego?)
  $("btnAvanzarUnico").onclick = () => {
    if (miPartidoHoyPendiente()) jugarMiPartidoUI();
    else avanzarDiaUI();
  };
  $("btnFinTemp").onclick = finTemporadaUI;
  $("modal").onclick = e => { if (e.target === $("modal")) cerrarModal(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape") cerrarModal(); });
}

// ---------- arranque ----------
(function arranque() {
  iniciarEventos();
  const arranqueConPartida = () => {
    $("pantallaInicio").style.display = "none";
    $("pantallaJuego").style.display = "block";
    UI.pestana = "resumen";
    pintarMenu();
    pintarTodo();
  };
  // v2.7: IndexedDB primero (partida más reciente), luego localStorage
  cargarPartidaIDB().then((ok) => {
    if (ok) { arranqueConPartida(); return; }
    if (cargarPartida()) { arranqueConPartida(); return; }
    pintarInicio();
  });
})();

// ---------- VISTA: entrenamientos (v1.4) ----------
function vistaEntrenamientos() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  // modo global (legado) + focos individuales
  const opcionesFoco = FOCOS_ENTRENO.map(f => '<option value="' + f.id + '">' + f.nombre + " — " + esc(f.desc) + "</option>").join("");
  let html = "<h2>Entrenamientos</h2>" +
    '<div class="msg info">Asigna un <b>foco de entrenamiento individual</b> a cada jugador. Los focos de cualidad (físico, técnico, defensivo, ofensivo) mejoran atributos poco a poco hasta su potencial y consumen energía; la <b>puesta a punto</b> sube el estado de forma; la <b>recuperación</b> repone energía extra. La forma también sube jugando partidos buenos y baja con las lesiones.</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;align-items:flex-end">' +
    '<label style="font-size:.8rem;color:var(--tx2)">Ritmo general del equipo<br><select id="selEntrenoGlobal">' +
    '<option value="suave"' + (c.entrenamiento === "suave" ? " selected" : "") + ">Suave (más recuperación)</option>" +
    '<option value="equilibrado"' + (c.entrenamiento === "equilibrado" ? " selected" : "") + ">Equilibrado</option>" +
    '<option value="intenso"' + (c.entrenamiento === "intenso" ? " selected" : "") + ">Intenso (más progresión, más desgaste)</option>" +
    "</select></label>" +
    // v2.1 A17: foco colectivo
    '<label style="font-size:.8rem;color:var(--tx2)">Foco colectivo<br><select id="selFocoColectivo">' +
    '<option value="">— Elegir foco —</option>' +
    FOCOS_ENTRENO.map(f => '<option value="' + f.id + '">' + f.nombre + "</option>").join("") +
    "</select></label>" +
    '<button class="btn small" id="btnFocoTodos">Aplicar a TODOS</button>' +
    '<button class="btn small" id="btnFocoTitulares">Solo TITULARES</button>' +
    '<button class="btn small" id="btnFocoSuplentes">Solo SUPLENTES</button></div>' +
    '<div class="tscroll"><table><tr><th>Jugador</th><th>Pos</th><th class="num">Edad</th><th class="num" title="Media efectiva hoy (energía, forma, moral)">OVR</th><th class="num">Pot.</th><th class="num">Energía</th><th class="num">Forma</th><th class="num">Moral</th><th class="num">Ritmo</th><th class="num">Conf.</th><th>Estado</th><th>Foco de entrenamiento</th></tr>';
  const ordenPos = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
  const jugadores = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null)
    .sort((a, b) => ordenPos[a.pos] - ordenPos[b.pos] || b.mediaBase - a.mediaBase);
  for (const j of jugadores) {
    html += '<tr class="jrow" data-jid="' + j.id + '"><td><b>' + esc(j.nombre) + "</b></td>" +
      '<td><span class="tag ' + j.pos + '">' + j.pos + "</span></td>" +
      "<td class='num'>" + j.edad + "</td>" +
      '<td class="num"><span class="media ' + medCls(j.mediaBase) + '">' + j.mediaBase + "</span></td>" +
      "<td class='num'>" + j.potencial + "</td>" +
      '<td class="num">' + energiaTxt(j) + "</td>" +
      '<td class="num">' + formaTxt(j) + "</td>" +
      '<td class="num">' + moralTxt(j) + "</td>" +
      '<td class="num">' + pctTxt(j.ritmoComp, 45) + "</td>" +
      '<td class="num">' + pctTxt(j.confianza, 45) + "</td>" +
      "<td>" + estadoJugador(j) + "</td>" +
      '<td><select class="selFoco" data-jid="' + j.id + '">' + opcionesFoco + "</select></td></tr>";
  }
  html += "</table></div>";
  p.innerHTML = html;
  frag.appendChild(p);
  // eventos
  p.querySelector("#selEntrenoGlobal").onchange = e => { c.entrenamiento = e.target.value; pintarTodo(); };
  // v2.1 A17: aplicar foco colectivo
  const aplicarColectivo = (grupo) => {
    const foco = p.querySelector("#selFocoColectivo").value;
    if (!foco) { alerta("bad", "Elige primero un foco colectivo."); return; }
    const jugadores = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null);
    let n = 0;
    for (const j of jugadores) {
      const esTitular = j.energia < 92 || j._ultimoPartidoDia === JG.dia || (j.pj > 3 && j.minutos / j.pj >= 60 && j._ultimoPartidoDia != null && JG.dia - j._ultimoPartidoDia <= 7);
      if (grupo === "titulares" && !esTitular) continue;
      if (grupo === "suplentes" && esTitular) continue;
      j.entreno = foco; n++;
    }
    alerta("ok", "Foco " + foco + " aplicado a " + n + " jugador(es).");
    pintarTodo();
  };
  p.querySelector("#btnFocoTodos").onclick = () => aplicarColectivo("todos");
  p.querySelector("#btnFocoTitulares").onclick = () => aplicarColectivo("titulares");
  p.querySelector("#btnFocoSuplentes").onclick = () => aplicarColectivo("suplentes");
  p.querySelectorAll(".selFoco").forEach(sel => {
    sel.value = JG.jugadores[+sel.dataset.jid].entreno || "ninguno";
    sel.onchange = () => {
      const j = JG.jugadores[+sel.dataset.jid];
      if (sel.value === "posicion") {
        // pedir la posición objetivo con un prompt sencillo
        const TODAS = Object.keys(POS_LINEA).filter(p2 => p2 !== "POR" && p2 !== j.pos && !(j.posicionesAlt || []).includes(p2));
        const pos = prompt("¿Qué posición debe entrenar " + j.nombre + "?\nOpciones: " + TODAS.join(", "), TODAS[0] || "");
        if (!pos) { sel.value = j.entreno || "ninguno"; return; }
        const r = asignarEntrenoPosicion(+sel.dataset.jid, pos.toUpperCase());
        alerta(r.ok ? "ok" : "bad", r.msg);
        pintarTodo();
        return;
      }
      const r = asignarEntreno(+sel.dataset.jid, sel.value);
      alerta(r.ok ? "ok" : "bad", r.msg);
    };
    // evitar que el clic en el select abra la ficha
    sel.onclick = e => e.stopPropagation();
  });
  p.querySelectorAll(".jrow").forEach(row => row.onclick = () => abrirFichaJugador(+row.dataset.jid));
  return frag;
}

// ---------- ficha: botones extra (v2.1) ----------
// · Recuperar cedido a otro club (si eres el dueño)
// · Subir al primer equipo: jugadores de mi filial
// · Bajar al filial / Fijar: SOLO jugadores subidos desde el filial
// · Devolver cedido llegado a mi club
function accionesExtraFicha(j) {
  const c = clubUsuario();
  const esMio = j.clubId === c.id && j.cedidoA == null;
  const botones = [];
  // RECUPERAR CEDIDO A OTRO CLUB (soy el dueño)
  if (j.cedidoDe === c.id && j.cedidoA != null && j.cedidoA > 0) {
    const coste = costeRecuperarCedido(j, c);
    botones.push('<button class="btn small" onclick="recuperarCedidoUI(' + j.id + ')" title="Coste de la recuperación">↩ Recuperar cesión (' + fmtM(coste) + ")</button>");
  }
  // jugador de mi FILIAL: subir al primer equipo
  if (c.filialId && JG.clubes[c.filialId] && j.clubId === JG.clubes[c.filialId].id) {
    botones.push('<button class="btn small" onclick="subir1erUI(' + j.id + ')">⬆ Subir al primer equipo</button>');
  }
  // subido del filial en mi plantilla: bajar o fijar
  if (esMio && j.delFilial && !j.fijoPrimero) {
    botones.push('<button class="btn small sec" onclick="bajarFilialUI(' + j.id + ')">⬇ Bajar al filial</button>');
    botones.push('<button class="btn small sec" onclick="fijar1erUI(' + j.id + ')">📌 Fijar en el 1er equipo</button>');
  }
  // cedido por otro club A MI CLUB: devolverlo
  if (j.cedidoDe != null && j.cedidoDe > 0 && j.cedidoDe !== c.id && j.clubId === c.id) {
    botones.push('<button class="btn small sec" onclick="devolverCedidoUI(' + j.id + ')">↩ Devolver al club dueño</button>');
  }
  return botones.length ? '<div style="margin-top:14px">' + botones.join(" ") + "</div>" : "";
}
window.recuperarCedidoUI = (jid) => {
  const r = recuperarCedido(JG.clubUsuario, jid);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  if (r.ok) { cerrarModal(); pintarTodo(); }
};
window.devolverCedidoUI = (jid) => {
  const j = JG.jugadores[jid];
  const c = clubUsuario();
  if (!j || j.cedidoDe == null) return;
  const dueño = JG.clubes[j.cedidoDe];
  if (!dueño) return;
  c.plantilla = c.plantilla.filter(id => id !== jid);
  dueño.plantilla.push(jid);
  j.clubId = dueño.id;
  j.cedidoA = null; j.cedidoDe = null;
  msgFicha(esc(j.nombre + " vuelve a " + dueño.nombre + "."), "ok");
  setTimeout(() => { cerrarModal(); pintarTodo(); }, 700);
};

// ============================================================
// v2.1 — REPLAY 2D REALISTA DEL PARTIDO
// Reproduce los SNAPSHOTS por minuto que grabó el motor: cada jugador
// en su posición real (porteros en su área, líneas formadas). El
// balón sigue los sucesos. Modos: completo, momentos clave, directo.
// Se llama ANTES de mostrar el resultado (elección del usuario).
// ============================================================
function abrirReplay(pid, alTerminar) {
  const r = JG.resultados.find(x => x.id === pid);
  if (!r) { alerta("bad", "Partido no encontrado."); return; }
  r._visto = true;   // v2.2: ya no se ofrece otra vez el botón
  if (!r.snapshots || !r.snapshots.length) {
    // v2.2 D10: partidos sin snapshots (anteriores a v2.1) → solo crónica
    if (alTerminar) alTerminar(); else abrirPartido(pid);
    return;
  }
  cerrarModal();
  const wrap = el("div", "panel");
  wrap.id = "replayPanel";
  wrap.style.cssText = "max-width:860px;margin:0 auto;position:relative";
  let html = "<h2>Partido en directo · " + esc(JG.clubes[r.casa].nombre) + " - " + esc(JG.clubes[r.fuera].nombre) + "</h2>";
  html += '<div style="position:relative;background:linear-gradient(180deg,#1e5c2f,#164a25);border:2px solid #2d7a3f;border-radius:12px;overflow:hidden">';
  html += '<canvas id="cvReplay" width="680" height="400" style="width:100%;height:auto;display:block"></canvas>';
  html += '<div id="replayMarcador" style="position:absolute;top:8px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.55);color:#fff;padding:4px 14px;border-radius:16px;font-weight:700;font-size:.9rem"></div>';
  html += '<div id="replayMsg" style="position:absolute;bottom:10px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.65);color:#fff;padding:5px 16px;border-radius:8px;font-size:.8rem;max-width:90%;text-align:center"></div>';
  html += '<div id="replayEvento" style="position:absolute;top:42%;left:50%;transform:translate(-50%,-50%) scale(.8);opacity:0;transition:all .25s;background:rgba(0,0,0,.82);color:#fff;padding:14px 30px;border-radius:14px;font-weight:800;font-size:1.15rem;text-align:center;border:2px solid var(--gold);max-width:85%"></div>';
  html += '</div>';
  html += '<div style="display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap">';
  html += '<button class="btn small" id="btnRepCompleto">▶ Ver completo (~45s)</button>';
  html += '<button class="btn small" id="btnRepMomentos">⭐ Solo momentos (~15s)</button>';
  html += '<button class="btn small sec" id="btnRepSalir">⏭ Ver resultado</button>';
  html += '</div>';
  wrap.innerHTML = html;
  document.getElementById("vista").prepend(wrap);
  wrap.scrollIntoView({ behavior: "smooth" });

  const cv = document.getElementById("cvReplay");
  const ctx2 = cv.getContext("2d");
  const snaps = r.snapshots;
  const nombres = {};
  for (const id of r.alinC.once) { const j = JG.jugadores[id]; if (j) nombres[id] = j.nombre.split(" ").slice(-1)[0]; }
  for (const id of r.alinF.once) { const j = JG.jugadores[id]; if (j) nombres[id] = j.nombre.split(" ").slice(-1)[0]; }
  // estado actual (interpolado)
  let estado = { casa: new Map(), fuera: new Map() };
  for (const p of snaps[0].casa) estado.casa.set(p.id, { x: p.x, y: p.y });
  for (const p of snaps[0].fuera) estado.fuera.set(p.id, { x: p.x, y: p.y });
  let gCasa = 0, gFuera = 0;
  let timers = [], raf = null, detenido = false;
  function limpiar() { for (const t of timers) clearTimeout(t); if (raf) cancelAnimationFrame(raf); }

  function pintarCampo() {
    const W = cv.width, H = cv.height;
    for (let i = 0; i < 10; i++) {
      ctx2.fillStyle = i % 2 ? "#1a5230" : "#1e5c36";
      ctx2.fillRect(0, i * H / 10, W, H / 10);
    }
    ctx2.strokeStyle = "rgba(255,255,255,.4)";
    ctx2.lineWidth = 1.5;
    ctx2.strokeRect(6, 6, W - 12, H - 12);
    ctx2.beginPath(); ctx2.moveTo(W / 2, 6); ctx2.lineTo(W / 2, H - 6); ctx2.stroke();
    ctx2.beginPath(); ctx2.arc(W / 2, H / 2, 34, 0, Math.PI * 2); ctx2.stroke();
    ctx2.beginPath(); ctx2.arc(W / 2, H / 2, 2.5, 0, Math.PI * 2); ctx2.fillStyle = "rgba(255,255,255,.6)"; ctx2.fill();
    ctx2.strokeRect(6, H / 2 - 80, 95, 160);
    ctx2.strokeRect(W - 101, H / 2 - 80, 95, 160);
    ctx2.strokeRect(6, H / 2 - 34, 36, 68);
    ctx2.strokeRect(W - 42, H / 2 - 34, 36, 68);
  }
  function xyCanvas(x, y) { return [10 + x / 100 * (cv.width - 20), 10 + (100 - y) / 100 * (cv.height - 20)]; }
  function pintar(minuto, balonXY, texto) {
    pintarCampo();
    // equipo casa (ataca hacia ARRIBA)
    for (const [id, p] of estado.casa) {
      const [cx, cy] = xyCanvas(p.x, p.y);
      ctx2.beginPath(); ctx2.arc(cx, cy, 8.5, 0, Math.PI * 2);
      ctx2.fillStyle = "#a50044"; ctx2.fill();
      ctx2.strokeStyle = "rgba(255,255,255,.75)"; ctx2.lineWidth = 1.2; ctx2.stroke();
      ctx2.fillStyle = "#fff"; ctx2.font = "bold 8.5px sans-serif"; ctx2.textAlign = "center";
      ctx2.fillText((nombres[id] || "?").slice(0, 8), cx, cy - 12);
    }
    // equipo fuera
    for (const [id, p] of estado.fuera) {
      const [cx, cy] = xyCanvas(p.x, p.y);
      ctx2.beginPath(); ctx2.arc(cx, cy, 8.5, 0, Math.PI * 2);
      ctx2.fillStyle = "#004d98"; ctx2.fill();
      ctx2.strokeStyle = "rgba(255,255,255,.75)"; ctx2.lineWidth = 1.2; ctx2.stroke();
      ctx2.fillStyle = "#fff"; ctx2.font = "bold 8.5px sans-serif"; ctx2.textAlign = "center";
      ctx2.fillText((nombres[id] || "?").slice(0, 8), cx, cy - 12);
    }
    if (balonXY) {
      const [cx, cy] = xyCanvas(balonXY[0], balonXY[1]);
      ctx2.beginPath(); ctx2.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx2.fillStyle = "#fff"; ctx2.fill();
      ctx2.strokeStyle = "#000"; ctx2.stroke();
    }
    $("replayMarcador").textContent = JG.clubes[r.casa].nombre.slice(0, 14) + " " + gCasa + " - " + gFuera + " " + JG.clubes[r.fuera].nombre.slice(0, 14) + "  ·  " + minuto + "'";
    $("replayMsg").textContent = texto || "";
  }
  function textoDe(s) {
    const nom = id => (JG.jugadores[id] ? JG.jugadores[id].nombre.split(" ").slice(-1)[0] : "?");
    switch (s.t) {
      case "gol": return "⚽ ¡GOL de " + nom(s.jug) + (s.asist ? " (as. " + nom(s.asist) + ")" : "") + "! (xG " + s.xg + ")";
      case "parada": return "🧤 ¡Parada de " + nom(s.jug) + "!";
      case "disparo_fuera": return "↗ " + nom(s.jug) + " dispara fuera";
      case "corner": return "🚩 Córner";
      case "falta": return "Falta de " + nom(s.jug);
      case "robo": return "Robo de " + nom(s.jug);
      case "intercepcion": return "✋ " + nom(s.jug) + " intercepta";
      case "despeje": return "Despeje de " + nom(s.jug);
      default: return "";
    }
  }
  // interpolar entre dos snapshots (ms) y luego continuar
  function animarEntre(i0, i1, ms, luego) {
    const s0 = snaps[i0], s1 = snaps[i1];
    const inicio = performance.now();
    function paso(ahora) {
      if (detenido) return;
      const t = clamp((ahora - inicio) / ms, 0, 1);
      for (const p of s1.casa) {
        const a = estado.casa.get(p.id) || p;
        estado.casa.set(p.id, { x: a.x + (p.x - a.x) * t, y: a.y + (p.y - a.y) * t });
      }
      for (const p of s1.fuera) {
        const a = estado.fuera.get(p.id) || p;
        estado.fuera.set(p.id, { x: a.x + (p.x - a.x) * t, y: a.y + (p.y - a.y) * t });
      }
      const bx = s0.balon.x + (s1.balon.x - s0.balon.x) * t;
      const by = s0.balon.y + (s1.balon.y - s0.balon.y) * t;
      pintar(s1.min, [bx, by], $("replayMsg").textContent);
      if (t < 1) raf = requestAnimationFrame(paso);
      else if (luego) luego();
    }
    raf = requestAnimationFrame(paso);
  }
  // sucesos por minuto
  const sucesosPorMin = {};
  for (const s of r.sucesos) { (sucesosPorMin[s.min] = sucesosPorMin[s.min] || []).push(s); }

  function reproducir(soloMomentos) {
    limpiar(); detenido = false;
    gCasa = 0; gFuera = 0;
    // minutos a reproducir: todos o solo los que tienen suceso destacable
    const destacables = ["gol", "parada", "disparo_fuera", "corner"];
    let indices = [];
    for (let i = 0; i < snaps.length; i++) {
      const min = snaps[i].min;
      const hay = (sucesosPorMin[min] || []).some(s => destacables.includes(s.t));
      if (!soloMomentos || hay || i === 0) indices.push(i);
    }
    const msPorMin = soloMomentos ? 120 : 420;
    let k = 0;
    function siguiente() {
      if (detenido || k >= indices.length - 1) {
        // final
        const ult = snaps[snaps.length.length - 1] || snaps[snaps.length - 1];
        pintar(90, null, "Final del partido");
        timers.push(setTimeout(() => terminar(), 1200));
        return;
      }
      const i0 = indices[k], i1 = indices[k + 1];
      const min = snaps[i1].min;
      // sucesos de este minuto
      const sucs = sucesosPorMin[min] || [];
      let texto = "", pausa = 0;
      for (const s of sucs) {
        if (s.t === "gol") {
          if (s.eq === r.casa) gCasa++; else gFuera++;
          texto = textoDe(s); pausa = 1000;
          mostrarEventoOverlay("⚽ ¡GOOOL! " + textoDe(s));
        } else if (s.t === "gol_anulado") {
          mostrarEventoOverlay("📺 GOL ANULADO — fuera de juego (VAR)"); pausa = 900;
        } else if (s.t === "penalti") {
          mostrarEventoOverlay("🎯 ¡PENALTI!"); pausa = 800;
        } else if (s.t === "penalti_fallado") {
          mostrarEventoOverlay("🎯 Penalti fallado"); pausa = 800;
        } else if (s.t === "amarilla") {
          mostrarEventoOverlay("🟨 Amarilla para " + (JG.jugadores[s.jug] ? JG.jugadores[s.jug].nombre.split(" ").slice(-1)[0] : "?")); pausa = 700;
        } else if (destacables.includes(s.t)) {
          texto = textoDe(s); pausa = Math.max(pausa, 450);
        }
      }
      animarEntre(i0, i1, msPorMin, () => {
        if (detenido) return;
        pintar(min, [snaps[i1].balon.x, snaps[i1].balon.y], texto || $("replayMsg").textContent);
        timers.push(setTimeout(() => { k++; siguiente(); }, pausa || 40));
      });
    }
    pintar(snaps[0].min, [snaps[0].balon.x, snaps[0].balon.y], "¡Comienza el partido!");
    timers.push(setTimeout(siguiente, 800));
  }
  // v2.2 D10: banner de evento sobre el campo
  function mostrarEventoOverlay(txt) {
    const ev = document.getElementById("replayEvento");
    if (!ev) return;
    ev.textContent = txt;
    ev.style.opacity = "1";
    ev.style.transform = "translate(-50%,-50%) scale(1)";
    setTimeout(() => { ev.style.opacity = "0"; ev.style.transform = "translate(-50%,-50%) scale(.8)"; }, 1800);
  }
  function terminar() {
    detenido = true; limpiar();
    wrap.remove();
    if (alTerminar) alTerminar();
    else abrirPartido(r.id);
  }
  $("btnRepCompleto").onclick = () => reproducir(false);
  $("btnRepMomentos").onclick = () => reproducir(true);
  $("btnRepSalir").onclick = terminar;
  // arrancar automáticamente en modo momentos (rápido) para elegir
  reproducir(true);
}
window.abrirReplay = abrirReplay;

// ============================================================
// v2.1 — JUGAR MI PARTIDO: elegir ANTES si se ve la simulación
// ============================================================
function jugarMiPartidoUI() {
  const c = clubUsuario();
  // v3.2: si mi partido de HOY sigue pendiente (avanzarDia ya no lo
  // simula automáticamente), se juega directamente
  if (miPartidoHoyPendiente()) { jugarMiPartidoPendiente(); return; }
  const prox = proximoDiaPartido(c);
  // avanzar días hasta el día del partido (sin pasarlo)
  let guard = 0;
  while (guard++ < 40) {
    if (prox == null) { while (JG.dia <= DIAS_TEMPORADA) avanzarDia(); break; }
    if (!avanzarDia()) break;
    if (miPartidoHoyPendiente()) break;   // v3.2: parar en cuanto toque MI partido
    if (JG.dia >= prox) break;
  }
  if (miPartidoHoyPendiente()) { jugarMiPartidoPendiente(); return; }
  const miosHoy = JG.resultados.filter(r2 => r2.dia === JG.dia && (r2.casa === c.id || r2.fuera === c.id));
  if (!miosHoy.length) { pintarTodo(); return; }
  // v2.1: TODAVÍA NO se ha mostrado el resultado → elegir
  const r = miosHoy[miosHoy.length - 1];
  abrirModalPartidoJugado(r);
}
// v3.2: simular MI partido pendiente de hoy y ofrecer verlo o resultado
function jugarMiPartidoPendiente() {
  const c = clubUsuario();
  const comp = COMPETICIONES.find(x => x.id === c.comp);
  const jAct = JG.jornadas[c.comp] || 0;
  const cal = JG.calendarios[c.comp];
  let partido = null;
  if (cal && cal[jAct - 1]) {
    const par = cal[jAct - 1].find(p => p[0] === c.id || p[1] === c.id);
    if (par) {
      const casa = JG.clubes[par[0]], fuera = JG.clubes[par[1]];
      if (casa && fuera) partido = simularPartido(casa, fuera, c.comp, "J" + jAct, false);
    }
  }
  if (!partido) { pintarTodo(); return; }
  abrirModalPartidoJugado(partido);
}
function abrirModalPartidoJugado(r) {
  const box = $("modalBox");
  let html = '<button class="close" onclick="cerrarModal()">✕</button>';
  html += "<h3>⚽ Es día de partido</h3>";
  html += '<p style="color:var(--tx2)">' + esc(JG.clubes[r.casa].nombre) + " vs " + esc(JG.clubes[r.fuera].nombre) + " · " + fechaTexto(r.dia) + "</p>";
  html += '<div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">';
  html += '<button class="btn" onclick="verSimulacionPartido(' + r.id + ')">📺 Ver el partido (simulación)</button>';
  html += '<button class="btn sec" onclick="verResultadoDirecto(' + r.id + ')">⚡ Resultado directo</button>';
  html += "</div>";
  box.innerHTML = html;
  $("modal").classList.add("on");
  // NO abrir el resultado todavía
  pintarTodo();
}
window.verSimulacionPartido = (pid) => {
  cerrarModal();
  abrirReplay(pid, () => abrirPartido(pid));
};
window.verResultadoDirecto = (pid) => {
  cerrarModal();
  abrirPartido(pid);
};
window.jugarMiPartidoUI = jugarMiPartidoUI;

// v2.1: ¿mi club tiene partido hoy todavía sin jugar? (liga, copa o supercopa)
// v3.2: la jornada puede estar ya "pasada" (jAct avanzó) pero MI partido
// queda pendiente si avanzarDia lo excluyó de la simulación
function miPartidoHoyPendiente() {
  const c = clubUsuario();
  // ¿tengo hoy algún partido ya jugado?
  const jugadoHoy = JG.resultados.some(r => r.dia === JG.dia && (r.casa === c.id || r.fuera === c.id));
  if (jugadoHoy) return false;
  // liga: ¿la jornada de HOY (o de ayer si el día ya pasó sin jugarse) me incluye?
  const cal = JG.calendarios[c.comp];
  const jAct = JG.jornadas[c.comp] || 0;
  // la última jornada marcada cuyo día sea HOY o antes y con mi partido sin resultado
  for (let j = Math.max(0, jAct - 1); j < Math.min(jAct + 1, cal ? cal.length : 0); j++) {
    const diaJ = JG.plan[c.comp] ? JG.plan[c.comp][j] : null;
    if (diaJ != null && diaJ <= JG.dia && cal[j] && cal[j].some(p => p[0] === c.id || p[1] === c.id)) {
      // ¿está ese partido ya en resultados?
      const yaEsta = JG.resultados.some(r => r.comp === c.comp && r.etiqueta === "J" + (j + 1) && (r.casa === c.id || r.fuera === c.id));
      if (!yaEsta) return true;
    }
  }
  // copa / supercopa
  if (JG.copa && JG.copa.proxRonda && JG.copa.proxRonda.dia === JG.dia) {
    const cruces = JG.copa.proxRonda.cruces || [];
    if (cruces.some(cr => cr && (cr[0] === c.id || cr[1] === c.id))) return true;
  }
  return false;
}

// ============================================================
// v2.1 A18 — TABLAS ORDENABLES
// Pulsar una cabecera ordena por esa columna (toggle asc/desc).
// Orden POR/posiciones: primero en un sentido (portero→delantero);
// al pulsar de nuevo se invierte (delantero→portero).
// ============================================================
const ORDEN_POS = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
function habilitarOrden(panel) {
  panel.querySelectorAll("table").forEach(tabla => {
    const ths = [...tabla.querySelectorAll("thead th, tr:first-child th")];
    if (!ths.length) return;
    ths.forEach((th, ix) => {
      th.style.cursor = "pointer";
      th.onclick = () => {
        const tbody = tabla.querySelector("tbody") || tabla;
        const filas = [...tbody.querySelectorAll("tr")].filter(tr => tr.querySelector("td"));
        if (filas.length < 2) return;
        // clave del estado de orden: por tabla e índice
        tabla._ord = tabla._ord || {};
        const asc = tabla._ord[ix] = !(tabla._ord[ix] === true);
        // valor de una celda: número, texto o posición
        const valorDe = td => {
          const txt = td.textContent.trim();
          // ¿es una celda con tag de posición (POR/LD/...)?
          const tag = td.querySelector(".tag");
          if (tag && ORDEN_POS[tag.textContent] != null && tag.textContent === txt.split(" ")[0]) return ORDEN_POS[tag.textContent];
          const num = parseFloat(txt.replace(",", "."));
          return isNaN(num) ? txt.toLowerCase() : num;
        };
        filas.sort((a, b) => {
          const va = valorDe(a.children[ix] || a.children[0]);
          const vb = valorDe(b.children[ix] || b.children[0]);
          if (typeof va === "number" && typeof vb === "number") return asc ? va - vb : vb - va;
          return asc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
        });
        filas.forEach(tr => tbody.appendChild(tr));
      };
    });
  });
}

// ============================================================
// v2.3 — VISTA: VESTUARIO (recreada tras el rework del replay)
// ============================================================
function vistaVestuario() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const cap = c.capitan ? JG.jugadores[c.capitan] : null;
  const cap2 = c.capitan2 ? JG.jugadores[c.capitan2] : null;
  const animo = animoVestuario(c);
  const desc = descontentos(c);
  let html = "<h2>Vestuario</h2>";
  html += '<div class="grid3">';
  html += '<div class="card2"><h3>Estado de ánimo</h3><div style="font-size:2rem;font-weight:800" class="' + (animo >= 65 ? "dinero-ok" : animo < 40 ? "dinero-mal" : "") + '">' + animo + '%</div>' +
    '<p style="font-size:.78rem;color:var(--tx2)">' + (animo >= 70 ? "El vestuario está en racha." : animo >= 50 ? "Ambiente normal de trabajo." : animo >= 35 ? "Hay tensión en el vestuario." : "El vestuario está que trina.") + "</p></div>";
  html += '<div class="card2"><h3>Capitanes</h3><p>🅲 <b>' + (cap ? esc(cap.nombre) : "—") + "</b> (liderazgo " + (cap ? liderazgo(cap) : "—") + ")</p><p>🅲 " + (cap2 ? esc(cap2.nombre) : "—") + " (" + (cap2 ? liderazgo(cap2) : "—") + ")</p>" +
    '<button class="btn small sec" id="btnRecap">Recalcular capitanes</button></div>';
  const ent = c.entrenador;
  html += '<div class="card2"><h3>Cuerpo técnico</h3>' + (ent ? "<p><b>" + esc(ent.nombre) + "</b> · " + Math.floor(ent.diasEnClub / 30) + " meses en el cargo</p>" +
    '<p style="font-size:.75rem">Táctica ' + ent.calidadTactica + " · Jóvenes " + ent.desarrolloJovenes + " · Vestuario " + ent.gestionVestuario + " · Física " + ent.preparacionFisica + "</p>" : "<p>—</p>") + "</div>";
  html += "</div>";
  // descontentos
  html += "<h3 style='margin-top:14px'>Jugadores descontentos</h3>";
  if (!desc.length) html += '<p style="color:var(--tx2)">Nadie tiene quejas ahora mismo.</p>';
  else {
    html += '<div class="tscroll"><table><tr><th>Jugador</th><th>Motivo</th><th>Moral</th><th>Acción</th></tr>';
    for (const d of desc) {
      html += '<tr><td><b>' + esc(d.j.nombre) + "</b></td><td>" + esc(d.motivo) + "</td>" +
        '<td class="num">' + pctTxt(moralPct(d.j), 35) + "</td>" +
        '<td>' + (d.j._conversoDia != null && JG.dia - d.j._conversoDia < 7
          ? '<button class="btn small" disabled>💬 ' + (7 - (JG.dia - d.j._conversoDia)) + 'd</button>'
          : '<button class="btn small" onclick="hablarCon(' + d.j.id + ')">💬 Hablar</button>') + "</td></tr>";
    }
    html += "</table></div>";
  }
  // plantilla con conversaciones (ordenada por posición)
  html += "<h3 style='margin-top:14px'>Plantilla</h3>" +
    '<div class="msg info">Habla con tus futbolistas: los <b>ánimos</b> suben la moral (mejor con personalidades frágiles), la <b>exigencia</b> puede mejorar la forma o sentar mal, y las <b>promesas de minutos</b> ilusionan… pero si no cumples, la moral se hunde. Entre charla y charla deben pasar 7 días.</div>' +
    '<div class="tscroll"><table><tr><th>Jugador</th><th>Pos</th><th class="num">Edad</th><th class="num">Moral</th><th class="num">PJ</th><th class="num">Min</th><th>Personalidad</th><th class="num">Lid.</th><th></th></tr>';
  const ordenPosV = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
  const ordenLid = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null)
    .sort((a, b) => ordenPosV[a.pos] - ordenPosV[b.pos] || liderazgo(b) - liderazgo(a));
  for (const j of ordenLid) {
    html += '<tr><td><b>' + esc(j.nombre) + "</b>" + (c.capitan === j.id || c.capitan2 === j.id ? " 🅲" : "") + (j.delFilial ? ' <span class="tag fil">🎽</span>' : "") + "</td>" +
      '<td><span class="tag ' + j.pos + '">' + j.pos + "</span></td>" +
      "<td class='num'>" + j.edad + "</td>" +
      '<td class="num">' + pctTxt(moralPct(j), 35) + "</td>" +
      "<td class='num'>" + j.pj + "</td><td class='num'>" + j.minutos + "</td>" +
      "<td style='font-size:.75rem'>" + (j.personalidad ? nombrePersonalidad(j.personalidad) : "—") + "</td>" +
      "<td class='num'>" + liderazgo(j) + "</td>" +
      '<td>' + (j._conversoDia != null && JG.dia - j._conversoDia < 7
        ? '<button class="btn small sec" disabled title="Ya hablaste hace poco">💬 ' + (7 - (JG.dia - j._conversoDia)) + 'd</button>'
        : '<button class="btn small sec" onclick="hablarCon(' + j.id + ')">💬</button>') + "</td></tr>";
  }
  html += "</table></div>";
  p.innerHTML = html;
  frag.appendChild(p);
  const btn = p.querySelector("#btnRecap");
  if (btn) btn.onclick = () => { elegirCapitanes(c); alerta("ok", "Capitanes recalculados."); pintarTodo(); };
  return frag;
}
function nombrePersonalidad(id) {
  const p = PERSONALIDADES.find(x => x.id === id);
  return p ? p.nombre : "—";
}
window.hablarCon = (jid) => {
  const j = JG.jugadores[jid];
  if (!j) return;
  const box = $("modalBox");
  let html = '<button class="close" onclick="cerrarModal()">✕</button>';
  html += "<h3>💬 Conversación con " + esc(j.nombre) + "</h3>";
  html += '<p style="color:var(--tx2);font-size:.85rem">' + esc(j.pos) + " · " + j.edad + " años · moral " + Math.round(moralPct(j)) + "% · " + (j.personalidad ? nombrePersonalidad(j.personalidad) : "") + "</p>";
  html += '<p style="font-size:.85rem">' + esc(j.personalidad ? descPersonalidad(j.personalidad) : "") + "</p>";
  for (const tipo of TIPOS_CONVERSACION) {
    html += '<div style="margin:8px 0"><button class="btn small" onclick="hacerConversacion(' + jid + ",'" + tipo.id + '\')">' + esc(tipo.nombre) + "</button> <span style='font-size:.75rem;color:var(--tx2)'>" + esc(tipo.desc) + "</span></div>";
  }
  box.innerHTML = html;
  $("modal").classList.add("on");
};
window.hacerConversacion = (jid, tipo) => {
  const r = conversar(jid, tipo);
  cerrarModal();
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};

window.cerrarContrato = (jid) => {
  const sueldo = +$("cfSueldo" + jid).value;
  const anios = +$("cfAnios" + jid).value;
  const r = negociarContratoJugador(jid, sueldo, anios, false);
  const zona = $("msgCf" + jid);
  if (zona) zona.innerHTML = '<span class="' + (r.ok ? "dinero-ok" : "dinero-mal") + '">' + esc(r.msg) + "</span>";
  if (r.ok) setTimeout(() => { cerrarModal(); pintarTodo(); }, 1200);
  else if (r.roto) setTimeout(() => pintarTodo(), 1400);
};
window.abandonarFichaje = (jid) => {
  const neg = JG.negociaciones && JG.negociaciones[jid];
  if (neg) JG.negociaciones[jid] = { rondas: 0, estabilidad: 100, fase: "club", cooldownHasta: JG.dia + 7 };
  const of = JG.ofertasRecibidas.find(o => o.jugador === jid && o.tipo === "miFichaje" && !o.resuelta);
  if (of) of.resuelta = true;
  alerta("info", "Fichaje abandonado: espera 7 días para volver a negociar.");
  pintarTodo();
};


// ============================================================
// v2.3 — VISTA PRENSA: noticias contextuales + rueda de prensa
// ============================================================
function vistaPrensa() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const c = clubUsuario();
  const d = prensaInit();
  const animo = animoAficion();
  const rueda = generarRuedaPrensa();

  let html = "<h2>📰 Sala de prensa</h2>";
  // estado del ambiente
  html += '<div class="msg info" style="display:flex;gap:18px;flex-wrap:wrap;align-items:center">' +
    '<span>🏟️ Afición: <b class="' + animo.color + '">' + animo.txt + '</b></span>' +
    '<span>📈 Expectativa: <b>' + Math.round(d.expectativa) + '/100</b></span>' +
    '<span>🔥 Tensión mediática: <b>' + Math.round(d.tension) + '</b></span>' +
    (d.rachaV >= 2 ? '<span>✅ Racha: <b>' + d.rachaV + ' victorias</b></span>' : "") +
    (d.rachaD >= 2 ? '<span>❌ Racha: <b>' + d.rachaD + " derrotas</b></span>" : "") +
    "</div>";

  // ---- RUEDA DE PRENSA ----
  html += '<div id="zonaRueda" style="margin-top:14px">';
  if (rueda && rueda.preguntas.length) {
    html += "<h3>🎤 Rueda de prensa</h3>" +
      '<p style="color:var(--tx2);font-size:.8rem;margin:4px 0 8px">' +
      (rueda.preguntas.length) + " periodistas esperan tu comparecencia tras el último partido. Tus respuestas afectan a la moral del vestuario y al ánimo de la afición.</p>";
    // estado de la rueda en UI._rueda (índice de pregunta actual)
    if (UI._rueda == null || UI._ruedaId !== diaActual()) { UI._rueda = 0; UI._ruedaId = diaActual(); UI._ruedaResp = []; }
    if (UI._rueda < rueda.preguntas.length) {
      const q = rueda.preguntas[UI._rueda];
      html += '<div style="border:1px solid var(--line);border-radius:10px;padding:12px;background:rgba(255,255,255,.02)">' +
        '<div style="font-size:.85rem;margin-bottom:10px">' + esc(q.pregunta) + "</div>";
      q.respuestas.forEach((r, i) => {
        html += '<button class="btn small sec" style="display:block;width:100%;text-align:left;margin:5px 0" onclick="responderPrensa(' + i + ')">' + esc(r.txt) + "</button>";
      });
      html += "</div>";
    } else {
      // rueda completada
      html += '<div class="msg ok">✅ Comparecencia completada. Los periodistas se marchan con titulares.</div>';
    }
  } else if (d.ruedaHecha) {
    html += '<div class="msg info">Ya has pasado por la sala de prensa tras el último partido.</div>';
  } else {
    html += '<p style="color:var(--tx2)">No hay rueda de prensa pendiente: comparece tras cada partido oficial.</p>';
  }
  html += "</div>";

  // ---- v2.8: RADAR DEL MERCADO (rumores y filtraciones vivos) ----
  const vivos = rumoresVivos();
  html += "<h3 style='margin-top:16px'>📡 Radar del mercado</h3>";
  if (!vivos.length) {
    html += "<p style='color:var(--tx2)'>No hay rumores activos sobre tu club. Los mercados están tranquilos… de momento.</p>";
  } else {
    html += '<p style="color:var(--tx2);font-size:.78rem">Cada rumor nace de una situación real del juego. Tu respuesta pública influye en la credibilidad, la afición y los vestuarios.</p>';
    for (const r of vivos) {
      const j = JG.jugadores[r.jugadorId];
      const p = PERIODISTAS.find(x => x.id === r.periodistaId);
      const esMio = r.clubId === JG.clubUsuario;
      const diasVida = Math.max(0, r.urgencia - (JG.dia - r.dia));
      const credColor = r.credibilidad >= 65 ? "dinero-ok" : r.credibilidad <= 35 ? "dinero-mal" : "";
      html += '<div class="panel" style="margin:8px 0;padding:10px;border:1px solid var(--line)">'
        + '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">'
        + '<b>' + (j ? esc(j.nombre) : "Jugador") + '</b>'
        + '<span style="font-size:.75rem;color:var(--tx2)">' + estadoRumorTxt(r.estado) + (r.estado !== "rumor" ? " · " + r.evolucion.map(e => e.hito).join(" → ") : "") + '</span>'
        + '</div>'
        + '<p style="font-size:.82rem;margin:6px 0">' + esc(r.texto) + '</p>'
        + '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:.72rem;color:var(--tx2)">'
        + '<span>Credibilidad: <b class="' + credColor + '">' + Math.round(r.credibilidad) + '/100</b></span>'
        + '<span>Fuente: ' + fuenteTxt(r.fuente) + '</span>'
        + '<span>Publica: ' + (p ? esc(p.nombre) : "—") + '</span>'
        + '<span>Impacto: ' + r.impacto + '/100</span>'
        + '<span>Caduca en: ' + diasVida + ' día(s)</span>'
        + (esMio ? '<span style="color:var(--acento,#e39b2d)">Sobre tu club</span>' : '')
        + '</div>';
      // respuestas del entrenador (solo rumores sobre tu club, no confirmados)
      if (esMio && !["confirmado", "desmentido"].includes(r.estado)) {
        const OPS = [
          ["confirmar", "Confirmar"], ["desmentir", "Desmentir"], ["evitar", "Evitar responder"],
          ["interes", "Reconocer interés"], ["criticar", "Criticar la filtración"],
        ];
        html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">';
        for (const [op, txt] of OPS) {
          html += '<button class="btn small sec" onclick="responderRumorUI(\'' + r.id + '\',\'' + op + '\')">' + txt + '</button>';
        }
        html += '</div>';
        if (r.respuestas.length) {
          html += '<p style="font-size:.7rem;color:var(--tx2);margin-top:6px">Ya respondiste: ' + r.respuestas[r.respuestas.length - 1].txt + '</p>';
        }
      }
      html += '</div>';
    }
  }
  // historial de rumores cerrados (últimos 6)
  const cerrados = (JG.prensa.rumores || []).filter(r => ["confirmado", "desmentido", "reconciliado", "caducado"].includes(r.estado)).slice(-6).reverse();
  if (cerrados.length) {
    html += '<p style="font-size:.72rem;color:var(--tx2);margin-top:10px">Archivo de mercado: '
      + cerrados.map(r => {
        const j = JG.jugadores[r.jugadorId];
        return (j ? esc(j.nombre) : "?") + " (" + estadoRumorTxt(r.estado) + ")";
      }).join(" · ") + '</p>';
  }

  // ---- v2.7: RELACIONES CON LA PRENSA (los 7 periodistas) ----
  html += "<h3 style='margin-top:16px'>🤝 Relaciones con la prensa</h3>";
  html += '<div class="tscroll"><table><tr><th>Periodista</th><th>Medio</th><th>Personalidad</th><th>Relación</th><th>Sim.</th><th>Conf.</th><th>Resp.</th><th>Rencor</th><th>Infl.</th><th>Última conversación</th><th></th></tr>';
  for (const p of PERIODISTAS) {
    const per = JG.prensa.periodistas[p.id];
    const rel = relacionTexto(per);
    const relColor = rel === "excelente" || rel === "cordial" ? "dinero-ok" : (rel === "rencorosa" || rel === "fría") ? "dinero-mal" : "";
    const ultima = per.memoria.length ? per.memoria[0] : null;
    const ultTxt = ultima ? "D" + ultima.dia + ": " + (ultima.texto || "").slice(0, 32) : "—";
    html += "<tr><td><b>" + esc(p.nombre) + "</b></td>" +
      '<td>' + esc(medioDe(p)) + (per.evolucion ? ' <span style="color:var(--tx2);font-size:.7rem">(fichado)</span>' : '') + "</td>" +
      '<td style="font-size:.75rem;color:var(--tx2)">' + esc(p.descripcion.slice(0, 40)) + "…</td>" +
      '<td><b class="' + relColor + '">' + rel + "</b></td>" +
      "<td>" + Math.round(per.sim) + "</td><td>" + Math.round(per.con) + "</td><td>" + Math.round(per.res) + "</td>" +
      "<td>" + Math.round(per.ren) + (per.ren >= 45 ? " 🔥" : "") + "</td>" +
      "<td>" + Math.round(per.inf) + "</td>" +
      '<td style="font-size:.72rem;color:var(--tx2)">' + esc(ultTxt) + "</td>" +
      '<td><button class="btn small sec" onclick="verHistorialPeriodista(' + p.id + ')">Historial</button></td></tr>';
  }
  html += "</table></div>";
  html += '<p style="color:var(--tx2);font-size:.72rem">Sim.=simpatía · Conf.=confianza que te concede · Resp.=respeto a tu trabajo · Infl.=alcance de sus publicaciones. La relación depende de tus respuestas en las ruedas de prensa y de si cumples lo que prometes. Tensión global con la prensa: <b>' + tensionConPrensa() + "/100</b></p>";

  // ---- NOTICIAS (solo las del juego, con tono) ----
  html += "<h3 style='margin-top:16px'>🗞️ Titulares de hoy</h3>";
  const noticias = (JG.noticias || []).slice(0, 25);
  if (!noticias.length) html += '<p style="color:var(--tx2)">Todavía no hay noticias.</p>';
  else {
    const iconoTipo = { elogio: "🌟", critica: "⚠️", cantera: "🎓", sequia: "🥀", promesa: "🤝", fichaje: "✍️", rueda: "🎤", liga: "🏆", general: "📣" };
    html += '<div class="tscroll"><table><tr><th></th><th>Titular</th><th>Día</th></tr>';
    for (const n of noticias) {
      const colorTxt = n.tono === "positivo" ? "dinero-ok" : n.tono === "negativo" ? "dinero-mal" : "";
      html += "<tr><td>" + (iconoTipo[n.tipo] || "📣") + "</td>" +
        '<td><b class="' + colorTxt + '">' + esc(n.titulo) + "</b><br>" +
        '<span style="font-size:.78rem;color:var(--tx2)">' + esc(n.texto).slice(0, 220) + (n.texto.length > 220 ? "…" : "") + "</span></td>" +
        '<td style="white-space:nowrap;color:var(--tx2)">Día ' + n.dia + "</td></tr>";
    }
    html += "</table></div>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}
window.responderPrensa = (idx) => {
  const rueda = generarRuedaPrensa();
  if (!rueda || UI._rueda == null || UI._rueda >= rueda.preguntas.length) return;
  const q = rueda.preguntas[UI._rueda];
  const r = responderRueda(q, idx);
  if (r.ok) {
    UI._ruedaResp.push(q.periodista.nombre + " → " + (r.efecto || ""));
    UI._rueda++;
    if (UI._rueda >= rueda.preguntas.length) {
      const d = prensaInit();
      d.ruedaHecha = true;
      d.ruedaPendiente = false;
    }
    pintarTodo();
  }
};
function diaActual() { return JG.dia; }


// v2.8: responder a un rumor desde el Radar del mercado
window.responderRumorUI = (rid, opcion) => {
  const r = responderRumor(rid, opcion);
  if (r && r.ok) pintarTodo();
  else if (r && r.msg) alert(r.msg);
};

// v2.7: modal con el historial completo de un periodista
window.verHistorialPeriodista = (pid) => {
  const p = PERIODISTAS.find(x => x.id === pid);
  const per = JG.prensa.periodistas[pid];
  if (!p || !per) return;
  let html = '<h3>' + esc(p.nombre) + " — " + esc(medioDe(p)) + "</h3>";
  html += '<p style="color:var(--tx2);font-size:.8rem">' + esc(p.descripcion) + "</p>";
  html += '<div style="display:flex;gap:14px;flex-wrap:wrap;margin:8px 0">' +
    "<span>Simpatía: <b>" + Math.round(per.sim) + "</b></span><span>Confianza: <b>" + Math.round(per.con) + "</b></span>" +
    "<span>Respeto: <b>" + Math.round(per.res) + "</b></span><span>Rencor: <b>" + Math.round(per.ren) + "</b></span>" +
    "<span>Influencia: <b>" + Math.round(per.inf) + "</b></span></div>";
  // declaraciones comprometidas aún vivas
  const decVivas = per.declaraciones.filter(d => !d.usada);
  if (decVivas.length) {
    html += "<h4>Declaraciones que recuerda</h4><ul style='font-size:.8rem'>";
    for (const d of decVivas.slice(0, 5)) {
      const j = d.ref ? JG.jugadores[d.ref] : null;
      html += "<li>D" + d.dia + " (" + d.tipo + (j ? " por " + esc(j.nombre) : "") + "): " + esc(d.texto) + "</li>";
    }
    html += "</ul>";
  }
  // memoria de conversaciones
  html += "<h4>Historial de conversaciones</h4>";
  if (!per.memoria.length) html += "<p style='color:var(--tx2);font-size:.8rem'>Aún no ha intercambiado palabra contigo.</p>";
  else {
    html += '<div class="tscroll"><table><tr><th>Día</th><th>Tipo</th><th>Registro</th></tr>';
    for (const m of per.memoria.slice(0, 15)) {
      html += "<tr><td>D" + m.dia + "</td><td>" + esc(m.tipo) + "</td><td style='font-size:.78rem'>" + esc(m.texto || m.tipo) + "</td></tr>";
    }
    html += "</table></div>";
  }
  // sus últimas noticias
  const suyas = (JG.noticias || []).filter(n => n.periodista === pid).slice(0, 6);
  if (suyas.length) {
    html += "<h4>Últimas noticias publicadas</h4>";
    for (const n of suyas) html += "<p style='font-size:.8rem;margin:4px 0'>• <b>" + esc(n.titulo) + "</b></p>";
  }
  if (per.evolucion) {
    html += '<p style="font-size:.75rem;color:var(--tx2)">Fichó por ' + esc(per.evolucion.a) + " en la temporada " + (per.evolucion.temporada + 1) + ".</p>";
  }
  UI.modal = html;
  pintarModal(html);
};
function pintarModal(contenido) {
  let m = document.getElementById('modalPrensa');
  if (!m) {
    m = document.createElement('div');
    m.id = 'modalPrensa';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:200;display:flex;align-items:center;justify-content:center;padding:16px';
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    document.body.appendChild(m);
  }
  m.innerHTML = '<div style="background:var(--panel,#1d2530);border:1px solid var(--line,#39455a);border-radius:12px;max-width:680px;max-height:80vh;overflow:auto;padding:18px;color:var(--tx,#e8eef5)">' + contenido + '<div style="text-align:right;margin-top:10px"><button class="btn small" onclick="document.getElementById(\'modalPrensa\').remove()">Cerrar</button></div></div>';
}
