# -*- coding: utf-8 -*-
"""
FASE 0 — pruebas de caracterización del importador sobre el fixture SINTÉTICO.
No toca datos reales: todo ocurre en directorios temporales.
Uso:  python3 tools/tests/test_fase0_golden.py            (importador = tools/importar_transfermarkt.py)
      IMPORTADOR=ruta python3 tools/tests/test_fase0_golden.py   (probar otra versión contra los MISMOS golden)
Python 3.6.
"""
import io
import json
import os
import re
import stat
import sys
import unittest

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import crear_fixture
import runner

IMPORTADOR = os.environ.get('IMPORTADOR') or os.path.join(AQUI, '..', 'importar_transfermarkt.py')
SHA_AUDITADO = 'fa1190be43e7cbbbdd8a1849284505286823d47d9318a8adc5a1d1e3c92e3c8d'
GOLDEN = os.path.join(AQUI, 'golden')
CASOS = {'defecto': [], 'posicion_curada': ['--posicion-curada'], 'crlf_caracterizacion': []}


def primera_diferencia(a, b):
    la, lb = a.decode('utf-8', 'replace').split('\n'), b.decode('utf-8', 'replace').split('\n')
    for i, (x, y) in enumerate(zip(la, lb)):
        if x != y: return 'línea %d:\n  golden : %r\n  obtenido: %r' % (i + 1, x[:160], y[:160])
    return 'longitudes distintas: golden %d líneas, obtenido %d' % (len(la), len(lb))


