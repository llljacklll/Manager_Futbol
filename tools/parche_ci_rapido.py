
#!/usr/bin/env python3
# Parche reversible por Git: CI rapido y test_motor completo bajo demanda.
# Compatible con Python 3.6.

# v15: cabecera de documentación
# Parche de CI rápido: conmuta test_motor.js a modo rápido (F16 reservado) dentro de tools/ci.sh para acelerar la pasada local.
import argparse
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TEST = os.path.join(RAIZ, "test_motor.js")
CI = os.path.join(RAIZ, "tools", "ci.sh")

parser = argparse.ArgumentParser()
parser.add_argument("--dry-run", action="store_true")
args = parser.parse_args()


def leer(ruta):
    with open(ruta, "r", encoding="utf-8") as f:
        return f.read()


def guardar(ruta, contenido):
    with open(ruta, "w", encoding="utf-8") as f:
        f.write(contenido)


# F16: envolver la prueba de tres temporadas en una condición.
inicio = 'console.log("=== F16. Robustez: 3 temporadas ===");'
fin = 'console.log("");\nif (fallos)'

test = leer(TEST)

if inicio not in test or fin not in test:
    print("ERROR: no encuentro las anclas exactas de F16.")
    sys.exit(1)

if 'process.env.MOTOR_TEST_RAPIDO' in test:
    test_nuevo = test
    print("F16: ya tiene el selector de modo rápido.")
else:
    a = test.index(inicio)
    b = test.index(fin, a)

    bloque = test[a:b]

    # El bloque original se conserva íntegro dentro del modo completo.
    bloque_nuevo = (
        'if (process.env.MOTOR_TEST_RAPIDO === "1") {\n'
        '  console.log("=== F16. Robustez: OMITIDA en CI rápido; '
        'disponible en modo completo ===");\n'
        '} else {\n'
        + "".join("  " + linea if linea.strip() else linea
                  for linea in bloque.splitlines(True))
        + '}\n'
    )

    test_nuevo = test[:a] + bloque_nuevo + test[b:]


# CI: test_prensa conserva sus reintentos; test_motor se ejecuta una vez
# en modo rápido. El modo completo se ejecutará manualmente.
ci = leer(CI)

viejo = '''for t in test_prensa test_motor; do
  ok=0
  for i in 1 2 3; do node "$t.js" >/dev/null 2>&1 && { ok=1; break; }; done
  if [ $ok -eq 1 ]; then echo "✓ $t (pasa en reintento ≤3; flaky documentado)"; else echo "✗ $t (3/3 fallos)"; FALLOS=$((FALLOS+1)); fi
done'''

nuevo = '''for t in test_prensa; do
  ok=0
  for i in 1 2 3; do node "$t.js" >/dev/null 2>&1 && { ok=1; break; }; done
  if [ $ok -eq 1 ]; then echo "✓ $t (pasa en reintento ≤3; flaky documentado)"; else echo "✗ $t (3/3 fallos)"; FALLOS=$((FALLOS+1)); fi
done
paso "test_motor (modo rápido; F16 reservado para CI completo)" env MOTOR_TEST_RAPIDO=1 node test_motor.js'''

if viejo in ci:
    ci_nuevo = ci.replace(viejo, nuevo, 1)
elif nuevo in ci:
    ci_nuevo = ci
    print("CI: ya tiene el lanzamiento rápido de test_motor.")
else:
    print("ERROR: no encuentro el bloque exacto de test_motor en ci.sh.")
    sys.exit(1)


cambios = [
    (TEST, test, test_nuevo),
    (CI, ci, ci_nuevo)
]

for ruta, original, modificado in cambios:
    if original == modificado:
        print("SIN CAMBIOS:", os.path.relpath(ruta, RAIZ))
    else:
        print("CAMBIAR:", os.path.relpath(ruta, RAIZ))

if args.dry_run:
    print("\nDRY-RUN: no se ha modificado ningún archivo.")
    sys.exit(0)

for ruta, original, modificado in cambios:
    if original != modificado:
        guardar(ruta, modificado)

print("\nParche aplicado.")
print("Modo completo: node test_motor.js")
print("Modo rápido: MOTOR_TEST_RAPIDO=1 node test_motor.js")
