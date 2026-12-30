# Cómo jugar y probar (v1.2)

## 1. JUGAR ahora (doble clic, sin instalar nada)

**`manager-futbol-espana.html`** — el juego completo autocontenido en UN
fichero (código + datos). Doble clic y a jugar. Es el entregable oficial.
Está trackeado en el repo (ver `README_DATOS.md`).

**`index.html`** — mismo juego cargando 14 ficheros por `<script src>`
(10 monolitos + 4 de datos). Solo arranca si los datos reales están en la
raíz (son privados, ver `README_DATOS.md`). Útil para depurar en navegador.

## 2. Versión MODULAR (módulos ES)

**`index_modulos.html`** carga `es/` (106 módulos .js por familia; el árbol
completo `es/datos/` es privado). **NO abre por doble clic**: los módulos ES
están bloqueados por `file://` (CORS). Sírvelo por HTTP:

    python3 -m http.server
    # abre http://localhost:8000/index_modulos.html

(Si lo abres por doble clic verás un aviso en la propia página explicándolo.)

## 3. Tests

    bash tools/ci.sh     # 18 pasos ES-only (ver abajo)

El CI consolidado (2026-12) ejecuta SOLO suites modulares sobre `es/`:

- Estructura: verificador de módulos, resolución de imports, fixtures del
  verificador (6/6), grafo completo.
- Motor: básico (F1-F6), F7-F12+F17-F19, calibración y VAR (F13/F20),
  estado y filiales (F14/F15), confianza (F21-A), ojeadores (F21-A),
  replay (F21-B), formaciones (F22), robustez de ciclo (F16).
- Sistemas: persistencia, lesiones, sanciones, prensa, rumores, subbuteo
  (esta última con reintento ≤3: es estadística, puede flakear ~1 de cada 3).

**Requisito:** `es/datos/` presente (privado). En un clon público sin datos
los 18 pasos fallan por imports rotos: limitación conocida, no un defecto.

Importador de Transfermarkt (no necesita datos):

    python3 tools/tests/test_fase0_golden.py        # 10 pruebas golden
    python3 tools/tests/verificar_version_importador.py
    python3 tools/tests/mutaciones_sanity.py        # 26 mutaciones detectadas por golden

Suites legacy en la raíz (`test_motor.js`, `test_auditoria.js`,
`test_prensa.js`, `test_rumores.js`, `auditoria_subbuteo.js`,
`verificar_*.js`): cargan monolitos + datos reales con `vm` y solo corren en
la máquina del propietario; la mayoría ya está portada a `tools/` (ver
`PARA_IAS.md` §9.4 para el estado exacto).

## 4. Validar el paquete antes de subir / tras clonar

    bash tools/verificar_paquete.sh

Comprueba estructura, puntos de entrada, sintaxis de todos los JS, imports ES,
tamaños ≤10.240 B, batería Node rápida y un smoke de jugabilidad en navegador
real con los 3 puntos de entrada (necesita los datos locales y Playwright si
está disponible). La primera vez materializa `tools/smoke_juego.js` (viene
embebido en el propio script) y puedes reutilizarlo a mano:

    node tools/smoke_juego.js "http://localhost:8000/index_modulos.html"

## 5. Regenerar `src/` tras editar monolitos

    node tools/fragmentar_codigo.js   # refragmenta src/ (cat(fragmentos) == monolito)
    node tools/comprobarTamanoArchivos.js src

## Nota conocida (no bloquea)

Si durante el replay 2D de un partido (~45 s) se repinta la vista (cambiar de
pestaña etc.), puede aparecer en consola `TypeError: Cannot read properties of
null (reading 'textContent')` en `paso()` (`ui.js` / `es/interfaz/reproduccionCola.js`).
Es un bug menor preexistente (v3.2, anterior a F1), no afecta al juego ni a
los resultados; queda registrado para una fase de UI.
