/* Table des pictos (DIRECTION.md § 4.3 et § 10.2) : scripts/build-pictos.mjs résout chaque picto commandé vers le fichier
   livré, ou vers un repli peint choisi à la main quand il manque. ob-pictos.json et la table embarquée dans ob-kit.js
   sont à jour ; aucun ancien picto plat n'est compté comme livré ; les tailles sont celles du § 10.2. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { RACINE, TAILLES, ANCIENS, TABLE, construire, tableEmbarquee } from '../scripts/build-pictos.mjs';

const json = JSON.parse(fs.readFileSync(path.join(RACINE, 'ob-pictos.json'), 'utf8'));
const kit = fs.readFileSync(path.join(RACINE, 'ob-kit.js'), 'utf8');
const hash = rel => crypto.createHash('sha256').update(fs.readFileSync(path.join(RACINE, rel))).digest('hex').slice(0, 12);

test('ob-pictos.json et la table de ob-kit.js sont à jour (node scripts/build-pictos.mjs --verifier)', () => {
  const r = spawnSync(process.execPath, ['scripts/build-pictos.mjs', '--verifier'], { cwd: RACINE, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.deepEqual(json, construire());
  const m = /\/\*@pictos\*\/([\s\S]*?)\/\*@\/pictos\*\//.exec(kit);
  assert.ok(m, 'marqueurs absents de ob-kit.js');
  assert.equal(m[1], tableEmbarquee(json));
});

test('tailles : exactement la table du § 10.2', () => {
  assert.deepEqual(TAILLES, {
    onglets: { repos: 28, actif: 44 }, envies: { accueil: 64 }, sports: { pastille: 32, onboarding: 72 }, niveaux: { pastille: 32, profil: 44 },
    fiche: { onglets: 32 }, chiffres: { chiffre: 36 }, faits: { story: 44, fiche: 28 }, actions: { fin: 64 }, tribu: { choix: 44, carte: 24 },
    pepites: { liste: 44 }, voyages: { liste: 44 }, sac: { liste: 44 }, alertes: { carte: 24 }, profil: { liste: 36 }
  });
  assert.deepEqual(json.tailles, TAILLES);
});

test('chaque famille du § 10.2 a ses pictos ; minimum du rang 1 (§ 10.3) : 5 onglets repos et actif, 9 sports, 6 chiffres', () => {
  const familles = new Set(Object.keys(json.pictos).map(k => k.split('/')[0]));
  for (const f of Object.keys(TAILLES)) assert.ok(familles.has(f), f);
  const n = f => Object.keys(json.pictos).filter(k => k.startsWith(f + '/')).length;
  assert.ok(n('onglets') >= 10, 'onglets : ' + n('onglets'));
  assert.ok(n('sports') >= 9, 'sports : ' + n('sports'));
  assert.ok(n('chiffres') >= 6, 'chiffres : ' + n('chiffres'));
  for (const s of ['surf', 'bodyboard', 'baignade', 'paddle', 'kayak', 'snorkeling', 'plongee', 'kitesurf', 'windsurf']) {
    assert.ok(json.pictos['sports/' + s], 'sports/' + s);
    assert.ok(json.pictos['scenes/' + s], 'scenes/' + s + ' (dernier repli des héros et cartes)');
  }
});

test('chaque chemin existe, formes permises seulement, et une scène est toujours une image peinte', () => {
  for (const [k, v] of Object.entries(json.pictos)) {
    assert.ok(fs.existsSync(path.join(RACINE, v.src)), `${k} → ${v.src} absent`);
    assert.ok(['medaillon', 'peint', 'plat', 'scene'].includes(v.forme), `${k} : forme ${v.forme}`);
    assert.equal(typeof v.livre, 'boolean', k);
    if (k.startsWith('scenes/') || k.startsWith('etats/')) assert.equal(v.forme, 'scene', k);
  }
});

test('anciens pictos plats : jamais comptés comme livrés, et jamais affichés en forme « médaillon »', () => {
  assert.ok(ANCIENS.size >= 10);
  for (const [k, v] of Object.entries(json.pictos)) {
    const h = hash(v.src);
    if (ANCIENS.has(h)) {
      assert.equal(v.livre, false, k);
      assert.equal(v.forme, 'plat', `${k} : un ancien picto plat se pose sur un disque sable (forme « plat »)`);
    }
  }
  /* Les adresses attendues des sports et niveaux portent encore les anciens dessins : non livrés. */
  for (const [famille, nom, attendu] of TABLE) {
    if ((famille === 'sports' || famille === 'niveaux') && fs.existsSync(path.join(RACINE, attendu)) && ANCIENS.has(hash(attendu)))
      assert.equal(json.pictos[famille + '/' + nom].livre, false, famille + '/' + nom);
  }
});

test('table : pas de doublon, aucun repli vers Poulpy redessiné ni vers un décor de Noël', () => {
  const cles = TABLE.map(t => t[0] + '/' + t[1]);
  assert.equal(new Set(cles).size, cles.length);
  for (const v of Object.values(json.pictos)) {
    assert.doesNotMatch(v.src, /noel|christmas|sapin|neige/i, v.src);
    if (/poulpy/i.test(v.src)) assert.match(v.src, /^assets\/poulpy\//, 'Poulpy : seulement ses dessins validés');
  }
});

test('ob-kit.js : picto inconnu → repli peint par défaut, jamais une image cassée', async () => {
  const vm = await import('node:vm');
  const ctx = { Intl, Date, Math, JSON }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(kit, ctx);
  const p = ctx.OBKit.picto('famille/inexistante');
  assert.equal(p.connu, false);
  assert.ok(fs.existsSync(path.join(RACINE, p.src)), p.src);
  assert.equal(ctx.OBKit.picto('chiffres/houle').connu, true);
});
