// Étape 2 : ce qui touche au compte et à la tâche de nuit (TRIBU-CONTRAT.md § D) : suppression du compte (instructions du
// MÊME lot que l'effacement du compte), export des données, « Masquer cet auteur » pour les nouveaux contenus, tâche de nuit.
// Sans la migration 0004 : listes vides et export null, la suppression du compte marche toujours.

import { tablesCommunaute, idRe } from "./communaute.js";
import { effacerPhotosR2 } from "./retours.js";
import { instructionsSuppressionQuestions, nuitQuestions, exportQuestions } from "./questions.js";
import { instructionsSuppressionPepites, nuitPepites, exportPepites, recalculerGardien } from "./pepites.js";
import { instructionsSuppressionTribus, nuitTribus, exportTribus } from "./tribus.js";

const Q_RE = idRe("q"), A_RE = idRe("a"), G_RE = idRe("g");

/** Suppression du compte : questions, pépites (fichiers R2 mis en file), tribus, signalements faits. Vide sans 0004. */
export async function instructionsSuppressionCommunaute(db, sub, now) {
  if (!(await tablesCommunaute(db))) return [];
  return [
    ...instructionsSuppressionQuestions(db, sub),
    ...instructionsSuppressionPepites(db, sub, now),
    ...instructionsSuppressionTribus(db, sub),
    db.prepare("DELETE FROM signalements_contenus WHERE auteur = ?1").bind(sub),
  ];
}

/** Export : null si la migration 0004 n'est pas appliquée. Jamais les données des autres membres d'une tribu. */
export async function exportCommunaute(db, sub) {
  if (!(await tablesCommunaute(db))) return null;
  const q = await exportQuestions(db, sub);
  const p = await exportPepites(db, sub);
  return {
    questions: q.questions, reponses: q.reponses, mercisDonnes: [...q.mercisReponses, ...p.mercisPepites],
    pepites: p.pepites, demandesEnvoyees: p.demandesEnvoyees, demandesRecues: p.demandesRecues, alertesLocales: p.alertesLocales,
    tribus: await exportTribus(db, sub),
  };
}

/**
 * Auteur d'une question, d'une réponse ou d'une pépite, pour « Masquer cet auteur » (POST /blocages). Le serveur le retrouve
 * lui-même : l'app n'envoie que l'id du contenu. undefined = corps invalide ; null = introuvable.
 */
export async function auteurContenu(db, body) {
  if (!(await tablesCommunaute(db))) return null;
  const sel = (table, id) => db.prepare(`SELECT x.user_id, x.signe, p.pseudo FROM ${table} x LEFT JOIN profils_publics p ON p.user_id = x.user_id WHERE x.id = ?1`).bind(id).first();
  if (typeof body.question === "string") return Q_RE.test(body.question) ? sel("questions_spots", body.question) : undefined;
  if (typeof body.reponse === "string") return A_RE.test(body.reponse) ? sel("reponses_questions", body.reponse) : undefined;
  if (typeof body.pepite === "string") return G_RE.test(body.pepite) ? sel("pepites", body.pepite) : undefined;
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
    await db.batch([...nuitQuestions(db, now), ...nuitPepites(db, now), ...nuitTribus(db, now)]);
  } catch {
    logEvent({ evt: "communaute_nuit", reason: "purge_echec" });
  }
  try {
    // Gardien du spot recalculé pour les spots qui ont un titre ou des « Merci » récents (500 au plus par nuit).
    const { results } = await db.prepare(
      `SELECT spot_id FROM gardiens_spots
       UNION SELECT r.spot_id FROM retour_mercis m JOIN retours r ON r.id = m.retour_id WHERE m.cree_le >= ?1
       UNION SELECT g.spot_id FROM pepite_mercis m JOIN pepites g ON g.id = m.pepite_id WHERE m.cree_le >= ?1 LIMIT 500`,
    ).bind(now - 2 * 86_400_000).all();
    for (const r of results) await recalculerGardien(db, r.spot_id, now);
    logEvent({ evt: "communaute_nuit", reason: "ok", pending: results.length });
  } catch {
    logEvent({ evt: "communaute_nuit", reason: "gardiens_echec" });
  }
  await effacerPhotosR2(env, deps.now, logEvent);
}
