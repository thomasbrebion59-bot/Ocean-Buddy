#!/usr/bin/env python3
"""
Remplit le dossier de cache lu par scripts/build-wildlife.py (« Observé ici »), pour les seuls spots demandés.
Le script de téléchargement d'octobre 2026 n'avait pas été gardé ; celui-ci le reconstitue (réglages retrouvés et
contrôlés sur les fiches existantes : docs/faune-nouveaux-spots.md).

  python3 scripts/fetch-wildlife.py <dossier de cache> --spots <liste> [--avant AAAA-MM-JJ]

<liste> : fichier .json, lot .cjs, « manquants:wildlife », « edition:catalogue-2026-12 » ou « id1,id2 »
(voir scripts/lot_outils.py). Sources ouvertes, sans compte ni clé :

  iNaturalist  (api.inaturalist.org/v1)  espèces observées autour du spot, niveau « recherche », dans les groupes
               aquatiques de GROUPS : rayon de 12 km, porté à 30 km sous 15 espèces ; fiches des espèces (nom français
               et anglais, statut UICN mondial, photo sous licence libre) ; observations par mois des trois premières
               espèces phares affichées (au moins 6 observations).
  WoRMS        (marinespecies.org/rest)  milieu de chaque espèce : marin, saumâtre, eau douce, terrestre.
  OBIS         (api.obis.org/v3)         nombre d'espèces marines recensées dans un carré de ±0,135° autour du spot (mer).

Fichiers écrits : inat/sc_<id>.json, inat/taxa_en.json, inat/worms.json, inat/hist.json, obis/<id>.json.
Rien de ce qui est en cache n'est redemandé : relancer la même commande reprend où elle s'était arrêtée.
--avant ne sert qu'au contrôle de l'outil : seules les observations créées avant cette date comptent, ce qui redonne
l'état d'iNaturalist à une date passée (à faire dans un dossier de cache à part).

Confidentialité : seules les coordonnées, des identifiants d'espèces et des noms scientifiques partent vers ces
services ; agent utilisateur générique, une requête à la fois (voir lot_outils.Http).
"""
import argparse, importlib.util, json, os, re, sys, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from lot_outils import Http, QuotaError, log, read_json, resolve_spots, write_json  # noqa: E402

_spec = importlib.util.spec_from_file_location('build_wildlife', os.path.join(HERE, 'build-wildlife.py'))
BW = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(BW)

INAT = 'https://api.inaturalist.org/v1'
WORMS = 'https://www.marinespecies.org/rest'
OBIS = 'https://api.obis.org/v3'

# Groupes demandés à iNaturalist (identifiants de taxons). Retrouvés d'après les 2 700 espèces des fiches d'octobre.
GROUPS = {
    'Actinopterygii': 47178, 'Elasmobranchii': 47273, 'Cetacea': 152871, 'Phocidae': 41687, 'Otariidae': 41736,
    'Odobenidae': 41764, 'Sirenia': 46306, 'Chelonioidea': 372234, 'Spheniscidae': 3806, 'Sulidae': 3784,
    'Alcidae': 71295, 'Cephalopoda': 47459, 'Nudibranchia': 47113, 'Bivalvia': 47584, 'Decapoda': 47186,
    'Cnidaria': 47534, 'Echinodermata': 47549, 'Porifera': 48824,
}
# Espèces phares : celles dont on demande les observations par mois.
FLAGSHIP = {GROUPS[k] for k in ('Cetacea', 'Elasmobranchii', 'Chelonioidea', 'Phocidae', 'Otariidae', 'Odobenidae', 'Sirenia', 'Spheniscidae')}
FREE = ('cc0', 'cc-by', 'cc-by-sa')      # licences de photo acceptées (jamais NC ni ND)
RADIUS, WIDE, FEW = 12, 30, 15           # km ; sous FEW espèces à 12 km, on passe à 30 km
ROWS = 60                                # lignes gardées par relevé (18 sont affichées après le tri par milieu)
FLAGS_PER_SPOT, FLAG_MIN = 3, 6
HALF = 0.135                             # demi-côté du carré OBIS, en degrés
IUCN = {'CRITICALLY ENDANGERED': 'CR', 'ENDANGERED': 'EN', 'VULNERABLE': 'VU', 'NEAR THREATENED': 'NT', 'LEAST CONCERN': 'LC'}


def url(base, params):
    return base + '?' + urllib.parse.urlencode(params)


def species_counts(http, s, radius, before):
    q = {'lat': s['lat'], 'lng': s['lon'], 'radius': radius, 'quality_grade': 'research',
         'taxon_id': ','.join(str(v) for v in GROUPS.values()), 'locale': 'fr', 'per_page': ROWS}
    if before:
        q['created_d2'] = before
    d = http.get_json(url(INAT + '/observations/species_counts', q))
    rows = []
    for r in d.get('results', []):
        t = r['taxon']
        row = {'id': t['id'], 'c': r['count'], 'rank': t.get('rank')}
        if t.get('preferred_common_name'):
            row['fr'] = t['preferred_common_name']
        rows.append(row)
    return {'r': radius, 'total': d.get('total_results', len(rows)), 'res': rows}


