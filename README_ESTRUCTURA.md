<!--
DOCUMENTO HISTÓRICO.
Describe la arquitectura v3.2 anterior a la migración ES Modules.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md y docs/FASE1_PLAN.md.
-->

> **ARCHIVO HISTÓRICO:** este documento describe una estructura anterior
> a la arquitectura modular ES actual. Se conserva por trazabilidad.
> Para trabajar con la versión vigente, consulta `README.md`.

# Manager Fútbol España v3.2 — Estructura del proyecto

Proyecto modularizado (v3.2, feedback usuario): **ningún fichero fuente supera 10 KB**
para facilitar la auditoría externa. El entregable al usuario sigue siendo UN solo
HTML autocontenido (`manager-futbol-espana.html`) que se ensambla desde las partes.

## Mapa de directorios

```
scripts/
├── modularizar.py        # parte los JS en trozos ≤10KB → game/src/** + MANIFEST.json
│                         #    (verificación byte a byte: cat(partes) == original)
├── ensamblar.py          # ensambla el HTML final desde las PARTES (o monolíticos)
├── game/                 # FUENTE REAL (monolítica, para editar y testear en Node)
│   ├── index.html        # shell HTML + CSS (18 KB, el único >10KB: es la carcasa)
│   ├── tactica.js        # formaciones × huecos con coords compartidas UI↔motor (8.9 KB)
│   ├── data_real.js      # ligas, clubes, calendario base 2026-27
│   ├── plantillas27.js   # plantillas reales L1/L2
│   ├── plantillas_r1r2.js# plantillas 1ª/2ª RFEF
│   ├── libres_reales.js  # agentes libres 2026
│   ├── motor_partido.js  # MOTOR DE PARTIDO: posesiones, xG, VAR, disciplina v3.2
│   ├── engine.js         # motor base: jugadores, contratos, lesiones, fichajes
│   ├── engine2.js        # liga: jornadas, copa, supercopa, entrenos, mercado
│   ├── desarrollo.js     # progresión, cantera, filial
│   ├── vestuario_mundo.js# vestuario, líderes, moral
│   ├── negociacion.js    # negociaciones de fichajes
│   ├── prensa.js         # prensa, ruedas, periodistas
│   ├── rumores.js        # rumores y filtraciones
│   ├── ui.js             # TODA la interfaz (180 KB → 23 partes en src/ui/)
│   ├── src/              # ★ PROYECTO MODULARIZADO (82 partes ≤9.8 KB)
│   │   ├── MANIFEST.json #   orden EXACTO de concatenación por módulo
│   │   ├── core/         #   tactica + data_real (3 partes)
│   │   ├── datos/        #   plantillas + libres (16 partes)
│   │   ├── motor/        #   motor_partido (6 partes)
│   │   ├── sim/          #   engine (3 partes)
│   │   ├── liga/         #   engine2 (16 partes)
│   │   ├── extras/       #   desarrollo+vestuario+negociacion+prensa+rumores (14 partes)
│   │   └── ui/           #   ui (23 partes)
│   ├── test_motor.js         # 110 checks funcionales
│   ├── test_subbuteo.js      # 17 checks tácticos (S1-S17)
│   ├── test_auditoria.js     # 27 checks de auditoría v2.8
│   ├── test_prensa.js        # 8 requisitos prensa
│   ├── test_rumores.js       # 10 requisitos rumores
│   ├── auditoria_subbuteo.js # 37 checks independientes
│   ├── calibrar_motor.js     # calibración de goles/xG (escribe CALIB)
│   ├── medir_auditoria.js    # mediciones M1-M7 para el auditor externo
│   └── medir_desgaste.js     # calibración de fatiga
└── game/src/MANIFEST.json    # ← generado; NO editar a mano
```

## Reglas de modificación (IMPORTANTE)

1. **Edita siempre los monolíticos** (`game/*.js`), nunca las partes de `src/`.
2. Tras editar: `python3 scripts/modularizar.py` (reparte y verifica byte a byte).
3. Luego: `python3 scripts/ensamblar.py` (regenera el HTML desde las partes).
4. Ejecuta los tests: `cd scripts/game && node test_motor.js` (y el resto).
5. Actualiza este README si cambias la estructura.

## Orden de carga (MANIFEST.json)

`core` → `datos` → `motor` → `sim` → `liga` → `extras` → `ui`

Dentro de cada módulo, las partes se concatenan en orden numérico
(`tactica.00.js`, `tactica.01.js`, …). El orden replica EXACTAMENTE la
concatenación monolítica original: mismas funciones, mismo scope global.

## Cambios v3.2 (los "por qué" de cada módulo)

### motor_partido.js — P0 del auditor externo
- **P0.1 Registro de participantes**: `simularPartidoAcciones` devuelve
  `registro` con TODOS los que jugaron (titulares, entrados, sustituidos,
  expulsados) y sus stats. Los sustituidos vuelven a `banquillo` con
  `_salioEn` (antes se perdían → 101 goles fantasma/300 partidos; ahora M6=0).
- **P0.2 Falta → posesión al agredido**: `regatear` devuelve
  `{faltaDelDefensor:true}` y la posesión NO cambia (antes el infractor
  robaba el balón). Solo el robo limpio cambia la posesión.
- **P0.3 Segunda amarilla → roja**: `expulsar()` saca al jugador de
  `eq.jug` (equipo con uno menos), suceso `roja` con motivo.
