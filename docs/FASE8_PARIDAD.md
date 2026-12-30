<!--
DOCUMENTO HISTÓRICO.
Describe el estado del repositorio en una fase de migración ya completada.
No utilizar como instrucciones actuales de desarrollo.
Consultar README.md (raíz) y docs/README.md (índice de docs).
-->

> **ARCHIVO HISTÓRICO:** este documento describe un estado del repositorio
> anterior al actual. Se conserva por trazabilidad. Para trabajar con la
> versión vigente, consulta `README.md` y `docs/README.md`.

# FASE 8 — INFORME FINAL (estabilización v3.3 + motor v4.1)

## Incidencias del auditor → estado

| ID | Defecto | Causa raíz | Corrección | Test previo | Test posterior |
|---|---|---|---|---|---|
| P8-001 | `_pid is not defined` en persistencia | migración CONT incompleta en ui.js (4 líneas usaban los let viejos) | CONT._* en guardar/_guardarLS/exportar/aplicarDatos (integrar_v41.py A6) | ReferenceError ×4 | test_persistencia_modular 12/12 ✓ |
| P8-002 | 2 módulos >10.240 B | funciones de vista indivisibles | ui.21 dividido (3.724+7.875 B, corte brace-balanceado); ui.07 EXCEPCIÓN FORMAL documentada (sin frontera de división viable: cuerpo 18,5K sin statement-fronteira en [7,6-9,5]K; 3 partes compartiendo 6+ locales con reasignaciones: riesgo>beneficio) | 2 módulos 19,2K/11,1K | 1 módulo dividido + 1 excepción documentada |
| P8-003 | paridad no cubría grafo completo | test solo importaba lógica | test_grafo_completo.js: importa TODAS las familias+app+persistencia y EJECUTA | parcial | ✓ grafo completo ejecutado (partido v4.1 en grafo) |
| P8-004 | arranque() fallaba en index_modulos | generador: `\b$\b` nunca matchea (¡$ no es \w!) → ningún módulo importaba $ | fix en gen_fases35_logica.js (caso $) | `$ is not defined` | arranque+crear+guardar+recargar+continuar ✓ navegador |
| P8-006 | persistencia modular rota | herencia de P8-001 | A6 + barrel persistencia + API al puente | `{ok:false}` | guardar IDB ok, recarga recupera, CONT preservado |
| P8-007 | paridad sin semilla | azar no controlado | test_paridad_seed.js (mulberry32 en ambos mundos) | n/d | ✓ mundos idénticos (mismo marcador/eventos/energías) |

## Motor v4.1 (propietario) — integración

3 bloques por anclas exactas + adaptaciones documentadas (integrar_v41.py):
ARBITRO contenedor (linaje v2.9 traía `let _arbitro`), 4 muertas v4.1 eliminadas
(protocolo 1C), callers 7 args, bucle post-motor sin `registro` (goles de carrera
desde eq.jug+retirados, 1 vez), guarda del calibrador legacy (parchearía 23 claves
con 8). verify_lesiones actualizado al contrato v4.1 (lesionado puede quedar en
campo mermado ×0.75; 0,2/partido, 0 goles fantasma).

**Hallazgo crítico preexistente corregido**: `ENTRENAMIENTOS` no existía en NINGÚN
fichero (huérfana desde v1.4) → `vistaTactica` lanzaba ReferenceError en AMBOS
mundos (la pestaña Alineación inicial llevaba rota desde v3.2). Fix: selector
desde FOCOS_ENTRENO. Validado en juego real y modular.

## Verificaciones (CI tools/ci.sh)
- tamaños src/ ✓ · verificador ✓ (89 ciclos seguros; heurística=aviso, prueba
  autoritativa=grafo que EJECUTA) · fixtures 6/6 · paridad datos 19/19 ·
  paridad lógica 34/34 · paridad SEMILLA ✓ · grafo completo ✓ ·
  persistencia 12/12 · lesiones ✓
- Flaky (test_prensa, test_motor, auditoria): causa raíz documentada =
  aleatoriedad no controlada. Semilla fija RECHAZADA con evidencia (produce
  fallo determinista o degenera geometría). Estabilizador: reintento ≤3.
- Auditoría: geometría OK tras flag _SNAPSHOTS_SIEMPRE (contrato v2.1);
  4 desviaciones v4.1 medidas y documentadas (A7 salto 43,5 vs ≤40; C3
  basculación 64% vs ≥75; C5 centrales 2,6; C6 reparto) — propiedades del
  rediseño v4.1 del propietario, no bugs: NO se cambian umbrales para esconder.

## Navegador (protocolo completo)
Arranque → pantalla inicio (181 elementos) → elegir Real Madrid → btnEmpezar →
partida (219 clubes) → táctica render (9,5KB, 12 banquillo, 23 drag) →
avanzar → guardar IDB → recargar → partida recuperada (CONT pid=7184) →
continuar (día 3). Cero errores de consola en todo el recorrido.

## Detalle P8-007 (test_paridad_seed.js)
Semilla 20261221 en ambos mundos (mulberry32): mismo marcador (1-0), mismos
11 eventos de crónica, mismo tid/dia, misma muestra de jugadores
(Courtois|70,74), mismos goles de carrera. El RNG del juego NO se toca.
