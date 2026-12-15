// Étape 2 : ce qui touche au compte et à la tâche de nuit (TRIBU-CONTRAT.md § D) : suppression du compte (instructions du
// MÊME lot que l'effacement du compte), export des données, « Masquer cet auteur » pour les nouveaux contenus, tâche de nuit.
// Sans la migration 0004 : listes vides et export null, la suppression du compte marche toujours.

import { tablesCommunaute, idRe } from "./communaute.js";
import { effacerPhotosR2 } from "./retours.js";
import { instructionsSuppressionQuestions, nuitQuestions, exportQuestions } from "./questions.js";
import { instructionsSuppressionPepites, nuitPepites, exportPepites, recalculerGardien, filtreVisible } from "./pepites.js";
import { instructionsSuppressionTribus, nuitTribus, exportTribus } from "./tribus.js";
import { tablesMotifs } from "./motifs.js";
import { instructionsSuppressionApports, nuitApports, exportApports, tablesApports } from "./apports.js";
import { instructionsSuppressionPropositions, nuitPropositions, exportPropositions } from "./propositions.js";
import { instructionsSuppressionPersonnes, exportPersonnes } from "./personnes.js";
import { instructionsSuppressionQuiYVa } from "./qui-y-va.js";
import { tablesGens, sqlMajeur } from "./age.js";

const Q_RE = idRe("q"), A_RE = idRe("a"), G_RE = idRe("g"), C_RE = idRe("c");

/** Suppression du compte : questions, pépites (fichiers R2 mis en file), tribus, signalements faits. Vide sans 0004. */
export async function instructionsSuppressionCommunaute(db, sub, now) {
  if (!(await tablesCommunaute(db))) return [];
  return [
    ...instructionsSuppressionQuestions(db, sub),
    ...instructionsSuppressionPepites(db, sub, now),
    ...instructionsSuppressionTribus(db, sub),
    ...(await instructionsSuppressionApports(db, sub)),
    ...(await instructionsSuppressionPropositions(db, sub)),
    // « Qui y va ? » (lot c) : départs, demandes, moyens ; un contact ouvert passe à « fermé » chez l'autre ; scellé gardé.
    ...(await instructionsSuppressionQuiYVa(db, sub, now)),
    // Ses signalements de personnes restent sous scellé, sans son identifiant (GENS-CONTRAT.md § 3.6) ; les autres partent.
    ...(await instructionsSuppressionPersonnes(db, sub)),
    db.prepare("DELETE FROM signalements_contenus WHERE auteur = ?1").bind(sub),
    // Badge « vérifié » : le journal garde le pseudo (jamais l'identifiant) ; il part avec le compte. Avant l'effacement du
    // profil (même lot, ordre gardé par index.js).
    db.prepare("DELETE FROM journal_moderation WHERE action IN ('verifier','retirer_verifie') AND cible = (SELECT pseudo_cle FROM profils_publics WHERE user_id = ?1)").bind(sub),
  ];
}

/** Export : null si la migration 0004 n'est pas appliquée. Jamais les données des autres membres d'une tribu. */
export async function exportCommunaute(db, sub, now = Date.now()) {
  if (!(await tablesCommunaute(db))) return null;
  const q = await exportQuestions(db, sub);
  const p = await exportPepites(db, sub);
  // Mes signalements de questions, réponses, pépites et tribus (texte écrit par moi : précision, explication d'un contenu
  // illégal et date de la case de bonne foi avec la migration 0006). Sans le champ « auteur » (mon identifiant).
  const illegal = (await tablesMotifs(db)) ? "explication, bonne_foi_le" : "NULL AS explication, NULL AS bonne_foi_le";
  // Les signalements de personnes sont dans `signalementsFaits` (sans l'identifiant de la personne visée ni le pseudo vu).
  const { results: sig } = await db.prepare(`SELECT cible_type, cible_id, motif, precision, ${illegal}, ouvert, cree_le FROM signalements_contenus WHERE auteur = ?1
    AND cible_type NOT IN ('personne','depart','demande') ORDER BY cree_le`).bind(sub).all();
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  return {
    questions: q.questions, reponses: q.reponses, mercisDonnes: [...q.mercisReponses, ...p.mercisPepites],
    pepites: p.pepites, demandesEnvoyees: p.demandesEnvoyees, demandesRecues: p.demandesRecues, alertesLocales: p.alertesLocales,
    tribus: await exportTribus(db, sub),
    // Apports aux fiches et « Merci » donnés à des apports (null sans la migration 0007).
    apports: await exportApports(db, sub),
    // Spots proposés, avec leur état et le motif d'un refus (null sans la migration 0008).
    propositions: await exportPropositions(db, sub),
    signalements: sig.map((x) => ({ cible: { type: x.cible_type, id: x.cible_id }, motif: x.motif, precision: x.precision, explication: x.explication,
      bonneFoiLe: iso(x.bonne_foi_le), ouvert: x.ouvert === 1, le: iso(x.cree_le) })),
    // Réponse d'âge, profil enrichi, signalements de personnes faits, contestations (§ 3.5). Jamais les signalements qui la visent.
    ...(await exportPersonnes(db, sub, now)),
  };
}

