// Avis sur l'app : POST /api/v1/avis (formulaire « Donne ton avis » et question rapide) et tâche de nuit.
// Plan : Ocean-Buddy-orga-docs/prochaine-version/AVIS-ET-COMMUNAUTE.md § 5.2, 5.3, 10.
// Règles appliquées (~/Projects/REGLES-SECURITE-COMPTES.md) :
//   2  : tout ce qui arrive est validé ici (types, bornes, listes fermées), requêtes SQL paramétrées, aucun HTML ;
//   4  : limite par IP (3 par 10 min, 10 par jour), plafond global par jour (AVIS_BUDGET_JOUR), plafond d'e-mails
//        (AVIS_MAIL_BUDGET), interrupteur AVIS_OUVERTS (fermé par défaut) ;
//   13 : jamais d'IP ni d'identifiant de compte en base ; journal {evt, status, reason} sans texte ni e-mail ;
//        durées connues (avis 12 mois, e-mail 90 jours au plus ou jusqu'à « repondu ») ;
//   1, 32 : aucune clé ici ; RESEND_API_KEY n'existe que comme secret Cloudflare posé par Thomas.
// L'avis n'est rattaché à aucun compte : aucun jeton n'est lu, même si la requête en porte un.

import { strictEmail, nettoyerTexte, longueur, canalMail, envoyerMail, mailAvis, mailRecap } from "./notify.js";

const MIN = 60_000, DAY = 86_400_000;
export const AVIS_MAX_OCTETS = 4096;
export const DUREE_AVIS_MS = 365 * DAY; // 12 mois
export const DUREE_EMAIL_MS = 90 * DAY;
export const TEMPS_MINIMUM_MS = 2000;
const RECAP_MAX = 30;

export const GENRES = ["idee", "bug", "coeur", "spot_manquant", "spot_souci", "autre"];
export const CHOIX = ["spots", "previsions", "pratique", "voyages", "autre"];
export const PLATEFORMES = ["ios", "web"];
export const LANGUES = ["fr", "en", "es"];
/** Écrans d'où part un avis. Une valeur bien formée mais inconnue est enregistrée « autre » (liste fermée en base). */
export const ECRANS = ["commu", "parle", "profil", "nouveautes", "reglages", "spot", "question", "aide", "autre"];
export const ETATS = ["nouveau", "lu", "repondu", "fait", "spam"];

const ID_RE = /^a_[a-z0-9]{16,32}$/;
const VERSION_RE = /^[0-9A-Za-z][0-9A-Za-z._+-]{0,23}$/;
const ECRAN_RE = /^[a-z][a-z0-9_-]{0,23}$/;
const SPOT_RE = /^[a-z0-9][a-z0-9_-]{0,89}$/;

function entier(raw, defaut, min, max) {
  const n = Number.parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defaut;
}
/** Réglages (wrangler.toml). Interrupteur fermé sauf AVIS_OUVERTS = "1" exactement. Plafonds bornés même mal réglés. */
export function configAvis(env) {
  return {
    ouverts: String(env.AVIS_OUVERTS ?? "").trim() === "1",
    budgetJour: entier(env.AVIS_BUDGET_JOUR, 100, 1, 1000),
    mailBudget: entier(env.AVIS_MAIL_BUDGET, 10, 0, 50),
  };
}

const absent = (v) => v === undefined || v === null;
/**
 * Validation pure du corps. Renvoie { ok: true, avis, piege, tropRapide } ou { ok: false, champ }.
 * - texte : caractères de contrôle retirés, espaces autour retirés ; "" devient null ; sinon 3 à 1000 caractères ;
 * - email : "" ou absent devient null ; sinon forme stricte (aucun retour à la ligne), 254 au plus ;
 * - contexte : p et l en liste fermée stricte ; v, e et s dégradés sans refus (v « inconnue », e « autre », s null) ;
 *   un spot personnel (custom-…) devient « custom » : son nom ne part pas ;
 * - il faut texte OU choix.
 */
