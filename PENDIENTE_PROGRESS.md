# Datos de plantillas reales — seguimiento por pasadas

Estado de la revisión de plantillas reales 2026/27. Los datos viven en
`plantillas27.js` (L1 + Barça Atlético + L2) y `plantillas_r1r2.js`
(1ª y 2ª RFEF); `data_real.js` lleva los 172 clubes con fuerza/estadio/aforo.
Ninguno se publica (ver `README_DATOS.md`).

**Criterios de "revisado"**: plantilla con nombres reales verificables,
edades, posiciones específicas de las 10, posiciones secundarias reales
(Transfermarkt) como array, medias coherentes y valores plausibles; sin
duplicados entre primer equipo y filial.

## Pasada 1 (v1.3-v1.4) — COMPLETADA
1ª División 20/20 plantillas reales con fichajes 26/27 verificados; Barça
Atlético completo; 2ª División, 1ª RFEF y 2ª RFEF con datos de club reales
pero plantillas procedurales. 31 filiales reales enlazados a su club padre
con mecánicas completas.

## Pasada 2 (v2.0) — COMPLETADA
Filial GLOBAL: los clubes de L1+L2 y 1ª RFEF tienen filial funcional
(26 reales + procedurales de gestión). Subir/bajar/fijar funciona con TODOS
los clubes; filiales nunca en la misma liga que su padre; sin duplicados.

## Pasada 3 (importación Transfermarkt, 2026-12) — COMPLETADA
La importación masiva de TM cerró las plantillas jugador a jugador:

| Categoría | Clubes con plantilla real | Jugadores TM |
|---|---|---|
| 1ª División | 20 | 1.108 (L1+L2 juntos, `plantillas27.js`) |
| 2ª División | 22 | ↑ |
| 1ª RFEF | 40 | 3.085 (R1+R2 juntos, `plantillas_r1r2.js`) |
| 2ª RFEF | 89 | ↑ |
| **Total** | **172** | **4.193** |

Formato de fila con nacionalidad, fin de contrato y `tmId`; deduplicación por
id; grupos 1ª RFEF corregidos (Ourense→I, Europa→II); las medias manuales se
conservan cuando el jugador ya existía. Detalles y decisiones:
`LEEME_DATOS.md`.

## Pendiente para próximas pasadas (en orden de valor)

1. **Refresco de la importación TM** en cada ventana de mercado
   (`bash tools/actualizar_datos.sh`, ver `LEEME_DATOS.md` §7).
2. **Filiales restantes jugador a jugador** (Castilla, Atlético Madrileño,
   Mestalla, Sevilla Atlético…): TM no cubre todos los filiales; hoy son
   procedurales de gestión salvo Barça Atlético.
3. **Decisión de contratos**: activar o no `USAR_CONTRATOS_TM` (hoy `false`;
   el vencimiento masivo real rompía el mercado, ver `LEEME_DATOS.md` §4).
4. Revisión puntual de medias manuales tras cada importación (error típico
   de la estimación ≈ 1,6 puntos).
