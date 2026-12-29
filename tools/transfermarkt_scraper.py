#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Extrae equipos y jugadores de Primera, Segunda, Primera Federación y
Segunda Federación desde Transfermarkt (transfermarkt.es) y genera
JSON + Excel + CSV para la BD de tu manager de fútbol.

INSTALACIÓN
    pip install requests beautifulsoup4 lxml openpyxl

USO
    # CÓDIGOS QUE FALTEN:  --descubrir fr   (lista las competiciones de Francia con sus códigos)
    # EUROPA:  --pais top5 --nivel 1   (Premier, LaLiga, Serie A, Bundesliga, Ligue 1)
    #          --pais top5 --nivel 1 --verificar     (pre-vuelo: comprueba los códigos antes de descargar)
    #          --pais top5 --nivel 1,2 --separar --perfiles-valor-min 1000000
    #          --pais en,it,de --listar
    # Francia: python3 transfermarkt_scraper.py --pais fr --limit-clubs 2 --no-profiles   (salida en salida-fr/)
    #          python3 transfermarkt_scraper.py --pais fr --listar
    # Prueba rápida: 2 equipos de Primera, sin fichas individuales
    python transfermarkt_scraper.py --leagues ES1 --limit-clubs 2 --no-profiles

    # Ejecución completa (varias horas; se puede cortar y reanudar)
    python transfermarkt_scraper.py

    # Con sueldos / cláusulas aportados por ti (ver --extras abajo)
    python transfermarkt_scraper.py --extras extras.csv

REANUDAR
    Todas las páginas descargadas se guardan en ./cache. Si se corta, vuelve
    a lanzar el mismo comando: lo ya descargado no se vuelve a pedir.

EXTRAS (sueldo y cláusula de rescisión)
    Transfermarkt NO publica ninguno de los dos. Si consigues esos datos de
    otra fuente (Capology, BDFutbol, prensa...), ponlos en un CSV con estas
    columnas y pásalo con --extras:
        jugador,club,sueldo,clausula
    'club' es opcional (sirve para desambiguar homónimos). El cruce se hace
    por nombre normalizado (sin tildes ni mayúsculas).

AVISO
    Las condiciones de uso de Transfermarkt restringen el scraping
    automatizado. Úsalo con pausas largas, para uso personal y bajo tu
    responsabilidad. Si recibes muchos 403/429, para y reintenta más tarde.

NOTA
    Los selectores HTML pueden cambiar. Haz siempre la prueba rápida primero
    y revisa el resultado antes de lanzar la ejecución completa.
