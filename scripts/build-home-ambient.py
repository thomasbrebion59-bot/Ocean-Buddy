"""Données de l'accueil connues avant tout chargement : la photo du haut, les pays du mois et la saison de vent.

Accueil v17 (3 décembre 2026) : l'accueil s'ouvre sur un vrai lieu en plein cadre. Pour chaque mois, cinq destinations
en saison, à l'eau chaude, avec une vraie photo de paysage (liste DREAM, choisie à l'œil parmi les photos du catalogue :
des lieux, pas des poissons) et son recadrage portrait en haute définition (assets/hero/<id>.jpg, fait par
scripts/build-home-hero.py depuis la photo d'origine : une destination sans recadrage n'entre pas). Le script écrit :

1. le bloc /*ambient*/…/*/ambient*/ du script de démarrage de index.html : pour chaque mois, les cinq [id, photo]
   (avec, si la photo a une version grand écran photo.hd, [id, photo, largeur, photo hd, largeur hd]). Le
   démarrage précharge la photo du jour (élément LCP) avant que les scripts ne s'exécutent : sur téléphone (599 px et
   moins), le recadrage portrait (assets/hero/<id>-880.jpg et <id>.jpg), ailleurs la photo ; home-feed.js pose les mêmes
   adresses sur la première photo du haut (même rotation : jour du mois modulo 5) ;
2. assets/data/home-mois.js (window.OB_HOME_MOIS), chargé avant home-feed.js, pour que l'accueil n'attende ni
   data/seasons.json ni les cultures (chargées après la levée du rideau) :
   - hero : les cinq destinations du mois, avec l'eau du mois (normales NOAA OISST) et les mois de saison (data/seasons.json) ;
   - pays : les pays qui ont le plus de spots en saison ce mois-ci et une eau d'au moins 20 °C en moyenne, avec leur
     « bonjour » (cultures), une photo réelle d'un spot en saison, l'eau moyenne et leurs activités ;
   - vent : des spots de kitesurf ou de windsurf en saison où le vent fort souffle le plus souvent ce mois-ci
     (part des jours dont le vent maximal atteint 25 km/h, normales NASA POWER), avec les douze mois ;
   - names : le nom des pays cités, en français, anglais et espagnol (cultures.<langue>.json) ; total : le nombre de pays.
Rien n'est inventé : chaque nombre vient d'un fichier de données de l'app.

À relancer après un changement du catalogue, des photos, des saisons, du climat ou des cultures.
Usage : python3 scripts/build-home-ambient.py
"""
from pathlib import Path
from collections import defaultdict, Counter
import json, math, re

ROOT = Path(__file__).resolve().parent.parent

# Destinations « de rêve » : un lieu qui se reconnaît, au-dessus de l'eau (photos vues une à une le 3 décembre 2026).
# Les douze premières sont les spots de rêve d'avant (HERO_IDS de home-feed.js).
DREAM = ['rajaampat', 'borabora', 'noronha', 'navagio', 'whitehaven', 'macarella', 'tikehau', 'myrtos', 'nusapenida',
         'trunkbay', 'pelosa', 'losroques', 'moorea', 'maupiti', 'tobagocays', 'saona', 'fondsblancs', 'carneiros',
         'kickerrock', 'molokini', 'havelock', 'sanandres', 'playarincon', 'balos', 'sarakiniko', 'drytortugas',
         'goloritze', 'mouli', 'troubiches', 'bluehole_belize', 'elafonisi', 'conigli', 'comino', 'kleftiko',
         'ladyelliot', 'cabodelavela', 'colombier', 'alor', 'taiba', 'capegreco', 'banda', 'pigeonisland',
         'diani', 'calarossa', 'tavolara', 'muri', 'tangalooma', 'baieternay', 'lemorne', 'phuquoc', 'sayulita',
         'watamu', 'negril', 'orientbay', 'tintamarre', 'palolem', 'komodo', 'lasgatas', 'islamujeres', 'avea',
         'roatan', 'kailua', 'gilit', 'maafushi', 'beqa', 'ngouja', 'calaluna', 'portcros']
