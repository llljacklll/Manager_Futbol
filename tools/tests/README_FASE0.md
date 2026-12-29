# Fase 0 — red de seguridad para `tools/importar_transfermarkt.py`

**No modifica el importador.** Solo añade pruebas, golden y una referencia. Todo se ejecuta en directorios
temporales con datos **sintéticos**; no se leen ni se escriben datos reales.

| Fichero | Para qué |
|---|---|
| `verificar_version_importador.py` | Comprueba que tu `tools/importar_transfermarkt.py` es la versión auditada (285 líneas, sha256 `fa1190be…`) y, si no, muestra las diferencias |
| `referencia/importar_transfermarkt.auditado.py` | Copia exacta de la versión auditada (para el diff y para generar golden) |
| `crear_fixture.py` | Genera entradas TM y datos base sintéticos, deterministas |
| `generar_golden.py` | Genera los golden con el importador auditado (no regenerar con una versión modificada) |
| `golden/` | Salidas de referencia (3 casos × 3 ficheros) + `MANIFEST.sha256` |
| `test_fase0_golden.py` | 10 pruebas: versión, integridad de golden, 3 casos golden, determinismo, dry-run sin escritura (también en directorio de solo lectura), cobertura del fixture |
| `mutaciones_sanity.py` | 26 cambios pequeños en la lógica; comprueba que los golden los detectan |
| `runner.py` | Utilidades comunes |

## Uso (desde la raíz del repo)
```
python3 tools/tests/verificar_version_importador.py      # 0 = coincide; 1 = difiere (muestra el diff)
python3 tools/tests/test_fase0_golden.py                 # usa tools/importar_transfermarkt.py
IMPORTADOR=ruta/otro.py SALTAR_VERSION=1 python3 tools/tests/test_fase0_golden.py   # otra versión contra los MISMOS golden
python3 tools/tests/mutaciones_sanity.py
```
Python 3.6 o superior.

## Qué documentan los golden (comportamiento ACTUAL, incluidos los defectos a corregir en fases posteriores)
- `crlf_caracterizacion`: con `data_real.js` en CRLF el importador lo convierte a LF (se corregirá con aprobación previa).
- Las medias afinadas se recortan a los límites de la categoría (`LIM`), también las conservadas.
