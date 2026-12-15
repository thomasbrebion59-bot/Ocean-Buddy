// C. Tribu de voyage partagée (TRIBU-CONTRAT.md § C). Fermé par défaut : TRIBUS_OUVERTES = "1" et le secret TRIBUS_LIEN_CLE.
//
// Règles tenues ici :
//   - 2 à 8 membres, créateur compris ; on n'entre que par un lien signé (src/tribus-lien.js), de 1 à 7 jours, révocable ;
//     pas d'annuaire, pas de recherche, pas de tribu publique, aucun compteur hors de la tribu ;
//   - entrer ou créer demande un compte ET un profil (règles acceptées, 15 ans et plus) ;
//   - entre membres : surnom propre à la tribu et empreinte « tribu|<id>|<sub> », jamais le pseudo public ni le user_id ;
//   - pas de fil de discussion, pas de photo, pas de message : seuls textes = nom, surnoms, objets du sac (filtrés) ;
//   - « pas membre » et « n'existe pas » répondent tous deux 404 : on ne confirme jamais l'existence d'une tribu ;
//   - jamais dans le connecteur MCP, une notification, un export public ni une recherche.

import { spotConnu } from "./retours.js";
import { filtrerConseil } from "./retours-filtre.js";
import { signerJeton, lireJeton, signatureValide, lienInvitation, datesCommunes, dateValide } from "./tribus-lien.js";
import { tablesGens, exiger18 } from "./age.js";
import { configCommunaute, tablesCommunaute, outilsCommunaute, erreur, absent, jour, idAleatoire, idRe, MIN, HOUR, DAY, SPOT_RE, MOTIFS_CONTENU } from "./communaute.js";

export const MEMBRES_MAX = 8;
export const SPOTS_MAX = 20;
export const SAC_MAX = 60;
export const DISPOS_MAX = 3;
export const INVITATION_JOURS_MAX = 7;
export const INVITATION_JOURS_DEFAUT = 3;
export const LIENS_ACTIFS_MAX = 5;
export const TRIBUS_PAR_MEMBRE = 20;
export const INACTIVE_MS = 548 * DAY; // 18 mois
export const FERMETURE_VUE_MS = 30 * DAY; // « fermée par la modération » reste lisible 30 jours
const T_RE = idRe("t"), I_RE = idRe("i"), O_RE = idRe("o");
const CLE_SAC_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const H_RE = /^[0-9a-f]{20}$/;
const MOTIFS = MOTIFS_CONTENU.filter((m) => m !== "local");

