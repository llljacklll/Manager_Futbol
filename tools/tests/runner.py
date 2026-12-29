# -*- coding: utf-8 -*-
"""Ejecuta un importador (cualquier versión) sobre una COPIA del fixture, nunca sobre datos reales."""
import hashlib
import io
import os
import shutil
import subprocess
import sys
import tempfile

SALIDAS = ('plantillas27.js', 'plantillas_r1r2.js', 'data_real.js')
ENTRADAS_BASE = ('data_real.js', 'plantillas27.js', 'plantillas_r1r2.js', 'libres_reales.js')


def sha256_bytes(b): return hashlib.sha256(b).hexdigest()


def sha256_fichero(ruta):
    h = hashlib.sha256()
    with open(ruta, 'rb') as f:
        for bloque in iter(lambda: f.read(65536), b''): h.update(bloque)
    return h.hexdigest()


def preparar_trabajo(base, crlf=False):
    """Copia los 4 ficheros base a un directorio temporal nuevo y devuelve su ruta."""
    trabajo = tempfile.mkdtemp(prefix='imp_trabajo_')
    for nombre in ENTRADAS_BASE:
        with open(os.path.join(base, nombre), 'rb') as f: datos = f.read()
        if crlf and nombre == 'data_real.js': datos = datos.replace(b'\n', b'\r\n')
        with open(os.path.join(trabajo, nombre), 'wb') as f: f.write(datos)
    return trabajo


def ejecutar(importador, entrada, trabajo, args=()):
    """Devuelve (rc, stdout, stderr, {fichero: bytes}). El importador se ejecuta con cwd=trabajo."""
    p = subprocess.Popen([sys.executable, os.path.abspath(importador), entrada] + list(args), cwd=trabajo,
                         stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    out, err = p.communicate()
    salidas = {}
    for n in SALIDAS:
        with open(os.path.join(trabajo, n), 'rb') as f: salidas[n] = f.read()
    return p.returncode, out.decode('utf-8', 'replace'), err.decode('utf-8', 'replace'), salidas


def instantanea(directorio):
    """Huella completa de un árbol: ruta -> (tamaño, mtime_ns, sha256). Detecta cualquier escritura."""
    res = {}
    for dp, dn, fn in os.walk(directorio):
        for nombre in fn + dn:
            ruta = os.path.join(dp, nombre)
            st = os.stat(ruta)
            res[os.path.relpath(ruta, directorio)] = (st.st_size, st.st_mtime_ns,
                                                       sha256_fichero(ruta) if os.path.isfile(ruta) else 'dir')
    return res


def limpiar(*rutas):
    for r in rutas: shutil.rmtree(r, ignore_errors=True)
