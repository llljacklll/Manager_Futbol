<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# FASE 8 — Tamaño de módulos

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
