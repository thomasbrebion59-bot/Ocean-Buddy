'use strict';
/* « Raconte ta session » : modèle pur (session-retour-model.js). Conception : CONCEPTION-AVIS-SPOTS.md § 1, § 3, § 6.3, § 6.5.
   Les retours de ce fichier sont des EXEMPLES de test, jamais servis par l'app. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../session-retour-model.js');
const A = require('../account-sync-model.js');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const NOW = new Date(2026, 11, 8, 10, 30).getTime();   // 8 déc. 2026, 10 h 30, heure locale
const seq = n => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255);
function exemple(over = {}) {
  return { v: 1, id: 'r_0123456789abcdef', date: '2026-12-08', moment: 'matin', activite: 'surf', niveau: 'intermediaire',
    choix: { taille: 'epaule', vent: 'leger', eau: 'fraiche', combi: '4/3', foule: 'monde', courant: 'leger' },
    note: 4, ressenti: 'cordes', points: ['vagues_propres'], alertes: ['courant_fort'], conseil: '', photos: 0, ...over };
}
function memoire(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m };
}

test('les questions suivent l’activité (§ 1.2)', () => {
  const ids = a => M.questionsPour(a).map(q => q.id);
  assert.deepEqual(ids('surf'), ['taille', 'vent', 'eau', 'combi', 'foule', 'courant']);
  assert.deepEqual(ids('plongee'), ['visibilite', 'vent', 'eau', 'combi', 'foule', 'courant']);
  assert.deepEqual(ids('snorkeling'), ['visibilite', 'vent', 'eau', 'foule', 'courant']);
  assert.deepEqual(ids('paddle'), ['surface', 'vent', 'eau', 'foule', 'courant']);
  assert.deepEqual(ids('kitesurf'), ['taille', 'vent', 'eau', 'combi', 'foule', 'courant']);
  assert.ok(M.pointsPour('surf').includes('vagues_propres'));
  assert.ok(!M.pointsPour('plongee').includes('vagues_propres'), 'pas de « vagues propres » en plongée');
  assert.ok(M.pointsPour('kitesurf').includes('vent_regulier'));
  for (const a of M.ACTIVITES) assert.deepEqual(M.alertesPour(a), M.ALERTES.map(x => x.id), 'toutes les alertes, toujours (prudence)');
});

test('mêmes listes fermées que le Worker (retours-synthese.js) quand il existe', async t => {
  const f = path.join(__dirname, '..', 'server/ob-api/src/retours-synthese.js');
  if (!fs.existsSync(f)) return t.skip('serveur des retours absent');
  const S = await import(f);
  for (const q of M.QUESTIONS) assert.deepEqual([...q.valeurs].sort(), [...S.CHOIX[q.id]].sort(), q.id);
  assert.deepEqual(M.POINTS.map(p => p.id).sort(), [...S.POINTS].sort());
  assert.deepEqual(M.ALERTES.map(p => p.id).sort(), [...S.ALERTES].sort());
  assert.deepEqual(M.NIVEAUX, S.NIVEAUX); assert.deepEqual(M.MOMENTS, S.MOMENTS); assert.deepEqual(M.RESSENTIS, S.RESSENTIS);
});

test('3 pastilles au plus par liste, seulement celles de l’activité', () => {
  let l = [];
  for (const id of ['vagues_propres', 'longues_vagues', 'plusieurs_pics', 'eau_claire']) l = M.bascule(l, id, M.pointsPour('surf'));
  assert.deepEqual(l, ['vagues_propres', 'longues_vagues', 'plusieurs_pics']);
  assert.deepEqual(M.bascule(l, 'longues_vagues', M.pointsPour('surf')), ['vagues_propres', 'plusieurs_pics'], 'deuxième appui : retiré');
  assert.deepEqual(M.bascule([], 'vagues_propres', M.pointsPour('plongee')), [], 'hors activité : refusé');
  const n = M.normaliser(exemple({ alertes: ['courant_fort', 'baine', 'rochers', 'oursins'], points: ['inconnu'] }));
  assert.equal(n.alertes.length, 3); assert.deepEqual(n.points, []);
  assert.deepEqual(M.valider(exemple({ alertes: ['courant_fort', 'baine', 'rochers', 'oursins'] }), NOW).erreurs, ['alertes']);
});

test('conseil : 140 caractères au plus, espaces et caractères de contrôle nettoyés, facultatif', () => {
  assert.equal(M.nettoyerConseil('  Le parking\n du nord\u0007  est gratuit. '), 'Le parking du nord est gratuit.');
  assert.ok(M.valider(exemple({ conseil: 'x'.repeat(140) }), NOW).ok);
  assert.deepEqual(M.valider(exemple({ conseil: 'x'.repeat(141) }), NOW).erreurs, ['conseil']);
  assert.ok(M.valider(exemple({ conseil: '' }), NOW).ok);
  assert.equal(M.versServeur(exemple({ conseil: '   ' }), { spot: 'hossegor' }).conseil, null);
});

test('dates : aujourd’hui, hier ou un autre jour des 30 derniers jours, jamais dans le futur ni d’heure exacte', () => {
  assert.equal(M.jour(NOW), '2026-12-08'); assert.equal(M.hier(NOW), '2026-12-07');
  assert.ok(M.jourValide('2026-11-08', NOW)); assert.ok(!M.jourValide('2026-11-07', NOW));
  assert.ok(!M.jourValide('2026-12-09', NOW)); assert.ok(!M.jourValide('2026-02-30', NOW));
  assert.equal(M.momentDe(new Date(2026, 11, 8, 7).getTime()), 'matin');
  assert.equal(M.momentDe(new Date(2026, 11, 8, 13).getTime()), 'midi');
  assert.equal(M.momentDe(new Date(2026, 11, 8, 18).getTime()), 'soir');
  const p = M.versServeur(exemple(), { spot: 'hossegor' });
  assert.equal(p.date, '2026-12-08'); assert.ok(!('ts' in p) && !('heure' in p));
});

test('écrans : on n’avance qu’avec les choix exigés ; écran 2 et écran 4 sans obligation', () => {
  const b = M.brouillon({ session: { spot: 'Hossegor', id: 'hossegor', act: 'surf', ts: NOW }, activites: ['surf'], niveau: null, now: NOW, id: 'r_0123456789abcdef' });
  assert.equal(b.date, '2026-12-08'); assert.equal(b.moment, 'matin'); assert.equal(b.activite, 'surf');
  assert.deepEqual(M.manquants(b, 1, NOW), ['niveau'], 'niveau à choisir s’il n’est pas connu');
  b.niveau = 'debutant';
  assert.deepEqual(M.manquants(b, 1, NOW), []);
  assert.deepEqual(M.manquants(b, 3, NOW), ['note', 'ressenti']);
  b.note = 3; b.ressenti = 'limite';
  assert.deepEqual(M.manquants(b, 4, NOW), []);
  assert.ok(M.valider(b, NOW).ok, 'aucune condition notée : valable (« Passe ce que tu ne sais pas »)');
  const vieux = M.brouillon({ session: { id: 'x', act: 'kayak', ts: NOW - 40 * 864e5 }, now: NOW, niveau: 'expert', id: 'r_0123456789abcdef' });
  assert.equal(vieux.date, '2026-12-08', 'session trop ancienne : date ramenée à aujourd’hui');
});

test('ancienne session sans retour : toujours lisible, « Raconter » pendant 30 jours seulement', () => {
  const ancienne = { spot: 'Hossegor', date: '3 déc.', act: 'surf', ts: NOW - 5 * 864e5, id: 'hossegor' };
  assert.equal(M.etatCarnet(ancienne, NOW), 'a_raconter');
  assert.equal(M.etatCarnet({ ...ancienne, ts: NOW - 31 * 864e5 }, NOW), null);
  assert.equal(M.etatCarnet({ spot: 'Vieux', date: '2 sept.' }, NOW), null, 'session d’avant les horodatages : rien à proposer, rien de cassé');
  assert.equal(M.etatCarnet({ ...ancienne, retour: exemple() }, NOW), 'prive');
  assert.equal(M.etatCarnet({ ...ancienne, retour: exemple({ partage: { etat: 'envoye', le: NOW } }) }, NOW), 'envoye');
  assert.equal(M.peutRaconter({ ...ancienne, retour: exemple() }, NOW), false, 'déjà racontée');
});

test('synchronisation par le compte existant : le retour voyage dans la session, sans photo', () => {
  const s = { spot: 'Hossegor', date: '8 déc.', act: 'surf', ts: NOW, id: 'hossegor', retour: M.normaliser(exemple({ photos: 2 })) };
  const vieille = { spot: 'Biarritz', date: '2 sept.', act: 'surf', ts: NOW - 90 * 864e5, id: 'biarritz' };
  const st = memoire({ oceanbuddy_v1: JSON.stringify({ xp: 40, favs: [], sessions: [s, vieille], level: 'intermediaire' }) });
  const items = A.collect(st);
  const k = Object.keys(items).filter(x => x.startsWith('session:'));
  assert.equal(k.length, 2);
  for (const key of k) assert.ok(A.validItem('session', key.slice(8), items[key]), 'élément accepté par le modèle du compte');
  const it = items[k.find(x => x.includes('hossegor'))];
  assert.deepEqual(it.retour.choix, s.retour.choix);
  assert.equal(it.retour.photos, 2, 'seulement le nombre de photos');
  assert.ok(!JSON.stringify(it).includes('data:image') && JSON.stringify(it).length < 2000, 'aucune image dans la sauvegarde');
  const autre = memoire();
  A.apply(autre, items);
  const back = JSON.parse(autre.getItem('oceanbuddy_v1')).sessions;
  assert.deepEqual(back.find(x => x.id === 'hossegor').retour, s.retour);
  assert.equal(back.find(x => x.id === 'biarritz').retour, undefined);
});

test('contrat § 6.3 : corps exact de POST /api/v1/retours, sans compte, sans heure, sans photo', () => {
  const p = M.versServeur(exemple({ conseil: 'Le parking du nord est gratuit avant 9 h.', photos: 3, partage: { etat: 'file', le: 1 } }), { spot: 'hossegor', signe: false });
  assert.deepEqual(Object.keys(p).sort(), [...M.CHAMPS_ENVOI].sort());
  assert.deepEqual(p, {
    id: 'r_0123456789abcdef', spot: 'hossegor', date: '2026-12-08', moment: 'matin', activite: 'surf', niveau: 'intermediaire',
    choix: { taille: 'epaule', vent: 'leger', eau: 'fraiche', combi: '4/3', foule: 'monde', courant: 'leger' },
    note: 4, ressenti: 'cordes', points: ['vagues_propres'], alertes: ['courant_fort'], signe: false,
    conseil: 'Le parking du nord est gratuit avant 9 h.', regles: M.REGLES_VERSION
  });
  assert.ok(Buffer.byteLength(JSON.stringify(p)) <= M.MAX.corps, '2 Ko au plus');
  assert.equal(M.versServeur(exemple(), { spot: 'x', signe: 'oui' }).signe, false, 'signer : seulement un vrai oui');
  const plongee = M.versServeur(exemple({ activite: 'plongee', choix: { taille: 'tete', visibilite: '10a20' } }), { spot: 'medes' });
  assert.deepEqual(plongee.choix, { visibilite: '10a20' }, 'question hors activité retirée');
});

test('identifiant donné par l’appareil : r_ et 16 caractères hexadécimaux (un renvoi ne crée pas de doublon)', () => {
  const id = M.nouvelId(seq);
  assert.match(id, /^r_[0-9a-f]{16}$/);
  assert.equal(id, M.nouvelId(seq));
  assert.ok(id.length >= 18 && id.length <= 34, 'longueur acceptée par la table retours');
  assert.deepEqual(M.valider(exemple({ id: 'r_court' }), NOW).erreurs, ['id']);
});

test('réponses du serveur : publié, en file, gardé privé ou refusé', () => {
  assert.deepEqual(M.lireReponse(201, { id: 'r_x', etat: 'visible', conseil: 'attente' }), { etat: 'envoye', conseil: 'attente' });
  assert.deepEqual(M.lireReponse(200, { id: 'r_x', etat: 'visible', conseil: 'aucun' }), { etat: 'envoye', conseil: 'aucun' }, 'renvoi du même id');
  assert.deepEqual(M.lireReponse(409, { error: 'deja_publie' }), { etat: 'refuse', raison: 'deja_publie' }, 'un autre retour existe pour ce jour');
  assert.equal(M.lireReponse(403, { error: 'profil_requis' }).raison, 'regles_requises');
  assert.equal(M.lireReponse(403, { error: 'age_requis' }).etat, 'prive');
  assert.equal(M.lireReponse(400, { error: 'pseudo_requis' }).raison, 'pseudo_requis');
  assert.equal(M.lireReponse(0, null).etat, 'file');
  assert.equal(M.lireReponse(502, null).etat, 'file');
  assert.equal(M.lireReponse(429, { error: 'rate_limited' }).etat, 'file');
  assert.deepEqual(M.lireReponse(503, { error: 'retours_fermes' }), { etat: 'prive', raison: 'retours_fermes' }, 'interrupteur coupé : le retour reste privé');
  assert.equal(M.lireReponse(403, { error: 'regles_requises' }).raison, 'regles_requises');
  assert.equal(M.lireReponse(422, { error: 'conseil_refuse', raison: 'lien' }).etat, 'prive');
  assert.equal(M.lireReponse(403, { error: 'compte_restreint' }).etat, 'refuse');
  assert.equal(M.lireReponse(400, { error: 'spot_inconnu' }).raison, 'spot_inconnu');
});

test('file hors ligne : 5 envois au plus, sans doublon', () => {
  let f = [];
  for (let i = 0; i < 7; i++) f = M.fileAjouter(f, { id: 'r_' + i, le: i });
  assert.deepEqual(f.map(x => x.id), ['r_2', 'r_3', 'r_4', 'r_5', 'r_6']);
  f = M.fileAjouter(f, { id: 'r_4', le: 9 });
  assert.equal(f.filter(x => x.id === 'r_4').length, 1);
  assert.deepEqual(M.fileRetirer(f, 'r_4').map(x => x.id), ['r_2', 'r_3', 'r_5', 'r_6']);
});

test('photos : 3 au plus, côté le plus long ramené à 2048 px, jamais agrandies', () => {
  assert.deepEqual(M.tailleCible(4032, 3024), { w: 2048, h: 1536 });
  assert.deepEqual(M.tailleCible(3024, 4032), { w: 1536, h: 2048 });
  assert.deepEqual(M.tailleCible(800, 600), { w: 800, h: 600 });
  assert.equal(M.photosRestantes(1), 2); assert.equal(M.photosRestantes(5), 0);
  assert.equal(M.normaliser(exemple({ photos: 9 })).photos, 3);
});

test('sécurité : le modèle ne touche à rien d’officiel et aucune pastille ne rassure', () => {
  const src = read('session-retour-model.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(src, /dangerGauge|SpotFitModel|verdict|spot-rank|\.level\s*=/, 'ni jauge, ni verdict, ni niveau du spot');
  for (const l of M.LANGS) {
    const d = M.TEXTES[l];
    for (const k of Object.keys(d).filter(k => /^(p|a|ressenti|[a-z]+)\./.test(k) && !k.startsWith('err.') && !k.startsWith('act.') && !k.startsWith('niveau.')))
      assert.doesNotMatch(d[k], M.MOTS_RASSURANTS, l + ' ' + k);
  }
});

test('textes : fr, en, es complets, repli anglais, aucune mention d’IA ni de tiret long', () => {
  const fr = Object.keys(M.TEXTES.fr).sort();
  for (const l of ['en', 'es']) assert.deepEqual(Object.keys(M.TEXTES[l]).sort(), fr, l);
  for (const q of M.QUESTIONS) for (const v of q.valeurs) assert.notEqual(M.t('fr', q.id + '.' + v), q.id + '.' + v, q.id + '.' + v);
  for (const p of [...M.POINTS, ...M.ALERTES]) assert.ok(M.TEXTES.fr['p.' + p.id] || M.TEXTES.fr['a.' + p.id], p.id);
  for (const a of M.ACTIVITES) assert.ok(M.TEXTES.fr['act.' + a], a);
  assert.equal(M.t('de', 'garder'), M.TEXTES.en.garder, 'repli anglais');
  assert.equal(M.t('fr', 'etape', 2), '2 sur 4');
  assert.equal(M.anonyme('fr', 'intermediaire'), 'Rider intermédiaire');
  assert.equal(M.anonyme('en', 'debutant'), 'Beginner rider');
  for (const l of M.LANGS) for (const [k, v] of Object.entries(M.TEXTES[l])) {
    assert.doesNotMatch(v, /\b(IA|AI)\b/, l + ' ' + k);
    assert.ok(!v.includes('—'), l + ' ' + k);
  }
  assert.equal(M.TEXTES.fr.partageTitre, 'Ils y étaient');
  assert.match(M.TEXTES.fr.age, /15 ans ou plus/);
});

test('branchement : feuille chargée, proposée après « J’ai surfé ici », repère dans le carnet, photos effacées avec les données', () => {
  const html = read('index.html'), app = require('./src-extract.cjs').appSource(), ui = read('session-retour.js');
  assert.match(html, /<link rel="stylesheet" href="session-retour\.css\?v=[0-9a-f]{12}">/);
  assert.ok(html.indexOf('session-retour-model.js?v=') < html.indexOf('session-retour.js?v='));
  assert.match(app, /OceanSessionRetour\.proposer\(sessions\[0\],\{apres:versProfil\}\)/);
  assert.match(app, /var versProfil=function\(\)\{go\('profile'\);if\(tampon\)obAnnonce\('tampon',tampon\);\};/);
  assert.match(app, /OceanSessionRetour\.carnetHtml\(s\)/);
  assert.match(read('privacy.js'), /indexedDB\.deleteDatabase\('ob-retours-photos'\)/);
  assert.match(ui, /oceanbuddy_retours_envoi_v1/, 'file d’envoi effacée avec les données (préfixe oceanbuddy_)');
  assert.match(ui, /appel\('\/retours\/etat'\)/, 'état lu sur GET /api/v1/retours/etat');
  assert.match(ui, /d&&d\.ouvert===true\?/, 'partie publique seulement si le serveur répond ouvert');
  assert.match(ui, /'\/profil\/moi',\{method:'PUT',body:\{regles:versionRegles\(\),age15:true\}\}/, 'règles et 15 ans et plus enregistrés au profil public');
  assert.match(ui, /'\/retours\/photos\/demande'/, 'photos : place demandée puis image envoyée');
  assert.match(ui, /capabilities\?\.retours===true/, 'app iPhone : fermé tant que le pont natif ne l’annonce pas');
  assert.match(ui, /capabilities\?\.photos===true/, 'app iPhone : photos seulement avec la capacité native');
  assert.match(read('session-retour.css'), /^\/\* @creme-tokens \*\//);
  assert.doesNotMatch(ui, /Rider [A-Z]|Léa|Marco/, 'aucun faux membre dans le code livré');
});

test('503 : plafond du jour = on réessaiera (file), interrupteur coupé = privé', () => {
  assert.deepEqual(M.lireReponse(503, { error: 'retours_pleins' }), { etat: 'file', raison: 'retours_pleins' });
  assert.deepEqual(M.lireReponse(503, { error: 'retours_fermes' }), { etat: 'prive', raison: 'retours_fermes' });
  assert.deepEqual(M.lireReponse(503, null), { etat: 'prive', raison: 'retours_fermes' });
});

test('carnet : « Privée » tant que rien n’est partagé, « Masquée » si la modération a masqué le retour partagé', () => {
  const now = Date.UTC(2026, 11, 8, 12);
  const base = { ts: now - 864e5, id: 'hossegor', retour: { id: 'r_0011223344556677', note: 4 } };
  assert.equal(M.etatCarnet(base, now), 'prive');
  assert.equal(M.t('fr', 'carnet.prive'), 'Privée'); assert.equal(M.t('en', 'carnet.prive'), 'Private'); assert.equal(M.t('es', 'carnet.prive'), 'Privada');
  const partage = { etat: 'envoye', le: now };
  assert.equal(M.etatCarnet({ ...base, retour: { ...base.retour, partage } }, now), 'envoye');
  const miens = M.lireMiens({ retours: [
    { id: 'r_0011223344556677', etat: 'masque', motif: 'faux', conseilEtat: 'refuse', photos: [{ etat: 'validee' }, { etat: 'attente' }, { etat: 'refusee', motif: 'photo_personne' }] },
    { id: 'pas-un-id', etat: 'visible' },
  ] });
  assert.deepEqual(Object.keys(miens), ['r_0011223344556677']);
  assert.deepEqual(miens.r_0011223344556677, { etat: 'masque', motif: 'faux', conseil: 'refuse', photos: { validees: 1, attente: 1, refusees: ['photo_personne'] } });
  const p2 = M.appliquerStatut(partage, miens.r_0011223344556677);
  assert.deepEqual(p2, { etat: 'envoye', le: now, masque: true, conseil: 'refuse' });
  assert.equal(M.etatCarnet({ ...base, retour: { ...base.retour, partage: p2 } }, now), 'masque');
  assert.deepEqual(M.normaliser({ ...base.retour, activite: 'surf', partage: p2 }).partage, p2, 'l’état survit à la synchronisation du carnet');
  assert.deepEqual(M.appliquerStatut(p2, { etat: 'visible', conseil: 'publie' }), { etat: 'envoye', le: now, conseil: 'publie' });
  assert.deepEqual(M.lireMiens(null), {});
  for (const l of ['fr', 'en', 'es']) for (const m of M.MOTIFS) assert.notEqual(M.t(l, 'm.' + m), 'm.' + m, `${l} m.${m}`);
});
