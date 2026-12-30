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
