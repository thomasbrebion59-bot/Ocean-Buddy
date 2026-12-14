#!/usr/bin/env python3
"""
« Y aller » : aéroports proches, fuseau horaire et repères pays de chaque spot (data/access.json).

Sources ouvertes réunies dans un dossier de cache (scripts/fetch-access.py les télécharge) :
  airports.csv     OurAirports (domaine public) — https://davidmegginson.github.io/ourairports-data/airports.csv
  tz.json          fuseau IANA de chaque spot (Open-Meteo, timezone=auto)
  mledoze.json     mledoze/countries (ODbL) : monnaies, langues, indicatif téléphonique
  iso-639-3.tab    facultatif : table ISO 639-3 (SIL), pour les codes de langue à deux lettres sans le paquet pycountry

Les distances sont à vol d'oiseau depuis le secteur du spot ; le trajet réel est plus long.
Seuls les aéroports avec des vols réguliers et un code IATA sont retenus.

  python3 scripts/build-access.py <dossier de cache>
      Tout le catalogue (tz.json doit contenir tous les spots).

  python3 scripts/build-access.py <dossier de cache> --only <liste> --merge
      Un lot : calcule seulement les spots de la liste et les ajoute à data/access.json et à la vue générée.
      Les fiches et les pays déjà présents ne sont jamais recalculés ni réécrits (octets vérifiés) ;
      --replace le permet pour les seuls identifiants de la liste (les pays restent tels quels).

  python3 scripts/build-access.py <dossier de cache> --only <liste> --out <fichier.json>
      Calcule les spots de la liste dans un fichier à part, sans toucher au dépôt (contrôle, comparaison).

<liste> : fichier .json d'identifiants ou d'objets {"id","lat","lon","waterType","country"}, lot .cjs,
« manquants:access », « edition:<édition> » ou « id1,id2 » (voir scripts/lot_outils.py).
"""
import argparse, csv, hashlib, json, math, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

try:
    import pycountry
except ImportError:  # noqa
    pycountry = None

META = {'edition': '2026-10', 'sources': {'airports': 'OurAirports (domaine public)', 'countries': 'mledoze/countries (ODbL)', 'tz': 'Open-Meteo'}}
# « Saint-Martin » est le nom français courant de deux territoires dans mledoze (MF, partie française, et SX, Sint Maarten) :
# sans cette ligne le dernier lu gagne (SX). Les spots du catalogue sont du côté français, comme dans data/access.json.
MANUAL = {'bonaire': 'BQ', 'cap vert': 'CV', 'la reunion': 'RE', 'maurice': 'MU', 'palaos': 'PW', 'saint martin': 'MF'}


def hav(a, b, c, d):
    p1, p2 = math.radians(a), math.radians(c)
    dl = math.radians(d - b)
    x = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(min(1, x)))


def norm(s):
    return unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode().replace('-', ' ').replace("'", ' ').replace('’', ' ').strip()


