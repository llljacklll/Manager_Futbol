
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Modulariza la vista táctica y renombra los módulos de reproducción.
Compatible con Python 3.6.
Uso:
    python3 tools/migraciones/historico/parche_modularizar_interfaz_tactica.py --dry-run
    python3 tools/migraciones/historico/parche_modularizar_interfaz_tactica.py
"""

from pathlib import Path
import argparse
import sys

BASE = Path("es/interfaz")
MAX_BYTES = 10240


def error(msg):
    raise RuntimeError(msg)


def replace_once(text, old, new, label):
    count = text.count(old)
    if count != 1:
        error("%s: ancla no única (coincidencias: %d)" % (label, count))
    return text.replace(old, new, 1)


def indent_block(text, spaces):
    prefijo = " " * spaces
    return "".join(
        prefijo + linea if linea.strip() else linea
        for linea in text.splitlines(True)
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    ui07 = BASE / "ui.07.js"
    tactica = BASE / "tactica.js"
    editor = BASE / "editorDisposicionTactica.js"
    alineacion = BASE / "alineacionYBanquillo.js"

    ui06 = BASE / "ui.06.js"
    ui01 = BASE / "ui.01.js"
    ui02 = BASE / "ui.02.js"
    ui21 = BASE / "ui.21.js"
    ui21r = BASE / "ui.21.repro.js"
    ui22 = BASE / "ui.22.js"
    indice = BASE / "index.js"

    # ---------------------------------------------------------
    # Idempotencia: reconocer una ejecución ya completada.
    # ---------------------------------------------------------
    destinos = (tactica, editor, alineacion,
                BASE / "reproduccionPartido.js",
                BASE / "reproduccionCola.js")

    if not ui07.exists():
        if all(p.exists() for p in destinos):
            print("OK: la modularización ya está aplicada.")
            return 0
        error("ui.07.js no existe y el estado no corresponde "
              "a una aplicación completa del parche.")

    # ---------------------------------------------------------
    # Preflight: todos los archivos de origen deben existir.
    # Ningún destino puede existir previamente.
    # ---------------------------------------------------------
    requeridos = (ui07, ui06, ui01, ui02, ui21,
                  ui21r, ui22, indice)

    for ruta in requeridos:
        if not ruta.is_file():
            error("Falta el archivo requerido: %s" % ruta)

    for ruta in destinos:
        if ruta.exists():
            error("El destino ya existe; no se sobrescribirá: %s" % ruta)

    textos = {}
    for ruta in requeridos:
        textos[ruta] = ruta.read_text(encoding="utf-8")

    original = textos[ui07]

    # ---------------------------------------------------------
    # Extraer el editor de disposición.
    # ---------------------------------------------------------
    inicio_editor = (
        '  if (UI.tacticaModo === "tacticajson") {\n'
        '    p.innerHTML = "<h2>Táctica del equipo</h2>"'
    )
    if original.count(inicio_editor) != 1:
        error("No se reconoce el inicio del editor táctico.")

    pos_if = original.index(inicio_editor)
    pos_cuerpo_editor = pos_if + len(
        '  if (UI.tacticaModo === "tacticajson") {\n'
    )

    fin_editor = "\n  }\n  frag.appendChild(p);"
    if original.count(fin_editor) != 1:
        error("No se reconoce el final del editor táctico.")

    pos_fin_editor = original.index(fin_editor)
    cuerpo_editor = original[pos_cuerpo_editor:pos_fin_editor]

    if "return frag;" not in cuerpo_editor:
        error("El editor no contiene el retorno esperado.")

    # ---------------------------------------------------------
    # Extraer la vista de alineación y banquillo.
    # ---------------------------------------------------------
    inicio_alin = "  frag.appendChild(p);\n\n  // --- campo con los jugadores"
    fin_alin = "\n}\n// v3.2: guardar posiciones editadas"

    if original.count(inicio_alin) != 1:
        error("No se reconoce el inicio de la vista de alineación.")
    if original.count(fin_alin) != 1:
        error("No se reconoce el final de la vista de alineación.")

    pos_inicio_alin = original.index(inicio_alin)
    pos_fin_alin = original.index(fin_alin)

    cuerpo_alin = original[pos_inicio_alin:pos_fin_alin]

    if "return frag;" not in cuerpo_alin:
        error("La vista de alineación no contiene el retorno esperado.")

    # ---------------------------------------------------------
    # La fachada conserva la preparación común original.
    # ---------------------------------------------------------
    prefijo = original[:pos_if]

    contexto = """
  const contexto = {
    $, UI, el, esc, estadoJugador, pintarTodo,
    getDragJid, setDragJid,
    dragJid, opcionesLista, sincronizarOnceV3,
    borrarOnceManual, cargarOnceGuardado, entrarAlOnce,
    guardarOnceManual, guardarTacticaPersonalizada,
    habilitarDrag, intercambiar, soltarEnCampo,
    ANCHURAS, ESTILOS_JUEGO, LINEAS_DEF, MENTALIDADES_V3,
    NIVEL_TXT, PRESIONES_V3, RITMOS, ROL_POS,
    alineacion, factorPosicion, huecosDelClub,
    obtenerHuecosFormacion,
    JG, POS_LINEA, clamp, clubUsuario, disponible,
    mediaEfectiva, FOCOS_ENTRENO, FORMACIONES,
    c, frag, p, opciones, alin, rolNombre
  };

  if (UI.tacticaModo === "tacticajson") {
    return renderEditorDisposicionTactica(contexto);
  }
  return renderAlineacionYBanquillo(contexto);
}
 
