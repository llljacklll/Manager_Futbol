# Datos de Transfermarkt integrados — LÉEME

Zip pensado para descomprimirse **sobre la raíz de tu repo local** (`~/Dropbox/Manager_Futbol`).
Contiene los datos reales (que NO se suben a GitHub: están en `.gitignore`) y las herramientas para regenerarlos.

## Qué trae
| Ruta | Contenido |
|---|---|
| `data_real.js` | igual que el tuyo, salvo 2 clubes movidos de grupo (ver «Cambios» abajo) |
| `plantillas27.js` | `PLANTILLAS_L1` (20), `PLANTILLA_BARCA_ATLETIC`, `PLANTILLAS_L2` (22) — 1.108 jugadores de TM |
| `plantillas_r1r2.js` | `PLANTILLAS_R1` (40) y `PLANTILLAS_R2` (89) — 3.085 jugadores de TM |
| `libres_reales.js` | sin cambios (ninguno de los 50 libres figura ya en un club de TM) |
| `es/datos/*` | módulos regenerados (197 ficheros .js, todos ≤ 10.240 B) |
| `src/datos/*`, `src/core/data_real.*`, `src/core/extras_fila.00.js`, `src/MANIFEST.json` | fragmentos regenerados |
| `manager-futbol-espana.html` | juego autocontenido ya ensamblado con todo (para probar al instante) |
| `tools/importar_transfermarkt.py` | convierte las carpetas `salida-*` al formato del juego |
| `tools/aplicar_extras_loader.py` | parche del cargador (nacionalidad, fin de contrato real, id TM, dedup por id) — idempotente |
| `tools/fragmentar_datos.js` | parte los monolitos en `src/` (≤10 KiB) y actualiza el MANIFEST |
| `tools/ensamblar_html.py` | genera el HTML autocontenido desde `index.html` |
| `tools/actualizar_datos.sh` | pipeline completo para la próxima descarga de TM |
| `tools/generadores/gen_fase2_datos.js` | generador canónico de módulos ES; la ruta antigua se conserva como lanzador de compatibilidad |
| `tools/test_datosModulares.js`, `test_motor.js` | tests actualizados: 171 plantillas; fichajes del Barça según TM; límite de 5 cambios |

## Formato de fila
`[nombre, edad, pos, media, valorM, [posAlt], {n, ns, c, id}]`
`n` nacionalidad · `ns` todas (solo si hay más de una) · `c` fin de contrato (AAAA-MM-DD) · `id` id del jugador en TM.
En el juego cada jugador real tiene ahora `nacionalidad`, `nacionalidades`, `finContratoTM` y `tmId`.

## Cómo se ha decidido cada dato
- **Nombre, edad, nacionalidad, valor de mercado, posición principal y secundarias, fin de contrato, id**: de Transfermarkt.
- **Posiciones**: códigos del juego (POR, LD, DFC, LI, MCD, MC, MP, EI, ED, DC). Pivote→MCD, Mediocentro→MC, Mediapunta→MP, Interior izq./dcha.→EI/ED, Segundo delantero→DC. Genéricos (Delantero/Centrocampista/Defensa)→DC/MC/DFC.
- **Valor de mercado**: M€. Si TM no lo tiene (339 jugadores, casi todos RFEF) se estima como la mitad de la mediana del club (mínimo 0,03 M€).
- **Media (nivel 0-100)**: Transfermarkt no la tiene. En 1ª y 2ª se **conserva tu media afinada a mano** cuando el jugador ya estaba (435 en 1ª, 447 en 2ª); para el resto y para las RFEF se estima con
  `media ≈ fuerza_del_club + desfase_categoría + k·(ln valor − ln valor_medio_top11) + 0,2·(edad−27)`,
  ajustado para que la media de los 11 mejores sea la fuerza del club (+2,4 1ª, +3,7 2ª, −1,0/−1,1 RFEF), como ya estaba el juego.
  Error típico contra tus medias manuales: ≈ 1,6 puntos.
- **Contrato**: el vencimiento real de TM se guarda siempre en cada jugador (`finContratoTM`, p. ej. «2030-06-30»), pero por defecto **el contador de contrato del juego sigue siendo aleatorio** (`USAR_CONTRATOS_TM = false` en `engine.js` y `es/core/extrasFila.js`).
  Motivo: lo probé con los vencimientos reales (el 65 % de los contratos vence el 30-jun-2027) y al cerrar la primera temporada quedaban 714 agentes libres, 14 clubes con menos de 18 jugadores y 23 sin dos porteros, y 60 días después aún 20 sin dos porteros; con contratos aleatorios, 0 y 0. El mercado del juego no repone bien un vencimiento masivo. Si quieres activarlo, pon el flag a `true` (y conviene reforzar el relleno de plantillas de la IA tras `finDeTemporada`).
- **Cesiones**: TM lista al jugador en el club que lo tiene; las marcas `A:`/`D:` de antes ya no existen.
- **Duplicados**: 16 juveniles aparecen en dos plantillas en TM; el cargador deduplica por id de TM (antes por nombre+edad, lo que podía quitar a homónimos distintos).

## Cambios respecto a tus datos anteriores
- **1ª:** 523 jugadores (88 nuevos, 34 ya no están). **2ª:** 585 (138 nuevos, 51 ya no están).
- **Plantillas completas:** ahora hay datos reales para los 172 clubes (antes 155: faltaban 2 de 1ª RFEF y 15 de 2ª RFEF).
- **Posición principal distinta a la que tenías** en jugadores que ya estaban: 107 de 435 en 1ª y 178 de 447 en 2ª (TM etiqueta muchos «Mediocentro» donde tú tenías MCD/MP). Si prefieres conservar tu posición y que la de TM pase a secundaria: `python3 tools/importar_transfermarkt.py RUTA --posicion-curada`.
- **Grupos 1ª RFEF:** según TM, **UD Ourense** juega en el Grupo I y **CE Europa** en el Grupo II (en tus datos estaban al revés).
- **Fichajes proyectados:** Livaković y Adeyemi sí están en el Barça en TM; el nombre sale sin tilde («Livakovic»). ter Stegen no figura en ningún club de España en TM.

## Cómo aplicarlo
```
cd ~/Dropbox/Manager_Futbol
unzip -o /ruta/datos_relleno.zip
python3 tools/aplicar_extras_loader.py     # parche del cargador (idempotente)
bash tools/ci.sh                            # con tus datos presentes corre el CI completo
git status                                  # no deben aparecer datos como "nuevos"
git add -A && git commit -m "Cargador: nacionalidad, contrato e id de TM; test actualizados" && git push
```
Si ya aplicaste el parche del cargador antes, no pasa nada: no duplica.
Para la próxima descarga: `bash tools/actualizar_datos.sh RUTA_salida`.
