<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# FASE 1 — Diseño detallado (A, B y C)

Estado: **FASE 1A EJECUTADA** (autorizada por el auditor con 8 condiciones, ver
§"Registro de ejecución 1A"). **FASE 1B y 1C: NO autorizadas, no ejecutadas.**

Correcciones sobre el diseño anterior (autodetectadas al ejecutar):
- Errata propia corregida: `SCHEMA_V` vive en **ui.js:12** (no en engine.js); el
  andamio 1A NO duplica constantes de versión — el propietario sigue siendo el
  monolítico hasta que su fase lo convierta.
- En el código NO existe constante de versión del motor (solo comentarios
  "SUBBUTEO 3.0/3.1"); cuando se cree, vivirá en `es/motor/`.

---

## FASE 1A — Preparación (crear estructura y punto de entrada, SIN mover funciones)

### Objetivo

Crear el andamiaje de la arquitectura destino (carpetas + página de módulos +
punto de entrada) conviviendo con el sistema actual. **Cero cambios de
comportamiento, cero funciones movidas, cero funciones eliminadas.**

### Pasos del diseño (lo autorizado)

1. **Carpetas** bajo `scripts/game/es/` (prefijo que evita chocar con `src/`,
   artefacto derivado — ver `ESTADO_SRC.md`):
   `app/ core/ datos/ futbol/ futbol/tactica/ motor/ temporada/ fichajes/
   cantera/ mundo/ prensa/ rumores/ persistencia/ interfaz/ tests/ tools/`
   Cada una con `README.md` de responsabilidad y propietario actual (§15 del
   MAPA). Sin módulos vacíos sin contenido (regla del auditor).

2. **Punto de entrada** `es/app/iniciarAplicacion.js`: andamio mínimo que
   exporta metadatos de la fase (`FASE_1A`, `infoAndamio()`). **No duplica**
   `SCHEMA_V` ni ninguna constante del juego.

3. **`index_modulos.html`** (entorno experimental independiente): copia de
   `index.html` cuyo marcador se sustituye por UN solo
   `<script type="module" src="./es/app/iniciarAplicacion.js">`. El
   `index.html` del juego y el HTML autocontenido entregable NO se tocan.

4. **`tools/verificarModulos.js`** (condición C del auditor): resolutor REAL
   de imports (no regex de texto): resuelve especificadores relativos con y
   sin extensión (`./x`, `../y/x.js`, `dir/` → `index.js`), construye el
   grafo completo, detecta ciclos directos e indirectos por DFS con pila de
   evaluación, valida sintaxis con el parser real de Node (copia `.mjs`
   temporal + `node --check`) y mide **bytes UTF-8 reales en disco**
   (límite 10.240 B). Comportamiento conservador: bare specifiers no
   resolubles, `import()` dinámico o cualquier caso no analizable → error y
   exit 1 (nunca "sin ciclos" por omisión). Los imports hacia fuera de `es/`
   (frontera con monolíticos) se avisan explícitamente y no se analizan.
   Acompañado de `tools/test_verificarModulos.js`: runner con 6 fixtures
   (verde, ciclo directo, ciclo indirecto A→B→C→A, import roto + bare
   specifier, tamaño>10.240 B + sintaxis rota, import dinámico conservador).

### Condiciones del auditor incorporadas al diseño

- **A (aislamiento del piloto)**: aplicable a 1B. `index_modulos.html` ya es
  el entorno experimental independiente; en 1B el módulo piloto NO se cargará
  junto al monolítico que declara el mismo símbolo: la página experimental
  solo carga módulos ES, y el juego real (HTML autocontenido) sigue cargando
  solo monolíticos. El puente `globalThis`, si se usa, tiene un único
  propietario del dato (el módulo ES es la fuente; el global es referencia
  de solo lectura para el código legacy no convertido). Queda prohibida toda
  escritura al global desde código legacy.
- **B (efectos de carga)**: taxonomía completa en MAPA_DEPENDENCIAS §13b.
  Resumen: 9 ficheros con efectos de carga; 7 solo construyen datos (const
  con literales); `data_real.js` tiene 1 efecto condicionado al entorno
  (`if (typeof module !== "undefined")` → desaparece al convertir); las 46
  asignaciones `window.X = fn` de ui.js NO son efectos de carga (están
  dentro de funciones). Ningún fichero toca el DOM ni registra eventos al
  cargar. La 1A no cambia ninguno de estos comportamientos (verificado:
  diff 0 en los 14 monolíticos).
