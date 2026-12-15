#!/usr/bin/env python3
"""
Remplit le dossier de cache que lit scripts/build-climate.py, pour une liste de spots.

  python3 scripts/fetch-climate.py <dossier de cache> --spots <liste> [options]

<liste> : fichier .json (identifiants du catalogue, ou objets {"id","lat","lon","waterType"}), lot .cjs
(data/new-spots-<édition>-<lot>.cjs), « manquants:climate » (fiches du catalogue pas encore dans
data/climate.json), « edition:catalogue-2026-12 » ou « id1,id2 ».

Ce qui est écrit (formats lus tels quels par build-climate.py) :
  power/<id>.json            NASA POWER, journalier 2010-2024 : {start, n, elev, p:{T2M_MAX, T2M_MIN, PRECTOTCORR,
                             WS10M, WS10M_MAX, WD10M, ALLSKY_KT, RH2M}} (valeur absente = null). Tous les spots.
  sst.mon.ltm.1991-2020.nc   NOAA OISST v2.1, normales mensuelles 1991-2020 (46 Mo, une fois). Spots « sea ».
  ww3_mask.json              mailles du WaveWatch III global qui ont des vagues en janvier et en juillet
  ww3_plan.json              {need:{"i,j":[ids]}, boxes:{…}} : maille retenue pour chaque spot et boîtes téléchargées
  ww3/box_*.csv              WaveWatch III global (PacIOOS, ERDDAP) : hauteur, période et direction de pic,
                             un relevé toutes les 72 heures du 2 janvier 2017 à fin 2025
  era5/<id>.json             vagues ERA5 (Open-Meteo, models=era5_ocean) : {chunks:[{hourly:{time, wave_height,
                             wave_direction, wave_peak_period}}]}

Vagues (--waves) :
  auto  (défaut) WaveWatch III si une maille en mer existe à 60 km au plus, dans le carré de 3 × 3 mailles
                 autour du spot (la plus proche est retenue), sinon ERA5. C'est la règle des fiches d'octobre 2026.
  era5           ERA5 pour tous les spots « sea » (aucune requête à PacIOOS).
  ww3            WaveWatch III seulement (pas de vagues pour un spot sans maille).
  none           pas de vagues.

Options ERA5 (les valeurs par défaut reproduisent les fiches d'octobre 2026) :
  --era5-years 2022-2024   années demandées (octobre : 2022-2024 en mer fermée, 2023-2024 ailleurs)
  --era5-days 8-21         jours du mois gardés (« all » = mois entiers)
  --era5-model era5_ocean  « best_match » redonne les fiches de novembre 2026 (modèle côtier d'Open-Meteo,
                           pas ERA5, sans période de pic) avec --era5-years 2023-2024 --era5-days all

Reprise : un fichier déjà en cache pour les mêmes coordonnées n'est pas redemandé. Une requête à la fois,
pause après chacune (--pause, 2 s par défaut), 429 et 503 respectés (Retry-After). Si un service refuse encore,
le script s'arrête avec le code 2 : le relancer plus tard reprend où il en était.
Sources ouvertes, sans compte ni clé. Ne modifie rien dans le dépôt.
"""
import argparse, csv, io, json, math, os, sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lot_outils import Http, QuotaError, log, read_json, resolve_spots, write_bytes, write_json  # noqa: E402

POWER_PARAMS = ['T2M_MAX', 'T2M_MIN', 'PRECTOTCORR', 'WS10M', 'WS10M_MAX', 'WD10M', 'ALLSKY_KT', 'RH2M']
POWER_URL = 'https://power.larc.nasa.gov/api/temporal/daily/point'
SST_FILE = 'sst.mon.ltm.1991-2020.nc'
SST_URL = 'https://downloads.psl.noaa.gov/Datasets/noaa.oisst.v2.highres/' + SST_FILE
ERDDAP = 'https://pae-paha.pacioos.hawaii.edu/erddap/griddap/ww3_global.csv'
# Relevé d'octobre 2026, retrouvé à l'identique : un pas sur 72 de l'axe horaire, du 2 janvier 2017 à fin 2025 (1085 dates).
WW3_START, WW3_STRIDE, WW3_END = '2017-01-02T00:00:00Z', 72, '2025-12-31T23:00:00Z'
WW3_MASK_TIMES = ['2017-01-02T00:00:00Z', '2021-07-15T00:00:00Z']
WW3_NLAT, WW3_NLON = 311, 720          # -77,5 → 77,5 et 0 → 359,5 par pas de 0,5°
BOX_SPAN = 6                           # une boîte couvre au plus 6 × 6 mailles (2,5°)
WW3_MAX_KM = 60                        # au-delà, la maille ne décrit plus le spot (octobre 2026 : 57 km au plus)
MARINE_URL = 'https://marine-api.open-meteo.com/v1/marine'
ERA5_VARS = 'wave_height,wave_direction,wave_peak_period'


