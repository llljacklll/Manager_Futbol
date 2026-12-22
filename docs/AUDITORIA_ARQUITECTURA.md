<!--
AUDITORÍA HISTÓRICA PRE-F1.
La propuesta y su estado de autorización corresponden a la fecha
de elaboración del informe, no al estado actual del repositorio.
-->

> **AUDITORÍA HISTÓRICA PRE-F1:** el estado «PROPUESTA — SIN
> AUTORIZACIÓN» corresponde al momento en que se redactó este informe.
> F1 se ejecutó posteriormente. Para el estado vigente consultar
> `docs/FASE1_PLAN.md` y `docs/HISTORIAL_MIGRACIONES`.

# AUDITORÍA DE ARQUITECTURA Y PROPUESTA DEFINITIVA — Manager Fútbol España v3.3

Fecha: 2026-12-21 · Estado: **PROPUESTA — SIN AUTORIZACIÓN DE EJECUCIÓN** (ningún fichero de
código se ha modificado; esta auditoría es de solo lectura y se documenta en `docs/`).

Datos de soporte generados en esta auditoría (solo lectura):
`docs/auditoria/AUDITORIA_ES.json` (módulos, funciones, imports por fichero de `es/`),
`docs/auditoria/DATOS_FUNCIONES.json` (348 funciones: llamadas, JG, globales, tests).

---

## 1. INVENTARIO DE LA ESTRUCTURA ACTUAL

Hoy conviven **cuatro estructuras** sobre el mismo código (verificado con `diff` y
`sha256`, no por estimación):

| # | Estructura | Contenido | Papel real | ¿Imports/exports? |
|---|---|---|---|---|
| 1 | **14 monolíticos** (`fuente/*.js`) | 635 KiB, 323 funciones originales + motor v4.1 | Fuente de verdad que cargan los tests (Node) y el ensamblador | No (scripts clásicos, scope global) |
| 2 | **`src/`** (81 partes + `MANIFEST.json`) | Partición automática por **bytes** de los monolíticos | Artefacto de empaquetado: el ensamblador concatena las partes en UN `<script>` inline del HTML autocontenido | No — son fragmentos de concatenación |
| 3 | **`es/`** (269 módulos + 13 índices barrel) | Arquitectura ES Modules real por familias | Juego modular cargado por `index_modulos.html` → `es/app/iniciarAplicacion.js` | **Sí** (imports explícitos, índices por familia) |
| 4 | **`repo/`** | Espejo exacto de `fuente/` (diff verificado: idéntico salvo `README.md` y 6 ficheros de trabajo) | Copia para publicación en GitHub | Hereda 1+2+3 |

Cifras verificadas por familia en `es/` (sin índices):

| Familia | Ficheros | Funciones | Bytes | Numerados |
|---|---|---|---|---|
| app | 3 | 2 | 8.211 | 0 |
| core | 5 | 27 | 30.164 | 5 (`engine.00-04`) |
| datos | 179 | 1 | 301.398 | 0 (ya con nombres funcionales) |
| futbol | 3 | 8 | 10.923 | 2 (`tactica.00-01`) |
| cantera | 2 | 14 | 12.019 | 2 (`desarrollo.00-01`) |
| motor | 8 | 56 | 60.402 | 8 (`partido.00-07`) |
| temporada | 19 | 91 | 135.395 | 19 (`engine2.00-18`) |
| fichajes | 3 | 12 | 18.526 | 3 (`negociacion.00-02`) |
| mundo | 2 | 11 | 13.725 | 2 (`vestuario.00-01`) |
| prensa | 5 | 17 | 35.216 | 5 (`prensa.00-04`) |
| rumores | 5 | 13 | 26.831 | 5 (`rumores.00-04`) |
| persistencia | **0** | 0 | 404 | — (barrel vacío que reexporta desde `interfaz`) |
| interfaz | 26 | 74 | 196.878 | 26 (`ui.00-25`) |
| **TOTAL** | **260** | **326** | **850.092** | **77** |

Puntos de entrada actuales:
- `index.html` (raíz): carcasa con marcador `<script>// [MOTOR]` → el ensamblador inyecta
  la concatenación de `src/` (o los monolíticos). El resultado es
  `download/manager-futbol-espana.html` (entregable autocontenido del juego real).
- `index_modulos.html`: carga UN `<script type="module" src="./es/app/iniciarAplicacion.js">`.
  Es el único punto de entrada con módulos ES reales.
- Tests (Node): cargan los **monolíticos** (contrato histórico documentado en
  `docs/MAPA_DEPENDENCIAS.md` §6).

Sincronía `src/` ↔ monolíticos verificada en esta auditoría: `cat(partes) == monolítico`
byte a byte (motor, sim, liga, ui idénticos; core/datos/extras difieren solo en el
separador entre ficheros que une el ensamblador). `src/` se regenera con
`modularizar.py`; nunca se edita a mano.

---

## 2. DECISIÓN PROPUESTA: `es/` ES LA ARQUITECTURA DEFINITIVA

**`es/` queda. `src/` y los monolíticos pasan a `legacy/` (marcados como referencia de
migración) cuando la paridad esté demostrada; hoy no se toca nada.**

Justificación:

1. `es/` es la única de las tres que cumple el objetivo del propietario: módulos ES con
   `import`/`export` reales, un fichero = una responsabilidad, ejecutable sin
   concatenar. Ya tiene el andamiaje completo: índices barrel por familia,
   `app/iniciarAplicacion.js`, verificador propio (`tools/verificarModulos.js`:
   rutas, ciclos por DFS, sintaxis con el parser real de Node, bytes UTF-8 ≤10.240,
   conservador), CI de 14 pasos (`tools/ci.sh`) y paridad demostrada en FASE 8
   (datos 19/19, lógica 34/34, semilla con mundos idénticos, grafo completo que
   EJECUTA, persistencia 12/12).
2. `src/` no es una segunda arquitectura: es un **artifacto de empaquetado** del
   entregable HTML autocontenido. Sus 81 ficheros no tienen ni imports ni
   responsabilidad (`motor_partido.02.js` no explica nada). Mantenerla como
   "arquitectura" sería exactamente lo que el propietario rechaza. Su función
   (garantizar ≤10 KB por fichero en el paquete y la reconstrucción byte a byte)
   se conserva como *build* del entregable autocontenido, no como fuente.
3. Los monolíticos son hoy la fuente de verdad de los tests; se retiran a `legacy/`
   solo tras el switchover de los tests a `es/` (fases finales), manteniendo la
   compatibilidad de partidas guardadas (`SCHEMA_V=2` intacto).

Alternativa descartada (documentada): renombrar `es/` → `src/` para coincidir con el
esquema ideal del propietario. Reutilizar el nombre `src/` crearía confusión histórica
en git con el artifacto actual y rompería 269 rutas de import por un cambio cosmético;
el árbol de carpetas objetivo del propietario se implementa íntegro **dentro de `es/`**
(añadiendo `economia/`, que hoy no existe). Si el propietario prefiere el nombre `src/`,
puede hacerse en un commit único `git mv es src` en la última fase, sin pérdida de
historial — es una decisión estética que no afecta a nada de esta propuesta.


---