- **C (verificador de verdad)**: implementado como se describe arriba y
  probado con casos positivos y negativos (6/6).

### Registro de ejecución 1A (commit de partida 9540d7b)

| # | Condición del auditor | Resultado |
|---|---|---|
| 1 | Carpetas y READMEs | ✅ 16 directorios `es/*` con README (responsabilidad + propietario actual §15) |
| 2 | `index_modulos.html` experimental | ✅ creado (1 solo `<script type=module>`, título propio, comentario de aviso); `index.html` intacto |
| 3 | `verificarModulos.js` + pruebas pos/neg | ✅ 6/6 fixtures (ciclo directo A→A, indirecto A→B→C→A, import roto, bare specifier, 10.272 B>10.240, sintaxis rota, import() dinámico conservador) + `es/` real en verde |
| 4 | `manager-futbol-espana.html` sin cambios | ✅ sha256 idéntico `5c6c7a7d…` (antes y después) |
| 5 | Ninguna función movida/borrada/reescribita | ✅ `git diff 9540d7b` vacío en los 14 monolíticos + tests + tools previas |
| 6 | Motor/RNG/tácticas/guardado intactos | ✅ mismo diff vacío; `verificar_lesiones` y batería en verde |
| 7 | Listado de archivos | ✅ ver informe FASE 1A (abajo en este mismo commit) |
| 8 | Batería completa + comparación con commit partida | ✅ motor 111/111 · subbuteo 27/27 · auditoría 27 OK exit 0 · prensa 19/19 · rumores 17/17 · aud. indep. 36 ✓ exit 0 · lesiones OK · src/ 82 ≤10 KB · verificarModulos 6/6 · smoke navegador juego 0 errores · smoke index_modulos (vía `http://`, los módulos no cargan por `file://` — R1 confirmada y documentada) 0 errores, módulo descargado (200) y ejecutado |

Hallazgos reportados durante la ejecución (no bloqueantes, preexistentes):
- `tools/comprobarTamanoArchivos.js` ejecutado sobre la RAÍZ del juego
  reporta **20/112 ficheros >10 KB** (los 14 monolíticos, tests e
  `index.html` 18,3 KiB incluidos). Preexistente desde la FASE 0: la tool
  se creó para vigilar `src/` (82 partes ≤10 KB, cumple) y los nuevos
  ficheros activos. No se ha modificado (no estaba en el alcance autorizado
  de la 1A); propuesta: en 1B+ se decide si la raíz entera debe cumplir el
  límite o solo el código activo nuevo (`es/`).
- `auditoria_subbuteo.js` (auditoría independiente) es **no determinista**
  (usa `Math.random` sin seed): en 13 corridas, G1 siempre ✓ pero C1/E1
  fallan intermitentemente por márgenes de 1 punto en umbrales
  estadísticos justos (p.ej. 24% vs ≥25%; 67 vs 64 con umbral +3). No se
  han relajado umbrales (regla del auditor); la corrida certificada pasó
  36/36 exit 0. Propuesta para 1B+: inyectar el RNG con seed también en
  las tools (P1 del auditor ya anotado en el PLAN).

### Criterios de aceptación 1A — verificación

- [x] Carpetas con README de responsabilidad, sin ficheros vacíos (16 dirs, 1 módulo ES activo)
- [x] `index_modulos.html` carga con UN solo script module (vía `http://`)
- [x] `verificarModulos.js` existe, pasa y sus pruebas negativas fallan correctamente
- [x] Juego y batería sin cambios (sha256 entregable + diff 0 + batería completa)
- [x] Listado de archivos creado/modificado entregado (informe del commit)

---

## FASE 1B — Prueba modular (NO AUTORIZADA: diseño provisional)

### Objetivo

Demostrar el pipeline completo ES Modules de extremo a extremo con el bloque más
seguro posible, manteniendo el juego 100% funcional.

### Bloque elegido: `libres_reales.js` (2.8 KiB, 0 funciones, 0 refs a JG)

