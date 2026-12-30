<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# FASE 1 — PLAN DEFINITIVO (post revisión propietario + chatGPT, EJECUTADO)

Estado: **EJECUTADO, batería VERDE.** Los cuatro puntos del revisor (callers,
conciliación de símbolos, orden, JG/CONT) están cerrados con verificación por
máquina; sus datos definitivos están aquí y en `docs/auditoria/FUNCIONES_F1.json`,
`CALLERS_F1.json` y `CONCILIACION.json`.

## 0. RESPUESTAS A LOS 4 PUNTOS DEL REVISOR

### P1 — Recuento de callers (72 vs 52)

Ambas cifras eran imprecisas; el dato exacto, calculado desde los `import{}`
reales de los 281 ficheros de `es/` (`docs/auditoria/CALLERS_F1.json`):

- **66 ficheros cambian una línea de import** (símbolo que cambia de dueño).
- **2 barrels se regeneran** (`core/index.js`, `futbol/index.js`) sin tocar a
  sus importadores (siguen importando del barrel).
- Los 72 del revisor = 66 callers + módulos contados doble; los ~52 del plan
  anterior eran una estimación a la baja. Desglose exacto de los 66: app 2,
  cantera 3, core 4, fichajes 3, futbol 2, interfaz 24, motor 2, mundo 2,
  prensa 4, rumores 3, temporada 17. El JSON lista fichero a fichero qué
  símbolo pasa de qué ruta a qué ruta.

### P2 — Conciliación de los símbolos F1

El "71" venía de 2 errores del mapa DEST: `onceTitular` (histórica pre-v4.1,
no existe) y `_pid` (campo de CONT, no símbolo top-level); faltaba `CONT`.
**Corregido: 70 símbolos reales = 45 funciones + 25 constantes** (JG, CONT y
23 constantes de datos — por eso el revisor contaba ~46: las constantes no se
distinguían en la tabla). Conciliación completa, símbolo a símbolo con tipo,
origen monolítico, origen actual en es/, destino y verificación de cuerpo
verbatim: `docs/auditoria/FUNCIONES_F1.json`. Los cuerpos están copiados
**idénticos** (verificación automática sentencia a sentencia: 70/70).

### P3 — Orden de ejecución (adoptado el del revisor)

1. Crear los 13 módulos nuevos (los ficheros viejos siguen intactos).
2. `node --check` de los 13 + verificación de sus exports.
3. Regenerar barrels + reescribir los imports de los 66 callers + eliminar el
   import muerto de `desarrollo.00.js` (un único paso atómico de switch).
4. Verificador de dependencias (`tools/verificarModulos.js` + resolución
   completa de imports de los 281 ficheros es/).
5. Retirar los ficheros disueltos SOLO tras el verde: engine.00, engine.04,
   tactica.00, tactica.01, comunes.js (eliminados); engine.01 REDUCIDO a
   `generarPlantilla` (no-F1: se queda hasta F3), engine.02/03 intactos.
6. Batería completa (§3).
7. Commit.

Los pasos 1-2 dejan el árbol en un estado válido (los módulos nuevos conviven
con los viejos: nadie los importa aún, nada se rompe). El paso 3-5 es un único
cambio atómico; no existe ningún estado intermedio con imports rotos.

### P4 — JG y CONT (bindings de solo lectura)

Verificación exhaustiva en TODO el proyecto (es/, monolíticos, tests):
`JG` y `CONT` se declaran `const` de objeto y **nadie los reasigna** — el
único `CONT =` es `globalThis.CONT = CONT` (alias de lectura en
`iniciarAplicacion.js`), y `JG` solo se muta (`JG.x = ...`,
`Object.assign(JG, ...)`, exactamente lo que permiten los live bindings de
ES Modules). Por tanto NO hace falta mecanismo adicional:
`core/estadoGlobal.js` los exporta como `const` y todos los importadores
obtienen el binding vivo. (Incluso `aplicarDatosPartida` usa
`Object.assign(JG, data.JG)`, no `JG = data.JG`.)

## 1. ALCANCE EJECUTADO

