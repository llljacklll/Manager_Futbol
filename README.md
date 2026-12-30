# Manager Fútbol España v1.2 (motor SUBBUTEO v4.1)

Juego de gestión de fútbol español: 219 clubes (172 con plantilla real de
Transfermarkt + 47 filiales), 7.034 jugadores, 4 categorías (L1 / L2 /
1ª-2ª RFEF), Copa del Rey, mercado, cantera, prensa, rumores, vestuario,
entrenamientos individuales y motor de partido SUBBUTEO v4.1 con replay 2D.
100 % JavaScript de navegador, sin dependencias.

## Los cuatro puntos de entrada

| Punto de entrada | Qué carga | Requisito |
|---|---|---|
| `manager-futbol-espana.html` | Todo inline (código + datos) | Ninguno: doble clic y a jugar |
| `index.html` | 14 `<script src>`: 10 monolitos + 4 ficheros de datos | Los datos reales en la raíz (privados) |
| `index_modulos.html` | `es/` (módulos ES) por `<script type="module">` | `es/datos/` (privado) + servir por HTTP |

## Arquitectura: cuatro copias del mismo código (deuda técnica conocida)

| Copia | Qué es | ¿Se edita? |
|---|---|---|
| `*.js` raíz (10 monolitos: `engine`, `engine2`, `motor_partido`, `tactica`, `ui`, `prensa`, `rumores`, `negociacion`, `desarrollo`, `vestuario_mundo`) | Fuente clásica, orden de carga en `index.html` | **Sí** |
| `es/` (106 módulos ES por familia) | Fuente modular, la que ejecuta el CI | **Sí** |
| `src/` (fragmentos ≤10.240 B + `MANIFEST.json`) | Derivada de los monolitos: `cat(fragmentos) == monolito` | **No**: regenerar con `node tools/fragmentar_codigo.js` |
| `manager-futbol-espana.html` | Autocontenido (código + datos embebidos) | Parche in situ o regenerar con `python3 tools/ensamblar_html.py` (con datos presentes) |

**Regla de edición:** un cambio de lógica se aplica en **monolito + `es/`**
(y en el HTML si toca interfaz), y después se regenera `src/` con
`tools/fragmentar_codigo.js`. Nunca se editan los fragmentos a mano.

## Cómo jugar y probar

Ver **README_JUEGO.md** (doble clic vs HTTP, validación pre-subida).

## Estructura del repositorio

- `*.js` raíz — 10 monolitos del juego.
- `es/` — módulos ES por familia (`core`, `futbol`, `motor`, `temporada`,
  `interfaz`, `cantera`, `mundo`, `fichajes`, `prensa`, `rumores`, `app`,
  `persistencia`) + `es/datos/` (privado, no se distribuye).
- `src/` — artefacto derivado de los monolitos (ver arriba).
- `tools/` — CI (`ci.sh`), suites modulares de tests, pipeline de datos
  (scraper + importador de Transfermarkt + golden), verificación de paquete
  y archivo histórico de migraciones (`tools/migraciones/historico/`).
- `docs/` — documentación **histórica** de las fases de migración y
  auditorías (ver `docs/README.md`, índice clasificado).
- Raíz: `PARA_IAS.md` (guía para IAs), `README_JUEGO.md`, `README_DATOS.md`,
  `LEEME_DATOS.md` (pipeline de datos), `PENDIENTE_PROGRESS.md`.

## Datos reales

Los datos de terceros (Transfermarkt/Wikipedia/LaLiga/RFEF) **no se publican
como ficheros**: están en `.gitignore` (`data_real.js`, `plantillas27.js`,
`plantillas_r1r2.js`, `libres_reales.js`, `es/datos/`, `src/datos/`).
Detalles y pipeline completo en `README_DATOS.md` y `LEEME_DATOS.md`.
El HTML autocontenido está trackeado desde `e848ea1` con una copia de los
datos embebida (decisión pendiente de revisión, ver README_DATOS.md).

## CI y tests

```bash
bash tools/ci.sh                                 # 18 pasos ES-only (requiere es/datos/ local)
python3 tools/tests/test_fase0_golden.py          # 10 pruebas golden del importador (sin datos)
node tools/verificarModulos.js                    # verificador estructural de es/
bash tools/verificar_paquete.sh                   # validación pre-subida (local, con datos)
```

Limitación conocida: en un clon público sin `es/datos/`, los 18 pasos del CI
fallan por imports rotos (los datos son privados). Es comportamiento esperado,
no un defecto del código.

## Versiones

Juego v1.2 · motor SUBBUTEO v4.1 · CI ES-only (18 pasos, consolidado 2026-12).
La fuente de verdad de la versión es `package.json` (pendiente: subirlo a
1.2.0 para cuadrar con los títulos de los HTML).
