#!/usr/bin/env node
/*
 * Avis des utilisateurs : lecture et suivi depuis le Mac de Thomas (pas de page d'administration en ligne).
 *
 *   npm run avis                                  20 derniers avis, et le compte par état
 *   npm run avis -- --etat nouveau --nombre 50    filtre par état, jusqu'à 200
 *   npm run avis:etat -- <id> repondu             change l'état (lu, repondu, fait, spam, nouveau) ;
 *                                                 « repondu » et « spam » effacent aussi l'e-mail
 *   npm run avis:effacer -- --email <adresse>     demande d'effacement : supprime les avis de cette adresse
 *   npm run avis:effacer -- --id <id>             supprime un avis précis
 *
 * Par défaut, la base de PRODUCTION (wrangler d1 execute --remote, compte Cloudflare de Thomas connecté par
 * « npx wrangler login »). Options : --local (base locale d'essai, server/ob-api/.wrangler), --montrer (affiche la
 * commande sans rien lancer).
 * Sécurité : chaque valeur est vérifiée par une forme stricte avant d'entrer dans la requête (wrangler d1 execute
 * n'accepte pas de paramètres liés) ; le texte des avis est affiché sans caractère de contrôle (pas d'injection
 * dans le terminal). Rien n'est envoyé ailleurs qu'à Cloudflare.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { strictEmail } from '../src/notify.js';

export const DB_NAME = 'ob-comptes';
export const ETATS = ['nouveau', 'lu', 'repondu', 'fait', 'spam'];
const ID_RE = /^a_[a-z0-9]{16,32}$/;
const serverDir = join(dirname(fileURLToPath(import.meta.url)), '..');

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
function nombre(n, defaut) {
  if (n === undefined) return defaut;
  const v = Number(n);
  if (!Number.isInteger(v) || v < 1 || v > 200) throw new Error('--nombre : un entier de 1 à 200.');
  return v;
}
function etatValide(etat) {
  if (!ETATS.includes(etat)) throw new Error(`État inconnu « ${etat} ». États possibles : ${ETATS.join(', ')}.`);
  return etat;
}

export function sqlListe({ etat, nombre: n } = {}) {
  const where = etat === undefined ? '' : ` WHERE etat = ${q(etatValide(etat))}`;
  return `SELECT id, cree_le, note, genre, choix, texte, email, contexte, etat, mail_envoye FROM avis${where} ORDER BY cree_le DESC LIMIT ${nombre(n, 20)}`;
}
export function sqlComptes() {
  return 'SELECT etat, COUNT(*) AS n, SUM(email IS NOT NULL) AS avec_email FROM avis GROUP BY etat ORDER BY etat';
}
export function sqlEtat(id, etat) {
  if (!ID_RE.test(String(id ?? ''))) throw new Error('Identifiant invalide (forme a_ suivi de 16 à 32 lettres ou chiffres).');
  etatValide(etat);
  const email = etat === 'repondu' || etat === 'spam' ? 'NULL' : 'email';
  return `UPDATE avis SET etat = ${q(etat)}, email = ${email} WHERE id = ${q(id)} RETURNING id, etat, email IS NOT NULL AS email_garde`;
}
export function sqlEffacer({ email, id } = {}) {
  if ((email === undefined) === (id === undefined)) throw new Error('Donne --email <adresse> OU --id <id>.');
  if (id !== undefined) {
    if (!ID_RE.test(String(id))) throw new Error('Identifiant invalide.');
    return `DELETE FROM avis WHERE id = ${q(id)} RETURNING id`;
  }
  const e = strictEmail(String(email));
  if (!e) throw new Error('Adresse e-mail invalide.');
  return `DELETE FROM avis WHERE email = ${q(e)} RETURNING id`;
}
/** Arguments de wrangler : --remote par défaut (production), --local seulement si demandé. */
export function wranglerArgs(sql, { local = false } = {}) {
  return ['d1', 'execute', DB_NAME, local ? '--local' : '--remote', '--json', '--command', sql];
}

export function parseArgs(argv) {
  const [cmd = 'liste', ...rest] = argv;
  const o = { cmd, pos: [], local: false, montrer: false };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === '--local') o.local = true;
    else if (a === '--montrer') o.montrer = true;
    else if (a === '--remote') o.local = false;
    else if (['--etat', '--nombre', '--email', '--id'].includes(a)) {
      if (rest[i + 1] === undefined) throw new Error(`${a} attend une valeur.`);
      o[a.slice(2)] = rest[++i];
    } else if (a.startsWith('--')) throw new Error(`Option inconnue : ${a}`);
    else o.pos.push(a);
  }
  return o;
}

