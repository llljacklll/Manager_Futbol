#!/usr/bin/env python3
# Coordinador de operaciones de actualización. Python 3.6+
from __future__ import print_function

import os
import sys
import json
import time
import shutil
import argparse
import subprocess
import tempfile
import uuid

RAIZ = os.path.realpath(os.path.join(os.path.dirname(__file__), '..'))
CONTROL = os.path.expanduser('~/Manager_Futbol_backups/control')
LOCK = os.path.join(CONTROL, 'actualizacion.lock')
ESTADO = os.path.join(LOCK, 'estado.json')
ULTIMO = os.path.join(CONTROL, 'ultima_operacion.json')


def escribir_atomico(ruta, datos):
    padre = os.path.dirname(ruta)
    fd, temporal = tempfile.mkstemp(prefix='.estado-', dir=padre)
    try:
        with os.fdopen(fd, 'w') as f:
            json.dump(datos, f, indent=2, sort_keys=True)
            f.write('\n')
            f.flush()
            os.fsync(f.fileno())
        os.rename(temporal, ruta)
    except Exception:
        if os.path.exists(temporal):
            os.unlink(temporal)
        raise


def leer_estado():
    if not os.path.isdir(LOCK):
        return None
    if not os.path.isfile(ESTADO):
        raise RuntimeError('Bloqueo existente sin estado legible. Revisión manual.')
    with open(ESTADO, 'r') as f:
        return json.load(f)


def cierres_pendientes():
    """Localiza cierres renombrados que todavía no se han limpiado."""
    padre = os.path.dirname(LOCK)
    prefijo = os.path.basename(LOCK) + '.completada-'
    encontrados = []

    if not os.path.isdir(padre):
        return encontrados

    for nombre in os.listdir(padre):
        if not nombre.startswith(prefijo):
            continue

        token = nombre[len(prefijo):]
        ruta = os.path.join(padre, nombre)
        encontrados.append((nombre, token, ruta))

    return sorted(encontrados)


def iniciar():
    if not os.path.isdir(CONTROL):
        os.makedirs(CONTROL)

    pendientes = cierres_pendientes()
    if pendientes:
        detalles = []
        for nombre, token, ruta in pendientes:
            if len(token) == 32 and all(
                    c in '0123456789abcdef' for c in token):
                detalles.append(
                    token + ' -> python3 tools/coordinar_actualizacion.py '
                    'finalizar --id ' + token + ' --confirmar-validacion'
                )
            else:
                detalles.append(nombre + ' -> identificador no válido; '
                                'requiere revisión manual')

        raise RuntimeError(
            'Hay cierres pendientes. No se inicia otra operación.\n' +
            '\n'.join(detalles)
        )

    try:
        os.mkdir(LOCK)
    except OSError:
        raise RuntimeError('Ya existe un bloqueo. No se inicia otra operación.')

    datos = {
        'id': uuid.uuid4().hex,
        'estado': 'INICIANDO',
        'pid': os.getpid(),
        'inicio': time.strftime('%Y-%m-%dT%H:%M:%S'),
        'fase': 'bloqueo',
        'backup': None
    }

    try:
        escribir_atomico(ESTADO, datos)
        print('Creando backup previo...')
        salida = subprocess.check_output(
            [sys.executable, os.path.join(RAIZ, 'tools', 'backup_actualizacion.py'), 'crear'],
            cwd=RAIZ,
            stderr=subprocess.STDOUT
        )
        salida = salida.decode('utf-8', 'replace')
        print(salida)

        ubicacion = None
        for linea in salida.splitlines():
            if linea.startswith('Ubicación:'):
                ubicacion = linea.split(':', 1)[1].strip()

        if not ubicacion or not os.path.isdir(ubicacion):
            raise RuntimeError('No se pudo identificar la ubicación del backup.')

        datos['backup'] = ubicacion
        datos['estado'] = 'ACTIVA'
        datos['fase'] = 'backup_verificado'
        escribir_atomico(ESTADO, datos)
        print('OPERACIÓN INICIADA. Bloqueo activo.')
        print('Backup:', ubicacion)
        print('ID_OPERACION:', datos['id'])

    except Exception as exc:
        datos['estado'] = 'ERROR_INICIO'
        datos['error'] = str(exc)
        try:
            escribir_atomico(ESTADO, datos)
        except Exception:
            pass
        raise RuntimeError(
            'Falló el inicio. Se conserva el bloqueo para revisión: ' + str(exc)
        )


def registrar_fase(nombre, token):
    datos = leer_estado()
    if not datos or datos.get('estado') != 'ACTIVA':
        raise RuntimeError('No hay una operación activa válida.')
    if not token or token != datos.get('id'):
        raise RuntimeError('Identificador de operación incorrecto.')
    datos['fase'] = nombre
    datos['actualizado'] = time.strftime('%Y-%m-%dT%H:%M:%S')
    escribir_atomico(ESTADO, datos)
    print('Fase registrada:', nombre)