## 3. DIVISIONES ARTIFICIALES DETECTADAS (los 77 ficheros numerados)

Análisis función a función (fuente: `AUDITORIA_ES.json` + `DATOS_FUNCIONES.json`).
Patrón del generador: cortes en fronteras de declaración por posición, con imports
intra-familia hacia el `index.js` de la familia.

### 3.1 Hallazgo transversal: 24 imports `lógica → interfaz` (23 muertos + 1 vivo)

El generador insertó `import { el }`, `import { clubUsuario }`,
`import { contraoferta }` y `import { UI }` desde `interfaz` en 24 ficheros de
lógica (cantera 1, fichajes 3, mundo 1, prensa 4, rumores 3, temporada 12).
**Verificación exhaustiva con cuerpos reales (regex de llamada con frontera de
palabra, strings y comentarios excluidos)**:

- **23 ficheros: import MUERTO** (0 llamadas; los matches previos eran el
  artículo español «el portero» y strings `"contraoferta"`).
- **1 fichero VIVO: `temporada/engine2.07.js`** importa `UI` y la usa 2 veces
  (`if (typeof UI !== "undefined") UI.informeOjeador = JG.informeOjeador` en
  `resolverBusquedaOjeadores`) — efecto secundario real lógica→interfaz,
  tratado en §3.1bis.

Los 23 imports muertos se eliminan en la fase de cada familia (1 en F1, 3 en
F3, 19 en F4; desglose exacto en `FASE1_PLAN.md` §1.8). No hay que tocar
cuerpos: es borrar 1 línea de import por fichero.

### 3.1bis Efectos secundarios lógica→interfaz (inventario completo)

Extracción sistemática sobre los cuerpos reales de las 389 entradas
(`DATOS_FUNCIONES.json` v3, campos `ui_escribe`/`window_escribe`):

| Función | Efecto | Tratamiento |
|---|---|---|
| `resolverBusquedaOjeadores` (temporada→cantera en el destino) | `UI.informeOjeador = JG.informeOjeador` (2×, guard `typeof`) | **Excepción F4**: el retorno `{ok,msg,datos}` ya es la API y la vista (`informeOjeadoresHTML`) lee `JG.informeOjeador || UI.informeOjeador`; en F4 se elimina la escritura (la UI lee `JG` directamente). Mientras tanto, documentada como excepción de capa |
| Resto de escrituras `UI.*`/`window.*` | 26 funciones de `interfaz/` (vistas que pintan y handlers que exponen) | Correcto: son de la capa interfaz |
| `arranque` (estaba clasificada en app) | era el IIFE de ui.js | Se reclasifica: vive en `interfaz/eventosInterfaz.js` (junto a `iniciarEventos`); `app/` queda solo con `expuestos.js` + `iniciarAplicacion.js`. Rompe el ciclo app↔interfaz |

### 3.2 `interfaz/` — 26 ficheros `ui.NN.js` (74 funciones)

División puramente posicional: `pintarTodo` cae en `ui.01` por estar después de
`pintarInicio`, no por cohesión. Mezclas más graves detectadas:

- `ui.05` (abrirFichaJugador) mezcla **ficha + oferta modal** (`msgFicha`,
  `pintarRespuestaOferta` importada desde `ui.06`).
- `ui.06` contiene `sincronizarOnceV3` (alineaciones) junto a handlers de oferta.
- `ui.07` = `vistaTactica` sola (19.660 B, **única violación real del límite**, hoy
  excepción formal documentada).
- `ui.17/18` mezclan **persistencia** (`guardarPartida`, `cargarPartida`,
  `migrarPartidaV2`, `compactarJGParaGuardado`, `idbDB`…) con vistas y eventos.
- `ui.21.repro.js` (7.875 B) es un desdoblamiento del divisor P8-002, no una
  responsabilidad: `abrirReplay` y `abrirReplayCola` son UNA pantalla.
- Handlers `window.*` (46 expuestos + 40 en HTML dinámico) repartidos en 12
  ficheros distintos, sin propietario único.

### 3.3 `temporada/` — 19 ficheros `engine2.NN.js` (91 funciones)

Los cortes caen en medio de subsistemas: `finDeTemporada` (940 líneas de cuerpo)
está en `engine2.10` sola; `validarEstado`+`validarEstadoSubsistemas` en dos
ficheros (`.14`/`.15`) aunque forman una unidad de auditoría; la negociación
(`negociarConClub`, `negociarContratoJugador`, `negociarLibre`) vive en `fichajes/`
pero sus callers de IA (`iaFichajes`, `iaRefuerzo`, `iaCesiones`) en `temporada/`;
el calendario + planificación en `.00`, la simulación de jornada en `.02`,
finanzas mezcladas con entrenamientos en `.04`.

### 3.4 `motor/` — 8 ficheros `partido.NN.js` (56 funciones)

Cortes por posición, no por fase del partido. `simularPosesion` (el bucle central)
en `partido.06` junto a `desgaste` y `gestionLesiones`; las resoluciones de acción
repartidas entre `.04` (faltas/balón parado) y `.05` (tiro/centro); utilidades
geométricas (`dist`, `q`, `lerpV`, `limitarCampo`) intercaladas con lógica.

### 3.5 Resto

- `core/` `engine.00-04`: `cargarPlantillasReales` ocupa `engine.03` entera
  (9.731 B) solo por tamaño; `generarCantera` (1.148 B) es un fichero diminuto
  mientras `engine.01` mezcla 12 responsabilidades (lesiones + clubes + plantillas
  + sueldos + paleta).
- `futbol/` `tactica.00-01`: la constante `FORMACIONES_DATA` (11 formaciones ×
  huecos con coordenadas) y las 4 funciones de lectura quedan en `tactica.00`;
  `normalizarTacticaV3` (1.982 B) en `tactica.01` por tamaño.
- `cantera/` `desarrollo.00-01`: perfil/evolución (10 funciones) separadas de
  indicadores diarios (4 funciones) solo por el límite de bytes.
- `mundo/`, `prensa/`, `rumores/`, `fichajes/`: idem (ver mapa de §5).
- `persistencia/`: carpeta sin código — barrel que reexporta desde `interfaz/`
  (inversión de dependencia pura).
- `es/futbol/tactica/` (en `fuente` y `repo`): directorio vacío con un README
  (residuo de FASE 1A); retirable sin riesgo.

### 3.6 Símbolos duplicados de datos (no código)

`PLANTILLA` se exporta con el mismo nombre local desde 172 ficheros de
`es/datos/plantillas*.js`. Es intencional (barrel por club), pero el patrón
`plantillaL1_Real_Madrid.js` con guiones bajos por acentos (`Atl_tico`) es ilegible
y se normaliza en la propuesta (§5).


---

## 4. GRAFO DE DEPENDENCIAS ACTUAL (verificado, 43 aristas)

`A → B` = «A importa símbolos de B» (ficheros de `es/`, esta auditoría):

