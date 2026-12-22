// ============================================================
// UI v1.3 — Parte 1: base, resumen con partidos clicables,
// plantilla con etiquetas de cesión, ficha, mercado paginado.
// ============================================================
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
