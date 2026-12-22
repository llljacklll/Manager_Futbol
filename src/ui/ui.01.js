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
