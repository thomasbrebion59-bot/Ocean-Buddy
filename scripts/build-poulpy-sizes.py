"""Réductions des sept Poulpy (assets/poulpy/adulte/<nom>.webp, 1254 px) pour les petits cadres.

Simple réduction du fichier d'origine (Lanczos, même cadrage, transparence intacte), comme
voyageur-160.webp : aucune retouche. poulpy.js et poulpy-icons.js choisissent la plus petite
réduction qui couvre deux fois la taille affichée (écrans à haute densité).
Un fichier déjà présent n'est jamais réécrit. Lancer : python3 scripts/build-poulpy-sizes.py
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / 'assets/poulpy/adulte'
FILES = ['surfeur', 'plongeur', 'paddle', 'kitesurfeur', 'voyageur', 'naturaliste', 'fete']
SIZES = [160, 320, 640]

made = 0
for name in FILES:
    source = DIR / f'{name}.webp'
    with Image.open(source) as original:
        image = original.convert('RGBA')
        if image.size != (1254, 1254):
            raise SystemExit(f'Taille inattendue : {source} {image.size}')
        for size in SIZES:
            destination = DIR / f'{name}-{size}.webp'
            if destination.exists():
                continue
            small = image.resize((size, size), Image.Resampling.LANCZOS)
            small.save(destination, 'WEBP', quality=90, alpha_quality=100, method=6)
            made += 1
print(made, 'réductions de Poulpy créées')
