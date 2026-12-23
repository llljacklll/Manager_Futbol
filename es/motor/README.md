# es/motor

**Convertido en FASES 3-5** (7 módulos + índice): motor de partido SUBBUTEO 3.1 (bucle, acciones, disciplina, sustituciones, snapshots).

- Origen: monolítico `motor_partido.js` (intacto; el juego real lo sigue cargando).
- Conversión: `tools/generadores/gen_fases35_logica.js` — cortes en fronteras de
  declaración validadas por parser, cuerpos idénticos, imports calculados.
- Paridad funcional: `tools/test_paridad_logica.js` (34 checks).
- El índice `index.js` reexporta todo el API de la familia.
