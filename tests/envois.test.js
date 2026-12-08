/* Lot 0b (DIRECTION.md § 9.3, critère 15) : la file d'envoi locale OBKit.envois ne perd rien hors ligne, envoie au retour
   du réseau, espace ses reprises et n'envoie jamais un type sans traitement enregistré. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { chargerKit } = require('./ob-kit-outils.cjs');

function monde(enLigne = true) {
  const store = new Map(), minuteurs = [];
  const ls = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  const nav = { onLine: enLigne };
  let t = 1_000_000;
  const K = chargerKit({ fenetre: { localStorage: ls, navigator: nav, setTimeout: (f, ms) => { minuteurs.push({ f, ms }); return minuteurs.length; }, clearTimeout() {}, Promise } });
  K.maintenant = () => t;
  return { K, store, nav, minuteurs, avancer: ms => { t += ms; } };
}
const attendre = () => new Promise(r => setImmediate(r));

test('ajouter écrit dans ob_envois_v1, sans traitement rien ne part', async () => {
  const { K, store } = monde(true);
  const id = K.envois.ajouter({ type: 'recit', corps: { texte: 'Belle session' } });
  assert.ok(id);
  assert.equal(K.envois.nombre(), 1);
  const brut = JSON.parse(store.get('ob_envois_v1'));
  assert.equal(brut.v, 1);
  assert.equal(brut.items[0].corps.texte, 'Belle session');
  assert.equal(await K.envois.vider(), 0);
  assert.equal(K.envois.nombre(), 1, 'aucun traitement : l’élément reste dans la file');
  assert.equal(K.envois.liste()[0].traitable, false);
});

test('hors ligne : rien n’est envoyé ; au retour du réseau, la file se vide', async () => {
  const w = monde(false);
  const recus = [];
  w.K.envois.ajouter({ type: 'retour', corps: 1 });
  w.K.envois.ajouter({ type: 'retour', corps: 2 });
  w.K.envois.traiter('retour', c => { recus.push(c); return Promise.resolve(); });
  await attendre();
  assert.deepEqual(recus, [], 'hors ligne : aucun envoi');
  w.nav.onLine = true;
  assert.equal(await w.K.envois.vider(), 2);
  assert.deepEqual(recus, [1, 2], 'envoyés dans l’ordre');
  assert.equal(w.K.envois.nombre(), 0);
});

test('un échec garde l’élément et espace la reprise (15 s puis 30 s), « Réessayer » repart tout de suite', async () => {
  const w = monde(true);
  let essais = 0, echoue = true;
  w.K.envois.traiter('retour', () => { essais++; return echoue ? Promise.reject(new Error('500')) : Promise.resolve(); });
  w.K.envois.ajouter({ type: 'retour', corps: 'x' });
  await attendre(); await attendre();
  assert.equal(essais, 1);
  let x = w.K.envois.liste()[0];
  assert.equal(x.essais, 1);
  assert.equal(x.prochain - 1_000_000, 15_000, 'première reprise à 15 s');
  assert.equal(await w.K.envois.vider(), 0, 'trop tôt : rien n’est retenté');
  w.avancer(15_000);
  await w.K.envois.vider();
  x = w.K.envois.liste()[0];
  assert.equal(x.essais, 2);
  assert.equal(x.prochain - (1_015_000), 30_000, 'deuxième reprise à 30 s');
  assert.ok(w.minuteurs.length > 0 && w.minuteurs.every(m => m.ms >= 1000), 'reprise par setTimeout, jamais en boucle serrée');
  echoue = false;
  assert.equal(await w.K.envois.reessayer(), 1);
  assert.equal(w.K.envois.nombre(), 0);
});

test('la reprise est plafonnée à 15 min et la file à 100 éléments', async () => {
  const w = monde(true);
  w.K.envois.traiter('r', () => Promise.reject(new Error('non')));
  w.K.envois.ajouter({ type: 'r' });
  for (let i = 0; i < 12; i++) { await w.K.envois.vider(); const x = w.K.envois.liste()[0]; w.avancer(x.prochain - (w.K.maintenant())); }
  const x = w.K.envois.liste()[0];
  assert.ok(x.prochain - w.K.maintenant() <= 15 * 60_000);
  const v = monde(false);
  for (let i = 0; i < 120; i++) v.K.envois.ajouter({ type: 'n', corps: i });
  assert.equal(v.K.envois.nombre(), 100);
});

test('retirer, type invalide, stockage illisible : jamais d’exception', () => {
  const w = monde(true);
  assert.equal(w.K.envois.ajouter({}), null);
  const id = w.K.envois.ajouter({ type: 'a' });
  assert.equal(w.K.envois.retirer(id), true);
  assert.equal(w.K.envois.retirer(id), false);
  w.store.set('ob_envois_v1', '{pas du json');
  assert.equal(w.K.envois.nombre(), 0);
  assert.ok(w.K.envois.ajouter({ type: 'a' }));
});