/**
 * Auteur d'une question, d'une réponse ou d'une pépite, pour « Masquer cet auteur » (POST /blocages). Le serveur le retrouve
 * lui-même : l'app n'envoie que l'id du contenu. Seulement un contenu que la personne qui masque VOIT (sinon null, donc 404,
 * comme s'il n'existait pas). undefined = corps invalide ; null = introuvable.
 */
export async function auteurContenu(db, body, sub) {
  if (!(await tablesCommunaute(db))) return null;
  const sel = (from, where, ...args) => db.prepare(`SELECT x.id, x.user_id, x.signe, p.pseudo FROM ${from} LEFT JOIN profils_publics p ON p.user_id = x.user_id WHERE ${where}`).bind(...args).first();
  if (typeof body.question === "string") return Q_RE.test(body.question) ? sel("questions_spots x", "x.id = ?1 AND x.etat = 'visible'", body.question) : undefined;
  if (typeof body.reponse === "string") {
    return A_RE.test(body.reponse)
      ? sel("reponses_questions x JOIN questions_spots q ON q.id = x.question_id", "x.id = ?1 AND x.etat = 'visible' AND q.etat = 'visible'", body.reponse)
      : undefined;
  }
  if (typeof body.pepite === "string") {
    if (!G_RE.test(body.pepite)) return undefined;
    return sub ? sel("pepites g JOIN pepites x ON x.id = g.id", `g.id = ?1 AND ${filtreVisible("?2")}`, body.pepite, sub) : null;
  }
  if (typeof body.apport === "string") {
    if (!C_RE.test(body.apport)) return undefined;
    // La clé de masque suit le rendu des contenus des gens : signé seulement pour un auteur majeur (colonne `majeur`, § 3.1).
    if (!(await tablesApports(db))) return null;
    return db.prepare(`SELECT x.id, x.user_id, x.signe, p.pseudo, ${sqlMajeur(await tablesGens(db))} AS majeur FROM apports_spots x
      LEFT JOIN profils_publics p ON p.user_id = x.user_id WHERE x.id = ?1 AND x.etat = 'visible'`).bind(body.apport).first();
  }
  return undefined;
}

/** Spots dont ce membre est « Gardien » (pour son passeport public). */
export async function gardienSpots(db, sub) {
  if (!(await tablesCommunaute(db))) return [];
  const { results } = await db.prepare("SELECT spot_id FROM gardiens_spots WHERE user_id = ?1 ORDER BY mercis DESC, spot_id LIMIT 50").bind(sub).all();
  return results.map((r) => r.spot_id);
}

/** Tâche de nuit (même cron que les retours). Ne lève jamais d'erreur. */
export async function communauteNuit(env, deps, logEvent) {
  const db = env.DB, now = deps.now();
  if (!(await tablesCommunaute(db))) return;
  try {
    const motifs = await tablesMotifs(db); // exposés des refus pour délai (migration 0006)
    await db.batch([...nuitQuestions(db, now, motifs), ...nuitPepites(db, now, motifs), ...nuitTribus(db, now), ...(await nuitApports(db, now)), ...(await nuitPropositions(db, now))]);
  } catch {
    logEvent({ evt: "communaute_nuit", reason: "purge_echec" });
  }
  try {
    // Gardien du spot recalculé pour les spots qui ont un titre ou des « Merci » récents (500 au plus par nuit).
    const { results } = await db.prepare(
      `SELECT spot_id FROM gardiens_spots
       UNION SELECT r.spot_id FROM retour_mercis m JOIN retours r ON r.id = m.retour_id WHERE m.cree_le >= ?1
       UNION SELECT g.spot_id FROM pepite_mercis m JOIN pepites g ON g.id = m.pepite_id WHERE m.cree_le >= ?1
       ${(await tablesApports(db)) ? "UNION SELECT c.spot_id FROM apport_mercis m JOIN apports_spots c ON c.id = m.apport_id WHERE m.cree_le >= ?1 AND c.spot_id IS NOT NULL" : ""} LIMIT 500`,
    ).bind(now - 2 * 86_400_000).all();
    for (const r of results) await recalculerGardien(db, r.spot_id, now);
    logEvent({ evt: "communaute_nuit", reason: "ok", pending: results.length });
  } catch {
    logEvent({ evt: "communaute_nuit", reason: "gardiens_echec" });
  }
  await effacerPhotosR2(env, deps.now, logEvent);
}
