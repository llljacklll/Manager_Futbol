# Cómo jugar y probar (v1.1)

## 1. JUGAR ahora (doble clic, sin instalar nada)

**`manager-futbol-espana.html`** — el juego completo autocontenido en UN
fichero. Doble clic y a jugar. Es el entregable oficial.

**`index.html`** — mismo juego, pero cargando los 14 monolíticos `*.js` de la
raíz por `<script src>` (útil para depurar en el navegador). Requiere que los
`.js` estén junto al HTML (como en este repo). Doble clic funciona.

## 2. Versión MODULAR (módulos ES, FASE 1 aplicada)

**`index_modulos.html`** carga `es/` (281 módulos; core/ y futbol/
reorganizados por responsabilidad en F1). **NO abre por doble clic**: los
módulos ES están bloqueados por `file://` (CORS del navegador). Sírvelo por HTTP:

    python3 -m http.server
    # abre http://localhost:8000/index_modulos.html

(Si lo abres por doble clic verás un aviso en la propia página explicándolo.)

## 3. Validar el paquete antes de subir / tras clonar

    bash tools/verificar_paquete.sh

Comprueba estructura, puntos de entrada, sintaxis de todos los JS, imports ES,
tamaños ≤10.240 B, batería Node (paridad + grafo + persistencia) y un smoke de
jugabilidad en navegador real con los 3 puntos de entrada. Verde = listo.

La primera vez que valida, materializa `tools/smoke_juego.js` (viene embebido
en el propio `verificar_paquete.sh`): es la utilidad de smoke reutilizable —
puedes correrla a mano contra cualquier URL:

    node tools/smoke_juego.js "http://localhost:8000/index_modulos.html"

## 4. Tests completos

    bash tools/ci.sh          # 15 pasos (incluye tests pesados)
Desde v1.2 el CI incluye `verificar_sanciones.js`: las sanciones caducan
(1 partido jugado del club = 1 partido cumplido). Antes de v1.2 la
`sancionPartidos` nunca decaía y la población sancionada crecía sin límite
(289 jugadores bloqueados a los 150 días en una liga de 7.337); con el fix
se estaciona en ~12-33. Corrección aplicada en `engine2.js`,
`es/temporada/engine2.02.js` y el HTML autocontenido (las tres
arquitecturas); `src/` es derivado y se regenera, no se parchea a mano.


## Nota conocida (no bloquea)

Si durante el replay 2D de un partido (~45 s) se repinta la vista (cambiar de
pestaña etc.), puede aparecer en consola `TypeError: Cannot read properties of
null (reading 'textContent')` en `paso()` (ui.js / es/interfaz/ui.21.repro.js).
Es un bug menor preexistente (v3.2, anterior a F1), no afecta al juego ni a
los resultados; queda registrado para una fase de UI.
