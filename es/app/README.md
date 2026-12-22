# es/app

Punto de entrada y cableado de la aplicación (arranque, expuestos).

- `iniciarAplicacion.js`: punto de entrada del entorno modular experimental
  (index_modulos.html). Importa los módulos convertidos y publica los
  puentes globalThis de solo lectura para el código legacy (condición A).
  REGISTRO de conversión: 1B → datos/libresReales.js; 2 → datos/** (181).

El juego real (HTML autocontenido) NO carga este fichero: carga los
monolíticos concatenados. Nunca ambos en la misma página (aislamiento).