export function validerAvis(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, champ: "corps" };
  const { id, note, genre, texte, email, choix, contexte, t, site } = body;
  if (typeof id !== "string" || !ID_RE.test(id)) return { ok: false, champ: "id" };
  if (!absent(note) && !(Number.isInteger(note) && note >= 1 && note <= 5)) return { ok: false, champ: "note" };
  if (!absent(genre) && !GENRES.includes(genre)) return { ok: false, champ: "genre" };
  if (!absent(choix) && !CHOIX.includes(choix)) return { ok: false, champ: "choix" };
  let txt = null;
  if (!absent(texte)) {
    if (typeof texte !== "string" || texte.length > 4000) return { ok: false, champ: "texte" };
    txt = nettoyerTexte(texte) || null;
    if (txt !== null && (longueur(txt) < 3 || longueur(txt) > 1000)) return { ok: false, champ: "texte" };
  }
  let mail = null;
  if (!absent(email)) {
    if (typeof email !== "string" || email.length > 254) return { ok: false, champ: "email" };
    if (email.trim() !== "" || /[\r\n]/.test(email)) {
      mail = strictEmail(email);
      if (!mail) return { ok: false, champ: "email" };
    }
  }
  if (txt === null && absent(choix)) return { ok: false, champ: "texte" };
  if (!contexte || typeof contexte !== "object" || Array.isArray(contexte)) return { ok: false, champ: "contexte" };
  const { v, p, l, e, s } = contexte;
  if (!PLATEFORMES.includes(p)) return { ok: false, champ: "contexte" };
  if (!LANGUES.includes(l)) return { ok: false, champ: "contexte" };
  if (!absent(v) && typeof v !== "string") return { ok: false, champ: "contexte" };
  if (!absent(e) && typeof e !== "string") return { ok: false, champ: "contexte" };
  if (!absent(s) && typeof s !== "string") return { ok: false, champ: "contexte" };
  const ecran = typeof e === "string" && ECRAN_RE.test(e) ? (ECRANS.includes(e) ? e : "autre") : "autre";
  const spot = typeof s === "string" && SPOT_RE.test(s) ? (s.startsWith("custom-") ? "custom" : s) : null;
  const ctx = { v: typeof v === "string" && VERSION_RE.test(v) ? v : "inconnue", p, l, e: ecran, s: spot };
  if (typeof t !== "number" || !Number.isFinite(t) || t < 0) return { ok: false, champ: "t" };
  if (!absent(site) && typeof site !== "string") return { ok: false, champ: "site" };
  return {
    ok: true,
    piege: typeof site === "string" && site.trim() !== "",
    tropRapide: t < TEMPS_MINIMUM_MS,
    avis: { id, note: absent(note) ? null : note, genre: absent(genre) ? null : genre, texte: txt, email: mail, choix: absent(choix) ? null : choix, contexte: ctx },
  };
}

/** Codes d'erreur de cette route (réponses {ok:false, error}). */
export function erreurAvis(code) {
  return { rate_limited: "trop_vite", too_large: "trop_long", bad_json: "champ_invalide", unavailable: "indisponible" }[code] ?? code;
}

/**
 * Route POST /api/v1/avis. Les outils viennent de index.js (pas d'import circulaire).
 * Réponses : 202 {ok:true} (aussi pour le piège rempli, t < 2 s ou un id déjà reçu : rien d'enregistré) ;
 * 400 champ_invalide ; 413 trop_long ; 429 trop_vite ; 503 avis_plein (plafond du jour ou interrupteur fermé).
 */
export function routeAvis({ json, limit, guardCall, readBody, HttpError, logEvent }) {
  const silencieux = (reason) => {
    logEvent({ evt: "avis", status: 202, reason });
    return json(202, { ok: true });
  };
  return async function avisPost(ctx) {
    const cfg = configAvis(ctx.env);
    if (!cfg.ouverts) {
      logEvent({ evt: "avis", status: 503, reason: "ferme" });
      throw new HttpError(503, "avis_plein");
    }
    let body;
    try {
      body = await readBody(ctx.request, AVIS_MAX_OCTETS);
    } catch (e) {
      if (e instanceof HttpError && e.status === 413) throw new HttpError(413, "trop_long");
      throw new HttpError(400, "champ_invalide");
    }
    // Champ piège : réponse identique à un vrai envoi, avant toute autre vérification.
    if (typeof body.site === "string" && body.site.trim() !== "") return silencieux("piege");
    const v = validerAvis(body);
    if (!v.ok) {
      logEvent({ evt: "avis", status: 400, reason: `champ_${v.champ}` });
      throw new HttpError(400, "champ_invalide");
    }
    if (v.tropRapide) return silencieux("trop_rapide");
    const a = v.avis, db = ctx.env.DB;
    // Nouvel essai ou double appui (même id) : rien de neuf, et la limite par IP n'est pas entamée.
    if (await db.prepare("SELECT 1 AS x FROM avis WHERE id = ?1").bind(a.id).first()) return silencieux("doublon");
    try {
      await limit(ctx, "avis", ctx.ip, [[3, 10 * MIN], [10, DAY]]);
    } catch (e) {
      if (e instanceof HttpError && e.status === 429) {
        logEvent({ evt: "avis", status: 429, reason: "trop_vite" });
        throw new HttpError(429, "trop_vite", e.headers);
      }
      throw e;
    }
    const now = ctx.now(), day = new Date(now).toISOString().slice(0, 10);
    const b = await guardCall(ctx.env, `day:avis:${day}`, "/budget", { limit: cfg.budgetJour });
    if (!b.ok) {
      logEvent({ evt: "avis", status: 503, reason: "plafond_jour" });
      throw new HttpError(503, "avis_plein");
    }
    const row = { ...a, cree_le: now, contexte: JSON.stringify(a.contexte) };
    const r = await db
      .prepare("INSERT INTO avis (id, cree_le, note, genre, texte, choix, email, contexte) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT(id) DO NOTHING")
      .bind(row.id, row.cree_le, row.note, row.genre, row.texte, row.choix, row.email, row.contexte)
      .run();
    if (!r?.meta?.changes) return silencieux("doublon");
    logEvent({ evt: "avis", status: 202, reason: "enregistre" });
    // L'e-mail part après la réponse quand le Worker le permet (waitUntil) ; son échec ne perd jamais l'avis.
    const job = notifierAvis(ctx, cfg, row, { guardCall, logEvent });
    if (ctx.waitUntil) ctx.waitUntil(job);
    else await job;
    return json(202, { ok: true });
  };
}