def credit(p):
    """Le crédit tel qu'iNaturalist l'écrit en anglais, que build-wildlife.py sait raccourcir. Une réponse arrive
    parfois dans une autre langue (« bazı hakları saklıdır (CC BY), yükleyen: … ») : elle est ramenée à cette forme."""
    a = ' '.join((p.get('attribution') or '').split())
    if 'rights reserved' in a:
        return a
    if p.get('license_code') == 'cc0':
        return 'no rights reserved'
    m = re.match(r'^\(c\) (.+), [^,()]+ \((CC BY(?:-SA)?)\)', a)
    return f'(c) {m.group(1)}, some rights reserved ({m.group(2)})' if m else a


def free_photo(p):
    if p and p.get('license_code') in FREE and p.get('medium_url'):
        return {'u': p['medium_url'], 'a': credit(p)}
    return None


def taxon_entry(t):
    """Ce que build-wildlife.py lit d'une espèce, plus le nom français et le groupe phare (pour ce script)."""
    e = {'sci': t['name']}
    if t.get('english_common_name'):
        e['en'] = t['english_common_name']
    if t.get('preferred_common_name'):
        e['fr'] = t['preferred_common_name']         # demandé avec locale=fr : absent quand iNaturalist n'a pas de nom français
    cs = t.get('conservation_status') or {}
    if 'iucn' in (cs.get('authority') or '').lower() and not cs.get('place') and not cs.get('place_id'):    # statut mondial seulement
        code = (cs.get('status') or '').upper()
        e['iucn'] = IUCN.get(code, code)
    photo = free_photo(t.get('default_photo'))
    if not photo:
        for tp in t.get('taxon_photos') or []:
            photo = free_photo(tp.get('photo'))
            if photo:
                break
    if photo:
        e['photo'] = photo
    if FLAGSHIP & set(t.get('ancestor_ids') or []):
        e['flag'] = 1
    return e


def observation_photo(http, tid):
    """Sans photo libre sur la fiche de l'espèce : la première photo libre de l'observation la mieux notée."""
    q = {'taxon_id': tid, 'photo_license': ','.join(FREE), 'quality_grade': 'research', 'order_by': 'votes', 'per_page': 5}
    d = http.get_json(url(INAT + '/observations', q))
    for o in d.get('results', []):
        for p in o.get('photos') or []:
            u = p.get('url') or ''
            if p.get('license_code') in FREE and 'inaturalist-open-data' in u and '/square.' in u:
                return {'u': u.replace('/square.', '/medium.'), 'a': credit(p)}
    return None


def worms_flags(http, names):
    """{nom scientifique: [marin, saumâtre, eau douce, terrestre]} ; None quand WoRMS ne connaît pas le nom."""
    q = [('scientificnames[]', n) for n in names] + [('like', 'false'), ('marine_only', 'false')]
    raw = http.get(WORMS + '/AphiaRecordsByNames?' + urllib.parse.urlencode(q))
    lists = json.loads(raw.decode('utf8')) if raw.strip() else []
    out = {}
    for name, recs in zip(names, lists + [[]] * (len(names) - len(lists))):
        recs = [r for r in (recs or []) if r]
        rec = next((r for r in recs if r.get('status') == 'accepted'), recs[0] if recs else None)
        out[name] = [int(bool(rec.get(k))) for k in ('isMarine', 'isBrackish', 'isFreshwater', 'isTerrestrial')] if rec else None
    return out


def histogram(http, s, radius, tid, before):
    q = {'taxon_id': tid, 'lat': s['lat'], 'lng': s['lon'], 'radius': radius, 'quality_grade': 'research',
         'date_field': 'observed', 'interval': 'month_of_year'}
    if before:
        q['created_d2'] = before
    m = http.get_json(url(INAT + '/observations/histogram', q)).get('results', {}).get('month_of_year', {})
    return [int(m.get(str(i), 0)) for i in range(1, 13)]


def obis_species(http, s):
    la, lo = s['lat'], s['lon']
    box = [(lo - HALF, la - HALF), (lo + HALF, la - HALF), (lo + HALF, la + HALF), (lo - HALF, la + HALF), (lo - HALF, la - HALF)]
    geometry = 'POLYGON((' + ','.join(f'{x:.4f} {y:.4f}' for x, y in box) + '))'
    d = http.get_json(url(OBIS + '/statistics', {'geometry': geometry}), timeout=240)
    return {'species': int(d.get('species') or 0), 'records': int(d.get('records') or 0)}