def hav(la1, lo1, la2, lo2):
    p1, p2 = math.radians(la1), math.radians(la2)
    dl = math.radians(lo2 - lo1)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(min(1, a)))


def same_place(d, s):
    return d is not None and abs(d.get('lat', 999) - s['lat']) < 1e-6 and abs(d.get('lon', 999) - s['lon']) < 1e-6


# ---------------------------------------------------------------- NASA POWER
def fetch_power(http, cache, spots, y0, y1):
    n_days = (date(y1, 12, 31) - date(y0, 1, 1)).days + 1
    done = 0
    for k, s in enumerate(spots, 1):
        fn = os.path.join(cache, 'power', s['id'] + '.json')
        old = read_json(fn)
        if old and same_place(old, s) and old.get('n') == n_days and old.get('start') == f'{y0}0101':
            continue
        if old and 'lat' in old and not same_place(old, s):
            log(f'  ! {s["id"]} : le cache POWER était pour d\'autres coordonnées, il est refait')
        url = (f'{POWER_URL}?parameters={",".join(POWER_PARAMS)}&community=RE&longitude={s["lon"]}&latitude={s["lat"]}'
               f'&start={y0}0101&end={y1}1231&format=JSON')
        d = http.get_json(url)
        par = (d.get('properties') or {}).get('parameter') or {}
        fill = (d.get('header') or {}).get('fill_value', -999.0)
        missing = [p for p in POWER_PARAMS if p not in par]
        if missing:
            sys.exit(f'{s["id"]} : NASA POWER n\'a pas renvoyé {missing} ({str(d)[:200]})')
        days = sorted(par['T2M_MAX'].keys())
        if len(days) != n_days or days[0] != f'{y0}0101' or days[-1] != f'{y1}1231':
            sys.exit(f'{s["id"]} : NASA POWER a renvoyé {len(days)} jours ({days[0]} → {days[-1]}) au lieu de {n_days}')
        p = {name: [None if par[name].get(day, fill) == fill else par[name][day] for day in days] for name in POWER_PARAMS}
        geo = (d.get('geometry') or {}).get('coordinates') or [None, None, None]
        write_json(fn, {'start': days[0], 'n': len(days), 'elev': geo[2], 'lat': s['lat'], 'lon': s['lon'],
                        'source': 'NASA POWER daily API ' + str(((d.get('header') or {}).get('api') or {}).get('version', '')), 'p': p})
        done += 1
        holes = {name: sum(x is None for x in v) for name, v in p.items() if any(x is None for x in v)}
        log(f'  power {k}/{len(spots)} {s["id"]} : {len(days)} jours, altitude de la maille {geo[2]} m' + (f', valeurs absentes {holes}' if holes else ''))
    return done


# ---------------------------------------------------------------- NOAA OISST
def fetch_sst(http, cache):
    fn = os.path.join(cache, SST_FILE)
    if os.path.exists(fn) and os.path.getsize(fn) > 40_000_000:
        return 0
    log('  sst : téléchargement des normales NOAA OISST 1991-2020 (46 Mo)…')
    data = http.get(SST_URL, timeout=900)
    if data[:3] != b'CDF' and data[1:4] != b'HDF':
        sys.exit('NOAA OISST : le fichier reçu n\'est pas un netCDF')
    write_bytes(fn, data)
    log(f'  sst : {len(data) // 1048576} Mo')
    return 1


# ---------------------------------------------------------------- WaveWatch III (PacIOOS)
def ww3_query(time_sel, lat0, lat1, lon0, lon1, names=('Thgt', 'Tper', 'Tdir')):
    sel = f'[{time_sel}][(0.0)][({lat0}):({lat1})][({lon0}):({lon1})]'.replace('[', '%5B').replace(']', '%5D')
    return ERDDAP + '?' + ','.join(n + sel for n in names)


