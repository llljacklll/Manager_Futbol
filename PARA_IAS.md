# Guía para IAs y colaboradores — Manager Fútbol España

Léela entera antes de proponer cambios. El propietario trabaja en **español**.

## 1. Qué es esto
Juego de gestión de fútbol español (L1, L2, 1ª RFEF y 2ª RFEF, Copa). Todo en JavaScript,
sin dependencias, pensado para ejecutarse en el navegador. Motor de partido «SUBBUTEO v4.1»
(posesión por jugadas, pases, faltas, tarjetas, penaltis, córners, fueras de juego,
5 cambios en el mismo puesto, lesiones dentro del partido).

## 2. Estado del repositorio (importante)
- Repo: https://github.com/llljacklll/Manager_Futbol. **Rama de trabajo activa:
  `optimizar-ci-test-motor`** (todo el desarrollo reciente); `main` existe y va por detrás.
  Trabaja sobre la rama activa.
- El historial se **reinició** (commit `e4de647`, «Carga inicial (sin datos reales)»).
  Si tienes un clon antiguo, **bórralo y vuelve a clonar**.
- **Los datos reales NO se publican como ficheros** (nombres, valores de mercado y
  posiciones salen de Transfermarkt/Wikipedia/LaLiga/RFEF). Están en `.gitignore`:
  `data_real.js`, `plantillas27.js`, `plantillas_r1r2.js`, `libres_reales.js`, `src/datos/`,
  `src/core/data_real.*.js`, `es/datos/*`. **Nunca los añadas ni los pegues en commits.**
  Ver `README_DATOS.md`.
- **Matiz conocido (2026-12):** `manager-futbol-espana.html` (que lleva los datos
  embebidos) quedó **trackeado** en `e848ea1` pese a estar en `.gitignore`. Hasta que
  el propietario decida (sacarlo y purgar historial, o asumirlo), no lo empeores:
  no añadas más datos reales a ningún fichero trackeado. Los tests `test_motor.js` y
  `tools/test_motor_modular.js` ya citan dos nombres reales como assertions (estado
  aceptado). `git grep -n -E "Raphinha|Lamine Yamal"` no debe **crecer**.
- Consecuencia: desde GitHub, sin los datos privados, `bash tools/ci.sh` (18 pasos,
  ES-only) falla en todos los pasos porque las suites importan `es/datos/`. Es una
  limitación conocida, no un test roto. Para ejecutar el juego, pide al propietario
  el HTML autocontenido.

## 3. Estructura y las 4 copias del código
El mismo código existe en varios sitios (deuda técnica conocida):

| Dónde | Qué es | ¿Se edita a mano? |
|---|---|---|
| `*.js` en la raíz (`engine.js`, `engine2.js`, `motor_partido.js`, `ui.js`…) | monolitos, orden de carga en `index.html` | **Sí** |
| `es/` | módulos ES por familia (core, motor, temporada, interfaz…), ≤10.240 B por fichero, sin ciclos | **Sí** |
| `src/` | fragmentos derivados de los monolitos | **No**: se regenera con `node tools/fragmentar_codigo.js` (contrato: `cat(fragmentos) == monolito` byte a byte) |
| `manager-futbol-espana.html` | autocontenido (trackeado, ver §2) | Parche in situ (o regenerar con `tools/ensamblar_html.py` en local con datos) |

**Regla:** cualquier arreglo de lógica se aplica en **monolito + `es/`** (y en el
HTML si toca interfaz); después se **regenera `src/`** con
`node tools/fragmentar_codigo.js` y se comprueba que no queda divergencia
(`git status --short src/` debe estar limpio tras regenerar). No cambies cuerpos
de funciones «de paso» al mover código. Las utilidades de paridad históricas son
`tools/test_paridad_logica.js` y `tools/test_paridad_seed.js` (necesitan datos).

## 4. Cómo entregar cambios
Casi ninguna IA de chat puede hacer `git push`. Entrega **así**, por orden de preferencia:
1. **Script de parche idempotente** en Python 3.6-compatible (con `--dry-run`, anclas
   exactas, recuento de apariciones, aviso si no encuentra el código y sin tocar ese
   fichero). Modelo: los `parche_vN.py` de las conversaciones del propietario
   (v18 es el último grande aplicado).
2. Un **`git diff` / `diff -u`** que se aplique con `git apply` o `patch -p1`.
3. Bloques de código con «INICIO / FIN» exactos para sustituir, indicando fichero y función.
Después de aplicar, el propietario hace commit y push. Indica siempre **los comandos exactos**.

Si tienes acceso real al repo (agente con credenciales): trabaja en una rama `ia/<tu-nombre>/<tema>`,
abre un Pull Request y **no hagas push a `main`**. Mensajes de commit en español, en imperativo.

## 5. Entorno del propietario (afecta a los comandos que le des)
- Windows + WSL, repo en carpeta Dropbox bajo `/mnt/c/...`. Mover `.git` con `mv` da errores de atributos WSL;
  evita `mv .git`, usa copias.
- **Git antiguo (~2.17):** no existen `git switch`, `git restore` ni `git init -b`. Usa `git checkout`,
  `git reset`, `git init && git branch -M main`.
- **Python 3.6** (no 3.7+): nada de `from __future__ import annotations`, walrus, `dataclasses`,
  `str.removeprefix`… Paquetes: `beautifulsoup4==4.12.3` (la 4.13 no instala).