```
app       → {todas}
interfaz  → cantera, core, datos, fichajes, futbol, motor, mundo, prensa, rumores, temporada
temporada → cantera, core, datos, fichajes, futbol, interfaz, motor, mundo, prensa, rumores
fichajes  → core, futbol, interfaz(dead), rumores, temporada
motor     → core, futbol, temporada
prensa    → core, interfaz(dead), temporada
rumores   → core, futbol, interfaz(dead), prensa, temporada
mundo     → cantera, core, futbol, interfaz(dead), temporada
cantera   → core, futbol, interfaz(dead), temporada
core      → datos, futbol, temporada
futbol    → cantera, core
```

Ciclos **genuinos** hoy (todos entre familias, no intra-familia):

| Ciclo | Símbolos vivos | Tratamiento propuesto |
|---|---|---|
| `temporada ↔ motor` | temporada→motor: `simularPartidoAcciones`; motor→temporada: `factorPosicion` (usada en `iaSustituciones`/elegirEntrante) | Mover `factorPosicion` a `futbol/` (usa solo `ROL_AFIN`/`ROL_POS` de futbol + `POS_LINEA` de core; 2 aristas muertas de motor→temporada) |
| `temporada ↔ cantera` | temporada→cantera: `eventosDiariosJugadores`, `aplicarEntrenamiento`, `indicadoresTrasPartido`…; cantera→temporada: `nivelOjeadores` (memoiza `club._ojeadores`), `recalcularMediaBase` (2 usos) | `nivelOjeadores` se queda en `cantera/buscarCanterano.js` con su caller (corrección de esta revisión: NO es consulta pura — escribe caché); temporada pasa a importarla de cantera (dirección correcta: orquestador→familia). `recalcularMediaBase` igual: dueño `cantera/evolucion.js` |
| `temporada ↔ mundo` | temporada→mundo: `asignarEntrenadoresMundo`, `nuevoEntrenador` (desde `nuevaPartida`/`finDeTemporada`); mundo→temporada: `recalcularMediaBase` | Resuelto al mover `recalcularMediaBase` a `cantera/` |
| `temporada ↔ fichajes` | temporada→fichajes: `traspasoLibre`, `ofertaUsuarioAJugador`, `iaFichajes` llama `negociarConClub`…; fichajes→temporada: `valorReal`, `enVentanaFichajes`, `margenSalarial`, `presupuestoDisponible`, `ejecutarTraspaso`, `registrarMovimiento`, `traspasoLibre` | `valorReal` y `enVentanaFichajes` son consultas puras de `JG`/fechas: mover a `core/consultas.js` (dueño: estado). `margenSalarial`, `presupuestoDisponible` → nueva familia `economia/` (dueño natural). `ejecutarTraspaso`, `registrarMovimiento`, `traspasoLibre` son ESCRITURA de transferencias: quedan en `fichajes/` como dueño y temporada los importa (la IA de mercado de temporada llama a la API de fichajes: dirección correcta temporada→fichajes) |
| `temporada ↔ prensa` | temporada→prensa: `prensaLigaDia`, `prensaTrasPartido`, `prensaFichaje`, `evolucionPeriodistas`; prensa→temporada: `enVentanaFichajes` (1), `clasificacion` (14 usos en engine2.10/11/12/18, 1 en prensa.04) | `clasificacion` es consulta pura de `JG.tablas`: mover a `core/consultas.js`. `enVentanaFichajes` idem |
| `temporada ↔ rumores` | temporada→rumores: `evolucionarRumores`, `generarRumoresDia`, `rumoresFinTemporada`, `cerrarFiltracion`, `rumorFichajeReal`; rumores→temporada: `enVentanaFichajes` | Idem (consulta a `core/consultas.js`) |
| `core ↔ futbol` | core→futbol: `moralPct`, `personalidadDe` (engine.01 usa `personalidadDe` 1 vez); futbol→core: `clamp, pick` | `personalidadDe` es getter con cache sobre `JG.jugadores` (asigna `j.personalidad` si falta): mover a `core/` junto a `PERSONALIDADES` ya vive allí hoy… no: hoy `PERSONALIDADES` está en `cantera/` y futbol la importa (inversión). Propuesta: `PERSONALIDADES` + `personalidadDe` + `grlBase` + `moralPct` → `core/jugadoresComunes.js` (rompe core↔futbol Y futbol→cantera de raíz) |
| `core ↔ temporada` | core→temporada: `alineacion` (engine.04, 2 usos: `estrellasRelativas` y `rellenarPlantilla`); temporada→core: `rellenarPlantilla`, `estrellasRelativas`, `JG`… | `alineacion` es dueño de temporada (usa `huecosDelClub` de temporada); los dos callers de core son **generación de mundo** (`cargarPlantillasReales`, `rellenarPlantilla`): mover esas dos funciones a `core/` no deshace el ciclo (necesitan `alineacion`…). Solución real: `estrellasRelativas` y `rellenarPlantilla` son world-gen y ya están en core; el ciclo core→temporada es por `alineacion` usada en world-gen. Mover `alineacion` a `futbol/` (usa `huecosDelClub`(temporada)… huecosCustom del club + `obtenerHuecosFormacion`(futbol)) — `huecosDelClub` también a `futbol/` (lee `club.tactica`, consulta pura). Resultado: core→futbol unidireccional (verificado: `alineacion` solo usa `huecosDelClub` + `disponible`+`mediaEfectiva` de core + `ROL_AFIN/ROL_POS/normalizarTacticaV3` de futbol) |

Aristas muertas eliminables sin más: las 24 de `lógica→interfaz` (§3.1).
Arista `futbol→cantera` (`PERSONALIDADES`) resuelta moviendo la constante a core
(§ciclo core↔futbol).

**Resultado del grafo tras la propuesta** (§6): unidireccional
`app → interfaz → {temporada, fichajes, prensa, rumores, mundo, cantera, motor} → futbol → core → datos`
con `economia` y `persistencia` en su sitio (§5). Cero ciclos.


---

## 5. ÁRBOL DEFINITIVO PROPUESTO

Ajustes sobre el esquema ideal del propietario (justificados con el código real):

1. **`motor/rng/` no se crea**: no existe hoy ningún RNG propio del partido; el motor
   usa `rnd/rndInt/pick` de `core/engine.00`. Crear `semillaPartido.js` vacío sería
   inventar código. Los tests de paridad de semilla (P8-007) usan mulberry32 inyectado
   desde el test. Cuando exista, irá ahí; la carpeta se documenta como hueco previsto
   en el README de `motor/`.
2. **`economia/` sí se crea** (hoy no existe): `finanzasDiarias`, `ingresosTiendaDia`,
   `ingresosTV`, `masaSalarialAnual`, `calcularPresupuestoSalarial`, `margenSalarial`,
   `presupuestoDisponible`, `costeMejora`, `mejorarInstalacion`, `avanzarObras`… están
   hoy mezclados en `temporada/engine2.04-05` con entrenamientos. 11 funciones, ~17 KB.
