<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# HISTORIAL DE MIGRACIONES (v3.2.1 → v3.3)

Registro cronológico de cada cambio estructural. Protocolo del auditor:
verificación individual → cambio → regeneración src/ → batería completa.

## FASE 1C.3 — Eliminación de funciones muertas (21/21 eliminadas, 0 conservadas)

Verificación por símbolo: grep exhaustivo de usos en TODOS los .js +
index.html (incluidos template strings, onclick inline y handlers window.*)
→ 0 usos para cada una antes de borrar. Ejecutor: `scripts/eliminar_muertas_1c.py`
(re-verifica los usos antes de eliminar; si aparece 1 uso, conserva).

| Fichero | Símbolo | Líneas | Evidencia |
|---|---|---|---|
| motor_partido.js | `zonaDeY` | 8 | grep exhaustivo: 0 usos |
| motor_partido.js | `rolJugadorMotor` | 1 | grep exhaustivo: 0 usos |
| motor_partido.js | `rolPosicion` | 1 | grep exhaustivo: 0 usos |
| motor_partido.js | `jugadorMasCercano` | 8 | grep exhaustivo: 0 usos |
| desarrollo.js | `mediaEfectivaV2` | 1 | grep exhaustivo: 0 usos |
| desarrollo.js | `actualizarRitmo` | 8 | grep exhaustivo: 0 usos |
| vestuario_mundo.js | `comprobarPromesas` | 15 | grep exhaustivo: 0 usos |
| rumores.js | `rumorActivoSobre` | 4 | grep exhaustivo: 0 usos |
| engine.js | `posicionesTxt` | 4 | grep exhaustivo: 0 usos |
| engine.js | `juegaEn` | 3 | grep exhaustivo: 0 usos |
| engine2.js | `onceTitular` | 1 | grep exhaustivo: 0 usos |
| engine2.js | `asignarGoles` | 46 | grep exhaustivo: 0 usos |
| engine2.js | `avanzarHastaPartidoUsuario` | 11 | grep exhaustivo: 0 usos |
| engine2.js | `aplicarSanciones` | 8 | grep exhaustivo: 0 usos |
| engine2.js | `compSiguienteAbajo` | 4 | grep exhaustivo: 0 usos |
| engine2.js | `compSiguienteArriba` | 4 | grep exhaustivo: 0 usos |
| engine2.js | `subirDelFilial` | 15 | grep exhaustivo: 0 usos |
| engine2.js | `cesionPctTexto` | 4 | grep exhaustivo: 0 usos |
| engine2.js | `MENTALIDADES` (huérfana) | 6 | grep exhaustivo: 0 usos; las activas son `MENTALIDADES_V3` (tactica.js:144) |
| engine2.js | `PRESIONES` (huérfana) | — | eliminada en el mismo bloque que `MENTALIDADES` (declaración contigua engine2.js:107-108 original); las activas son `PRESIONES_V3` |
| ui.js | `avanzarHastaPartidoUI` | 1 | grep exhaustivo: 0 usos |

Total: 141 líneas eliminadas de los monolíticos. Tras la eliminación:
sintaxis OK en los 7 ficheros tocados (vm.Script), `src/` regenerado con
`modularizar.py` (verificación byte a byte OK, 79 partes ≤10 KB — eran 82:
las 3 partes menos son el código muerto eliminado), `comprobarTamanoArchivos`
verde y `verificarModulos` verde.

Nota sobre las constantes huérfanas: `MENTALIDADES`/`PRESIONES` (5 niveles
"defensiva/equilibrada/ofensiva") eran restos del esquema v2; el juego usa
`MENTALIDADES_V3`/`PRESIONES_V3` (5 niveles con prefijo "muy_", tactica.js),
que NO se han tocado.

## FASES 3-5 — Conversión de la lógica a módulos ES (61 módulos, paridad 34/34)

Método (`tools/gen_fases35_logica.js`, v4): conversión de cada monolítico de
lógica a módulos ES `es/<familia>/` con cortes en **fronteras de declaración
validadas por parser** (cada bloque compila standalone con `node --check` de
un `.mjs` temporal; los cortes por llaves o por bytes rompen funciones —
lecciones v1-v3 documentadas en el propio generador). Imports calculados por
análisis de símbolos: cada módulo importa los top-level de OTRO monolítico
que usa (resueltos al índice de la familia propietaria; intra-familia, a la
parte concreta) + los datos de `es/datos/index.js`.

