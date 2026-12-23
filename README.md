# Manager Fútbol España v1.2 (motor v4.1, FASE 1 aplicada)

Juego de gestión de fútbol español: 219 clubes reales (172 competiciones + 47
filiales), 7.034 jugadores (plantillas reales 2026/27), 4 categorías
(L1/L2/1ª-2ª RFEF), Copa del Rey, mercado, cantera, prensa, rumores,
vestuario, entrenamientos individuales y motor SUBBUTEO v4.1 con replay.

## Dos arquitecturas equivalentes (paridad demostrada con semilla)
- **Para JUGAR**: `index.html` + monolíticos `*.js` (o el HTML autocontenido).
- **Modular ES**: `es/` (módulos ≤10.240 B, 1 excepción documentada) cargada
  por `index_modulos.html`. Paridad idéntica: `tools/test_paridad_seed.js`
  (mundos idénticos con la misma semilla).

## FASE 1 aplicada (reorganización por responsabilidad)
`es/core/` y `es/futbol/` reorganizadas: 13 módulos nuevos, 70 símbolos
(45 funciones + 25 constantes) movidos con cuerpos VERBATIM, 5 ficheros
disueltos y 66 callers actualizados. Documentación: `docs/FASE1_PLAN.md`
(respuestas a los 4 puntos del revisor), `docs/auditoria/FUNCIONES_F1.json`
(conciliación símbolo a símbolo) y `docs/auditoria/CALLERS_F1.json`
(fichero a fichero). Verificación: cuerpos idénticos 70/70, paridad lógica +
semilla + grafo completo VERDES, batería completa en `docs/FASE1_PLAN.md` §5.

## Cómo jugar y probar

Ver **README_JUEGO.md** (doble clic vs HTTP, validación pre-subida).

## Estructura
- `*.js` (raíz): monolíticos por orden de carga (tactica→datos→motor→…→ui)
- `es/`: módulos ES por familia (core y futbol ya reorganizadas en F1)
- `src/`: artefacto derivado (fragmentos del HTML autocontenido)
- `docs/`: diseño, HISTORIAL_MIGRACIONES por fase, FASE 8 (informes),
  FASE1_PLAN, auditoría completa (MAPA_MODULOS, CONCILIACION, GRAFO_OBJETIVO)
- `tools/`: verificadores y tests — cadena completa: `bash tools/ci.sh`

## Mapeo al plan CHATGPT acordado
app→app/ · core(lógica)→core/ · tactica→futbol/ · motor→motor/ ·
temporada→temporada/ · desarrollo→cantera/ · vestuario→mundo/ ·
negociacion→fichajes/ · prensa→prensa/ · rumores→rumores/ · ui→interfaz/+
persistencia/ · datos(data_real/plantillas/libres)→datos/

## Limitaciones conocidas
- `es/datos/` (181 ficheros: plantillas reales de los 219 clubes) **no se
  distribuye** en este repositorio por decisión del propietario (datos de
  terceros pendientes de decisión de distribución). Es una exclusión
  deliberada, no un olvido de subida.
- Consecuencia: `index_modulos.html` (arquitectura ES) **no arranca** desde un
  clon público sin esa capa, porque `es/app/iniciarAplicacion.js` importa
  `../datos/index.js`. No es un defecto ni un test fallido: es una limitación
  documentada del conjunto de datos distribuido.
- Para jugar sin esa capa: `index.html` (doble clic, 14 monolíticos) o
  `manager-futbol-espana.html` (autocontenido, motor v4.1).
- La batería de `es/` (`tools/ci.sh`, `tools/verificar_paquete.sh`) exige
  `es/datos/` presente en local; con él, todo verde.
- `sha256sum -c CHECKSUMS.txt` en un clon público marcará `FAILED` los 181
  ficheros de `es/datos/` (no distribuidos): comportamiento esperado; en
  local con la capa presente da 457/457 OK.
- `tools/auditoria/auditoria_equilibrio.js` y los scripts de medición viven en `tools/mediciones/`;
  el calibrador legacy está DESACTIVADO con motor v4.1 (CALIB de fábrica de
  23 claves; lo detecta y sale sin tocar nada).
- `es/package.json` (`{"type":"module"}`) es lo que permite a Node ≥16 parsear
  los módulos `es/` sin flags; `package.json` raíz añade `npm test`/`npm run ci`.