3. **`persistencia/` pasa de barrel vacío a dueño real**: `guardarPartida`,
   `cargarPartida`, `cargarPartidaIDB`, `aplicarDatosPartida`,
   `compactarJGParaGuardado`, `rehidratarJugador`, `migrarEsquema2`,
   `migrarPartidaV2`, `idbDB`, `_guardarLS`, `SCHEMA_V` salen de `interfaz/ui.16-18`.
   **Corrección de esta revisión (verificado cuerpo a cuerpo): el bloque de
   persistencia NO usa DOM en absoluto** — solo APIs de plataforma
   (`localStorage`, `indexedDB`, `JSON`) y símbolos de core (`JG`, `CONT`,
   `clamp`, `personalidadDe`) + `mundo`/`prensa`/`temporada` para las
   migraciones (`nuevoEntrenador`, `elegirCapitanes`, `prensaInit`,
   `generarCantera`, `generarPlantilla`). Por tanto **NO existe la dependencia
   `persistencia → interfaz/dom`** y la «excepción de capa» de la versión
   anterior queda RETIRADA: persistencia es 100% DOM-free y no necesita
   `$`/`el`/`alerta`. `exportarPartida` (que sí usa DOM: `document`,
   `alerta`) es un handler `window.*` y su dueño es
   `interfaz/handlersDinamicos.js`, NO persistencia.
4. **`temporada/` pierde el mercado y la cantera-IA** (van a sus dueños naturales:
   `fichajes/`, `cantera/`) y se queda con liga+copa+supercopa+fin de temporada:
   el nombre del directorio ya lo dice.
5. **`futbol/comunes.js` se disuelve**: sus 3 funciones son getters de jugador
   (`PERSONALIDADES` viene de cantera hoy). Van a `core/jugadoresComunes.js` con la
   constante `PERSONALIDADES` (rompe futbol→cantera y core→futbol de raíz).

