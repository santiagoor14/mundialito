"""Descarga fotos (Wikipedia/Wikimedia Commons), banderas (flagcdn) y el mapa (world-atlas).

Uso: python3 -I tools/fetch_assets.py <carpeta_raw>
Guarda en <carpeta_raw>/photos, /flags, /map y un photos.json con créditos.
"""
import json, sys, time, re, html, urllib.request, urllib.error, urllib.parse, pathlib

RAW = pathlib.Path(sys.argv[1])
UA = {"User-Agent": "MundialitoKidsGame/1.0 (private family game; contact: none)"}

PLAYERS = {
    "james": "James_Rodríguez", "lucho": "Luis_Díaz_(footballer,_born_1997)",
    "falcao": "Radamel_Falcao", "pibe": "Carlos_Valderrama", "higuita": "René_Higuita",
    "cuadrado": "Juan_Cuadrado", "messi": "Lionel_Messi", "maradona": "Diego_Maradona",
    "dimaria": "Ángel_Di_María", "julian": "Julián_Álvarez", "dibu": "Emiliano_Martínez",
    "pele": "Pelé", "neymar": "Neymar", "vini": "Vinícius_Júnior",
    "ronaldo9": "Ronaldo_(Brazilian_footballer)", "ronaldinho": "Ronaldinho",
    "suarez": "Luis_Suárez", "valverde": "Federico_Valverde", "alexis": "Alexis_Sánchez",
    "enner": "Enner_Valencia", "chicharito": "Javier_Hernández", "ochoa": "Guillermo_Ochoa",
    "pulisic": "Christian_Pulisic", "cr7": "Cristiano_Ronaldo", "mbappe": "Kylian_Mbappé",
    "zidane": "Zinedine_Zidane", "griezmann": "Antoine_Griezmann", "yamal": "Lamine_Yamal",
    "iniesta": "Andrés_Iniesta", "casillas": "Iker_Casillas", "kane": "Harry_Kane",
    "bellingham": "Jude_Bellingham", "haaland": "Erling_Haaland", "modric": "Luka_Modrić",
    "vandijk": "Virgil_van_Dijk", "cruyff": "Johan_Cruyff", "neuer": "Manuel_Neuer",
    "debruyne": "Kevin_De_Bruyne", "lewandowski": "Robert_Lewandowski", "buffon": "Gianluigi_Buffon",
    "salah": "Mohamed_Salah", "mane": "Sadio_Mané", "hakimi": "Achraf_Hakimi",
    "son": "Son_Heung-min", "mitoma": "Kaoru_Mitoma",
}

FLAGS = ("co ar br uy cl ec pe ve py bo mx us ca cr pa jm ht pt fr es gb-eng gb-sct de it nl be hr "
         "pl ch no se dk at cz rs gr tr ua eg sn ma ng gh cm ci dz tn za cv kr jp au sa ir qa cn nz uz jo").split()


def get(url, binary=False, tries=6):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            time.sleep(2)
            return data if binary else json.loads(data)
        except urllib.error.HTTPError as e:
            if e.code != 429 or i == tries - 1:
                raise
            wait = int(e.headers.get("Retry-After") or 0) or 15 * (i + 1)
            print("  429, esperando", wait, "s"); sys.stdout.flush()
            time.sleep(wait)


def strip_tags(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def photos():
    out = RAW / "photos"
    credits = {}
    for pid, title in PLAYERS.items():
        try:
            summ = get("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title))
            orig = summ.get("originalimage", {}).get("source")
            if not orig:
                print("SIN FOTO", pid); continue
            fname = urllib.parse.unquote(orig.split("?")[0].rsplit("/", 1)[-1])
            q = ("https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo"
                 "&iiprop=url|extmetadata&iiurlwidth=420&titles=" + urllib.parse.quote("File:" + fname))
            pages = get(q)["query"]["pages"]
            info = next(iter(pages.values())).get("imageinfo", [{}])[0]
            meta = info.get("extmetadata", {})
            thumb = info.get("thumburl") or summ["thumbnail"]["source"]
            img = out / f"{pid}.img"
            if not img.exists():
                img.write_bytes(get(thumb, binary=True))
            credits[pid] = {
                "file": fname,
                "author": strip_tags(meta.get("Artist", {}).get("value", "Desconocido"))[:120],
                "license": strip_tags(meta.get("LicenseShortName", {}).get("value", "")),
                "page": info.get("descriptionurl", ""),
            }
            print("ok", pid, credits[pid]["license"]); sys.stdout.flush()
        except Exception as e:
            print("ERROR", pid, e)
        time.sleep(0.4)
    (RAW / "photos.json").write_text(json.dumps(credits, ensure_ascii=False, indent=1))


def flags():
    for c in FLAGS:
        try:
            (RAW / "flags" / f"{c}.png").write_bytes(get(f"https://flagcdn.com/w320/{c}.png", binary=True))
        except Exception as e:
            print("ERROR flag", c, e)


def world_map():
    data = get("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json", binary=True)
    (RAW / "map" / "countries-110m.json").write_bytes(data)


if __name__ == "__main__":
    photos()
