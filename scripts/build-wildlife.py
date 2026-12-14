#!/usr/bin/env python3
"""
« Observé ici » : faune aquatique réellement observée autour de chaque spot (data/wildlife.json
et assets/data/spot-wildlife.js, chargé à la demande).

Sources réunies dans un dossier de cache par scripts/fetch-wildlife.py :
  inat/sc_<id>.json   iNaturalist, espèces des groupes aquatiques observées (niveau « recherche ») autour du spot
  inat/taxa_en.json   fiches des espèces : nom anglais, statut UICN mondial, photo sous licence libre (CC0, CC BY, CC BY-SA)
  inat/worms.json     WoRMS : milieu marin, saumâtre, d'eau douce ou terrestre
  inat/hist.json      observations par mois des espèces phares (cétacés, requins et raies, tortues, phoques, siréniens, manchots)
  inat/names_<l>.json noms communs dans les autres langues de l'app (facultatif)
  obis/<id>.json      OBIS, nombre d'espèces marines recensées dans un carré d'environ 30 km

  python3 scripts/build-wildlife.py <dossier de cache>
      Reconstruit tout depuis le cache. À ne lancer qu'avec un cache COMPLET : un spot absent du cache perd sa faune.

  python3 scripts/build-wildlife.py <dossier de cache> --only <liste> --merge
      Un lot : calcule seulement les spots de la liste et les ajoute à la fin de data/wildlife.json. Les fiches et les
      espèces déjà présentes ne sont ni recalculées ni réécrites (octets vérifiés avant l'écriture) ; --replace
      recalcule les spots de la liste qui existent déjà (jamais les autres, jamais une espèce déjà décrite).

  python3 scripts/build-wildlife.py <dossier de cache> --only <liste> --out <fichier.json>
      Calcul à part, sans toucher au dépôt (pour lire le résultat ou le comparer : scripts/compare-lot.py wildlife).

<liste> : fichier .json, lot .cjs, « manquants:wildlife », « edition:catalogue-2026-12 » ou « id1,id2 »
(voir scripts/lot_outils.py). Notice : docs/faune-nouveaux-spots.md.
"""
import argparse, glob, hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PER_SPOT = 18
MIN_ROWS = 3        # sous trois espèces, le bloc n'est pas affiché : la fiche n'est pas écrite
META = {'edition': '2026-10', 'sources': {'inat': 'iNaturalist, observations de niveau recherche', 'obis': 'OBIS', 'worms': 'WoRMS'}}
HEAD = '/* Généré depuis data/wildlife.json par scripts/build-wildlife.py. Ne pas modifier à la main. */\nwindow.OCEAN_WILDLIFE='


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'))


def load_cache(cache):
    """Tout ce que le calcul lit dans le dossier de cache."""
    d = os.path.join(cache, 'inat')
    read = lambda name, default=None: json.load(open(os.path.join(d, name))) if os.path.exists(os.path.join(d, name)) else default
    if not os.path.exists(os.path.join(d, 'taxa_en.json')):
        sys.exit(f'Cache incomplet : {os.path.join(d, "taxa_en.json")} manque (lancer scripts/fetch-wildlife.py).')
    names = {}
    for fn in glob.glob(os.path.join(d, 'names_*.json')):
        names[os.path.basename(fn)[6:-5]] = json.load(open(fn))
    return {'dir': cache, 'inat': d, 'taxa': read('taxa_en.json'), 'worms': read('worms.json', {}), 'hist': read('hist.json', {}), 'names': names}


def habitat_ok(worms, sci, water):
    """Garde les espèces du bon milieu : marin ou saumâtre pour la mer, eau douce pour les lacs et rivières."""
    w = worms.get(sci)
    if not w:
        return True  # inconnu de WoRMS : on garde (groupes déjà filtrés sur l'eau)
    marine, brackish, fresh, terr = (bool(x) for x in w)
    if water == 'sea':
        return marine or brackish
    return fresh or brackish or not marine


def clean_credit(a):
    if not a:
        return ''
    a = re.sub(r',?\s*uploaded by .*$', '', a)
    a = a.replace('some rights reserved', '').replace('no rights reserved', '').replace('  ', ' ')
    return re.sub(r'\s*,\s*\(', ' (', a).strip(' ,')


def kept_rows(res, water, taxa, worms):
    """Les lignes d'un relevé iNaturalist gardées pour un spot : espèces connues, du bon milieu, PER_SPOT au plus."""
    out = []
    for r in res:
        t = taxa.get(str(r['id']))
        if not t or r.get('rank') not in ('species', 'hybrid', None):
            continue
        if not habitat_ok(worms, t['sci'], water):
            continue
        out.append(r)
        if len(out) >= PER_SPOT:
            break
    return out


