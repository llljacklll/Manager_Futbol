# -*- coding: utf-8 -*-
"""Prueba de mutaciones: aplica cambios pequeños a la lógica del importador AUDITADO y comprueba que los golden los detectan.
Uso: python3 tools/tests/mutaciones_sanity.py   (esperado: todas DETECTADA salvo la de ±1 % de K, por debajo de la resolución del entero)"""
import subprocess, sys, os, re, shutil, tempfile
AQUI = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(AQUI, 'referencia', 'importar_transfermarkt.auditado.py'), encoding='utf-8').read()
MUT=[
 ("K L1 1.29→1.30 (±1%)","K = {'L1': 1.29,","K = {'L1': 1.30,"),
 ("K L1 1.29→1.42 (+10%)","K = {'L1': 1.29,","K = {'L1': 1.42,"),
 ("K L2 0.80→0.88 (+10%)","'L2': 0.80,","'L2': 0.88,"),
 ("K R1/R2 1.5→1.65 (+10%)","'R1': 1.5, 'R2': 1.5}","'R1': 1.65, 'R2': 1.65}"),
 ("OFFSET L1 2.4→2.0","OFFSET = {'L1': 2.4,","OFFSET = {'L1': 2.0,"),
 ("OFFSET L2 3.7→3.2","'L2': 3.7,","'L2': 3.2,"),
 ("OFFSET R1 -1.0→-0.5","'R1': -1.0,","'R1': -0.5,"),
 ("OFFSET R2 -1.1→-1.6","'R2': -1.1}","'R2': -1.6}"),
 ("ORDEN: intercambia LD/DFC","ORDEN = ['POR', 'LD', 'DFC',","ORDEN = ['POR', 'DFC', 'LD',"),
 ("redondeo valor <2: 2→1 decimal","return round(v, 2)","return round(v, 1)"),
 ("redondeo valor 2-20: 1→0 decimales","if v >= 2: return round(v, 1)","if v >= 2: return int(round(v))"),
 ("tope de secundarias 3→2","alt[:3]","alt[:2]"),
 ("tope de secundarias 3→4","alt[:3]","alt[:4]"),
 ("orden dentro de posición (media desc→asc)","salida.sort(key=lambda z: (z[0], z[1]))","salida.sort(key=lambda z: (z[0], -z[1]))"),
 ("término de edad 0.2→0.3","0.2 * max(-8, min(8, f['edad'] - 27))","0.3 * max(-8, min(8, f['edad'] - 27))"),
 ("tope de edad ±8→±6","max(-8, min(8, f['edad'] - 27))","max(-6, min(6, f['edad'] - 27))"),
 ("LIM L1 piso 68→67","'L1': (68, 93)","'L1': (67, 93)"),
 ("LIM R2 techo 64→63","'R2': (40, 64)","'R2': (40, 63)"),
 ("VAL_DEF L1 1.0→1.2","VAL_DEF = {'L1': 1.0,","VAL_DEF = {'L1': 1.2,"),
 ("VAL_DEF L2 0.3→0.35","'L2': 0.3, 'R1'","'L2': 0.35, 'R1'"),
 ("VAL_DEF R1 0.12→0.15","'R1': 0.12,","'R1': 0.15,"),
 ("VAL_DEF R2 0.06→0.07","'R2': 0.06}","'R2': 0.07}"),
 ("estimado: 0.5×mediana→0.6×","round(med_club * 0.5, 2)","round(med_club * 0.6, 2)"),
 ("penalización valor estimado 0.2→0.3","(0.2 if f['est'] else 0)","(0.3 if f['est'] else 0)"),
 ("posición genérica sin mapa: MC→DC","POS.get(p.get('posicion_principal'), 'MC')","POS.get(p.get('posicion_principal'), 'DC')"),
 ("posición curada: alt cap (--posicion-curada) 3→2","[a for a in alt2 if a != x[2]][:3]","[a for a in alt2 if a != x[2]][:2]"),
 ("umbral de alineación a curadas (>=6 → >=3)","if len(par) >= 6:","if len(par) >= 3:"),
]
res=[]
for nombre,a,b in MUT:
    if src.count(a)!=1: res.append((nombre,'ANCLA NO ÚNICA (%d)'%src.count(a))); continue
    d=tempfile.mkdtemp(); f=os.path.join(d,'imp.py'); open(f,'w',encoding='utf-8').write(src.replace(a,b))
    env=dict(os.environ,IMPORTADOR=f,SALTAR_VERSION='1')
    r=subprocess.run([sys.executable,os.path.join(AQUI, 'test_fase0_golden.py')],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    fallos=len(re.findall(r'^(FAIL|ERROR):',r.stdout.decode(),re.M))
    res.append((nombre,'DETECTADA (%d tests fallan)'%fallos if r.returncode!=0 else 'NO DETECTADA'))
    shutil.rmtree(d)
for n,e in res: print('%-62s %s'%(n,e))