/** Un e-mail pour cet avis, dans la limite du jour ; sinon il attend le récapitulatif (mail_envoye = 0). */
async function notifierAvis(ctx, cfg, row, { guardCall, logEvent }) {
  try {
    const canal = canalMail(ctx.env);
    if (!canal) return logEvent({ evt: "avis_mail", reason: "aucun_canal" });
    const day = new Date(row.cree_le).toISOString().slice(0, 10);
    const b = cfg.mailBudget > 0 ? await guardCall(ctx.env, `day:avis-mail:${day}`, "/budget", { limit: cfg.mailBudget }) : { ok: false };
    if (!b.ok) return logEvent({ evt: "avis_mail", kind: canal, reason: "plafond_jour" });
    const m = mailAvis(row);
    const r = await envoyerMail(ctx.env, ctx.deps ?? {}, { ...m, replyTo: row.email, cle: `avis-${row.id}` });
    logEvent({ evt: "avis_mail", kind: r.canal, status: r.status, reason: r.reason });
    if (r.ok) await ctx.env.DB.prepare("UPDATE avis SET mail_envoye = 1 WHERE id = ?1").bind(row.id).run();
  } catch {
    logEvent({ evt: "avis_mail", reason: "erreur" });
  }
}

/**
 * Tâche de nuit (cron 17 3 * * *) : efface les avis de plus de 12 mois, les e-mails de plus de 90 jours ou déjà
 * « repondu » (ou « spam »), puis envoie le récapitulatif des avis « nouveau » qui n'ont pas eu leur e-mail.
 * Ne lève jamais d'erreur : les autres travaux de la nuit (comptes) continuent quoi qu'il arrive, même sans la table.
 */
export async function avisNuit(env, deps, logEvent) {
  const now = deps.now(), db = env.DB;
  try {
    await db.batch([
      db.prepare("DELETE FROM avis WHERE cree_le < ?1").bind(now - DUREE_AVIS_MS),
      db.prepare("UPDATE avis SET email = NULL WHERE email IS NOT NULL AND (etat IN ('repondu', 'spam') OR cree_le < ?1)").bind(now - DUREE_EMAIL_MS),
    ]);
  } catch {
    logEvent({ evt: "avis_nuit", reason: "purge_echec" });
    return;
  }
  try {
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM avis WHERE mail_envoye = 0 AND etat = 'nouveau'").first();
    if (!n) return logEvent({ evt: "avis_nuit", reason: "rien", pending: 0 });
    const canal = canalMail(env);
    if (!canal) return logEvent({ evt: "avis_nuit", reason: "aucun_canal", pending: n });
    const { results } = await db
      .prepare("SELECT id, cree_le, note, genre, texte, choix, email, contexte FROM avis WHERE mail_envoye = 0 AND etat = 'nouveau' ORDER BY cree_le LIMIT ?1")
      .bind(RECAP_MAX)
      .all();
    const m = mailRecap(results, n);
    const day = new Date(now).toISOString().slice(0, 10);
    const r = await envoyerMail(env, deps, { ...m, cle: `recap-${day}-${results.length}-${results[0].id}` });
    if (r.ok) {
      const marks = results.map((x, i) => `?${i + 1}`).join(",");
      await db.prepare(`UPDATE avis SET mail_envoye = 1 WHERE id IN (${marks})`).bind(...results.map((x) => x.id)).run();
    }
    logEvent({ evt: "avis_nuit", kind: r.canal, status: r.status, reason: r.reason, pending: n });
  } catch {
    logEvent({ evt: "avis_nuit", reason: "recap_echec" });
  }
}
