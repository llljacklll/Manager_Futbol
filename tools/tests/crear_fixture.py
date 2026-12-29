# -*- coding: utf-8 -*-
"""
Fixture SINTÉTICO y determinista para probar tools/importar_transfermarkt.py.
No contiene datos reales: clubes y jugadores inventados (solo se usan los nombres reales de clubes
que el importador necesita para sus ALIAS: 'RC Deportivo', 'UD Ourense', 'CE Europa', 'Barcelona Atlètic').
Genera:  DESTINO/entrada/salida-*/equipos_jugadores.json   (lo que produce el scraper)
         DESTINO/base/{data_real.js, plantillas27.js, plantillas_r1r2.js, libres_reales.js}
Compatible con Python 3.6.
"""
import io
import json
import os

COMPS = [  # carpeta TM, id, constante data_real, [(club juego, nombre TM)], fuerzas
    ('salida-1Division', 'L1', 'LA_LIGA', [('FC Alfa', 'FC Alfa'), ('Real Beta', 'Real Beta'), ('RC Deportivo', 'RC Deportivo A Coruña')], [90, 78, 74]),
    ('salida-2Division', 'L2', 'SEGUNDA_DIV', [('CD Gamma', 'CD Gamma'), ('UD Delta', 'UD Delta'), ('CD Sigma', 'CD Sigma')], [66, 62, 78]),
    ('salida-1REF_I', 'R1G1', 'PRIMERA_RFEF_G1', [('SD Epsilon', 'SD Epsilon'), ('CE Europa', None)], [70, 56]),
    ('salida-1REF_II', 'R1G2', 'PRIMERA_RFEF_G2', [('AD Zeta', 'AD Zeta'), ('UD Ourense', None)], [42, 55]),
    ('salida-2REF_I', 'R2G1', 'SEGUNDA_RFEF_G1', [('Club Eta', 'CF Eta'), ('Club Theta', 'Club Theta')], [50, 48]),
    ('salida-2REF_II', 'R2G2', 'SEGUNDA_RFEF_G2', [('Barcelona Atlètic', 'FC Barcelona Atlètic'), ('Club Iota', 'Club Iota')], [52, 49]),
    ('salida-2REF_III', 'R2G3', 'SEGUNDA_RFEF_G3', [('Club Kappa', 'Club Kappa'), ('Club Lambda', 'Club Lambda')], [51, 47]),
    ('salida-2REF_IV', 'R2G4', 'SEGUNDA_RFEF_G4', [('Club Mu', 'Club Mu'), ('Club Nu', 'Club Nu')], [50, 46]),
    ('salida-2REF_V', 'R2G5', 'SEGUNDA_RFEF_G5', [('Club Xi', 'Club Xi'), ('Club Omicron', 'Club Omicron')], [66, 40]),
]
# TM sitúa a Ourense en el grupo I y a Europa en el II (al revés que el juego): provoca 2 movimientos
TM_EXTRA = {'R1G1': ['UD Ourense'], 'R1G2': ['CE Europa']}
ETIQUETAS = ['Portero', 'Portero', 'Defensa central', 'Defensa central', 'Defensa central', 'Lateral derecho',
             'Lateral izquierdo', 'Pivote', 'Mediocentro', 'Mediocentro', 'Mediapunta', 'Extremo izquierdo',
             'Extremo derecho', 'Delantero centro', 'Delantero centro', 'Mediocentro ofensivo']
CODIGOS = {'Portero': 'POR', 'Defensa central': 'DFC', 'Lateral derecho': 'LD', 'Lateral izquierdo': 'LI', 'Pivote': 'MCD',
           'Mediocentro': 'MC', 'Mediapunta': 'MP', 'Extremo izquierdo': 'EI', 'Extremo derecho': 'ED',
           'Delantero centro': 'DC', 'Mediocentro ofensivo': 'MP'}
NACS = ['España', 'Francia', 'Brasil', 'Argentina', 'Senegal']
RANGO_VALOR = {'L1': (1.0e6, 80e6), 'L2': (3e5, 4e6), 'R1G1': (8e4, 1.2e6), 'R1G2': (8e4, 1.2e6)}


class Lcg(object):
    def __init__(self, semilla): self.s = semilla & 0xFFFFFFFF
    def next(self):
        self.s = (1664525 * self.s + 1013904223) & 0xFFFFFFFF
        return self.s / 4294967296.0
    def ent(self, a, b): return a + int(self.next() * (b - a + 1))


