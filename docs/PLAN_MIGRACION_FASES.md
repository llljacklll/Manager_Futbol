<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# FASE 0 — Plan de migración por fases (v3.2.1, revisado tras validación del auditor)

> **Revisión de cifras (validación A)**: funciones top-level **323** (el 322 inicial era
> del análisis previo al fix de lesiones y quedó desincronizado en el texto); tamaños
> unificados en **KiB** (`os.path.getsize`/1024); `JG` lo referencian **8** ficheros
> de código (los 5 de datos no); `Math.random` en el motor: **22**. Todas las tablas
> de este documento y del inventario provienen de la MISMA ejecución de
> `scripts/fase0_analisis.py` sobre el mismo árbol (commit indicado en el informe).

**Estado: FASE 0 COMPLETADA. La migración (Fases 1-7) NO ha comenzado — requiere autorización.**

Base: análisis estático de los 14 monolíticos (`docs/FASE0_DATOS.json`, regenerable con
`python3 scripts/fase0_analisis.py`). 323 funciones top-level, 0 duplicados de nombre,
21 funciones muertas candidatas a eliminar, 9 ficheros con efectos de carga top-level, 0 riesgos de orden de inicialización.

## Hallazgos de la FASE 0 (ya corregidos en v3.2.1)

1. **Regresión de v3.2 detectada**: al eliminar las lesiones aleatorias post-partido (P0.4)
   quedó NINGÚN generador de lesiones. Corregido: `sortearLesionesDelMinuto()` en el bucle
   del motor (único propietario, como pide el auditor), 0.49 lesiones/partido, volcado a
   crónica con tipo+días. Verificado: `verificar_lesiones.js`.
2. **Contaminación de estado en tests**: los muestreos masivos de `simularPartidoAcciones`
   mutan `j.energia` de `JG.jugadores` sin restaurar → los checks de goles/desgaste medían
   agotamiento acumulado (2.7→1.9 entre muestras). Corregido con snapshot/restauración por
   iteración en test_motor (F13, top3) y test_subbuteo (S9).
3. **Calibrador**: conservaba la ÚLTIMA iteración aunque fuera la peor. Ahora conserva la
   mejor (distancia al centro del rango 2.5-2.85).

## Estructura de DESTINO (adaptada a los datos reales, no copiada del esquema ideal)

El esquema ideal del auditor incluye módulos que no existen (paises/, ligas extranjeras,
economía separada). La estructura real se adapta al inventario:

```
MANAGER_FUTBOL_ESPANA/
├── index.html                      # solo estructura + <script type="module" src="src/app/iniciarAplicacion.js">
├── src/
│   ├── app/                        # ← ui.js arranque + registrarEventos + navegación
│   ├── core/                       # ← engine.js base (JG, constantes, utilidades) + data_real.js (ligas/clubes)
│   │   ├── datos/                  #   ← data_real.js dividido: ligasEspana, clubesL1, clubesL2, clubesRFEF, calendarioBase
│   ├── futbol/                     # ← engine.js cálculos (mediaEfectiva, factorPosicion, valorReal...) + tactica.js
│   │   ├── tactica/                #   ← tactica.js (formaciones, huecos, instrucciones)
│   ├── motor/                      # ← motor_partido.js (41 funciones, 44 KB → ~8 módulos)
│   │   ├── partido/                #   bucle, estado, posesión, finalización
│   │   ├── balon/                  #   pases, regates, intercepciones, robos
│   │   ├── ataque/                 #   disparos, xG, centros, asistencias, penaltis
│   │   ├── defensa/                #   presión, despejes, porteros
│   │   ├── disciplina/             #   faltas, amarillas, rojas, lesiones (sortearLesionesDelMinuto)
│   │   ├── sustituciones/          #   iaSustituciones + registro participantes
│   │   ├── estadisticas/           #   registro, notas, resumenStats, snapshots
│   ├── temporada/                  # ← engine2.js: avanzarDia, jornadas, copa, supercopa, finDeTemporada
│   ├── fichajes/                   # ← negociacion.js + engine2.js mercado/ofertas/cesiones
│   ├── cantera/                    # ← desarrollo.js + engine2.js filial/ojeadores
│   ├── mundo/                      # ← vestuario_mundo.js + engine2.js eventosDiarios/destituciones
│   ├── prensa/                     # ← prensa.js
│   ├── rumores/                    # ← rumores.js
│   ├── persistencia/               # ← ui.js (guardarPartida/cargarPartida/IDB/compactar) — extraer de ui
│   └── interfaz/                   # ← ui.js (75 funciones, 184 KB → ~20 pantallas/componentes)
├── tests/                          # suites actuales reubicadas (y divididas si >10KB)
├── tools/                          # calibrar, medir, verificar_lesiones, diag_*, comprobarTamanoArchivos
└── docs/                           # FASE0_* + MAPA_DEPENDENCIAS + este plan
```