export { vistaTactica };
"""

    # La importación dragJid se conserva como lectura de compatibilidad,
    # pero las escrituras pasan por setDragJid().
    imports = original[:original.index("function vistaTactica()")]

    imports = replace_once(
        imports,
        'import { dragJid, opcionesLista, sincronizarOnceV3 } '
        'from "./ui.06.js";',
        'import { dragJid, getDragJid, setDragJid, opcionesLista, '
        'sincronizarOnceV3 } from "./ui.06.js";',
        "importación de estado drag"
    )

    imports = replace_once(
        imports,
        'import { FOCOS_ENTRENO, FORMACIONES } from "../temporada/index.js";',
        'import { FOCOS_ENTRENO, FORMACIONES } from "../temporada/index.js";\n'
        'import { renderEditorDisposicionTactica } '
        'from "./editorDisposicionTactica.js";\n'
        'import { renderAlineacionYBanquillo } '
        'from "./alineacionYBanquillo.js";',
        "imports de vistas extraídas"
    )

    nuevo_tactica = imports + prefijo[len(imports):] if False else None

    # El prefijo incluye imports y preparación; se sustituye únicamente
    # la cabecera de imports y se conserva la función original.
    cabecera_original = original[:original.index("function vistaTactica()")]
    preparacion = original[
        original.index("function vistaTactica()"):pos_if
    ]

    # Actualizar la importación de dragJid y añadir las dos vistas.
    cabecera_nueva = cabecera_original
    cabecera_nueva = replace_once(
        cabecera_nueva,
        'import { dragJid, opcionesLista, sincronizarOnceV3 } '
        'from "./ui.06.js";',
        'import { dragJid, getDragJid, setDragJid, opcionesLista, '
        'sincronizarOnceV3 } from "./ui.06.js";',
        "importación dragJid"
    )
    cabecera_nueva += (
        'import { renderEditorDisposicionTactica } '
        'from "./editorDisposicionTactica.js";\n'
        'import { renderAlineacionYBanquillo } '
        'from "./alineacionYBanquillo.js";\n'
    )

    nuevo_tactica = cabecera_nueva + preparacion + contexto

    # ---------------------------------------------------------
    # Crear helper del editor. Recibe dependencias por contexto.
    # ---------------------------------------------------------
    destruct_editor = """
  const {
    UI, el, pintarTodo, sincronizarOnceV3, alineacion,
    huecosDelClub, clamp, guardarTacticaPersonalizada,
    MENTALIDADES_V3, NIVEL_TXT, PRESIONES_V3, LINEAS_DEF,
    ANCHURAS, RITMOS, ESTILOS_JUEGO, FORMACIONES,
    c, frag, p, opciones, opcionesLista, rolNombre
  } = ctx;
