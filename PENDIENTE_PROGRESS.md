# Revisión de plantillas reales — seguimiento por pasadas

Estado de la revisión de plantillas reales 2026/27. Los datos viven en
`scripts/game/plantillas27.js` (L1 + Barça Atlètic + Real Oviedo) y
`data_real.js` (172 clubes con fuerza/estadio/aforo verificados).

**Criterios de "revisado"**: plantilla con nombres reales verificables,
edades, posiciones específicas de las 10, **posiciones secundarias reales
(Transfermarkt)** en la columna 6 como array (`["LI","ED"]`), medias
coherentes con su nivel y valores de mercado plausibles; sin duplicados
entre primer equipo y filial.

## Pasada 1 (v1.3-v1.4) — COMPLETADA

| Categoría | Estado | Detalle |
|---|---|---|
| 1ª División (20 clubes) | ✅ COMPLETA | 20/20 plantillas reales (~515 jugadores), fichajes 26/27 verificados (Joan García, Livaković, Adeyemi, Gordon...), 92 cesiones reales con etiquetas A:/D: |
| Barcelona Atlètic | ✅ COMPLETA | 29 jugadores reales (Bisiwu, Gistau, Tunkara, Aller...) |
| 2ª División (22) | ⬜ Parcial | Clubes con fuerza/presupuesto/estadio reales; plantilla procedural (nombres inventados). Falta: plantillas reales jugador a jugador |
| 1ª RFEF (40) | ⬜ Parcial | Igual: datos de club reales, plantillas procedurales |
| 2ª RFEF (90) | ⬜ Parcial | Igual |
| Filiales reales (31) | ✅ Enlazados | Castilla, Atlético Madrileño/C, Bilbao Athletic, Mestalla, Sevilla Atlético, Betis Deportivo... con su club padre y mecánicas completas |

## Pasada 2 (v2.0) — COMPLETADA (área datos)

- ✅ Filial GLOBAL: los 40 clubes de L1+L2 y los 40 de 1ª RFEF tienen
  filial funcional (26 reales + procedurales de gestión para quien no
  tiene B real). Subir 1 partido / definitivo / bajar / fijar funciona
  con TODOS los clubes, no solo el del usuario.
- ✅ Filiales nunca en la misma liga que su padre (validado 2 temporadas).
- ✅ Sin duplicados filial/primer equipo en todo el juego.

## Pendiente para próximas pasadas (en orden de valor)

1. **2ª División real jugador a jugador** (22 clubes × ~20 jugadores):
   la categoría con más protagonismo tras L1. Fuente: Wikipedia
   "Segunda División 2026-27" + Transfermarkt.
2. **1ª RFEF**: 40 clubes × ~18 jugadores. Grupos 1 y 2.
3. **2ª RFEF**: 90 clubes × ~16 jugadores. Los grupos 1-5.
4. **Filiales reales restantes**: plantillas jugador a jugador para
   Castilla, Atlético Madrileño, Mestalla, Sevilla Atlético...

*Para continuar una pasada futura exactamente donde se quedó: crear
las plantillas en `plantillas27.js` siguiendo el formato
`PLANTILLAS_L1` (`[nombre, edad, pos, media, valorM, cesion?]`),
añadir la clave al export y cargarlas en `cargarPlantillasReales()`
marcando `plantillaGenerada = false`. Después actualizar esta tabla.*