```
es/
├── app/                        # entrada: iniciarAplicacion, arranque, expuestos(46 window.*)
├── core/                       # JG + CONSTANTES + world-gen + consultas puras de JG
│   ├── estadoGlobal.js         # JG, CONT, _pid/_cid/_tid (dueño ÚNICO del estado)
│   ├── constantes.js           # NOMBRES..PALETA, POSICIONES, TIPOS_LESION, DIAS_ANIO
│   ├── utilidades.js           # rnd, rndInt, pick, clamp, fmtM, fmtNum, fechaTexto…
│   ├── jugadoresComunes.js     # personalidadDe, grlBase, moralPct + PERSONALIDADES
│   ├── jugadores.js            # nuevoJugador, posicionesDe, mediaEfectiva, disponible…
│   ├── clubes.js               # nuevoClub, nivelInstalacionBase, coloresClub…
│   │                           #   (world-gen: generarPlantilla/generarCantera/cargarPlantillasReales/
│   │                           #   estrellasRelativas/rellenarPlantilla → temporada/generarMundo.js:
│   │                           #   usan alineacion de futbol/ y core nunca puede importar futbol)
│   └── consultas.js            # clasificacion, valorReal, enVentanaFichajes,
│                               #   clubUsuario, minDesdeUltimoPartido (consultas PURAS:
│                               #   0 escrituras, verificado; nivelOjeadores NO va aquí,
│                               #   ver §3.2bis)
├── datos/                      # (ya funcional: 179 módulos con nombre por club/liga)
│   ├── index.js + competiciones.js + equipos*.js + plantillas*.js + libresReales.js
│   └── NOMBRES: sin acentos escapados → plantillaL1_Atletico_de_Madrid.js (hoy Atl_tico)
├── futbol/                     # TODO lo táctico puro (sin estado)
│   ├── formaciones.js          # FORMACIONES_DATA (11 formaciones × huecos)
│   ├── constantesTacticas.js   # ROLES_TACTICOS, ROL_POS, ROL_AFIN, MENTALIDADES_V3…
│   ├── huecosFormacion.js      # obtenerHuecosFormacion, huecosFormacionValidos, posDeHueco
│   ├── normalizarTactica.js    # normalizarTacticaV3, nivelDe
│   └── alineaciones.js         # alineacion, completarAlineacion, huecosDelClub, factorPosicion
├── motor/                      # motor de partido v4.1 (56 funciones; sin rng/ aún)
│   ├── constantesMotor.js      # ARBITROS, CALIB, ARBITRO, ZONA, _cacheFactor, CAB_ATAQUE…
│   ├── contextoPartido.js      # attrsMotor, factorEstado(C), crearJugadorMotorBase, equipoMotor,
│   │                           #   feActual, refrescarFe, sortearArbitro
│   ├── geometria.js            # dist, q, lerpV, limitarCampo, presionEn, jugadorMasCercano(Excepto)
│   ├── probabilidades.js       # probPase, probRegate, xgDisparo, probParada, esPosicionCompatible
│   ├── movimientos.js          # avanceRol, destinoAtacante, destinoDefensor, moverJugadores,
│   │                           #   voltearMarco, lineaPaseBloqueada, elegirReceptor, elegirPonderado
│   ├── balonParado.js          # ejecutarPenalti, elegirTirador, mejorLanzador, lanzadorPenalti,
│   │                           #   ejecutarCorner, balonParado, segAccion, muertoTras
│   ├── resolverAcciones.js     # regatear, disparar, rematadorAereo, centrar, resolverFalta,
│   │                           #   tarjetaPorFalta, expulsar, elegirRematador, elegirCulpable
│   ├── sustituciones.js        # aplicarCambio, mismoPuesto, elegirEntrante, cambioPorLesion,
│   │                           #   ventanaCambios, iaSustituciones(v4.1 en equipoMotor→aquí),
│   │                           #   rollLesion, sortearLesionesDelMinuto
│   ├── simularPosesion.js      # simularPosesion + desgaste + gestionLesiones (el bucle)
│   └── simularPartido.js       # simularPartidoAcciones, resumenStats, notasDelPartido
├── cantera/                    # desarrollo del jugador + IA de ojeadores
│   ├── perfiles.js             # perfilDesarrollo, edadPico, velDesarrollo, potencial(Real|Estimado)…
│   ├── evolucion.js            # probMejoraAtributo, evolucionAtributosDiaria, recalcularMediaBase
│   ├── indicadores.js          # indicadoresTrasPartido/Lesion/SinJugar, recuperarEnergia
│   ├── buscarCanterano.js      # nivelOjeadores (memoiza club._ojeadores: NO es consulta
│   │                           #   pura, se queda con su caller), buscarCanterano,
│   │                           #   resolverBusquedaOjeadores, ficharCanteranoEncontrado, eventoCantera
│   └── promocion.js            # promoverCanterano(Usuario), liberarCanterano, subirDelFilial→(muerta, legado)
├── economia/                   # NUEVA
│   ├── finanzas.js             # finanzasDiarias, ingresosTiendaDia, ingresosTV, masaSalarialAnual
│   ├── presupuesto.js          # calcularPresupuestoSalarial, margenSalarial, presupuestoDisponible
│   └── instalaciones.js        # INSTALACIONES_DEF, costeMejora, diasObra, factorNivelDinero,
│                               #   mejorarInstalacion, avanzarObras
├── temporada/                  # liga + copa + supercopa + fin de temporada (sin mercado/cantera-IA)
│   ├── planificarTemporada.js  # generarCalendario, planificarTemporada, sortearDiasJornadas
│   ├── simularJornada.js       # simularPartido, aplicarGolesDelMotor, notaJugadorMotor,
│   │                           #   jugarPartidoEquipo, fuerzaOnce, poisson
│   ├── avanzarDia.js           # avanzarDia, avanzarHastaPartidoUsuario(→es), proximoDiaPartido,
│   │                           #   eventosDiariosJugadores, aplicarEntrenamiento, aplicarSanciones(→es)
│   ├── copa.js                 # iniciarCopa, COPA_FASES, goleadorDe, jugarCopaSiToca, jugarSupercopaSiToca
│   ├── playoff.js              # playoffEliminar, playoffTorneo
│   ├── finDeTemporada.js       # finDeTemporada (dividida si >10.240B: §7.3), premiosIndividuales,
│   │                           #   fijarObjetivos, evaluarDirectivas, gruposDeNivel
│   ├── reequilibrarLigas.js    # reequilibrarLigas, evolucionMedia (nueva: evita rozar el límite)
│   ├── iniciarTemporada.js     # iniciarTemporada, nuevaPartida, sustituirPorInventado, ponerTransferible
│   ├── validarEstado.js        # validarEstado, validarEstadoSubsistemas, entrenamientoDiario,
│   │                           #   diasAdaptacionPosicion, FOCOS_ENTRENO, FORMACIONES(alias)
│   └── entrenamientos.js       # asignarEntreno, asignarEntrenoPosicion
├── fichajes/                   # TODO el mercado (hoy repartido entre 2 familias)
│   ├── consultasMercado.js     # valorReal→core; aquí: jugadoresLibres, generarLibresIniciales
│   ├── negociar.js             # negociarConClub, negociarContratoJugador, negociarLibre, precioSolicitado,
│   │                           #   flexibilidadVendedor, sueldoPide, negDe, negEnCooldown, diasCooldown
│   ├── traspasos.js            # ofertaUsuarioAJugador, traspasoLibre, ejecutarTraspaso,
│   │                           #   registrarMovimiento, cederJugador, costeRecuperarCedido, recuperarCedido
│   ├── iaMercado.js            # iaFichajes, analizarNecesidades, iaRefuerzo, decisionVendedor,
│   │                           #   registrarOfertaRecibida, iaOfertasAUsuario, responderOferta
│   ├── cesiones.js             # iaCesiones, listarClubesParaCesion, pedirCesion, listarCedibles,
│   │                           #   aceptarOfertaCesion, cederJugadorNegociado, iaOfertasCesiones
│   └── renovar.js              # renovarJugador (dueño: fichajes/contratos)
├── mundo/                      # vestuario + entrenadores (ya casi funcional)
│   ├── vestuario.js            # liderazgo, elegirCapitanes, animoVestuario, descontentos, TIPOS_CONVERSACION
│   ├── conversar.js            # conversar, comprobarPromesas(→muerta identificada)
│   └── entrenadores.js         # nuevoEntrenador, asignarEntrenadoresMundo, efectoEntrenador,
│                               #   destitucionesIA, NOMBRES_ENTRENADORES
├── prensa/                     # (reagrupación de prensa.00-04)
│   ├── periodistas.js          # prensaInit, PERIODISTAS, EFECTOS_PERSONALIDAD, medioDe, periRegistrar,
│   │                           #   periEfecto, tensionConPrensa, relacionTexto, evolucionPeriodistas
│   ├── noticias.js             # noticia, prensaFichaje, prensaLigaDia, animoAficion, verificarDeclaraciones
│   ├── ruedasPrensa.js         # generarRuedaPrensa, responderRueda, titularDe, prometerMinutos
│   └── prensaTrasPartido.js    # prensaTrasPartido (19 KB de cuerpo → dividir si >10.240B: ver §7)
├── rumores/                    # (reagrupación de rumores.00-04)
│   ├── generarRumores.js       # rumoresInit, fiabilidadPeriodista, generarRumoresDia
│   ├── evolucionarRumores.js   # evolucionarRumores, purgarEfectosRumor, rumorFichajeReal, rumoresVivos
│   ├── responderRumores.js     # responderRumor, filtrarNegociacion, cerrarFiltracion, estadoRumorTxt,
│   │                           #   fuenteTxt, rumoresFinTemporada
│   └── (sin 4º módulo: hoy rumores.04 se reparte en los 3 de arriba)
├── persistencia/               # NUEVA (dueño real, hoy en ui.16-18)
│   ├── guardarPartida.js       # guardarPartida, _guardarLS, compactarJGParaGuardado, SCHEMA_V
│   ├── cargarPartida.js        # cargarPartida, cargarPartidaIDB, aplicarDatosPartida, rehidratarJugador
│   ├── migrarPartida.js        # migrarEsquema2, migrarPartidaV2 (compatibilidad SCHEMA_V=2 intacta)
│   └── indexedDB.js            # idbDB (exportarPartida es handler window: va a
│                               #   interfaz/handlersDinamicos.js)
├── interfaz/                   # por PANTALLAS + transversales
│   ├── dom.js                  # $, el, esc, alerta, cerrarModal, pintarModal, diaActual (base atómica)
│   ├── pintarInicio.js         # pintarInicio, iniciarPartida, pintarMenu, PESTANAS, UI
│   ├── pintarTodo.js           # pintarTodo, vistaResumen
│   ├── pantallaClasificacion.js# (ui.01: la parte de clasificación) + clasificacion importada de core
│   ├── pantallaPartidos.js     # abrirPartido, vistaPartidos, vistaCompeticiones, vistaCopa, vistaHistoria
│   ├── pantallaPlantilla.js    # vistaPlantilla, abrirFichaJugador, estadoJugador, moralTxt, pctTxt,
│   │                           #   formaTxt, tendencia, energiaTxt, contratoTexto, etiquetaCesion
│   ├── pantallaTactica.js      # vistaTactica (19.660B → dividir §7) + intercambiar, entrarAlOnce,
│   │                           #   habilitarDrag, soltarEnCampo, alertaTactica
│   ├── pantallaCantera.js      # vistaCantera, informeOjeadoresHTML
│   ├── pantallaMercado.js      # vistaMercado, renderMercado
│   ├── pantallaOfertas.js      # vistaOfertas + msgFicha/pintarRespuestaOferta (fusionadas aquí)
│   ├── pantallaFinanzas.js     # vistaFinanzas, vistaInstalaciones
│   ├── pantallaNoticias.js     # vistaNoticias, vistaAjustes
│   ├── pantallaVestuario.js    # vistaVestuario, nombrePersonalidad
│   ├── pantallaPrensa.js       # vistaPrensa
│   ├── pantallaEntrenamientos.js # vistaEntrenamientos, accionesExtraFicha
│   ├── jugarMiPartido.js       # jugarMiPartidoUI, jugarMiPartidoPendiente, abrirModalPartidoJugado,
│   │                           #   miPartidoHoyPendiente, habilitarOrden, ORDEN_POS, avanzarDiaUI,
│   │                           #   avanzarHastaPartidoUI(→es), finTemporadaUI
│   ├── replay.js               # abrirReplay + abrirReplayCola (UNA pantalla, disuelve ui.21+repro)
│   ├── eventosInterfaz.js      # iniciarEventos (delegación) + sincronizarOnceV3
│   └── handlersDinamicos.js    # los 46 window.* AGRUPADOS con su pantalla (ver §8)
└── tests/ (raíz tests/ del repo, §9) + tools/ (raíz tools/, §9)
```

