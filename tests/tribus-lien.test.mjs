/* Lien d'invitation signé et dates communes des tribus (server/ob-api/src/tribus-lien.js, TRIBU-CONTRAT.md § C.1, § C.3). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { signerJeton, lireJeton, signatureValide, lienInvitation, egalTempsConstant, datesCommunes, dateValide, LIEN_BASE } from '../server/ob-api/src/tribus-lien.js';

const CLE = 'cle-des-liens-de-tribu-pour-les-tests-seulement-0123456789';
const INV = 'i_0123456789abcdef01234567', TRIBU = 't_9a8b7c6d5e4f3a2b00';

test('jeton : v1.<invitation>.<expiration>.<signature 43 car.>, dans le fragment du lien, sans nom ni compte ni tribu', async () => {
  const j = await signerJeton(CLE, { invitation: INV, tribu: TRIBU, expire: 1_800_000_000 });
  assert.match(j, /^v1\.i_[a-z0-9]+\.1800000000\.[A-Za-z0-9_-]{43}$/);
  assert.ok(!j.includes(TRIBU));
  const lien = lienInvitation(j);
  assert.ok(lien.startsWith('https://oceanbuddy.app/tribu/#i=')); assert.equal(LIEN_BASE.includes('#'), true);
  const l = lireJeton(j);
  assert.deepEqual({ invitation: l.invitation, expire: l.expire }, { invitation: INV, expire: 1_800_000_000 });
  assert.equal(await signatureValide(CLE, { ...l, tribu: TRIBU }), true);
});

test('signature fausse, autre tribu, autre expiration, autre clé : refusés ; jetons mal formés : null', async () => {
  const j = await signerJeton(CLE, { invitation: INV, tribu: TRIBU, expire: 1_800_000_000 });
  const l = lireJeton(j);
  assert.equal(await signatureValide(CLE, { ...l, tribu: 't_autre0000000000000' }), false);
  assert.equal(await signatureValide(CLE, { ...l, expire: l.expire + 86400, tribu: TRIBU }), false);
  assert.equal(await signatureValide('une-autre-cle-pour-les-tests-0123456789ab', { ...l, tribu: TRIBU }), false);
  const sig2 = l.sig.slice(0, -1) + (l.sig.endsWith('A') ? 'B' : 'A');
  assert.equal(await signatureValide(CLE, { ...l, sig: sig2, tribu: TRIBU }), false);
  for (const x of [null, '', 'v2.' + j.slice(3), j + 'x', j.replace('.1800000000.', '.18x0000000.'), 'v1.t_abc.1.abc', 'x'.repeat(500), 42])
    assert.equal(lireJeton(x), null, String(x));
  assert.equal(egalTempsConstant('abc', 'abc'), true); assert.equal(egalTempsConstant('abc', 'abd'), false); assert.equal(egalTempsConstant('abc', 'abcd'), false);
});

test('dates communes : plages où le plus de membres sont libres, 3 au plus, 2 jours au moins ; [] sans disponibilité', () => {
  assert.deepEqual(datesCommunes([]), []);
  assert.deepEqual(datesCommunes(undefined), []);
  const d = [
    { m: 'a', debut: '2027-04-08', fin: '2027-04-20' },
    { m: 'b', debut: '2027-04-10', fin: '2027-04-17' },
    { m: 'c', debut: '2027-04-12', fin: '2027-04-14' },
    { m: 'c', debut: '2027-05-01', fin: '2027-05-03' },
  ];
  const r = datesCommunes(d);
  assert.deepEqual(r[0], { debut: '2027-04-12', fin: '2027-04-14', membres: 3 });
  assert.ok(r.length <= 3);
  assert.ok(r.every((x) => x.fin > x.debut), 'au moins 2 jours');
  assert.deepEqual(r.map((x) => x.membres), [...r.map((x) => x.membres)].sort((a, b) => b - a));
  // Les plages retenues ne se chevauchent pas.
  for (const a of r) for (const b of r) if (a !== b) assert.ok(a.fin < b.debut || b.fin < a.debut);
  // Un seul jour en commun : pas assez long.
  assert.deepEqual(datesCommunes([{ m: 'a', debut: '2027-01-01', fin: '2027-01-01' }, { m: 'b', debut: '2027-01-01', fin: '2027-01-01' }]), []);
  // Dates invalides ignorées.
  assert.deepEqual(datesCommunes([{ m: 'a', debut: '2027-02-30', fin: '2027-03-02' }]), []);
  assert.equal(dateValide('2027-02-28'), true); assert.equal(dateValide('2027-02-29'), false); assert.equal(dateValide('27-02-28'), false);
});