## Tabla de correspondencia (fichero antiguo → módulos nuevos)

| Antiguo | KiB | Funciones | Destino | Partes estimadas |
|---|---|---|---|---|
| tactica.js | 8.9 | 5 | futbol/tactica/ (formaciones, huecos, instrucciones, normalizar) | 2 |
| data_real.js | 15.5 | 0 (datos) | core/datos/ por competición (L1, L2, RFEF×5, calendario) | 3 |
| plantillas27.js | 40.9 | 0 (datos) | core/datos/plantillas/ (por liga, ya dividido en src/datos) | 5 |
| plantillas_r1r2.js | 97.5 | 0 (datos) | core/datos/plantillas/ (por grupo RFEF) | 10 |
| libres_reales.js | 2.8 | 0 (datos) | core/datos/libres.js | 1 |
| motor_partido.js | 45.1 | 41 | motor/ 7 submódulos (ver arriba) | 8-10 |
| engine.js | 26.9 | 29 | core/ (JG, constantes) + futbol/ (cálculos) | 5 |
| engine2.js | 122.1 | 99 | temporada/ (~25 fn) + fichajes/ (~20) + cantera/ (~15) + mundo/ (~20) + economía/ (~19) | 16-20 |
| ui.js | 180.1 | 75 | interfaz/pantallas/ (~55 fn) + persistencia/ (~8 fn) + app/ (~12 fn) | 22-24 |
| desarrollo.js | 11.1 | 19 | cantera/ + mundo/evolucion | 2 |
| vestuario_mundo.js | 12.6 | 12 | mundo/vestuario | 2 |
| negociacion.js | 16.2 | 12 | fichajes/negociacion | 2-3 |
| prensa.js | 31.8 | 17 | prensa/ (generar, ruedas, periodistas, memoria) | 5 |
| rumores.js | 23.7 | 14 | rumores/ | 3 |

## Funciones muertas candidatas (eliminar en Fase 1, tras verificación manual)

`zonaDeY, rolJugadorMotor, rolPosicion, jugadorMasCercano` (motor), `mediaEfectivaV2,
actualizarRitmo` (desarrollo), `comprobarPromesas` (vestuario), `rumorActivoSobre` (rumores),
`posicionesTxt, juegaEn` (engine), `onceTitular, asignarGoles, avanzarHastaPartidoUsuario,
aplicarSanciones, compSiguienteAbajo, compSiguienteArriba, subirDelFilial, cesionPctTexto,
MENTALIDADES, PRESIONES, avanzarHastaPartidoUI` (engine2/ui).
⚠ Verificar una a una antes de borrar (el análisis estático no ve `onclick` inline en HTML dinámico).

## Dependencias globales críticas (lo que la migración debe resolver)

- `JG` (estado completo): referenciado por 8 ficheros de código (los 5 de datos no lo tocan; corrección sobre el informe inicial que decía "los 14"). → módulo único `core/estadoGlobal.js`
  con getters; NADIE lo importa para escribir salvo temporada/persistencia.
- `Math.random()` en el motor (22 usos exactos): → `motor/aleatoriedad/crearRng.js` (P1 del auditor). Fuera del motor: engine 7, engine2 22, rumores 15, prensa 8, vestuario 6, desarrollo 4, negociacion 4 (mapa §7).
- Ejecución top-level (se ejecuta AL CARGAR, sin llamador): data_real (constantes de datos),
  engine (init JG{}), ui (arranque IIFE, window.* handlers). → convertir a init() explícitos.