"""
    nuevo_editor = (
        "function renderEditorDisposicionTactica(ctx) {\n"
        + destruct_editor
        + cuerpo_editor
        + "\n}\n\nexport { renderEditorDisposicionTactica };\n"
    )

    # ---------------------------------------------------------
    # Crear helper de alineación y banquillo.
    # ---------------------------------------------------------
    destruct_alin = """
  const {
    $, UI, el, esc, estadoJugador, pintarTodo,
    getDragJid, setDragJid,
    sincronizarOnceV3, habilitarDrag, intercambiar,
    entrarAlOnce, soltarEnCampo,
    ROL_POS, alineacion, factorPosicion, obtenerHuecosFormacion,
    JG, POS_LINEA, clamp, disponible, mediaEfectiva,
    c, frag, p, alin
  } = ctx;
"""
    cuerpo_alin = cuerpo_alin.replace(
        "dragJid = +bj.dataset.jid;",
        "setDragJid(+bj.dataset.jid);"
    )
    cuerpo_alin = cuerpo_alin.replace(
        "dragJid = null;",
        "setDragJid(null);"
    )
    cuerpo_alin = cuerpo_alin.replace(
        "if (dragJid == null) return;",
        "if (getDragJid() == null) return;"
    )
    cuerpo_alin = cuerpo_alin.replace(
        "soltarEnCampo(x, y, dragJid, onceActual);",
        "soltarEnCampo(x, y, getDragJid(), onceActual);"
    )

    if "dragJid =" in cuerpo_alin:
        error("Queda una asignación directa a dragJid en la vista extraída.")
    if "soltarEnCampo(x, y, dragJid," in cuerpo_alin:
        error("Queda una lectura antigua de dragJid al soltar.")

    nuevo_alin = (
        "function renderAlineacionYBanquillo(ctx) {\n"
        + destruct_alin
        + indent_block(cuerpo_alin, 2)
        + "\n}\n\nexport { renderAlineacionYBanquillo };\n"
    )

    # ---------------------------------------------------------
    # Validar que la extracción no ha perdido bloques esenciales.
    # ---------------------------------------------------------
    comprobaciones = (
        ("editor: drag and drop", "campoEd.ondrop", nuevo_editor),
        ("editor: guardado", "guardarTacticaPersonalizada(c, huecos)", nuevo_editor),
        ("editor: instrucciones", "Instrucciones de equipo", nuevo_editor),
        ("alineación: once", "onceActual.forEach", nuevo_alin),
        ("alineación: banquillo", "banquilloTactica", nuevo_alin),
        ("alineación: sustitución", "intercambiar(", nuevo_alin),
        ("alineación: arrastre", "setDragJid(", nuevo_alin),
        ("fachada: export", "export { vistaTactica }", nuevo_tactica),
    )
    for etiqueta, ancla, contenido in comprobaciones:
        if ancla not in contenido:
            error("Falta contenido esencial: %s" % etiqueta)

    # ---------------------------------------------------------
    # Corregir el estado compartido dragJid en ui.06.js.
    # ---------------------------------------------------------
    nuevo_ui06 = replace_once(
        textos[ui06],
        "let dragJid = null;\n",
        "let dragJid = null;\n"
        "function getDragJid() { return dragJid; }\n"
        "function setDragJid(valor) { dragJid = valor; }\n",
        "declaración dragJid"
    )
    nuevo_ui06 = replace_once(
        nuevo_ui06,
        "export { contraoferta, dragJid, formCeder, formOferta, formRenovar, "
        "hacerCesion, hacerOferta, hacerRenovar, opcionesLista, "
        "pintarRespuestaOferta, sincronizarOnceV3 };",
        "export { contraoferta, dragJid, getDragJid, setDragJid, "
        "formCeder, formOferta, formRenovar, hacerCesion, hacerOferta, "
        "hacerRenovar, opcionesLista, pintarRespuestaOferta, "
        "sincronizarOnceV3 };",
        "exportaciones dragJid"
    )

    # ---------------------------------------------------------
    # Actualizar imports de la interfaz.
    # ---------------------------------------------------------
    nuevo_ui01 = replace_once(
        textos[ui01],
        'import { vistaTactica } from "./ui.07.js";',
        'import { vistaTactica } from "./tactica.js";',
        "import tácticas en ui.01"
    )

    nuevo_ui02 = replace_once(
        textos[ui02],
        'import { abrirReplay } from "./ui.21.js";',
        'import { abrirReplay } from "./reproduccionPartido.js";',
        "import reproducción en ui.02"
    )

    nuevo_ui22 = replace_once(
        textos[ui22],
        'import { abrirReplay } from "./ui.21.js";',
        'import { abrirReplay } from "./reproduccionPartido.js";',
        "import reproducción en ui.22"
    )

    nuevo_ui21 = replace_once(
        textos[ui21],
        'import { abrirReplayCola } from "./ui.21.repro.js";',
        'import { abrirReplayCola } from "./reproduccionCola.js";',
        "import cola de reproducción"
    )
    nuevo_ui21 = nuevo_ui21.replace(
        "ui.21.repro.js", "reproduccionCola.js"
    )

    nuevo_indice = replace_once(
        textos[indice],
        'export * from "./ui.07.js";',
        'export * from "./tactica.js";\n'
        'export * from "./editorDisposicionTactica.js";\n'
        'export * from "./alineacionYBanquillo.js";',
        "exportaciones de táctica"
    )
    nuevo_indice = replace_once(
        nuevo_indice,
        'export * from "./ui.21.js";',
        'export * from "./reproduccionPartido.js";',
        "exportación reproducción"
    )
    nuevo_indice = replace_once(
        nuevo_indice,
        'export * from "./ui.21.repro.js";',
        'export * from "./reproduccionCola.js";',
        "exportación cola"
    )

    # ---------------------------------------------------------
    # Tamaños y referencias antes de escribir.
    # ---------------------------------------------------------
    nuevos = {
        tactica: nuevo_tactica,
        editor: nuevo_editor,
        alineacion: nuevo_alin,
        ui06: nuevo_ui06,
        ui01: nuevo_ui01,
        ui02: nuevo_ui02,
        ui21: nuevo_ui21,
        ui22: nuevo_ui22,
        indice: nuevo_indice,
    }

    print("===== TAMAÑOS DE LOS NUEVOS MÓDULOS =====")
    for ruta in (tactica, editor, alineacion):
        tam = len(nuevos[ruta].encode("utf-8"))
        print("%6d bytes  %s" % (tam, ruta))
        if tam > MAX_BYTES:
            error("%s supera el límite de %d bytes." % (ruta, MAX_BYTES))

    # Los nombres antiguos no deben permanecer en las referencias activas.
    referencias = {
        ui01: nuevo_ui01,
        ui02: nuevo_ui02,
        ui21: nuevo_ui21,
        ui22: nuevo_ui22,
        indice: nuevo_indice,
    }
    for ruta, contenido in referencias.items():
        if "ui.07.js" in contenido or "ui.21.js" in contenido:
            error("Queda una referencia antigua en %s" % ruta)
        if "ui.21.repro.js" in contenido:
            error("Queda una referencia antigua a la cola en %s" % ruta)

    # ---------------------------------------------------------
    # Plan completo. Solo escribir tras superar todo el preflight.
    # ---------------------------------------------------------
    print("\n===== CAMBIOS PREPARADOS =====")
    for ruta in nuevos:
        print("CREAR/ACTUALIZAR:", ruta)
    print("RENOMBRAR:", ui21, "->", BASE / "reproduccionPartido.js")
    print("RENOMBRAR:", ui21r, "->", BASE / "reproduccionCola.js")
    print("ELIMINAR:", ui07)

    if args.dry_run:
        print("\nDRY-RUN: no se ha modificado ningún archivo.")
        return 0

    # Crear primero los módulos nuevos y escribir los modificados.
    for ruta, contenido in nuevos.items():
        ruta.write_text(contenido, encoding="utf-8")

    (BASE / "reproduccionPartido.js").write_text(
        nuevo_ui21, encoding="utf-8"
    )
    (BASE / "reproduccionCola.js").write_text(
        textos[ui21r], encoding="utf-8"
    )

    # Eliminar los originales únicamente después de crear los destinos.
    ui07.unlink()
    ui21.unlink()
    ui21r.unlink()

    print("\nOK: modularización aplicada.")
    print("Los datos reales, monolitos y src/ no se han tocado.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print("ERROR:", exc)
        sys.exit(1)

