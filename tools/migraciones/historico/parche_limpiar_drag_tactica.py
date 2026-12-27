#!/usr/bin/env python3
# v15: cabecera de documentación
# Histórico: quita dragJid del import y del estado en tactica.js tras pasar a accesores get/set.
from pathlib import Path
import sys

ruta = Path("es/interfaz/tactica.js")
original = ruta.read_text(encoding="utf-8")

import_viejo = 'import { dragJid, getDragJid, setDragJid, opcionesLista, sincronizarOnceV3 } from "./formulariosJugadorYOnce.js";'
import_nuevo = 'import { getDragJid, setDragJid, opcionesLista, sincronizarOnceV3 } from "./formulariosJugadorYOnce.js";'
campo_viejo = '    dragJid, opcionesLista, sincronizarOnceV3,'
campo_nuevo = '    opcionesLista, sincronizarOnceV3,'

if original.count(import_viejo) != 1:
    raise SystemExit("ERROR: el import original no aparece exactamente una vez.")
if original.count(campo_viejo) != 1:
    raise SystemExit("ERROR: el campo del contexto no aparece exactamente una vez.")

nuevo = original.replace(import_viejo, import_nuevo).replace(campo_viejo, campo_nuevo)

if "dragJid" in nuevo:
    raise SystemExit("ERROR: aún quedan referencias a dragJid en tactica.js.")

if "--dry-run" in sys.argv:
    print("OK: import y campo del contexto identificados.")
    print("OK: getDragJid y setDragJid se conservan.")
    print("DRY-RUN: no se ha modificado ningún archivo.")
else:
    ruta.write_text(nuevo, encoding="utf-8")
    print("APLICADO:", ruta)
