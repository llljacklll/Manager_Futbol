#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Importa los datos del scraper de Transfermarkt (carpetas salida-*/equipos_jugadores.json)
y regenera los ficheros de datos del juego:

    data_real.js          (solo mueve clubes de grupo si Transfermarkt los sitúa en otro)
    plantillas27.js       (PLANTILLAS_L1, PLANTILLA_BARCA_ATLETIC, PLANTILLAS_L2)
    plantillas_r1r2.js    (PLANTILLAS_R1, PLANTILLAS_R2)

Uso (desde la raíz del repo, donde están data_real.js y plantillas*.js):
    python3 tools/importar_transfermarkt.py RUTA_CON_LAS_CARPETAS_salida-* [--dry-run] [--posicion-curada]

Necesita Node.js (para leer los .js de datos). Compatible con Python 3.6.
Formato de fila:  [nombre, edad, pos, media, valorM, [posAlt], {n, ns, c, id}]
   n  = nacionalidad principal, ns = todas (solo si hay más de una), c = fin de contrato (AAAA-MM-DD) · id = id de jugador en Transfermarkt
Con --posicion-curada, en 1ª/2ª se conserva la posición afinada a mano (la de TM pasa a secundaria).
La 'media' NO existe en Transfermarkt: en 1ª/2ª se conserva la media afinada a mano
cuando el jugador ya estaba en tus plantillas; para el resto (y para las RFEF) se estima
a partir del valor de mercado, la edad y la fuerza del club (ver MODELO abajo).
"""
import io, json, math, os, re, subprocess, sys, unicodedata, statistics as st, collections

COMPS = [  # carpeta TM, id juego, constante en data_real.js, familia
    ('salida-1Division', 'L1',   'LA_LIGA',         'L1'),
    ('salida-2Division', 'L2',   'SEGUNDA_DIV',     'L2'),
    ('salida-1REF_I',    'R1G1', 'PRIMERA_RFEF_G1', 'R1'),
    ('salida-1REF_II',   'R1G2', 'PRIMERA_RFEF_G2', 'R1'),
    ('salida-2REF_I',    'R2G1', 'SEGUNDA_RFEF_G1', 'R2'),
    ('salida-2REF_II',   'R2G2', 'SEGUNDA_RFEF_G2', 'R2'),
    ('salida-2REF_III',  'R2G3', 'SEGUNDA_RFEF_G3', 'R2'),
    ('salida-2REF_IV',   'R2G4', 'SEGUNDA_RFEF_G4', 'R2'),
    ('salida-2REF_V',    'R2G5', 'SEGUNDA_RFEF_G5', 'R2'),
]
# alias TM -> nombre en el juego (solo los que no coinciden por normalización)
ALIAS = {
    'RC Deportivo A Coruña': 'RC Deportivo', 'Real Racing Club': 'Racing de Santander',
    'Albacete Balompié': 'Albacete BP', 'Cultural Leonesa': 'Cultural y Deportiva Leonesa',
    'Real Avilés Industrial': 'Real Avilés', 'CD Extremadura 1924': 'CD Extremadura',
    'UD Ibiza': 'UD Ibiza-Eivissa', 'Terrassa FC': 'CE Terrassa',
    'CA Osasuna Promesas': 'CA Osasuna B', 'Reus FC Reddis': 'Reus FCR',
    'UD Logroñés Promesas': 'UD Logroñés B', 'Deportiva Minera': 'La Unión Minera',
    'SCR Penya Deportiva': 'Peña Deportiva', 'CD Estepona FS': 'UD Estepona',
    'CP Mijas Las Lagunas': 'Mijas Las Lagunas', 'Salerm Puente Genil FC': 'SC Puente Genil',
    'UB Conquense': 'UD Conquense', 'Salamanca CF UDS': 'Unionistas CF',
    'RSD Alcalá': 'CD Alcalá', 'CDA Navalcarnero': 'AD Navalcarnero',
    'Calvo Sotelo Puertollano CF': 'CD Calvo Sotelo',
}
POS = {'Portero': 'POR', 'Defensa central': 'DFC', 'Lateral derecho': 'LD', 'Lateral izquierdo': 'LI',
       'Pivote': 'MCD', 'Mediocentro defensivo': 'MCD', 'Mediocentro': 'MC', 'Centrocampista': 'MC',
       'Mediocentro ofensivo': 'MP', 'Mediapunta': 'MP', 'Extremo derecho': 'ED', 'Extremo izquierdo': 'EI',
       'Interior derecho': 'ED', 'Interior izquierdo': 'EI', 'Segundo delantero': 'DC',
       'Delantero centro': 'DC', 'Delantero': 'DC', 'Defensa': 'DFC'}
ORDEN = ['POR', 'LD', 'DFC', 'LI', 'MCD', 'MC', 'MP', 'EI', 'ED', 'DC']
# MODELO de media (ajustado con las plantillas afinadas a mano de 1ª y 2ª, resid. ≈ 1,6 pts)
OFFSET = {'L1': 2.4, 'L2': 3.7, 'R1': -1.0, 'R2': -1.1}      # media top-11 − fuerza del club
K = {'L1': 1.29, 'L2': 0.80, 'R1': 1.5, 'R2': 1.5}           # pts de media por unidad de ln(valor M€)
LIM = {'L1': (68, 93), 'L2': (58, 80), 'R1': (44, 68), 'R2': (40, 64)}
VAL_DEF = {'L1': 1.0, 'L2': 0.3, 'R1': 0.12, 'R2': 0.06}     # valor por defecto si TM no lo tiene
SEASON_START = (2026, 7, 1)


def nrm(s):
    s = unicodedata.normalize('NFKD', s or '')
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower()
    for a, b in (('ø', 'o'), ('ł', 'l'), ('đ', 'd'), ('ı', 'i'), ('ß', 'ss')):
        s = s.replace(a, b)
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


STOP = {'fc', 'cf', 'cd', 'ud', 'sd', 'ad', 'rcd', 'rc', 'real', 'club', 'de', 'del', 'la', 'el', 'ca', 'sc', 'sad', 'balompie', 'futbol', 'deportivo'}


def kclub(s):
    return ' '.join(w for w in nrm(s).split() if w not in STOP)


def node_json(expr_files, simbolos):
    js = ("const fs=require('fs'),vm=require('vm');const c=vm.createContext({console});"
          "for(const f of %s)vm.runInContext(fs.readFileSync(f,'utf8'),c);"
          "process.stdout.write(JSON.stringify(vm.runInContext('({'+%s+'})',c)));") % (
        json.dumps(expr_files), json.dumps(','.join(simbolos)))
    return json.loads(subprocess.check_output(['node', '-e', js]).decode('utf-8'))


def redondea_valor(v):
    if v >= 20: return int(round(v))
    if v >= 2: return round(v, 1)
    return round(v, 2)


def dias_hasta(fecha):
    m = re.match(r'(\d{4})-(\d{2})-(\d{2})', fecha or '')
    if not m: return None
    import datetime
    d = datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    return (d - datetime.date(*SEASON_START)).days


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    dry = '--dry-run' in sys.argv
    pos_curada = '--posicion-curada' in sys.argv   # 1ª/2ª: conserva la posición afinada a mano y pasa la de TM a secundarias
    if not args:
        print(__doc__); sys.exit(1)
    base = args[0]
    G = node_json(['data_real.js'], ['LA_LIGA', 'SEGUNDA_DIV', 'PRIMERA_RFEF_G1', 'PRIMERA_RFEF_G2', 'SEGUNDA_RFEF_G1',
                                     'SEGUNDA_RFEF_G2', 'SEGUNDA_RFEF_G3', 'SEGUNDA_RFEF_G4', 'SEGUNDA_RFEF_G5'])
    OLD = node_json(['plantillas27.js', 'plantillas_r1r2.js'], ['PLANTILLAS_L1', 'PLANTILLAS_L2', 'PLANTILLAS_R1', 'PLANTILLAS_R2', 'PLANTILLA_BARCA_ATLETIC'])
    LIB = node_json(['libres_reales.js'], ['LIBRES_2026'])['LIBRES_2026']
    club_game = {}    # nombre juego -> (id comp, fila)
    for _, cid, gk, fam in COMPS:
        for r in G[gk]: club_game[r[0]] = (cid, r, gk)
    fuerza = {n: v[1][5] for n, v in club_game.items()}

    # ---------- 1) leer TM y emparejar clubes ----------
    tm = {}
    for carpeta, cid, gk, fam in COMPS:
        ruta = os.path.join(base, carpeta, 'equipos_jugadores.json')
        if not os.path.isfile(ruta):
            print('ERROR: falta', ruta); sys.exit(1)
        tm[cid] = json.load(io.open(ruta, encoding='utf-8'))
    gkeys = collections.defaultdict(list)
    for n, (cid, r, gk) in club_game.items(): gkeys[kclub(n)].append(n)
    equipo_a_juego = {}   # (cid_tm, nombre_tm) -> nombre juego
    movidos = []
    for _, cid, gk, fam in COMPS:
        for t in tm[cid]:
            nom = t['equipo']
            if nom in ALIAS: g = ALIAS[nom]
            else:
                c = gkeys.get(kclub(nom), [])
                same = [x for x in c if club_game[x][0] == cid]
                famil = [x for x in c if club_game[x][0][:2] == cid[:2]]   # misma categoría (R1/R2/L1/L2)
                g = same[0] if same else (famil[0] if len(famil) == 1 else (c[0] if len(c) == 1 else None))
            if g is None or g not in club_game:
                print('ERROR: no encuentro el club del juego para "%s" (%s); añádelo a ALIAS' % (nom, cid)); sys.exit(1)
            equipo_a_juego[(cid, nom)] = g
            if club_game[g][0] != cid: movidos.append((g, club_game[g][0], cid))
    usados = set(equipo_a_juego.values())
    faltan = [n for n in club_game if n not in usados]
    if faltan: print('AVISO: clubes del juego sin equipo en TM:', faltan)

    # ---------- 2) construir plantillas ----------
    nuevos = {'L1': {}, 'L2': {}, 'R1': {}, 'R2': {}}
    barca = None
    stats = collections.Counter()
    viejos_por_club = {}
    for fam, tabla in (('L1', 'PLANTILLAS_L1'), ('L2', 'PLANTILLAS_L2')):
        for club, filas in OLD[tabla].items(): viejos_por_club[club] = filas
    curada = lambda fam: fam in ('L1', 'L2')
    for _, cid, gk, fam in COMPS:
        for t in tm[cid]:
            gname = equipo_a_juego[(cid, t['equipo'])]
            lista = t['jugadores']
            vals = [p['valor_mercado_eur'] / 1e6 for p in lista if p.get('valor_mercado_eur')]
            med_club = st.median(vals) if vals else VAL_DEF[fam]
            filas = []
            for p in lista:
                v = p.get('valor_mercado_eur')
                estimado = False
                if v: vm = v / 1e6
                else: vm = max(0.03, round(med_club * 0.5, 2)) if vals else VAL_DEF[fam]; estimado = True
                pos = p.get('posicion_principal_codigo') or POS.get(p.get('posicion_principal'), 'MC')
                alt = []
                for s in p.get('posiciones_secundarias') or []:
                    c = POS.get(s)
                    if c and c != pos and c not in alt and pos != 'POR': alt.append(c)
                edad = p.get('edad') or 25
                filas.append({'p': p, 'vm': vm, 'est': estimado, 'pos': pos, 'alt': alt[:3], 'edad': edad})
            # media bruta del modelo
            f0 = fuerza[gname]
            for f in filas:
                f['raw'] = K[fam] * (math.log(f['vm']) - (0.2 if f['est'] else 0)) + 0.2 * max(-8, min(8, f['edad'] - 27))
            top = sorted([f['raw'] for f in filas], reverse=True)[:11]
            shift = f0 + OFFSET[fam] - st.mean(top)
            for f in filas: f['media'] = f['raw'] + shift
            # media afinada a mano (solo 1ª/2ª): se conserva y la escala del club se alinea con ella
            if curada(fam) and gname in viejos_por_club:
                idx = {nrm(x[0]): x for x in viejos_por_club[gname] if not (len(x) > 5 and isinstance(x[5], str))}
                par = []
                for f in filas:
                    x = idx.get(nrm(f['p']['nombre']))
                    if x:
                        f['cur'] = x[3]; par.append(f)
                        if pos_curada and x[2] != f['pos']:
                            alt2 = [f['pos']] + [a for a in f['alt'] if a != x[2]]
                            f['pos'] = x[2]; f['alt'] = [a for a in alt2 if a != x[2]][:3]
                            stats['posicion_curada'] += 1
                if len(par) >= 6:
                    d = st.mean(f['cur'] - f['media'] for f in par if not f['est'] or True)
                    for f in filas:
                        if 'cur' not in f: f['media'] += d
                stats['curadas_' + fam] += len(par)
            lo, hi = LIM[fam]
            salida = []
            for f in filas:
                m = f.get('cur', f['media'])
                m = int(round(max(lo, min(hi, m))))
                p = f['p']
                ex = {}
                if p.get('nacionalidad'): ex['n'] = p['nacionalidad']
                if len(p.get('nacionalidades') or []) > 1: ex['ns'] = p['nacionalidades']
                if p.get('fin_contrato'): ex['c'] = p['fin_contrato']
                if p.get('jugador_id'): ex['id'] = str(p['jugador_id'])
                row = [p['nombre'], f['edad'], f['pos'], m, redondea_valor(f['vm']), f['alt']]
                if ex: row.append(ex)
                salida.append((ORDEN.index(f['pos']) if f['pos'] in ORDEN else 5, -m, row))
            salida.sort(key=lambda z: (z[0], z[1]))
            filas_ok = [z[2] for z in salida]
            stats['jugadores'] += len(filas_ok); stats['estimados'] += sum(1 for f in filas if f['est'])
            if gname == 'Barcelona Atlètic': barca = filas_ok
            else: nuevos[fam][gname] = filas_ok
    # ---------- 3) libres: quitar los que ya tienen equipo en TM ----------
    en_tm = set(nrm(p['nombre']) for cid in tm for t in tm[cid] for p in t['jugadores'])
    libres_con_club = [x[0] for x in LIB if nrm(x[0]) in en_tm]

    # ---------- 4) escribir ----------
    def js_fila(r): return json.dumps(r, ensure_ascii=False, separators=(',', ':'))
    def bloque(tabla, orden):
        out = []
        for club in orden:
            out.append('%s: [' % json.dumps(club, ensure_ascii=False))
            for r in tabla[club]: out.append('  ' + js_fila(r) + ',')
            out.append('],')
        return '\n'.join(out)
    orden_game = lambda fam, comps: [n for n, v in club_game.items() if v[0] in comps and n in nuevos[fam]]
    # el orden de los clubes sigue el de data_real.js (tras aplicar el movimiento de grupos)
    def orden_tm(fam):
        res = []
        for _, cid, gk, f in COMPS:
            if f != fam: continue
            for t in tm[cid]:
                g = equipo_a_juego[(cid, t['equipo'])]
                if g in nuevos[fam]: res.append(g)
        return res
    cab27 = ("// ============================================================\n"
             "// PLANTILLAS REALES 2026/27 — 1ª y 2ª División (Transfermarkt)\n"
             "// Formato: [nombre, edad, pos, media, valorM, [posAlt], {n, ns, c, id}]\n"
             "//   n = nacionalidad · ns = todas las nacionalidades (si hay más de una)\n"
             "//   c = fin de contrato (AAAA-MM-DD) · valorM = valor de mercado en M€\n"
             "//   media: afinada a mano si el jugador ya estaba; si no, estimada (ver tools/importar_transfermarkt.py)\n"
             "// Posiciones (10): POR · LD · DFC · LI · MCD · MC · MP · EI · ED · DC\n"
             "// Generado por tools/importar_transfermarkt.py — NO editar a mano.\n"
             "// ============================================================\n\n")
    t27 = cab27 + 'const PLANTILLAS_L1 = {\n' + bloque(nuevos['L1'], orden_tm('L1')) + '\n};\n\n'
    t27 += 'const PLANTILLA_BARCA_ATLETIC = [\n' + '\n'.join('  ' + js_fila(r) + ',' for r in (barca or [])) + '\n];\n\n'
    t27 += 'const PLANTILLAS_L2 = {\n' + bloque(nuevos['L2'], orden_tm('L2')) + '\n};\n'
    cabr = ("// ============================================================\n"
            "// PLANTILLAS REALES 2026/27 — 1ª y 2ª RFEF (Transfermarkt)\n"
            "// Formato: [nombre, edad, pos, media, valorM, [posAlt], {n, ns, c, id}]  (igual que PLANTILLAS_L1/L2)\n"
            "// Generado por tools/importar_transfermarkt.py — NO editar a mano.\n"
            "// ============================================================\n\n")
    tr = cabr + 'const PLANTILLAS_R1 = {\n' + bloque(nuevos['R1'], orden_tm('R1')) + '\n};\n\n'
    tr += 'const PLANTILLAS_R2 = {\n' + bloque(nuevos['R2'], orden_tm('R2')) + '\n};\n'

    # data_real.js: mover filas de club entre grupos si TM lo indica
    dr = io.open('data_real.js', encoding='utf-8').read()
    def fila_txt(txt, nombre):
        m = re.search(r'^[ \t]*\[%s,.*\],?[ \t]*\n' % re.escape(json.dumps(nombre, ensure_ascii=False)), txt, re.M)
        return m
    gkc = {cid: gk for _, cid, gk, _ in COMPS}
    for nombre, de, a in movidos:
        m = fila_txt(dr, nombre)
        if not m: print('AVISO: no encuentro la fila de', nombre, 'en data_real.js'); continue
        linea = m.group(0); dr = dr.replace(linea, '', 1)
        # insertar al final del array destino
        ini = dr.index('const %s = [' % gkc[a]); fin = dr.index('\n];', ini)
        dr = dr[:fin + 1] + (linea if linea.endswith('\n') else linea + '\n') + dr[fin + 1:]
    # comprobar tamaños de grupo
    resumen = {k: sum(1 for _ in nuevos[k]) for k in nuevos}
    print('Clubes por familia:', resumen, '+ Barça Atlètic' if barca else '')
    print('Jugadores:', stats['jugadores'], '· valor estimado (TM sin dato):', stats['estimados'],
          '· medias afinadas a mano conservadas: L1', stats['curadas_L1'], 'L2', stats['curadas_L2'])
    if movidos: print('Clubes movidos de grupo según TM:', movidos)
    if libres_con_club: print('AVISO libres_reales.js: ya tienen equipo en TM ->', libres_con_club)
    if dry: print('(dry-run: no se escribe nada)'); return
    io.open('plantillas27.js', 'w', encoding='utf-8').write(t27)
    io.open('plantillas_r1r2.js', 'w', encoding='utf-8').write(tr)
    io.open('data_real.js', 'w', encoding='utf-8').write(dr)
    print('Escritos: plantillas27.js, plantillas_r1r2.js, data_real.js')


if __name__ == '__main__':
    main()
