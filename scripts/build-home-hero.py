"""Photos du haut de l'accueil en portrait (accueil v17, 3 décembre 2026).

La photo du haut remplit l'écran d'un téléphone en hauteur (environ 440 × 650 points, soit 1320 × 1950 pixels sur un
iPhone ×3). Les photos du catalogue (assets/spots/, 1280 à 1600 px de large, en paysage, réduites à 1080 px dans l'app
par compress-mobile-images.py) y étaient recadrées au centre puis agrandies plus de deux fois : floues, et parfois sans
leur sujet. Ce script repart de la photo d'origine sur Wikimedia Commons (même fichier, même auteur, même licence que
la fiche du spot : photo-catalog.js) et en tire un recadrage portrait 2:3 autour d'un point choisi à l'œil (FOCUS),
sans agrandir ni dégrader :

- assets/hero/<id>.jpg : 1320 × 1980 (iPhone ×3) ;
- assets/hero/<id>-880.jpg : 880 × 1320 (écrans ×2).

JPEG qualité 90 (même poids qu'un WebP de même qualité, mais décodé environ quatre fois plus vite : c'est la photo que
le démarrage attend avant de lever le rideau ; 25 ms contre 105 ms, processeur ralenti ×4, le 3 décembre 2026). Ces
fichiers sont hors de assets/spots/ : l'app les embarque tels quels (pas de réduction à 1080 px).
Une destination n'entre dans la photo du haut que si son recadrage existe (scripts/build-home-ambient.py) : la photo
d'origine doit faire au moins 1980 px de haut.

Les originaux sont gardés dans un dossier de travail (par défaut .build/hero-src/, non suivi) : <id>.jpg. Absents, ils
sont téléchargés depuis Commons (l'original, ou sa vignette de 3840 px quand l'original est plus large).
Usage : python3 scripts/build-home-hero.py [--src DOSSIER] [--force] [id …]
"""
from pathlib import Path
import json, sys, time, urllib.parse, urllib.request

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/hero'
SIZES = [('', 1320), ('-880', 880)]
RATIO = 2 / 3           # largeur / hauteur du recadrage
MIN_H = 1980            # hauteur minimale de l'original
QUALITY = 90
UA = {'User-Agent': 'image-tool/1.0 (offline photo crop)'}

# Point à garder au centre du recadrage (part de la largeur, 0 à 1), choisi en regardant chaque photo le 3 décembre 2026.
# Ce sont les vingt destinations retenues par build-home-ambient.py. Myrtos (Grèce) et Negril (Jamaïque) en feraient partie,
# mais Commons a refusé de livrer leur original ce jour-là (erreur 429) : sans recadrage, elles n'entrent pas ; à ajouter
# ici puis relancer les deux scripts quand le téléchargement passe.
FOCUS = {
    'alor': .33,          # le volcan et l'eau claire
    'beqa': .60,          # l'île au-dessus du lagon
    'borabora': .52,      # les bungalows sur l'eau
    'cabodelavela': .38,  # le cap et la plage rouge
    'capegreco': .44,     # la falaise et les vagues
    'carneiros': .60,     # le cocotier penché sur la plage
    'comino': .50,        # la grotte et l'eau turquoise
    'havelock': .52,      # le palétuvier dans l'eau
    'kailua': .62,        # la plage et les îlots
    'kickerrock': .66,    # le rocher et son aiguille
    'losroques': .55,     # la plage sous l'orage
    'macarella': .36,     # la plage au fond de la crique
    'mouli': .55,         # le pont vers l'îlot
    'phuquoc': .55,       # la courbe de la plage
    'playarincon': .62,   # la plage et les cocotiers
    'rajaampat': .45,     # les îles de Wayag
    'sanandres': .50,     # Johnny Cay
    'saona': .62,         # les cocotiers et l'eau
    'sayulita': .55,      # la baie
    'tobagocays': .55,    # le chenal et l'île
}


def photos():
    src = (ROOT / 'photo-catalog.js').read_text(encoding='utf-8')
    start = src.index('window.SPOT_PHOTOS = ') + len('window.SPOT_PHOTOS = ')
    return json.JSONDecoder().raw_decode(src[start:])[0]


def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        return r.read()


def download(sid, page, dest):
    title = 'File:' + urllib.parse.unquote(page.split('/File:')[1]).replace('_', ' ')
    q = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|size&iiurlwidth=3840&titles='
    info = next(iter(json.loads(fetch(q + urllib.parse.quote(title)))['query']['pages'].values()))['imageinfo'][0]
    url = info['thumburl'] if info['width'] > 3840 else info['url']
    for attempt in range(4):
        try:
            data = fetch(url)
            if len(data) > 100_000:
                dest.write_bytes(data)
                return
        except Exception as e:  # 429 : Commons limite les téléchargements, on attend
            print(f'  {sid} : {e}, nouvel essai')
        time.sleep(20 * (attempt + 1))
    raise SystemExit(f'{sid} : original introuvable ({url})')


def crop(sid, im, fx):
    w, h = im.size
    if h < MIN_H:
        raise SystemExit(f'{sid} : original trop petit ({w} × {h}), il faut {MIN_H} px de haut')
    cw = round(h * RATIO)
    if cw > w:                       # original plus étroit que 2:3 : toute la largeur, hauteur coupée au centre
        ch = round(w / RATIO)
        top = (h - ch) // 2
        return im.crop((0, top, w, top + ch))
    left = min(max(round(fx * w - cw / 2), 0), w - cw)
    return im.crop((left, 0, left + cw, h))


def main(args):
    src = ROOT / '.build/hero-src'
    if '--src' in args:
        i = args.index('--src')
        src = Path(args[i + 1])
        del args[i:i + 2]
    force = '--force' in args
    ids = [a for a in args if not a.startswith('--')] or list(FOCUS)
    src.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    P = photos()
    for sid in ids:
        outs = [OUT / f'{sid}{suf}.jpg' for suf, _ in SIZES]
        if not force and all(o.is_file() for o in outs):
            continue
        p = P.get(sid) or {}
        if '/File:' not in (p.get('source') or ''):
            raise SystemExit(f'{sid} : pas de fichier Commons dans photo-catalog.js')
        orig = src / f'{sid}.jpg'
        if not orig.is_file():
            download(sid, p['source'], orig)
        with Image.open(orig) as im:
            im = ImageOps.exif_transpose(im).convert('RGB')
            c = crop(sid, im, FOCUS.get(sid, .5))
            for (suf, width), out in zip(SIZES, outs):
                r = c.resize((width, round(width / RATIO)), Image.LANCZOS) if c.width > width else c
                r.save(out, 'JPEG', quality=QUALITY, optimize=True)
                print(f'{out.relative_to(ROOT)} {r.width} × {r.height} {out.stat().st_size // 1024} Ko')


if __name__ == '__main__':
    main(sys.argv[1:])
