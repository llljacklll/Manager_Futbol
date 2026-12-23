# es/temporada

**Convertido en FASES 3-5** (19 módulos + índice): temporada, jornadas, copa, mercado, fin de temporada, nuevaPartida.

- Origen: monolítico `engine2.js` (intacto; el juego real lo sigue cargando).
- Conversión: `tools/generadores/gen_fases35_logica.js` — cortes en fronteras de
  declaración validadas por parser, cuerpos idénticos, imports calculados.
- Paridad funcional: `tools/test_paridad_logica.js` (34 checks).
- El índice `index.js` reexporta todo el API de la familia.
