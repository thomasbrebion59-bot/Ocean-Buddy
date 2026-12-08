/* Fiche de spot v2, onglets Préparer et Nature (lot C, 19 nov. 2026). Demande du fondateur : moins chargé, des titres
   simples en casse de phrase, plus de sur-titres en capitales, de numéros de section ni de cartes dans des cartes ; chaque
   fait garde sa source visible ; la note de l’utilisateur n’est jamais perdue. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read, fnSource, appSource } = require('./src-extract.cjs');
const css = read('fiche.css'), app = appSource(), guide = read('spot-guide.js'), data = read('spot-data.js');
const field = read('field-guide.js'), notebook = read('spot-notebook.js'), replis = read('replis.js');
const section = (name, next) => css.slice(css.indexOf('ONGLET ' + name), css.indexOf('fin de la section ' + next));
const prep = section('PRÉPARER', 'Préparer'), nature = section('NATURE', 'Nature');
const tabGroups = cat => {
  const src = replis.slice(replis.indexOf('const TAB_GROUPS = {'), replis.indexOf('const tabOf = '));
  const m = new RegExp(cat + ': \\[([\\s\\S]*?)\\n    \\]').exec(src);
  return [...m[1].matchAll(/\{ id: '(\w+)', title: '([^']+)', sub: '([^']+)', members: \[([^\]]+)\][^}]*\}/g)].map(x => ({ id: x[1], members: x[4] }));
};

/* 29 nov. 2026 (maquette « préparer ») : Dans ton sac, Coût sur place, Y aller, Sur place (Dormir, Manger, École,
   Location), Dans les environs ; puis, repliés, la préparation de la sortie (étapes, zones, carnet) et Autour. Le bloc
   pratique a quitté Le coin pour Préparer : aucun doublon entre les deux pages. */
