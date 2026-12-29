# -*- coding: utf-8 -*-
"""
Comprueba que TU copia de tools/importar_transfermarkt.py coincide con la versión AUDITADA
(285 líneas, sha256 fa1190be...). Si no coincide, muestra las diferencias línea a línea.
Uso (desde la raíz del repo):  python3 tools/tests/verificar_version_importador.py [RUTA_AL_IMPORTADOR]
Código de salida: 0 coincide · 1 no coincide · 2 no se encuentra el fichero.   Python 3.6.
"""
import difflib
import hashlib
import io
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
REFERENCIA = os.path.join(AQUI, 'referencia', 'importar_transfermarkt.auditado.py')
SHA_AUDITADO = 'fa1190be43e7cbbbdd8a1849284505286823d47d9318a8adc5a1d1e3c92e3c8d'
LINEAS_AUDITADO = 285


def leer_bytes(r):
    with open(r, 'rb') as f: return f.read()


def main():
    local = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, '..', 'importar_transfermarkt.py')
    if not os.path.isfile(local):
        print('No encuentro %s' % local); return 2
    b = leer_bytes(local)
    sha = hashlib.sha256(b).hexdigest()
    n = b.count(b'\n') + (0 if b.endswith(b'\n') or not b else 1)
    print('Fichero      : %s' % os.path.abspath(local))
    print('Líneas       : %d  (auditado: %d)' % (n, LINEAS_AUDITADO))
    print('sha256       : %s' % sha)
    print('sha256 audit.: %s' % SHA_AUDITADO)
    if sha == SHA_AUDITADO:
        print('\nCOINCIDE con la versión auditada.'); return 0
    print('\nNO COINCIDE con la versión auditada. Diferencias (- auditada, + tu copia):\n')
    ref = io.open(REFERENCIA, encoding='utf-8', newline='').read().splitlines(True)
    loc = io.open(local, encoding='utf-8', errors='replace', newline='').read().splitlines(True)
    diff = list(difflib.unified_diff(ref, loc, 'auditada', 'local', n=2))
    if not diff: print('(el contenido de texto es igual: la diferencia es de saltos de línea o codificación)')
    for linea in diff[:400]: sys.stdout.write(linea if linea.endswith('\n') else linea + '\n')
    if len(diff) > 400: print('... (%d líneas de diferencia más)' % (len(diff) - 400))
    return 1


if __name__ == '__main__':
    sys.exit(main())