def _valor(rng, cid):
    lo, hi = RANGO_VALOR.get(cid, (2.5e4, 4e5))
    v = lo * ((hi / lo) ** rng.next())
    return int(round(v / 5000.0) * 5000)


SIN_VALOR = {'Real Beta', 'CD Sigma', 'AD Zeta', 'Club Omicron'}   # TM sin ningún valor de mercado
SIN_CURADAS = {'RC Deportivo A Coruña', 'CD Sigma'}
PARCIALES = {'UD Delta': 4}                                         # solo 4 jugadores con media afinada (<6)                 # clubes cuya plantilla antigua no existe: todo por modelo


def _jugadores(rng, nombre_club, cid, n, base_id):
    cortos = nombre_club.split()[-1]
    out = []
    for i in range(n):
        etiq = ETIQUETAS[i % len(ETIQUETAS)]
        nombre = 'Jugador %s %02d' % (cortos, i + 1)
        j = {
            'jugador_id': str(base_id + i), 'nombre': nombre, 'edad': rng.ent(18, 36),
            'fecha_nacimiento': '2000-01-%02d' % (1 + i % 28),
            'nacionalidad': NACS[i % len(NACS)], 'nacionalidades': [NACS[i % len(NACS)]],
            'valor_mercado_eur': _valor(rng, cid), 'posicion_principal': etiq,
            'posicion_principal_codigo': CODIGOS[etiq], 'posiciones_secundarias': [],
            'posiciones_secundarias_codigo': [], 'fin_contrato': ['2027-06-30', '2028-06-30', '2029-06-30', None][i % 4],
            'url_transfermarkt': 'https://example.invalid/%d' % (base_id + i),
        }
        if i % 5 == 0: j['nacionalidades'] = [j['nacionalidad'], 'Italia']
        if i % 6 == 1:
            sec = ['Extremo derecho', 'Delantero centro', 'Mediocentro'][i % 3]
            j['posiciones_secundarias'] = [sec, etiq]            # incluye la principal: debe excluirse
            j['posiciones_secundarias_codigo'] = [CODIGOS[sec], CODIGOS[etiq]]
        if i % 7 == 3 or nombre_club in SIN_VALOR: j['valor_mercado_eur'] = None   # valor estimado
        if i % 9 == 4:                                              # 4 secundarias: ejercita el tope de 3
            labs = ['Extremo derecho', 'Extremo izquierdo', 'Mediapunta', 'Delantero centro']
            j['posiciones_secundarias'] = labs
            j['posiciones_secundarias_codigo'] = [CODIGOS[x] for x in labs]
        out.append(j)
    if out:
        out[-1].update({'posicion_principal': 'Delantero', 'posicion_principal_codigo': None})   # etiqueta genérica
        if n > 4: out[-2].update({'posicion_principal': 'Libero', 'posicion_principal_codigo': None})  # sin mapeo → MC
    return out


def _fila_js(f): return json.dumps(f, ensure_ascii=False, separators=(',', ':'))