Cada carpeta recibe `README.md` con las 5 secciones que pide el propietario
(responsabilidad, funciones, puede importar, no debe importar, punto de entrada).


---

## 6. GRAFO OBJETIVO (verificado por máquina, `docs/auditoria/GRAFO_OBJETIVO.json`)

Generado desde los cuerpos reales de las 389 funciones con los destinos de §5
(fuente única: `scripts/gen_grafo_objetivo.py`). Aristas por familia:

```
app         → interfaz, persistencia
interfaz    → cantera, core, datos, economia, fichajes, futbol, motor, mundo, persistencia, prensa, rumores, temporada
persistencia→ core, mundo, prensa, temporada
temporada   → cantera, core, datos, economia, fichajes, futbol, motor, mundo, prensa, rumores
fichajes    → core, datos, economia, prensa, rumores
cantera     → core, economia
motor       → core, futbol
economia    → core, futbol
mundo       → cantera, core
prensa      → core
rumores     → core, prensa
futbol      → core
core        → datos
datos       → (nada: constantes puras)
```

**Prueba de aciclicidad: DFS con colores sobre el grafo de familias = SIN
CICLOS** (el script lo verifica en cada ejecución y lo escribe en el JSON:
`ciclo_familia: null`). El único ciclo a nivel módulo es INTRA-familia
(`fichajes/consultasMercado ↔ negociar ↔ traspasos`): se resuelve con el
barrel de la familia (patrón actual de `es/`, clasificado por
`tools/verificarModulos.js` como ciclo seguro); la prueba autoritativa de
capas es a nivel familia.

Reglas de capa (verificación automática, 7/7 OK):

1. `datos/` no importa código (solo constantes puras).
2. `core/` no importa de ninguna familia de lógica ni de futbol (solo datos).
3. `futbol/` solo importa de `core/`.
4. Ninguna familia de lógica importa de `interfaz/` ni de `persistencia/`.
5. `persistencia/` no importa de `interfaz/` (verificado: es DOM-free).
6. `temporada/` es el orquestador: puede importar de todas las familias de
   lógica; las dependencias inversas se han eliminado moviendo las consultas
   puras a `core/consultas.js`, las finanzas a `economia/` y dejando las
   memoizaciones con su dueño natural (cantera).
7. Propietario único por función: cada símbolo tiene UN módulo dueño en
   `MAPA_MODULOS.md`; duplicación = fallo del verificador.

Excepciones de arquitectura (2, justificadas):

- **Ciclo intra-familia fichajes** (consultasMercado↔negociar↔traspasos):
  resuelto vía barrel de familia; el verificador de ciclos opera a nivel
  familia (misma decisión que el andamio actual).
- **`resolverBusquedaOjeadores` escribe `UI.informeOjeador`** (guard typeof):
  se elimina en F4 (la vista ya lee `JG.informeOjeador` con fallback); hasta
  entonces es la única escritura lógica→UI y está documentada aquí y en el
  mapa. El grafo objetivo la excluye porque el estado final no la tiene.

La excepción `persistencia → interfaz/dom` de la versión anterior queda
RETIRADA: era un dato erróneo (el bloque de persistencia no usa DOM).

Clausura transitiva (quién alcanza a quién, incluida indirecta): campo
`clausura_transitiva_familia` del JSON. Ejemplos: motor alcanza {core, datos};
temporada alcanza a todas las familias; nada alcanza a interfaz salvo app.

## 7. GARANTÍA DE ≤10.240 BYTES UTF-8 POR FICHERO

1. **Medición**: `os.path.getsize` / `fs.statSync().size` (bytes reales de disco,
   UTF-8), nunca caracteres ni líneas. Ya es el contrato del verificador actual
   (`tools/verificarModulos.js`) y del CI (`tools/ci.sh` paso 1).
2. **Diseño para 3-8 KB**: los módulos de §5 se han dimensionado por cohesión
   con ese margen (p. ej. `motor/geometria.js` ≈ 4,2 KB con 6 funciones; el
   Catálogo de datos por club sigue en 1,2-1,8 KB como hoy).
3. **Casos que hoy violan o rozan**:
   - `ui.07`/`vistaTactica` 19.660 B (excepción formal actual): con la
     reorganización se divide en `pantallaTactica.js` (vista, ~8 KB) +
     `editorTactico.js` (el bloque editor html+= ~6 KB) + los handlers a
     `handlersDinamicos.js` — el análisis de P8-002 documentó que el corte por
     frontera de statement no existía a 7,6-9,5 KB; el corte FUNCIONAL sí
     existe: editor vs vista vs persistencia de táctica
     (`guardarTacticaPersonalizada`, `cargarOnceGuardado`… ya son funciones
     separadas hoy en ui.08).
   - `engine2.10`/`finDeTemporada` 10.007 B (a 233 B del límite): se divide en
     `finDeTemporada.js` + `premiosIndividuales.js` + `reequilibrarLigas.js`
     (ya son funciones separadas).
   - `prensa.01`/`prensaTrasPartido` cuerpo ~5 KB: OK tras reagrupar.
4. **Verificación continua**: el verificador falla el CI con cualquier fichero
   >10.240 B (hoy ya lo hace; se elimina la excepción formal de ui.07 al
   dividirla).
5. Se prohíbe alcanzar el límite con relleno o comentarios artificiales; el
   margen 3-8 KB es la zona de trabajo.

---

## 8. EXPUESTOS `window.*` (46) Y HANDLERS DINÁMICOS (40)

- Los 46 siguen en `app/expuestos.js` (ya existe, `Object.freeze`, verificado 46)
  — NO cambian de nombre ni de mecanismo en esta reorganización.
- Los 40 handlers del HTML dinámico (MAPA §14.3) se concentran en
  `interfaz/handlersDinamicos.js` (hoy dispersos en 12 ficheros ui.NN junto a
  vistas). El verificador comprueba que cada nombre de la lista §14.3 está
  exportado por `expuestos.js` (hoy ya lo hace el smoke; se añade check
  explícito al CI).
- Ninguna eliminación sin demostración previa: la lista de muertas (21
  funciones, §3.5) se mantiene IDENTIFICADA en `MAPA_MODULOS.md` con estado
  `muerta-identificada` y NO se borra en esta reorganización (petición expresa
  del propietario).

---

## 9. ÁRBOL FINAL DEL REPOSITORIO DE GITHUB (`repo/`)

```
repo/  (raíz GitHub)
├── index.html                  # punto de entrada del juego (carga es/app)
├── index_modulos.html          # se retira al final (duplicado del entry) o queda como dev-shell
├── es/                         # ★ arquitectura única (árbol de §5)
├── tests/                      # UNA carpeta de tests (hoy en raíz: test_motor.js…)
│   ├── motor/  (test_motor, test_subbuteo, calibrar, medir_*)
│   ├── temporada/  (test_auditoria)
│   ├── prensa/  (test_prensa)
│   ├── rumores/  (test_rumores)
│   ├── persistencia/  (test_persistencia)
│   ├── integracion/  (paridad, grafo, smoke navegador)
│   └── herramientas/ (verificar_lesiones, auditoria_subbuteo, auditoria_equilibrio)
├── tools/                      # verificadores + generadores (ci.sh, verificarModulos, gen_*)
├── docs/                       # AUDITORIA_ARQUITECTURA, MAPA_MODULOS, HISTORIAL…
├── legacy/                     # 14 monolíticos + src/ (81 partes) — marcado LEGADO, sin borrar
│   ├── monoliticos/            #   se retira cuando los tests corran contra es/ (fase final)
│   └── src-partes/             #   se retira cuando el HTML autocontenido se ensamble desde es/
├── build/                      # ensamblador del entregable autocontenido (no fuente)
└── README.md
```

