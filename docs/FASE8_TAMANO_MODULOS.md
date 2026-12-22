# FASE 8 — Tamaño de módulos (P8-002)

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
