#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Cierra la antigua excepción de tamaño de ui.07.js.
Compatible con Python 3.6.
Todas las anclas se validan antes de modificar ningún fichero.
"""

import os
import sys

DRY_RUN = "--dry-run" in sys.argv
RAIZ = os.getcwd()


def leer(ruta):
    with open(ruta, "r", encoding="utf-8") as f:
        return f.read()


def preparar(ruta, antiguo, nuevo):
    texto = leer(ruta)

    if texto == nuevo:
        print("OK (ya aplicado):", ruta)
        return None

    if texto != antiguo:
        print("ERROR: contenido distinto o ancla no reconocida:", ruta)
        raise RuntimeError("Validación fallida: " + ruta)

    print("CAMBIAR:", ruta)
    return (ruta, nuevo)


cambios = []

# 1. Verificador: eliminar la excepción formal.
ruta = "tools/verificarModulos.js"
texto = leer(ruta)

bloque_antiguo = '''// EXCEPCIONES DOCUMENTADAS (FASE 6, HISTORIAL_MIGRACIONES): funciones de
// vista de ui.js indivisibles sin partir cuerpos (paridad byte a byte prima).
const EXCEPCIONES_TAMANO = new Set([
  "interfaz/ui.07.js",  // P8-002: EXCEPCIÓN FORMAL documentada (FASE8_TAMANO_MODULOS.md): vistaTactica 19,2 KB sin frontera de división viable; alternativas estudiadas y descartadas con análisis
]);
'''

bloque_nuevo = ""

if bloque_antiguo in texto:
    texto_nuevo = texto.replace(bloque_antiguo, bloque_nuevo, 1)
    cambios.append((ruta, texto_nuevo))
elif "EXCEPCIONES_TAMANO" not in texto:
    print("OK (excepción ya retirada):", ruta)
else:
    raise RuntimeError("Ancla de excepción no reconocida: " + ruta)

# 2. Verificador: aplicar el límite sin excepciones.
if cambios and cambios[-1][0] == ruta:
    texto = cambios[-1][1]
else:
    texto = leer(ruta)

condicion_antigua = '''  if (bytes > LIMITE_BYTES && !EXCEPCIONES_TAMANO.has(path.relative(raiz, f))) {
    errores.push(`TAMAÑO ${bytes} B > 10.240 B: ${path.relative(raiz, f)}`);
  }'''

condicion_nueva = '''  if (bytes > LIMITE_BYTES) {
    errores.push(`TAMAÑO ${bytes} B > 10.240 B: ${path.relative(raiz, f)}`);
  }'''

if condicion_antigua in texto:
    texto = texto.replace(condicion_antigua, condicion_nueva, 1)
elif condicion_nueva not in texto:
    raise RuntimeError("Condición de tamaño no reconocida")

# 3. Verificador: corregir el resumen.
resumen_antiguo = 'todos ≤${LIMITE_BYTES} B (1 excepción formal documentada)'
resumen_nuevo = 'todos ≤${LIMITE_BYTES} B (sin excepciones)'

if resumen_antiguo in texto:
    texto = texto.replace(resumen_antiguo, resumen_nuevo, 1)
elif resumen_nuevo not in texto:
    raise RuntimeError("Resumen de tamaños no reconocido")

if texto != leer(ruta):
    if cambios and cambios[-1][0] == ruta:
        cambios[-1] = (ruta, texto)
    else:
        cambios.append((ruta, texto))

# 4. Documentación: sustituir el documento completo conocido.
ruta = "docs/FASE8_TAMANO_MODULOS.md"

doc_antiguo = '''# FASE 8 — Tamaño de módulos (P8-002)

Límite: 10.240 B UTF-8 por fichero. Resultado: TODOS los módulos de es/ lo
cumplen EXCEPTO 1 excepción formal:

## Excepción formal: es/interfaz/ui.07.js (vistaTactica, 19.660 B)
- Función: vistaTactica() — 18,5 KB de cuerpo en UNA función.
- Alternativas estudiadas:
  1. Corte por frontera de statement: NO existe frontera con cabeza en
     [7.600, 9.500] (siguiente frontera: 11.812 → +cabecera excede; la
     anterior: ~6.900 → cola 13.686 excede como módulo).
  2. División en 3 partes: los 3 bloques compartirían 6+ locales
     (c, frag, p, campo, huecosV3, onceActual) CON reasignaciones cruzadas
     — el paso por parámetro no propagaría las reasignaciones (corrupto).
  3. Cortar el statement de ~4 KB (bloque html+= del editor): partiría un
     literal de plantilla — sintaxis inválida.
- Riesgo de forzarlo: corrupción silenciosa del estado de la vista táctica
  (la alternativa 2) o módulo ilegible. Beneficio: 0 (el verificador la
  registra; es la ÚNICA excepción de 269+ módulos).
- ui.21 (abrirReplay) SÍ se dividió: 3.724 + 7.875 B (corte @2.853,
  params: r, wrap, cv, ctx2, snaps, nombres, estado).
'''

doc_nuevo = '''# FASE 8 — Tamaño de módulos

## Regla vigente

Todos los módulos JavaScript de `es/` deben medir como máximo 10.240 bytes
(10 KiB, medidos en bytes UTF-8).

**Excepciones: ninguna.**

La regla se comprueba mediante dos verificaciones:

- `node tools/verificarModulos.js`: comprueba tamaño, sintaxis, imports y grafo.
- `node tools/test_grafo_completo.js`: comprueba que no queda ningún módulo
  JavaScript por encima de 10.240 bytes y ejecuta el grafo completo.

## Modularización de interfaz P8-002

La antigua `es/interfaz/ui.07.js` se dividió en tres módulos:

- `tactica.js`: función de entrada `vistaTactica()`.
- `editorDisposicionTactica.js`: editor de disposición táctica.
- `alineacionYBanquillo.js`: alineación y banquillo.

La reproducción también está separada:

- `reproduccionPartido.js`: orquestación de la vista de reproducción.
- `reproduccionCola.js`: reproducción y presentación de la secuencia.

Los módulos resultantes están por debajo del límite de 10.240 bytes.

## Criterio de mantenimiento

No se permiten excepciones silenciosas ni excepciones históricas que ya no
correspondan al código actual. Cualquier futura división debe conservar
imports, exports y comportamiento, y superar las verificaciones del grafo.
'''

cambios.append(preparar(ruta, doc_antiguo, doc_nuevo))

# 5. README: sustituir la descripción obsoleta del directorio vacío.
ruta = "es/interfaz/README.md"

readme_antiguo = '''# es/interfaz

UI: vistas, handlers, modales. Vacío en 1A (propietario actual: ui.js).

Propietario actual del contenido (monolíticos): ver docs/MAPA_DEPENDENCIAS.md §15. Este directorio es parte del andamio FASE 1A: sin código activo del juego todavía.
'''

readme_nuevo = '''# es/interfaz

Módulos ES activos de la interfaz del simulador.

Contiene vistas, handlers, modales, formularios, gestión de alineaciones,
tácticas, reproducción de partidos, cantera, mercado, competiciones,
finanzas, entrenamiento, vestuario y prensa.

## Organización

- `index.js`: punto de entrada y exportaciones públicas de la interfaz.
- `tactica.js`, `editorDisposicionTactica.js` y
  `alineacionYBanquillo.js`: vista táctica y sus componentes.
- `reproduccionPartido.js` y `reproduccionCola.js`: reproducción de partidos.
- `ui.*.js`: módulos funcionales pendientes de completar su renombrado.

Todos los módulos JavaScript deben respetar el límite de 10.240 bytes.
No hay excepciones de tamaño vigentes.

La comprobación se realiza con:

    python3 tools/verificar_imports.py
    node tools/verificarModulos.js
    node tools/test_grafo_completo.js
'''

cambios.append(preparar(ruta, readme_antiguo, readme_nuevo))

# 6. Test: corregir el comentario que conserva la excepción histórica.
ruta = "tools/test_grafo_completo.js"
texto = leer(ruta)

comentario_antiguo = '''  // vistaTactica queda como excepción formal (sin división); abrirReplay sí dividida
  check(typeof fams.interfaz.abrirReplayCola === "function", "P8-002: abrirReplayCola extraída");'''

comentario_nuevo = '''  // vistaTactica y abrirReplay están divididas en módulos funcionales.
  check(typeof fams.interfaz.abrirReplayCola === "function", "P8-002: abrirReplayCola extraída");'''

if comentario_antiguo in texto:
    cambios.append((ruta, texto.replace(comentario_antiguo, comentario_nuevo, 1)))
elif comentario_nuevo in texto:
    print("OK (comentario actualizado):", ruta)
else:
    raise RuntimeError("Comentario de excepción no reconocido: " + ruta)

# Validación global previa a cualquier escritura.
print("\\n===== VALIDACIÓN GLOBAL =====")
if not cambios:
    print("No hay cambios pendientes.")
    sys.exit(0)

rutas = [x[0] for x in cambios]
if len(rutas) != len(set(rutas)):
    raise RuntimeError("Hay modificaciones duplicadas para un mismo fichero")

for ruta, contenido in cambios:
    if not os.path.isfile(ruta):
        raise RuntimeError("Fichero desaparecido: " + ruta)

print("OK: todas las anclas y destinos reconocidos.")

if DRY_RUN:
    print("\\nDRY-RUN: no se ha modificado ningún archivo.")
    sys.exit(0)

for ruta, contenido in cambios:
    with open(ruta, "w", encoding="utf-8", newline="") as f:
        f.write(contenido)
    print("APLICADO:", ruta)

print("\\nOK: excepción retirada y documentación actualizada.")
