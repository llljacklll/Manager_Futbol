from pathlib import Path
import re

ROOT = Path(".")

FACTOR_FN = """function factorPosicion(j, posJugada) {
  if (!posJugada || posJugada === j.pos) return 1;
  if ((j.posicionesAlt || []).includes(posJugada)) return 1;
  if (posJugada === "POR" || j.pos === "POR") return 0.55;
  const dl = Math.abs((POS_LINEA[j.pos] ?? 2) - (POS_LINEA[posJugada] ?? 2));
  const afin = (POS_AFIN[posJugada] || []).includes(j.pos);
  if (dl === 0) return afin ? 0.96 : 0.92;
  if (dl === 1) return afin ? 0.90 : 0.84;
  if (dl === 2) return 0.74;
  return 0.62;
}"""

DOT_OLD = (
    'jug.innerHTML = \'<div class="dot2\' + (factor < 1 ? " dotwarn" : "") + \'">\' '
    '+ Math.round(mediaEfectiva(j) * (repos ? 0.97 : 1)) + "</div>" +\n'
    '      \'<span class="jpuesto">\' + esc(puesto) + "</span><span>" + esc(j.nombre.split(" ").slice(-1)[0]) + "</span>";'
)
DOT_NEW = (
    'const mediaPos = Math.round(mediaEfectiva(j) * factor);\n'
    '    jug.innerHTML = \'<div class="dot2\' + (factor < 1 ? " dotwarn" : "") + \'">\' '
    '+ mediaPos + "</div>" +\n'
    '      \'<span class="jpuesto">\' + esc(puesto) + "</span><span>" + esc(j.nombre.split(" ").slice(-1)[0]) + "</span>";'
)

ZONAS_OLD = (
    '\'<div class="zonatac" style="top:0;left:0;width:25%;height:18%;border-right:1px dashed rgba(255,255,255,.16)">LI</div>\' +\n'
    '      \'<div class="zonatac" style="top:0;left:25%;width:50%;height:18%;border-right:1px dashed rgba(255,255,255,.16)">DEFENSA · DFC</div>\' +\n'
    '      \'<div class="zonatac" style="top:0;left:75%;width:25%;height:18%">LD</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;left:0;width:22%;height:26%;border-right:1px dashed rgba(255,255,255,.16)">CAR / II</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;left:22%;width:56%;height:26%;border-right:1px dashed rgba(255,255,255,.16)">MEDIOCAMPO · MCD/MC</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;left:78%;width:22%;height:26%">CAR / ID</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;left:0;width:24%;height:30%;border-right:1px dashed rgba(255,255,255,.16)">BI</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;left:24%;width:52%;height:30%;border-right:1px dashed rgba(255,255,255,.16)">CREACIÓN · ORG/MP</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;left:76%;width:24%;height:30%">BD</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;left:0;width:28%;height:26%;border-right:1px dashed rgba(255,255,255,.18)">EI</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;left:28%;width:44%;height:26%;border-right:1px dashed rgba(255,255,255,.18)">DC</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;left:72%;width:28%;height:26%">ED</div>\' +'
)

ZONAS_NEW = (
    '\'<div class="zonatac" style="top:0;left:0;width:25%;height:18%;border-right:1px dashed rgba(255,255,255,.16)">LI</div>\' +\n'
    '      \'<div class="zonatac" style="top:0;left:25%;width:50%;height:18%;border-right:1px dashed rgba(255,255,255,.16)">POR / DFC</div>\' +\n'
    '      \'<div class="zonatac" style="top:0;left:75%;width:25%;height:18%">LD</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;left:0;width:22%;height:26%;border-right:1px dashed rgba(255,255,255,.16)">CAR / II</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;left:22%;width:56%;height:26%;border-right:1px dashed rgba(255,255,255,.16)">MEDIOCAMPO · MCD/MC</div>\' +\n'
    '      \'<div class="zonatac" style="top:18%;left:78%;width:22%;height:26%">CAR / ID</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;left:0;width:24%;height:30%;border-right:1px dashed rgba(255,255,255,.16)">BI</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;left:24%;width:52%;height:30%;border-right:1px dashed rgba(255,255,255,.16)">CREACIÓN · ORG/MP</div>\' +\n'
    '      \'<div class="zonatac" style="top:44%;left:76%;width:24%;height:30%">BD</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;left:0;width:28%;height:26%;border-right:1px dashed rgba(255,255,255,.18)">EI</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;left:28%;width:44%;height:26%;border-right:1px dashed rgba(255,255,255,.18)">ATAQUE · DC</div>\' +\n'
    '      \'<div class="zonatac" style="top:74%;left:72%;width:28%;height:26%">ED</div>\' +'
)