def ww3_mask(http, cache):
    """Mailles avec des vagues à deux dates (hiver et été boréal) : écarte la terre et la banquise saisonnière."""
    fn = os.path.join(cache, 'ww3_mask.json')
    m = read_json(fn)
    if m and m.get('times') == WW3_MASK_TIMES:
        return m['rows']
    rows = None
    for t in WW3_MASK_TIMES:
        log(f'  ww3 : masque des mailles en mer, carte du {t[:10]} (9 Mo)…')
        text = http.get(ww3_query(f'({t})', -77.5, 77.5, 0.0, 359.5, names=('Thgt',)), timeout=600).decode('utf8')
        cur = [[False] * WW3_NLON for _ in range(WW3_NLAT)]
        n = 0
        for row in csv.reader(io.StringIO(text)):
            try:
                la, lo = float(row[2]), float(row[3])
            except (ValueError, IndexError):
                continue
            n += 1
            cur[int(round((la + 77.5) / 0.5))][int(round(lo / 0.5))] = row[4] != 'NaN'
        if n != WW3_NLAT * WW3_NLON:
            sys.exit(f'WaveWatch III : carte incomplète ({n} mailles au lieu de {WW3_NLAT * WW3_NLON})')
        rows = cur if rows is None else [[a and b for a, b in zip(r1, r2)] for r1, r2 in zip(rows, cur)]
    packed = [''.join('1' if x else '0' for x in r) for r in rows]
    write_json(fn, {'times': WW3_MASK_TIMES, 'grid': 'i = (lat + 77,5) / 0,5 ; j = lon(0-360) / 0,5', 'rows': packed})
    return packed


def ww3_cell(mask, lat, lon):
    """Maille en mer la plus proche du spot dans le carré de 3 × 3 mailles autour de lui, à 60 km au plus, ou None."""
    lo = lon % 360
    i0, j0 = int(round((lat + 77.5) / 0.5)), int(round(lo / 0.5)) % WW3_NLON
    best = None
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = i0 + di, (j0 + dj) % WW3_NLON
            if not (0 <= i < WW3_NLAT) or mask[i][j] != '1':
                continue
            d = hav(lat, lo, i * 0.5 - 77.5, j * 0.5)
            if d <= WW3_MAX_KM and (best is None or d < best[0]):
                best = (d, i, j)
    return best


def box_name(i0, i1, j0, j1):
    return f'box_{i0 * 0.5 - 77.5:.1f}_{i1 * 0.5 - 77.5:.1f}_{j0 * 0.5:.1f}_{j1 * 0.5:.1f}.csv'


def in_box(b, i, j):
    return b['i'][0] <= i <= b['i'][1] and b['j'][0] <= j <= b['j'][1]


def plan_boxes(cells, boxes):
    """Range les mailles pas encore couvertes dans de nouvelles boîtes, sans qu'une maille utile soit dans deux boîtes."""
    todo = sorted(c for c in cells if not any(in_box(b, *c) for b in boxes.values()))
    groups = []
    for i, j in todo:
        for g in groups:
            i0, i1, j0, j1 = min(g[0], i), max(g[1], i), min(g[2], j), max(g[3], j)
            if i1 - i0 < BOX_SPAN and j1 - j0 < BOX_SPAN:
                g[0], g[1], g[2], g[3] = i0, i1, j0, j1
                g[4].append((i, j))
                break
        else:
            groups.append([i, i, j, j, [(i, j)]])
    new = {}
    for i0, i1, j0, j1, members in groups:
        cand = {'i': [i0, i1], 'j': [j0, j1]}
        others = list(boxes.values()) + list(new.values())
        # la boîte englobante ne doit contenir aucune maille utile déjà servie par une autre boîte
        clash = any(in_box(cand, *c) and any(in_box(b, *c) for b in others) for c in cells)
        parts = [cand] if not clash else [{'i': [i, i], 'j': [j, j]} for i, j in members if not any(in_box(b, i, j) for b in others)]
        for b in parts:
            new[box_name(b['i'][0], b['i'][1], b['j'][0], b['j'][1])] = b
    for c in cells:
        n = sum(1 for b in list(boxes.values()) + list(new.values()) if in_box(b, *c))
        if n != 1:
            sys.exit(f'Plan WaveWatch III incohérent : la maille {c} est dans {n} boîtes')
    return new


