#!/usr/bin/env python3
# Python 3.6+
# v15: cabecera de documentación
# Histórico: elimina símbolos importados sin usar en los módulos de fichajes/, mundo/ e interfaz/ (tabla archivo→símbolos).
import argparse
import re
import sys
from pathlib import Path

BASE = Path("es")

# archivo: (símbolos esperados, símbolos que deben quedar)
CAMBIOS = {
    "fichajes/contratosYOfertasCesion.js": (("contraoferta", "el"), ()),
    "fichajes/negociacionClubVendedor.js": (("contraoferta", "el"), ()),
    "mundo/conversacionesYEntrenadores.js": (("el",), ()),
    "prensa/coberturaPostpartido.js": (("el",), ()),
    "prensa/noticiasYFichajes.js": (("el",), ()),
    "prensa/prensaDiariaYRespuestas.js": (("el",), ()),
    "prensa/ruedasDePrensa.js": (("el", "mejorar"), ()),
    "rumores/evolucionYEfectos.js": (("el",), ()),
    "rumores/generacionRumores.js": (("el",), ()),
    "rumores/respuestasYFiltraciones.js": (("contraoferta", "el"), ()),
    "temporada/cicloDiario.js": (("el",), ()),
    "temporada/confianzaDirectiva.js": (("el",), ()),
    "temporada/entrenamientoYCesiones.js": (("el",), ()),
    "temporada/finTemporada.js": (("el",), ()),
    "temporada/gestionCantera.js": (("el",), ()),
    "temporada/inicioPartidaYTemporada.js": (("el",), ()),
    "temporada/instalacionesYMercado.js": (("el",), ()),
    "temporada/movimientosFiliales.js": (("el",), ()),
    "temporada/objetivosPremiosYDirectiva.js": (("el",), ()),
    "temporada/ofertasCesionesYOjeadores.js": (("UI", "el"), ("UI",)),
    "temporada/traspasos.js": (("el",), ()),
    "temporada/validacionYAdaptacion.js": (("el",), ()),
}

ORIGEN = re.compile(
    r'^(\s*)import\s*\{\s*([^}]+?)\s*\}\s*'
    r'from\s*["\']\.\./interfaz/index\.js["\'];[ \t]*$'
)

def simbolos(texto):
    return tuple(x.strip() for x in texto.split(","))

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    preparados = []
    errores = []

    for relativo, (esperados, finales) in CAMBIOS.items():
        ruta = BASE / relativo
        if not ruta.is_file():
            errores.append("{}: no existe".format(ruta))
            continue

        contenido = ruta.read_text(encoding="utf-8")
        lineas = contenido.splitlines(True)
        candidatas = []

        for i, linea in enumerate(lineas):
            m = ORIGEN.match(linea.rstrip("\r\n"))
            if m:
                candidatas.append((i, m, linea))

        if len(candidatas) != 1:
            # Estado ya parcheado: se admite solo si no queda el import
            # antiguo y existe exactamente el import final esperado.
            if len(candidatas) == 0 and finales:
                final_re = re.compile(
                    r'^\s*import\s*\{\s*' +
                    r'\s*,\s*'.join(re.escape(x) for x in finales) +
                    r'\s*\}\s*from\s*["\']\.\./interfaz/index\.js["\'];\s*$',
                    re.M
                )
                if len(final_re.findall(contenido)) == 1:
                    preparados.append((ruta, contenido, contenido, "ya aplicado"))
                    continue
            errores.append("{}: import esperado ausente o duplicado".format(ruta))
            continue

        i, m, linea = candidatas[0]
        actuales = simbolos(m.group(2))

        if actuales != esperados:
            errores.append(
                "{}: símbolos inesperados {} (esperados {})".format(
                    ruta, actuales, esperados
                )
            )
            continue

        nueva = ""
        if finales:
            nueva = '{}import {{ {} }} from "../interfaz/index.js";{}'.format(
                m.group(1), ", ".join(finales),
                "\r\n" if linea.endswith("\r\n") else "\n"
            )

        nuevas_lineas = list(lineas)
        nuevas_lineas[i] = nueva
        nuevo_contenido = "".join(nuevas_lineas)
        preparados.append((ruta, contenido, nuevo_contenido, "parche"))

    if errores:
        print("ABORTADO: no se ha modificado ningún archivo.")
        for error in errores:
            print(" - " + error)
        return 1

    print("===== PLAN DE CAMBIOS =====")
    for ruta, anterior, nuevo, estado in preparados:
        print("{}: {}".format(ruta, estado))
    print("Módulos comprobados: {}".format(len(preparados)))

    if args.dry_run:
        print("DRY-RUN: no se ha escrito ningún archivo.")
        return 0

    for ruta, anterior, nuevo, estado in preparados:
        if estado == "parche":
            ruta.write_text(nuevo, encoding="utf-8")

    print("OK: imports innecesarios retirados.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
