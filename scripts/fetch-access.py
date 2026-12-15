#!/usr/bin/env python3
"""
Remplit le dossier de cache que lit scripts/build-access.py, pour une liste de spots.

  python3 scripts/fetch-access.py <dossier de cache> --spots <liste> [--refresh-airports] [--pause 2]

<liste> : fichier .json (identifiants du catalogue, ou objets {"id","lat","lon","waterType","country"}), lot .cjs,
« manquants:access » (fiches du catalogue pas encore dans data/access.json), « edition:catalogue-2026-12 »
ou « id1,id2 ».

Ce qui est écrit :
  airports.csv     OurAirports (domaine public), le fichier entier (13 Mo), une fois ; --refresh-airports le reprend
  mledoze.json     mledoze/countries (ODbL), une fois
  iso-639-3.tab    table ISO 639-3 (SIL), une fois : codes de langue à deux lettres quand pycountry n'est pas installé
  tz.json          {"<id>": "<fuseau IANA>"} : Open-Meteo, timezone=auto, une requête par spot absent du fichier
  tz_coords.json   coordonnées utilisées pour chaque fuseau (un spot déplacé est redemandé)

Reprise : rien de ce qui est en cache n'est redemandé. Une requête à la fois, pause après chacune, 429 respecté.
Sources ouvertes, sans compte ni clé. Seules les coordonnées partent vers Open-Meteo. Ne modifie rien dans le dépôt.
"""
import argparse, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lot_outils import Http, QuotaError, log, read_json, resolve_spots, write_bytes, write_json  # noqa: E402

FILES = [
    ('airports.csv', 'https://davidmegginson.github.io/ourairports-data/airports.csv', b'"id","ident","type"', 5_000_000),
    ('mledoze.json', 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json', b'[', 500_000),
    ('iso-639-3.tab', 'https://iso639-3.sil.org/sites/iso639-3/files/downloads/iso-639-3.tab', b'Id\t', 100_000),
]
TZ_URL = 'https://api.open-meteo.com/v1/forecast'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cache')
    ap.add_argument('--spots', required=True)
    ap.add_argument('--refresh-airports', action='store_true')
    ap.add_argument('--pause', type=float, default=2.0)
    a = ap.parse_args()
    spots = resolve_spots(a.spots)
    os.makedirs(a.cache, exist_ok=True)
    http = Http(pause=a.pause)
    try:
        for name, url, head, min_size in FILES:
            fn = os.path.join(a.cache, name)
            if os.path.exists(fn) and not (name == 'airports.csv' and a.refresh_airports):
                continue
            data = http.get(url, timeout=300)
            if not data.lstrip(b'\xef\xbb\xbf').startswith(head) or len(data) < min_size:
                sys.exit(f'{name} : contenu inattendu ({len(data)} octets, début {data[:40]!r})')
            write_bytes(fn, data)
            log(f'  {name} : {len(data) // 1024} Ko')
        tz_fn, co_fn = os.path.join(a.cache, 'tz.json'), os.path.join(a.cache, 'tz_coords.json')
        tz, co = read_json(tz_fn, {}), read_json(co_fn, {})
        done = 0
        for k, s in enumerate(spots, 1):
            sid, here = s['id'], [s['lat'], s['lon']]
            if tz.get(sid) and co.get(sid) == here:
                continue
            d = http.get_json(f'{TZ_URL}?latitude={s["lat"]}&longitude={s["lon"]}&timezone=auto&forecast_days=1&daily=sunrise')
            zone = d.get('timezone')
            if not isinstance(zone, str) or not zone:
                sys.exit(f'{sid} : Open-Meteo n\'a pas renvoyé de fuseau ({str(d)[:200]})')
            tz[sid], co[sid] = zone, here
            write_json(tz_fn, tz)
            write_json(co_fn, co)
            done += 1
            log(f'  tz {k}/{len(spots)} {sid} : {zone}')
    except QuotaError as e:
        log(f'ARRÊT : {e}\nRelance la même commande plus tard : ce qui est en cache est gardé.')
        sys.exit(2)
    log(f'Fuseaux : {done} demandés, {len(spots) - done} déjà en cache. Terminé : {http.count} requêtes.')


if __name__ == '__main__':
    main()
