#!/usr/bin/env python3
"""
Contrôle de l'outillage climat et accès : compare, champ par champ, des fiches recalculées (fichier écrit par
build-climate.py --only … --out ou build-access.py --only … --out) avec celles du dépôt.

  python3 scripts/compare-lot.py climate <recalcul.json>     contre data/climate.json
  python3 scripts/compare-lot.py access  <recalcul.json>     contre data/access.json (fiches et pays)

Pour chaque spot et chaque bloc : « identique » avec le nombre de valeurs comparées, ou la liste des écarts
(valeur du dépôt, valeur recalculée, différence). Un champ présent d'un seul côté est un écart de STRUCTURE.
Code de sortie : 0 si tout est identique, 1 sinon. Ne modifie rien.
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


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ('climate', 'access'):
        sys.exit(__doc__)
    kind = sys.argv[1]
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
