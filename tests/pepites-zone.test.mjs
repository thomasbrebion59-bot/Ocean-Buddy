/* Zone floue des spots secrets (server/ob-api/src/pepites-zone.js, TRIBU-CONTRAT.md § B.2) : fonctions pures.
   Le vrai point est TOUJOURS dans le cercle, jamais au centre ; centre sur la grille de 0,01° ; rayon de 3 à 5 km ;
   déterministe par secret (relire n'apprend rien) ; deux secrets voisins n'ont pas le même décalage. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { zoneFloue, zoneDuSecret, tirages, distanceM, distanceKmArrondie, normaliserLon, RAYON_MIN, RAYON_MAX } from '../server/ob-api/src/pepites-zone.js';

/** Générateur pseudo-aléatoire reproductible (mulberry32) : les essais sont identiques à chaque lancement. */
function hasard(graine) {
  let a = graine >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const surGrille = (x) => Math.abs(x * 100 - Math.round(x * 100)) < 1e-6;

test('10 000 points (pôles et antiméridien compris) : vrai point dans le cercle, jamais au centre, centre sur la grille, 3 à 5 km', () => {
  const r = hasard(42);
  const coins = [[89.99, 10], [-89.99, -170], [0, 179.999], [0, -179.999], [65.2, 179.98], [-40.5, -179.97], [43.66, -1.44], [0, 0]];
  let auCentre = 0, plusLoin = 0;
  for (let i = 0; i < 10_000; i++) {
    const [lat, lon] = i < coins.length ? coins[i] : [r() * 179.98 - 89.99, r() * 360 - 180];
    const z = zoneFloue(lat, lon, [r(), r(), r()]);
    assert.ok(z.rayon >= RAYON_MIN && z.rayon <= RAYON_MAX && Number.isInteger(z.rayon), `rayon ${z.rayon}`);
    assert.ok(surGrille(z.lat) && surGrille(z.lon), `grille ${z.lat},${z.lon}`);
    assert.ok(z.lat >= -90 && z.lat <= 90 && z.lon >= -180 && z.lon < 180);
    const d = distanceM(lat, lon, z.lat, z.lon);
    assert.ok(d < z.rayon, `point hors du cercle : ${d} m pour ${z.rayon} m (${lat}, ${lon})`);
    plusLoin = Math.max(plusLoin, d / z.rayon);
    if (d < 1) auCentre++;
  }
  assert.ok(auCentre < 5, `vrai point au centre ${auCentre} fois`);
  assert.ok(plusLoin > 0.6, 'le décalage utilise bien tout le cercle');
});

test('tirage nul : même sans déplacement, l’arrondi à la grille garde le point dans le cercle', () => {
  for (const [lat, lon] of [[43.6649, -1.4449], [0.005, 0.005], [-33.8551, 151.2049]]) {
    const z = zoneFloue(lat, lon, [0, 0, 0]);
    assert.equal(z.rayon, 3000);
    assert.ok(distanceM(lat, lon, z.lat, z.lon) < 800);
  }
});

test('déterministe par secret : relire cent fois donne la même zone (rien à moyenner) ; deux secrets voisins diffèrent', async () => {
  const cle = 'cle-de-test-0123456789abcdef0123456789';
  const a = await zoneDuSecret(cle, 'g_0000000000000001aa', 43.6721, -1.4432);
  for (let i = 0; i < 100; i++) assert.deepEqual(await zoneDuSecret(cle, 'g_0000000000000001aa', 43.6721, -1.4432), a);
  const b = await zoneDuSecret(cle, 'g_0000000000000002aa', 43.6722, -1.4431);
  assert.notDeepEqual(a, b, 'deux secrets voisins n’ont pas le même décalage');
  const c = await zoneDuSecret('une-autre-cle-de-test-0123456789abcd', 'g_0000000000000001aa', 43.6721, -1.4432);
  assert.notDeepEqual(a, c, 'la zone dépend de la clé du serveur : impossible à recalculer sans elle');
  // Les décalages de 50 secrets au même endroit sont tous différents.
  const vus = new Set();
  for (let i = 0; i < 50; i++) vus.add(JSON.stringify(await zoneDuSecret(cle, `g_${String(i).padStart(18, '0')}`, 43.6721, -1.4432)));
  assert.ok(vus.size >= 45);
});

test('tirages : 3 nombres dans [0, 1[ ; distances arrondies au kilomètre, au moins 1 ; longitude normalisée', () => {
  const u = tirages(new Uint8Array(32).fill(255));
  assert.equal(u.length, 3); assert.ok(u.every((x) => x >= 0 && x < 1));
  assert.deepEqual(tirages(new Uint8Array(12)), [0, 0, 0]);
  assert.throws(() => tirages(new Uint8Array(4)));
  assert.equal(distanceKmArrondie(43.66, -1.44, 43.66, -1.44), 1);
  assert.equal(distanceKmArrondie(43.66, -1.44, 43.75, -1.44), 10);
  assert.ok(Math.abs(distanceM(0, 0, 0, 1) - 111_195) < 5);
  assert.equal(normaliserLon(190), -170); assert.equal(normaliserLon(-190), 170); assert.equal(normaliserLon(180), -180);
});
