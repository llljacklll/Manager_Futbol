#!/usr/bin/env python3
# -*- coding: utf-8 -*-

# v15: cabecera de documentación
# Histórico: reescribe el listener dragstart del banquillo en alineacionYBanquillo.js a forma multilínea con jid local.
import argparse
from pathlib import Path

ARCHIVO = Path("es/interfaz/alineacionYBanquillo.js")

ORIGEN = '''bj.addEventListener("dragstart", e => { setDragJid(+bj.dataset.jid); e.dataTransfer.setData("text/plain", "" + dragJid); });'''

DESTINO = '''bj.addEventListener("dragstart", e => {
        const jid = +bj.dataset.jid;
        setDragJid(jid);
        e.dataTransfer.setData("text/plain", "" + jid);
      });'''


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    if not ARCHIVO.is_file():
        raise SystemExit("ERROR: no existe " + str(ARCHIVO))

    contenido = ARCHIVO.read_text(encoding="utf-8")

    if DESTINO in contenido and ORIGEN not in contenido:
        print("OK: el parche ya está aplicado.")
        return

    if contenido.count(ORIGEN) != 1:
        raise SystemExit(
            "ERROR: ancla ausente o duplicada. No se modifica nada."
        )

    if "dragJid" in contenido.replace(ORIGEN, ""):
        raise SystemExit(
            "ERROR: hay otras referencias a dragJid que requieren revisión."
        )

    print("OK: dependencia dragJid localizada.")
    print("OK: sustitución única validada.")

    if args.dry_run:
        print("DRY-RUN: no se ha modificado ningún archivo.")
        return

    ARCHIVO.write_text(
        contenido.replace(ORIGEN, DESTINO, 1),
        encoding="utf-8"
    )
    print("APLICADO:", ARCHIVO)


if __name__ == "__main__":
    main()