Regla GitHub pedida por el propietario: el código activo que se abre en GitHub es
`es/**` — sin fragmentos numerados. `legacy/` y `build/` claramente identificados
con README y cabecera de fichero `// LEGADO — no editar; referencia de migración`.

---

## 10. CÓMO SE DEMUESTRA QUE EL JUEGO NO CAMBIA (paridad)

Por fase y al final (la batería NO se reduce; hoy 14 pasos de `tools/ci.sh`):

1. **Paridad de semilla** (`test_paridad_seed.js`): mundo monolítico vs mundo
   modular con el MISMO RNG inyectado → mismas plantillas, mismo marcador,
   mismos 11 eventos, mismas energías (P8-007 ya lo demuestra hoy).
2. **Paridad lógica** (34/34) y **de datos** (19/19): juego real vs módulos.
3. **Grafo completo que EJECUTA** (`test_grafo_completo.js`): importa TODAS las
   familias + app + persistencia y ejecuta un partido v4.1.
4. **Batería funcional**: test_motor (110+), test_subbuteo, test_auditoria,
   test_prensa, test_rumores, auditoría_subbuteo (37), auditoría_equilibrio,
   verificar_lesiones (contrato v4.1: 0,2/partido, 0 goles fantasma).
5. **Persistencia**: `test_persistencia_modular.js` 12/12 + carga de partidas
   guardadas reales de versiones anteriores (SCHEMA_V=2 → migración intacta).
6. **Navegador real**: smoke crear→guardar→recargar→continuar con 0 errores de
   consola (herramienta de navegador ya usada en P8-004).
7. **Tamaño y dependencias**: `comprobarTamanoArchivos.js` +
   `verificarModulos.js` (con la extensión anti-duplicados y la nueva capa de
   §6) en cada commit de fase.
8. En cada fase: commit identificable + diff contra la fase anterior
   (`git diff` entre commits, guardado en `docs/auditoria/CAMBIOS_<fase>.md`).

El motor, las tácticas, el RNG y la lógica de negocio NO se tocan: la
reorganización es declarativa (mover función de fichero A a fichero B + ajustar
imports). Cualquier divergencia de comportamiento se detecta en 1-7 y aborta la
fase (no se avanza sin verde).


---

## 11. RIESGOS DE LA MIGRACIÓN

| # | Riesgo | Mitigación |
|---|---|---|
| 1 | Perder una función al moverla entre ficheros | `MAPA_MODULOS.md` con TODAS las funciones (origen→destino); verificador anti-duplicados; paridad por semilla tras cada fase |
| 2 | Romper los 46 `window.*` / 40 handlers | Lista congelada §14.3; check explícito en CI; smoke navegador |
| 3 | Romper compatibilidad de partidas guardadas | `persistencia/` extraída sin tocar `SCHEMA_V=2`; `test_persistencia_modular` 12/12 + carga de partidas viejas |
| 4 | Introducir ciclos nuevos | `verificarModulos.js` (DFS, conservador) en cada commit; reglas de capa §6 automatizadas |
| 5 | Cambio accidental de comportamiento | Reorganización declarativa; NO se editan cuerpos de función; paridad de semilla es la prueba autoritativa |
| 6 | `vistaTactica` (19,6 KB) al dividirla | El análisis de P8-002 se reutiliza: corte FUNCIONAL (vista/editor/handlers), no por statement; verificación visual + test de la pestaña |
| 7 | Confusión con 4 estructuras coexistentes | `legacy/` marcado con cabecera LEGADO; `repo/` se publica SOLO con `es/` activo |
| 8 | Tests siguen cargando monolíticos | Fase final: switchover de tests a `es/` (import), manteniendo los mismos checks |

## 12. PLAN POR FASES (cada una: commit + pruebas de §10 + sin pasar a la siguiente sin verde)

- **F0** — Aprobación de esta propuesta por el propietario (este documento).
- **F1** — `core/` + `futbol/` reorganizados (13 módulos, 71 funciones movidas sin editar cuerpos; romper core↔temporada y futbol→cantera; eliminar 1 import muerto: desarrollo.00). **Alcance cerrado y detallado en `FASE1_PLAN.md`** (ficheros nuevos/extraídos/modificados, callers, imports muertos F1 vs otras fases, orden, pruebas, rollback, commit). Pruebas: paridad semilla + lógica + grafo EJECUTA + CI completo + smoke navegador.
- **F2** — `motor/` por responsabilidades (9 módulos de §5). Pruebas: test_motor, test_subbuteo, auditoría_subbuteo, verificar_lesiones, paridad semilla.
- **F3** — `temporada/` + `economia/` (extracción de finanzas) + movimiento de mercado→`fichajes/`. Pruebas: test_auditoria, test_motor, paridad, grafo.
- **F4** — `prensa/` + `rumores/` + `mundo/` + `cantera/` reagrupados. Pruebas: test_prensa, test_rumores, auditoría_equilibrio.
- **F5** — `persistencia/` extraída de `interfaz/`. Pruebas: test_persistencia 12/12 + partidas viejas + navegador.
- **F6** — `interfaz/` por pantallas (incluye dividir `vistaTactica` y disolver `ui.21.repro`). Pruebas: smoke navegador completo, 0 errores consola, handlers 46+40.
- **F7** — `MAPA_MODULOS.md` completo (todas las funciones con destino+dueño), README por carpeta, switchover tests→`es/`, `legacy/`+`build/`, publicación `repo/`.
- Cada fase se detiene si cualquier prueba falla; se documenta en `docs/auditoria/CAMBIOS_<fase>.md`.

---

## 13. RESPUESTAS DIRECTAS A LAS 8 PREGUNTAS DEL PROPIETARIO

1. **¿es/ o src/?** — `es/` es la arquitectura definitiva (única con imports/exports
   reales y ejecutable como módulos). `src/` es un artifacto de empaquetado (81
   fragmentos por bytes, sin imports) que pasa a `legacy/build`; no puede ser la
   arquitectura porque sus ficheros no tienen responsabilidad alguna.
2. **Ficheros divididos artificialmente** — los 77 numerados de `es/` (§3):
   26 ui.NN, 19 engine2.NN, 8 partido.NN, 5 engine.NN, 5 prensa.NN, 5 rumores.NN,
   3 negociacion.NN, 2 tactica.NN, 2 desarrollo.NN, 2 vestuario.NN + 81 de `src/`
   (todos) + `ui.21.repro.js`.
