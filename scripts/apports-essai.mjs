#!/usr/bin/env node
/*
 * Essai LOCAL de « Ajouté par les membres » (contrib.js), de bout en bout, sans déploiement ni wrangler.
 *
 *   node scripts/apports-essai.mjs            puis ouvrir http://localhost:9851/__essai/membre
 *
 * - Le Worker ob-api tourne DANS ce processus (createWorker), sur une base en mémoire faite des VRAIES migrations
 *   (tests/ob-api-helpers.mjs, node:sqlite), avec le faux fournisseur d'identité du mode local. Rien ne sort de la machine,
 *   rien n'est gardé à l'arrêt. Les réglages de production ne sont pas touchés (APPORTS_OUVERTS reste "0" dans wrangler.toml).
 * - Le site est servi sur le port 9851 et /api/* est donné au Worker : même origine, comme sur oceanbuddy.app.
 * - Quelques apports D'EXEMPLE sont déposés par de faux membres puis publiés par le faux fondateur, par les vraies routes.
 *   Ces exemples n'existent que dans cet essai : jamais dans l'app, jamais sur le serveur réel.
 * - /__essai/nouveau    connecte un compte d'essai SANS profil public (la feuille « Ton profil public ») ;
 *   /__essai/membre     connecte le navigateur comme un membre d'essai (profil et pseudo) puis ouvre la fiche du spot ;
 *   /__essai/visiteur   ouvre la même fiche sans compte ;
 *   /__essai/fondateur  connecte le navigateur comme le fondateur d'essai et ouvre sa page de relecture.
 *   /__essai/parle      connecte le membre d'essai et ouvre l'app : « Parle-nous », bloc « Tes contributions » (« Mes propositions »,
 *                       « Mes décisions » avec un apport refusé, « Mes signalements » avec un signalement décidé et un en examen,
 *                       « Il manque un spot ? Propose-le »).
 * « Proposer un spot » (proposer.js) est ouvert aussi : trois propositions d'exemple d'autres membres attendent dans la page
 * du fondateur, et le membre d'essai en a déjà une retenue et une refusée dans « Mes propositions ».
 * Options : OB_ESSAI_PORT (9851 par défaut), OB_ESSAI_SPOT (hossegor), OB_ESSAI_VIDE=1 (aucun exemple : l'invitation à contribuer).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createWorker } from '../server/ob-api/src/index.js';
import { ORIGIN } from '../tests/ob-api-helpers.mjs';
import { envOuvert, membre, nid, OWNER, subDe } from '../tests/communaute-helpers.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.OB_ESSAI_PORT) || 9851, SPOT = process.env.OB_ESSAI_SPOT || 'hossegor';
const ICI = `http://localhost:${PORT}`;
const worker = createWorker();
const env = await envOuvert({ APPORTS_OUVERTS: '1', PROPOSITIONS_OUVERTES: '1', ALLOWED_ORIGINS: `${ORIGIN},${ICI},http://127.0.0.1:${PORT}` });
const MEMBRE = 'essai@example.com';
// Compte sans profil : un nouveau à chaque passage par /__essai/nouveau (la feuille du profil s'ouvre à chaque fois).
let nouveaux = 0;

/* ---------- exemples (essai local seulement) ---------- */
const owner = await membre(worker, env, OWNER);
await membre(worker, env, MEMBRE, { pseudo: 'Thomas_essai' });
if (process.env.OB_ESSAI_VIDE !== '1') {
  const EXEMPLES = [
    ['lea@example.com', 'Lea_surf', { type: 'info', rubrique: 'parking', nature: 'ajout', origine: 'jy_etais', signe: true, texte: 'Le grand parking de la plage est payant de juin à septembre. Celui derrière la dune, à cinq minutes à pied, reste gratuit.' }],
    ['marco@example.com', null, { type: 'info', rubrique: 'dangers', nature: 'correction', origine: 'local', texte: 'Le courant le plus fort est à marée descendante, près de la digue nord, et pas au milieu de la plage.' }],
    ['ines@example.com', 'Ines.glisse', { type: 'info', rubrique: 'periode', nature: 'ajout', origine: 'pro', signe: true, texte: 'Pour débuter, vise mai, juin ou septembre : des vagues plus petites et beaucoup moins de monde à l’eau.' }],
    ['noe@example.com', null, { type: 'info', rubrique: 'acces', nature: 'ajout', origine: 'lu', texte: 'La navette de la ville s’arrête à l’entrée de la plage en été. Elle passe toutes les vingt minutes.' }],
    ['ana@example.com', 'Ana_voyage', { type: 'commentaire', origine: 'jy_etais', signe: true, texte: 'Le lever du soleil ici vaut le réveil. On était six à l’eau à sept heures, et un café ouvre juste après.' }],
    ['tom@example.com', null, { type: 'commentaire', texte: 'Très belle plage, mais prévois une veste : le vent se lève presque tous les après-midi.' }],
  ];
  const ids = [];
  for (const [email, pseudo, corps] of EXEMPLES) {
    const m = await membre(worker, env, email, pseudo ? { pseudo } : {});
    const r = await m.call('POST', '/api/v1/apports', { id: nid('c'), spot: SPOT, langue: 'fr', ...corps });
    if (r.status !== 201) throw Error(`exemple refusé (${r.status}) : ${JSON.stringify(r.data)}`);
    ids.push([r.data.id, m]);
  }
  for (const [id] of ids) {
    const r = await owner.call('POST', '/api/v1/moderation', { action: 'publier_apport', cible: id });
    if (r.status !== 200) throw Error(`publication refusée (${r.status})`);
  }
  // Quelques « Merci », et un apport encore en relecture (visible dans la page du fondateur, pas sur la fiche).
  await ids[1][1].call('POST', '/api/v1/apports/merci', { apport: ids[0][0] });
  await ids[2][1].call('POST', '/api/v1/apports/merci', { apport: ids[0][0] });
  await ids[0][1].call('POST', '/api/v1/apports/merci', { apport: ids[4][0] });
  await ids[3][1].call('POST', '/api/v1/apports', { id: nid('c'), spot: SPOT, langue: 'fr', type: 'info', rubrique: 'materiel', nature: 'ajout', origine: 'jy_etais', texte: 'En octobre, une combinaison 4/3 suffit encore largement.' });

  /* « Mes décisions » et « Mes signalements » du membre d'essai, par les vraies routes (RETOURS-CONTRAT.md § 12) :
     - un de ses apports refusé par le fondateur, avec un motif et des faits écrits ;
     - un signalement suivi jusqu'à la décision (« Contenu maintenu »), et un signalement « Contenu illégal » encore en examen. */
  const moi = await membre(worker, env, MEMBRE, { pseudo: 'Thomas_essai' });
  const refuse = await moi.call('POST', '/api/v1/apports', { id: nid('c'), spot: SPOT, langue: 'fr', type: 'info', rubrique: 'dangers', nature: 'correction', origine: 'jy_etais',
    texte: 'Il n’y a jamais de courant ici, même à marée descendante : on peut se baigner partout.' });
  if (refuse.status !== 201) throw Error(`apport d’essai refusé (${refuse.status}) : ${JSON.stringify(refuse.data)}`);
  const dec = await owner.call('POST', '/api/v1/moderation', { action: 'refuser_apport', cible: refuse.data.id, motif: 'danger',
    faits: 'Le texte dit qu’il n’y a jamais de courant, alors que la fiche et les sauveteurs signalent une baïne près de la digue nord à marée descendante.' });
  if (dec.status !== 200) throw Error(`refus d’essai impossible (${dec.status}) : ${JSON.stringify(dec.data)}`);
  const s1 = await moi.call('POST', '/api/v1/apports/signaler', { apport: ids[5][0], motif: 'faux', precision: 'Le vent ne se lève pas tous les après-midi.' });
  const s2 = await moi.call('POST', '/api/v1/apports/signaler', { apport: ids[3][0], motif: 'illegal', bonneFoi: true,
    explication: 'Exemple d’essai : ce texte donnerait un accès à une zone fermée au public.' });
  if (s1.status !== 202 || s2.status !== 202) throw Error(`signalements d’essai refusés (${s1.status}, ${s2.status})`);
  const cl = await owner.call('POST', '/api/v1/moderation', { action: 'classer_signalements', cible: ids[5][0] });
  if (cl.status !== 200) throw Error(`classement d’essai impossible (${cl.status})`);
}