Justificación (del inventario): fichero de datos **pequeño, sin funciones,
sin dependencias y sin escrituras**. Solo `engine` usa su símbolo
(`LIBRES_2026`). Hoja más externa del grafo de dependencias.

### Diseño conforme a la condición A (aislamiento, sin doble fuente de verdad)

1. Crear `es/datos/libresReales.js` con el array literal exacto + `export`.
2. `es/app/iniciarAplicacion.js` importa el módulo y publica el puente:
   `import { LIBRES_2026 } from "../datos/libresReales.js";`
   `globalThis.LIBRES_2026 = LIBRES_2026; // referencia de solo lectura para legacy`
3. **Sin doble carga**: `index_modulos.html` (experimental) carga SOLO el
   módulo ES; el juego real (HTML autocontenido) sigue cargando SOLO el
   monolítico. Nunca ambos en la misma página. Cuando en fases posteriores
   el monolítico `libres_reales.js` desaparezca de la concatenación, el
   módulo ES pasa a ser la única fuente (propietario: `es/datos/`).
4. Contrato de datos: nuevo `es/tests/testLibresReales.js` (longitud del
   array + 3 jugadores concretos + inmutabilidad del export) para detectar
   divergencia módulo↔monolítico; además `fase0_analisis.py` §8 seguirá
   verificando la sincronía src/↔monolíticos.

### Criterios de aceptación 1B (borrador para el auditor)

- [ ] Navegador ejecuta `index_modulos.html` con el módulo ES y `LIBRES_2026`
      accesible desde el puente, sin cargar el monolítico en esa página.
- [ ] El juego autocontenido sigue funcionando (monolítico intacto).
- [ ] Batería completa verde + `verificarModulos` verde.
- [ ] Test de contrato del módulo pasa y evidencia que no hay duplicación
      de fuente (una sola declaración del array en cada mundo).

---

## FASE 1C — Compatibilidad y limpieza (NO AUTORIZADA: diseño provisional)

### 1C.1 Handlers `window.*` (46 en ui.js — lista completa en MAPA §14.2)

1. Crear `es/app/expuestos.js`: módulo que importa las funciones UI y las
   asigna a `globalThis` (puente explícito, único sitio autorizado).
2. Migración incremental: `onclick="fn(...)"` en template strings →
   `addEventListener` con delegación por contenedor. Los 40 handlers
   dinámicos (MAPA §14.3) se registran en `expuestos.js` hasta su conversión.

### 1C.2 Referencias indirectas (checklist)

- [ ] `grep -o 'on[a-z]*="[a-zA-Z_$]*(' *.js index.html` → cada handler en
      `expuestos.js` o con `addEventListener`.
- [ ] Los 46 `window.*` de §14.2 con entrada en la tabla de correspondencia.
- [ ] `verificarModulos.js` extendido: ningún `onclick` generado apunta a un
      símbolo sin exportar.

### 1C.3 Eliminación de funciones muertas (solo tras verificación individual)

Las 21 candidatas (MAPA §5). Por cada una: grep exhaustivo (incluidos
template strings) → confirmar que ningún test/tool/auditoría la usa →
eliminar del monolítico → regenerar `src/` → batería completa → registrar
en `docs/HISTORIAL_MIGRACIONES.md` (se creará en 1B) fichero, función,
líneas y evidencia. Si UNA verificación falla, la función se conserva y se
documenta por qué.

**Orden propuesto** (menor a mayor riesgo): constantes huérfanas
(`MENTALIDADES`, `PRESIONES`) → ui (`avanzarHastaPartidoUI`) → engine2 flujo
antiguo (`avanzarHastaPartidoUsuario`, `asignarGoles`, `onceTitular`) → resto.

### Criterios de aceptación 1C (borrador)

- [ ] `expuestos.js` opera y los 46 handlers responden en navegador.
- [ ] 21 candidatas verificadas una a una: eliminadas o conservadas con evidencia.
- [ ] `src/` regenerado tras cada eliminación (verificación byte a byte §8 verde).
- [ ] Batería completa + smoke navegador tras cada eliminación.
- [ ] Partida guardada v3.2 carga y juega (formato intacto).
