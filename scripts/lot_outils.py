"""
Outils communs aux scripts d'un lot de spots : fetch-climate.py, fetch-access.py, fetch-wildlife.py,
build-climate.py --only, build-access.py --only et build-wildlife.py --only.

  resolve_spots(arg, catalog)   lit une liste de spots (fichier JSON, lot .cjs, édition, identifiants)
  Http                          téléchargements polis : une requête à la fois, pause, 429 respecté, reprise
  write_json / write_bytes      écriture atomique (un téléchargement interrompu ne laisse pas de fichier tronqué)

Confidentialité : l'agent utilisateur est générique et aucune adresse envoyée ne porte le nom du projet,
un nom de personne ou un identifiant de spot. Seules les coordonnées partent vers les services.
"""
import email.utils, http.client, json, os, subprocess, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = 'spot-climate-fetch/1.0'
WATER = ('sea', 'lake', 'inland')


def log(*a):
    print(*a, flush=True)


def load_catalog():
    return json.load(open(os.path.join(ROOT, 'data', 'catalog.json'), encoding='utf8'))


def _from_cjs(path):
    """Un lot data/new-spots-*.cjs (tuples ou objets, voir scripts/add-spots.cjs) lu par Node."""
    js = ("const K=['id','name','loc','country','world','lat','lon','sports','level','waterType'];"
          "const a=require(process.argv[1]).map(e=>Array.isArray(e)?Object.fromEntries(K.map((k,i)=>[k,e[i]])):e);"
          "process.stdout.write(JSON.stringify(a.map(s=>({id:s.id,lat:s.lat,lon:s.lon,waterType:s.waterType,country:s.country}))))")
    try:
        out = subprocess.run(['node', '-e', js, os.path.abspath(path)], capture_output=True, text=True, check=True).stdout
    except FileNotFoundError:
        sys.exit('Node est nécessaire pour lire un lot .cjs : ' + path)
    except subprocess.CalledProcessError as e:
        sys.exit(f'Lot illisible ({path}) : {e.stderr.strip()[:300]}')
    return json.loads(out)


def resolve_spots(arg, catalog=None):
    """
    Liste de spots [{'id','lat','lon','waterType','country'}] depuis :
      - un fichier .json : liste d'identifiants du catalogue, ou d'objets {"id","lat","lon","waterType"[,"country"]}
        (ou {"id","coords":{"lat","lon"},…}) ;
      - un lot .cjs (data/new-spots-<édition>-<lot>.cjs) ;
      - « manquants:climate », « manquants:access » ou « manquants:wildlife » : les fiches du catalogue absentes
        de data/climate.json, de data/access.json ou de data/wildlife.json (le cas d'un lot qui vient d'être
        ajouté au catalogue) ;
      - « edition:catalogue-2026-12 » : toutes les fiches du catalogue de cette édition ;
      - « id1,id2,id3 » : identifiants du catalogue.
    Une fiche présente dans data/catalog.json y prend toujours ses coordonnées, son type d'eau et son pays :
    le catalogue est la source ; un écart avec le fichier est signalé. Un identifiant inconnu sans coordonnées arrête tout.
    """
    catalog = load_catalog() if catalog is None else catalog
    by_id = {s['id']: s for s in catalog}
    if arg in ('manquants:climate', 'manquants:access', 'manquants:wildlife'):
        have = json.load(open(os.path.join(ROOT, 'data', arg[10:] + '.json'), encoding='utf8'))['spots']
        raw = [s['id'] for s in catalog if s['id'] not in have]
    elif arg.startswith('edition:'):
        raw = [s['id'] for s in catalog if s.get('edition') == arg[8:]]
        if not raw:
            sys.exit('Aucune fiche du catalogue pour ' + arg)
    elif arg.endswith('.cjs'):
        raw = _from_cjs(arg)
    elif os.path.exists(arg):
        raw = json.load(open(arg, encoding='utf8'))
        if isinstance(raw, dict):
            raw = raw.get('spots', raw)
            if isinstance(raw, dict):
                raw = list(raw.keys())
    else:
        raw = [x.strip() for x in arg.split(',') if x.strip()]
    out, seen = [], set()
    for e in raw:
        e = {'id': e} if isinstance(e, str) else dict(e)
        sid = e.get('id')
        if not isinstance(sid, str) or not sid:
            sys.exit(f'Entrée sans identifiant : {e!r}')
        if sid in seen:
            continue
        seen.add(sid)
        c = e.get('coords') or {}
        lat, lon = e.get('lat', c.get('lat')), e.get('lon', c.get('lon'))
        water, country = e.get('waterType'), e.get('country')
        s = by_id.get(sid)
        if s:
            clat, clon = s['coords']['lat'], s['coords']['lon']
            if lat is not None and (abs(lat - clat) > 1e-6 or abs(lon - clon) > 1e-6):
                log(f'  ! {sid} : coordonnées du fichier ({lat}, {lon}) différentes du catalogue ({clat}, {clon}) ; le catalogue est gardé')
            if water and water != s.get('waterType'):
                log(f'  ! {sid} : waterType du fichier ({water}) différent du catalogue ({s.get("waterType")}) ; le catalogue est gardé')
            lat, lon, water, country = clat, clon, s.get('waterType'), s.get('country')
        if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)) or isinstance(lat, bool):
            sys.exit(f'{sid} : absent du catalogue et sans coordonnées (lat, lon)')
        if not (-90 <= lat <= 90 and -180 <= lon <= 360):
            sys.exit(f'{sid} : coordonnées hors limites ({lat}, {lon})')
        if water not in WATER:
            sys.exit(f'{sid} : waterType doit être sea, lake ou inland (lu : {water!r})')
        out.append({'id': sid, 'lat': lat, 'lon': lon, 'waterType': water, 'country': country, 'inCatalog': bool(s)})
    return out


