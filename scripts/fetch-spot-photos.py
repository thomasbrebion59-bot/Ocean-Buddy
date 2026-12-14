"""Télécharge les photographies manquantes du catalogue et crée les .webp.

Pour chaque fiche de data/catalog.json dont `photo.src` n'existe pas encore sur disque :

- photo de Wikimedia Commons (cas général, pas de champ `photo.provider`) : demande à l'API Commons (imageinfo,
  iiurlwidth=1280) l'URL de la vignette du fichier `photo.file`, la télécharge, et vérifie que la licence annoncée
  par Commons est celle de la fiche ;
- photo de Flickr (`photo.provider` vaut « Flickr ») : relit la page publique de la photo (`photo.source`), vérifie
  que la licence affichée sur cette page est celle de la fiche et que le fichier demandé (`photo.download`) porte
  bien le numéro de cette photo, puis le télécharge. Si la licence a changé ou si la page a disparu, rien n'est
  téléchargé.

Dans les deux cas, l'image doit s'ouvrir et avoir les dimensions `photo.width` x `photo.height` ; elle est écrite
dans `photo.src` en WebP (qualité 85, sans agrandissement). Un fichier refusé (HTTP 403/404…) est signalé et laissé
de côté : on ne contourne la politique d'aucun des deux sites.
Les vignettes de liste (assets/spots/thumbs) se fabriquent ensuite avec scripts/build_photo_variants.py.

Usage : python3 scripts/fetch-spot-photos.py [identifiant ...]   (sans argument : toutes les photos manquantes)
User-Agent descriptif, sans adresse e-mail (variable d'environnement SPOT_PHOTO_UA pour en donner un autre) ;
une requête à la fois, pause entre les fichiers, Retry-After respecté.
"""
from pathlib import Path
from io import BytesIO
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
UA = os.environ.get('SPOT_PHOTO_UA') or 'OceanBuddyBot/1.0 (https://oceanbuddy.app/)'
API = 'https://commons.wikimedia.org/w/api.php'
# Licences libres acceptées pour une photo Flickr, telles que la page de la photo les désigne.
FLICKR_LICENCES = {'licenses/by/2.0': 'CC BY 2.0', 'licenses/by-sa/2.0': 'CC BY-SA 2.0', 'licenses/by/4.0': 'CC BY 4.0',
                   'licenses/by-sa/4.0': 'CC BY-SA 4.0', 'publicdomain/zero/1.0': 'CC0',
                   'publicdomain/mark/1.0': 'Public domain'}


def get(url):
    """GET avec reprise sur 429/503 (en respectant Retry-After) et sur coupure réseau ; None si refus définitif."""
    for attempt in range(6):
        request = urllib.request.Request(url, headers={'User-Agent': UA})
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code in (429, 503):
                wait = int(error.headers.get('Retry-After') or 10 * (attempt + 1))
                print(f'  HTTP {error.code}, pause de {wait} s', flush=True)
                time.sleep(min(wait, 120))
            else:
                print(f'  HTTP {error.code} : refusé, fichier laissé de côté', flush=True)
                return None
        except Exception as error:  # coupure réseau
            print(f'  {error}, nouvelle tentative', flush=True)
            time.sleep(5 * (attempt + 1))
    return None


def thumbnail_info(file, width=1280):
    query = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'titles': 'File:' + file, 'prop': 'imageinfo',
                                    'iiprop': 'url|size|extmetadata', 'iiurlwidth': width})
    raw = get(API + '?' + query)
    if raw is None:
        return None
    page = next(iter(json.loads(raw)['query']['pages'].values()))
    return page['imageinfo'][0] if 'imageinfo' in page else None


def flickr_problem(photo):
    """Raison de ne pas télécharger une photo Flickr, ou None si la page confirme la licence de la fiche."""
    number = re.fullmatch(r'https://www\.flickr\.com/photos/[^/]+/(\d+)/?', photo['source'])
    if not number:
        return 'adresse de page Flickr inattendue'
    if not photo['download'].startswith('https://live.staticflickr.com/') or f'/{number.group(1)}_' not in photo['download']:
        return 'le fichier demandé n\'est pas celui de cette page Flickr'
    raw = get(photo['source'])
    if raw is None:
        return 'page Flickr introuvable ou refusée'
    page = raw.decode('utf-8', 'replace')
    kind = r'(licenses/[a-z-]+/\d\.\d|publicdomain/[a-z]+/\d\.\d)'
    shown = set(re.findall(r'<a href="https?://creativecommons\.org/' + kind + r'[^"]*"[^>]*rel="license', page))
    shown |= set(re.findall(r'"license": "https?://creativecommons\.org/' + kind, page))
    if len(shown) != 1:
        return 'licence illisible sur la page Flickr' if not shown else 'licences contradictoires sur la page Flickr'
    licence = FLICKR_LICENCES.get(shown.pop())
    if licence != photo['license']:
        return f"licence Flickr {licence or 'non libre'} / fiche {photo['license']}"
    return None


def main():
    catalog = json.loads((ROOT / 'data/catalog.json').read_text())
    wanted = set(sys.argv[1:])
    done, problems = 0, []
    for spot in catalog:
        photo = spot.get('photo')
        if not photo or photo.get('ai') or (wanted and spot['id'] not in wanted):
            continue
        target = ROOT / photo['src']
        if target.is_file():
            continue
        print(spot['id'], photo['file'], flush=True)
        if photo.get('provider') == 'Flickr':
            reason = flickr_problem(photo)
            if reason:
                print(f'  {reason}', flush=True)
                problems.append((spot['id'], reason))
                continue
            time.sleep(3)
            blob = get(photo['download'])
        elif photo.get('provider'):
            problems.append((spot['id'], f"origine « {photo['provider']} » inconnue de ce script"))
            continue
        else:
            info = thumbnail_info(photo['file'], photo.get('width') or 1280)
            if info is None:
                problems.append((spot['id'], 'API Commons : fichier introuvable ou refusé'))
                continue
            licence = (info.get('extmetadata', {}).get('LicenseShortName') or {}).get('value', '')
            if licence and licence.strip().lower() != photo['license'].strip().lower():
                print(f"  licence Commons « {licence} » différente de la fiche « {photo['license']} »", flush=True)
                problems.append((spot['id'], f'licence Commons {licence} / fiche {photo["license"]}'))
            blob = get(info.get('thumburl') or info['url'])
        if blob is None:
            problems.append((spot['id'], 'téléchargement refusé'))
            continue
        with Image.open(BytesIO(blob)) as original:
            image = ImageOps.exif_transpose(original).convert('RGB')
        if image.size != (photo['width'], photo['height']):
            print(f"  dimensions {image.size} différentes de {photo['width']}x{photo['height']} (fiche)", flush=True)
            problems.append((spot['id'], f"dimensions {image.size[0]}x{image.size[1]} / fiche {photo['width']}x{photo['height']}"))
            continue
        image.save(target, 'WEBP', quality=85, method=6)
        done += 1
        time.sleep(3)
    print(done, 'photographies téléchargées')
    for spot_id, reason in problems:
        print('À TRAITER', spot_id, reason)
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
