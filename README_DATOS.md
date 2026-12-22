# Datos reales (NO incluidos en el repositorio)

Los datos de clubes y plantillas reales (nombres, valores de mercado, posiciones)
proceden de fuentes de terceros (Transfermarkt, Wikipedia, LaLiga, RFEF) y **no se
publican** en este repo. Están en el `.gitignore`.

Para jugar o ejecutar el CI completo, copia tus datos en su sitio:

| Fichero | Ubicación |
|---|---|
| `data_real.js`, `plantillas27.js`, `plantillas_r1r2.js`, `libres_reales.js` | raíz del repo |
| Módulos de datos ES | `es/datos/` |
| Fragmentos derivados | `src/datos/` y `src/core/data_real.*.js` |
| Juego autocontenido | `manager-futbol-espana.html` |

Sin los datos, `bash tools/ci.sh` ejecuta solo los pasos que no los necesitan y
termina con "CI PARCIAL (sin datos)".