- **P0.4 Fatiga única**: desgaste del motor recalibrado (0.13/paso base,
  presión ±); ELIMINADO el segundo coste plano de engine2 (0.34/min) y las
  tarjetas/lesiones aleatorias post-partido (las amarillas del motor ahora
  SÍ se vuelcan a la ficha del jugador).

### engine2.js — un solo simulador
- `jugarPartidoEquipo` ahora SOLO contabiliza: minutos y notas desde el
  registro (fin del fallback aleatorio de notas de sustituidos), fatiga
  suave 0.06/min (el grueso lo pone el motor).
- `avanzarDia` NO simula el partido del usuario (queda pendiente para
  «⚽ Jugar partido»); los tests/fin de temporada usan `_SIMULACION_MASIVA`.
- `huecosDelClub()`: posiciones editadas por el usuario (`huecosCustom`)
  usadas por alineación y motor.
- Entrenamiento de posición: foco "posicion" + `diasAdaptacionPosicion()`
  (cercanía de línea/banda, polivalencia, edad) + `asignarEntrenoPosicion()`.
- `factorPosicion`: posición secundaria = 1.0 (sin penalización).

### ui.js — UX pedida por el usuario
- Botón único «▶ Avanzar el día» ↔ «⚽ Jugar partido» (se convierte el día
  de partido; `jugarMiPartidoPendiente` simula solo mi partido).
- Pestaña **📅 Calendario**: mes a mes con todos mis partidos (liga+copa+
  supercopa); jugados con resultado (clic → resumen); clic en futuro →
  simular día a día hasta esa fecha.
- Pestaña **👥 Alineación inicial** con dos subapartados:
  - *Alineación*: campo + banquillo, arrastrar para intercambiar/meter.
  - *Táctica*: editor de posiciones (sin nombres), franjas diferenciadas
    DEFENSA/MEDIOCAMPO/CREACIÓN/ATAQUE; arrastrar una posición la
    reasigna al rol dominante de la zona; el motor usa esas coords.
- Borrar partida limpia TAMBIÉN IndexedDB (antes solo localStorage →
  la partida reaparecía).
- Noticias: guard contra `undefined` + deduplicación por título.
- Cabeceras «OVR (base)» que aclaran media efectiva vs base; badges de
  estado sin cortes; scroll-margin-top bajo la barra sticky.

## Tests (todos en verde en v3.2)

| Suite | Checks | Comando |
|---|---|---|
| Motor funcional | 110/110 | `node test_motor.js` |
| Táctico SUBBUTEO | 17/17 (27 ✓) | `node test_subbuteo.js` |
| Auditoría v2.8 | 27/27 | `node test_auditoria.js` |
| Prensa | 8/8 | `node test_prensa.js` |
| Rumores | 10/10 | `node test_rumores.js` |
| Auditoría independiente | 37 checks | `node auditoria_subbuteo.js` |
| Calibración | 2.4-2.9 goles/partido | `node calibrar_motor.js` |

Cambios de contratos en tests (documentados): S9 mide desgaste sobre
titulares+salidos (los sustituidos ya no están en `eq.jug`); check de
polivalencia ahora exige factor 1.0; A2/E5 con ventana de regex ampliada
y criterio de muestra n=0; D5 con N=60 (ruido estadístico).

## FASE 0 completada (v3.2.1) — auditoría de arquitectura

`docs/` contiene el inventario y el mapa de dependencias pactados con el
auditor externo (sin modificar la arquitectura del juego):

- `docs/FASE0_INVENTARIO.md` — 14 ficheros, 323 funciones, constantes por fichero
- `docs/MAPA_DEPENDENCIAS.md` — §12 riesgos de orden (formulación auditor) + §13b taxonomía de efectos de carga ES Modules
- `es/` — FASE 1A (autorizada): andamio de módulos ES (16 dirs con README + `app/iniciarAplicacion.js`); 1B/1C no autorizadas
- `index_modulos.html` — entorno experimental de módulos (UN `<script type="module">`); el juego real sigue siendo el HTML autocontenido
- `tools/verificarModulos.js` — verificador real de módulos ES (resuelve imports, ciclos por DFS, sintaxis con parser de Node, bytes UTF-8 ≤10.240, conservador) + `tools/test_verificarModulos.js` (6/6)
- `docs/FASE1A_DISENO.md` / `docs/INFORME_FASE1A.md` — diseño con condiciones A/B/C del auditor + informe de ejecución
- `docs/MAPA_DEPENDENCIAS.md` — matriz de uso 14×14, estado global, Math.random
  por fichero, uso por tests, sincronía src/↔monolíticos
- `docs/FASE0_DATOS.json` — datos crudos (reutilizables en Fases 1-7)
- `docs/PLAN_MIGRACION_FASES.md` — correspondencia antiguo→nuevo, 7 fases,
  riesgos, estrategia de tests. **La migración NO ha empezado: requiere
  autorización del auditor.**

Hallazgos v3.2.1 (corregidos): lesiones sin productor tras P0.4 (regresión)
→ generadas ahora por el bucle del motor (0.49/partido); contaminación de
energía en los muestreos de tests (snapshot/restauración por iteración);
calibrador conserva la mejor iteración. Batería (commit a2f311a): motor 111/111, subbuteo 27,
auditoría 27, prensa 19, rumores 17, aud. independiente 36, M6=0.

`tools/comprobarTamanoArchivos.js` — verifica el límite de 10 KB (CI).

## Entregables

- `download/manager-futbol-espana.html` — el juego completo (autocontenido).
- `download/manager-futbol-espana-v3.2/` — proyecto modularizado completo
  (fuente + partes + tests + scripts + este README).
