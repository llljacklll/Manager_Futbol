<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# CAMBIOS 9540d7b → 04ff791 (FASE 1A) — listado completo y clasificado

Salida de `git diff --name-status 9540d7b 04ff791` sobre el repositorio,
agrupada por tipo. **Ningún fichero del juego (14 monolíticos, tests,
`src/`, `index.html`, entregable HTML) aparece en ninguna lista.**

## Grupo A — Añadidos: andamio de módulos (lo nuevo de la 1A)

```
A  scripts/game/es/app/README.md
A  scripts/game/es/app/iniciarAplicacion.js        ← único módulo ES con código
A  scripts/game/es/cantera/README.md
A  scripts/game/es/core/README.md
A  scripts/game/es/datos/README.md
A  scripts/game/es/fichajes/README.md
A  scripts/game/es/futbol/README.md
A  scripts/game/es/futbol/tactica/README.md
A  scripts/game/es/interfaz/README.md
A  scripts/game/es/motor/README.md
A  scripts/game/es/mundo/README.md
A  scripts/game/es/persistencia/README.md
A  scripts/game/es/prensa/README.md
A  scripts/game/es/rumores/README.md
A  scripts/game/es/temporada/README.md
A  scripts/game/es/tests/README.md
A  scripts/game/es/tools/README.md
A  scripts/game/index_modulos.html                 ← entorno experimental
```

## Grupo B — Añadidos: herramientas de verificación

```
A  scripts/game/tools/verificarModulos.js          ← verificador de módulos
A  scripts/game/tools/test_verificarModulos.js     ← 6 fixtures pos/neg
A  scripts/game/docs/INFORME_FASE1A.md             ← informe de ejecución
```

## Grupo C — Modificados: SOLO documentación (sin código de juego)

```
M  scripts/fase0_analisis.py                       ← genera §13b (docs)
M  scripts/game/docs/FASE1A_DISENO.md              ← condiciones A/B/C + registro
M  scripts/game/docs/MAPA_DEPENDENCIAS.md          ← §12 reformulada + §13b nueva
M  scripts/game/README_ESTRUCTURA.md               ← referencia a es/ y tools
```

`fase0_analisis.py` genera únicamente los documentos de análisis de la FASE 0
(`FASE0_INVENTARIO.md`, `MAPA_DEPENDENCIAS.md`, `FASE0_DATOS.json`); no toca
ni genera código del juego. Los números de su salida no cambiaron (323
funciones, 21 muertas, 50 globales…): solo se añadió la sección §13b y se
reformuló la §12 conforme a la solicitud del auditor.

## Grupo D — Fuera de scripts/ (artefactos de entrega en download/)

Copias espejo para el usuario (no forman parte del código fuente):
`download/FASE1A_DISENO.md`, `download/INFORME_FASE1A.md`,
`download/verificarModulos.js`, `download/test_verificarModulos.js`,
`download/PENDIENTE_PROGRESS.md`, `download/manager-futbol-espana-v3.2/**`
(fuente espejo + zip regenerado), `download/manager-futbol-espana-v3.2.zip`.

**Importante**: `download/manager-futbol-espana.html` NO aparece como
modificado — su SHA-256 es idéntico al del commit de partida:
`5c6c7a7d71b6808d4845f52e77ddbad3c89aff86e0ba88bbabc2c1af1b81d465`.

## Resumen cuantitativo

| Métrica | Valor |
|---|---|
| Ficheros añadidos (andamio+tools) | 21 |
| Ficheros modificados (solo docs) | 4 |
| Ficheros de juego tocados | **0** |
| Líneas añadidas en los 14 monolíticos | **0** |
| Líneas eliminadas en los 14 monolíticos | **0** |
| Módulos ES con lógica de juego | 0 (solo andamio de metadatos) |
| FASE 1B ejecutada | No (no existe es/datos/libresReales.js) |
| FASE 1C ejecutada | No (no existe es/app/expuestos.js) |
