#!/usr/bin/env python3
"""
Contrôle de l'outillage climat et accès : compare, champ par champ, des fiches recalculées (fichier écrit par
build-climate.py --only … --out ou build-access.py --only … --out) avec celles du dépôt.

  python3 scripts/compare-lot.py climate <recalcul.json>     contre data/climate.json
  python3 scripts/compare-lot.py access  <recalcul.json>     contre data/access.json (fiches et pays)
  python3 scripts/compare-lot.py wildlife <recalcul.json>    contre data/wildlife.json (fiches et espèces)

Pour chaque spot et chaque bloc : « identique » avec le nombre de valeurs comparées, ou la liste des écarts
(valeur du dépôt, valeur recalculée, différence). Un champ présent d'un seul côté est un écart de STRUCTURE.
Code de sortie : 0 si tout est identique, 1 sinon. Ne modifie rien.

« wildlife » : iNaturalist change chaque jour, la comparaison est donc lue espèce par espèce et non position par
position. Par spot : rayon, nombre d'espèces observées, espèces affichées communes aux deux listes, comptes
identiques, relevés par mois, compte OBIS. Puis les espèces communes : nom, noms courants, statut UICN, photo.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def walk(old, new, path, diffs):
    """Nombre de valeurs comparées ; les écarts vont dans diffs : (chemin, ancien, nouveau, différence ou 'STRUCTURE')."""
    if isinstance(old, dict) and isinstance(new, dict):
        n = 0
        for k in list(old) + [k for k in new if k not in old]:
            if k not in old or k not in new:
                diffs.append((f'{path}.{k}' if path else k, old.get(k, '(absent)'), new.get(k, '(absent)'), 'STRUCTURE'))
            else:
                n += walk(old[k], new[k], f'{path}.{k}' if path else k, diffs)
        return n
    if isinstance(old, list) and isinstance(new, list):
        if len(old) != len(new):
            diffs.append((path, old, new, 'STRUCTURE'))
            return 0
        return sum(walk(a, b, f'{path}[{i}]', diffs) for i, (a, b) in enumerate(zip(old, new)))
    if old != new or type(old) is not type(new):
        num = isinstance(old, (int, float)) and isinstance(new, (int, float)) and not isinstance(old, bool)
        diffs.append((path, old, new, round(new - old, 4) if num else ('STRUCTURE' if (old is None) != (new is None) else 'valeur')))
    return 1


def wildlife(ref, new):
    """Faune : une ligne par spot, puis les espèces. Renvoie le nombre d'écarts."""
    bad = same_spots = 0
    for sid, rec in new['spots'].items():
        old = ref['spots'].get(sid)
        if old is None:
            print(f'{sid:<16} absent du dépôt (rien à comparer)')
            continue
        a, b = {r[0]: r for r in old['sp']}, {r[0]: r for r in rec['sp']}
        both = [i for i in a if i in b]
        counts = sum(1 for i in both if a[i][1] == b[i][1])
        up = sum(1 for i in both if b[i][1] > a[i][1])
        down = sum(1 for i in both if b[i][1] < a[i][1])
        hist_old, hist_new = {i for i in a if len(a[i]) > 2}, {i for i in b if len(b[i]) > 2}
        hist_same = sum(1 for i in hist_old & hist_new if a[i][2] == b[i][2])
        exact = dumps(old) == dumps(rec)
        same_spots += exact
        notes = []
        if old['r'] != rec['r']:
            notes.append(f"rayon {old['r']} → {rec['r']} km")
        if old['n'] != rec['n']:
            notes.append(f"espèces observées {old['n']} → {rec['n']}")
        if len(both) != len(a) or len(b) != len(a):
            notes.append(f'espèces affichées communes {len(both)} sur {len(a)} (recalcul : {len(b)})')
        if counts != len(both):
            notes.append(f'comptes identiques {counts} sur {len(both)} ({up} en hausse, {down} en baisse)')
        if [r[0] for r in old['sp']] != [r[0] for r in rec['sp']] and len(both) == len(a) == len(b):
            notes.append('même liste, ordre différent')
        if hist_old != hist_new or hist_same != len(hist_old):
            notes.append(f'relevés par mois : {len(hist_old)} au dépôt, {len(hist_new)} recalculés, {hist_same} identiques')
        if old.get('o') != rec.get('o'):
            notes.append(f"OBIS {old.get('o')} → {rec.get('o')}")
        if exact:
            print(f"{sid:<16} identique ({len(a)} espèces, rayon {old['r']} km)")
        else:
            bad += len(notes) or 1
            print(f"{sid:<16} " + ' ; '.join(notes or ['écart de forme']))
    fields = {'s': 'nom scientifique', 'fr': 'nom français', 'en': 'nom anglais', 'i': 'statut UICN', 'p': 'photo'}
    diff = {k: 0 for k in fields}
    common = [t for t in new['taxa'] if t in ref['taxa']]
    for t in common:
        for k in fields:
            if ref['taxa'][t].get(k) != new['taxa'][t].get(k):
                diff[k] += 1
    spots = [s for s in new['spots'] if s in ref['spots']]
    print(f"\n{len(spots)} fiches comparées : {same_spots} identiques, {len(spots) - same_spots} avec écarts.")
    print(f"{len(common)} espèces communes : " + ', '.join(f'{fields[k]} {len(common) - diff[k]} identiques' for k in fields) + '.')
    return bad + sum(diff.values())


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'))


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ('climate', 'access', 'wildlife'):
        sys.exit(__doc__)
    kind = sys.argv[1]
    if kind == 'wildlife':
        ref = json.load(open(os.path.join(ROOT, 'data', 'wildlife.json'), encoding='utf8'))
        sys.exit(1 if wildlife(ref, json.load(open(sys.argv[2], encoding='utf8'))) else 0)
    ref = json.load(open(os.path.join(ROOT, 'data', kind + '.json'), encoding='utf8'))
    new = json.load(open(sys.argv[2], encoding='utf8'))
    total = bad = 0
    sections = [('spots', new['spots'])] + ([('countries', new.get('countries') or {})] if kind == 'access' else [])
    for section, items in sections:
        for key, rec in items.items():
            old = ref[section].get(key)
            if old is None:
                print(f'{section[:-1]} {key} : absent du dépôt (rien à comparer)')
                continue
            for block in list(old) + [b for b in rec if b not in old]:
                diffs = []
                if block not in old or block not in rec:
                    diffs.append((block, 'présent' if block in old else '(absent)', 'présent' if block in rec else '(absent)', 'STRUCTURE'))
                    n = 0
                else:
                    n = walk(old[block], rec[block], block, diffs)
                total += n
                if not diffs:
                    print(f'{key:<16} {block:<6} identique ({n} valeurs)')
                    continue
                bad += len(diffs)
                print(f'{key:<16} {block:<6} {len(diffs)} écart(s) sur {n} valeurs')
                for path, a, b, d in diffs:
                    print(f'    {path} : dépôt {json.dumps(a, ensure_ascii=False)} | recalcul {json.dumps(b, ensure_ascii=False)} | écart {d}')
    print(f'\n{total} valeurs comparées, {bad} écart(s).')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
