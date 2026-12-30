# Índice del árbol `es/` (módulos ES)

`es/` es la versión modular ES Modules del juego: **106 ficheros .js**
repartidos por responsabilidad, todos ≤10.240 B, sin ciclos. La carga
`index_modulos.html` (por `<script type="module">` → `es/app/iniciarAplicacion.js`)
y **todo el CI** (`bash tools/ci.sh`, 18 pasos) se ejecuta contra este árbol.

Se edita a la par que los monolitos de la raíz (ver `PARA_IAS.md` §3):
un cambio de lógica se aplica en monolito + `es/`, y `src/` se regenera.

| Familia | Contenido |
|---|---|
| `app/` | Arranque de la aplicación y símbolos expuestos al navegador |
| `core/` | Estado global (`JG`, `CONT`), constantes, utilidades, jugadores, clubes, cargadores de plantillas |
| `futbol/` | Táctica: formaciones, roles (`constantesTacticas`), huecos, normalización, alineaciones |
| `motor/` | Motor de partido SUBBUTEO v4.1: xG, pases, faltas, tarjetas, córners, lesiones, cambios |
| `temporada/` | Ciclo diario, calendario, traspasos, cesiones, cantera, fin de temporada, reequilibrio |
| `interfaz/` | Toda la UI: paneles, fichas, editor de disposición táctica, replay, persistencia |
| `cantera/` | Progresión de atributos y recuperación de jugadores |
| `mundo/` | Vestuario, entrenadores, capitanes, conversaciones |
| `fichajes/` | Contratos, ofertas, cesiones, negociación con el club vendedor |
| `prensa/` | Periodistas, ruedas de prensa, noticias |
| `rumores/` | Generación, evolución y cierre de rumores |
| `persistencia/` | Guardado/carga de partidas |
| `es/datos/` | **Privado** (~197 ficheros de plantillas reales, no se distribuye; ver `README_DATOS.md`) |

`es/package.json` es `{"type":"module"}`: es lo que permite a Node ≥16
parsear los módulos sin flags.

## Avisos

- Los `README.md` de cada familia se escribieron en la FASE 1 y siguen
  siendo útiles como mapa de contenido, pero sus notas a fases futuras
  («F3 lo moverá», nombres de fragmentos antiguos…) están desfasadas.
  Este índice manda.
- `es/tests/`, `es/tools/` y `es/futbol/tactica/` son directorios con
  solo README (sin código): pendientes de eliminar o implementar.
- Los índices `index.js` de cada familia reexportan todo el API
  (`tools/verificar_imports.py` comprueba que no haya imports rotos).