ICONIC = set(DREAM[:12])
HERO_N = 5          # destinations par mois
PAYS_N = 8          # pays du mois sur l'accueil
VENT_N = 5          # saisons de vent (une par jour, en rotation)
WARM_HERO = 23      # eau du mois (°C) d'une destination du haut ; 21 puis sans seuil si le mois en manque
WARM_PAYS = 20      # eau moyenne (°C) des spots en saison d'un pays du mois
WINDY = 50          # % de jours ventés pour une saison de vent


def load(p):
    return json.loads((ROOT / p).read_text(encoding='utf-8'))


src = (ROOT / 'photo-catalog.js').read_text(encoding='utf-8')
start = src.index('window.SPOT_PHOTOS = ') + len('window.SPOT_PHOTOS = ')
PHOTOS, _ = json.JSONDecoder().raw_decode(src[start:])
catalog = load('data/catalog.json')
seasons = load('data/seasons.json')
scores = load('data/photo-scores.json')
sky = load('assets/data/photo-sky.json')
climate = load('data/climate.json')['spots']
cultures = {lg: load(f'assets/data/cultures.{lg}.json')['countries'] for lg in ('fr', 'en', 'es')}
spots = {s['id']: s for s in catalog}


def photo(s):
    """Même règle que photo() de home-feed.js : OceanPhotos.lead (SPOT_PHOTOS d'abord), jamais une illustration."""
    p = PHOTOS.get(s['id']) or s.get('photo')
    if not p or p.get('ai') or not p.get('src') or '-ia.' in p['src']:
        return None
    if not (ROOT / p['src']).is_file():
        raise SystemExit(f'Photo introuvable : {p["src"]}')
    return p


def sea(sid, m):
    t = (climate.get(sid) or {}).get('sea')
    return None if not t or t[m] is None else t[m]


def kite(sid):
    return ((climate.get(sid) or {}).get('air') or {}).get('kite')


def in_season(sid, m):
    return m in (seasons.get(sid) or [])


def hero_crop(sid):
    """Recadrage portrait de la photo du haut (scripts/build-home-hero.py) : 1320 et 880 px de large."""
    return all((ROOT / f'assets/hero/{sid}{suf}.jpg').is_file() for suf in ('', '-880'))


vib = lambda sid: scores.get(sid, 55)
# Arrondi comme Math.round en JavaScript (26,5 donne 27), pas l'arrondi au pair de Python.
rnd = lambda v: int(math.floor(v + 0.5))


def hero_month(m):
    for warm in (WARM_HERO, 21, -99):
        cands = []
        for sid in DREAM:
            s = spots.get(sid)
            p = s and photo(s)
            if not p or not in_season(sid, m) or not hero_crop(sid):
                continue
            t = sea(sid, m)
            if t is None or t < warm:
                continue
            k = vib(sid) + (20 if sid in ICONIC else 0) + (6 if (p.get('width') or 0) >= 1600 else 0)
            cands.append((-k, DREAM.index(sid), sid))
        cands.sort()
        out, per, worlds = [], set(), Counter()
        for _, _, sid in cands:
            s = spots[sid]
            if s['country'] in per or worlds[s.get('world')] >= 2:
                continue
            per.add(s['country'])
            worlds[s.get('world')] += 1
            out.append(sid)
            if len(out) == HERO_N:
                return out
    raise SystemExit(f'Mois {m + 1} : moins de {HERO_N} destinations')


def pays_month(m, hero_ids):
    by = defaultdict(list)
    for s in catalog:
        if s.get('country') in cultures['fr'] and in_season(s['id'], m):
            by[s['country']].append(s)
    rows = []
    for c, lst in by.items():
        temps = [sea(s['id'], m) for s in lst if sea(s['id'], m) is not None]
        if len(lst) < 3 or not temps:
            continue
        avg = sum(temps) / len(temps)
        if avg < WARM_PAYS:
            continue
        best = []
        for s in lst:
            p = photo(s)
            if not p:
                continue
            k = vib(s['id']) + (40 if s['id'] in DREAM else 0) + (6 if (p.get('width') or 0) >= 1200 else 0) \
                - max(0, sky.get(s['id'], 0) - 25) - (40 if s['id'] in hero_ids else 0)
            best.append((-k, s['id']))
        if not best:
            continue
        best.sort()
        acts = Counter(a for s in lst for a in s.get('sports') or [])
        rows.append({'c': c, 'n': len(lst), 'id': best[0][1], 'sea': rnd(avg),
                     'hello': (cultures['fr'][c].get('hello') or [''])[0],
                     'sports': [a for a, _ in sorted(acts.items(), key=lambda kv: (-kv[1], kv[0]))][:3]})
    rows.sort(key=lambda r: (-r['n'], r['c']))
    return rows[:PAYS_N]