3. **Funciones que se agrupan juntas** — §5: por subresponsabilidad (ej.: motor =
   contexto/geometría/probabilidades/movimientos/balón parado/acciones/sustituciones/posesión/partido;
   interfaz = una pantalla por fichero + transversales DOM).
4. **Nombres definitivos** — §5 (árbol completo con el contenido exacto de cada
   módulo). Solo se crean donde hay funciones reales (p.ej. `motor/rng/` no se crea).
5. **Ficheros sustituibles por módulos funcionales** — los 77 numerados + los 14
   monolíticos (a `legacy/`) + `ui.21.repro.js`; `es/datos/` ya es funcional (solo
   se normalizan acentos en nombres de fichero).
6. **Árbol final de GitHub** — §9.
7. **Garantía ≤10.240 B** — §7 (bytes reales de disco, verificador en CI, diseño
   3-8 KB, división de los 2 casos límite existentes).
8. **Demostración de no cambio de comportamiento** — §10 (paridad de semilla como
   prueba autoritativa + batería completa + navegador + persistencia).

**Ninguna de estas acciones se ejecuta hasta que el propietario autorice
expresamente esta propuesta.**







---

## 14. DISCREPANCIAS CORREGIDAS EN ESTA REVISIÓN

Errores de la versión anterior detectados y corregidos con verificación
cuerpo a cuerpo (ninguno afecta al código del juego: todo era documentación):

| # | Afirmación anterior | Realidad verificada | Corrección |
|---|---|---|---|
| 1 | «323 funciones originales / 326 en es/ / 348 en el inventario» sin conciliación | **Cuadre definitivo (las 5 cifras cuadran):** 326 (es/) = 322 function mono+es + 4 solo-es (`$`, `arranque`, `infoAndamio`, `tamanoLibres`); 348 (DF v1) = 326 + 22 históricas FASE0 (7 motor, 8 engine2, 2 engine, 2 desarrollo, 1 rumores, 1 vestuario, `$`, `avanzarHastaPartidoUI` — los 41 handlers window eran INVISIBLES para v1); 389 (DF v3) = 326 + 41 handlers + 22 históricas; 456 (mapa) = 389 + 67 constantes; 323 (FASE0) = 301 vivas tras v4.1 + 22 eliminadas | `CONCILIACION.json` con la aritmética, los 22 históricos y el desglose 363 = 322+41 |
| 2 | «23 imports muertos en 24 ficheros» | Correcto en lo esencial, PERO 1 de los 24 es VIVO: `engine2.07` usa `UI.informeOjeador` (2 escrituras con guard) | §3.1/§3.1bis: 23 muertos + 1 vivo documentado como excepción F4 |
| 3 | «persistencia depende de UI mínima (`$`×10)» y «excepción de capa persistencia→interfaz/dom» | FALSO: el bloque (guardarPartida…migrarPartidaV2) no usa NINGÚN símbolo DOM; solo `localStorage`/`indexedDB`/`JSON` + core/mundo/prensa/temporada (migraciones) | §5.3 corregido: la excepción se RETIRA; persistencia es DOM-free. `exportarPartida` (que sí usa DOM) es handler window → interfaz |
| 4 | `nivelOjeadores` clasificada como «consulta pura» a mover a `core/consultas.js` | FALSO: memoiza `club._ojeadores` (escritura con guard `== null`) | Se queda en `cantera/buscarCanterano.js` con su caller; temporada la importa (orquestador→familia) |
| 5 | `clasificacion` con «escrituras campeonLiga/subcampeonLiga» (mapa v1) | FALSO: esas escrituras son del CALLER (`finDeTemporada`, engine2.js:1358-1359); el cuerpo de `clasificacion` (1298-1303) es pura (sort de `JG.tablas`) | Mapa regenerado con cuerpos delimitados correctamente: `clasificacion` = pura |
| 6 | `goleadorDe` con «escritura supercopaPendiente» (mapa v1) | FALSO: la escritura es de `jugarSupercopaSiToca` (línea 1259+) | Mapa v3: `goleadorDe` = pura (con `pick`: NO determinista, usa RNG) |
| 7 | `arranque` clasificada en `app/` | Es el IIFE de ui.js; crea ciclo app↔interfaz | Reclasificada a `interfaz/eventosInterfaz.js`; app queda con expuestos+iniciarAplicacion |
| 8 | Mapa v1: 415 filas «348 funciones + 67 constantes» | Las 348 del DF v1 NO incluían los 41 handlers window (definidos como `const X = () =>` en ui.js/es/, invisibles para el parser de `function`) | Mapa v3: 456 filas = 389 entradas (326 vivas + 41 handlers + 22 históricas) + 67 constantes; DF v3 con campo `conciliacion` por entrada |
| 9 | Grafo §4 «actual»: 43 aristas contadas a mano | Recalculado por máquina desde los cuerpos reales (strings/comentarios/guards excluidos): varios falsos positivos eliminados (`responder` era comentario, `UI` en comentarios «UI ↔ motor») | `GRAFO_OBJETIVO.json` con las 485 aristas módulo→módulo y sus símbolos exactos |
| 10 | «`registrarMovimiento` en temporada/avanzarDia» | Es ESCRITURA de finanzas (`club.dinero`, `club.finanzas.detalle`) con 18 callers en 2 familias | Dueño `economia/finanzas.js` (rompía el ciclo cantera↔temporada) |
| 11 | «`estrellasRelativas` en core/generarMundo (y antes en temporada)» | Usa `alineacion` (futbol): en core crearía ciclo core↔futbol | Dueño `futbol/alineaciones.js` (junto a `alineacion`) |
| 12 | «`rellenarPlantilla` en temporada/generarMundo» | La usa la IA de mercado (fichajes): creaba ciclo fichajes↔temporada | Dueño `core/generarMundo.js` (world-gen puro: nuevoJugador+rnd, sin dependencias de lógica) |
| 13 | `DIAS_TEMPORADA` en temporada/planificarTemporada | Constante de calendario usada por fichajes y ui | `core/constantes.js` |

## 15. CUESTIONES QUE SIGUEN PENDIENTES (decisión del propietario)

1. **Renombrar `es/` → `src/`**: sigue siendo opción estética diferible al
   final (§2); no afecta a este plan.
2. **`motor/rng/`**: no se crea (no existe RNG propio del partido); si el
   propietario quiere materializar el RNG inyectable de los tests de semilla
   como módulo propio, decidirlo en F2.
3. **`resolverBusquedaOjeadores` → `UI.informeOjeador`**: confirmar la
   eliminación de la escritura en F4 (la vista ya tiene el fallback
   `JG.informeOjeador || UI.informeOjeador`; el retorno `{ok,msg,datos}` es
   la API). Es el único cambio de esta reorganización que ALTERA una línea
   de cuerpo de función: requiere autorización explícita aparte.
4. **Ciclo intra-familia fichajes**: se acepta vía barrel (patrón actual) o
   se reordenan `negCooldownMsg`/`negDe`/`negEnCooldown` a un módulo
   `fichajes/estadoNegociacion.js` sin ciclo. Recomendado: barrel (menos
   movimiento, misma garantía).
5. **Fecha/orden de ejecución de F1**: el plan está listo
   (`FASE1_PLAN.md`); falta la autorización expresa del propietario.
