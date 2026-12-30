# Índice de `docs/` — qué está vigente y qué es histórico

**Todo el contenido de `docs/` es HISTÓRICO** salvo este índice. Son los
informes, planes y evidencias de las fases de migración (v3.2 → v3.3 →
módulos ES) y de las auditorías externas. Describen el estado del repo en
su fecha, no el actual. Para trabajar: `README.md` y `PARA_IAS.md` en la
raíz; para el pipeline de datos: `LEEME_DATOS.md`.

## Planes e informes de fases

| Fichero | Qué documenta (época) |
|---|---|
| `FASE0_INVENTARIO.md` | Inventario inicial: 14 ficheros, 323 funciones (FASE 0) |
| `FASE0_DATOS.json` | Datos crudos de ese inventario (223 KB) |
| `PLAN_MIGRACION_FASES.md` | Plan de 7 fases y estrategia de tests (FASE 0) |
| `FASE1A_DISENO.md` | Diseño del andamio ES con condiciones A/B/C del auditor |
| `INFORME_FASE1A.md` | Ejecución autorizada de la FASE 1A |
| `FASE1_PLAN.md` | Plan F1 (reorganización core/futbol) ejecutado, con batería |
| `FASE8_INFORME_FINAL.md` | Informe final de estabilización (v3.3 + motor v4.1) |
| `FASE8_PARIDAD.md` | Paridad monolitos ↔ es/ de la FASE 8 |
| `FASE8_TAMANO_MODULOS.md` | Tamaños de módulos de la FASE 8 |
| `HISTORIAL_MIGRACIONES.md` | Registro cronológico de cada cambio estructural |
| `MAPA_MODULOS.md` | Mapa de módulos (58 KB, FASE 1) |
| `MAPA_DEPENDENCIAS.md` | Matriz de dependencias 14×14, estado global, riesgos de orden |
| `AUDITORIA_ARQUITECTURA.md` | Auditoría arquitectónica pre-F1 (con banner histórico) |
| `ESTADO_SRC.md` | Fotografía de `src/` en FASE 0: fragmentos, no módulos (con banner) |

## Evidencias de auditoría (`docs/auditoria/``)

`COMO_VERIFICAR.md` y `CAMBIOS_9540d7b_04ff791.md` (notas de verificación),
`CONCILIACION.json`, `FUNCIONES_F1.json` y `CALLERS_F1.json` (conciliación
símbolo a símbolo de la F1), `GRAFO_OBJETIVO.json` (61 KB), `AUDITORIA_ES.json`
(85 KB), `DATOS_FUNCIONES.json` (303 KB), `_handlers_es.json`, y las
evidencias de batería/smoke (`BATERIA_FINAL_v33.txt`, `EVIDENCIAS_*.txt`).
Pesado (~500 KB en JSON): se conserva como respaldo de las fases; no se
consulta en el trabajo diario.

## Documentación vigente (fuera de `docs/`)

- `README.md`, `README_JUEGO.md`, `README_DATOS.md`, `LEEME_DATOS.md`,
  `PENDIENTE_PROGRESS.md`, `PARA_IAS.md` (raíz).
- `tools/tests/README_FASE0.md` — red de seguridad golden del importador.
- `README_ESTRUCTURA.md` (raíz) — histórico con banner: describe la
  arquitectura v3.2 anterior a los módulos ES.
- `tools/migraciones/historico/` — archivo deliberado de los parches de
  migración ya ejecutados (17 scripts Python).
- `es/README.md` — índice del árbol modular `es/`.