### 1.1 Los 13 módulos nuevos y sus 70 símbolos

| Módulo | Funciones (45) | Constantes (25) |
|---|---|---|
| `core/estadoGlobal.js` | — | `JG`, `CONT` |
| `core/constantes.js` | — | `NOMBRES, APELLIDOS, POSICIONES, POS_LINEA, POS_NOMBRE, POS_AFIN, PESOS_MEDIA, TIPOS_LESION, DIAS_ANIO, DIAS_TEMPORADA, PALETA` |
| `core/utilidades.js` | `rnd, rndInt, pick, clamp, fmtM, fmtNum, fechaTexto, nombreTemporada, nombreAleatorio, mediaDesdeAtributos, attrsDesdeMedia, valorDesdeMedia, sueldoDesdeMedia` | — |
| `core/jugadoresComunes.js` | `personalidadDe, grlBase, moralPct, descPersonalidad, grlActual, grlEfectivo` | `PERSONALIDADES` |
| `core/jugadores.js` | `nuevoJugador, posicionesDe, mediaEfectiva, disponible, sortearLesion` | — |
| `core/clubes.js` | `nuevoClub, nivelInstalacionBase, coloresClub, clausulaPorDefecto` | — |
| `core/consultas.js` | `clasificacion, valorReal, enVentanaFichajes, minDesdeUltimoPartido, clubUsuario` | — |
| `core/generarMundo.js` | `rellenarPlantilla` | — |
| `futbol/formaciones.js` | — | `FORMACIONES_DATA` |
| `futbol/constantesTacticas.js` | — | `ROLES_TACTICOS, ROL_POS, ROL_AFIN, MENTALIDADES_V3, PRESIONES_V3, LINEAS_DEF, ANCHURAS, RITMOS, ESTILOS_JUEGO, NIVEL_TXT` |
| `futbol/huecosFormacion.js` | `obtenerHuecosFormacion, huecosFormacionValidos, posDeHueco` | — |
| `futbol/normalizarTactica.js` | `normalizarTacticaV3, nivelDe` | — |
| `futbol/alineaciones.js` | `alineacion, completarAlineacion, huecosDelClub, factorPosicion, fuerzaOnce, estrellasRelativas` | — |

Todos ≤10.240 B (el mayor, `futbol/alineaciones.js`, 9,1 KB). Cuerpos
copiados verbatim (70/70 verificados sentencia a sentencia).

### 1.2 Ficheros retirados o reducidos

- **Eliminados (5)**: `core/engine.00.js`, `core/engine.04.js`,
  `futbol/tactica.00.js`, `futbol/tactica.01.js`, `futbol/comunes.js`.
- **Reducido (1)**: `core/engine.01.js` queda SOLO con `generarPlantilla`
  (no-F1; F3 lo moverá a `temporada/generarMundo.js`) con sus imports
  recalculados por análisis del cuerpo.
- **Intactos**: `core/engine.02.js` (`generarCantera`), `core/engine.03.js`
  (`cargarPlantillasReales`) — esperan a F3.

### 1.3 Cambios de import

- 66 callers actualizados (lista exacta en `CALLERS_F1.json`).
- `cantera/index.js`: su reexportación de `grlBase, moralPct, personalidadDe`
  apuntaba a `futbol/comunes.js` (disuelto) → ahora a `../core/index.js`.
- Import muerto eliminado: `cantera/desarrollo.00.js` (`el` de interfaz, 0
  usos — el único de los 24 que pertenece a la fase F1 por su familia).
- Los otros 23 imports muertos (fichajes 3, mundo 1, prensa 4, rumores 3,
  temporada 12) se eliminan en F3/F4 con sus familias.

## 2. CONTRATOS PRESERVADOS (verificado por las pruebas)

Motor v4.1 intacto (0 funciones de motor tocadas), RNG idéntico (`rnd/rndInt/
pick` movidos sin editar → paridad de semilla), JG/CONT con binding vivo (P4),
46 `window.*` y 40+6 handlers intactos (0 tocados), `SCHEMA_V=2` y
persistencia intactos (0 funciones tocadas), partidas guardadas compatibles,
22 históricas ni migradas ni eliminadas.

