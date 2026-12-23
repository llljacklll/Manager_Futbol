# es/prensa

**Convertido en FASES 3-5** (5 módulos + índice): prensa, periodistas, ruedas, noticias.

- Origen: monolítico `prensa.js` (intacto; el juego real lo sigue cargando).
- Conversión: `tools/generadores/gen_fases35_logica.js` — cortes en fronteras de
  declaración validadas por parser, cuerpos idénticos, imports calculados.
- Paridad funcional: `tools/test_paridad_logica.js` (34 checks).
- El índice `index.js` reexporta todo el API de la familia.