/* ---------- « Proposer un spot » : exemples (essai local seulement) ---------- */
if (process.env.OB_ESSAI_VIDE !== '1') {
  const PROPS = [
    ['sara@example.com', { nom: 'Plage d’Imsouane Sud', pays: 'Maroc', lieu: 'Région d’Agadir', position: { lat: 30.8234, lon: -9.8312 }, activites: ['surf', 'paddle'], niveau: 'debutant',
      origine: 'jy_etais', description: 'Une longue baie au sud du village, des vagues douces à marée montante. Parking en terre au bout de la piste.' }],
    ['yanis@example.com', { nom: 'Crique de Sidi Kaouki', pays: 'Maroc', lieu: 'Essaouira', activites: ['kitesurf', 'windsurf'], origine: 'local',
      description: 'Vent régulier l’après-midi, de mars à octobre. Les écoles du village louent le matériel.' }],
    ['ivo@example.com', { nom: 'Lagune de Nador', pays: 'Maroc', activites: ['kayak', 'baignade'], niveau: 'debutant', origine: 'lu',
      description: 'Une grande lagune calme, bien pour le kayak en famille. À vérifier sur place.' }],
  ];
  for (const [email, corps] of PROPS) {
    const m = await membre(worker, env, email);
    const r = await m.call('POST', '/api/v1/propositions', { id: nid('n'), confirme: true, ...corps });
    if (r.status !== 201) throw Error(`proposition d’exemple refusée (${r.status}) : ${JSON.stringify(r.data)}`);
  }
  // Pour le membre d'essai : une retenue et une refusée, posées en base (son quota du jour reste entier pour essayer l'écran).
  const sub = await subDe(MEMBRE), t = Date.now() - 6 * 86_400_000;
  const ins = env.DB.raw.prepare(`INSERT INTO propositions_spots (id, user_id, nom, nom_norme, pays, pays_norme, lieu, activites, origine, description, etat, motif, cree_le, maj_le, decide_le)
    VALUES (?, ?, ?, ?, 'Maroc', 'maroc', ?, ?, 'jy_etais', ?, ?, ?, ?, ?, ?)`);
  ins.run(nid('n'), sub, 'Plage de Mirleft', 'mirleft', 'Tiznit', '["surf","bodyboard"]', 'Trois petites plages entre les falaises, des vagues pour tous les niveaux.', 'retenue', null, t, t + 86_400_000, t + 86_400_000);
  ins.run(nid('n'), sub, 'Port de pêche de Tifnit', 'port de peche de tifnit', 'Souss-Massa', '["baignade"]', 'Une plage à côté du port, pratique pour se baigner.', 'refusee', 'lieu_interdit', t + 3_600_000, t + 2 * 86_400_000, t + 2 * 86_400_000);
}