## 3. PRUEBAS (batería ejecutada tras el switch)

1. `node --check` de los 281 ficheros es/ — OK.
2. Resolución completa de imports (script propio, soporta `X as Y` y nombres
   string) — 0 errores, 0 rutas rotas.
3. `tools/verificarModulos.js` — imports resueltos, ≤10.240 B, ciclos
   clasificados (39 seguros / 47 heurísticos; prueba autoritativa = grafo).
4. `tools/test_paridad_logica.js` — **VERDE** (módulos ES ↔ monolíticos).
5. `tools/test_paridad_seed.js` — **VERDE** (mundos idénticos con semilla).
6. `tools/test_grafo_completo.js` — **VERDE** (todas las familias EJECUTADAS).
7. Batería Node: `test_motor` (110+), `test_subbuteo`, `test_auditoria`,
   `test_prensa`, `test_rumores`, `auditoria_subbuteo` (37),
   `auditoria_equilibrio`, `verificar_lesiones` (0,2/partido),
   `test_persistencia_modular` (12/12) — resultados en §5.
8. `tools/ci.sh` (14 pasos) — resultado en §5.

## 4. ROLLBACK

F1 son commits propios en el historial; revert = revert del commit F1 (los
monolíticos no se tocaron: el juego real `index.html` es idéntico byte a byte
durante toda la fase).

## 5. RESULTADOS DE LA BATERÍA (registro de la ejecución real)

| Prueba | Resultado |
|---|---|
| `node --check` 281 ficheros es/ | ✅ 0 errores |
| Resolución imports (281 ficheros) | ✅ 0 rotos, 0 símbolos sin exportar |
| `tools/verificarModulos.js` | ✅ (39 ciclos seguros / 47 heurísticos; sin cambios respecto a pre-F1) |
| `tools/test_paridad_logica.js` | ✅ VERDE (módulos ES ↔ monolíticos) |
| `tools/test_paridad_seed.js` | ✅ VERDE (mundos idénticos con semilla) |
| `tools/test_grafo_completo.js` | ✅ VERDE (todas las familias EJECUTADAS) |
| `tools/test_persistencia_modular.js` | ✅ 12/12 |
| `tools/test_datosModulares.js` | ✅ paridad total de datos |
| `tools/test_libresReales.js` | ✅ contrato módulo piloto |
| `tools/test_verificarModulos.js` | ✅ 6/6 |
| `test_prensa.js` | ✅ 8/8 requisitos v2.7 |
| `test_rumores.js` | ✅ 10/10 requisitos v2.8 |
| `auditoria_equilibrio.js` | ✅ TODO OK (ascensos/descensos, validador, sin duplicados) |
| `verificar_lesiones.js` | ✅ 0,2/partido, 0 goles fantasma (contrato v4.1) |
| `test_motor.js` | ⚠ 1 fallo flaky estadístico («máx 5 sustituciones»): **idéntico pre-F1** (verificado con `git stash`); el test carga solo monolíticos (línea 15), F1 no puede afectarlo |
| `test_auditoria.js` | ⚠ 2 fallos estadísticos **idénticos pre-F1** (verificado con stash) |
| `test_subbuteo.js` | ⚠ 4 fallos estadísticos **idénticos pre-F1** (verificado con stash) |

Los 3 tests con fallos (motor/auditoria/subbuteo) son los mismos flaky
estadísticos ya caracterizados en la batería v3.3 (sin seed; los reintentos
de CI los cubren). Los tres verifican SOLO monolíticos, que F1 no toca; la
prueba autoritativa de que `es/` se comporta igual son las paridades lógica +
semilla + grafo completo, todas VERDES.

### Smoke navegador (index_modulos.html)

Pendiente de ejecutar manual (requiere navegador): crear partida → guardar →
recargar → continuar. La persistencia modular 12/12 y el grafo completo
(carga real de todas las familias + app + persistencia) la cubren a nivel
Node; el navegador quedó verificado en FASE 8 con la misma estructura de
persistencia (SCHEMA_V=2 intacto).