def mostrar_estado():
    datos = leer_estado()
    pendientes = cierres_pendientes()

    if datos is not None:
        print('OPERACIÓN / BLOQUEO ACTUAL:')
        print(json.dumps(datos, indent=2, sort_keys=True))

    if pendientes:
        print('\nCIERRES PENDIENTES DE LIMPIEZA:')
        for nombre, token, ruta in pendientes:
            print('\nCarpeta:', nombre)

            if os.path.isdir(ruta):
                estado_path = os.path.join(ruta, 'estado.json')
                if os.path.isfile(estado_path):
                    try:
                        with open(estado_path, 'r') as f:
                            cierre = json.load(f)
                        print(json.dumps(
                            cierre, indent=2, sort_keys=True
                        ))
                    except Exception as exc:
                        print('ERROR leyendo estado del cierre:', str(exc))
                else:
                    print('ERROR: falta estado.json; revisión manual.')

            if len(token) == 32 and all(
                    c in '0123456789abcdef' for c in token):
                print(
                    'Para reanudar el cierre: python3 '
                    'tools/coordinar_actualizacion.py finalizar '
                    '--id ' + token + ' --confirmar-validacion'
                )
            else:
                print('Identificador no válido: requiere revisión manual.')

    if datos is None and not pendientes:
        print('SIN OPERACIÓN ACTIVA')
        if os.path.isfile(ULTIMO):
            with open(ULTIMO, 'r') as f:
                print(json.dumps(json.load(f), indent=2, sort_keys=True))


def finalizar(confirmar, token):
    if not confirmar:
        raise RuntimeError('Falta --confirmar-validacion.')

    if not token or len(token) != 32 or any(
        c not in '0123456789abcdef' for c in token
    ):
        raise RuntimeError('Identificador de operación no válido.')

    cierre = LOCK + '.completada-' + token
    datos = leer_estado()

    # Si el bloqueo ya fue renombrado, recuperar desde el directorio auxiliar.
    if datos is None:
        if not os.path.isdir(cierre):
            raise RuntimeError('No hay operación activa ni cierre pendiente.')
        estado_path = os.path.join(cierre, 'estado.json')
        if not os.path.isfile(estado_path):
            raise RuntimeError('El cierre auxiliar no contiene estado. Revisión manual.')
        with open(estado_path, 'r') as f:
            datos = json.load(f)
        origen = cierre
    else:
        origen = LOCK

    if datos.get('id') != token:
        raise RuntimeError('Identificador de operación incorrecto.')

    estado = datos.get('estado')

    if estado == 'ACTIVA':
        if origen != LOCK:
            raise RuntimeError('Estado ACTIVA fuera del bloqueo original.')
        if datos.get('fase') != 'ci_completo_verde':
            raise RuntimeError(
                'No se puede finalizar: no consta la fase ci_completo_verde.'
            )
        if not datos.get('backup'):
            raise RuntimeError('La operación no tiene backup registrado.')

        datos['estado'] = 'CERRANDO'
        datos['fin'] = time.strftime('%Y-%m-%dT%H:%M:%S')
        datos['fase'] = 'validacion_final_confirmada'
        escribir_atomico(ESTADO, datos)

    elif estado == 'CERRANDO':
        if datos.get('fase') != 'validacion_final_confirmada':
            raise RuntimeError('Estado CERRANDO incoherente. Revisión manual.')
        if not datos.get('backup'):
            raise RuntimeError('La operación no tiene backup registrado.')

    elif estado == 'COMPLETADA':
        if origen != cierre:
            raise RuntimeError('Estado COMPLETADA en ubicación inesperada.')
    else:
        raise RuntimeError('Estado no finalizable: ' + str(estado))

    # Mover el bloqueo solo si todavía conserva su nombre original.
    if origen == LOCK:
        if os.path.exists(cierre):
            raise RuntimeError('Ya existe el directorio auxiliar de cierre.')
        os.rename(LOCK, cierre)

    # Guardar primero el estado definitivo dentro del auxiliar recuperable.
    datos['estado'] = 'COMPLETADA'
    datos['fase'] = 'validacion_final_confirmada'
    if not datos.get('fin'):
        datos['fin'] = time.strftime('%Y-%m-%dT%H:%M:%S')

    escribir_atomico(os.path.join(cierre, 'estado.json'), datos)

    # El historial definitivo se escribe antes de eliminar el auxiliar.
    escribir_atomico(ULTIMO, datos)

    try:
        shutil.rmtree(cierre)
    except Exception as exc:
        print('AVISO: operación completada; queda limpieza pendiente:', cierre)
        print('Detalle:', str(exc))
        return

    print('OPERACIÓN COMPLETADA. Bloqueo liberado.')

def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest='comando')

    sub.add_parser('iniciar')
    p_fase = sub.add_parser('fase')
    p_fase.add_argument('--nombre', required=True)
    p_fase.add_argument('--id', required=True)
    sub.add_parser('estado')
    p_fin = sub.add_parser('finalizar')
    p_fin.add_argument('--id', required=True)
    p_fin.add_argument('--confirmar-validacion', action='store_true')

    args = parser.parse_args()

    try:
        if args.comando == 'iniciar':
            iniciar()
        elif args.comando == 'fase':
            registrar_fase(args.nombre, args.id)
        elif args.comando == 'estado':
            mostrar_estado()
        elif args.comando == 'finalizar':
            finalizar(args.confirmar_validacion, args.id)
        else:
            parser.print_help()
            return 2
    except Exception as exc:
        print('ERROR:', str(exc), file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
