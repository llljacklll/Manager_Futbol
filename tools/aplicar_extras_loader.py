#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Parche del cargador de plantillas (v4.3.1): usa la NACIONALIDAD, el FIN DE CONTRATO real, el ID de
Transfermarkt (7º elemento de cada fila: {n, ns, c, id}) y deduplica por id. Idempotente.

NOVEDAD v4.3.1: ya NO depende de nombres de fichero fijos. Localiza el código por su contenido en
engine.js, es/**.js y src/**.js, así que sigue funcionando si se renombran o dividen módulos.

Uso (raíz del repo):  python3 tools/aplicar_extras_loader.py [--dry-run]
"""
import io, json, os, re, sys

DRY = '--dry-run' in sys.argv
AVISOS = []

def leer(r): return io.open(r, encoding='utf-8', newline='').read()
def escribir(r, t):
    if DRY: return
    d = os.path.dirname(r)
    if d and not os.path.isdir(d): os.makedirs(d)
    io.open(r, 'w', encoding='utf-8', newline='').write(t)
def ok(m): print('  [OK]  ' + m)
def ya(m): print('  [ya]  ' + m)
def aviso(m): print('  [AVISO] ' + m); AVISOS.append(m)

def js_de(carpeta):
    for dp, dn, fn in os.walk(carpeta):
        dn[:] = [d for d in dn if d not in ('node_modules', '.git', 'docs')]
        for f in sorted(fn):
            if f.endswith('.js'): yield os.path.join(dp, f).replace(os.sep, '/')

def con_texto(carpeta, *textos):
    res = []
    for r in js_de(carpeta):
        try: t = leer(r)
        except Exception: continue
        if all(x in t for x in textos): res.append(r)
    return res

HELPERS_BODY = '''// v4.3: extras de Transfermarkt en las filas de plantilla: {n: nacionalidad, ns: [todas], c: "AAAA-MM-DD", id: id Transfermarkt}
const USAR_CONTRATOS_TM = false;  // true = usa el vencimiento real de TM para el contador de contrato (ver LEEME_DATOS.md); false = contratos aleatorios como antes
function contratoDesdeFecha(fin) {
  // el calendario del juego tiene 300 días por temporada (10 ago → fin de temporada = 30 jun):
  // un contrato que vence el 30-jun-Y caduca justo al acabar la temporada Y.
  const m = /^(\\d{4})-(\\d{2})-(\\d{2})/.exec(fin || "");
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const finT = y => Date.UTC(y, 5, 30);
  let y = 2027;
  while (t > finT(y) && y < 2045) y++;
  const ini = y === 2027 ? Date.UTC(2026, 7, 10) : finT(y - 1);
  const frac = Math.max(0.05, Math.min(1, (t - ini) / (finT(y) - ini)));
  return Math.max(15, Math.round(DIAS_TEMPORADA * ((y - 2027) + frac)));
}
function aplicarExtrasFila(j, fila) {
  const ex = fila.find(x => x && typeof x === "object" && !Array.isArray(x));
  if (!ex) return;
  if (ex.n) { j.nacionalidad = ex.n; j.nacionalidades = ex.ns || [ex.n]; }
  if (ex.id) j.tmId = ex.id;
  if (ex.c) j.finContratoTM = ex.c;   // el vencimiento real de TM se guarda siempre (dato de la BD)
  if (USAR_CONTRATOS_TM && ex.c) { const d = contratoDesdeFecha(ex.c); if (d != null) j.contrato = d; }
}
'''
RE_CREA = re.compile(r'(dorsal: dorsal\+\+,\n([ \t]*)\}\);)')
BARCA_OLD = 'for (const [nombre, edad, pos, media, valorM] of PLANTILLA_BARCA_ATLETIC) {'
BARCA_NEW = 'for (const fila of PLANTILLA_BARCA_ATLETIC) {\n      const [nombre, edad, pos, media, valorM] = fila;'
DEDUP_OLD = 'const k = j.nombre + "|" + j.edad;'
DEDUP_NEW = 'const k = j.tmId ? "tm" + j.tmId : j.nombre + "|" + j.edad;   // v4.3: por id de Transfermarkt (nombre+edad confundía a homónimos)'
MARCA_CARGADOR = '// ---------- cargar plantillas reales 2026/27 ----------'

def parchea_llamadas(ruta):
    """Devuelve nº de llamadas añadidas (o ya presentes)."""
    t = leer(ruta)
    n_ya = t.count('aplicarExtrasFila(j, fila);')
    if n_ya:
        ya('%s (%d llamadas ya presentes)' % (ruta, n_ya)); return n_ya
    t2, n = RE_CREA.subn(lambda m: m.group(1) + '\n' + m.group(2) + 'aplicarExtrasFila(j, fila);', t)
    if BARCA_OLD in t2: t2 = t2.replace(BARCA_OLD, BARCA_NEW)
    if n:
        escribir(ruta, t2); ok('%s: %d llamadas' % (ruta, n))
    return n

def parchea_texto(ruta, viejo, nuevo, etiqueta):
    t = leer(ruta)
    if nuevo in t: ya('%s (%s)' % (ruta, etiqueta)); return True
    if viejo in t:
        escribir(ruta, t.replace(viejo, nuevo, 1)); ok('%s (%s)' % (ruta, etiqueta)); return True
    return False

def main():
    if not os.path.isfile('engine.js'):
        print('Ejecuta desde la raíz del repo (donde está engine.js)'); sys.exit(1)
    print('== 1) monolito engine.js ==')
    t = leer('engine.js')
    if 'function aplicarExtrasFila' in t: ya('engine.js helpers')
    elif MARCA_CARGADOR in t:
        escribir('engine.js', t.replace(MARCA_CARGADOR, HELPERS_BODY + '\n' + MARCA_CARGADOR, 1)); ok('engine.js helpers')
    else: aviso('engine.js: no encuentro la marca "%s"' % MARCA_CARGADOR)
    n = parchea_llamadas('engine.js')
    if n != 4: aviso('engine.js: esperaba 4 puntos de creación y hay %d' % n)

    print('== 2) módulos ES (es/) ==')
    cargadores = con_texto('es', 'dorsal: dorsal++,', 'PLANTILLA_BARCA_ATLETIC')
    if not cargadores: aviso('es/: no encuentro ningún módulo con el cargador de plantillas reales')
    # carpeta de extrasFila.js: la del primer cargador
    dir_extras = os.path.dirname(cargadores[0]) if cargadores else 'es/core'
    ruta_extras = dir_extras + '/extrasFila.js'
    # módulo que exporta DIAS_TEMPORADA
    cons = [r for r in con_texto('es', 'DIAS_TEMPORADA') if re.search(r'export\s+(const\s+DIAS_TEMPORADA|\{[^}]*DIAS_TEMPORADA)', leer(r))]
    mod_const = cons[0] if cons else dir_extras + '/constantes.js'
    if not cons: aviso('es/: no encuentro dónde se exporta DIAS_TEMPORADA; uso ' + mod_const)
    rel_const = os.path.relpath(mod_const, dir_extras).replace(os.sep, '/')
    if not rel_const.startswith('.'): rel_const = './' + rel_const
    if os.path.isfile(ruta_extras): ya(ruta_extras)
    else:
        cuerpo = (HELPERS_BODY.replace('const USAR_CONTRATOS_TM', 'export const USAR_CONTRATOS_TM')
                  .replace('function contratoDesdeFecha', 'export function contratoDesdeFecha')
                  .replace('function aplicarExtrasFila', 'export function aplicarExtrasFila'))
        escribir(ruta_extras, '// v4.3 — extras de Transfermarkt (nacionalidad, fin de contrato, id) para el cargador de plantillas.\nimport { DIAS_TEMPORADA } from "%s";\n\n' % rel_const + cuerpo)
        ok(ruta_extras)
    total_es = 0
    for r in cargadores:
        t = leer(r)
        rel = os.path.relpath(ruta_extras, os.path.dirname(r)).replace(os.sep, '/')
        if not rel.startswith('.'): rel = './' + rel
        imp = 'import { aplicarExtrasFila } from "%s";' % rel
        if 'aplicarExtrasFila }' not in t:
            ims = list(re.finditer(r'^import [^;]*;[ \t]*\n', t, re.M))
            if ims:
                fin = ims[-1].end()
                escribir(r, t[:fin] + imp + '\n' + t[fin:]); ok(r + ' import')
            else: aviso(r + ': no tiene imports; añade a mano: ' + imp)
        total_es += parchea_llamadas(r)
    if cargadores and total_es != 4: aviso('es/: esperaba 4 puntos de creación en total y hay %d' % total_es)
    idx = dir_extras + '/index.js'
    if os.path.isfile(idx):
        ti = leer(idx)
        if 'extrasFila.js' in ti: ya(idx)
        else: escribir(idx, ti.rstrip('\n') + '\nexport * from "./extrasFila.js";\n'); ok(idx + ' export')
    else: aviso(idx + ' no existe: si los módulos usan un barril de exportaciones, añade extrasFila.js')

    print('== 3) fragmentos src/ ==')
    rf = 'src/core/extras_fila.00.js'
    if os.path.isfile(rf): ya(rf)
    else: escribir(rf, HELPERS_BODY); ok(rf)
    mp = 'src/MANIFEST.json'
    if os.path.isfile(mp):
        man = json.loads(leer(mp)); clave = None
        for k, v in man.items():
            if isinstance(v, list) and any(isinstance(x, str) and x.startswith('core/') for x in v): clave = k; break
        entrada = rf.replace('src/', '')
        if clave is None: aviso('MANIFEST.json: no encuentro la sección "core"; añade ' + entrada + ' a mano')
        elif entrada in man[clave]: ya(mp)
        else: man[clave].append(entrada); escribir(mp, json.dumps(man, indent=1) + '\n'); ok(mp + ' (%s)' % clave)
    else: aviso(mp + ' no existe')
    total_src = 0
    for r in con_texto('src', 'dorsal: dorsal++,'):
        total_src += parchea_llamadas(r)
    if total_src and total_src != 4: aviso('src/: esperaba 4 puntos de creación en total y hay %d' % total_src)

    print('== 4) tmId, flags y dedup por id de Transfermarkt ==')
    ficheros_helpers = ['engine.js', ruta_extras, rf]
    viejo_n = 'if (ex.n) { j.nacionalidad = ex.n; j.nacionalidades = ex.ns || [ex.n]; }\n'
    for r in ficheros_helpers:
        if not os.path.isfile(r): continue
        t = leer(r); cambio = False
        if 'j.tmId = ex.id' not in t and viejo_n in t:
            t = t.replace(viejo_n, viejo_n + '  if (ex.id) j.tmId = ex.id;\n', 1); cambio = True
        if 'j.finContratoTM' not in t and 'if (ex.id) j.tmId = ex.id;\n' in t:
            t = t.replace('if (ex.id) j.tmId = ex.id;\n', 'if (ex.id) j.tmId = ex.id;\n  if (ex.c) j.finContratoTM = ex.c;   // el vencimiento real de TM se guarda siempre (dato de la BD)\n', 1); cambio = True
        if 'const USAR_CONTRATOS_TM = true;' in t:
            t = t.replace('const USAR_CONTRATOS_TM = true;', 'const USAR_CONTRATOS_TM = false;'); cambio = True
        if cambio: escribir(r, t); ok(r + ' (tmId / finContratoTM / flag)')
        else: ya(r)
    dedup = [r for r in (['engine.js'] + con_texto('es', DEDUP_OLD) + con_texto('es', DEDUP_NEW) + con_texto('src', DEDUP_OLD) + con_texto('src', DEDUP_NEW)) if os.path.isfile(r)]
    vistos = set(); hechos = 0
    for r in dedup:
        if r in vistos: continue
        vistos.add(r)
        if parchea_texto(r, DEDUP_OLD, DEDUP_NEW, 'dedup por id'): hechos += 1
    if hechos < 3: aviso('dedup: solo %d ficheros con la deduplicación (esperaba engine.js + es + src)' % hechos)

    print()
    if AVISOS:
        print('TERMINADO CON %d AVISO(S). Revísalos arriba y pásamelos si no sabes resolverlos.' % len(AVISOS)); sys.exit(2)
    print('TERMINADO sin avisos.')

main()
