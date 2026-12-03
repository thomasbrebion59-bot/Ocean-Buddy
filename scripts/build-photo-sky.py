#!/usr/bin/env python3
"""Part de ciel des photos de couverture (assets/data/photo-sky.json), pour l’onglet Pays (3 déc. 2026).

L’éclat de data/photo-scores.json compte le bleu du ciel comme celui de la mer : une photo faite surtout de ciel
(Hvide Sande au Danemark, Corralejo en Espagne) y vaut 100, et une carte verticale n’en montrait presque que le ciel.
Ici, pour chaque vignette : la hauteur, depuis le haut de l’image, des lignes où le ciel domine (pixels clairs, bleus
ou peu saturés, sans détail), en pour cent. La photo garde toute sa hauteur dans une carte verticale : cette part reste
celle qu’on voit. cultures-model.js (coverKey) retire des points aux photos de plus d’un quart de ciel.
Les illustrations ne sont pas mesurées ; seules les parts non nulles sont écrites (absent = 0).
Usage : python3 scripts/build-photo-sky.py   (numpy, pillow)
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
catalog = json.loads((ROOT / 'data/catalog.json').read_text())


def sky_share(path):
    im = Image.open(path).convert('RGB').resize((160, 107))
    lum = np.asarray(im, dtype=np.float32).mean(axis=2) / 255
    hsv = np.asarray(im.convert('HSV'), dtype=np.float32) / 255
    h, s, v = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
    gx = np.pad(np.abs(np.diff(lum, axis=1)), ((0, 0), (0, 1)))
    gy = np.pad(np.abs(np.diff(lum, axis=0)), ((0, 1), (0, 0)))
    smooth = (gx < .035) & (gy < .035)
    skyish = (v > .55) & ((s < .18) | ((h > 192) & (h < 245)))
    rows = (skyish & smooth).mean(axis=1)
    n = 0
    for i, r in enumerate(rows):
        if r >= .6:
            n = i + 1
        elif i - n > 2:
            break
    return n / len(rows)


sky = {}
for s in catalog:
    p = s.get('photo') or {}
    if not p.get('thumb') or p.get('ai') or not (ROOT / p['thumb']).exists():
        continue
    k = int(round(sky_share(ROOT / p['thumb']) * 100))
    if k:
        sky[s['id']] = k
(ROOT / 'assets/data/photo-sky.json').write_text(json.dumps(sky, separators=(',', ':')) + '\n')
print(len(sky), 'photos avec du ciel')