- Dependencias circulares potenciales: prensa↔rumores (rumores usa 6 símbolos de prensa;
  prensa 0 de rumores — unidireccional, sin ciclo real), engine↔desarrollo (engine usa 3 de
  desarrollo; desarrollo 5 de engine — **ciclo real**: resolver extrayendo
  `grlBase/moralPct/personalidadDe` a futbol/).

## Fases (con protocolo de control tras cada una)

| Fase | Contenido | Tests de puerta |
|---|---|---|
| 1 | Carpetas + punto de entrada ES module + index.html con UN script + eliminar muertas (verificadas) | juego arranca en navegador; batería completa |
| 2 | core/ + datos/ (dividir data_real y plantillas por competición) | nuevaPartida crea 118 clubes idénticos; batería |
| 3 | futbol/ + tactica/ (extraer cálculos de engine; resolver ciclo engine↔desarrollo) | formaciones/huecos idénticos; test_subbuteo |
| 4 | motor/ (7 submódulos + RNG propio — aquí entra P1 del auditor) | test_motor + auditoría_subbuteo + medir_auditoria (M6=0, M7 determinismo) |
| 5 | temporada/ fichajes/ cantera/ mundo/ prensa/ rumores/ | batería completa + 3 temporadas sin excepciones |
| 6 | interfaz/ (pantalla a pantalla) + persistencia/ extraída de ui | humo en navegador: crear/cargar/borrar partida, jugar partido, calendario |
| 7 | auditoría: tools/comprobarTamanoArchivos.js en CI + migraciones de esquema + replay de partidas guardadas | partidas v3.2 cargan sin pérdida |

**Regla de oro (del auditor): no avanzar de fase con fallos críticos; los tests no se
rebajan — si un contrato cambia, se documenta y se sustituye (como en F5/S9/D5/A2, ya hecho).**

## Riesgos de compatibilidad

1. **Partidas guardadas**: el esquema (SCHEMA_V=2) no cambia por la migración; riesgo bajo.
   La persistencia (hoy dentro de ui.js) debe extraerse SIN tocar el formato. Fase 7 lo verifica.
2. **Scope global → ES Modules**: 323 funciones pasan de implícitamente globales a exportadas.
   Riesgo alto de olvidar un export → mitigado: el import-resolver de la Fase 1 falla en
   compile-time, no en runtime.
3. **`this` implícito y window.\* handlers**: 40+ `window.xyz =` en ui.js para onclick inline.
   → mantener como puente (app/expuestos.js) o convertir a addEventListener.
4. **Datos enormes** (plantillas_r1r2 99.8 KB): dividir por grupo respeta el límite sin
   tocar contenido (ya probado en src/datos, 10 partes).
5. **Determinismo**: la Fase 4 introduce el RNG por partido; los tests S17/D5 ya verifican
   semillas y el calibrador debe recalibrar tras el cambio (media objetivo 2.5-2.85).

## Estrategia de tests

- La batería actual (111+27+27+19+17+36 checks) es la red de seguridad de TODAS las fases;
  se ejecuta íntegra tras cada fase (protocolo del auditor, punto 9).
- Los tests siguen cargando los monolíticos en vm hasta la Fase 5; desde entonces importan
  los módulos (mismo contrato de símbolos — garantizado por la tabla de correspondencia).
- Snapshot/restauración de estado en TODOS los muestreos masivos (lección v3.2.1).
- `tools/comprobarTamanoArchivos.js` (límite 10 KB) corre en cada fase.

## Entregables de esta FASE 0

1. ✅ Inventario completo: `docs/FASE0_INVENTARIO.md` (14 ficheros, 323 funciones)
2. ✅ Mapa de dependencias: `docs/MAPA_DEPENDENCIAS.md` (matriz 14×14, duplicados, globales,
   uso por tests, Math.random por fichero, sincronía src/)
3. ✅ Datos crudos: `docs/FASE0_DATOS.json` (reutilizable por las fases siguientes)
4. ✅ Tabla de correspondencia antiguo→nuevo (este documento)
5. ✅ Funciones duplicadas: **ninguna** (0 colisiones de nombre)
6. ✅ Dependencias globales identificadas (§ arriba) + 1 ciclo real (engine↔desarrollo)
7. ✅ Plan de migración por fases con tests de puerta
8. ✅ Riesgos de compatibilidad
9. ✅ Estrategia de ejecución de tests