POINTER_HELPER = """    const aplicarHuecoEn = (ix, clientX, clientY) => {
      if (ix == null || Number.isNaN(ix)) return;
      const rect = campoEd.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = clamp(((clientX - rect.left) / rect.width) * 100, 4, 96);
      const y = clamp(((clientY - rect.top) / rect.height) * 100, 4, 96);
      const rolDeZona = y < 18 ? (Math.abs(x - 50) > 30 ? (x < 50 ? "li" : "ld") : "dfc")
        : y < 44 ? (Math.abs(x - 50) > 30 ? (x < 50 ? "ei" : "ed") : (y < 30 ? "mcd" : "mc"))
        : y < 74 ? (Math.abs(x - 50) > 30 ? (x < 50 ? "ei" : "ed") : (y < 60 ? "org" : "mp"))
        : (Math.abs(x - 50) > 30 ? (x < 50 ? "ei" : "ed") : (y < 84 ? "seg" : "dc"));
      const huecos = huecosDelClub(c).slice();
      huecos[ix] = { x: Math.round(x), y: Math.round(y), rol: rolDeZona };
      guardarTacticaPersonalizada(c, huecos);
      pintarTodo();
    };
    let ptrIx = null, ptrMoved = false;
    campoEd.querySelectorAll(".huedit").forEach(hd => {
      hd.addEventListener("pointerdown", e => {
        if (e.button !== 0) return;
        ptrIx = +hd.dataset.ix;
        ptrMoved = false;
        hd.setPointerCapture?.(e.pointerId);
      });
      hd.addEventListener("pointermove", e => {
        if (ptrIx !== +hd.dataset.ix) return;
        ptrMoved = true;
        const rect = campoEd.getBoundingClientRect();
        hd.style.left = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96) + "%";
        hd.style.top = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96) + "%";
      });
      hd.addEventListener("pointerup", e => {
        if (ptrIx !== +hd.dataset.ix) return;
        const ix = ptrIx;
        const moved = ptrMoved;
        ptrIx = null;
        ptrMoved = false;
        if (moved) aplicarHuecoEn(ix, e.clientX, e.clientY);
      });
    });"""

def patch_file(rel, fn):
    p = ROOT / rel
    if not p.exists():
        print(f"SKIP (no existe): {rel}")
        return
    txt = p.read_text(encoding="utf-8")
    new_txt, changed = fn(txt)
    if changed:
        p.write_text(new_txt, encoding="utf-8")
        print(f"OK: {rel}")
    else:
        print(f"NO-CHANGE: {rel}")

def patch_factor(txt):
    pat = re.compile(r"function factorPosicion\(j, posJugada\)\s*\{.*?\n\}", re.S)
    if not pat.search(txt):
        return txt, False
    return pat.sub(FACTOR_FN, txt, count=1), True

def patch_dot(txt):
    if DOT_OLD in txt:
        return txt.replace(DOT_OLD, DOT_NEW, 1), True
    # versión con indentación de es/interfaz/alineacionYBanquillo.js
    old_es = DOT_OLD.replace('\n      \'<span', '\n        \'<span')
    new_es = DOT_NEW.replace('\n    jug.innerHTML', '\n      jug.innerHTML').replace('\n      \'<span', '\n        \'<span')
    if old_es in txt:
        return txt.replace(old_es, new_es, 1), True
    return txt, False

def patch_editor(txt):
    changed = False
    if ZONAS_OLD in txt:
        txt = txt.replace(ZONAS_OLD, ZONAS_NEW, 1)
        changed = True
    if "campoEd.ondragenter" not in txt and "campoEd.ondragover = e => {" in txt:
        txt = txt.replace(
            "campoEd.ondragover = e => {",
            "campoEd.ondragenter = e => e.preventDefault();\n    campoEd.ondragover = e => {",
            1,
        )
        changed = True
    if "aplicarHuecoEn" not in txt and "let dragIx = null;" in txt:
        txt = txt.replace("let dragIx = null;", POINTER_HELPER + "\n    let dragIx = null;", 1)
        changed = True
    return txt, changed

for f in ["engine2.js", "es/futbol/alineaciones.js", "es/temporada/alineaciones.js"]:
    patch_file(f, patch_factor)
for f in ["ui.js", "es/interfaz/alineacionYBanquillo.js"]:
    patch_file(f, patch_dot)
for f in ["ui.js", "es/interfaz/editorDisposicionTactica.js"]:
    patch_file(f, patch_editor)