def vent_month(m):
    cands = []
    for s in catalog:
        sid = s['id']
        k = kite(sid)
        if not k or k[m] is None or k[m] < WINDY or not in_season(sid, m):
            continue
        if not set(s.get('sports') or []) & {'kitesurf', 'windsurf'} or not photo(s):
            continue
        # Une vraie saison d'abord : le ruban des mois montre des mois de vent et des mois calmes (3 à 9 mois de vent fort).
        windy = sum(1 for v in k if v is not None and v >= WINDY)
        cands.append((0 if 3 <= windy <= 9 else 1, -(k[m] + vib(sid) / 5), sid))
    cands.sort()
    out, per = [], set()
    for _, _, sid in cands:
        c = spots[sid]['country']
        if c in per:
            continue
        per.add(c)
        out.append({'id': sid, 'kite': [None if v is None else rnd(v) for v in kite(sid)]})
        if len(out) == VENT_N:
            break
    return out


def ambient_entry(sid):
    """[id, photo] ; avec une version grand écran (photo.hd, assets/spots/hd/, plus large que la photo) :
    [id, photo, largeur, photo hd, largeur hd], pour le srcset du préchargement sur ordinateur (jamais dans l'app native)."""
    p = photo(spots[sid])
    hd = p.get('hd') or {}
    w = max(641, int(p.get('width') or 1280))
    if hd.get('src') and int(hd.get('width') or 0) > w:
        if not (ROOT / hd['src']).is_file():
            raise SystemExit(f'Photo grand écran introuvable : {hd["src"]}')
        return [sid, p['src'], w, hd['src'], int(hd['width'])]
    return [sid, p['src']]


months, ambient, cited = [], [], set()
for m in range(12):
    hero = hero_month(m)
    ambient.append([ambient_entry(sid) for sid in hero])
    pays = pays_month(m, set(hero))
    vent = vent_month(m)
    months.append({
        'hero': [{'id': sid, 'sea': rnd(sea(sid, m)), 'season': seasons[sid]} for sid in hero],
        'pays': pays,
        'vent': vent,
        'n': sum(1 for s in catalog if in_season(s['id'], m)),
        'nc': len({s['country'] for s in catalog if in_season(s['id'], m)}),
    })
    cited.update(spots[sid]['country'] for sid in hero)
    cited.update(r['c'] for r in pays)
    cited.update(spots[v['id']]['country'] for v in vent)

names = {c: {lg: (cultures[lg].get(c) or {}).get('name') or c for lg in ('fr', 'en', 'es')} for c in sorted(cited)}
data = {'edition': '2026-12', 'total': len(cultures['fr']), 'months': months, 'names': names}
out = ROOT / 'assets/data/home-mois.js'
body = ('/* Généré par scripts/build-home-ambient.py : destinations du haut de l’accueil, pays du mois et saisons de vent, '
        'par mois (0 = janvier). Ne pas modifier à la main. */\nwindow.OB_HOME_MOIS=' +
        json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
if not out.exists() or out.read_text(encoding='utf-8') != body:
    out.write_text(body, encoding='utf-8')

page = ROOT / 'index.html'
html = page.read_text(encoding='utf-8')
block = '/*ambient*/' + json.dumps(ambient, separators=(',', ':')).replace('"', "'") + '/*/ambient*/'
updated, n = re.subn(r'/\*ambient\*/.*?/\*/ambient\*/', lambda _: block, html, flags=re.S)
if n != 1:
    raise SystemExit('Bloc /*ambient*/ introuvable dans index.html')
if updated != html:
    page.write_text(updated, encoding='utf-8')
for m, mo in enumerate(months):
    print(f"{m + 1:2d}", [h['id'] for h in mo['hero']], [r['c'] for r in mo['pays']], [v['id'] for v in mo['vent']])
print(out.relative_to(ROOT), out.stat().st_size, 'octets')
