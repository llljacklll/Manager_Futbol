#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Genera el juego AUTOCONTENIDO (un solo HTML) a partir de index.html + los .js de la raíz
(incluidos los datos reales). El resultado (manager-futbol-espana.html) está en .gitignore.
Uso (raíz del repo):  python3 tools/ensamblar_html.py [salida.html]
"""
import io, re, sys, os
salida = sys.argv[1] if len(sys.argv) > 1 else 'manager-futbol-espana.html'
h = io.open('index.html', encoding='utf-8').read()
def inl(m):
    ruta = m.group(1)
    if not os.path.isfile(ruta):
        print('ERROR: falta', ruta); sys.exit(1)
    js = io.open(ruta, encoding='utf-8').read()
    if '</script' in js.lower(): print('ERROR: %s contiene "</script"' % ruta); sys.exit(1)
    return '<script>\n/* ===== %s ===== */\n%s\n</script>' % (ruta, js)
h2, n = re.subn(r'<script src="([^"]+)"></script>', inl, h)
io.open(salida, 'w', encoding='utf-8').write(h2)
print('OK: %s (%d scripts incrustados, %.0f KB)' % (salida, n, len(h2.encode('utf-8')) / 1024))