def spot_record(C, sid, water, used):
    """La fiche d'un spot depuis le cache, ou None (pas de relevé, ou moins de MIN_ROWS espèces). `used` reçoit ses espèces."""
    fn = os.path.join(C['inat'], f'sc_{sid}.json')
    if not os.path.exists(fn):
        return None
    d = json.load(open(fn))
    rows = []
    for r in kept_rows(d['res'], water, C['taxa'], C['worms']):
        h = C['hist'].get(f"{sid}:{r['id']}")
        row = [r['id'], r['c']]
        if h and sum(h) >= 6:
            row.append(h)
        rows.append(row)
        if r.get('fr'):
            used.setdefault(r['id'], {})['fr'] = r['fr']
    if len(rows) < MIN_ROWS:
        return None
    rec = {'r': d['r'], 'n': d['total'], 'sp': rows}
    ob = os.path.join(C['dir'], 'obis', sid + '.json')
    if os.path.exists(ob):
        o = json.load(open(ob))
        if o.get('species'):
            rec['o'] = o['species']
    for row in rows:
        used.setdefault(row[0], {})
    return rec


def taxon_record(C, tid, extra):
    t = C['taxa'][str(tid)]
    rec = {'s': t['sci']}
    if extra.get('fr'):
        rec['fr'] = extra['fr']
    if t.get('en'):
        rec['en'] = t['en']
    if t.get('iucn') in ('CR', 'EN', 'VU', 'NT'):
        rec['i'] = t['iucn']
    if t.get('photo'):
        p = t['photo']
        rec['p'] = [p['u'], clean_credit(p.get('a'))]
    loc = {l: n[str(tid)] for l, n in C['names'].items() if n.get(str(tid))}
    if loc:
        rec['n'] = loc
    return rec


def write_outputs(data):
    """data/wildlife.json, la vue chargée par l'app et son empreinte dans spot-data.js."""
    text = dumps(data)
    open(os.path.join(ROOT, 'data', 'wildlife.json'), 'w').write(text)
    body = HEAD + text + ';\n'
    open(os.path.join(ROOT, 'assets', 'data', 'spot-wildlife.js'), 'w').write(body)
    h = hashlib.sha1(body.encode()).hexdigest()[:12]
    js = os.path.join(ROOT, 'spot-data.js')
    code = open(js).read()
    code2 = re.sub(r"assets/data/spot-wildlife\.js\?v=[0-9a-f]+", 'assets/data/spot-wildlife.js?v=' + h, code)
    if code2 != code:
        open(js, 'w').write(code2)
    withp = sum(1 for t in data['taxa'].values() if 'p' in t)
    return f"{len(data['spots'])} spots, {len(data['taxa'])} espèces ({withp} avec photo libre) ; vue {len(body)//1024} Ko (v={h})"


def main(cache):
    """Tout reconstruire depuis le cache (les spots sans relevé dans le cache n'ont plus de faune)."""
    C = load_cache(cache)
    catalog = {s['id']: s for s in json.load(open(os.path.join(ROOT, 'data', 'catalog.json')))}
    used, spots = {}, {}
    for fn in glob.glob(os.path.join(C['inat'], 'sc_*.json')):
        sid = os.path.basename(fn)[3:-5]
        s = catalog.get(sid)
        if not s:
            continue
        rec = spot_record(C, sid, s.get('waterType'), used)
        if rec:
            spots[sid] = rec
    out_taxa = {tid: taxon_record(C, tid, extra) for tid, extra in used.items()}
    print('data/wildlife.json : ' + write_outputs({'meta': META, 'taxa': out_taxa, 'spots': spots}))


