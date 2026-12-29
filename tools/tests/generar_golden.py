# -*- coding: utf-8 -*-
"""
Genera los GOLDEN con el importador ACTUAL (versión auditada) sobre el fixture sintético.
Uso:  python3 tools/tests/generar_golden.py [--importador RUTA]
Los golden NO deben regenerarse con un importador modificado: son la referencia de «no cambia la lógica».
"""
import io
import os
import shutil
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import crear_fixture
import runner

AUDITADO = os.path.join(AQUI, 'referencia', 'importar_transfermarkt.auditado.py')
CASOS = [  # nombre, args, crlf
    ('defecto', [], False),
    ('posicion_curada', ['--posicion-curada'], False),
    ('crlf_caracterizacion', [], True),   # documenta el comportamiento ACTUAL con data_real.js en CRLF
]


def main():
    importador = AUDITADO
    if '--importador' in sys.argv: importador = sys.argv[sys.argv.index('--importador') + 1]
    destino = os.path.join(AQUI, 'golden')
    tmp = tempfile.mkdtemp(prefix='imp_fx_')
    fx = crear_fixture.crear(tmp)
    lineas = []
    for nombre, args, crlf in CASOS:
        trabajo = runner.preparar_trabajo(fx['base'], crlf)
        rc, out, err, salidas = runner.ejecutar(importador, fx['entrada'], trabajo, args)
        if rc != 0:
            sys.exit('El importador falló en el caso %s (rc=%s)\n%s' % (nombre, rc, err))
        d = os.path.join(destino, nombre)
        if os.path.isdir(d): shutil.rmtree(d)
        os.makedirs(d)
        for n, datos in salidas.items():
            with open(os.path.join(d, n), 'wb') as f: f.write(datos)
            lineas.append('%s  %s/%s' % (runner.sha256_bytes(datos), nombre, n))
        with io.open(os.path.join(d, 'stdout.informativo.txt'), 'w', encoding='utf-8') as f: f.write(out)
        runner.limpiar(trabajo)
        print('golden %-22s OK (%d ficheros)' % (nombre, len(salidas)))
    with io.open(os.path.join(destino, 'MANIFEST.sha256'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(sorted(lineas)) + '\n')
    runner.limpiar(tmp)
    print('importador usado: %s  sha256=%s' % (importador, runner.sha256_fichero(importador)))


if __name__ == '__main__':
    main()
