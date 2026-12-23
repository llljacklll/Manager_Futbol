# es/cantera

**Convertido en FASES 3-5** (2 módulos + índice): desarrollo de jugadores y cantera (grl, potencial, entrenamientos).

- Origen: monolítico `desarrollo.js` (intacto; el juego real lo sigue cargando).
- Conversión: `tools/generadores/gen_fases35_logica.js` — cortes en fronteras de
  declaración validadas por parser, cuerpos idénticos, imports calculados.
- Paridad funcional: `tools/test_paridad_logica.js` (34 checks).
- El índice `index.js` reexporta todo el API de la familia.