- Node.js para el CI y los tests.
- Si auditas el repo con herramientas, recuerda que `rg`/`grep` respetan `.gitignore`:
  `manager-futbol-espana.html` está ignorado pero trackeado; usa `git grep` para ver su contenido.

## 6. Qué se ha hecho hasta ahora (resumen)
- Modularización completa en `es/` (fases 0-8 de reorganización; `docs/` es el archivo histórico).
- Motor de partido v4.1 (SUBBUTEO): pases con precisión por calidad, posesión por tiempo,
  faltas, tarjetas, penaltis, córners con remate, fueras de juego, lesiones, 5 cambios del
  mismo puesto, VAR, replay 2D con snapshots.
- Táctica/roles v18: el editor guarda **roles del motor** (10: `por ld li dfc mcd mc mp ei ed dc`);
  MCO≡MP y MI/MD≡MC como alias de zona; `ALIAS_ROL` traduce roles históricos de partidas
  guardadas (`mi, md, mco, box, org, seg, carr, dfcLib, lib`) al cargarlas.
- Importador de Transfermarkt (172 clubes, 4.193 jugadores, `tmId`, nacionalidad, fin de
  contrato) + scraper (`tools/transfermarkt_scraper.py`) + red de seguridad golden
  (`tools/tests/`, ver `README_FASE0.md`).
- Calendario con escudos duales, balance mensual y simulación continua hasta fecha futura.
- CI consolidado ES-only (18 pasos) en `tools/ci.sh`; suites modulares en `tools/`.
- Limpieza 7dc6b5c: borrados 10 `tools/parche_*.py` aplicados, 6 `.bak` y tests duplicados;
  `src/` se regenera con `tools/fragmentar_codigo.js`.

## 7. Objetivos de calibración del motor (no los rompas)
Medias por partido, simulando cientos de partidos (L1):
goles ≈ 2,6 (L2 ≈ 2,3; 1ª RFEF ≈ 2,2; 2ª RFEF ≈ 2,3) · pases ≈ 430-480 por equipo, precisión 80-85 %
(≈70 % en 2ª RFEF) · faltas 11-13 por equipo · amarillas 1,5-2 por equipo · rojas ≈ 0,12 por partido ·
penaltis ≈ 0,25-0,3 · córners 4-5 por equipo · cambios ≤ 5 y del mismo puesto · goles del delantero
centro ≈ 45 % (extremos ≈ 20 %, centrocampistas ≈ 25 %).
Si tocas `CALIB` o el reparto de remates, **vuelve a medir** y no entregues sin cifras.

## 8. Antes de entregar cualquier cosa, comprueba
- Sintaxis: `node --check` sobre cada `.js` tocado; módulos de `es/` con `node tools/verificarModulos.js`.
- Cambios de lógica aplicados en **monolito + `es/`** (+ HTML si es interfaz) y `src/`
  regenerado (`node tools/fragmentar_codigo.js` + `git status --short src/` limpio).
- No introduces claves, rutas locales ni datos reales nuevos (`git grep -n -E "Raphinha|Lamine Yamal"` no crece).
- Si tocas `tools/importar_transfermarkt.py`: regenera o actualiza los golden
  (`tools/tests/README_FASE0.md`) — hay una copia de referencia auditada que detecta cambios.
- Indica qué has probado y **qué no has podido probar** (p. ej. `es/` sin datos).

## 9. Problemas conocidos (pendientes, actualizados a 7dc6b5c)
1. **Decisión pendiente sobre el HTML trackeado con datos embebidos** (ver §2): sacarlo
   y purgar historial, asumirlo, o ensamblar una versión demo sin datos.
2. `src/` divergió de `ui.js` en `7dc6b5c` (regenerar con `node tools/fragmentar_codigo.js`).
   Ningún paso del CI verifica aún el contrato `cat(src)==monolito`; quedaría cablearlo.
3. CI 18/18 rojo en clon público sin `es/datos/` (sin modo «CI PARCIAL»); los golden de
   Python (`tools/tests/test_fase0_golden.py`, sí pasan sin datos) no están cableados en `ci.sh`.
4. Suites legacy en la raíz huérfanas: `test_auditoria.js` (AUD-001..009) y
   `auditoria_subbuteo.js` **no tienen puerto modular**; `test_motor.js`, `test_prensa.js`,
   `test_rumores.js`, `verificar_lesiones.js`, `verificar_sanciones.js` ya están portadas
   a `tools/` (candidatas a archivar).
5. `CHECKSUMS.txt` está obsoleto (era v1.1-f1, referencia ficheros movidos/borrados).
6. Versiones dispersas: títulos HTML v1.2, `package.json` 1.1.0, `README_JUEGO` v1.1…
   Unificar tomando `package.json` como fuente de verdad.
7. Código muerto inocuo en `motor_partido.js` (`case` de roles históricos: `dfcLib, carr,
   box, org, seg, lib`): el motor no los recibe desde v18; se conservan como red de
   seguridad. Limpieza opcional y de baja prioridad.
8. Directorios con solo README en `es/` (`es/tests/`, `es/tools/`, `es/futbol/tactica/`)
   y `es/datos/.gitkeep` sin crear (la regla `!/es/datos/.gitkeep` de `.gitignore` no
   tiene efecto).
