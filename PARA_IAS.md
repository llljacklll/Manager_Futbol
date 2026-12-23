# Guía para IAs y colaboradores — Manager Fútbol España

Léela entera antes de proponer cambios. El propietario trabaja en **español**.

## 1. Qué es esto
Juego de gestión de fútbol español (L1, L2, 1ª RFEF y 2ª RFEF, Copa). Todo en JavaScript,
sin dependencias, pensado para ejecutarse en el navegador. Motor de partido «SUBBUTEO v4.x»
(posesión por jugadas, pases, faltas, tarjetas, penaltis, córners, fueras de juego,
5 cambios en el mismo puesto, lesiones dentro del partido).

## 2. Estado del repositorio (importante)
- Repo: https://github.com/llljacklll/Manager_Futbol — rama única `main`.
- El historial se **reinició** (commit `e4de647`, «Carga inicial (sin datos reales)»).
  Si tienes un clon antiguo, **bórralo y vuelve a clonar**; no hagas push de ramas viejas.
- **Los datos reales NO están en el repo** (nombres, valores de mercado y posiciones salen de
  Transfermarkt/Wikipedia/LaLiga/RFEF y no se publican). Están en `.gitignore`:
  `data_real.js`, `plantillas27.js`, `plantillas_r1r2.js`, `libres_reales.js`, `src/datos/`,
  `src/core/data_real.*.js`, `es/datos/*` y el HTML autocontenido `manager-futbol-espana.html`.
  **Nunca los añadas ni los pegues en commits.** Ver `README_DATOS.md`.
- Consecuencia: desde GitHub no se puede jugar ni pasar el CI completo. `bash tools/ci.sh`
  sin datos ejecuta solo lo que no los necesita y termina con «CI PARCIAL (sin datos)».
  Si necesitas ejecutar el juego, **pide al propietario el HTML autocontenido** (te lo pasa por el chat).

## 3. Estructura y las 4 copias del código
El mismo código existe en varios sitios (deuda técnica conocida):

| Dónde | Qué es | ¿Se edita a mano? |
|---|---|---|
| `*.js` en la raíz (`engine.js`, `engine2.js`, `motor_partido.js`, `ui.js`…) | monolitos, orden de carga en `index.html` | **Sí** |
| `es/` | módulos ES por familia (core, motor, temporada, interfaz…), ≤10.240 B por fichero, sin ciclos | **Sí** |
| `src/` | fragmentos derivados del monolito | Sí, solo para mantenerlo igual (no es fuente) |
| `manager-futbol-espana.html` | autocontenido (no está en el repo) | No: lo regenera/ajusta el propietario |

**Regla:** cualquier arreglo de lógica debe aplicarse en **monolito + `es/` + `src/`**, y
mantener la paridad (`tools/test_paridad_logica.js`, `tools/test_paridad_seed.js` con datos).
No cambies cuerpos de funciones «de paso» al mover código.

## 4. Cómo entregar cambios
Casi ninguna IA de chat puede hacer `git push`. Entrega **así**, por orden de preferencia:
1. **Script de parche idempotente** en Python 3.6-compatible (con `--dry-run`, anclas exactas,
   aviso si no encuentra el código y sin tocar ese fichero). Modelo: `aplicar_parches_v4.2.py`
   (ya aplicado y borrado; revisa su estilo en el historial de conversaciones del propietario o pídelo).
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

## 6. Qué se ha hecho hasta ahora
- Modularización en `es/` (FASE 1 de reorganización por responsabilidad).
- Motor de partido v4.x: pases con precisión por calidad, posesión por tiempo con balón, faltas,
  amarillas/rojas (2ª amarilla = roja), penaltis, golpes francos, córners con remate, fueras de juego,
  disparos bloqueados, ventaja de campo, lesiones dentro del partido, **5 cambios solo entre jugadores del
  mismo puesto**, tirador elegido por rol/definición, llegada al área de extremos y mediapuntas.
- Pantalla «Resultado directo»: notas, minutos, goles, asistencias y tarjetas **del partido**.
- Parches v4.2: sanciones que no caducaban (`cumplirSanciones`), `vistaOfertas` con variable inexistente,
  ruta absoluta en `tools/auditoria/auditoria_equilibrio.js`, `tools/ci.sh` sin datos, `package.json`, `README_DATOS.md`.
- Repo sin datos reales, historial reiniciado, licencia MIT (código).

## 7. Objetivos de calibración del motor (no los rompas)
Medias por partido, simulando cientos de partidos (L1):
goles ≈ 2,6 (L2 ≈ 2,3; 1ª RFEF ≈ 2,2; 2ª RFEF ≈ 2,3) · pases ≈ 430-480 por equipo, precisión 80-85 %
(≈70 % en 2ª RFEF) · faltas 11-13 por equipo · amarillas 1,5-2 por equipo · rojas ≈ 0,12 por partido ·
penaltis ≈ 0,25-0,3 · córners 4-5 por equipo · cambios ≤ 5 y del mismo puesto · goles del delantero
centro ≈ 45 % (extremos ≈ 20 %, centrocampistas ≈ 25 %).
Si tocas `CALIB` o el reparto de remates, **vuelve a medir** y no entregues sin cifras.

## 8. Antes de entregar cualquier cosa, comprueba
- Sintaxis: `node --check` sobre cada `.js` tocado; módulos de `es/` con `node tools/verificarModulos.js`.
- No introduces claves, rutas locales ni datos reales (`git grep -n -E "Raphinha|Lamine Yamal"` no debe crecer).
- Cambios de lógica aplicados en las **tres** copias editables.
- Indica qué has probado y **qué no has podido probar** (p. ej. `es/` sin datos).

## 9. Problemas conocidos (pendientes)
- Cuatro copias del código; falta un script de construcción que genere `src/` y el HTML desde `es/`.
- Título del HTML dice v2.8 y los README hablan de v1.1 / motor v4.1: unificar versiones.
- Rama `else if (e.tipo === "cambio")` duplicada (inalcanzable) en la crónica de `ui.js`.
- Ficheros de diagnóstico sueltos en la raíz (`diag_*.js`, `medir_*.js`): mover a `tools/`.
- `CHECKSUMS.txt` está obsoleto.
