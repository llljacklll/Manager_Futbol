# Pipeline de datos de Transfermarkt — LÉEME

Cómo se extraen, transforman y regeneran los datos reales del juego
(que NO se suben a GitHub: ver `README_DATOS.md`). Documento operativo
vigente; sustituye a la antigua nota de entrega del zip `datos_relleno`.

## 1. Cadena completa

```
tools/transfermarkt_scraper.py        # 1. scraping TM → salida-*/ (con caché reanudable)
bash tools/actualizar_datos.sh RUTA [--posicion-curada]   # pasos 2-6 de una vez:
  ├─ 2. python3 tools/importar_transfermarkt.py RUTA      # → data_real.js, plantillas27.js, plantillas_r1r2.js
  ├─ 3. python3 tools/aplicar_extras_loader.py            # parche del cargador (idempotente)
  ├─ 4. node tools/generadores/gen_fase2_datos.js         # regenera es/datos/
  ├─ 5. node tools/fragmentar_datos.js                    # regenera src/datos/ + MANIFEST
  └─ 6. python3 tools/ensamblar_html.py                   # ensambla manager-futbol-espana.html
```

`tools/actualizar_datos.sh` hace antes una copia de seguridad de los datos
actuales en `_backup_datos/`. Para operaciones largas con bloqueo y control
de estado existe `tools/coordinar_actualizacion.py` (+ `backup_actualizacion.py`
y `restaurar_backup.py`).

`tools/gen_fase2_datos.js` (raíz de `tools/`) es solo un lanzador de
compatibilidad; la implementación única está en `tools/generadores/`.

## 2. Scraper (`tools/transfermarkt_scraper.py`)

- Extrae clubes y jugadores de Primera, Segunda, 1ª Federación y 2ª Federación
  (y otras ligas: `--pais top5 --nivel 1`). Requisitos:
  `pip install requests beautifulsoup4 lxml openpyxl`.
- Reanudable: cada página baja a `./cache`; si se corta, se relanza igual.
- Aviso: TM restringe el scraping automatizado; pausas largas, uso personal.
- Salida JSON + CSV en `salida-*/` (ignorado por `.gitignore`).

## 3. Formato de fila

`[nombre, edad, pos, media, valorM, [posAlt], {n, ns, c, id}]`
`n` nacionalidad · `ns` todas (solo si hay más de una) · `c` fin de contrato
(AAAA-MM-DD) · `id` id del jugador en TM.
En el juego cada jugador real tiene `nacionalidad`, `nacionalidades`,
`finContratoTM` y `tmId`.

## 4. Cómo se decide cada dato

- **Nombre, edad, nacionalidad, valor, posición principal y secundarias,
  fin de contrato, id**: de Transfermarkt.
- **Posiciones**: códigos del juego (POR, LD, DFC, LI, MCD, MC, MP, EI, ED, DC).
  Pivote→MCD, Mediocentro→MC, Mediapunta→MP, Interior izq./dcha.→EI/ED,
  Segundo delantero→DC. Genéricos→DC/MC/DFC.
- **Valor de mercado**: M€; si TM no lo tiene, se estima como la mitad de la
  mediana del club (mínimo 0,03 M€).
- **Media (0-100)**: TM no la da. Se conserva la media afinada a mano cuando
  el jugador ya estaba; para el resto se estima con
  `media ≈ fuerza_del_club + desfase_categoría + k·(ln valor − ln valor_medio_top11) + 0,2·(edad−27)`.
- **Contrato**: el vencimiento real se guarda siempre (`finContratoTM`), pero
  el contador del juego sigue aleatorio (`USAR_CONTRATOS_TM = false` en
  `engine.js` / `es/core/extrasFila.js`): un vencimiento masivo real (65 %
  el 30-jun) colapsaba el mercado en pruebas (714 agentes libres, clubes sin
  18 jugadores). Activarlo exige reforzar el relleno de plantillas de la IA.
- **Cesiones**: TM lista al jugador en el club que lo tiene; no hay marcas A:/D:.
- **Duplicados**: juveniles en dos plantillas se deduplican por `tmId`.

## 5. Posición curada

Si prefieres conservar tu posición manual y pasar la de TM a secundaria:

    python3 tools/importar_transfermarkt.py RUTA --posicion-curada

## 6. Red de seguridad del importador (FASE 0 golden)

`tools/importar_transfermarkt.py` está congelado como **versión auditada**
(285 líneas, sha256 `fa1190be…`). Todo el sistema vive en `tools/tests/`
(descrito en `README_FASE0.md` de esa carpeta):

    python3 tools/tests/verificar_version_importador.py   # 0 = coincide
    python3 tools/tests/test_fase0_golden.py              # 10 pruebas (datos sintéticos)
    python3 tools/tests/mutaciones_sanity.py              # 26 mutaciones detectadas

`tools/tests/referencia/importar_transfermarkt.auditado.py` es una copia
exacta del importador auditado (intencionada: detecta cambios silenciosos).
No regeneres los golden con una versión modificada sin aprobarlo antes.

## 7. Aplicar una descarga nueva (resumen)

```
cd ~/Dropbox/Manager_Futbol
python3 tools/transfermarkt_scraper.py      # o la descarga que ya tengas
bash tools/actualizar_datos.sh RUTA_salida
bash tools/ci.sh                            # con datos presentes, 18 pasos
git status                                  # los datos privados no deben aparecer como nuevos
```