def main_only(args):
    """Un lot : seulement les spots de la liste, écrits à part (--out) ou ajoutés à l'existant (--merge)."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from lot_outils import resolve_spots
    C = load_cache(args.cache)
    spots = resolve_spots(args.only)
    path = os.path.join(ROOT, 'data', 'wildlife.json')
    old_text = open(path).read()
    old = json.loads(old_text)
    if args.merge and dumps(old) != old_text:
        sys.exit("data/wildlife.json n'est pas dans la forme écrite par ce script : fusion refusée (les autres fiches changeraient).")
    kept, new, used, empty, problems = [], {}, {}, [], []
    for s in spots:
        sid = s['id']
        if args.merge and sid in old['spots'] and not args.replace:
            kept.append(sid)
            continue
        if not s['inCatalog']:
            problems.append(f"{sid} : absent de data/catalog.json (lancer d'abord scripts/add-spots.cjs)")
        if not os.path.exists(os.path.join(C['inat'], f'sc_{sid}.json')):
            problems.append(f'{sid} : pas de relevé iNaturalist dans le cache (inat/sc_{sid}.json)')
            continue
        if s['waterType'] == 'sea' and not os.path.exists(os.path.join(C['dir'], 'obis', sid + '.json')):
            problems.append(f'{sid} : pas de compte OBIS dans le cache (obis/{sid}.json)')
        mine = {}
        rec = spot_record(C, sid, s['waterType'], mine)
        if not rec:
            empty.append(sid)
            continue
        new[sid] = rec
        for tid, extra in mine.items():
            used.setdefault(tid, {}).update(extra)
        flags = sum(1 for row in rec['sp'] if len(row) > 2)
        print(f"  {sid} ({s['waterType']}) : {len(rec['sp'])} espèces affichées sur {rec['n']} à moins de {rec['r']} km"
              + (f", OBIS {rec['o']}" if 'o' in rec else '') + (f', {flags} avec relevés par mois' if flags else ''))
    if kept:
        print(f"Déjà dans data/wildlife.json, laissés tels quels : {', '.join(kept)}")
    if empty:
        print(f"Moins de {MIN_ROWS} espèces observées, pas de bloc « Observé ici » : {', '.join(empty)}")
    taxa_new = {str(tid): taxon_record(C, tid, extra) for tid, extra in used.items()}
    if args.out:
        with open(args.out, 'w') as f:
            f.write(dumps({'meta': META, 'taxa': taxa_new, 'spots': new}))
        print(f'{args.out} : {len(new)} spots, {len(taxa_new)} espèces')
        return
    if problems:
        sys.exit("Fusion refusée, rien n'est écrit :\n  " + '\n  '.join(problems) + "\nLancer d'abord scripts/fetch-wildlife.py pour ces spots.")
    if not new:
        print('Rien à ajouter.')
        return
    # fiches et espèces existantes dans leur ordre et telles quelles ; les nouvelles à la suite
    taxa = dict(old['taxa'])
    added = 0
    for tid, rec in taxa_new.items():
        if tid not in taxa:
            taxa[tid] = rec
            added += 1
    merged = dict(old['spots'])
    merged.update(new)
    data = {'meta': old['meta'], 'taxa': taxa, 'spots': merged}
    touched = set(new) & set(old['spots'])
    for sid, rec in old['spots'].items():
        if sid not in touched and dumps(merged[sid]) != dumps(rec):
            sys.exit(f"Contrôle : la fiche {sid} aurait changé. Rien n'est écrit.")
    for tid, rec in old['taxa'].items():
        if dumps(taxa[tid]) != dumps(rec):
            sys.exit(f"Contrôle : l'espèce {tid} aurait changé. Rien n'est écrit.")
    if list(taxa)[:len(old['taxa'])] != list(old['taxa']) or list(merged)[:len(old['spots'])] != list(old['spots']):
        sys.exit("Contrôle : l'ordre des fiches ou des espèces aurait changé. Rien n'est écrit.")
    cut = old_text.rindex('},"spots":{')        # fin des espèces existantes
    if not dumps(data).startswith(old_text[:cut]):
        sys.exit("Contrôle : le début du fichier aurait changé. Rien n'est écrit.")
    view = write_outputs(data)
    print(f"data/wildlife.json : {len(old['spots'])} → {len(merged)} spots ({len(new)} de la liste, dont {len(touched)} remplacés), {added} espèces ajoutées ; {view}")


if __name__ == '__main__':
    ap = argparse.ArgumentParser(add_help=False)
    ap.add_argument('cache', nargs='?')
    ap.add_argument('--only')
    ap.add_argument('--merge', action='store_true')
    ap.add_argument('--out')
    ap.add_argument('--replace', action='store_true')
    args = ap.parse_args()
    if not args.cache:
        sys.exit(__doc__)
    if args.only is None:
        if args.merge or args.out or args.replace:
            sys.exit('--merge, --out et --replace demandent --only <liste>.')
        main(args.cache)
    elif bool(args.merge) == bool(args.out):
        sys.exit('Avec --only, choisir --merge (ajoute à data/wildlife.json) ou --out <fichier> (écrit à part).')
    else:
        main_only(args)
