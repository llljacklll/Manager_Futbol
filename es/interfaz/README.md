# es/interfaz

Módulos ES activos de la interfaz del simulador.

Contiene vistas, handlers, modales, formularios, gestión de alineaciones,
tácticas, reproducción de partidos, cantera, mercado, competiciones,
finanzas, entrenamiento, vestuario y prensa.

## Organización

- `index.js`: punto de entrada y exportaciones públicas de la interfaz.
- `tactica.js`, `editorDisposicionTactica.js` y
  `alineacionYBanquillo.js`: vista táctica y sus componentes.
- `reproduccionPartido.js` y `reproduccionCola.js`: reproducción de partidos.
- `ui.*.js`: módulos funcionales pendientes de completar su renombrado.

Todos los módulos JavaScript deben respetar el límite de 10.240 bytes.
No hay excepciones de tamaño vigentes.

La comprobación se realiza con:

    python3 tools/verificar_imports.py
    node tools/verificarModulos.js
    node tools/test_grafo_completo.js