class Fase0(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = __import__('tempfile').mkdtemp(prefix='imp_fx_')
        cls.fx = crear_fixture.crear(cls.tmp)
        cls.res = {}
        for nombre, args in CASOS.items():
            trabajo = runner.preparar_trabajo(cls.fx['base'], crlf=(nombre == 'crlf_caracterizacion'))
            cls.res[nombre] = runner.ejecutar(IMPORTADOR, cls.fx['entrada'], trabajo, args)
            runner.limpiar(trabajo)

    @classmethod
    def tearDownClass(cls): runner.limpiar(cls.tmp)

    @unittest.skipIf(os.environ.get('SALTAR_VERSION') == '1', 'SALTAR_VERSION=1: probando otra versión contra los golden')
    def test_00_version_auditada(self):
        sha = runner.sha256_fichero(IMPORTADOR)
        self.assertEqual(sha, SHA_AUDITADO, 'El importador probado NO es la versión auditada (usa verificar_version_importador.py).')

    def test_01_golden_integros(self):
        esperado = {}
        with io.open(os.path.join(GOLDEN, 'MANIFEST.sha256'), encoding='utf-8') as f:
            for linea in f:
                if linea.strip():
                    h, ruta = linea.strip().split('  ', 1); esperado[ruta] = h
        self.assertEqual(len(esperado), 9)
        for ruta, h in esperado.items():
            self.assertEqual(runner.sha256_fichero(os.path.join(GOLDEN, ruta)), h, 'golden alterado: ' + ruta)

    def _comparar(self, caso):
        rc, out, err, salidas = self.res[caso]
        self.assertEqual(rc, 0, err)
        for n in runner.SALIDAS:
            with open(os.path.join(GOLDEN, caso, n), 'rb') as f: g = f.read()
            self.assertEqual(salidas[n], g, '%s/%s difiere del golden → %s' % (caso, n, primera_diferencia(g, salidas[n])))

    def test_02_golden_defecto(self): self._comparar('defecto')
    def test_03_golden_posicion_curada(self): self._comparar('posicion_curada')
    def test_04_golden_crlf_caracterizacion(self): self._comparar('crlf_caracterizacion')

    def test_05_crlf_hoy_se_convierte_a_lf(self):
        """Caracterización del comportamiento ACTUAL (a corregir en la Fase 3, con aprobación)."""
        self.assertNotIn(b'\r', self.res['crlf_caracterizacion'][3]['data_real.js'])

    def test_06_determinismo(self):
        for _ in range(2):
            trabajo = runner.preparar_trabajo(self.fx['base'])
            rc, out, err, salidas = runner.ejecutar(IMPORTADOR, self.fx['entrada'], trabajo)
            self.assertEqual(salidas, self.res['defecto'][3]); runner.limpiar(trabajo)

    def test_07_dry_run_no_escribe(self):
        trabajo = runner.preparar_trabajo(self.fx['base'])
        antes = runner.instantanea(trabajo)
        p = __import__('subprocess').Popen([sys.executable, os.path.abspath(IMPORTADOR), self.fx['entrada'], '--dry-run'],
                                           cwd=trabajo, stdout=__import__('subprocess').PIPE, stderr=__import__('subprocess').PIPE)
        out, err = p.communicate()
        self.assertEqual(p.returncode, 0, err)
        self.assertEqual(runner.instantanea(trabajo), antes, 'dry-run modificó el directorio de trabajo')
        runner.limpiar(trabajo)

    @unittest.skipIf(hasattr(os, 'geteuid') and os.geteuid() == 0, 'root ignora los permisos de solo lectura')
    def test_08_dry_run_directorio_solo_lectura(self):
        trabajo = runner.preparar_trabajo(self.fx['base'])
        os.chmod(trabajo, stat.S_IRUSR | stat.S_IXUSR)
        try:
            p = __import__('subprocess').Popen([sys.executable, os.path.abspath(IMPORTADOR), self.fx['entrada'], '--dry-run'],
                                               cwd=trabajo, stdout=__import__('subprocess').PIPE, stderr=__import__('subprocess').PIPE)
            out, err = p.communicate()
            self.assertEqual(p.returncode, 0, err)
        finally:
            os.chmod(trabajo, stat.S_IRWXU); runner.limpiar(trabajo)

    def test_09_cobertura_del_fixture(self):
        """El fixture ejercita las rutas que importan (si no, los golden no probarían nada)."""
        rc, out, err, s = self.res['defecto']
        dr = s['data_real.js'].decode('utf-8')
        def bloque(cte): return re.search(r'const %s = \[(.*?)\n\];' % cte, dr, re.S).group(1)
        self.assertIn('"UD Ourense"', bloque('PRIMERA_RFEF_G1'))      # movimiento 1
        self.assertIn('"CE Europa"', bloque('PRIMERA_RFEF_G2'))       # movimiento 2
        self.assertNotIn('"UD Ourense"', bloque('PRIMERA_RFEF_G2'))
        p27 = s['plantillas27.js'].decode('utf-8'); r12 = s['plantillas_r1r2.js'].decode('utf-8')
        self.assertIn('Jugador Atlètic 01', re.search(r'const PLANTILLA_BARCA_ATLETIC = \[(.*?)\n\];', p27, re.S).group(1))
        self.assertIn('"RC Deportivo"', p27)                          # alias
        self.assertEqual((p27 + r12).count('"id":"9001"'), 2)         # doble inscripción
        self.assertIn('"ns":["', p27)                                 # varias nacionalidades
        def media_de(nombre):
            return re.search(r'\["%s",\d+,"[A-Z]+",(\d+),' % nombre, p27).group(1)
        self.assertEqual(media_de('Jugador Alfa 07'), '74')           # media afinada dentro de rango: se conserva tal cual
        self.assertEqual(media_de('Jugador Alfa 01'), '68')           # caracterización: afinada 60 → se recorta al piso de 1ª (68)
        self.assertEqual(media_de('Jugador Alfa 03'), '93')           # caracterización: afinada 95 → se recorta al techo de 1ª (93)
        self.assertNotIn('Veterano Antiguo', p27)                     # jugador que ya no está en TM
        self.assertNotIn('Cedido Antiguo', p27)
        self.assertRegex(out, r'valor estimado \(TM sin dato\): [1-9]')
        self.assertIn("Clubes movidos de grupo", out)


if __name__ == '__main__':
    unittest.main(verbosity=2)
