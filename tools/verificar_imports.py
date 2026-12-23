#!/usr/bin/env python3
"""F1 verificación post-switch: sintaxis + resolución completa de imports.

# v15: cabecera de documentación
# Auditoría complementaria de es/: valida con node --check y resuelve cada símbolo importado contra los exports reales de su destino (con alias y barrels).
Soporta import { X as Y }, export { X as Y } y export * from.
Recorre TODO es/ y comprueba que cada símbolo importado existe en su destino.
"""
import os, re, subprocess, sys

RAIZ = os.getcwd()  # ejecutar desde la raíz del repo
ES = os.path.join(RAIZ, "es")

PAT_IMPORT = re.compile(r'import\s*\{([^}]+)\}\s*from\s*"([^"]+)"')
PAT_EXPORT_FROM = re.compile(r'export\s*\{([^}]+)\}\s*from\s*"([^"]+)"')

def simbolos_importados(txt):
    """'A, B as C, "L1" as D' -> pares (nombre_exportado, nombre_local)"""
    out = []
    for s in txt.split(","):
        s = s.strip()
        if not s: continue
        if " as " in s:
            a, b = s.rsplit(" as ", 1)
            out.append((a.strip().strip('"'), b.strip()))
        else:
            out.append((s.strip('"'), s.strip('"')))
    return out

ficheros = []
for root, dirs, files in os.walk(ES):
    for f in files:
        if f.endswith(".js"):
            ficheros.append(os.path.join(root, f))

def exports_de(fp):
    src = open(fp, encoding="utf-8").read()
    out = set()
    for m in re.finditer(r'^export \{([^}]+)\}', src, re.M):
        for orig, _ in simbolos_importados(m.group(1)):
            out.add(orig)  # nombres string quedan sin comillas
    for m in re.finditer(r'^export (?:function|const|let) (\w+)', src, re.M):
        out.add(m.group(1))
    return out

exports_mod = {fp: exports_de(fp) for fp in ficheros}

def exporta_barrel(barrel_fp, simbolo, visto=None):
    visto = visto or set()
    rp = os.path.normpath(barrel_fp)
    if rp in visto: return False
    visto.add(rp)
    if not os.path.exists(rp): return False
    src = open(rp, encoding="utf-8").read()
    for m in re.finditer(r'^export \{([^}]+)\}', src, re.M):
        for orig, _ in simbolos_importados(m.group(1)):
            if orig == simbolo: return True
    if re.search(r'^export (?:function|const|let) ' + re.escape(simbolo) + r'\b', src, re.M): return True
    for m in re.finditer(r'^export \* from "([^"]+)"', src, re.M):
        dest = os.path.normpath(os.path.join(os.path.dirname(rp), m.group(1)))
        if exporta_barrel(dest, simbolo, visto): return True
    return False

errores = []
for fp in ficheros:
    rel = os.path.relpath(fp, RAIZ)
    # stdout/stderr PIPE + universal_newlines: compatible Python 3.6+ (capture_output/text=True requieren 3.7)
    r = subprocess.run(["node", "--check", fp], stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
    if r.returncode != 0:
        errores.append(f"SINTAXIS {rel}: {r.stderr[:150]}")
        continue
    src = open(fp, encoding="utf-8").read()
    for pat, es_export in ((PAT_IMPORT, False), (PAT_EXPORT_FROM, True)):
        for m in pat.finditer(src):
            ruta = m.group(2)
            dest = os.path.normpath(os.path.join(os.path.dirname(fp), ruta))
            if not os.path.exists(dest):
                errores.append(f"RUTA {rel}: '{ruta}' NO EXISTE")
                continue
            for orig, _ in simbolos_importados(m.group(1)):
                if dest.endswith("index.js"):
                    if not exporta_barrel(dest, orig):
                        errores.append(f"SÍMBOLO {rel}: '{orig}' no exportado por {ruta}")
                elif orig not in exports_mod.get(dest, set()):
                    errores.append(f"SÍMBOLO {rel}: '{orig}' no exportado por {ruta}")

if errores:
    print(f"ERRORES ({len(errores)}):")
    for e in errores[:40]:
        print(" ", e)
    sys.exit(1)
print(f"VERIFICACIÓN OK: {len(ficheros)} ficheros es/ — sintaxis + resolución de imports sin errores")