def write_bytes(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + '.part'
    with open(tmp, 'wb') as f:
        f.write(data)
    os.replace(tmp, path)


def write_json(path, obj):
    write_bytes(path, json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode('utf8'))


def read_json(path, default=None):
    if not os.path.exists(path):
        return default
    with open(path, encoding='utf8') as f:
        return json.load(f)


class QuotaError(Exception):
    """Le service refuse encore après plusieurs attentes : s'arrêter, relancer plus tard (la reprise garde l'acquis)."""


FORBIDDEN = ('ocean buddy', 'oceanbuddy', 'ocean-buddy', 'ocean_buddy', '@')


class Http:
    """Une requête à la fois, avec une pause après chacune. 429 et 503 : on attend ce que demande Retry-After."""

    def __init__(self, pause=2.0, tries=5, max_wait=900):
        self.pause, self.tries, self.max_wait = pause, tries, max_wait
        self.last = 0.0
        self.count = 0

    def _wait(self, seconds, why):
        if seconds > self.max_wait:
            raise QuotaError(f'{why} : attente demandée de {round(seconds)} s, au-delà de la limite ({self.max_wait} s). Relance plus tard.')
        log(f'    … {why} : pause de {round(seconds)} s')
        time.sleep(seconds)

    def get(self, url, timeout=180, pause=None):
        low = url.lower()
        if any(w in low for w in FORBIDDEN):
            raise ValueError('Adresse refusée (nom du projet ou adresse e-mail dans la requête) : ' + url[:120])
        pause = self.pause if pause is None else pause
        err = None
        for attempt in range(self.tries):
            gap = pause - (time.time() - self.last)
            if gap > 0:
                time.sleep(gap)
            try:
                req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': '*/*'})
                with urllib.request.urlopen(req, timeout=timeout) as r:
                    data = r.read()
                    length = r.headers.get('Content-Length')
                    if length and r.headers.get('Content-Encoding') is None and len(data) != int(length):
                        raise IOError(f'réponse tronquée ({len(data)} octets sur {length})')
                self.last = time.time()
                self.count += 1
                return data
            except urllib.error.HTTPError as e:
                self.last = time.time()
                body = e.read()[:300].decode('utf8', 'replace')
                err = f'HTTP {e.code} {body.strip()[:160]}'
                if e.code in (429, 503):
                    ra = e.headers.get('Retry-After')
                    wait = None
                    if ra:
                        try:
                            wait = float(ra)
                        except ValueError:
                            try:
                                wait = email.utils.parsedate_to_datetime(ra).timestamp() - time.time()
                            except Exception:
                                wait = None
                    if wait is None:
                        wait = 65 * (2 ** attempt)      # sans consigne : 65 s, 130 s, 260 s…
                    self._wait(max(1.0, wait + 1), f'{e.code} reçu')
                    continue
                if 500 <= e.code < 600:
                    self._wait(20 * (attempt + 1), err)
                    continue
                raise IOError(f'{err} pour {url[:200]}')
            except (urllib.error.URLError, http.client.HTTPException, TimeoutError, ConnectionError, IOError) as e:
                self.last = time.time()
                err = f'{type(e).__name__} {e}'
                self._wait(20 * (attempt + 1), err)
        raise QuotaError(f'abandon après {self.tries} essais ({err}) pour {url[:200]}')

    def get_json(self, url, **kw):
        for attempt in range(3):
            try:
                return json.loads(self.get(url, **kw).decode('utf8'))
            except ValueError as e:        # réponse coupée ou illisible : on redemande
                if attempt == 2:
                    raise QuotaError(f'réponse illisible ({e}) pour {url[:200]}')
                self._wait(20 * (attempt + 1), 'réponse illisible')