def fetch_ww3(http, cache, sea, strict):
    mask = ww3_mask(http, cache)
    plan_fn = os.path.join(cache, 'ww3_plan.json')
    plan = read_json(plan_fn) or {}
    need = plan.get('need') or {}
    boxes = plan.get('boxes') or {}
    sampling = {'start': WW3_START, 'stride': WW3_STRIDE, 'end': WW3_END}
    if plan.get('sampling') not in (None, sampling):
        sys.exit('ww3_plan.json a été fait avec un autre échantillonnage : prendre un dossier de cache neuf')
    # une fiche change de maille si ses coordonnées ont changé : on la retire d'abord partout
    ids = {s['id'] for s in sea}
    for key in list(need):
        need[key] = [x for x in need[key] if x not in ids]
        if not need[key]:
            del need[key]
    chosen, without = {}, []
    for s in sea:
        c = ww3_cell(mask, s['lat'], s['lon'])
        if not c:
            without.append(s)
            continue
        chosen[s['id']] = (round(c[0]), c[1], c[2])
        need.setdefault(f'{c[1]},{c[2]}', []).append(s['id'])
    cells = {tuple(map(int, k.split(','))) for k in need}
    new = plan_boxes(cells, boxes)
    plan = {'sampling': sampling, 'dataset': 'PacIOOS ww3_global (ERDDAP griddap), Thgt/Tper/Tdir',
            'need': need, 'boxes': boxes}
    write_json(plan_fn, plan)
    done = 0
    for k, (name, b) in enumerate(sorted(new.items()), 1):
        lat0, lat1 = b['i'][0] * 0.5 - 77.5, b['i'][1] * 0.5 - 77.5
        lon0, lon1 = b['j'][0] * 0.5, b['j'][1] * 0.5
        log(f'  ww3 boîte {k}/{len(new)} : lat {lat0} → {lat1}, lon {lon0} → {lon1} (environ une minute)…')
        text = http.get(ww3_query(f'({WW3_START}):{WW3_STRIDE}:({WW3_END})', lat0, lat1, lon0, lon1), timeout=900).decode('utf8')
        times, n = set(), 0
        for row in csv.reader(io.StringIO(text)):
            if len(row) >= 7 and row[0][:2] == '20':
                times.add(row[0])
                n += 1
        ncell = (b['i'][1] - b['i'][0] + 1) * (b['j'][1] - b['j'][0] + 1)
        if not times or n != len(times) * ncell or min(times) != WW3_START or max(times) < WW3_END[:8] + '20':
            sys.exit(f'WaveWatch III : boîte {name} incomplète ({n} lignes, {len(times)} dates, {ncell} mailles)')
        write_bytes(os.path.join(cache, 'ww3', name), text.encode('utf8'))
        boxes[name] = {'i': b['i'], 'j': b['j'], 'lat': [lat0, lat1], 'lon': [lon0, lon1], 'dates': len(times), 'last': max(times)}
        write_json(plan_fn, plan)
        done += 1
        log(f'     {len(times)} dates, {min(times)[:10]} → {max(times)[:10]}')
    for s in sea:
        if s['id'] in chosen:
            d, i, j = chosen[s['id']]
            log(f'  ww3 {s["id"]} : maille {i * 0.5 - 77.5:.1f}, {j * 0.5:.1f} à {d} km')
    if without and strict:
        log('  ww3 : sans maille en mer à proximité → ' + ', '.join(s['id'] for s in without))
    return done, without