// OB_ESSAI_PROPOSITIONS=fermees : exemples en place, puis service fermé (« Mes propositions » reste accessible au membre).
if (process.env.OB_ESSAI_PROPOSITIONS === 'fermees') env.PROPOSITIONS_OUVERTES = '0';

/* ---------- le Worker, appelé comme par le navigateur ---------- */
async function versWorker(req, res, url) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (!['host', 'connection', 'content-length'].includes(k) && typeof v === 'string') headers.set(k, v);
  headers.set('cf-connecting-ip', '127.0.0.1');
  const r = await worker.fetch(new Request(ICI + url.pathname + url.search, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env);
  const out = {};
  r.headers.forEach((v, k) => { if (k !== 'set-cookie' && k !== 'content-length') out[k] = v; });
  const cookies = r.headers.getSetCookie();
  if (cookies.length) out['set-cookie'] = cookies;
  res.writeHead(r.status, out);
  res.end(Buffer.from(await r.arrayBuffer()));
}
/* Connexion d'essai : le code du faux fournisseur, puis les cookies du Worker rendus au navigateur. */
async function connecter(res, email, vers) {
  const post = (p, body) => worker.fetch(new Request(ICI + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ob-csrf': '1', origin: ICI, 'cf-connecting-ip': '127.0.0.1' }, body: JSON.stringify(body) }), env);
  await post('/api/v1/auth/otp/request', { email });
  const r = await post('/api/v1/auth/otp/verify', { email, code: '123456' });
  if (r.status !== 200) { res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Connexion d’essai impossible : ' + r.status); return; }
  res.writeHead(302, { location: vers, 'set-cookie': r.headers.getSetCookie(), 'cache-control': 'no-store' });
  res.end();
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.avif': 'image/avif' };
const FICHE = `/?apports=essai&spot=${encodeURIComponent(SPOT)}`;

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, ICI);
    if (url.pathname.startsWith('/api/')) return await versWorker(req, res, url);
    if (url.pathname === '/__essai/membre') return await connecter(res, MEMBRE, FICHE);
    if (url.pathname === '/__essai/nouveau') return await connecter(res, `nouveau${++nouveaux}@example.com`, FICHE);
    if (url.pathname === '/__essai/fondateur') return await connecter(res, OWNER, '/api/v1/moderation/page');
    if (url.pathname === '/__essai/parle') return await connecter(res, MEMBRE, '/?apports=essai');
    if (url.pathname === '/__essai/visiteur') { res.writeHead(302, { location: FICHE }); res.end(); return; }
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end(); return; }
    let file = path.normalize(path.join(root, rel));
    if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403); res.end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (/\/(\.git|server|node_modules|\.wrangler|tests|scripts)(\/|$)/.test('/' + path.relative(root, file).replace(/\\/g, '/')) || !fs.existsSync(file)) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Erreur de l’essai : ' + (e && e.message));
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`\nEssai « Ajouté par les membres » (exemples locaux, rien n'est publié) :`);
  console.log(`  membre connecté : ${ICI}/__essai/membre`);
  console.log(`  compte sans profil : ${ICI}/__essai/nouveau`);
  console.log(`  visiteur        : ${ICI}/__essai/visiteur`);
  console.log(`  page de relecture du fondateur : ${ICI}/__essai/fondateur`);
  console.log(`  « Proposer un spot » (onglet Parle-nous) : ${ICI}/__essai/parle`);
  console.log(`Arrêt : Ctrl+C.\n`);
});
