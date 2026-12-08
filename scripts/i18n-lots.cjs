#!/usr/bin/env node
/*
 * Chaînes des lots de l'interface (DIRECTION.md § 9.1, « Langues »).
 *
 * Chaque lot livre ses textes dans des fichiers à son nom, au même format que les sources de scripts/i18n-build.cjs :
 *   locales/source/lot-<X>.json               tableau des chaînes françaises (comme locales/source/fr.json) ;
 *   locales/translations/lot-<X>/en.json      objet { « chaîne française » : « traduction » } (comme translations/en.json) ;
 *   locales/translations/lot-<X>/es.json      idem en espagnol.
 * <X> : lettres et chiffres (lot-A, lot-0b…). Les traductions d'un lot sont dans un sous-dossier : i18n-build.cjs prend
 * chaque fichier .json posé directement dans locales/translations/ pour une langue.
 *
 * Contrôles (verifier) : toute chaîne française d'un lot a ses deux traductions, non vides ; un titre balisé (« Où
 * l'océan *t'emmène*-t-il ? ») garde un seul groupe *…* en français, en anglais et en espagnol ; pas de doublon dans un
 * lot ; pas de traduction orpheline ; une même chaîne n'a jamais deux traductions différentes (entre deux lots, ou entre
 * un lot et les dictionnaires principaux).
 *
 * Fusion (fusionner) : sources = fr.json puis les chaînes des lots (sans doublon) ; dictionnaires = traductions principales
 * complétées par celles des lots. C'est ce que lit i18n-build.cjs ; les fichiers des lots ne sont jamais réécrits.
 *
 *   node scripts/i18n-lots.cjs        contrôle seul (code de sortie 1 si une règle n'est pas tenue)
 */
const fs = require('fs');
const path = require('path');

const LANGUES = ['en', 'es'];
const NOM = /^lot-([A-Za-z0-9]+)\.json$/;
const groupes = s => (String(s).match(/\*[^*]+\*/g) || []).length;
const etoiles = s => (String(s).match(/\*/g) || []).length;
const lireJson = (f, defaut) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : defaut);

/* Les lots présents : [{ lot, fichier, fr, trad: { en, es } }], dans l'ordre des noms. */
function lireLots(root) {
  const dir = path.join(root, 'locales', 'source');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => NOM.test(f)).sort().map(f => {
    const lot = f.match(NOM)[1];
    const trad = {};
    for (const l of LANGUES) trad[l] = lireJson(path.join(root, 'locales', 'translations', 'lot-' + lot, l + '.json'), {});
    return { lot, fichier: 'locales/source/' + f, fr: lireJson(path.join(dir, f), null), trad };
  });
}

/* Rend la liste des règles non tenues (vide = tout va bien). principal : { en, es } des dictionnaires principaux. */
function verifier(lots, principal = {}) {
  const erreurs = [];
  const vues = new Map(); // chaîne → { lot, trad }
  for (const { lot, fichier, fr, trad } of lots) {
    const ou = `lot ${lot}`;
    if (!Array.isArray(fr) || fr.some(s => typeof s !== 'string' || !s.trim())) { erreurs.push(`${ou} : ${fichier} doit être un tableau de chaînes non vides`); continue; }
    if (new Set(fr).size !== fr.length) erreurs.push(`${ou} : chaîne en double dans ${fichier}`);
    for (const l of LANGUES) {
      const d = trad[l];
      if (!d || typeof d !== 'object' || Array.isArray(d)) { erreurs.push(`${ou} : locales/translations/lot-${lot}/${l}.json doit être un objet`); continue; }
      for (const k of Object.keys(d)) if (!fr.includes(k)) erreurs.push(`${ou} (${l}) : traduction orpheline « ${k} »`);
    }
    for (const s of fr) {
      for (const l of LANGUES) {
        const v = trad[l] && trad[l][s];
        if (typeof v !== 'string' || !v.trim()) erreurs.push(`${ou} (${l}) : traduction absente pour « ${s} »`);
      }
      if (s.includes('*')) {
        for (const [l, v] of [['fr', s], ...LANGUES.map(l => [l, trad[l] && trad[l][s]])]) {
          if (typeof v === 'string' && (groupes(v) !== 1 || etoiles(v) !== 2)) erreurs.push(`${ou} (${l}) : le titre balisé « ${v} » doit garder un seul groupe *…*`);
        }
      }
      for (const l of LANGUES) {
        const v = trad[l] && trad[l][s], p = principal[l] && principal[l][s];
        if (typeof v === 'string' && typeof p === 'string' && p.trim() && p !== v) erreurs.push(`${ou} (${l}) : « ${s} » a déjà une autre traduction dans translations/${l}.json`);
      }
      const avant = vues.get(s);
      if (avant) {
        for (const l of LANGUES) if (avant.trad[l] && trad[l] && avant.trad[l][s] !== trad[l][s]) erreurs.push(`lots ${avant.lot} et ${lot} (${l}) : deux traductions pour « ${s} »`);
      } else vues.set(s, { lot, trad });
    }
  }
  return erreurs;
}

/* Sources et dictionnaires fusionnés, comme les lit i18n-build.cjs. */
function fusionner(root) {
  const dir = path.join(root, 'locales', 'translations');
  const principal = {};
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) principal[f.replace(/\.json$/, '')] = lireJson(path.join(dir, f), {});
  const lots = lireLots(root);
  const erreurs = verifier(lots, principal);
  const source = [...lireJson(path.join(root, 'locales', 'source', 'fr.json'), [])];
  const deja = new Set(source);
  for (const { fr } of lots) if (Array.isArray(fr)) for (const s of fr) if (typeof s === 'string' && !deja.has(s)) { deja.add(s); source.push(s); }
  const traductions = {};
  for (const [l, d] of Object.entries(principal)) {
    traductions[l] = { ...d };
    for (const lot of lots) for (const [k, v] of Object.entries((lot.trad && lot.trad[l]) || {})) if (typeof v === 'string' && v.trim() && !(typeof d[k] === 'string' && d[k].trim())) traductions[l][k] = v;
  }
  return { source, traductions, lots, erreurs };
}

module.exports = { LANGUES, lireLots, verifier, fusionner, groupes, etoiles };

if (require.main === module) {
  const { lots, erreurs } = fusionner(path.join(__dirname, '..'));
  if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
  console.log(`${lots.length} lot(s) de chaînes, ${lots.reduce((n, l) => n + l.fr.length, 0)} chaîne(s) : toutes traduites en ${LANGUES.join(' et ')}.`);
}