"""

import argparse
import csv
import hashlib
import json
import random
import re
import sys
import time
import unicodedata
from pathlib import Path

import requests
from bs4 import BeautifulSoup

BASE = "https://www.transfermarkt.es"

# (nombre, código de competición en Transfermarkt)
# VERIFICA los códigos de Federaciones abriendo cada liga en el navegador:
# la URL termina en /wettbewerb/<CÓDIGO>.
LEAGUES = [
    ("Primera División", "ES1"),
    ("Segunda División", "ES2"),
    ("Primera Federación - Grupo I", "E3G1"),
    ("Primera Federación - Grupo II", "E3G2"),
    ("Segunda Federación - Grupo I", "E4G1"),
    ("Segunda Federación - Grupo II", "E4G2"),
    ("Segunda Federación - Grupo III", "E4G3"),
    ("Segunda Federación - Grupo IV", "E4G4"),
    ("Segunda Federación - Grupo V", "E4G5"),
]

# ---------------------------------------------------------------------------
# LIGAS POR PAÍS:  (nombre, código de Transfermarkt, nivel)   nivel 1 = primera división
# Los códigos de las 1ªs divisiones de las grandes ligas son los habituales de Transfermarkt.
# Los de divisiones inferiores y ligas pequeñas pueden cambiar: ANTES de una descarga larga
# ejecuta   --verificar   para comprobar que cada código abre la competición esperada.
# Para añadir una liga que no esté:   --liga CODIGO="Nombre"   (el código es el final de la URL
# de la competición en transfermarkt.es:  .../wettbewerb/<CÓDIGO>)
# ---------------------------------------------------------------------------
def _nivel_es(codigo):
    return 1 if codigo == "ES1" else 2 if codigo == "ES2" else 3 if codigo.startswith("E3") else 4

PAISES = {
    "es": [(n, c, _nivel_es(c)) for n, c in LEAGUES],
    "en": [("Premier League", "GB1", 1), ("Championship", "GB2", 2),
           ("League One", "GB3", 3), ("League Two", "GB4", 4)],
    "it": [("Serie A", "IT1", 1), ("Serie B", "IT2", 2),
           ("Serie C - Girone A", "IT3A", 3), ("Serie C - Girone B", "IT3B", 3), ("Serie C - Girone C", "IT3C", 3)],
    "de": [("Bundesliga", "L1", 1), ("2. Bundesliga", "L2", 2), ("3. Liga", "L3", 3)],
    # Francia (nomenclatura actual de Transfermarkt, verificada con --descubrir fr):
    # 1 Ligue 1 · 2 Ligue 2 · 3 Ligue 3 (antes National) · 4 National 1 (3 grupos, antes N2) · 5 National 2 (8 grupos)
    "fr": [("Ligue 1", "FR1", 1), ("Ligue 2", "FR2", 2), ("Ligue 3", "FR3", 3),
           ("National 1 - Grupo A", "FR4A", 4), ("National 1 - Grupo B", "FR4B", 4), ("National 1 - Grupo C", "FR4C", 4)]
          + [("National 2 - Grupo %s" % g, "FR5%s" % g, 5) for g in "ABCDEFGH"],
    "pt": [("Liga Portugal", "PO1", 1), ("Liga Portugal 2", "PO2", 2)],
    "nl": [("Eredivisie", "NL1", 1), ("Eerste Divisie", "NL2", 2)],
    "be": [("Jupiler Pro League", "BE1", 1), ("Challenger Pro League", "BE2", 2)],
    "sc": [("Scottish Premiership", "SC1", 1), ("Scottish Championship", "SC2", 2)],
    "tr": [("Süper Lig", "TR1", 1), ("1. Lig", "TR2", 2)],
    "at": [("Bundesliga (Austria)", "A1", 1)],
    "ch": [("Super League (Suiza)", "C1", 1)],
    "dk": [("Superliga (Dinamarca)", "DK1", 1)],
    "gr": [("Super League (Grecia)", "GR1", 1)],
    "no": [("Eliteserien", "NO1", 1)],
    "se": [("Allsvenskan", "SE1", 1)],
    "pl": [("Ekstraklasa", "PL1", 1)],
    "cz": [("Fortuna Liga", "TS1", 1)],
    "hr": [("SuperSport HNL", "KR1", 1)],
    "rs": [("Super liga Srbije", "SER1", 1)],
    "ru": [("Premier Liga (Rusia)", "RU1", 1)],
    "ua": [("Premier Liha (Ucrania)", "UKR1", 1)],
}
NOMBRE_PAIS = {"es": "España", "en": "Inglaterra", "it": "Italia", "de": "Alemania", "fr": "Francia",
               "pt": "Portugal", "nl": "Países Bajos", "be": "Bélgica", "sc": "Escocia", "tr": "Turquía",
               "at": "Austria", "ch": "Suiza", "dk": "Dinamarca", "gr": "Grecia", "no": "Noruega",
               "se": "Suecia", "pl": "Polonia", "cz": "Chequia", "hr": "Croacia", "rs": "Serbia",
               "ru": "Rusia", "ua": "Ucrania"}
GRUPOS_PAIS = {
    "top5": ["en", "es", "it", "de", "fr"],                       # las 5 grandes ligas
    "top10": ["en", "es", "it", "de", "fr", "pt", "nl", "be", "tr", "sc"],
    "europa": list(PAISES),                                        # todo lo configurado
}


def seleccionar_ligas(paises_txt, niveles_txt, extra):
    """Devuelve [(nombre, código, nivel, país)] según --pais (códigos o grupos), --nivel y --liga."""
    claves = []
    for tok in [t.strip().lower() for t in paises_txt.split(",") if t.strip()]:
        if tok in GRUPOS_PAIS: claves += [k for k in GRUPOS_PAIS[tok] if k not in claves]
        elif tok in PAISES:
            if tok not in claves: claves.append(tok)
        else:
            raise SystemExit("País/grupo desconocido: %r. Opciones: %s | grupos: %s" % (
                tok, ", ".join(sorted(PAISES)), ", ".join(sorted(GRUPOS_PAIS))))
    niveles = {int(x) for x in niveles_txt.split(",") if x.strip().isdigit()}
    ligas = [(n, c, lv, k) for k in claves for (n, c, lv) in PAISES[k] if not niveles or lv in niveles]
    for e in extra:
        cod, _, nom = e.partition("=")
        nivel_extra = 0
        m = re.search(r"@(\d+)\s*$", nom)          # CODIGO=Nombre@4  → nivel 4
        if m:
            nivel_extra = int(m.group(1)); nom = nom[:m.start()]
        if cod.strip():
            ligas.append((nom.strip() or cod.strip().upper(), cod.strip().upper(), nivel_extra, claves[0] if claves else "xx"))
    return ligas


UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)

MESES = {
    "ene": 1, "feb": 2, "mar": 3, "abr": 4, "may": 5, "jun": 6,
    "jul": 7, "ago": 8, "sep": 9, "set": 9, "oct": 10, "nov": 11, "dic": 12,
}


# --------------------------------------------------------------------------
# Descarga con caché, pausas y reintentos
# --------------------------------------------------------------------------
class Fetcher:
    """Descarga con caché, pausas y ritmo ADAPTATIVO: cada 403/429 ralentiza el ritmo (hasta x4) y
    cada éxito lo va recuperando. Si una URL falla 6 veces se anota y se sigue (no aborta la descarga)."""

    def __init__(self, cache_dir, delay_min, delay_max):
        self.cache = Path(cache_dir)
        self.cache.mkdir(parents=True, exist_ok=True)
        self.delay = (delay_min, delay_max)
        self.factor = 1.0
        self.fallos = []
        self.s = requests.Session()
        self.s.headers.update({
            "User-Agent": UA,
            "Accept-Language": "es-ES,es;q=0.9,en;q=0.5",
            "Accept": "text/html,application/xhtml+xml",
        })

    def get(self, url):
        path = self.cache / (hashlib.sha1(url.encode()).hexdigest() + ".html")
        if path.exists():
            return path.read_text(encoding="utf-8")
        for attempt in range(6):
            time.sleep(random.uniform(*self.delay) * self.factor)
            try:
                r = self.s.get(url, timeout=30)
            except requests.RequestException as e:
                print(f"  ! error de red ({e}); reintento", file=sys.stderr)
                time.sleep(20 * (attempt + 1))
                continue
            if r.status_code == 200:
                path.write_text(r.text, encoding="utf-8")
                self.factor = max(1.0, self.factor * 0.97)
                return r.text
            if r.status_code == 404:
                return None
            if r.status_code in (403, 429, 503):
                self.factor = min(4.0, self.factor * 1.5)
                wait = min(60 * (attempt + 1), 240)
                print(f"  ! HTTP {r.status_code}; espero {wait}s (ritmo x{self.factor:.1f})", file=sys.stderr)
                time.sleep(wait)
                continue
            print(f"  ! HTTP {r.status_code} en {url}", file=sys.stderr)
            return None
        print(f"  !! NO se pudo descargar tras 6 intentos: {url}", file=sys.stderr)
        self.fallos.append(url)
        return None


# --------------------------------------------------------------------------
# Utilidades de parseo
# --------------------------------------------------------------------------
def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", s).strip().lower()


def parse_value(txt):
    """'25,00 mill. €' -> 25000000 ; '800 mil €' -> 800000 ; '-' -> None"""
    t = (txt or "").lower().replace("€", "").strip()
    if not t or t == "-":
        return None
    m = re.search(r"([\d.,]+)\s*(mill|mil|m|k)?", t)
    if not m:
        return None
    try:
        num = float(m.group(1).replace(".", "").replace(",", "."))
    except ValueError:
        return None
    unit = m.group(2) or ""
    mult = {"mill": 1e6, "m": 1e6, "mil": 1e3, "k": 1e3}.get(unit, 1)
    return int(round(num * mult))


def parse_date(txt):
    """Devuelve fecha ISO (YYYY-MM-DD) o None."""
    t = (txt or "").strip().lower()
    m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", t)
    if m:
        d, mo, y = map(int, m.groups())
        return f"{y:04d}-{mo:02d}-{d:02d}"
    m = re.search(r"(\d{1,2})\s+([a-záéíóú]{3})\.?\s+(\d{4})", t)
    if m and m.group(2)[:3] in MESES:
        return f"{int(m.group(3)):04d}-{MESES[m.group(2)[:3]]:02d}-{int(m.group(1)):02d}"
    return None


def parse_clubs(html):
    soup = BeautifulSoup(html, "lxml")
    clubs, seen = [], set()
    for a in soup.select("table.items td.hauptlink a[href*='/startseite/verein/']"):
        m = re.search(r"/verein/(\d+)", a["href"])
        if not m or m.group(1) in seen:
            continue
        seen.add(m.group(1))
        clubs.append({"id": m.group(1), "nombre": a.get_text(strip=True)})
    return clubs


def parse_squad(html):
    soup = BeautifulSoup(html, "lxml")
    table = soup.select_one("table.items")
    if table is None:
        return []
    tbody = table.find("tbody", recursive=False) or table
    players = []
    for tr in tbody.find_all("tr", recursive=False):
        pos_td = tr.find("td", class_="posrela")
        if pos_td is None:
            continue
        link = pos_td.select_one("td.hauptlink a[href*='/spieler/']")
        if link is None:
            continue
        pid = re.search(r"/spieler/(\d+)", link["href"]).group(1)
        inner = pos_td.find_all("tr")
        position = inner[1].get_text(strip=True) if len(inner) > 1 else None

        tds = tr.find_all("td", recursive=False)
        dob = age = None
        nationalities = []
        for td in tds:
            txt = td.get_text(" ", strip=True)
            m = re.search(r"(\d{1,2}/\d{1,2}/\d{4})\s*\((\d+)\)", txt)
            if m and dob is None:
                dob, age = parse_date(m.group(1)), int(m.group(2))
            if not nationalities:
                flags = td.select("img.flaggenrahmen")
                if flags:
                    nationalities = [f.get("title", "").strip() for f in flags
                                     if f.get("title")]

        value_td = tr.find("td", class_="rechts")
        value = parse_value(value_td.get_text(strip=True)) if value_td else None

        contract = None
        if value_td is not None and value_td in tds:
            idx = tds.index(value_td)
            if idx > 0:
                contract = parse_date(tds[idx - 1].get_text(strip=True))

        players.append({
            "jugador_id": pid,
            "nombre": link.get_text(strip=True),
            "edad": age,
            "fecha_nacimiento": dob,
            "nacionalidad": nationalities[0] if nationalities else None,
            "nacionalidades": nationalities,
            "valor_mercado_eur": value,
            "posicion_principal": position,
            "posiciones_secundarias": [],
            "fin_contrato": contract,
            "url_transfermarkt": f"{BASE}/-/profil/spieler/{pid}",
        })
    return players


ETIQ_PRINCIPAL = re.compile(r"^posici[oó]n principal", re.I)
ETIQ_SECUNDARIA = re.compile(r"^(posici[oó]n(es)? secundaria|otras posiciones|posici[oó]n alternativa)", re.I)


def _limpia(t):
    return re.sub(r"\s+", " ", (t or "").replace("\xa0", " ")).strip(" :")


def _posiciones_desde_tokens(tokens):
    main, sec, modo = None, [], None
    for tk in tokens:
        t = _limpia(tk)
        if not t:
            continue
        if ETIQ_PRINCIPAL.match(t):
            modo = "main"
            resto = _limpia(t.split(":", 1)[1]) if ":" in t else ""
            if resto and main is None:
                main = resto
        elif ETIQ_SECUNDARIA.match(t):
            modo = "sec"
            resto = _limpia(t.split(":", 1)[1]) if ":" in t else ""
            if resto:
                sec.append(resto)
        elif modo == "main" and main is None:
            main = t
        elif modo == "sec":
            sec.append(t)
    return main, sec


def parse_profile_positions(html):
    """Devuelve (posicion_principal, [posiciones_secundarias]) de la ficha del jugador.
    Prueba varias estrategias porque Transfermarkt cambia el HTML con frecuencia."""
    soup = BeautifulSoup(html, "lxml")
    main, sec = None, []

    # 1) bloque 'Posición en detalle' (div.detail-position__box)
    box = soup.select_one("div.detail-position__box") or soup.select_one("div.detail-position")
    # 2) si no existe: buscar el texto 'Posición secundaria' y subir hasta el contenedor
    if box is None:
        nodo = soup.find(string=re.compile(r"Posici[oó]n(es)? secundaria|Otras posiciones", re.I))
        if nodo is not None:
            cont = nodo.parent
            for _ in range(5):
                if cont is not None and re.search(r"Posici[oó]n principal", cont.get_text(" "), re.I):
                    break
                cont = cont.parent if cont is not None else None
            box = cont
    if box is not None:
        main, sec = _posiciones_desde_tokens(list(box.stripped_strings))

    # 3) respaldo: elementos con clase detail-position__position (1º = principal, resto = secundarias)
    if main is None and not sec:
        els = [e.get_text(strip=True) for e in soup.select(".detail-position__position") if e.get_text(strip=True)]
        if els:
            main, sec = els[0], els[1:]

    # 4) respaldo: tabla de datos 'Posición: Delantero - Delantero centro'
    if main is None:
        for th in soup.select("span.info-table__content--regular"):
            if _limpia(th.get_text()).lower().startswith("posici"):
                val = th.find_next_sibling("span")
                if val:
                    txt = _limpia(val.get_text())
                    main = txt.split(" - ")[-1].strip()
                break

    # limpiar duplicados y la principal repetida
    vistos, limpia = set(), []
    for s in sec:
        s = _limpia(s)
        if s and s != main and s not in vistos:
            vistos.add(s)
            limpia.append(s)
    return main, limpia


# Códigos de posición del juego (POR, DFC, LD, LI, MCD, MC, MP, EI, ED, DC)
POS_CODIGO = {
    "portero": "POR", "defensa central": "DFC", "lateral derecho": "LD", "lateral izquierdo": "LI",
    "pivote": "MCD", "mediocentro defensivo": "MCD", "mediocentro": "MC", "centrocampista central": "MC",
    "mediocentro ofensivo": "MP", "mediapunta": "MP",
    "interior derecho": "ED", "interior izquierdo": "EI", "centrocampista derecho": "ED", "centrocampista izquierdo": "EI",
    "extremo derecho": "ED", "extremo izquierdo": "EI",
    "segundo delantero": "DC", "delantero centro": "DC",
}


def a_codigo(nombre):
    return POS_CODIGO.get(_limpia(nombre).lower()) if nombre else None


# --------------------------------------------------------------------------
# Extras (sueldo / cláusula) desde CSV propio
# --------------------------------------------------------------------------
def load_extras(path):
    by_name, by_name_club = {}, {}
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            rec = {"sueldo_eur": row.get("sueldo") or None,
                   "clausula_rescision_eur": row.get("clausula") or None}
            n = norm(row.get("jugador", ""))
            c = norm(row.get("club", ""))
            if c:
                by_name_club[(n, c)] = rec
            by_name.setdefault(n, rec)
    return by_name, by_name_club


# --------------------------------------------------------------------------
# Salida
# --------------------------------------------------------------------------
COLS = [
    "pais", "nivel", "liga", "equipo", "equipo_id", "jugador_id", "nombre", "edad",
    "fecha_nacimiento", "nacionalidad", "nacionalidades", "valor_mercado_eur",
    "posicion_principal", "posicion_principal_codigo", "posiciones_secundarias", "posiciones_secundarias_codigo", "fin_contrato",
    "sueldo_eur", "clausula_rescision_eur", "url_transfermarkt",
]


def save_all(out_dir, teams, flat):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)

    (out / "equipos_jugadores.json").write_text(
        json.dumps(teams, ensure_ascii=False, indent=2), encoding="utf-8")

    def cell(v):
        return "; ".join(v) if isinstance(v, list) else v

    with open(out / "jugadores.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(COLS)
        for p in flat:
            w.writerow([cell(p.get(c)) for c in COLS])

    try:
        from openpyxl import Workbook
        wb = Workbook()
        ws = wb.active
        ws.title = "Jugadores"
        ws.append(COLS)
        for p in flat:
            ws.append([cell(p.get(c)) for c in COLS])
        ws2 = wb.create_sheet("Equipos")
        ws2.append(["pais", "nivel", "liga", "equipo", "equipo_id", "num_jugadores"])
        for t in teams:
            ws2.append([t.get("pais"), t.get("nivel"), t["liga"], t["equipo"], t["equipo_id"], len(t["jugadores"])])
        wb.save(out / "jugadores.xlsx")
    except ImportError:
        print("openpyxl no instalado: se omite el Excel (pip install openpyxl)")

    print(f"\nGuardado en {out}/ -> {len(teams)} equipos, {len(flat)} jugadores")


# --------------------------------------------------------------------------
LAND_ID = {"es": 157, "en": 189, "it": 75, "de": 40, "fr": 50, "pt": 136, "nl": 122, "be": 19, "sc": 190, "tr": 174}


def descubrir_ligas(fetcher, objetivo):
    """Lista los códigos de competición que aparecen en la página de competiciones de un país
    (o en cualquier URL de Transfermarkt que se le pase) para localizar los que falten."""
    if objetivo.lower().startswith("http"):
        url = objetivo
    elif objetivo.lower() in LAND_ID:
        url = "%s/wettbewerbe/national/wettbewerbe/%d" % (BASE, LAND_ID[objetivo.lower()])
    else:
        raise SystemExit("Pasa un país (%s) o la URL completa de la página de competiciones." % ",".join(sorted(LAND_ID)))
    print("Abriendo", url)
    html = fetcher.get(url)
    if not html:
        raise SystemExit("No se pudo abrir esa página. Abre la competición a mano en el navegador y copia el final de su URL (/wettbewerb/<CÓDIGO>).")
    soup = BeautifulSoup(html, "lxml")
    vistos = {}
    for a in soup.select("a[href*='/startseite/wettbewerb/']"):
        m = re.search(r"/startseite/wettbewerb/([A-Za-z0-9]+)", a["href"])
        txt = _limpia(a.get_text(" "))
        if m and m.group(1) not in vistos and txt:
            vistos[m.group(1)] = txt
    if not vistos:
        raise SystemExit("No encontré enlaces de competiciones en esa página; pásame la URL de una competición concreta.")
    print("%-8s %s" % ("CÓDIGO", "NOMBRE EN TRANSFERMARKT"))
    for cod, txt in vistos.items():
        print("%-8s %s     →  --liga %s=\"%s\"" % (cod, txt, cod, txt))


def verificar_ligas(fetcher, ligas, season):
    """Pre-vuelo: abre la página de cada competición y muestra el título que devuelve Transfermarkt."""
    print("%-6s %-5s %-4s %-30s %-38s %s" % ("PAÍS", "COD", "NIV", "NOMBRE EN EL SCRIPT", "TÍTULO EN TRANSFERMARKT", "CLUBES"))
    malas = 0
    for nom, code, nivel, pais in ligas:
        html = fetcher.get("%s/-/startseite/wettbewerb/%s/plus/?saison_id=%s" % (BASE, code, season))
        if not html:
            print("%-6s %-5s %-4s %-30s %-38s %s" % (pais, code, nivel, nom[:30], "(no se pudo abrir)", "  0  ✗ REVISAR")); malas += 1; continue
        soup = BeautifulSoup(html, "lxml")
        h1 = soup.select_one("h1")
        titulo = _limpia(h1.get_text(" ")) if h1 else (_limpia(soup.title.get_text()) if soup.title else "?")
        n = len(parse_clubs(html))
        marca = "✓" if n >= 8 else "✗ REVISAR"
        if n < 8: malas += 1
        print("%-6s %-5s %-4s %-30s %-38s %3d  %s" % (pais, code, nivel, nom[:30], titulo[:38], n, marca))
    print("\n%d competición(es) a revisar. Corrige el código con --liga CODIGO=\"Nombre\" si alguna no coincide." % malas if malas else "\nTodas las competiciones respondieron con clubes.")


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--season", type=int, default=2026,
                    help="Año de inicio de temporada (2026 = 2026/27)")
    ap.add_argument("--pais", default="es",
                    help="País(es) separados por coma o grupo: %s | grupos: %s (por defecto es)" % (
                        ",".join(sorted(PAISES)), ",".join(sorted(GRUPOS_PAIS))))
    ap.add_argument("--nivel", default="", help="Solo estos niveles, p. ej. 1 o 1,2 (1 = primera división). Vacío = todos")
    ap.add_argument("--liga", action="append", default=[], metavar="CODIGO=Nombre",
                    help="Añade una competición por su código de Transfermarkt (repetible). Admite nivel: CODIGO=Nombre@4")
    ap.add_argument("--listar", action="store_true", help="Muestra las competiciones seleccionadas y sale")
    ap.add_argument("--verificar", action="store_true",
                    help="Pre-vuelo: comprueba que cada código abre la competición correcta (1 petición por liga) y sale")
    ap.add_argument("--descubrir", default="", metavar="PAIS|URL",
                    help="Lista los códigos de competición de un país (es,en,it,de,fr,pt,nl,be,sc,tr) o de una URL de Transfermarkt, y sale")
    ap.add_argument("--separar", action="store_true",
                    help="Guarda una carpeta por competición (OUT/<pais>-<codigo>/) nada más acabar cada una")
    ap.add_argument("--out", default=None, help="Carpeta de salida (por defecto salida, o salida-<pais> si no es es)")
    ap.add_argument("--cache", default="cache")
    ap.add_argument("--leagues", default="",
                    help="Códigos separados por coma (ej. ES1,ES2) para limitar dentro de lo seleccionado. Vacío = todas")
    ap.add_argument("--limit-clubs", type=int, default=0,
                    help="Máximo de equipos por liga (para pruebas)")
    ap.add_argument("--no-profiles", action="store_true",
                    help="No abrir la ficha de cada jugador (sin posiciones secundarias, mucho más rápido)")
    ap.add_argument("--perfiles-valor-min", type=int, default=0, metavar="EUR",
                    help="Abrir la ficha solo de jugadores con valor de mercado >= EUR (ej. 1000000). Ahorra horas en descargas grandes")
    ap.add_argument("--delay-min", type=float, default=3.0)
    ap.add_argument("--delay-max", type=float, default=6.0)
    ap.add_argument("--extras", default="", help="CSV con sueldo y cláusula")
    ap.add_argument("--debug-profile", default="",
                    help="ID de un jugador (ej. 411295): muestra sus posiciones y guarda su HTML, y sale")
    args = ap.parse_args()

    if args.debug_profile:
        f = Fetcher(args.cache, 0.5, 1.0)
        url = BASE + "/-/profil/spieler/" + args.debug_profile
        html = f.get(url)
        if not html:
            print("No se pudo descargar", url)
            return
        main_pos, sec = parse_profile_positions(html)
        Path("debug_profile_%s.html" % args.debug_profile).write_text(html, encoding="utf-8")
        print("Principal  :", main_pos, "->", a_codigo(main_pos))
        print("Secundarias:", sec, "->", [a_codigo(s) for s in sec])
        print("HTML guardado en debug_profile_%s.html" % args.debug_profile)
        return

    if args.descubrir:
        descubrir_ligas(Fetcher(args.cache, 0.5, 1.0), args.descubrir)
        return

    ligas = seleccionar_ligas(args.pais, args.nivel, args.liga)
    wanted = {c.strip().upper() for c in args.leagues.split(",") if c.strip()}
    if wanted: ligas = [l for l in ligas if l[1] in wanted]
    if not ligas:
        raise SystemExit("No hay ninguna competición con esos filtros (--pais/--nivel/--leagues).")
    if args.listar:
        for nom, cod, nivel, pais in ligas: print("%-4s niv %d  %-6s %s" % (pais, nivel, cod, nom))
        print("%d competiciones" % len(ligas))
        return
    if args.out is None:
        args.out = "salida" if args.pais == "es" else "salida-" + args.pais.replace(",", "_")

    fetcher = Fetcher(args.cache, args.delay_min, args.delay_max)
    if args.verificar:
        verificar_ligas(fetcher, ligas, args.season)
        return
    extras = load_extras(args.extras) if args.extras else ({}, {})

    teams, flat = [], []
    try:
        for liga, code, nivel, pais in ligas:
            print(f"\n=== [{pais}] {liga} ({code}) ===")
            html = fetcher.get(
                f"{BASE}/-/startseite/wettbewerb/{code}/plus/?saison_id={args.season}")
            if not html:
                print("  ! no se pudo abrir la liga; revisa el código", file=sys.stderr)
                continue
            clubs = parse_clubs(html)
            if not clubs:
                print("  ! %s no devolvió clubes: ¿código incorrecto o temporada sin datos? Revisa la URL en el navegador." % code, file=sys.stderr)
                continue
            if args.limit_clubs:
                clubs = clubs[:args.limit_clubs]
            print(f"  {len(clubs)} equipos")
            teams_l, flat_l = [], []
            try:
                for club in clubs:
                    print(f"- {club['nombre']}")
                    html = fetcher.get(
                        f"{BASE}/-/kader/verein/{club['id']}/saison_id/{args.season}/plus/1")
                    players = parse_squad(html) if html else []
                    print(f"    {len(players)} jugadores")

                    for p in players:
                        if not args.no_profiles and (p.get("valor_mercado_eur") or 0) >= args.perfiles_valor_min:
                            ph = fetcher.get(p["url_transfermarkt"])
                            if ph:
                                main_pos, sec = parse_profile_positions(ph)
                                if main_pos:
                                    p["posicion_principal"] = main_pos
                                p["posiciones_secundarias"] = sec

                        p["posicion_principal_codigo"] = a_codigo(p["posicion_principal"])
                        p["posiciones_secundarias_codigo"] = [x for x in (a_codigo(s) for s in p["posiciones_secundarias"]) if x]

                        n, c = norm(p["nombre"]), norm(club["nombre"])
                        ex = extras[1].get((n, c)) or extras[0].get(n)
                        p["sueldo_eur"] = ex["sueldo_eur"] if ex else None
                        p["clausula_rescision_eur"] = ex["clausula_rescision_eur"] if ex else None

                        p.update({"pais": pais, "nivel": nivel, "liga": liga,
                                  "equipo": club["nombre"], "equipo_id": club["id"]})
                        flat_l.append(p)

                    if not players:
                        print("    ! plantilla vacía o sin descargar: vuelve a lanzar el mismo comando para reintentarla", file=sys.stderr)
                    teams_l.append({"pais": pais, "nivel": nivel, "liga": liga, "equipo": club["nombre"],
                                    "equipo_id": club["id"], "jugadores": [x for x in players]})
            finally:
                teams.extend(teams_l); flat.extend(flat_l)
                if args.separar and teams_l:
                    save_all(str(Path(args.out) / ("%s-%s" % (pais, code))), teams_l, flat_l)
    except KeyboardInterrupt:
        print("\nInterrumpido: guardo lo obtenido hasta ahora...")
    finally:
        if not args.separar:
            save_all(args.out, teams, flat)
        if fetcher.fallos:
            print("\n⚠ %d página(s) no se pudieron descargar (quedan sin datos). Vuelve a lanzar el MISMO comando:" % len(fetcher.fallos))
            print("  lo ya descargado está en caché y solo reintentará lo que falta.")
            for u in fetcher.fallos[:10]: print("   ", u)


if __name__ == "__main__":
    main()