test('Préparer : sections à titre simple, dans l’ordre de la maquette du 29 nov. ; « Sur place » réunit dormir, manger, école et location', () => {
  assert.match(data, /host\.innerHTML = `<h3 class="fx-title">Y aller<\/h3>/);
  assert.match(fnSource(guide, 'practicalHTML'), /<h3 class="fx-title">Sur place<\/h3>/);
  assert.match(fnSource(guide, 'costHTML'), /<h3 class="gl-cost-k">Coût sur place<\/h3>/);
  assert.match(field, /<h3 class="fx-title" id="fieldSacTitle">Dans ton sac<\/h3>/);
  assert.doesNotMatch(guide, /function sleepHTML/, 'plus de bloc « Dormir » en double dans Préparer');
  assert.doesNotMatch(fnSource(guide, 'liveHTML'), /practicalHTML|Dormir, manger, louer/, 'Le coin ne double plus « Sur place »');
  assert.match(css, /\.ocean-v2 #detail \.dcat\[data-cat="activites"\]>\.field-local\{display:none\}/, '« Matériel et cours » ne double plus les écoles et locations');
  assert.match(fnSource(guide, 'aroundHTML'), /<h3 class="fx-title">Autour<\/h3>/);
  assert.match(field, /<h3 class="fx-title">Matériel et cours<\/h3>/);
  assert.match(field, /<h3 class="fx-title">Avant de partir<\/h3>/);
  assert.match(notebook, /<h3 class="fx-title">Ton carnet<\/h3>/);
  /* L’ordre vient du CSS (les modules gardent leurs nœuds et leurs id). */
  /* La règle qui compte est la dernière de la feuille (section du 29 nov.). */
  const order = id => +[...css.matchAll(new RegExp('\\[data-cat="activites"\\]>' + id.replace(/[.#]/g, m => '\\' + m) + '\\{order:(\\d+)\\}', 'g'))].pop()[1];
  /* Revue du 30 nov. : « Dans les environs » rejoint les replis, après « Autour ». */
  const seq = ['#fieldSac', '#guideCost', '#dGo', '#guidePrep', '#guideAround', '#fieldNearbyBlock'].map(order);
  assert.deepEqual(seq, [...seq].sort((a, b) => a - b), 'Dans ton sac, Coût, Y aller, Sur place, Autour, Dans les environs');
  assert.match(prep, /\.field-checklist>\.field-check\{order:2\}[\s\S]*#dGuide>\.field-notebook\{order:4\}/, 'la liste, puis le carnet');
});

test('Préparer, Dans ton sac : seulement les objets que l’app conseille déjà, cochés et gardés par spot sur l’appareil', () => {
  const tm = read('trip-model.js');
  /* Les objets viennent de la case matériel d’un voyage (EQUIPMENT) et de « gourde et protection solaire ». */
  assert.match(tm, /surf:'Préparer planche, leash et combinaison'/);
  assert.match(field, /surf:\['planche','leash','combinaison'\]/);
  assert.match(tm, /'Emporter gourde et protection solaire'/);
  assert.match(field, /const SAC_ALL=\['gourde','creme'\];/);
  assert.match(field, /const sacKey='oceanbuddy_sac_v1';/);
  assert.match(field, /try\{localStorage\.setItem\(sacKey,JSON\.stringify\(sacDone\)\);\}catch\(_\)\{\}/);
  assert.match(field, /aria-pressed="\$\{done\.has\(k\)\}"/);
  /* Peinture d’un objet seulement une fois livrée : aucune requête vers une image absente. */
  assert.match(field, /const SAC_ART_READY=\['planche','leash'/);
  for (const k of ['planche','leash','combinaison','bodyboard','palmes','plongee','masque','tuba','paddle','pagaie','gilet','kayak','maillot','serviette','aile','lignes','securite','greement','gourde','creme']) assert.ok(require('node:fs').existsSync(`assets/fiche/sac/${k}.webp`), k);
});

test('Préparer : plus de sur-titres en capitales, de numéros de chapitre, de schéma radar ni de jauge de classement', () => {
  for (const src of [fnSource(guide, 'aroundHTML'), fnSource(guide, 'practicalHTML')]) {
    assert.doesNotMatch(src, /guide-chapter-number|guide-chapter-label/);
    assert.doesNotMatch(src, />[A-ZÀÉÈ’ ]{6,}</, 'aucun texte tout en capitales');
  }
  assert.doesNotMatch(guide, /function radar\(|function gauge\(|data-around-toggle/);
  assert.doesNotMatch(data, /<p class="sd-kicker">\$\{icon\(I\.plane\)\}Y aller/);
  assert.doesNotMatch(field, /TON POINT DE DÉPART|<span class="field-eyebrow">SUR PLACE/);
  assert.doesNotMatch(notebook, /TON CARNET/);
  assert.match(field, /<h4 class="fx-title fx-title-s">Dans les environs<\/h4>/, '« Dans les environs » sans sur-titre');
});

test('Préparer : chaque fait garde sa source à côté (aéroports, lieux autour, nuit la moins chère)', () => {
  /* La source des aéroports suit le lien de vol, avant le détail du pays replié. */
  const goTpl = data.slice(data.indexOf('<h3 class="fx-title">Y aller</h3>'), data.indexOf('</div>`;', data.indexOf('<h3 class="fx-title">Y aller</h3>')));
  assert.ok(goTpl.indexOf('OurAirports') > goTpl.indexOf('sd-go-list') && goTpl.indexOf('OurAirports') < goTpl.indexOf('<div class="sd-facts">'));
  /* Chaque aéroport ouvre la recherche de vols vers son code (29 nov.). */
  assert.match(data, /href="https:\/\/www\.google\.com\/travel\/flights\?q=\$\{encodeURIComponent\('Flights to ' \+ p\[0\]\)\}"/);
  assert.match(fnSource(guide, 'aroundHTML'), /Lieux sélectionnés par Ocean Buddy et situés grâce aux coordonnées de Wikipédia/);
  assert.match(fnSource(guide, 'aroundHTML'), /wikiUrl\(lang,x\.title\)/, 'chaque lieu garde son lien Wikipédia');
  assert.match(fnSource(guide, 'practicalHTML'), /Recherches publiques, sans lien sponsorisé/);
  /* Aucune fourchette de nuit sans source en grand chiffre : le bloc pratique ne montre que l’indice sourcé et des liens. */
  assert.doesNotMatch(fnSource(guide, 'practicalHTML'), /M\.euros\(|La nuit, dès/, 'pas de prix de nuit dans « Dormir, manger, louer »');
});

test('Préparer : Dans ton sac, Coût, Y aller et Sur place restent en vue ; le reste est replié, sans perdre de consigne de sécurité', () => {
  /* Revue du 30 nov. 2026 : la page était plus longue qu’avant le chantier (Varkala 2 078 puis 2 392 px). « Avant de partir »,
     « Ton carnet » et « Dans les environs » s’ouvrent d’un toucher. Le numéro d’urgence reste écrit en entier dans la
     page Sécurité ; la tête de « Avant de partir » le nomme ; une liste qui porte une consigne de sécurité sourcée (gilet
     de flottabilité) reste ouverte. */
  const g = tabGroups('activites');
  assert.deepEqual(g.map(x => x.id), ['adresses', 'partir', 'carnet', 'zones', 'autour', 'environs', 'depart', 'surplace']);
  const folded = g.map(x => x.members).join(' ');
  for (const s of ['fieldSac', 'guideCost', 'sd-airports', 'guidePrep\''])
    assert.ok(!folded.includes(s), 'jamais replié : ' + s);
  assert.match(replis, /\{ id: 'partir', title: 'Avant de partir', sub: 'Prévenir un proche, numéro d’urgence', members: \['\.field-preparation>#dSports', '#dGuide>\.field-checklist'\], always: tab => !!tab\.querySelector\('#dGuide \.field-check\[data-safety\]'\) \}/);
  assert.match(field, /<label class="field-check"\$\{item\.sourceRef===VEST\.sourceRef\?' data-safety':''\}>/);
  /* La note de l’utilisateur garde son champ, sa clé et sa limite. */
  assert.match(notebook, /<textarea id="spotPersonalNote" data-note-spot="\$\{s\.id\}" maxlength="\$\{M\.NOTE_LIMIT\}"/);
});

test('Nature : les deux chiffres en relevés de la fiche, « Quand les voir », plus de sur-titre « Observé ici »', () => {
  assert.match(data, /<div class="sd-stats nx-stats"><div class="nx-stat"><b class="fx-num">\$\{num\(w\.n\)\}<\/b>/);
  assert.match(data, /<h4 class="fx-title fx-title-s">Quand les voir \?<\/h4>/);
  assert.doesNotMatch(data, /sd-kicker">\$\{icon\(I\.eye\)\}Observé ici/);
  assert.match(nature, /\.nx-stats>\.nx-stat\{[^}]*background:none/, 'plus de tuiles sombres');
  /* Les sources restent visibles sous leur repli. */
  const g = tabGroups('faune');
  /* 29 nov. : « Qui vit ici », les photos des espèces observées, se voit d’emblée ; chiffres et mois d’un toucher. */
  assert.deepEqual(g.map(x => x.id), ['chiffres', 'typiques']);
  assert.match(data, /<h3 class="fx-title">Qui vit ici<\/h3>/);
  /* Une période sous le nom seulement si les relevés mensuels suffisent : jamais sur quelques photos. */
  assert.match(data, /if \(!Array\.isArray\(o\.h\) \|\| !o\.h\.some\(v => v > 0\) \|\| M\.fewObs\(o\.c\)\) return '';/);
  const folded = g.map(x => x.members).join(' ');
  assert.ok(!folded.includes('sd-src') && !folded.includes('bio-note') && !folded.includes('bio-warn'));
  assert.match(data, /Photos sous licence libre, crédits sur chaque image\./);
});

test('Nature, Préserver : un pictogramme et deux ou trois mots par geste ; le geste entier, son explication et « Je l’ai fait » d’un toucher', () => {
  const ctx = { PRESERVE: { z1: { e: 'La dune tient la plage.', g: [['Passe par les accès', 'Pourquoi.'], ['Remporte tes mégots', 'Pourquoi.']] } }, SPOT_ZONE: { s1: 'z1' }, ecoHas: k => k === 'z:z1:1', uic: () => '<svg></svg>', PRES_SHORT: {} };
  vm.createContext(ctx);
  vm.runInContext(fnSource(app, 'presGeste') + fnSource(app, 'renderPreserve'), ctx);
  const h = ctx.renderPreserve({ id: 's1' });
  assert.match(h, /<h3 class="fx-title">Préserver<\/h3><ul class="pres-l pres-tiles" style="--n:2"><li class="pres-g"><button type="button" class="pres-tile" aria-expanded="false"/);
  assert.equal((h.match(/<li class="pres-g">/g) || []).length, 2);
  assert.doesNotMatch(h, /pres-n|pres-lab|Ce que tu peux faire ici/);
  /* Sans mots courts pour la zone, la tuile garde le titre entier du geste (rien d’inventé). */
  assert.match(h, /<span class="pres-k">Passe par les accès<\/span>/);
  assert.match(h, /<b>Passe par les accès<\/b><p class="fx-note">Pourquoi\.<\/p>/);
  assert.match(h, /Je l'ai fait<span class="nx-xp">\+15 XP<\/span><\/button>/);
  assert.match(h, /class="pres-do fx-pill done"[^>]*disabled>✓ Fait ici/, 'un geste déjà fait reste coché');
  assert.match(h, /<p class="fx-text nx-pres-e">La dune tient la plage\.<\/p><button type="button" class="fx-more pres-more" data-fx-reveal="#presBlock">Pourquoi ces gestes \?<\/button>/);
  /* Chaque zone a autant de mots courts que de gestes, et chaque pictogramme existe. */
  const P = JSON.parse(/var PRESERVE=(\{.*?\});\n/.exec(app)[1]);
  const S = new Function('return ' + /var PRES_SHORT=(\{[\s\S]*?\n\});/.exec(app)[1])();
  for (const z in P) {
    assert.equal(S[z]?.length, P[z].g.length, z);
    for (const [, pic] of S[z]) assert.ok(require('fs').existsSync(require('path').join(__dirname, '..', 'assets/pictos/pictos', pic + '.webp')), pic);
    /* Revue du 30 nov. : deux gestes d’une même zone n’ont jamais le même pictogramme. */
    assert.equal(new Set(S[z].map(x => x[1])).size, S[z].length, 'pictogrammes distincts : ' + z);
  }
  assert.equal(S.aus_nz[1][0], 'Ne touche pas les dragons de mer', 'le libellé court garde son verbe');
  /* Tuile fermée : VoiceOver lit le geste entier. */
  assert.match(h, /class="pres-tile" aria-expanded="false" aria-controls="presTx0" aria-label="Passe par les accès">/);
});

test('Nature, espèces typiques (29 nov., suite) : cartes à toucher, texte jamais retiré pour VoiceOver ; avec des relevés, « À connaître » reste en vue au-dessus du repli', () => {
  /* Chaque carte s’ouvre d’un toucher ou au clavier. */
  assert.match(fnSource(app, 'bioCard'), /role="button" tabindex="0" aria-expanded="false"/);
  assert.doesNotMatch(app, /class="bio-hero"/, '30 nov. : plus d’espèce mise en avant en grand');
  assert.match(fnSource(app, 'bioCardToggle'), /c\.setAttribute\('aria-expanded',String\(open\)\); c\.classList\.toggle\('is-open',open\);/);
  /* Fermée : le nom savant et la phrase (30 nov. : d’un toucher) sont masqués visuellement, jamais display:none. */
  assert.match(css, /#dFaune :is\(\.bio-hero,\.bio-c\):not\(\.is-open\) \.bio-sci\{position:absolute;width:1px;height:1px;[^}]*clip:rect\(0 0 0 0\)/);
  assert.match(css, /#dFaune :is\(\.bio-hero,\.bio-c\):not\(\.is-open\) \.bio-t\{position:absolute;width:1px;height:1px;[^}]*clip:rect\(0 0 0 0\)/);
  assert.doesNotMatch(css, /#dFaune[^{]*\.bio-(sci|t)\{[^}]*display:none/);
  /* Le nom de la zone se replie avec les espèces typiques ; l’avertissement, jamais. */
  const typ = tabGroups('faune').find(g => g.id === 'typiques');
  assert.match(typ.members, /'#dFaune>\.bio-head'/);
  assert.doesNotMatch(typ.members, /bio-warn|bio-sec/);
  const ord = sel => +new RegExp('\\.sd-has-wild #dFaune>' + sel.replace(/[.]/g, '\\.') + '\\{order:(\\d+)').exec(css)[1];
  assert.ok(ord('.bio-warn') < ord('.obf-head') && ord('.obf-head') < ord('.bio-head'), 'À connaître, puis le repli, puis la zone');
});

test('Préparer et Nature : les nouveaux textes sont traduits en anglais et en espagnol', () => {
  const src = new Set(JSON.parse(read('locales/source/fr.json')));
  const keys = ['Y aller', 'Autour', 'Matériel et cours', 'Ton carnet', 'Ton point de départ', 'Même activité, dans un rayon de 200 km',
    'Chercher un vol vers', 'Je l\'ai fait', 'Préserver', 'Qui vit ici', 'Dans ton sac', 'Coût sur place', 'Sur place', 'Quand les voir ?', 'Voir le détail des étapes', 'Pourquoi ces gestes ?', 'Sources et précisions'];
  for (const l of ['en', 'es']) {
    const tr = JSON.parse(read(`locales/translations/${l}.json`));
    for (const k of keys) {
      assert.ok(src.has(k), 'clé extraite : ' + k);
      assert.ok(typeof tr[k] === 'string' && tr[k].trim() && (l === 'es' || tr[k] !== k), l + ' : ' + k);
    }
  }
});

test('Préparer : la carte du secteur reste dans « Le spot », même après plusieurs fiches ouvertes', () => {
  const exp = read('spot-experience.js'), fn = fnSource(exp, 'updateAreaMap');
  assert.doesNotMatch(fn, /around\.after\(panel\)/, 'elle ne suit plus « Autour », rangé dans Préparer');
  assert.match(fn, /const infos=\$\('#detail \.dcat\[data-cat="infos"\]'\);if\(infos&&panel\.parentNode!==infos\)infos\.append\(panel\);/);
  /* Préparer : le choix de l’activité vient sous le titre « Avant de partir », en pastilles. */
  assert.match(prep, /\.field-checklist\{display:contents\}/);
  assert.match(prep, /\.field-checklist>\.field-list-head\{order:0\}[\s\S]*>#dSports\{order:1\}[\s\S]*\.field-checklist>\.field-check\{order:2\}/);
});

/* Retours de relecture du lot C (19 nov.). */
test('Préparer et Nature : les phrases des blocs gardent la taille de note de la fiche malgré « .block p » (15 px imposés)', () => {
  assert.match(prep, /\.block p\.field-level-note\{font-size:var\(--fiche-note\)!important;line-height:1\.4!important\}/, 'point de départ');
  assert.match(nature, /\.block p\.bio-t\{font-size:var\(--fiche-note\)!important;line-height:1\.4!important\}/, 'phrase de l’espèce mise en avant');
});

test('Nature : espèces typiques en une bande de cartes (rien d’écrit sur la photo), pastille et nom savant à la taille d’une note', () => {
  const fn = fnSource(app, 'renderFaune');
  assert.doesNotMatch(fn, /bio-cap/, 'plus de nom posé sur la photo');
  /* Revue du 30 nov. : faune puis flore et fonds dans une seule bande à faire glisser (Nature à Annecy était passée de
     976 à 1 913 px). */
  assert.match(fn, /var typ=faune\.concat\(flore\);/);
  assert.match(css, /#dFaune #bioObserve>\.bio-grid:not\(\.one\)\{display:grid;grid-auto-flow:column;[^}]*overflow-x:auto/);
  assert.match(nature, /:is\(\.bio-hero,\.bio-c\) \.bio-sci\{[^}]*var\(--fiche-note\)/);
  assert.match(nature, /\.bio-badge\{[^}]*font:600 var\(--fiche-note\)/);
});

test('Préparer, Dormir : toutes les recherches et « Comparer » sont visibles, sans rangée à faire glisser', () => {
  const rule = /#detail \.px-search>\.px-pills\{([^}]*)\}/.exec(prep)[1];
  assert.match(rule, /flex-wrap:wrap/);
  assert.doesNotMatch(rule, /nowrap|overflow-x/);
  assert.match(fnSource(guide, 'practicalHTML'), /OceanNotebook\?\.button\(s\.id\)/, 'le bouton Comparer reste dans Dormir, manger, louer');
});

test('Préparer et Nature : les zones à toucher font au moins 44 px', () => {
  assert.match(prep, /\.px-place-links a\{[^}]*min-height:44px/);
  assert.match(prep, /\.field-check-go\{[^}]*min-height:44px/);
  /* « Je l’ai fait » : pastille de 36 px, zone à toucher agrandie de 4 px en haut et en bas. */
  assert.match(nature, /\.pres-do\{position:relative;[^}]*min-height:36px/);
  assert.match(nature, /\.pres-do::after\{content:"";position:absolute;inset:-4px 0\}/);
});

test('Nature : les noms d’espèces à trait d’union sont traduits (« Poisson-lune » restait en français)', () => {
  const src = new Set(JSON.parse(read('locales/source/fr.json')));
  const line = app.split('\n').find(l => l.startsWith('var BIOZONE='));
  const BZ = JSON.parse(line.slice('var BIOZONE='.length).replace(/;\s*$/, ''));
  const names = new Set(Object.values(BZ).flatMap(z => z.sp.map(sp => sp[0])));
  for (const l of ['en', 'es']) {
    const tr = JSON.parse(read(`locales/translations/${l}.json`));
    for (const n of names) {
      assert.ok(src.has(n), 'clé extraite : ' + n);
      assert.ok(typeof tr[n] === 'string' && tr[n].trim(), l + ' : ' + n);
    }
  }
  assert.equal(JSON.parse(read('locales/translations/es.json'))['Poisson-lune'], 'Pez luna');
});