# ---------------------------------------------------------------- ERA5 (Open-Meteo)
def fetch_era5(http, cache, spots, y0, y1, days, model):
    done, empty = 0, []
    for k, s in enumerate(spots, 1):
        fn = os.path.join(cache, 'era5', s['id'] + '.json')
        want = {'model': model, 'years': [y0, y1], 'days': list(days) if days else None}
        old = read_json(fn)
        if old and same_place(old, s) and old.get('request') == want:
            if old.get('empty'):
                empty.append(s['id'])
            continue
        chunks, grid = [], None
        for y in range(y0, y1 + 1):
            url = (f'{MARINE_URL}?latitude={s["lat"]}&longitude={s["lon"]}&hourly={ERA5_VARS}'
                   f'&start_date={y}-01-01&end_date={y}-12-31&timezone=GMT' + ('' if model == 'best_match' else '&models=' + model))
            d = http.get_json(url)
            h = d.get('hourly')
            if not h or 'time' not in h:
                sys.exit(f'{s["id"]} : Open-Meteo n\'a pas renvoyé de série horaire ({str(d)[:200]})')
            grid = [d.get('latitude'), d.get('longitude')]
            keep = [i for i, t in enumerate(h['time']) if days is None or days[0] <= int(t[8:10]) <= days[1]]
            chunks.append({'hourly': {name: [v[i] for i in keep] for name, v in h.items()}})
        n = sum(1 for c in chunks for x in c['hourly'].get('wave_height', []) if x is not None)
        rec = {'lat': s['lat'], 'lon': s['lon'], 'request': want, 'grid': grid,
               'source': 'Open-Meteo Marine API' + ('' if model == 'best_match' else ', models=' + model), 'chunks': chunks}
        if not n:
            rec['empty'] = True
            empty.append(s['id'])
        write_json(fn, rec)
        done += 1
        log(f'  era5 {k}/{len(spots)} {s["id"]} : maille {grid}, {n} hauteurs horaires' + (' (aucune vague ici)' if not n else ''))
    return done, empty


def span(text, lo, hi, what):
    try:
        a, b = (int(x) for x in text.split('-'))
        assert lo <= a <= b <= hi
        return a, b
    except Exception:
        sys.exit(f'{what} : attendu « début-fin » entre {lo} et {hi} (lu : {text})')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cache')
    ap.add_argument('--spots', required=True)
    ap.add_argument('--waves', choices=['auto', 'era5', 'ww3', 'none'], default='auto')
    ap.add_argument('--era5-years', default='2022-2024')
    ap.add_argument('--era5-days', default='8-21')
    ap.add_argument('--era5-model', default='era5_ocean')
    ap.add_argument('--power-years', default='2010-2024')
    ap.add_argument('--pause', type=float, default=2.0)
    ap.add_argument('--steps', default='power,sst,waves', help='étapes à faire, parmi power, sst, waves')
    a = ap.parse_args()
    spots = resolve_spots(a.spots)
    sea = [s for s in spots if s['waterType'] == 'sea']
    steps = set(a.steps.split(','))
    py0, py1 = span(a.power_years, 1981, 2100, '--power-years')
    ey0, ey1 = span(a.era5_years, 1940, 2100, '--era5-years')
    days = None if a.era5_days == 'all' else span(a.era5_days, 1, 31, '--era5-days')
    os.makedirs(a.cache, exist_ok=True)
    http = Http(pause=a.pause)
    log(f'{len(spots)} spots ({len(sea)} en mer) → {a.cache}')
    try:
        if 'power' in steps:
            n = fetch_power(http, a.cache, spots, py0, py1)
            log(f'NASA POWER : {n} téléchargés, {len(spots) - n} déjà en cache')
        if 'sst' in steps and sea:
            fetch_sst(http, a.cache)
            log('NOAA OISST : en cache')
        if 'waves' in steps and sea and a.waves != 'none':
            rest = sea
            if a.waves in ('auto', 'ww3'):
                n, rest = fetch_ww3(http, a.cache, sea, a.waves == 'ww3')
                log(f'WaveWatch III : {n} boîtes téléchargées, {len(sea) - len(rest)} spots avec une maille, {len(rest)} sans')
            if a.waves in ('auto', 'era5') and rest:
                n, empty = fetch_era5(http, a.cache, rest, ey0, ey1, days, a.era5_model)
                log(f'ERA5 : {n} téléchargés, {len(rest) - n} déjà en cache' + (f' ; sans vagues : {", ".join(empty)}' if empty else ''))
    except QuotaError as e:
        log(f'ARRÊT : {e}\nRelance la même commande plus tard : ce qui est en cache est gardé.')
        sys.exit(2)
    log(f'Terminé : {http.count} requêtes.')


if __name__ == '__main__':
    main()
