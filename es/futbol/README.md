# es/futbol

**Fase 1 (reorganización por responsabilidad)**: 5 módulos + índice.

| Módulo | Contenido |
|---|---|
| `formaciones.js` | `FORMACIONES_DATA` |
| `constantesTacticas.js` | `ROLES_TACTICOS, ROL_POS, ROL_AFIN, MENTALIDADES_V3, PRESIONES_V3, LINEAS_DEF, ANCHURAS, RITMOS, ESTILOS_JUEGO, NIVEL_TXT` |
| `huecosFormacion.js` | `obtenerHuecosFormacion, huecosFormacionValidos, posDeHueco` |
| `normalizarTactica.js` | `normalizarTacticaV3, nivelDe` |
| `alineaciones.js` | `alineacion, completarAlineacion, huecosDelClub, factorPosicion, fuerzaOnce, estrellasRelativas` |

- Origen: monolítico `tactica.js` + `engine2.js`/`engine.js` (intactos; el
  juego real los sigue cargando). F1 disolvió `tactica.00.js`, `tactica.01.js`
  y `comunes.js` (los 3 getters de jugador viven en `core/jugadoresComunes.js`);
  cuerpos copiados VERBATIM (`docs/auditoria/FUNCIONES_F1.json`).
- Paridad funcional: `tools/test_paridad_logica.js` + `test_paridad_seed.js`.
- El índice `index.js` reexporta todo el API de la familia.