def dumps(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'))


def load_airports(cache):
    airports = []
    with open(os.path.join(cache, 'airports.csv'), newline='', encoding='utf8') as f:
        for r in csv.DictReader(f):
            if r['type'] not in ('large_airport', 'medium_airport') or r['scheduled_service'] != 'yes' or not r['iata_code']:
                continue
            airports.append((float(r['latitude_deg']), float(r['longitude_deg']), r['iata_code'], r['name'], r['municipality'], 1 if r['type'] == 'large_airport' else 0, r['iso_country']))
    return airports


def load_countries(cache):
    countries = json.load(open(os.path.join(cache, 'mledoze.json'), encoding='utf8'))
    by_name, by_code = {}, {}
    for c in countries:
        by_code[c['cca2']] = c
        for k in (c['translations'].get('fra', {}).get('common'), c['translations'].get('fra', {}).get('official'), c['name']['common']):
            if k:
                by_name[norm(k)] = c['cca2']
    return by_name, by_code


def load_iso639(cache):
    """Table ISO 639-3 → code à deux lettres, pour remplacer pycountry quand il n'est pas installé."""
    fn = os.path.join(cache, 'iso-639-3.tab')
    if not os.path.exists(fn):
        return None
    table = {}
    with open(fn, encoding='utf8') as f:
        for r in csv.DictReader(f, delimiter='\t'):
            if r.get('Part1'):
                table[r['Id']] = r['Part1']
    return table


class Access:
    def __init__(self, cache):
        self.airports = load_airports(cache)
        self.tz = json.load(open(os.path.join(cache, 'tz.json'), encoding='utf8'))
        self.by_name, self.by_code = load_countries(cache)
        self.iso639 = None if pycountry else load_iso639(cache)
        self.no_lang_table = not pycountry and self.iso639 is None

    def lang2(self, code3):
        if pycountry:
            l = pycountry.languages.get(alpha_3=code3)
            if l and getattr(l, 'alpha_2', None):
                return l.alpha_2
        elif self.iso639:
            return self.iso639.get(code3, code3)
        return code3

    def code(self, country):
        return MANUAL.get(norm(country)) or self.by_name.get(norm(country))

    def spot(self, sid, lat, lon, country):
        near = sorted(((hav(lat, lon, a[0], a[1]), a) for a in self.airports), key=lambda x: x[0])
        picks = []
        for d, a in near[:12]:
            if len(picks) >= 3:
                break
            if picks and d > 350:
                break
            picks.append([a[2], a[3], a[4], round(d), a[5]])
        # Toujours proposer un grand aéroport international s'il est à moins de 400 km et absent de la liste
        if not any(p[4] for p in picks):
            for d, a in near[:60]:
                if a[5] and d < 400:
                    picks.append([a[2], a[3], a[4], round(d), 1])
                    break
        return {'ap': picks, 'tz': self.tz.get(sid), 'cc': self.code(country)}

    def country(self, code):
        c = self.by_code[code]
        idd = c.get('idd') or {}
        suf = idd.get('suffixes') or ['']
        return {
            'cur': sorted((c.get('currencies') or {}).keys()),
            'lang': [self.lang2(k) for k in (c.get('languages') or {}).keys()][:3],
            'tel': (idd.get('root') or '') + (suf[0] if len(suf) == 1 else ''),
        }


def write_outputs(out):
    """data/access.json, la vue navigateur chargée à la demande et son empreinte dans spot-data.js."""
    with open(os.path.join(ROOT, 'data', 'access.json'), 'w') as f:
        f.write(dumps(out))
    body = '/* Généré depuis data/access.json par scripts/build-access.py. Ne pas modifier à la main. */\nwindow.OCEAN_ACCESS=' + dumps(out) + ';\n'
    open(os.path.join(ROOT, 'assets', 'data', 'spot-access.js'), 'w').write(body)
    h = hashlib.sha1(body.encode()).hexdigest()[:12]
    js = os.path.join(ROOT, 'spot-data.js')
    code = open(js).read()
    code2 = re.sub(r"assets/data/spot-access\.js\?v=[0-9a-f]+", 'assets/data/spot-access.js?v=' + h, code)
    if code2 != code:
        open(js, 'w').write(code2)
    return f"assets/data/spot-access.js : {len(body)//1024} Ko (v={h})"


def main(cache):
    acc = Access(cache)
    catalog = json.load(open(os.path.join(ROOT, 'data', 'catalog.json')))
    spots, cinfo = {}, {}
    for s in catalog:
        e = acc.spot(s['id'], s['coords']['lat'], s['coords']['lon'], s['country'])
        spots[s['id']] = e
        code = e['cc']
        if code and code not in cinfo and code in acc.by_code:
            cinfo[code] = acc.country(code)
    out = {'meta': META, 'countries': cinfo, 'spots': spots}
    views = write_outputs(out)
    miss = [k for k, v in spots.items() if not v['cc']]
    print(f"data/access.json : {len(spots)} spots, {len(cinfo)} pays ; sans pays : {miss[:10]}")
    print(views)


def main_only(args):
    """Un lot : seulement les spots de la liste, écrits à part (--out) ou ajoutés à l'existant (--merge)."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from lot_outils import resolve_spots
    acc = Access(args.cache)
    spots = resolve_spots(args.only)
    path = os.path.join(ROOT, 'data', 'access.json')
    old_text = open(path).read()
    old = json.loads(old_text)
    if args.merge and dumps(old) != old_text:
        sys.exit("data/access.json n'est pas dans la forme écrite par ce script : fusion refusée (les autres fiches changeraient).")
    new, cinfo, kept, problems = {}, {}, [], []
    for s in spots:
        if args.merge and s['id'] in old['spots'] and not args.replace:
            kept.append(s['id'])
            continue
        if not s['country']:
            problems.append(f"{s['id']} : pas de pays (champ country)")
            continue
        e = acc.spot(s['id'], s['lat'], s['lon'], s['country'])
        new[s['id']] = e
        if not s['inCatalog']:
            problems.append(f"{s['id']} : absent de data/catalog.json (lancer d'abord scripts/add-spots.cjs)")
        if not e['tz']:
            problems.append(f"{s['id']} : pas de fuseau dans tz.json (lancer scripts/fetch-access.py)")
        if not e['cc']:
            problems.append(f"{s['id']} : pays « {s['country']} » introuvable dans mledoze.json (compléter MANUAL)")
        if not e['ap']:
            problems.append(f"{s['id']} : aucun aéroport retenu")
        code = e['cc']
        known = old['countries'] if args.merge else {}
        if code and code not in known and code not in cinfo and code in acc.by_code:
            if acc.no_lang_table:
                problems.append(f"{s['id']} : nouveau pays {code}, mais ni pycountry ni iso-639-3.tab pour ses langues (lancer scripts/fetch-access.py)")
            cinfo[code] = acc.country(code)
        print(f"  {s['id']} : {e['cc']} {e['tz']} ; " + ', '.join(f"{p[0]} {p[3]} km" for p in e['ap']))
    if kept:
        print(f"Déjà dans data/access.json, laissés tels quels : {', '.join(kept)}")
    if args.out:
        with open(args.out, 'w') as f:
            f.write(dumps({'meta': META, 'countries': cinfo, 'spots': new}))
        print(f"{args.out} : {len(new)} spots, {len(cinfo)} pays" + (' ; à voir : ' + ' | '.join(problems) if problems else ''))
        return
    if problems:
        sys.exit('Fusion refusée, rien n\'est écrit :\n  ' + '\n  '.join(problems))
    if not new:
        print('Rien à ajouter.')
        return
    countries = dict(old['countries'])
    countries.update(cinfo)
    merged = dict(old['spots'])
    merged.update(new)
    out = {'meta': old['meta'], 'countries': countries, 'spots': merged}
    touched = set(new)
    for sid, rec in old['spots'].items():
        if sid not in touched and dumps(merged[sid]) != dumps(rec):
            sys.exit(f"Contrôle : la fiche {sid} aurait changé. Rien n'est écrit.")
    for code, rec in old['countries'].items():
        if dumps(countries[code]) != dumps(rec):
            sys.exit(f"Contrôle : le pays {code} aurait changé. Rien n'est écrit.")
    if not cinfo and not (touched & set(old['spots'])) and not dumps(out).startswith(old_text[:-2]):
        sys.exit("Contrôle : le début du fichier aurait changé. Rien n'est écrit.")
    views = write_outputs(out)
    print(f"data/access.json : {len(old['spots'])} → {len(merged)} spots ({len(new)} de la liste), {len(old['countries'])} → {len(countries)} pays")
    print(views)


if __name__ == '__main__':
    if len(sys.argv) < 2 or sys.argv[1].startswith('-'):
        sys.exit(__doc__)
    ap = argparse.ArgumentParser(add_help=False)
    ap.add_argument('cache')
    ap.add_argument('--only')
    ap.add_argument('--merge', action='store_true')
    ap.add_argument('--out')
    ap.add_argument('--replace', action='store_true')
    args = ap.parse_args()
    if args.only is None:
        if args.merge or args.out or args.replace:
            sys.exit('--merge, --out et --replace demandent --only <liste>.')
        main(args.cache)
    elif bool(args.merge) == bool(args.out):
        sys.exit('Avec --only, choisir --merge (ajoute à data/access.json) ou --out <fichier> (écrit à part).')
    else:
        main_only(args)