export function routesTribus(t) {
  const { json, limit, guardCall, HttpError, logEvent, requireUser } = t;
  const o = outilsCommunaute(t);
  const fermees = () => new HttpError(503, "tribus_fermees");
  const introuvable = () => new HttpError(404, "introuvable");
  async function ouvert(ctx) {
    const cfg = configCommunaute(ctx.env);
    if (!cfg.tribus) throw fermees();
    if (!(await tablesCommunaute(ctx.env.DB))) {
      logEvent({ evt: "tribus", reason: "migration_absente" });
      throw fermees();
    }
    return cfg;
  }
  /** Texte d'une tribu (nom, surnom, objet) : même filtre que les conseils, réglé à la longueur du champ. */
  function texte(brut, max, code) {
    const f = filtrerConseil(brut, { max, min: 1 });
    if (!f.ok || !f.texte) throw erreur(HttpError, code === "surnom_refuse" ? 400 : 422, code, { raison: f.ok ? "longueur" : f.raison });
    return f.texte;
  }
  async function membreOu404(ctx, tribu, sub) {
    if (typeof tribu !== "string" || !T_RE.test(tribu)) throw introuvable();
    const m = await ctx.env.DB.prepare("SELECT role FROM tribu_membres WHERE tribu_id = ?1 AND user_id = ?2").bind(tribu, sub).first();
    if (!m) throw introuvable();
    return m;
  }
  /** Écriture dans une tribu : 20 par minute et 500 par jour et par compte, 300 par jour et par tribu, budget global du
   *  jour ; rev monte. */
  async function ecriture(ctx, cfg, tribu, sub) {
    await o.ecritures(ctx, sub);
    await limit(ctx, "tribus-ecrire-compte", sub, [[cfg.tribusEcrituresCompte, DAY]]);
    await limit(ctx, "tribus-ecrire", tribu, [[300, DAY]]);
    if (!(await guardCall(ctx.env, `day:tribus-ecritures:${jour(ctx.now())}`, "/budget", { limit: cfg.tribusEcrituresBudget })).ok) {
      logEvent({ evt: "tribus", status: 503, reason: "plafond_ecritures" });
      throw new HttpError(503, "tribus_pleines");
    }
    return ctx.env.DB.prepare("UPDATE tribus SET rev = rev + 1, maj_le = ?2 WHERE id = ?1").bind(tribu, ctx.now());
  }
  const nombreTribus = async (db, sub) => (await db.prepare("SELECT COUNT(*) AS n FROM tribu_membres WHERE user_id = ?1").bind(sub).first()).n;

  /** La tribu vue par un de ses membres. */
  async function vue(ctx, tribu, sub) {
    const db = ctx.env.DB;
    const tr = await db.prepare("SELECT * FROM tribus WHERE id = ?1").bind(tribu).first();
    if (!tr) throw introuvable();
    const { results: membres } = await db.prepare("SELECT user_id, role, surnom, rejoint_le FROM tribu_membres WHERE tribu_id = ?1 ORDER BY rejoint_le, surnom").bind(tribu).all();
    const moi = membres.find((m) => m.user_id === sub);
    if (!moi) throw introuvable();
    const h = new Map();
    for (const m of membres) h.set(m.user_id, await o.empreinteTribu(ctx, tribu, m.user_id));
    const mh = async (s) => (s ? h.get(s) ?? (await o.empreinteTribu(ctx, tribu, s)) : null);
    const { results: spots } = await db.prepare(
      `SELECT s.spot_id, s.ajoute_par, s.cree_le, (SELECT COUNT(*) FROM tribu_votes v WHERE v.tribu_id = s.tribu_id AND v.spot_id = s.spot_id AND v.pouce = 1) AS pour,
         (SELECT COUNT(*) FROM tribu_votes v WHERE v.tribu_id = s.tribu_id AND v.spot_id = s.spot_id AND v.pouce = -1) AS contre,
         (SELECT pouce FROM tribu_votes v WHERE v.tribu_id = s.tribu_id AND v.spot_id = s.spot_id AND v.user_id = ?2) AS mon_vote
       FROM tribu_spots s WHERE s.tribu_id = ?1 ORDER BY s.cree_le`,
    ).bind(tribu, sub).all();
    const { results: dispos } = await db.prepare("SELECT user_id, rang, debut, fin FROM tribu_dispos WHERE tribu_id = ?1 ORDER BY debut, rang").bind(tribu).all();
    const { results: sac } = await db.prepare("SELECT * FROM tribu_sac WHERE tribu_id = ?1 ORDER BY cree_le, id").bind(tribu).all();
    const { results: pepites } = await db.prepare(
      "SELECT pt.pepite_id FROM pepite_tribus pt JOIN pepites g ON g.id = pt.pepite_id WHERE pt.tribu_id = ?1 AND g.statut = 'publiee' AND g.user_id IN (SELECT user_id FROM tribu_membres WHERE tribu_id = ?1) ORDER BY pt.cree_le",
    ).bind(tribu).all();
    const d = [];
    for (const x of dispos) d.push({ m: await mh(x.user_id), debut: x.debut, fin: x.fin });
    const s = [];
    for (const x of spots) s.push({ spot: x.spot_id, pour: x.pour, contre: x.contre, monVote: x.mon_vote ?? 0, ajoutePar: await mh(x.ajoute_par) });
    const objets = [];
    for (const x of sac) objets.push({ id: x.id, cle: x.cle, libelle: x.libelle, quantite: x.quantite, prisPar: await mh(x.pris_par), coche: x.coche === 1, ajoutePar: await mh(x.ajoute_par) });
    return {
      id: tr.id, nom: tr.nom, debut: tr.debut, fin: tr.fin, role: moi.role,
      membres: membres.map((m) => ({ m: h.get(m.user_id), surnom: m.surnom, role: m.role, moi: m.user_id === sub })),
      spots: s, dispos: d, datesCommunes: datesCommunes(d), sac: objets, pepites: pepites.map((x) => x.pepite_id), rev: tr.rev,
    };
  }

  // ---------- lecture ----------
  async function etat(ctx) {
    const ok = configCommunaute(ctx.env).tribus && (await tablesCommunaute(ctx.env.DB));
    return json(200, { ouvert: ok, membresMax: MEMBRES_MAX, spotsMax: SPOTS_MAX, sacMax: SAC_MAX, invitationJoursMax: INVITATION_JOURS_MAX }, { "cache-control": "public, max-age=60" });
  }
  async function liste(ctx) {
    const u = await requireUser(ctx);
    if (!configCommunaute(ctx.env).tribus || !(await tablesCommunaute(ctx.env.DB))) return json(200, { ouvert: false, tribus: [], fermees: [] });
    await limit(ctx, "tribus-lire", u.sub, [[120, MIN]]);
    // Tribus fermées par la modération ces 30 derniers jours : l'id seul (aucun nom gardé), pour le message.
    const { results: fermees } = await ctx.env.DB.prepare("SELECT tribu_id FROM tribu_fermetures WHERE user_id = ?1 AND le >= ?2 ORDER BY le DESC LIMIT 20")
      .bind(u.sub, ctx.now() - FERMETURE_VUE_MS).all();
    const { results } = await ctx.env.DB.prepare(
      `SELECT t.id, t.nom, t.debut, t.fin, t.rev, m.role, (SELECT COUNT(*) FROM tribu_membres x WHERE x.tribu_id = t.id) AS membres
       FROM tribu_membres m JOIN tribus t ON t.id = m.tribu_id WHERE m.user_id = ?1 ORDER BY t.maj_le DESC LIMIT 50`,
    ).bind(u.sub).all();
    return json(200, { ouvert: true, tribus: results.map((x) => ({ id: x.id, nom: x.nom, membres: x.membres, role: x.role, debut: x.debut, fin: x.fin, rev: x.rev })),
      fermees: fermees.map((x) => x.tribu_id) },
      { "cache-control": "private, no-store" });
  }
  async function une(ctx) {
    const u = await requireUser(ctx);
    if (!configCommunaute(ctx.env).tribus || !(await tablesCommunaute(ctx.env.DB))) return json(200, { ouvert: false, tribu: null });
    await limit(ctx, "tribus-lire", u.sub, [[120, MIN]]);
    const id = ctx.url.searchParams.get("id") ?? "";
    // Ancien membre d'une tribu fermée par la modération : 410 tribu_fermee (les autres : 404, comme toujours).
    if (T_RE.test(id) && (await ctx.env.DB.prepare("SELECT 1 AS x FROM tribu_fermetures WHERE tribu_id = ?1 AND user_id = ?2 AND le >= ?3").bind(id, u.sub, ctx.now() - FERMETURE_VUE_MS).first()))
      throw new HttpError(410, "tribu_fermee");
    await membreOu404(ctx, id, u.sub);
    return json(200, { tribu: await vue(ctx, id, u.sub) }, { "cache-control": "private, no-store" });
  }

  // ---------- créer, modifier, supprimer ----------
  /** Tribus : 18 ans et plus (GENS-CONTRAT.md § 3.1), un groupe fait entrer des inconnus. 403 age_18_requis. */
  async function majeur(ctx, p) {
    if (await tablesGens(ctx.env.DB)) exiger18(p, HttpError);
  }
  async function creer(ctx) {
    const cfg = await ouvert(ctx);
    const { u, p } = await o.ecrivain(ctx);
    await majeur(ctx, p);
    const body = await o.lireCorps(ctx, 512);
    if (typeof body.id !== "string" || !T_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
    const nom = texte(body.nom, 40, "texte_refuse");
    const surnom = texte(body.surnom, 20, "surnom_refuse");
    const db = ctx.env.DB, now = ctx.now();
    const deja = await db.prepare("SELECT 1 AS x FROM tribus WHERE id = ?1").bind(body.id).first();
    if (deja) {
      if (await db.prepare("SELECT 1 AS x FROM tribu_membres WHERE tribu_id = ?1 AND user_id = ?2").bind(body.id, u.sub).first())
        return json(200, { tribu: await vue(ctx, body.id, u.sub) });
      throw new HttpError(409, "deja_publie");
    }
    if ((await nombreTribus(db, u.sub)) >= TRIBUS_PAR_MEMBRE) throw new HttpError(409, "tribus_max");
    await o.ecritures(ctx, u.sub);
    await limit(ctx, "tribus-creer", u.sub, [[3, DAY]]);
    if (!(await guardCall(ctx.env, `day:tribus:${jour(now)}`, "/budget", { limit: cfg.tribusBudget })).ok) {
      logEvent({ evt: "tribus", status: 503, reason: "plafond_jour" });
      throw new HttpError(503, "tribus_pleines");
    }
    try {
      await db.batch([
        db.prepare("INSERT INTO tribus (id, nom, rev, cree_le, maj_le) VALUES (?1, ?2, 1, ?3, ?3)").bind(body.id, nom, now),
        db.prepare("INSERT INTO tribu_membres (tribu_id, user_id, role, surnom, rejoint_le) VALUES (?1, ?2, 'createur', ?3, ?4)").bind(body.id, u.sub, surnom, now),
      ]);
    } catch {
      throw new HttpError(409, "deja_publie");
    }
    logEvent({ evt: "tribus", status: 201, reason: "creee" });
    return json(201, { tribu: await vue(ctx, body.id, u.sub) });
  }
  async function modifier(ctx) {
    const cfg = await ouvert(ctx);
    const { u } = await o.ecrivain(ctx); // compte restreint ou règles périmées : plus d'écriture (quitter et exclure restent)
    const id = ctx.url.searchParams.get("id") ?? "";
    const m = await membreOu404(ctx, id, u.sub);
    const body = await o.lireCorps(ctx, 512);
    const sets = [], args = [id];
    if (!absent(body.nom)) {
      args.push(texte(body.nom, 40, "texte_refuse"));
      sets.push(`nom = ?${args.length}`);
    }
    if (Object.hasOwn(body, "debut") || Object.hasOwn(body, "fin")) {
      if (m.role !== "createur") throw new HttpError(403, "role_requis");
      const debut = body.debut ?? null, fin = body.fin ?? null;
      if ((debut !== null && !dateValide(debut)) || (fin !== null && !dateValide(fin)) || (debut && fin && fin < debut)) throw new HttpError(400, "champ_invalide");
      args.push(debut, fin);
      sets.push(`debut = ?${args.length - 1}`, `fin = ?${args.length}`);
    }
    if (!sets.length) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    const rev = await ecriture(ctx, cfg, id, u.sub);
    await db.batch([db.prepare(`UPDATE tribus SET ${sets.join(", ")} WHERE id = ?1`).bind(...args), rev]);
    return json(200, { tribu: await vue(ctx, id, u.sub) });
  }
  async function supprimer(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) throw fermees();
    const u = await requireUser(ctx);
    const id = ctx.url.searchParams.get("id") ?? "";
    const m = await membreOu404(ctx, id, u.sub);
    if (m.role !== "createur") throw new HttpError(403, "role_requis");
    await o.ecritures(ctx, u.sub);
    const db = ctx.env.DB;
    await db.batch(effacerTribu(db, id));
    logEvent({ evt: "tribus", status: 200, reason: "supprimee" });
    return json(200, { ok: true });
  }

  // ---------- invitations ----------
  async function inviter(ctx) {
    const cfg = await ouvert(ctx);
    const { u } = await o.ecrivain(ctx); // compte restreint ou règles périmées : plus d'écriture (quitter et exclure restent)
    const body = await o.lireCorps(ctx, 256);
    const m = await membreOu404(ctx, body.tribu, u.sub);
    if (m.role !== "createur") throw new HttpError(403, "role_requis");
    const jours = absent(body.jours) ? INVITATION_JOURS_DEFAUT : body.jours;
    if (!Number.isInteger(jours) || jours < 1 || jours > INVITATION_JOURS_MAX) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM tribu_membres WHERE tribu_id = ?1").bind(body.tribu).first();
    if (n >= MEMBRES_MAX) throw new HttpError(409, "tribu_complete");
    const libres = MEMBRES_MAX - n;
    const places = absent(body.places) ? Math.min(7, libres) : body.places;
    if (!Number.isInteger(places) || places < 1 || places > 7) throw new HttpError(400, "champ_invalide");
    if (places > libres) throw new HttpError(409, "tribu_complete");
    const { n: actifs } = await db.prepare("SELECT COUNT(*) AS n FROM tribu_invitations WHERE tribu_id = ?1 AND revoque_le IS NULL AND expire_le > ?2 AND utilisees < places")
      .bind(body.tribu, now).first();
    if (actifs >= LIENS_ACTIFS_MAX) throw new HttpError(409, "liens_max");
    await limit(ctx, "tribus-lien", body.tribu, [[10, DAY]]);
    const rev = await ecriture(ctx, cfg, body.tribu, u.sub);
    const id = idAleatoire("i_");
    const expire = Math.floor((now + jours * DAY) / 1000);
    await db.batch([
      db.prepare("INSERT INTO tribu_invitations (id, tribu_id, cree_par, expire_le, places, cree_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(id, body.tribu, u.sub, expire * 1000, places, now),
      rev,
    ]);
    const jeton = await signerJeton(cfg.cleLien, { invitation: id, tribu: body.tribu, expire });
    return json(201, { id, lien: lienInvitation(jeton), expireLe: expire * 1000, places }, { "cache-control": "private, no-store" });
  }
  async function invitations(ctx) {
    const u = await requireUser(ctx);
    if (!configCommunaute(ctx.env).tribus || !(await tablesCommunaute(ctx.env.DB))) return json(200, { ouvert: false, invitations: [] });
    const tribu = ctx.url.searchParams.get("tribu") ?? "";
    const m = await membreOu404(ctx, tribu, u.sub);
    if (m.role !== "createur") throw new HttpError(403, "role_requis");
    const { results } = await ctx.env.DB.prepare("SELECT id, expire_le, places, utilisees, revoque_le FROM tribu_invitations WHERE tribu_id = ?1 ORDER BY cree_le DESC LIMIT 50").bind(tribu).all();
    return json(200, { invitations: results.map((x) => ({ id: x.id, expireLe: x.expire_le, places: x.places, utilisees: x.utilisees, revoquee: x.revoque_le !== null })) },
      { "cache-control": "private, no-store" });
  }
  async function revoquer(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) throw fermees();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    if (typeof body.invitation !== "string" || !I_RE.test(body.invitation)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    const inv = await db.prepare("SELECT i.id FROM tribu_invitations i JOIN tribu_membres m ON m.tribu_id = i.tribu_id WHERE i.id = ?1 AND m.user_id = ?2 AND m.role = 'createur'")
      .bind(body.invitation, u.sub).first();
    if (!inv) throw introuvable();
    await o.ecritures(ctx, u.sub);
    await db.prepare("UPDATE tribu_invitations SET revoque_le = ?2 WHERE id = ?1 AND revoque_le IS NULL").bind(inv.id, ctx.now()).run();
    return json(200, { ok: true });
  }

  /**
   * Vérifications du lien, dans l'ordre du contrat : forme, signature (temps constant, id de la tribu lu en base),
   * expiration, révocation, places, tribu complète. Renvoie { inv, membres }.
   */
  async function verifierLien(ctx, cfg, jeton) {
    const j = lireJeton(jeton);
    if (!j) throw new HttpError(400, "lien_invalide");
    const db = ctx.env.DB;
    const inv = await db.prepare("SELECT * FROM tribu_invitations WHERE id = ?1").bind(j.invitation).first();
    // Invitation inconnue : on compare quand même une signature (même travail) avant de refuser.
    const ok = await signatureValide(cfg.cleLien, { invitation: j.invitation, tribu: inv?.tribu_id ?? "t_inconnue0000000000", expire: j.expire, sig: j.sig });
    if (!inv || !ok || inv.expire_le !== j.expire * 1000) throw new HttpError(400, "lien_invalide");
    if (inv.expire_le <= ctx.now()) throw new HttpError(410, "lien_expire");
    if (inv.revoque_le !== null || inv.utilisees >= inv.places) throw new HttpError(410, "lien_revoque");
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM tribu_membres WHERE tribu_id = ?1").bind(inv.tribu_id).first();
    if (n >= MEMBRES_MAX) throw new HttpError(409, "tribu_complete");
    return { inv, membres: n };
  }
  /** Un membre exclu ne revient pas par un lien, même encore valable : il lit « lien plus actif », rien de plus. */
  async function pasExclu(ctx, tribu, sub) {
    if (await ctx.env.DB.prepare("SELECT 1 AS x FROM tribu_exclus WHERE tribu_id = ?1 AND user_id = ?2").bind(tribu, sub).first()) throw new HttpError(410, "lien_revoque");
  }
  async function essaisLien(ctx, sub) {
    await limit(ctx, "tribus-lien-essai", sub, [[10, HOUR]]);
    await limit(ctx, "tribus-lien-essai-ip", ctx.ip, [[20, HOUR]]);
  }
  /** Avant d'entrer : le nom de la tribu et le nombre de membres, rien d'autre. */
  async function apercu(ctx) {
    const cfg = await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 512);
    await essaisLien(ctx, u.sub);
    const { inv, membres } = await verifierLien(ctx, cfg, body.jeton);
    await pasExclu(ctx, inv.tribu_id, u.sub);
    const tr = await ctx.env.DB.prepare("SELECT nom FROM tribus WHERE id = ?1").bind(inv.tribu_id).first();
    return json(200, { nom: tr.nom, membres, places: Math.min(inv.places - inv.utilisees, MEMBRES_MAX - membres) }, { "cache-control": "private, no-store" });
  }
  async function rejoindre(ctx) {
    const cfg = await ouvert(ctx);
    const { u, p } = await o.ecrivain(ctx);
    await majeur(ctx, p);
    const body = await o.lireCorps(ctx, 512);
    await essaisLien(ctx, u.sub);
    const { inv } = await verifierLien(ctx, cfg, body.jeton);
    await pasExclu(ctx, inv.tribu_id, u.sub);
    const db = ctx.env.DB, now = ctx.now();
    if (await db.prepare("SELECT 1 AS x FROM tribu_membres WHERE tribu_id = ?1 AND user_id = ?2").bind(inv.tribu_id, u.sub).first()) throw new HttpError(409, "deja_membre");
    const surnom = texte(body.surnom, 20, "surnom_refuse");
    if ((await nombreTribus(db, u.sub)) >= TRIBUS_PAR_MEMBRE) throw new HttpError(409, "tribus_max");
    const rev = await ecriture(ctx, cfg, inv.tribu_id, u.sub);
    // Atomique (un seul lot) : entrer seulement s'il reste une place sur le lien ET dans la tribu ; puis compter la place.
    await db.batch([
      db.prepare(`INSERT INTO tribu_membres (tribu_id, user_id, role, surnom, rejoint_le) SELECT ?1, ?2, 'membre', ?3, ?4
        WHERE (SELECT COUNT(*) FROM tribu_membres WHERE tribu_id = ?1) < ?6
          AND EXISTS (SELECT 1 FROM tribu_invitations WHERE id = ?5 AND revoque_le IS NULL AND expire_le > ?4 AND utilisees < places)`)
        .bind(inv.tribu_id, u.sub, surnom, now, inv.id, MEMBRES_MAX),
      db.prepare("UPDATE tribu_invitations SET utilisees = utilisees + 1 WHERE id = ?1 AND EXISTS (SELECT 1 FROM tribu_membres WHERE tribu_id = ?2 AND user_id = ?3 AND rejoint_le = ?4)")
        .bind(inv.id, inv.tribu_id, u.sub, now),
      rev,
    ]);
    if (!(await db.prepare("SELECT 1 AS x FROM tribu_membres WHERE tribu_id = ?1 AND user_id = ?2").bind(inv.tribu_id, u.sub).first())) {
      const { n } = await db.prepare("SELECT COUNT(*) AS n FROM tribu_membres WHERE tribu_id = ?1").bind(inv.tribu_id).first();
      throw new HttpError(n >= MEMBRES_MAX ? 409 : 410, n >= MEMBRES_MAX ? "tribu_complete" : "lien_revoque");
    }
    logEvent({ evt: "tribus", status: 200, reason: "rejointe" });
    return json(200, { tribu: await vue(ctx, inv.tribu_id, u.sub) });
  }

  // ---------- contenu ----------
  async function spots(ctx) {
    const cfg = await ouvert(ctx);
    const { u } = await o.ecrivain(ctx); // compte restreint ou règles périmées : plus d'écriture (quitter et exclure restent)
    const body = await o.lireCorps(ctx, 256);
    const m = await membreOu404(ctx, body.tribu, u.sub);
    if (typeof body.spot !== "string" || !SPOT_RE.test(body.spot)) throw new HttpError(400, "champ_invalide");
    if (!absent(body.retirer) && typeof body.retirer !== "boolean") throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB, now = ctx.now();
    if (body.retirer === true) {
      const s = await db.prepare("SELECT ajoute_par FROM tribu_spots WHERE tribu_id = ?1 AND spot_id = ?2").bind(body.tribu, body.spot).first();
      if (!s) throw introuvable();
      if (s.ajoute_par !== u.sub && m.role !== "createur") throw new HttpError(403, "role_requis");
      const rev = await ecriture(ctx, cfg, body.tribu, u.sub);
      await db.batch([
        db.prepare("DELETE FROM tribu_votes WHERE tribu_id = ?1 AND spot_id = ?2").bind(body.tribu, body.spot),
        db.prepare("DELETE FROM tribu_spots WHERE tribu_id = ?1 AND spot_id = ?2").bind(body.tribu, body.spot),
        rev,
      ]);
    } else {
      if (!spotConnu(body.spot)) throw new HttpError(400, "spot_inconnu");
      const { n } = await db.prepare("SELECT COUNT(*) AS n FROM tribu_spots WHERE tribu_id = ?1").bind(body.tribu).first();
      const deja = await db.prepare("SELECT 1 AS x FROM tribu_spots WHERE tribu_id = ?1 AND spot_id = ?2").bind(body.tribu, body.spot).first();
      if (!deja) {
        if (n >= SPOTS_MAX) throw new HttpError(409, "spots_complets");
        const rev = await ecriture(ctx, cfg, body.tribu, u.sub);
        await db.batch([db.prepare("INSERT INTO tribu_spots (tribu_id, spot_id, ajoute_par, cree_le) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO NOTHING").bind(body.tribu, body.spot, u.sub, now), rev]);
      }
    }
    return json(200, { tribu: await vue(ctx, body.tribu, u.sub) });
  }
  async function votes(ctx) {
    const cfg = await ouvert(ctx);
    const { u } = await o.ecrivain(ctx); // compte restreint ou règles périmées : plus d'écriture (quitter et exclure restent)
    const body = await o.lireCorps(ctx, 256);
    await membreOu404(ctx, body.tribu, u.sub);
    if (typeof body.spot !== "string" || !SPOT_RE.test(body.spot) || ![1, -1, 0].includes(body.pouce)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    if (!(await db.prepare("SELECT 1 AS x FROM tribu_spots WHERE tribu_id = ?1 AND spot_id = ?2").bind(body.tribu, body.spot).first())) throw new HttpError(400, "spot_inconnu");
    const rev = await ecriture(ctx, cfg, body.tribu, u.sub);
    await db.batch([
      body.pouce === 0
        ? db.prepare("DELETE FROM tribu_votes WHERE tribu_id = ?1 AND spot_id = ?2 AND user_id = ?3").bind(body.tribu, body.spot, u.sub)
        : db.prepare("INSERT INTO tribu_votes (tribu_id, spot_id, user_id, pouce, cree_le) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(tribu_id, spot_id, user_id) DO UPDATE SET pouce = excluded.pouce")
          .bind(body.tribu, body.spot, u.sub, body.pouce, ctx.now()),
      rev,
    ]);
    const r = await db.prepare("SELECT SUM(CASE WHEN pouce = 1 THEN 1 ELSE 0 END) AS pour, SUM(CASE WHEN pouce = -1 THEN 1 ELSE 0 END) AS contre FROM tribu_votes WHERE tribu_id = ?1 AND spot_id = ?2")
      .bind(body.tribu, body.spot).first();
    return json(200, { spot: body.spot, pour: r?.pour ?? 0, contre: r?.contre ?? 0, monVote: body.pouce });
  }
  async function dispos(ctx) {
    const cfg = await ouvert(ctx);
    const { u } = await o.ecrivain(ctx); // compte restreint ou règles périmées : plus d'écriture (quitter et exclure restent)
    const body = await o.lireCorps(ctx, 1024);
    await membreOu404(ctx, body.tribu, u.sub);
    const liste = body.dispos;
    if (!Array.isArray(liste) || liste.length > DISPOS_MAX) throw new HttpError(400, "champ_invalide");
    const now = ctx.now(), min = jour(now - DAY), max = jour(now + 2 * 366 * DAY);
    for (const d of liste) {
      if (!d || !dateValide(d.debut) || !dateValide(d.fin) || d.fin < d.debut || d.debut < min || d.fin > max) throw new HttpError(400, "champ_invalide");
      if ((Date.parse(d.fin) - Date.parse(d.debut)) / DAY > 366) throw new HttpError(400, "champ_invalide");
    }
    const db = ctx.env.DB;
    const rev = await ecriture(ctx, cfg, body.tribu, u.sub);
    await db.batch([
      db.prepare("DELETE FROM tribu_dispos WHERE tribu_id = ?1 AND user_id = ?2").bind(body.tribu, u.sub),
      ...liste.map((d, i) => db.prepare("INSERT INTO tribu_dispos (tribu_id, user_id, rang, debut, fin) VALUES (?1, ?2, ?3, ?4, ?5)").bind(body.tribu, u.sub, i + 1, d.debut, d.fin)),
      rev,
    ]);
    return json(200, { datesCommunes: (await vue(ctx, body.tribu, u.sub)).datesCommunes });
  }
  async function sac(ctx) {
    const cfg = await ouvert(ctx);
    const { u } = await o.ecrivain(ctx); // compte restreint ou règles périmées : plus d'écriture (quitter et exclure restent)
    const body = await o.lireCorps(ctx, 512);
    const m = await membreOu404(ctx, body.tribu, u.sub);
    const db = ctx.env.DB, now = ctx.now();
    const action = body.action;
    let stmt;
    if (action === "ajouter") {
      const cle = absent(body.cle) ? null : body.cle;
      if (cle !== null && (typeof cle !== "string" || !CLE_SAC_RE.test(cle))) throw new HttpError(400, "champ_invalide");
      const libelle = absent(body.libelle) ? null : texte(body.libelle, 40, "texte_refuse");
      if (!cle && !libelle) throw new HttpError(400, "champ_invalide");
      const quantite = absent(body.quantite) ? 1 : body.quantite;
      if (!Number.isInteger(quantite) || quantite < 1 || quantite > 20) throw new HttpError(400, "champ_invalide");
      const { n } = await db.prepare("SELECT COUNT(*) AS n FROM tribu_sac WHERE tribu_id = ?1").bind(body.tribu).first();
      if (n >= SAC_MAX) throw new HttpError(409, "sac_complet");
      stmt = db.prepare("INSERT INTO tribu_sac (id, tribu_id, cle, libelle, quantite, ajoute_par, cree_le) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
        .bind(idAleatoire("o_"), body.tribu, cle, libelle, quantite, u.sub, now);
    } else if (["prendre", "lacher", "cocher", "decocher", "retirer"].includes(action)) {
      if (typeof body.id !== "string" || !O_RE.test(body.id)) throw new HttpError(400, "champ_invalide");
      const x = await db.prepare("SELECT * FROM tribu_sac WHERE id = ?1 AND tribu_id = ?2").bind(body.id, body.tribu).first();
      if (!x) throw introuvable();
      if (action === "prendre") {
        if (x.pris_par && x.pris_par !== u.sub) throw new HttpError(409, "deja_pris");
        stmt = db.prepare("UPDATE tribu_sac SET pris_par = ?2 WHERE id = ?1").bind(x.id, u.sub);
      } else if (action === "lacher") {
        if (x.pris_par !== u.sub) throw new HttpError(403, "role_requis");
        stmt = db.prepare("UPDATE tribu_sac SET pris_par = NULL WHERE id = ?1").bind(x.id);
      } else if (action === "cocher" || action === "decocher") {
        stmt = db.prepare("UPDATE tribu_sac SET coche = ?2 WHERE id = ?1").bind(x.id, action === "cocher" ? 1 : 0);
      } else {
        if (x.ajoute_par !== u.sub && m.role !== "createur") throw new HttpError(403, "role_requis");
        stmt = db.prepare("DELETE FROM tribu_sac WHERE id = ?1").bind(x.id);
      }
    } else throw new HttpError(400, "champ_invalide");
    const rev = await ecriture(ctx, cfg, body.tribu, u.sub);
    await db.batch([stmt, rev]);
    return json(200, { sac: (await vue(ctx, body.tribu, u.sub)).sac });
  }

  // ---------- quitter, exclure, signaler ----------
  async function quitter(ctx) {
    if (!(await tablesCommunaute(ctx.env.DB))) throw fermees();
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    await membreOu404(ctx, body.tribu, u.sub);
    await o.ecritures(ctx, u.sub);
    const db = ctx.env.DB;
    await db.batch(departMembre(db, body.tribu, u.sub, ctx.now()));
    return json(200, { ok: true });
  }
  async function exclure(ctx) {
    const cfg = await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 256);
    const m = await membreOu404(ctx, body.tribu, u.sub);
    if (m.role !== "createur") throw new HttpError(403, "role_requis");
    if (typeof body.membre !== "string" || !H_RE.test(body.membre)) throw new HttpError(400, "champ_invalide");
    const db = ctx.env.DB;
    const { results } = await db.prepare("SELECT user_id FROM tribu_membres WHERE tribu_id = ?1").bind(body.tribu).all();
    let cible = null;
    for (const r of results) if ((await o.empreinteTribu(ctx, body.tribu, r.user_id)) === body.membre) cible = r.user_id;
    if (!cible) throw introuvable();
    if (cible === u.sub) throw new HttpError(400, "champ_invalide");
    const rev = await ecriture(ctx, cfg, body.tribu, u.sub);
    await db.batch([
      ...departMembre(db, body.tribu, cible, ctx.now()),
      db.prepare("INSERT INTO tribu_exclus (tribu_id, user_id, le) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING").bind(body.tribu, cible, ctx.now()),
      rev,
    ]);
    logEvent({ evt: "tribus", status: 200, reason: "exclusion" });
    return json(200, { tribu: await vue(ctx, body.tribu, u.sub) });
  }
  async function signaler(ctx) {
    await ouvert(ctx);
    const u = await requireUser(ctx);
    const body = await o.lireCorps(ctx, 6144); // explication d'un contenu illégal : 1 000 caractères au plus
    await membreOu404(ctx, body.tribu, u.sub);
    if (!MOTIFS.includes(body.motif)) throw new HttpError(400, "champ_invalide");
    const precision = o.precisionDe(body);
    const illegal = await o.illegalDe(ctx, body, u);
    await limit(ctx, "tribus-signaler", u.sub, [[5, DAY]]);
    const { accuse } = await o.signalerContenu(ctx, { type: "tribu", id: body.tribu, u, motif: body.motif, precision, illegal });
    return json(202, accuse ? { ok: true, accuse } : { ok: true });
  }

  return {
    "GET /api/v1/tribus/etat": ["tribus_etat", etat, { csrf: false }],
    "GET /api/v1/tribus": ["tribus_liste", liste, { csrf: false }],
    "POST /api/v1/tribus": ["tribus_creer", creer],
    "GET /api/v1/tribus/une": ["tribus_une", une, { csrf: false }],
    "PUT /api/v1/tribus/une": ["tribus_modifier", modifier],
    "DELETE /api/v1/tribus/une": ["tribus_supprimer", supprimer],
    "POST /api/v1/tribus/invitations": ["tribus_inviter", inviter],
    "GET /api/v1/tribus/invitations": ["tribus_invitations", invitations, { csrf: false }],
    "POST /api/v1/tribus/invitations/revoquer": ["tribus_revoquer", revoquer],
    "POST /api/v1/tribus/apercu": ["tribus_apercu", apercu],
    "POST /api/v1/tribus/rejoindre": ["tribus_rejoindre", rejoindre],
    "POST /api/v1/tribus/spots": ["tribus_spots", spots],
    "POST /api/v1/tribus/votes": ["tribus_votes", votes],
    "POST /api/v1/tribus/dispos": ["tribus_dispos", dispos],
    "POST /api/v1/tribus/sac": ["tribus_sac", sac],
    "POST /api/v1/tribus/quitter": ["tribus_quitter", quitter],
    "POST /api/v1/tribus/exclure": ["tribus_exclure", exclure],
    "POST /api/v1/tribus/signaler": ["tribus_signaler", signaler],
  };
}

/** Effacement complet d'une tribu (supprimer, masquer par la modération) : tout part, liens compris. */
export function effacerTribu(db, id) {
  return [
    db.prepare("DELETE FROM pepite_tribus WHERE tribu_id = ?1").bind(id),
    db.prepare("DELETE FROM tribu_votes WHERE tribu_id = ?1").bind(id),
    db.prepare("DELETE FROM tribu_spots WHERE tribu_id = ?1").bind(id),
    db.prepare("DELETE FROM tribu_dispos WHERE tribu_id = ?1").bind(id),
    db.prepare("DELETE FROM tribu_sac WHERE tribu_id = ?1").bind(id),
    db.prepare("DELETE FROM tribu_invitations WHERE tribu_id = ?1").bind(id),
    db.prepare("DELETE FROM tribu_exclus WHERE tribu_id = ?1").bind(id),
    db.prepare("DELETE FROM tribu_membres WHERE tribu_id = ?1").bind(id),
    db.prepare("DELETE FROM signalements_contenus WHERE cible_type = 'tribu' AND cible_id = ?1").bind(id),
    db.prepare("DELETE FROM tribus WHERE id = ?1").bind(id),
  ];
}

/**
 * Départ d'un membre (il quitte ou il est exclu) : ses votes, ses disponibilités et les objets qu'il a ajoutés sont effacés,
 * ses pépites ne sont plus partagées avec cette tribu, les accès qu'il tenait de la tribu disparaissent avec son départ.
 * Créateur qui part : le rôle passe au plus ancien membre. Dernier membre : la tribu est effacée.
 */
export function departMembre(db, tribu, sub, now) {
  return [
    db.prepare(`UPDATE tribu_membres SET role = 'createur' WHERE tribu_id = ?1 AND user_id = (
        SELECT user_id FROM tribu_membres WHERE tribu_id = ?1 AND user_id <> ?2 ORDER BY rejoint_le, user_id LIMIT 1)
      AND EXISTS (SELECT 1 FROM tribu_membres WHERE tribu_id = ?1 AND user_id = ?2 AND role = 'createur')`).bind(tribu, sub),
    db.prepare("DELETE FROM tribu_votes WHERE tribu_id = ?1 AND user_id = ?2").bind(tribu, sub),
    db.prepare("DELETE FROM tribu_dispos WHERE tribu_id = ?1 AND user_id = ?2").bind(tribu, sub),
    db.prepare("DELETE FROM tribu_sac WHERE tribu_id = ?1 AND ajoute_par = ?2").bind(tribu, sub),
    db.prepare("UPDATE tribu_sac SET pris_par = NULL WHERE tribu_id = ?1 AND pris_par = ?2").bind(tribu, sub),
    db.prepare("UPDATE tribu_spots SET ajoute_par = COALESCE((SELECT user_id FROM tribu_membres WHERE tribu_id = ?1 AND user_id <> ?2 ORDER BY rejoint_le, user_id LIMIT 1), ajoute_par) WHERE tribu_id = ?1 AND ajoute_par = ?2").bind(tribu, sub),
    db.prepare("DELETE FROM tribu_invitations WHERE tribu_id = ?1 AND cree_par = ?2").bind(tribu, sub),
    db.prepare("DELETE FROM pepite_tribus WHERE tribu_id = ?1 AND pepite_id IN (SELECT id FROM pepites WHERE user_id = ?2)").bind(tribu, sub),
    db.prepare("DELETE FROM tribu_membres WHERE tribu_id = ?1 AND user_id = ?2").bind(tribu, sub),
    ...effacerTribuSiVide(db, tribu),
    db.prepare("UPDATE tribus SET rev = rev + 1, maj_le = ?2 WHERE id = ?1").bind(tribu, now),
  ];
}
function effacerTribuSiVide(db, tribu) {
  const vide = "NOT EXISTS (SELECT 1 FROM tribu_membres WHERE tribu_id = ?1)";
  return ["pepite_tribus", "tribu_votes", "tribu_spots", "tribu_dispos", "tribu_sac", "tribu_invitations", "tribu_exclus"]
    .map((tb) => db.prepare(`DELETE FROM ${tb} WHERE tribu_id = ?1 AND ${vide}`).bind(tribu))
    .concat([
      db.prepare(`DELETE FROM signalements_contenus WHERE cible_type = 'tribu' AND cible_id = ?1 AND ${vide}`).bind(tribu),
      db.prepare(`DELETE FROM tribus WHERE id = ?1 AND ${vide}`).bind(tribu),
    ]);
}

/** Suppression du compte (TRIBU-CONTRAT.md § D, C) : rôle transmis au plus ancien, tribu restée seule effacée. */
export function instructionsSuppressionTribus(db, sub) {
  const p = (sql) => db.prepare(sql).bind(sub);
  const seules = "SELECT tribu_id FROM tribu_membres m WHERE m.user_id = ?1 AND (SELECT COUNT(*) FROM tribu_membres x WHERE x.tribu_id = m.tribu_id) = 1";
  return [
    p(`UPDATE tribu_membres SET role = 'createur' WHERE role = 'membre' AND (tribu_id, user_id) IN (
         SELECT m.tribu_id, (SELECT x.user_id FROM tribu_membres x WHERE x.tribu_id = m.tribu_id AND x.user_id <> ?1 ORDER BY x.rejoint_le, x.user_id LIMIT 1)
         FROM tribu_membres m WHERE m.user_id = ?1 AND m.role = 'createur')`),
    ...["pepite_tribus", "tribu_votes", "tribu_spots", "tribu_dispos", "tribu_sac", "tribu_invitations", "tribu_exclus"].map((tb) => p(`DELETE FROM ${tb} WHERE tribu_id IN (${seules})`)),
    p(`DELETE FROM signalements_contenus WHERE cible_type = 'tribu' AND cible_id IN (${seules})`),
    p(`DELETE FROM tribus WHERE id IN (${seules})`), // ON DELETE CASCADE vide tribu_membres
    p("DELETE FROM tribu_votes WHERE user_id = ?1"),
    p("DELETE FROM tribu_dispos WHERE user_id = ?1"),
    p("DELETE FROM tribu_sac WHERE ajoute_par = ?1"),
    p("UPDATE tribu_sac SET pris_par = NULL WHERE pris_par = ?1"),
    p("DELETE FROM tribu_spots WHERE ajoute_par = ?1"),
    p("DELETE FROM tribu_invitations WHERE cree_par = ?1"),
    p("DELETE FROM tribu_exclus WHERE user_id = ?1"),
    p("DELETE FROM tribu_fermetures WHERE user_id = ?1"),
    p("DELETE FROM tribu_membres WHERE user_id = ?1"),
  ];
}

/** Tâche de nuit : invitations expirées depuis 7 jours, avis « fermée par la modération » de plus de 30 jours, tribus sans écriture depuis 18 mois et dont la date de fin est passée. */
export function nuitTribus(db, now) {
  const mortes = "SELECT id FROM tribus WHERE maj_le < ?1 AND (fin IS NULL OR fin < ?2)";
  return [
    db.prepare("DELETE FROM tribu_invitations WHERE expire_le < ?1").bind(now - 7 * DAY),
    db.prepare("DELETE FROM tribu_fermetures WHERE le < ?1").bind(now - FERMETURE_VUE_MS),
    ...["pepite_tribus", "tribu_votes", "tribu_spots", "tribu_dispos", "tribu_sac", "tribu_invitations", "tribu_exclus", "tribu_membres"]
      .map((tb) => db.prepare(`DELETE FROM ${tb} WHERE tribu_id IN (${mortes})`).bind(now - INACTIVE_MS, jour(now))),
    db.prepare(`DELETE FROM signalements_contenus WHERE cible_type = 'tribu' AND cible_id IN (${mortes})`).bind(now - INACTIVE_MS, jour(now)),
    db.prepare(`DELETE FROM tribus WHERE id IN (${mortes})`).bind(now - INACTIVE_MS, jour(now)),
  ];
}

/** Export : les tribus de la personne, SANS les données des autres membres. */
export async function exportTribus(db, sub) {
  const { results } = await db.prepare("SELECT t.id, t.nom, t.debut, t.fin, m.role, m.surnom FROM tribu_membres m JOIN tribus t ON t.id = m.tribu_id WHERE m.user_id = ?1 ORDER BY m.rejoint_le").bind(sub).all();
  const out = [];
  for (const x of results) {
    const { results: v } = await db.prepare("SELECT spot_id, pouce FROM tribu_votes WHERE tribu_id = ?1 AND user_id = ?2").bind(x.id, sub).all();
    const { results: d } = await db.prepare("SELECT debut, fin FROM tribu_dispos WHERE tribu_id = ?1 AND user_id = ?2 ORDER BY rang").bind(x.id, sub).all();
    const { results: s } = await db.prepare("SELECT cle, libelle, quantite FROM tribu_sac WHERE tribu_id = ?1 AND ajoute_par = ?2").bind(x.id, sub).all();
    out.push({ nom: x.nom, role: x.role, surnom: x.surnom, debut: x.debut, fin: x.fin, mesVotes: v.map((y) => ({ spot: y.spot_id, pouce: y.pouce })),
      mesDispos: d.map((y) => ({ debut: y.debut, fin: y.fin })), mesObjets: s.map((y) => ({ cle: y.cle, libelle: y.libelle, quantite: y.quantite })) });
  }
  return out;
}
