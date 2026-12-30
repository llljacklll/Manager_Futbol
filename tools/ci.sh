#!/usr/bin/env bash
# CI modular ES-only: verificadores, motor, persistencia y suites funcionales.
# Uso: bash tools/ci.sh
set -u
cd "$(dirname "$0")/.."

FALLOS=0

paso() {
  local nombre="$1"; shift
  local out t0 t1 rc
  t0=$(date +%s)
  out=$("$@" 2>&1); rc=$?
  t1=$(date +%s)

  if [ "$rc" -eq 0 ]; then
    echo "✓ $nombre ($((t1 - t0))s)"
  else
    echo "✗ $nombre (exit=$rc)"
    # Diagnóstico ampliado: mostrar fallos aunque aparezcan al principio.
    local Detalle
    Detalle=$(printf '%s\n' "$out" | grep -nE "✗|FAIL|❌|FALLOS|FALLO:|Error:|Exception|SyntaxError" | head -12)
    if [ -n "$Detalle" ]; then
      printf '%s\n' "$Detalle" | sed 's/^/    /'
    fi
    printf '%s\n' "$out" | tail -5 | sed 's/^/    │ /'
    FALLOS=$((FALLOS + 1))
  fi
}

# Reintento limitado para pruebas estadísticas con variabilidad documentada.
flaky() {
  local nombre="$1" fich="$2" i ok=0 out
  for i in 1 2 3; do
    out=$(node "$fich" 2>&1) && {
      ok=1
      break
    }
  done

  if [ "$ok" -eq 1 ]; then
    echo "✓ $nombre (pasa en reintento ≤3)"
  else
    echo "✗ $nombre (3/3 fallos)"
    printf '%s\n' "$out" | grep -nE "✗|FAIL|❌|FALLOS|FALLO:|Error:|Exception|SyntaxError" | head -12 | sed 's/^/    /'
    printf '%s\n' "$out" | tail -5 | sed 's/^/    │ /'
    FALLOS=$((FALLOS + 1))
  fi
}

echo "=== CI MODULAR ES-ONLY — $(date -u +%FT%TZ) ==="

# Verificación estructural de la implementación modular.
paso "verificador módulos es/" node tools/verificarModulos.js
paso "resolución de imports es/" python3 tools/verificar_imports.py
paso "fixtures del verificador (6/6)" node tools/test_verificarModulos.js
paso "grafo completo ES (P8-003)" node tools/test_grafo_completo.js

# Motor modular: F1-F22.
paso "motor básico modular (F1-F6)" node tools/test_motor_basico_modular.js
paso "motor modular (F7-F12 y F17-F19)" node tools/test_motor_modular.js
paso "calibración y VAR (F13 y F20)" node tools/test_motor_calibracion_modular.js
paso "estado y filiales (F14 y F15)" node tools/test_motor_estado_modular.js
paso "confianza directiva (F21-A)" node tools/test_motor_confianza_modular.js
paso "ojeadores (F21-A)" node tools/test_motor_ojeadores_modular.js
paso "replay (F21-B)" node tools/test_motor_replay_modular.js
paso "formaciones (F22)" node tools/test_motor_formaciones_modular.js

# Robustez de ciclo completo: tres temporadas.
paso "robustez modular (F16; 1 temporada rápida / 3 completa)" env MOTOR_ROBUSTEZ_RAPIDA="${MOTOR_ROBUSTEZ_RAPIDA:-1}" node tools/test_motor_robustez_modular.js

# Sistemas funcionales y persistencia.
paso "persistencia modular (P8-001/006)" node tools/test_persistencia_modular.js
paso "lesiones modular" node tools/test_lesiones_modular.js
paso "sanciones modular" node tools/test_sanciones_modular.js
paso "prensa modular" node tools/test_prensa_modular.js
paso "rumores modular" node tools/test_rumores_modular.js
flaky "Subbuteo modular" tools/test_subbuteo_modular.js

echo "---"
if [ "$FALLOS" -gt 0 ]; then
  echo "✗ CI MODULAR: $FALLOS paso(s) fallidos"
  exit 1
fi

echo "✅ CI MODULAR ES-ONLY COMPLETO VERDE"
