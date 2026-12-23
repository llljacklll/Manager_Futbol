# es/core

**Fase 1 (reorganización por responsabilidad)**: 10 módulos + índice.

| Módulo | Contenido |
|---|---|
| `estadoGlobal.js` | `JG`, `CONT` (dueño único del estado; `const` de objeto, nadie reasigna: live bindings ES) |
| `constantes.js` | `NOMBRES…PALETA`, `DIAS_TEMPORADA` |
| `utilidades.js` | `rnd, rndInt, pick, clamp, fmtM, fmtNum, fechaTexto…` |
| `jugadoresComunes.js` | `personalidadDe, grlBase, moralPct…` + `PERSONALIDADES` |
| `jugadores.js` | `nuevoJugador, posicionesDe, mediaEfectiva…` |
| `clubes.js` | `nuevoClub, coloresClub…` |
| `consultas.js` | `clasificacion, valorReal, enVentanaFichajes…` (consultas puras de JG) |
| `generarMundo.js` | `rellenarPlantilla` (world-gen puro) |
| `generarPlantillas.js` | SOLO `generarPlantilla` (F3 lo moverá a temporada) |
| `generarCantera.js` / `cargarPlantillasReales.js` | `generarCantera` / `cargarPlantillasReales` (F3) |

- Origen: monolítico `engine.js` (intacto; el juego real lo sigue cargando).
- F1 disolvió `engine.00.js` y `engine.04.js`; los cuerpos están copiados
  VERBATIM en los módulos nuevos (`docs/auditoria/FUNCIONES_F1.json`).
- Paridad funcional: `tools/test_paridad_logica.js` + `test_paridad_seed.js`.
- El índice `index.js` reexporta todo el API de la familia.