/** Texte affiché sans caractère de contrôle (séquences d'échappement du terminal), d'inversion de sens ni caractère
 *  invisible (même liste que BIDI_RE de src/notify.js, « tags » U+E0000 à U+E007F compris). */
export function propre(s) {
  return String(s ?? '')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '')
    .replace(/[\u00ad\u061c\u180e\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff\ufff9-\ufffb]|[\u{e0000}-\u{e007f}]/gu, '');
}
const GENRES = { idee: 'Idée', bug: 'Bug', coeur: 'Coup de cœur', spot_manquant: 'Spot qui manque', spot_souci: 'Souci sur un spot', autre: 'Autre' };
const CHOIX = { spots: 'Plus de spots', previsions: 'Des prévisions plus précises', pratique: "Plus d'infos pratiques", voyages: 'Préparer mes voyages', autre: 'Autre chose' };
function date(ms) {
  try { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms)); }
  catch { return new Date(ms).toISOString(); }
}
export function affiche(rows, comptes = []) {
  const out = [];
  if (comptes.length) out.push('Par état : ' + comptes.map((c) => `${c.etat} ${c.n}${c.avec_email ? ` (${c.avec_email} avec e-mail)` : ''}`).join(', '));
  if (!rows.length) { out.push('Aucun avis.'); return out.join('\n'); }
  for (const r of rows) {
    let c = {};
    try { c = JSON.parse(r.contexte); } catch { /* contexte illisible : affiché vide */ }
    const quoi = [r.choix ? `Question rapide : ${CHOIX[r.choix] ?? r.choix}` : GENRES[r.genre] ?? 'Avis', r.note ? `${r.note}/5` : null].filter(Boolean).join(', ');
    out.push('');
    out.push(`${propre(r.id)}  ${date(r.cree_le)}  [${propre(r.etat)}]  ${quoi}${r.mail_envoye ? '' : '  (pas encore eu d\'e-mail)'}`);
    out.push(`  ${c.p === 'ios' ? 'app iPhone' : c.p === 'web' ? 'site' : '?'} ${propre(c.v ?? '?')}, ${propre(c.l ?? '?')}, écran ${propre(c.e ?? '?')}${c.s ? `, spot ${propre(c.s)}` : ''}`);
    out.push(`  E-mail : ${r.email ? propre(r.email) : 'aucun'}`);
    if (r.texte) for (const line of propre(r.texte).split('\n')) out.push(`  | ${line}`);
  }
  return out.join('\n');
}

function wranglerBin() {
  const local = join(serverDir, 'node_modules', '.bin', 'wrangler');
  if (!existsSync(local)) throw new Error('wrangler est absent : lance d’abord  npm install --prefix server/ob-api');
  return local;
}
function run(sql, o) {
  const args = wranglerArgs(sql, o);
  if (o.montrer) {
    console.log(['wrangler', ...args.map((a) => (/[\s'"]/.test(a) ? JSON.stringify(a) : a))].join(' '));
    return null;
  }
  const r = spawnSync(wranglerBin(), args, { cwd: serverDir, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  if (r.status !== 0) throw new Error('wrangler a échoué :\n' + propre(r.stderr || r.stdout).slice(-1500));
  const start = r.stdout.indexOf('[');
  const data = JSON.parse(r.stdout.slice(start));
  return data.flatMap((x) => x.results ?? []);
}

export function main(argv = process.argv.slice(2)) {
  const o = parseArgs(argv);
  if (!o.local && !o.montrer) console.error('Base de PRODUCTION (--remote). Ajoute --local pour la base d’essai.');
  if (o.cmd === 'liste') {
    const sql = sqlListe({ etat: o.etat, nombre: o.nombre });
    const comptes = run(sqlComptes(), o);
    const rows = run(sql, o);
    if (rows) console.log(affiche(rows, comptes ?? []));
  } else if (o.cmd === 'etat') {
    const [id, etat] = o.pos;
    const rows = run(sqlEtat(id, etat), o);
    if (rows) console.log(rows.length ? `${id} : ${etat}${rows[0].email_garde ? '' : ' (e-mail effacé)'}` : `Aucun avis ${id}.`);
  } else if (o.cmd === 'effacer') {
    const rows = run(sqlEffacer({ email: o.email, id: o.id }), o);
    if (rows) console.log(rows.length ? `${rows.length} avis effacé${rows.length > 1 ? 's' : ''}. Pense aussi aux fils Gmail de cette personne.` : 'Aucun avis trouvé (l’e-mail est peut-être déjà effacé : cherche par --id).');
  } else {
    throw new Error(`Commande inconnue « ${o.cmd} » : liste, etat ou effacer.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