def crear(dest):
    rng = Lcg(20260101)
    ent = os.path.join(dest, 'entrada'); base = os.path.join(dest, 'base')
    os.makedirs(ent); os.makedirs(base)
    tm_all = {}
    id0 = 1000
    for carpeta, cid, cte, clubes, fz in COMPS:
        equipos = []
        nombres_tm = [tm for (g, tm) in clubes if tm is not None] + TM_EXTRA.get(cid, [])
        for k, nom in enumerate(nombres_tm):
            n = 18 + (k % 3) * 2
            equipos.append({'liga': cid, 'equipo': nom, 'equipo_id': str(100 + id0 // 100), 'jugadores': _jugadores(rng, nom, cid, n, id0)})
            id0 += 100
        tm_all[cid] = equipos
    # doble inscripción: el mismo jugador (id 9001) en FC Alfa (L1) y en el filial
    dual = dict(tm_all['L1'][0]['jugadores'][3]); dual.update({'jugador_id': '9001', 'nombre': 'Jugador Dual', 'edad': 18})
    tm_all['L1'][0]['jugadores'].append(dict(dual))
    tm_all['R2G2'][0]['jugadores'].append(dict(dual))
    for carpeta, cid, cte, clubes, fz in COMPS:
        d = os.path.join(ent, carpeta); os.makedirs(d)
        with io.open(os.path.join(d, 'equipos_jugadores.json'), 'w', encoding='utf-8') as f:
            json.dump(tm_all[cid], f, ensure_ascii=False, indent=1)
    # ---- data_real.js (arrays de clubes del juego; Europa/Ourense al revés que TM) ----
    lineas = ['// DATOS SINTÉTICOS DE PRUEBA (no reales)', '']
    for carpeta, cid, cte, clubes, fz in COMPS:
        lineas.append('const %s = [' % cte)
        for (g, tm), f in zip(clubes, fz):
            lineas.append('  ["%s","Ciudad %s","Estadio %s",2,0.3,%d,"","Región"],' % (g, g.split()[-1], g.split()[-1], f))
        lineas.append('];'); lineas.append('')
    lineas.append('const COMPETICIONES = [{"id":"L1"},{"id":"L2"}];')
    lineas.append('const EQUIPOS_POR_COMP = {"L1": [], "L2": []};')
    _w(os.path.join(base, 'data_real.js'), '\n'.join(lineas) + '\n')
    # ---- plantillas actuales (medias afinadas a mano en 1ª/2ª) ----
    def curadas(cid, gname, nombre_tm):
        if nombre_tm in SIN_CURADAS: return None
        eq = [e for e in tm_all[cid] if e['equipo'] == nombre_tm][0]
        filas = []
        for k, p in enumerate(eq['jugadores']):
            if k % 4 == 3: continue                                   # no estaba en la plantilla antigua
            if nombre_tm in PARCIALES and len(filas) >= PARCIALES[nombre_tm]: break
            cod = CODIGOS.get(p['posicion_principal'], 'MC')
            if k % 9 == 4 or k % 6 == 1: cod = 'MC' if cod != 'MC' else 'DC'   # posición curada distinta de la de TM
            media = 60 + (k * 7) % 28
            if k == 2: media = 95 if cid == 'L1' else 85               # por encima del techo de la categoría
            if k == 5: media = 55                                       # por debajo del piso de L2 (58) y de L1 (68)
            filas.append([p['nombre'], p['edad'], cod, media, round((p['valor_mercado_eur'] or 500000) / 1e6, 2), []])
        filas.append(['Veterano Antiguo', 36, 'DC', 70, 0.8, []])        # ya no está en TM
        filas.append(['Cedido Antiguo', 24, 'MC', 71, 3, 'A:Otro Club'])  # fila de cesión (se ignora)
        return filas
    def bloque(nombre, filas): return '"%s": [\n%s\n],' % (nombre, '\n'.join('  ' + _fila_js(r) + ',' for r in filas))
    t27 = ['// plantillas sintéticas', 'const PLANTILLAS_L1 = {']
    for (g, tm) in COMPS[0][3]:
        c = curadas('L1', g, tm)
        if c: t27.append(bloque(g, c))
    t27 += ['};', '', 'const PLANTILLA_BARCA_ATLETIC = [', '  ["Antiguo Filial",20,"MC",50,0.1,[]],', '];', '', 'const PLANTILLAS_L2 = {']
    for (g, tm) in COMPS[1][3]:
        c = curadas('L2', g, tm)
        if c: t27.append(bloque(g, c))
    t27 += ['};', '']
    _w(os.path.join(base, 'plantillas27.js'), '\n'.join(t27))
    r12 = ['// plantillas RFEF sintéticas (el importador no las lee: solo las sobrescribe)', 'const PLANTILLAS_R1 = {', '"SD Epsilon": [', '  ["Antiguo R1",25,"DC",55,0.1,[]],', '],', '};', '', 'const PLANTILLAS_R2 = {', '"Club Theta": [', '  ["Antiguo R2",25,"DC",50,0.05,[]],', '],', '};', '']
    _w(os.path.join(base, 'plantillas_r1r2.js'), '\n'.join(r12))
    _w(os.path.join(base, 'libres_reales.js'), 'const LIBRES_2026 = [\n  ["Libre Uno",28,"DC",70,2,0.5,["EI"]],\n  ["Libre Dos",30,"POR",66,0.8,0.3,[]],\n];\n')
    return {'entrada': ent, 'base': base}


def _w(ruta, texto):
    with io.open(ruta, 'w', encoding='utf-8', newline='') as f: f.write(texto)