def main():
    ap = argparse.ArgumentParser(add_help=False)
    ap.add_argument('cache', nargs='?')
    ap.add_argument('--spots')
    ap.add_argument('--avant')
    args = ap.parse_args()
    if not args.cache or not args.spots:
        sys.exit(__doc__)
    spots = resolve_spots(args.spots)
    d = os.path.join(args.cache, 'inat')
    os.makedirs(d, exist_ok=True)
    os.makedirs(os.path.join(args.cache, 'obis'), exist_ok=True)
    f_taxa, f_worms, f_hist = (os.path.join(d, n) for n in ('taxa_en.json', 'worms.json', 'hist.json'))
    taxa, worms, hist = read_json(f_taxa, {}), read_json(f_worms, {}), read_json(f_hist, {})
    inat, slow = Http(pause=1.1), Http(pause=1.5)
    sc = {}

    log(f'1/6 Espèces observées autour de {len(spots)} spots (iNaturalist)')
    for s in spots:
        fn = os.path.join(d, f"sc_{s['id']}.json")
        rec = read_json(fn)
        if rec is None:
            rec = species_counts(inat, s, RADIUS, args.avant)
            if rec['total'] < FEW:
                rec = species_counts(inat, s, WIDE, args.avant)
            write_json(fn, rec)
            log(f"  {s['id']} : {rec['total']} espèces à moins de {rec['r']} km")
        sc[s['id']] = rec

    need = sorted({r['id'] for rec in sc.values() for r in rec['res'] if str(r['id']) not in taxa})
    log(f'2/6 Fiches de {len(need)} espèces (iNaturalist)')
    for i in range(0, len(need), 30):
        part = need[i:i + 30]
        res = inat.get_json(url(INAT + '/taxa/' + ','.join(map(str, part)), {'locale': 'fr', 'per_page': 30})).get('results', [])
        for t in res:
            taxa[str(t['id'])] = taxon_entry(t)
        for tid in part:                       # espèce retirée ou fusionnée depuis : notée pour ne pas la redemander
            taxa.setdefault(str(tid), None)
        write_json(f_taxa, taxa)
    for sid, rec in sc.items():                # le nom français vient de la fiche de l'espèce (locale=fr, sans repli)
        changed = False
        for r in rec['res']:
            fr = (taxa.get(str(r['id'])) or {}).get('fr')
            if r.get('fr') != fr:
                changed = True
                if fr:
                    r['fr'] = fr
                else:
                    r.pop('fr', None)
        if changed:
            write_json(os.path.join(d, f'sc_{sid}.json'), rec)
    known = {k: v for k, v in taxa.items() if v}

    names = sorted({known[str(r['id'])]['sci'] for rec in sc.values() for r in rec['res'] if str(r['id']) in known} - set(worms))
    log(f'3/6 Milieu de {len(names)} espèces (WoRMS)')
    for i in range(0, len(names), 40):
        worms.update(worms_flags(slow, names[i:i + 40]))
        write_json(f_worms, worms)

    by_id = {s['id']: s for s in spots}
    kept = {sid: BW.kept_rows(rec['res'], by_id[sid]['waterType'], known, worms) for sid, rec in sc.items()}
    nophoto = sorted({r['id'] for rows in kept.values() for r in rows if 'photo' not in known[str(r['id'])]})
    log(f'4/6 Photo libre parmi les observations pour {len(nophoto)} espèces affichées (iNaturalist)')
    for n, tid in enumerate(nophoto):
        taxa[str(tid)]['photo'] = observation_photo(inat, tid)      # None : aucune photo libre, l'espèce n'aura pas de carte
        if n % 20 == 19 or n == len(nophoto) - 1:
            write_json(f_taxa, taxa)

    todo = []
    for sid, rows in kept.items():
        flags = [r for r in rows if known[str(r['id'])].get('flag') and r['c'] >= FLAG_MIN][:FLAGS_PER_SPOT]
        todo += [(sid, r['id']) for r in flags if f"{sid}:{r['id']}" not in hist]
    log(f'5/6 Observations par mois de {len(todo)} espèces phares (iNaturalist)')
    for n, (sid, tid) in enumerate(todo):
        hist[f'{sid}:{tid}'] = histogram(inat, by_id[sid], sc[sid]['r'], tid, args.avant)
        if n % 20 == 19 or n == len(todo) - 1:
            write_json(f_hist, hist)

    sea = [s for s in spots if s['waterType'] == 'sea' and not os.path.exists(os.path.join(args.cache, 'obis', s['id'] + '.json'))]
    log(f'6/6 Espèces marines recensées autour de {len(sea)} spots (OBIS)')
    for s in sea:
        write_json(os.path.join(args.cache, 'obis', s['id'] + '.json'), obis_species(slow, s))
    shown = sum(1 for rows in kept.values() if len(rows) >= BW.MIN_ROWS)
    log(f'FINI : {len(spots)} spots, dont {shown} avec au moins {BW.MIN_ROWS} espèces ; {inat.count + slow.count} requêtes.')


if __name__ == '__main__':
    try:
        main()
    except QuotaError as e:
        log('ARRÊT :', e)
        sys.exit(2)
