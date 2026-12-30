# Datos reales (NO incluidos como ficheros en el repositorio)

Los datos de clubes y plantillas reales (nombres, valores de mercado, posiciones)
proceden de fuentes de terceros (Transfermarkt, Wikipedia, LaLiga, RFEF) y **no se
publican** como ficheros sueltos en este repo. Están en el `.gitignore`.

## Dónde vive cada cosa

| Fichero / capa | Ubicación | ¿En el repo? |
|---|---|---|
| `data_real.js`, `plantillas27.js`, `plantillas_r1r2.js`, `libres_reales.js` | raíz | No (privados) |
| Módulos de datos ES | `es/datos/` (~197 ficheros) | No (privados) |
| Fragmentos derivados | `src/datos/` y `src/core/data_real.*.js` | No (privados) |
| Datos embebidos | `manager-futbol-espana.html` | **Sí** (ver abajo) |

## Cómo regenerarlo todo (pipeline completo)

Ver `LEEME_DATOS.md`. Resumen: `tools/transfermarkt_scraper.py` (scraping) →
`bash tools/actualizar_datos.sh RUTA_salida` (importa, parchea el cargador,
regenera `es/datos/`, `src/datos/` y ensambla el HTML autocontenido).

## Sin los datos

- `index.html` e `index_modulos.html` no arrancan (necesitan las capas anteriores).
- `bash tools/ci.sh` falla en los **18 pasos** (las suites modulares importan
  `es/datos/index.js`): es una limitación conocida del clon público, no un
  defecto. Las pruebas que SÍ corren sin datos: `python3 tools/tests/test_fase0_golden.py`.
- Para jugar, usa el HTML autocontenido (pedídselo al propietario si no lo tienes).

## Matiz importante: el HTML autocontenido está trackeado

`.gitignore` ignora `/manager-futbol-espana.html`, pero el fichero quedó
**trackeado** en el commit `e848ea1` (2026-12-29) con una copia de los datos
reales embebida (las 4 plantillas + 172 clubes). `git rm --cached` no borra
historial: la copia ya publicada seguiría en los commits anteriores. Hay una
decisión pendiente del propietario (mantener y documentar / sacar y purgar
historial / sustituir por una versión demo sin datos). Hasta entonces:
**no añadas más datos reales a ningún fichero trackeado.**
