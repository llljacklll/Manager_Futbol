#!/usr/bin/env python3
# -*- coding: utf-8 -*-

# v15: cabecera de documentación
# Histórico: cambia el import del estado de arrastre en gestionAlineacionYTacticas.js de dragJid exportado a getDragJid/setDragJid.
import argparse
from pathlib import Path

ARCHIVO = Path("es/interfaz/gestionAlineacionYTacticas.js")

IMPORT_ANTIGUO = (
    'import { dragJid, sincronizarOnceV3 } '
    'from "./formulariosJugadorYOnce.js";'
)

IMPORT_NUEVO = (
    'import { getDragJid, setDragJid, sincronizarOnceV3 } '
    'from "./formulariosJugadorYOnce.js";'
)

FUNCION_ANTIGUA = '''function habilitarDrag(jug, enCampo) {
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
}'''

FUNCION_NUEVA = '''function habilitarDrag(jug, enCampo) {
  jug.draggable = true;
  jug.addEventListener("dragstart", e => {
    const jid = +jug.dataset.jid;
    setDragJid(jid);
    jug.classList.add("drag");
    e.dataTransfer.setData("text/plain", "" + jid);
    e.dataTransfer.effectAllowed = "move";
  });
  jug.addEventListener("dragend", () => jug.classList.remove("drag"));
  if (enCampo) {
    jug.ondragover = e => e.preventDefault();
    jug.ondrop = e => {
      e.preventDefault();
      e.stopPropagation();
      const jidArrastrado = getDragJid();
      if (jidArrastrado == null || +jug.dataset.jid === jidArrastrado) return;
      // ¿viene del banquillo o del campo?
      const enOnce = UI._onceVista ? UI._onceVista.includes(jidArrastrado) : true;
      if (enOnce) {
        // v3: arrastrar sobre otro jugador = INTERCAMBIAR SUS HUECOS
        if (UI._onceVista) {
          const c = clubUsuario();
          const a = UI._onceVista.indexOf(jidArrastrado);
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
        intercambiar(+jug.dataset.jid, jidArrastrado, UI._onceVista);
      }
      setDragJid(null);
    };
  }
}'''


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    if not ARCHIVO.is_file():
        raise SystemExit("ERROR: no existe " + str(ARCHIVO))

    contenido = ARCHIVO.read_text(encoding="utf-8")

    if IMPORT_NUEVO in contenido and FUNCION_NUEVA in contenido:
        if IMPORT_ANTIGUO not in contenido and FUNCION_ANTIGUA not in contenido:
            print("OK: el parche ya está aplicado.")
            return

    if contenido.count(IMPORT_ANTIGUO) != 1:
        raise SystemExit("ERROR: import antiguo ausente o duplicado.")

    if contenido.count(FUNCION_ANTIGUA) != 1:
        raise SystemExit("ERROR: función antigua ausente o duplicada.")

    nuevo = contenido.replace(IMPORT_ANTIGUO, IMPORT_NUEVO, 1)
    nuevo = nuevo.replace(FUNCION_ANTIGUA, FUNCION_NUEVA, 1)

    if "dragJid" in nuevo:
        raise SystemExit(
            "ERROR: queda alguna referencia directa a dragJid. "
            "No se modifica el archivo."
        )

    print("OK: import y función originales identificados.")
    print("OK: todas las lecturas y escrituras pasan por accesores.")
    print("OK: no quedan referencias directas a dragJid.")

    if args.dry_run:
        print("DRY-RUN: no se ha modificado ningún archivo.")
        return

    ARCHIVO.write_text(nuevo, encoding="utf-8")
    print("APLICADO:", ARCHIVO)


if __name__ == "__main__":
    main()
