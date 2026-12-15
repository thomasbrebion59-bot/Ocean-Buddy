/* Ocean Data : calculs purs sur les normales climatiques d’un spot (data/climate.json).
   Aucune dépendance au DOM : le même fichier sert dans l’app et dans les tests Node.
   Les notes mensuelles sont des repères tirés de moyennes de plusieurs années, jamais une prévision. */
(function (root) {
  'use strict';
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  /* 0 sous a, 1 au-dessus de b, linéaire entre les deux (a > b inverse le sens). */
  const ramp = (x, a, b) => (x == null || !Number.isFinite(x)) ? null : clamp((x - a) / (b - a));
  const has = v => v != null && Number.isFinite(v);
  /* Moyenne pondérée qui ignore les composantes absentes (lac sans température de l’eau, spot sans vagues). */
  function blend(parts) {
    let s = 0, w = 0;
    for (const [v, k] of parts) if (has(v)) { s += v * k; w += k; }
    return w ? s / w : null;
  }

  /* Valeurs du mois m (0-11) d’une fiche climat. */
  function month(c, m) {
    if (!c) return null;
    const a = c.air || {}, w = c.wave || null, g = k => (a[k] ? a[k][m] : null), v = k => (w && w[k] ? w[k][m] : null);
    /* Part de jours ventés du mois le plus venté de l’année : dit si nos normales de vent voient le vent du spot (WIND_SEEN). */
    const kites = Array.isArray(a.kite) ? a.kite.filter(has) : [];
    return {
      m, sea: c.sea ? c.sea[m] : null, tx: g('tx'), tn: g('tn'), rain: g('rain'), wet: g('wet'), sun: g('sun'), day: g('day'),
      wind: g('wind'), gust: g('gust'), kite: g('kite'), kiteMax: kites.length ? Math.max(...kites) : null, wdir: g('wdir'), rh: g('rh'),
      hs: v('hs'), p90: v('p90'), tp: v('tp'), dir: v('dir'), calm: v('calm'), flat: v('flat'), h1: v('h1'), h2: v('h2'), big: v('big'),
      waves: !!w
    };
  }

  const WATER_ACTS = ['baignade', 'snorkeling', 'plongee'];
  /* Kitesurf, windsurf, wingfoil. « Jours ventés » (air.kite) = jours dont le vent maximal à 10 m atteint 7 m/s (~25 km/h)
     dans NASA POWER, une maille d’environ 50 km. Si même le mois le plus venté n’a pas plus d’un jour sur deux venté, cette
     maille ne voit pas le vent qui fait le spot (brise thermique, effet de couloir ou de relief : Tarifa, Mũi Né, Cabarete,
     Paracas, La Ventana, Hood River, lacs alpins). On ne note pas ces mois plutôt que d’afficher un « peu favorable » ou une
     saison fausse (Tarifa sortait en hiver ; ses sources disent mai à septembre). Recalibrage du 1er déc. 2026. */
  const WIND_SEEN = 50;
  /* Note de 0 à 1 d’une activité pour un mois. level = niveau indiqué du spot (vagues). */
  function score(act, d, level) {
    if (!d) return null;
    const warm = (a, b) => ramp(d.sea, a, b);
    const air = has(d.tx) ? clamp(ramp(d.tx, 16, 26) * (1 - ramp(d.tx, 34, 41))) : null;
    const sunny = ramp(d.sun, 3.5, 9);
    const dry = has(d.wet) ? 1 - ramp(d.wet, 6, 21) : null;
    const calm = has(d.calm) ? d.calm / 100 : null;
    const still = has(d.wind) ? 1 - ramp(d.wind, 12, 30) : null;
    let s;
    switch (act) {
      case 'baignade':
        s = has(d.sea)
          ? blend([[warm(17, 25), .47], [air, .2], [sunny, .16], [dry, .12], [calm, .05]])
          : blend([[ramp(d.tx, 20, 29), .55], [sunny, .25], [dry, .2]]);
        if (has(d.sea) && d.sea < 18) s = Math.min(s, .3);
        break;
      case 'snorkeling':
        s = blend([[warm(18, 26), .45], [calm, .15], [sunny, .17], [dry, .12], [air, .11]]);
        if (has(d.sea) && d.sea < 17) s = Math.min(s, .3);
        break;
      case 'plongee':
        s = blend([[warm(13, 26), .35], [calm, .25], [dry, .17], [sunny, .11], [still, .12]]);
        break;
      case 'surf': case 'bodyboard': {
        /* Recalibré le 1er déc. 2026 sur la vérité de terrain sourcée (20 spots de surf), pour les niveaux intermédiaire et
           expert seulement. Avant, la taille (× 1,15 puis plafond à 1) touchait 1 presque tous les mois d’un spot exposé, et
           la note restait « Top » toute l’année.
           - Taille × 0,9 au lieu de × 1,15 : la note de taille ne plafonne plus dès qu’il y a de la houle.
           - Expert : la houle moyenne (1,25 à 2,5 m au large) compte 0,6 au lieu de 0,85, la grosse houle (plus de 2,5 m)
             garde 1 : la saison des grosses houles se détache.
           - La période (houle de fond) pèse 0,26 au lieu de 0,14, la taille 0,5 au lieu de 0,62.
           Valeurs choisies en validation croisée emboîtée (un spot laissé de côté : 46 plis sur 55 ; 5 plis : réglages
           voisins), parmi 4 × 4 × 5 combinaisons (retenu/eval.mjs du recalibrage).
           Débutant, « variable » (niveau à évaluer) et niveau inconnu gardent la formule d’avant : la vérité n’a que trois
           spots débutants et aucun « variable », on n’extrapole pas (essayé : la houle de mousson de Kovalam passait devant
           la saison sèche). */
        let fit = null;
        const tuned = level === 'intermediaire' || level === 'expert';
        if (d.waves && has(d.h1)) {
          const h1 = d.h1 / 100, h2 = d.h2 / 100, big = d.big / 100;
          fit = level === 'debutant' ? h1 + .35 * h2
            : level === 'expert' ? .15 * h1 + .6 * h2 + big
            : .55 * h1 + h2 + .3 * big;
          fit = clamp(fit * (tuned ? .9 : 1.15));
        }
        s = blend([[fit, tuned ? .5 : .62], [ramp(d.tp, 7, 12), tuned ? .26 : .14], [warm(13, 22), .09], [has(d.wind) ? 1 - ramp(d.wind, 24, 40) : null, .09], [dry, .06]]);
        if (fit == null) s = null;
        break;
      }
      case 'kitesurf': case 'windsurf': case 'wingfoil':
        /* Vent du spot invisible dans nos normales (WIND_SEEN) : pas de note. */
        if (has(d.kiteMax) && d.kiteMax <= WIND_SEEN) return null;
        /* Jours ventés : note pleine à 95 % des jours (avant 65 % : Dakhla, Le Morne, El Gouna sortaient « Top » dix à douze
           mois). Même choix dans les 17 plis de la validation croisée. */
        s = blend([[ramp(d.kite, 15, 95), .65], [warm(14, 24), .15], [sunny, .1], [has(d.big) ? 1 - d.big / 100 : null, .1]]);
        if (has(d.gust) && d.gust > 48) s *= .85;
        break;
      case 'paddle': case 'kayak':
        s = blend([[still, .3], [calm, .25], [air, .2], [sunny, .15], [dry, .1]]);
        break;
      default:
        s = blend([[air, .4], [sunny, .3], [dry, .3]]);
    }
    return s == null ? null : Math.round(clamp(s) * 100) / 100;
  }
  const LEVELS = [.38, .55, .72];
  /* 0 = peu favorable, 1 = possible, 2 = bon, 3 = top */
  const level = s => s == null ? null : s >= LEVELS[2] ? 3 : s >= LEVELS[1] ? 2 : s >= LEVELS[0] ? 1 : 0;

  /* Les 12 notes d’une activité. */
  function year(c, act, lvl) {
    const out = [];
    for (let m = 0; m < 12; m++) out.push(score(act, month(c, m), lvl));
    return out;
  }
  /* Meilleurs mois posés à la main d'après les sources citées par les fiches, pour les spots où les moyennes climatiques à 50 km ne voient pas
     la bonne saison (revue du 2 déc. 2026) : Hossegor (septembre et octobre, banc de sable et houle d'automne), Muizenberg (mai à septembre, baie
     abritée). Les mois nommés passent au niveau « top », les autres ne dépassent pas « bon ».
     Ajouts du 2 déc. 2026 (vérité sourcée et relue : orga-docs/prochaine-version/saisons-calibrage/c1/verite-*.relu.json) : Corée du Sud,
     Chine, Vietnam, Cap-Vert. Une entrée est soit la liste des meilleurs mois, soit { top, low, avoid } : « low » = mois creux d'après
     les sources (au plus « possible ») ; « avoid » = mois que les sources déconseillent nommément (mousson de Phú Quốc, pluies et mer
     agitée de Nha Trang et de Đà Nẵng), qui tombent à « peu favorable ».
     Tous les meilleurs mois reçoivent la même note : « Quand partir ? » (best) et le calendrier (topMonths) nomment alors les mêmes mois.
     Pas d'entrée quand la vérité est de confiance faible (Munseom, baignade à Boa Vista et à Baía das Gatas) ni pour un vent que nos
     normales ne voient pas (Mũi Né : « Vent local », inchangé). */
  const HAND_SEASONS = {
    hossegor: { surf: [8, 9] }, muizenberg: { surf: [4, 5, 6, 7, 8] },
    /* Corée du Sud. Jukdo est un spot d'écoles : l'été pour apprendre (The Surf Atlas, The Korea Herald) ; l'hiver est pour les confirmés. */
    jukdo: { surf: { top: [5, 6, 7], low: [10, 11, 0, 1, 2] } },
    /* Chine. Baie de Riyue : d'octobre à mars, les houles de nord-est (CNN Travel, Tropical Hainan, Trip.com, Into Travel China).
       Écart voulu avec verite-coree-chine.relu.json, qui met avril-mai pour un débutant sur la foi de la seule Trip.com : toutes les
       autres sources nomment octobre-mars (voir RECALIBRAGE-C1.md). Ne pas « corriger » vers [3, 4] sans nouvelle source. */
    riyuebay: { surf: { top: [9, 10, 11, 0, 1, 2], low: [8] } },
    /* Vietnam (Vietnam National Authority of Tourism, Local Vietnam, Rough Guides). */
    mykhe: { surf: { top: [0, 1, 2], low: [4, 5, 6, 7] }, baignade: { top: [4, 5, 6, 7], low: [0, 8, 11], avoid: [9, 10] } },
    honmun: { snorkeling: { top: [3, 4, 5, 6, 7], low: [0, 8, 9], avoid: [10, 11] }, plongee: { top: [2, 3, 4, 5], low: [0, 8, 9], avoid: [10, 11] } },
    phuquoc: { snorkeling: { top: [10, 11, 0, 1, 2, 3], low: [9], avoid: [5, 6, 7, 8] }, plongee: { top: [10, 11, 0, 1, 2, 3], low: [9], avoid: [5, 6, 7, 8] } },
    condao: { plongee: { top: [2, 3, 4, 5, 6, 7, 8], low: [0, 1, 9, 10, 11] }, snorkeling: { top: [2, 3], low: [9, 10, 11] } },
    lanha: { kayak: { top: [2, 3, 9, 10], low: [4, 5, 6, 7, 8] }, baignade: { top: [4, 5, 6, 7, 8], low: [11, 0, 1, 2] } },
    /* Cap-Vert : alizés de nord-est et houles d'hiver de l'Atlantique Nord (IKSurfmag, 57hours, IKO, SURF Magazin, surf-forecast). */
    pontapreta: { surf: [11, 0, 1, 2], windsurf: [11, 0, 1, 2, 3] },
    salkite: { kitesurf: [11, 0, 1, 2, 3], windsurf: [11, 0, 1, 2, 3] },
    boavista: { kitesurf: [11, 0, 1, 2, 3], windsurf: [11, 0, 1, 2, 3] },
    baiadasgatas: { kitesurf: { top: [11, 0, 1, 2, 3], low: [6, 7, 8, 9] } },
    /* Spots de vagues, 15 déc. 2026 : le carnet et la source lue disent les mêmes mois (lu le 15 déc. 2026). */
    /* Cap Ferret : « The best time of year for surfing Cap Ferret is during Autumn and most often the month of October » (Surf-forecast). */
    capferret: { surf: [8, 9, 10] },
    /* Cloud 9 (Siargao) : « September-November for the pros » (The Surf Atlas). */
    cloud9: { surf: [8, 9, 10] },
    /* Tofino : « October is also surf month around here » (Tourism Tofino) ; « September is prime surf season in Tofino! » (Long Beach Lodge) ;
       « late September through March » (britishcolumbia.com). */
    tofino: { surf: [8, 9, 10] },
    /* Huanchaco : « The surf in Huanchaco is best from March to October » ; « May and September are often ideal » (The Surf Atlas). */
    huanchaco: { surf: [3, 4, 5, 6, 7, 8, 9] },
    /* Fistral (Newquay) : « Autumn is the best time to surf in Newquay » (The Surf Atlas). */
    fistral: { surf: [8, 9, 10] },
    /* Taghazout : « late-autumn and winter periods between November and March » ; « Summer is the low season for surfing in Morocco » (The Surf Atlas). */
    taghazout: { surf: { top: [9, 10, 11, 0, 1, 2], low: [5, 6, 7] } },
    /* Sennen (débutants) : « Jun–Sep for beginners » ; « Oct–Mar for big swell » (The Surf Atlas). Carnet réécrit le 15 déc. 2026. */
    sennen: { surf: [5, 6, 7, 8] },
    /* Scheveningen : « during the fall and winter months between November and March » ; « Come the summer, it can be totally flat for days on end »
       (The Surf Atlas). Carnet réécrit le 15 déc. 2026. */
    scheveningen: { surf: { top: [10, 11, 0, 1, 2], low: [5, 6, 7] } },
    /* Thurso East : « The autumn, winter, and spring are when Thurso's breaks are working to their best, so come here between October and
       March » (The Surf Atlas). Carnet réécrit le 15 déc. 2026. */
    thurso: { surf: [9, 10, 11, 0, 1, 2] }
  };
  /* Lecture en propriétés propres seulement : un identifiant ou un sport comme « constructor » ne remonte rien du prototype. */
  const own = (o, k) => (o != null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  /* Le bodyboard suit les mêmes vagues que le surf, le wingfoil le même vent que le kite (mêmes notes du modèle) : sans entrée
     propre, ils prennent la saison posée pour ce sport, pour que deux onglets d'une même fiche ne donnent pas deux saisons. */
  const HAND_ALIAS = { bodyboard: 'surf', wingfoil: 'kitesurf' };
  function handFor(id, act) {
    const e = own(HAND_SEASONS, id);
    return own(e, act) || (own(HAND_ALIAS, act) ? own(e, HAND_ALIAS[act]) : undefined);
  }
  const hasHand = id => !!own(HAND_SEASONS, id);
  /* Notes plafond des mois creux (« possible », entre LEVELS[0] et LEVELS[1]) et des mois à éviter (sous LEVELS[0]). */
  const HAND_LOW = .5, HAND_AVOID = .3;
  function yearFor(c, act, s) {
    const y = year(c, act, s && s.level), h = s && handFor(s.id, act);
    if (!h || !y.some(v => v != null)) return y;
    const top = Array.isArray(h) ? h : h.top || [], low = (!Array.isArray(h) && h.low) || [], avoid = (!Array.isArray(h) && h.avoid) || [];
    const peak = Math.max(.8, ...top.map(m => y[m]).filter(has));
    /* Un mois sans relevé reste sans note, même parmi les meilleurs mois : on ne fabrique pas un « top » à partir de rien. */
    return y.map((v, m) => (!has(v) ? v : top.includes(m) ? peak : Math.min(v, avoid.includes(m) ? HAND_AVOID : low.includes(m) ? HAND_LOW : .7)));
  }
  /* Meilleurs mois : ceux à moins de 0,08 de la meilleure note (et au moins « possible »), groupés en plages. */
  function best(scores) {
    const ok = scores.filter(has);
    if (!ok.length) return { months: [], ranges: [], top: null };
    const top = Math.max(...ok);
    const months = scores.map((s, m) => (has(s) && s >= top - .08 && s >= LEVELS[0]) ? m : -1).filter(m => m >= 0);
    return { months, ranges: ranges(months), top };
  }
  /* Meilleurs mois du calendrier Saisons de la fiche (spot-data.js, calendar) : les mois au niveau le plus haut atteint
     dans l’année, si ce niveau est au moins « possible ». La même règle sert au guide des pays (cultures-model.js,
     bestMonths) : le guide ne peut pas dire autre chose que les fiches.
     « Toute l’année » pour les vagues et le vent (act dans SEASON.band, 1er déc. 2026) : seulement si les douze notes
     tiennent dans SEASON.near (0,08, la tolérance de best) ; nos moyennes ne voient alors aucune saison. Si les douze mois
     sont au même niveau mais que les notes montrent une saison, on garde les mois proches du meilleur : à moins de 0,08,
     ou de SEASON.band (35 %) de l’écart entre le meilleur et le moins bon mois. Exemple : G-Land, tout « Bon », 0,57 en
     saison des pluies et 0,69 en saison sèche : de mai à octobre, plus « toute l’année ». Les sources de la vérité de
     terrain nomment toujours une meilleure saison pour un spot de surf ou de vent. Les mois retenus restent des mois du
     meilleur niveau des barres. Sous l’eau, pas de changement : des spots y sont bons toute l’année (Bonaire, Silfra). */
  const SEASON = { near: .08, band: { surf: .35, bodyboard: .35, kitesurf: .35, windsurf: .35, wingfoil: .35 } };
  function topMonths(scores, act) {
    const list = scores || [], lv = list.map(level), top = Math.max(-1, ...lv.filter(v => v != null));
    let months = top >= 1 ? lv.map((L, m) => (L === top ? m : -1)).filter(m => m >= 0) : [];
    const band = SEASON.band[act];
    if (band != null && months.length === 12) {
      const hi = Math.max(...list), gap = hi - Math.min(...list);
      /* 1e-9 : les notes sont arrondies au centième, l’écart 0,70 − 0,62 ne doit pas dépasser 0,08 par erreur d’arrondi. */
      if (gap > SEASON.near + 1e-9) { const cut = hi - Math.max(SEASON.near, band * gap) - 1e-9; months = months.filter(m => list[m] >= cut); }
    }
    return { level: top, months, ranges: ranges(months) };
  }
  /* Périodes en toutes lettres, dans la langue de l’app, sans point médian ni tiret : « en mars, en mai et de juillet à
     septembre », « in March, in May and from July to September », « en marzo, en mayo y de julio a septiembre ».
     ranges : [[début, fin]] (mois de 0 à 11, plage circulaire permise) ; name(m) : le nom du mois dans la langue. */
  const PERIOD = {
    fr: { all: 'toute l’année', one: m => 'en ' + m, span: (a, b) => (/^[aeiouyhàâéèêîôû]/i.test(a) ? 'd’' : 'de ') + a + ' à ' + b, and: ' et ', mostly: t => 'surtout ' + t },
    en: { all: 'all year round', one: m => 'in ' + m, span: (a, b) => 'from ' + a + ' to ' + b, and: ' and ', mostly: t => 'mostly ' + t },
    es: { all: 'todo el año', one: m => 'en ' + m, span: (a, b) => 'de ' + a + ' a ' + b, and: ' y ', mostly: t => 'sobre todo ' + t }
  };
  function periodText(rangeList, name, lang, mostly) {
    const P = PERIOD[String(lang || 'fr').slice(0, 2)] || PERIOD.fr;
    if (!Array.isArray(rangeList) || !rangeList.length) return '';
    if (rangeList.length === 1 && rangeList[0][0] === 0 && rangeList[0][1] === 11) return P.all;
    const parts = rangeList.map(([a, b]) => (a === b ? P.one(name(a)) : P.span(name(a), name(b))));
    const text = parts.length > 1 ? parts.slice(0, -1).join(', ') + P.and + parts[parts.length - 1] : parts[0];
    return mostly ? P.mostly(text) : text;
  }
  /* [0,1,2,10,11] → [[10,2]] (plage circulaire novembre → mars) */
  function ranges(months) {
    if (!months.length) return [];
    if (months.length === 12) return [[0, 11]];
    const set = new Set(months), out = [];
    let start = months.find(m => !set.has((m + 11) % 12));
    if (start === undefined) return [[0, 11]];
    const seen = new Set();
    for (let k = 0; k < 12; k++) {
      const m = (start + k) % 12;
      if (!set.has(m) || seen.has(m)) continue;
      let e = m; seen.add(m);
      while (set.has((e + 1) % 12) && !seen.has((e + 1) % 12)) { e = (e + 1) % 12; seen.add(e); }
      out.push([m, e]);
    }
    return out;
  }

  /* Planificateur par mois : la vue légère [eau, air max, soleil, jours de pluie, % ventés, houle×10, % calme]. */
  const CRITERIA = {
    warm: r => has(r[0]) && r[0] >= 24,
    mild: r => has(r[0]) && r[0] >= 20,
    sun: r => has(r[2]) && r[2] >= 8,
    dry: r => has(r[3]) && r[3] <= 7,
    waves: r => has(r[5]) && r[5] >= 10 && r[5] <= 25,
    big: r => has(r[5]) && r[5] > 22,
    wind: r => has(r[4]) && r[4] >= 50,
    calm: r => has(r[6]) && r[6] >= 60,
    hot: r => has(r[1]) && r[1] >= 27
  };
  function lite(rec, m) {
    if (!rec) return null;
    return rec.map(v => (Array.isArray(v) ? v[m] : null));
  }
  function matches(rec, m, crit) {
    const r = lite(rec, m);
    if (!r) return false;
    return (crit || []).every(k => CRITERIA[k] ? CRITERIA[k](r) : true);
  }

  /* Lever et coucher du soleil (algorithme NOAA simplifié), en heures UTC décimales ; null si jour/nuit polaire. */
  function sunTimes(date, lat, lon) {
    const rad = Math.PI / 180;
    const start = Date.UTC(date.getUTCFullYear(), 0, 0);
    const doy = Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / 864e5);
    const g = 2 * Math.PI / 365 * (doy - 1);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const cosH = (Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec))) - Math.tan(lat * rad) * Math.tan(dec);
    if (cosH > 1 || cosH < -1) return null;
    const ha = Math.acos(cosH) / rad;
    const noon = 720 - 4 * lon - eq;
    return { rise: (noon - 4 * ha) / 60, set: (noon + 4 * ha) / 60, noon: noon / 60 };
  }

  /* Combinaison selon la température moyenne de l’eau. Seuils de la réponse « combinaison » de Poulpy (poulpy-knowledge.js), aucun autre :
     plus de 22 °C shorty/lycra · de 17 à 21 °C une 3/2 · de 13 à 17 °C une 4/3 avec chaussons · moins de 13 °C une 5/4 avec chaussons, gants et cagoule.
     Ses plages se chevauchent à 17 °C et laissent un trou au-dessus de 21 °C jusqu’à 22 °C : à ces bornes on rend les deux repères voisins,
     du plus fin au plus épais, au lieu d’inventer un seuil. Vide si la température manque. */
  const SUIT_ACTS = ['surf', 'bodyboard', 'kitesurf', 'windsurf', 'wingfoil'];
  function wetsuit(t) {
    if (!has(t)) return [];
    const v = Math.round(t * 10) / 10;
    if (v > 22) return ['lycra'];
    if (v > 21) return ['lycra', '3/2'];
    if (v > 17) return ['3/2'];
    if (v === 17) return ['3/2', '4/3'];
    return v >= 13 ? ['4/3'] : ['5/4'];
  }

  /* Observations iNaturalist : sous ce nombre, « surtout en juillet » repose sur trop peu de relevés pour être présenté sans réserve. */
  const FEW_OBS = 8;
  const fewObs = c => has(c) && c < FEW_OBS;
  /* Les crédits photo arrivent déjà encodés (« Jan Ebr &amp; Ivana Ebrová ») : on décode une fois avant d’échapper pour l’affichage. */
  const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
  function decodeEntities(str) {
    return String(str == null ? '' : str).replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,6}));/gi, (m, d, h, n) => {
      if (d != null || h != null) {
        const cp = d != null ? parseInt(d, 10) : parseInt(h, 16);
        return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
      }
      const hit = ENTITY[n.toLowerCase()];
      return hit === undefined ? m : hit;
    });
  }
  /* « La vraie faune du coin » vient d’observations côtières : on ne la montre que pour un spot en mer, pas pour un lac, une rivière ou un cénote. */
  const marineSpot = s => !!s && s.waterType === 'sea';
  /* Le carnet donne une saison, mais data/seasons.json (mois où carnet et moyennes climatiques s’accordent) n’a aucun mois pour ce spot.
     seasons absent (pas encore chargé) : on ne dit rien. */
  /* Saisons posées à la main : la fiche suit des sources citées, la note se tait (revue du 2 déc. 2026, tests/revue-2-dec.test.js).
     Elles comptent aussi dans seasons.json (scripts/build-seasons-prudent.cjs) : Baía das Gatas n'a plus besoin d'exception. */
  function seasonsDisagree(seasons, id, carnetSeason) {
    if (!seasons || typeof seasons !== 'object' || !carnetSeason || hasHand(id)) return false;
    const m = own(seasons, id);
    return !(Array.isArray(m) && m.length);
  }

  /* Secteur (0 = nord … 7 = nord-ouest) en angle et en mots. */
  const SECTOR_DEG = s => s * 45;
  const DIR_FROM = ['du nord', 'du nord-est', 'd’est', 'du sud-est', 'du sud', 'du sud-ouest', 'd’ouest', 'du nord-ouest'];

  /* ---------- « Ta session, expliquée » : lecture des conditions par niveau ----------
     Pur et sans DOM. Les repères pédagogiques sont des règles générales de lecture de la mer ; les chiffres viennent soit du modèle
     Open-Meteo (conditions du moment), soit des normales mensuelles (période, direction de la houle), soit du catalogue (zones, dangers).
     Aucun niveau de risque n’est calculé : on explique ce que le chiffre veut dire et ce qu’il faut regarder sur place. */
  const WAVE_SPORTS = ['surf', 'bodyboard'];
  const WIND_SPORTS = ['kitesurf', 'windsurf', 'wingfoil'];
  const WATER_SPORTS = ['baignade', 'snorkeling', 'paddle', 'kayak'];
  const COACH_LEVELS = ['debutant', 'intermediaire', 'expert'];
  const COACH_TITLE = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Expert' };
  /* Nature du conseil : « wave » (surf, bodyboard), « wind » (kite, windsurf), « water » (baignade, paddle…), null (plongée : on garde l’existant). */
  function coachKind(act, inland) {
    if (WAVE_SPORTS.includes(act)) return inland ? null : 'wave';
    if (WIND_SPORTS.includes(act)) return 'wind';
    if (WATER_SPORTS.includes(act)) return 'water';
    return null;
  }
  const BEARING = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SO: 225, SW: 225, O: 270, W: 270, NO: 315, NW: 315 };
  const bearing = c => { const k = String(c == null ? '' : c).trim().toUpperCase(); return Object.prototype.hasOwnProperty.call(BEARING, k) ? BEARING[k] : null; };
  const num1 = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(x) ? x : null; };
  /* Textes du moment (« 12 km/h NO », « 1,8 m », « 17°C », « Montante ») → nombres. Tout ce qui manque reste null. */
  function parseLive(l) {
    const out = { windKmh: null, windDir: null, swellM: null, periodS: null, swellDirDeg: null, tempC: null, tide: null };
    if (!l) return out;
    const w = /([\d.,]+)\s*km\/h\s*([A-Za-z]{0,2})/.exec(String(l.wind || ''));
    if (w) { out.windKmh = num1(w[1]); out.windDir = bearing(w[2]); }
    out.swellM = num1(l.swell);
    /* Période et direction du jour : nombres du modèle, jamais devinés ; ‘—’ ou absent reste null. */
    out.periodS = Number.isFinite(l.periodS) ? l.periodS : num1(l.period);
    out.swellDirDeg = Number.isFinite(l.swellDirDeg) ? l.swellDirDeg : null;
    out.tempC = num1(l.temp);
    const t = String(l.tide || '').trim();
    out.tide = t === 'Montante' || t === 'Descendante' ? t : null;
    return out;
  }
  /* Vent offshore / onshore : seulement quand le catalogue donne le sens offshore du spot (« Offshore E »). Sinon null, jamais deviné. */
  function windSide(windDir, catalogWind) {
    const m = /^(?:L[ée]ger\s+)?offshore\s+(N|NE|E|SE|S|SO|SW|O|W|NO|NW)\b/i.exec(String(catalogWind || '').trim());
    if (!m || windDir == null) return null;
    const off = bearing(m[1]);
    let d = Math.abs(windDir - off) % 360; if (d > 180) d = 360 - d;
    return d <= 45 ? 'offshore' : d >= 135 ? 'onshore' : 'cross';
  }
  const windBand = k => (k == null ? null : k < 10 ? 'faible' : k < 20 ? 'modere' : k < 30 ? 'soutenu' : 'fort');
  const swellBand = h => (h == null ? null : h < 0.6 ? 'petite' : h < 1.2 ? 'modeste' : h < 2 ? 'moyenne' : 'grosse');
  const periodBand = t => (t == null ? null : t <= 8 ? 'courte' : t < 12 ? 'moyenne' : 'longue');

  const defFmt = (n, d = 0) => Number(n).toFixed(d).replace('.', ',');
  const cleanDanger = s => (s.dangers || []).map(d => d && d[1]).filter(Boolean);
  const ZONE_RANK = { debutant: 0, intermediaire: 1, expert: 2 };
  const unverified = s => !!s && s.editorialStatus !== 'reviewed';

  /* Lignes « aujourd’hui ici » : une phrase par donnée disponible, formulée selon le niveau. */
  function wavesToday(level, c) {
    const { h, w, side, tide, suit, tp, tpBand, p90, mon, fmt, tpToday, U } = c, out = [];
    const sb = swellBand(h), wb = windBand(w);
    if (h != null) {
      if (level === 'debutant') {
        out.push([`Houle de ${U.length(h)} au large selon le modèle.`, sb === 'petite' ? 'Petite houle : les vagues seront petites et douces, c’est le bon moment pour apprendre.' : sb === 'modeste' ? 'Houle modeste : assez petite pour apprendre, mais elle pousse déjà. Reste dans la mousse, près du bord.' : sb === 'moyenne' ? 'Houle moyenne : en cassant sur le banc, les vagues peuvent dépasser ta taille. Demande conseil au poste ou à l’école avant d’entrer.' : 'Grosse houle : les vagues sont puissantes et les courants plus forts. Pour débuter, regarde depuis la plage ou prends un cours encadré.']);
      } else if (level === 'intermediaire') {
        out.push([`Houle de ${U.length(h)} au large.`, sb === 'petite' ? 'Petite houle : vagues molles, prends plus de volume et vise les pics les plus ouverts.' : sb === 'modeste' ? 'Houle modeste : jouable sur la plupart des pics, le vent et la marée feront la différence.' : sb === 'moyenne' ? 'Houle moyenne : les vagues ont de la force, choisis un pic où tu peux ramer sans te faire rattraper par les séries.' : 'Grosse houle : seuls les pics bien protégés restent jouables. Observe dix minutes avant de décider.']);
      } else {
        out.push(`Houle modèle : ${U.length(h)} au large. La hauteur seule ne dit rien : croise-la avec la période et la direction avant de juger le pic.`);
      }
    }
    if (tp != null) {
      const typ = tpToday ? `Période de la houle : environ ${fmt(tp, 0)} s aujourd’hui (valeur du modèle, au large).` : `En ${mon}, la période habituelle ici est d’environ ${fmt(tp, 0)} s (moyenne de plusieurs années, pas la valeur du jour).`;
      if (level === 'debutant') out.push([typ, tpBand === 'courte' ? 'Courte : des vagues brouillonnes qui se suivent vite, mais peu puissantes.' : tpBand === 'moyenne' ? 'Moyenne : des vagues plutôt régulières.' : 'Longue : des vagues plus puissantes et plus espacées, même à hauteur égale.']);
      else if (level === 'intermediaire') out.push([typ, tpBand === 'courte' ? 'Mer du vent : vagues courtes et peu de puissance, la planche doit aider.' : tpBand === 'moyenne' ? 'Houle correcte : de la puissance sans surprise, séries assez régulières.' : 'Houle de fond : beaucoup de puissance et des séries espacées. Prévois plus de rame et plus de temps pour sortir.']);
      else out.push([typ, tpBand === 'longue' ? 'Période longue : la houle ressent le fond plus tôt, les vagues cassent plus au large et plus fort. Compte les séries avant de ramer.' : tpBand === 'moyenne' ? 'Période moyenne : les bancs décident presque tout.' : 'Période courte : la mer du vent domine, le vent local pèse plus que la houle.']);
      if (level === 'expert' && p90 != null) out.push(`Les 10 % de jours les plus forts dépassent ${U.length(p90)} en ${mon} (moyenne de plusieurs années).`);
    }
    if (w != null) {
      const force = wb === 'faible' ? 'Vent faible : la surface reste lisse.' : wb === 'modere' ? 'Vent modéré : la surface commence à se plisser.' : wb === 'soutenu' ? 'Vent soutenu : la mer devient hachée et fatigante.' : 'Vent fort : la mer est chaotique et on dérive vite.';
      if (level === 'debutant') {
        out.push([`Vent de ${U.wind(w)}.`, force]);
        if (wb === 'fort') out.push('Reste à terre aujourd’hui.');
        if (w >= 10 && side === 'offshore') out.push('Le vent vient de la terre (offshore) : il lisse les vagues, mais il te pousse vers le large. Reste près du bord et ne lâche pas ta planche.');
        else if (w >= 10 && side === 'onshore') out.push('Le vent vient du large (onshore) : il écrase les vagues et les rend désordonnées. Ça fatigue plus vite.');
        else if (w >= 10 && side === 'cross') out.push('Le vent arrive de côté : il te déporte le long de la plage. Repère-toi sur un point fixe à terre.');
        else if (w >= 10) out.push('Pour ce spot, on ne connaît pas le sens du vent par rapport à la plage. Regarde les drapeaux et les rides sur l’eau.');
      } else if (level === 'intermediaire') {
        out.push([`Vent de ${U.wind(w)}.`, w < 10 ? 'Presque nul : surface lisse, c’est une bonne fenêtre.' : side === 'offshore' ? (w < 25 ? 'Offshore modéré : il tient les vagues et les creuse. Bonne fenêtre.' : 'Offshore fort : il retient trop les vagues et complique la rame. Cherche un abri.') : side === 'onshore' ? (w < 15 ? 'Onshore léger : surface un peu froissée, encore jouable.' : 'Onshore marqué : vagues écrasées et désordonnées. Attends que ça tourne ou change de spot.') : side === 'cross' ? 'Vent de côté : la surface se dégrade et tu dérives. Regarde de quel côté du pic ça tient.' : (w < 20 ? 'Modéré : le sens par rapport à la plage n’est pas connu pour ce spot, regarde la surface.' : 'Soutenu : le sens par rapport à la plage n’est pas connu pour ce spot, regarde si la surface tient.')]);
      } else {
        out.push([`Vent de ${U.wind(w)}.`].concat(side === 'offshore' ? ['Offshore d’après l’orientation du catalogue.'] : side === 'onshore' ? ['Onshore d’après l’orientation du catalogue.'] : side === 'cross' ? ['De travers d’après l’orientation du catalogue.'] : []).concat(['Compare avec la brise thermique de l’après-midi : une session de matin ne vaut pas celle de 16 h.']));
      }
    }
    if (w != null && level !== 'expert') out.push(`Les seuils de vent (${U.thr()}) sont des repères indicatifs, pas des limites officielles.`);
    if (tide) {
      if (level === 'debutant') out.push(tide === 'Descendante' ? 'Marée descendante : l’eau qui repart se concentre dans les chenaux, les baïnes et les courants de retour sont souvent plus forts. Sois plus prudent.' : 'Marée montante : l’eau avance vers la plage, les courants de retour sont en général moins marqués. Reste vigilant malgré tout.');
      else if (level === 'intermediaire') out.push(tide === 'Descendante' ? 'Marée descendante : les bancs se découvrent et les vagues ferment plus vite. Prends les heures de marée dans l’annuaire local pour caler ta session.' : 'Marée montante : les vagues gagnent en rondeur à mesure que l’eau monte. Prends les heures de marée dans l’annuaire local pour caler ta session.');
      else out.push([tide === 'Descendante' ? 'Marée descendante.' : 'Marée montante.', 'Le coefficient du jour n’est pas calculé ici : prends-le dans l’annuaire de marées local. Un coefficient élevé veut dire plus de courant et des bancs qui changent vite.']);
    }
    if (suit && level !== 'expert') out.push(`Eau à ${U.temp(c.t)} : prévois une combinaison ${suit}.`);
    return out;
  }

  /* Sources des repères de sécurité (consultées le 29/10/2026) : le navigateur ne garde que l’adresse, le libellé et la date, comme SRC dans spot-experience.js.
     Les seuils de période (8 / 9–11 / 12 s) et de vent (10 / 20 / 30 km/h) sont des repères maison : ils sont annoncés comme indicatifs, sans source. */
  const SRC = {
    sports: { u: 'https://www.service-public.gouv.fr/particuliers/actualites/A15715?lang=fr', l: 'Service-Public.fr (drapeaux de baignade)', d: '2026-10-29' },
    ffs: { u: 'https://www.surfingfrance.com/actualites/federation/prevention-surf-2022-les-10-regles-d-or-d-une-pratique-sereine-du-surf.html', l: 'Fédération française de surf', d: '2026-10-29' },
    met: { u: 'https://weather.metoffice.gov.uk/warnings-and-advice/seasonal-advice/travel/out-and-about/understanding-rip-currents', l: 'Met Office (courants de retour)', d: '2026-10-29' }
  };

  /* Courants : les reconnaître et en sortir. Règle du fondateur : la sécurité n’est jamais repliée. Ces deux blocs ne sont
     donc plus dans « Lire les conditions » (replié) : la fiche les montre toujours, à côté de « Dangers & vigilance »
     (spot-data.js, #sdRip), pour tout spot de mer où l’on surfe ou fait du bodyboard, quel que soit le niveau.
     Les dangers propres au spot sont listés juste au-dessus, dans « Dangers & vigilance » : ils ne sont pas répétés ici. */
  function ripSafety(sports, inland) {
    if (inland || !(Array.isArray(sports) ? sports : []).some(a => WAVE_SPORTS.includes(a))) return null;
    return [
      /* 19 nov. (« trop de texte ») : chaque consigne a un titre de quelques mots, toujours affiché, et son détail,
         montré d’un toucher (spot-data.js, renderRip). Le sens des phrases d’origine est gardé. */
      { id: 'rip-spot', h: 'Repérer une baïne ou un courant', lines: [
        ['Une bande sans vagues', 'Entre deux zones où ça déferle. C’est souvent un chenal où l’eau repart vers le large.'],
        ['Une eau plus sombre ou trouble', 'De la mousse ou des débris qui s’éloignent du bord, des rides différentes autour.'],
        ['Une cuvette entre deux bancs de sable', 'Sur la côte atlantique française, c’est une baïne. Elle se remplit à marée montante et se vide vers le large par un chenal.']
      ], src: [SRC.sports, SRC.ffs] },
      { id: 'rip-out', h: 'Si tu es emporté', lines: [
        ['Reste calme', 'Ne lutte pas contre le courant : nager contre lui t’épuiserait.'],
        ['Garde ta planche', 'Elle flotte, comme ton bodyboard. Ne tente pas de rejoindre la plage à la nage sans elle.'],
        ['Lève un bras et appelle', 'Pour être vu.'],
        ['Sors par le côté', 'Si tu as pied, marche plutôt que de nager. Sinon, nage en parallèle de la plage jusqu’à être sorti du courant, puis rejoins le bord.']
      ], src: [SRC.met, SRC.ffs] }
    ];
  }

  function wavesStatic(level, s, c) {
    const blocks = [], zones = Array.isArray(s && s.zones) ? s.zones : [];
    const danger = cleanDanger(s || {});
    const tag = unverified(s) ? ' (texte du carnet Ocean Buddy, non vérifié)' : '';
    if (level === 'debutant') {
      const calm = zones.filter(z => z && z.l === 'debutant' && z.n);
      blocks.push({ h: 'Lire la mer avant d’entrer', lines: [
        'La hauteur dit la taille des vagues. La période, en secondes entre deux vagues, dit leur force : plus elle est longue, plus la vague pousse, même à hauteur égale.',
        'Cette hauteur est une valeur de modèle au large. Sur la plage, la vague peut être plus petite ou plus grosse selon les fonds et la marée.',
        'Offshore : le vent souffle de la terre vers la mer. Onshore : de la mer vers la terre. Regarde un drapeau, une fumée ou les rides sur l’eau.',
        'Le plus simple pour débuter : peu de vent, une houle de moins d’un mètre, une période courte ou moyenne. Ce sont des repères indicatifs, pas des seuils officiels.'
      ] });
      /* « Repérer une baïne ou un courant » et « Si tu es emporté » : toujours visibles hors du repli (ripSafety). */
      blocks.push({ h: 'Où te mettre à l’eau', lines: [
        'Entre dans une zone surveillée, près du poste de secours, et demande au sauveteur où l’eau est la plus sûre aujourd’hui.',
        'Choisis un endroit où les vagues cassent de la même façon sur toute la ligne, pas dans le chenal calme.',
        'Tant que tu apprends, reste là où tu as pied. Ne va jamais seul à l’eau.'
      ].concat(calm.slice(0, 2).map(z => `Zone indiquée pour débuter dans le catalogue : ${z.n}${z.d ? ` (${z.d})` : ''}.`)), src: [SRC.sports] });
      blocks.push({ h: 'Zones surveillées et drapeaux', lines: [
        'Le surf et le bodyboard sont souvent cantonnés à une zone séparée des baigneurs, marquée par des drapeaux. Lis le panneau au poste.',
        'Le surf se pratique dans une zone repérée par un drapeau à damier noir et blanc ; la zone de baignade surveillée est marquée par des drapeaux rayés jaune et rouge. Reste hors de la zone de baignade.',
        'En France, le drapeau vert dit que la baignade est surveillée sans danger apparent, le jaune qu’elle est surveillée avec un danger limité ou marqué, le rouge qu’elle est interdite. Les règles changent selon le pays et le lieu.',
        'Si le drapeau est jaune ou rouge, demande au poste ce qui est permis pour ta pratique.'
      ], src: [SRC.sports, SRC.ffs] });
    } else if (level === 'intermediaire') {
      const own = zones.filter(z => z && z.n && ZONE_RANK[z.l] != null && ZONE_RANK[z.l] <= 1);
      blocks.push({ h: 'Choisir ta fenêtre', lines: [
        'Croise marée et vent : note l’heure où le vent est le plus faible, souvent tôt le matin, et la marée où le banc travaille le mieux.',
        'Le vent monte souvent l’après-midi. Une bonne fenêtre peut se fermer en une heure.',
        'Prends les heures de pleine et de basse mer dans l’annuaire de marées local : le modèle de l’app ne les donne pas de façon fiable près des côtes.'
      ] });
      if (c.dirTxt) blocks.push({ h: 'Orientation de la houle', lines: [
        c.dirToday ? `Aujourd’hui, la houle arrive ${c.dirTxt} (valeur du modèle, au large).` : `En ${c.mon}, la houle arrive surtout ${c.dirTxt} (moyenne de plusieurs années).`,
        'Compare avec l’orientation de la plage : face à la houle, elle arrive de plein fouet ; à l’abri d’un cap ou d’une digue, elle est réduite.'
      ] });
      blocks.push({ h: 'Période et puissance', lines: [
        '8 s ou moins : mer du vent, vagues courtes et peu puissantes.',
        'De 9 à 11 s : houle correcte, de la puissance sans surprise.',
        '12 s et plus : houle de fond, vagues plus puissantes, séries espacées. Prévois plus de rame.',
        'Ces seuils sont des repères indicatifs, sans valeur officielle : le fond et la marée changent la vague.'
      ] });
      blocks.push({ h: 'Les priorités au pic', lines: [
        'Une vague, un surfeur : la priorité va à celui qui est le plus à l’intérieur du déferlement, côté creux.',
        'Ne pars jamais sur une vague s’il y a quelqu’un devant toi, en particulier quelqu’un déjà debout.',
        'Pour ramer au large, contourne la zone de déferlement, par le côté du pic.',
        'Annonce-toi à voix haute. Si tu tombes, garde ta planche près de toi.',
        'Même prioritaire, évite tout danger, et surfe toujours avec un leash en bon état.'
      ], src: [SRC.ffs] });
      blocks.push({ h: 'Choisir ta planche', lines: [
        'Vagues petites ou molles : plus de volume et plus de longueur pour accrocher les vagues tôt.',
        'Vagues creuses et puissantes : une planche plus fine et un peu plus longue aide à ramer tôt et à tenir la ligne.',
        'En cas de doute, demande au shop du coin : il connaît les bancs du moment.'
      ] });
      if (own.length) blocks.push({ h: 'Les pics du catalogue pour toi', lines: own.slice(0, 3).map(z => `${z.n}${z.d ? ` : ${z.d}` : ''}${z.l === 'debutant' ? ' (adapté aux débutants)' : ' (niveau intermédiaire)'}.`) });
    } else {
      blocks.push({ h: 'Lecture fine', lines: [
        'Période longue : la houle ressent le fond plus tôt, elle casse plus au large et plus fort. Compte les séries pour repérer les accalmies.',
        'La direction ne se lit pas qu’en secteur : un écart de 20° peut faire passer un banc de bon à fermé. Compare avec l’exposition réelle du pic.',
        'Le vent change la lecture : un offshore retient la vague, un onshore la fait casser plus tôt.'
      ] });
      blocks.push({ h: 'Marée et bancs', lines: [
        'Un coefficient élevé veut dire plus d’amplitude, donc plus de courant et des bancs qui bougent. Prends-le dans l’annuaire de marées local.',
        'Après chaque coup de mer, les bancs de sable se déplacent. Regarde la plage à marée basse pour repérer les chenaux avant de ramer.'
      ] });
      if (danger.length) blocks.push({ h: 'Dangers propres au spot', lines: danger.slice(0, 3).map(d => `${d}${tag}`) });
      const peak = zones.filter(z => z && z.l === 'expert' && z.n);
      if (peak.length) blocks.push({ h: 'Pics exigeants du catalogue', lines: peak.slice(0, 2).map(z => `${z.n}${z.d ? ` : ${z.d}` : ''}.`) });
      blocks.push({ h: 'Limites et retour au bord', lines: [
        'Fixe tes limites avant d’entrer : taille de vague, durée, heure de retour.',
        'La fatigue arrive vite, surtout en eau froide. Rentre avant d’en avoir besoin.',
        'Quand la marée tourne, les courants et les bancs changent. Prévois de sortir avant le renversement.',
        'Ne surfe pas seul quand ça devient gros.'
      ] });
    }
    return blocks;
  }

  /* Vent seul (kite, windsurf) et plan d’eau (baignade, paddle, kayak, snorkeling) : un seul bloc, sans découpage par niveau. */
  function windOnly(kind, level, c) {
    const { w, side, fmt, tide, U } = c, lines = [];
    const wb = windBand(w);
    if (w != null) {
      if (kind === 'wind') {
        lines.push([`Vent de ${U.wind(w)}.`, wb === 'faible' ? 'Trop faible pour tracter une aile ou une voile.' : wb === 'modere' ? 'Vent modéré : suffisant pour les grandes voiles et les grandes ailes, sans excès.' : wb === 'soutenu' ? 'Vent soutenu : choisis une voile ou une aile plus petite.' : 'Vent fort : seuls les pratiquants expérimentés sortent, avec du matériel adapté.']);
      } else {
        lines.push([`Vent de ${U.wind(w)}.`, wb === 'faible' ? 'Vent faible : la surface reste lisse.' : wb === 'modere' ? 'Vent modéré : un peu de clapot, surtout au large.' : wb === 'soutenu' ? 'Vent soutenu : le clapot grossit et fatigue vite.' : 'Vent fort : mer hachée, reste à terre.']);
      }
      if (w >= 10 && side === 'offshore') lines.push('Le vent vient de la terre : il te pousse vers le large et la mer paraît calme près du bord. Reste près du bord et préviens quelqu’un.');
      else if (w >= 10 && side === 'onshore') lines.push('Le vent vient du large : il te ramène vers la plage, mais le clapot se lève vite.');
      else if (w >= 10 && side == null) lines.push('Le sens du vent par rapport à la plage n’est pas connu pour ce spot. Regarde les drapeaux et les rides sur l’eau avant de partir.');
    }
    if (c.t != null && c.suit) lines.push(`Eau à ${U.temp(c.t)} : prévois une combinaison ${c.suit}.`);
    if (kind === 'water' && c.t != null && c.t < 20 && !c.suit) lines.push(`Eau à ${U.temp(c.t)} : l’eau fraîche épuise plus vite qu’on ne le croit. Sors dès que tu as froid.`);
    if (tide) lines.push(tide === 'Descendante' ? 'Marée descendante : l’eau qui repart crée des courants vers le large, surtout dans les chenaux.' : 'Marée montante : l’eau avance vers la plage, les courants sont en général moins marqués.');
    lines.push(level === 'debutant' ? 'Entre dans une zone surveillée et demande conseil au poste de secours ou à l’école.' : level === 'expert' ? 'Prévois ton retour avant de partir et ne sors pas seul.' : 'Repère où tu pourras sortir de l’eau si le vent tombe ou tourne, et préviens un proche.');
    if (w != null) lines.push(`Les seuils de vent (${U.thr()}) sont des repères indicatifs, pas des limites officielles.`);
    return [{ h: 'Lire les conditions du jour', lines }];
  }

  /* ctx : { act, inland, level, spot, live, clim (fiche climat du spot), m (mois 0-11), monthName, fmt, suit }
     Renvoie null quand le sport garde son texte actuel (plongée) ou qu’il n’y a rien d’utile à dire. */
  function coach(ctx) {
    const kind = coachKind(ctx.act, !!ctx.inland);
    if (!kind) return null;
    const lv = parseLive(ctx.live), s = ctx.spot || {}, fmt = ctx.fmt || defFmt;
    /* Unités d'affichage (lot 1) : ctx.units fournit les textes avec leur unité (« 13 km/h » ou « 7 kn »), les valeurs restent métriques ici. */
    const U = Object.assign({ wind: v => `${fmt(v, 0)} km/h`, length: v => `${fmt(v, 1)} m`, temp: v => `${fmt(v, 0)} °C`, thr: () => '10, 20, 30 km/h' }, ctx.units || {});
    const w = ctx.clim && ctx.clim.wave ? ctx.clim.wave : null, m = ctx.m;
    const tpNormal = w && w.tp && has(w.tp[m]) ? w.tp[m] : null;
    /* La période du jour passe avant la normale du mois, qui reste le repli (et reste annoncée comme telle). */
    const tpToday = lv.periodS != null && lv.periodS > 0 && lv.periodS < 30;
    const tp = tpToday ? lv.periodS : tpNormal;
    const p90 = w && w.p90 && has(w.p90[m]) ? w.p90[m] : null;
    const di = w && w.dir && has(w.dir[m]) ? w.dir[m] : null;
    const dirLive = lv.swellDirDeg != null && lv.swellDirDeg >= 0 && lv.swellDirDeg <= 360 ? Math.round(lv.swellDirDeg / 45) % 8 : null;
    const c = {
      h: lv.swellM, w: lv.windKmh, t: lv.tempC, tide: ctx.inland ? null : lv.tide, side: windSide(lv.windDir, s.wind), suit: ctx.suit || null,
      tp, tpToday, tpBand: periodBand(tp), p90, dirToday: dirLive != null, dirTxt: dirLive != null ? DIR_FROM[dirLive] : di == null ? null : DIR_FROM[di], mon: ctx.monthName || '', fmt, U
    };
    const sel = COACH_LEVELS.includes(ctx.level) ? ctx.level : null;
    if (kind !== 'wave') return { kind, selected: sel, levels: [{ id: 'all', title: 'Lire les conditions du jour', blocks: windOnly(kind, sel, c) }] };
    const levels = COACH_LEVELS.map(id => {
      const blocks = [];
      const today = wavesToday(id, c);
      if (today.length) blocks.push({ h: lv.windKmh != null || lv.swellM != null || lv.periodS != null || lv.tempC != null || lv.tide ? 'Aujourd’hui ici' : 'Ce mois-ci ici', lines: today });
      return { id, title: COACH_TITLE[id], blocks: blocks.concat(wavesStatic(id, s, c)) };
    });
    const warn = sel === 'debutant' && s.level === 'expert' ? 'Ce spot est classé expert dans le catalogue. Pour débuter, regarde depuis la plage ou choisis un spot plus doux.' : null;
    return { kind, selected: sel, warn, levels };
  }

  const coachApi = { coach, coachKind, ripSafety, parseLive, windSide, windBand, swellBand, periodBand, COACH_LEVELS };

  /* Lots de données des fiches (scripts/build-spot-shards.cjs) : rend la fonction « spot -> nom de son lot » d’après le
     sommaire (assets/data/lots/index.js). Un pays tient dans un seul lot (sommaire.pays, par le champ country du
     catalogue), sauf les plus gros, recoupés : leurs spots sont alors listés lot par lot (sommaire.spots).
     Rend null pour un spot hors lot (spot personnel, pays inconnu) : l’app charge alors les fichiers complets. */
  function lotResolver(index) {
    const own = (o, k) => !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
    const byId = Object.create(null), pays = (index && index.pays) || {};
    for (const [lot, ids] of Object.entries((index && index.spots) || {})) for (const id of String(ids).split(' ')) if (id) byId[id] = lot;
    return spot => (spot && typeof spot.id === 'string' && (byId[spot.id] || (own(pays, spot.country) ? pays[spot.country] : null))) || null;
  }

  const api = Object.assign({},coachApi,{ clamp, ramp, blend, month, score, level, year, yearFor, hasHand, handFor, best, topMonths, ranges, LEVELS, SEASON, WIND_SEEN, CRITERIA, lite, matches, sunTimes, SECTOR_DEG, DIR_FROM, WATER_ACTS, SUIT_ACTS, wetsuit, FEW_OBS, fewObs, periodText, decodeEntities, marineSpot, seasonsDisagree, lotResolver });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SpotDataModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
