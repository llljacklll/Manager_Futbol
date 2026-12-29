#!/usr/bin/env python3
# Backup verificable del estado previo a una actualización de datos.
# Compatible con Python 3.6. No modifica los archivos del repositorio.

from __future__ import print_function

import os
import sys
import json
import tarfile
import hashlib
import datetime

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DESTINO = os.path.expanduser('~/Manager_Futbol_backups')

OBLIGATORIOS = [
    'data_real.js',
    'plantillas27.js',
    'plantillas_r1r2.js',
    'libres_reales.js',
    'engine.js',
    'es',
    'src',
]

OPCIONALES = [
    'manager-futbol-espana.html',
]


def sha256(ruta):
    h = hashlib.sha256()
    with open(ruta, 'rb') as f:
        while True:
            bloque = f.read(1024 * 1024)
            if not bloque:
                break
            h.update(bloque)
    return h.hexdigest()


def verificar(ruta):
    manifiesto = os.path.join(ruta, 'manifest.json')
    archivo = os.path.join(ruta, 'estado.tar.gz')

    if not os.path.isfile(manifiesto) or not os.path.isfile(archivo):
        raise RuntimeError('Faltan archivos de la copia de seguridad')

    with open(manifiesto, 'r') as f:
        datos = json.load(f)

    if sha256(archivo) != datos.get('sha256'):
        raise RuntimeError('La huella SHA-256 no coincide')

    permitidos = set(OBLIGATORIOS + OPCIONALES)

    with tarfile.open(archivo, 'r:gz') as tar:
        miembros = tar.getmembers()
        raices = set()

        for miembro in miembros:
            nombre = miembro.name
            partes = nombre.split('/')

            if nombre.startswith('/') or '..' in partes:
                raise RuntimeError('Ruta insegura en el archivo: ' + nombre)

            if partes[0] not in permitidos:
                raise RuntimeError('Contenido inesperado: ' + nombre)

            raices.add(partes[0])

        faltan = set(OBLIGATORIOS) - raices
        if faltan:
            raise RuntimeError(
                'Faltan destinos obligatorios: ' + ', '.join(sorted(faltan))
            )

    if sorted(raices) != sorted(datos.get('destinos', [])):
        raise RuntimeError('El inventario no coincide con el manifiesto')

    print('VERIFICACIÓN CORRECTA')
    print('Archivo:', archivo)
    print('SHA-256:', datos['sha256'])
    print('Destinos:', ', '.join(sorted(raices)))
    print('Miembros:', len(miembros))
    return True


def crear():
    if not os.path.isdir(RAIZ):
        raise RuntimeError('No se encuentra la raíz del repositorio')

    destinos = list(OBLIGATORIOS)

    for nombre in OBLIGATORIOS:
        ruta = os.path.join(RAIZ, nombre)
        if not os.path.exists(ruta):
            raise RuntimeError('Falta el destino obligatorio: ' + nombre)

    for nombre in OPCIONALES:
        if os.path.exists(os.path.join(RAIZ, nombre)):
            destinos.append(nombre)

    if not os.path.isdir(DESTINO):
        os.makedirs(DESTINO)

    marca = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    base = 'actualizacion-' + marca + '-' + str(os.getpid())
    carpeta = os.path.join(DESTINO, base)

    sufijo = 0
    while os.path.exists(carpeta):
        sufijo += 1
        carpeta = os.path.join(DESTINO, base + '-' + str(sufijo))

    os.makedirs(carpeta)
    archivo = os.path.join(carpeta, 'estado.tar.gz')

    print('Creando copia de seguridad...')
    print('Repositorio:', RAIZ)
    print('Destino:', carpeta)

    try:
        with tarfile.open(archivo, 'w:gz') as tar:
            for nombre in destinos:
                print('  Incluyendo:', nombre)
                tar.add(
                    os.path.join(RAIZ, nombre),
                    arcname=nombre,
                    recursive=True
                )

        datos = {
            'fecha': datetime.datetime.now().isoformat(),
            'repositorio': RAIZ,
            'destinos': sorted(destinos),
            'sha256': sha256(archivo),
            'tamano': os.path.getsize(archivo),
        }

        with open(os.path.join(carpeta, 'manifest.json'), 'w') as f:
            json.dump(datos, f, indent=2, sort_keys=True)
            f.write('\n')

        verificar(carpeta)

    except Exception:
        print(
            'ERROR: la copia no se considera válida. '
            'Se conserva la carpeta para inspección.',
            file=sys.stderr
        )
        raise

    print('Copia creada y verificada correctamente.')
    print('Ubicación:', carpeta)


if __name__ == '__main__':
    if len(sys.argv) != 2 or sys.argv[1] != 'crear':
        print('Uso: python3 tools/backup_actualizacion.py crear')
        sys.exit(2)

    try:
        crear()
    except Exception as exc:
        print('ERROR:', str(exc), file=sys.stderr)
        sys.exit(1)
