#!/usr/bin/env python3
# Restauración aislada y segura. Nunca sobrescribe destinos existentes.
from __future__ import print_function

import os
import sys
import json
import tarfile
import hashlib
import tempfile
import shutil
import argparse

RAIZ = os.path.realpath(os.path.join(os.path.dirname(__file__), '..'))
BACKUPS = os.path.realpath(os.path.expanduser('~/Manager_Futbol_backups'))

OBLIGATORIOS = set([
    'data_real.js', 'plantillas27.js', 'plantillas_r1r2.js',
    'libres_reales.js', 'engine.js', 'es', 'src'
])
OPCIONALES = set(['manager-futbol-espana.html'])
PERMITIDOS = OBLIGATORIOS | OPCIONALES


def sha256(ruta):
    h = hashlib.sha256()
    with open(ruta, 'rb') as f:
        while True:
            bloque = f.read(1024 * 1024)
            if not bloque:
                break
            h.update(bloque)
    return h.hexdigest()


def dentro(ruta, base):
    try:
        return os.path.commonpath([ruta, base]) == base
    except ValueError:
        return False



def extraer_seguro(tar, miembros, temporal):
    base = os.path.realpath(temporal)

    for miembro in miembros:
        partes = miembro.name.rstrip('/').split('/')
        destino = os.path.realpath(os.path.join(base, *partes))

        if not dentro(destino, base) or destino == base:
            raise RuntimeError('Destino de extracción inseguro: ' + miembro.name)

        if miembro.isdir():
            if os.path.exists(destino) and not os.path.isdir(destino):
                raise RuntimeError('Conflicto de directorio: ' + miembro.name)
            if not os.path.isdir(destino):
                os.makedirs(destino)
            continue

        padre = os.path.dirname(destino)
        if not os.path.isdir(padre):
            os.makedirs(padre)

        if os.path.lexists(destino):
            raise RuntimeError('El archivo ya existe: ' + miembro.name)

        origen = tar.extractfile(miembro)
        if origen is None:
            raise RuntimeError('No se puede leer: ' + miembro.name)

        try:
            with origen:
                with open(destino, 'xb') as salida:
                    shutil.copyfileobj(origen, salida)
        except Exception:
            if os.path.exists(destino):
                os.unlink(destino)
            raise


def validar_backup(carpeta):
    carpeta = os.path.realpath(carpeta)
    archivo = os.path.join(carpeta, 'estado.tar.gz')
    manifiesto = os.path.join(carpeta, 'manifest.json')

    if not dentro(carpeta, BACKUPS) or carpeta == BACKUPS:
        raise RuntimeError('La copia debe estar dentro de Manager_Futbol_backups')

    if not os.path.isfile(archivo) or not os.path.isfile(manifiesto):
        raise RuntimeError('Falta el TAR o su manifiesto')

    with open(manifiesto, 'r') as f:
        datos = json.load(f)

    if sha256(archivo) != datos.get('sha256'):
        raise RuntimeError('SHA-256 incorrecto')

    if os.path.getsize(archivo) != datos.get('tamano'):
        raise RuntimeError('El tamaño del TAR no coincide')

    destinos = set(datos.get('destinos', []))
    if not OBLIGATORIOS.issubset(destinos):
        raise RuntimeError('El manifiesto no contiene todos los destinos obligatorios')

    if not destinos.issubset(PERMITIDOS):
        raise RuntimeError('El manifiesto contiene destinos no autorizados')

    vistos = set()
    raices = set()

    with tarfile.open(archivo, 'r:gz') as tar:
        miembros = tar.getmembers()

        for m in miembros:
            nombre = m.name

            if not nombre or nombre.startswith('/') or '\\' in nombre:
                raise RuntimeError('Ruta insegura: ' + repr(nombre))

            limpio = nombre.rstrip('/')
            partes = limpio.split('/')

            if not limpio or any(p in ('', '.', '..') for p in partes):
                raise RuntimeError('Ruta no permitida: ' + repr(nombre))

            if ':' in partes[0]:
                raise RuntimeError('Prefijo de ruta no permitido: ' + nombre)

            if partes[0] not in PERMITIDOS:
                raise RuntimeError('Destino no autorizado: ' + nombre)

            if not (m.isfile() or m.isdir()):
                raise RuntimeError('Tipo de entrada no permitido: ' + nombre)

            if len(partes) == 1:
                if partes[0] in ('es', 'src') and not m.isdir():
                    raise RuntimeError('La raíz debe ser un directorio: ' + nombre)
                if partes[0] not in ('es', 'src') and not m.isfile():
                    raise RuntimeError('La raíz debe ser un archivo: ' + nombre)

            if ':' in nombre:
                raise RuntimeError('Dos puntos no permitidos en ruta: ' + nombre)

            if limpio in vistos:
                raise RuntimeError('Entrada duplicada: ' + limpio)

            vistos.add(limpio)
            raices.add(partes[0])

        if raices != destinos:
            raise RuntimeError('El contenido no coincide con el manifiesto')

        if not OBLIGATORIOS.issubset(raices):
            raise RuntimeError('Faltan destinos obligatorios en el TAR')

    return archivo, miembros, destinos


def restaurar(carpeta, destino):
    archivo, miembros, destinos = validar_backup(carpeta)

    destino = os.path.abspath(os.path.expanduser(destino))
    padre = os.path.realpath(os.path.dirname(destino))

    if not os.path.isdir(padre):
        raise RuntimeError('El directorio padre no existe')

    if os.path.lexists(destino):
        raise RuntimeError('El destino ya existe; no se sobrescribirá')

    if dentro(os.path.realpath(destino), RAIZ) or dentro(RAIZ, os.path.realpath(destino)):
        raise RuntimeError('El destino no puede estar dentro ni contener el repositorio')

    if dentro(os.path.realpath(destino), BACKUPS) or dentro(BACKUPS, os.path.realpath(destino)):
        raise RuntimeError('El destino no puede estar dentro ni contener las copias')

    temporal = tempfile.mkdtemp(prefix='.restauracion-mf-', dir=padre)

    try:
        print('Extrayendo {} entradas en zona temporal...'.format(len(miembros)))

        with tarfile.open(archivo, 'r:gz') as tar:
            extraer_seguro(tar, miembros, temporal)

        encontrados = set(os.listdir(temporal))
        if encontrados != destinos:
            raise RuntimeError('La extracción no contiene los destinos esperados')

        for nombre in OBLIGATORIOS:
            if not os.path.exists(os.path.join(temporal, nombre)):
                raise RuntimeError('Falta tras extraer: ' + nombre)

        # Publicación como carpeta nueva: nunca reemplaza contenido existente.
        os.rename(temporal, destino)
        temporal = None

        print('RESTAURACIÓN AISLADA CORRECTA')
        print('Destino:', destino)
        print('Entradas:', len(miembros))
        print('Raíces:', ', '.join(sorted(destinos)))

    finally:
        if temporal and os.path.isdir(temporal):
            shutil.rmtree(temporal)


def main():
    parser = argparse.ArgumentParser(
        description='Reconstruye un backup en una carpeta nueva y aislada.'
    )
    parser.add_argument('--backup', required=True)
    parser.add_argument('--destino', required=True)
    args = parser.parse_args()

    try:
        restaurar(args.backup, args.destino)
    except Exception as exc:
        print('ERROR:', str(exc), file=sys.stderr)
        return 1

    return 0


if __name__ == '__main__':
    sys.exit(main())