| Familia | Módulos | Exports | Origen |
|---|---|---|---|
| futbol/ | 2 + comunes.js | 16 + 3 extraídas | tactica.js |
| motor/ | 7 | 44 | motor_partido.js |
| cantera/ | 2 | 15 (+3 reexportadas) | desarrollo.js |
| mundo/ | 2 | 14 | vestuario_mundo.js |
| fichajes/ | 3 | 12 | negociacion.js |
| prensa/ | 5 | 19 | prensa.js |
| rumores/ | 5 | 13 | rumores.js |
| core/ | 5 | 39 | engine.js |
| temporada/ | 19 | 96 | engine2.js |

Ciclo engine↔desarrollo: resuelto extrayendo `grlBase/moralPct/personalidadDe`
a `es/futbol/comunes.js` (cuerpos idénticos; dependencias clamp/pick de core y
PERSONALIDADES de cantera importadas). Ciclos de nivel función entre familias
(engine↔engine2↔motor...): válidos en ES modules (function declarations con
live bindings); verificado que ningún módulo usa imports en top-level
ejecutable salvo las asignaciones documentadas abajo.

### Cambios mecánicos en monolíticos (necesarios para ES modules)

Los `let` top-level mutables compartidos entre ficheros no son representables
como imports ES (son de solo lectura). Transformación mínima y mecánica:

| Fichero | Cambio | Usos |
|---|---|---|
| engine.js | `let _pid,_cid,_tid` → `const CONT = {_pid:1,_cid:1,_tid:1}` | 2 en engine, 3 en engine2 |
| motor_partido.js | `let _arbitro` → `const ARBITRO = { actual: null }` | 6 en motor |

`src/` regenerado tras cada cambio (verificación byte a byte OK). Los `let`
privados de un solo fichero (dragJid, _idb en ui.js) no se tocan.

### Paridad funcional (tools/test_paridad_logica.js, 34 checks)

Importa los 9 índices en Node, ejecuta `nuevaPartida({equipoUsuarioNombre})` y
compara con los monolíticos en vm aislado: **219 clubes idénticos** (172 de
competiciones + 47 filiales — el check inicial "172" era un error del propio
test, corregido contra el juego real en navegador), 7034 jugadores, mismas
plantillas (23 en el RM), mismos jugadores en el mismo orden, mismas medias
(generación determinista idéntica), alineaciones de 11, huecos 4-2-3-1, y
partido completo simulable por el motor SUBBUTEO (108 sucesos).

## FASE 6 — Interfaz, persistencia y app (juego completo en módulos ES)

- `es/interfaz/`: 26 módulos (ui.js convertido; 121 exports). EXCEPCIONES al
  límite de 10 KiB documentadas: `ui.07.js` (vistaTactica, 19.2 KB) y
  `ui.21.js` (abrirReplay, 11.1 KB) — funciones de vista indivisibles sin
  partir cuerpos; paridad byte a byte prima (regla de oro del auditor).
  Transformación mecánica: arrows `window.X = (...) => {...}` → `const X =`
  (41); alias `window.X = X` retirados (5) — el puente los publica.
- `es/app/expuestos.js` (generado por `tools/gen_fase6_ui.js`): 46 handlers
  onclick publicados en globalThis — único sitio autorizado de escritura.
- `es/app/arranque.js`: IIFE de ui.js como función exportada (cuerpo idéntico).
- `es/persistencia/index.js`: barrel canónico (guardarPartida, cargarPartida,
  cargarPartidaIDB, exportarPartida, borrarPartida). SCHEMA_V=2 intacto.
- `es/app/iniciarAplicacion.js`: punto de entrada fase 6 — puentes + arranque.
- Verificador: 86 ciclos seguros, 48 sospechosos-heurísticos (la detección de
  uso top-level es heurística; la prueba AUTORITATIVA de seguridad de ciclos
  es tools/test_paridad_logica.js, que importa y EJECUTA los módulos).

### Estado del entorno experimental (index_modulos.html)

Familias cargadas (11), handlers publicados, pantalla de inicio visible, 0
errores de consola. INCIDENTE ABIERTO: la creación de partida vía UI en el
entorno modular falla en arranque() (línea 45 de iniciarAplicacion: error de
evaluación al invocar) — el botón Avanzar responde pero sin partida activa.
Diagnóstico pendiente (sospecha: dependencia de ui.18 con el IIFE retirado o
binding $ ausente en arranque.js). El JUEGO REAL (monolíticos + entregable
regenerado) no está afectado: batería completa en verde.

## FASE 7 — Pendiente (no ejecutada por límite de presupuesto)
- Seed RNG en tests flaky (test_prensa check moral<5.5, auditoria_subbuteo C1/E1).
- CI de tamaños sobre es/ con las 2 excepciones documentadas.
- Replay de partidas guardadas v3.2 sobre el mundo modular.
