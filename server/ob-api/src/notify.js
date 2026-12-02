// Notification des avis à Thomas par e-mail (un e-mail par avis, puis le récapitulatif de la nuit).
// Canal, par ordre de préférence :
//   1. liaison d'envoi d'e-mails de Cloudflare (`[[send_email]]` nommée AVIS_MAIL, vers l'adresse vérifiée AVIS_DESTINATAIRE) ;
//   2. Resend, seulement si le secret RESEND_API_KEY existe (posé par Thomas, jamais dans le code) ;
//   3. rien : l'avis reste en base (mail_envoye = 0) et part dans le récapitulatif quand un canal existe.
// Sécurité (REGLES-SECURITE-COMPTES.md, règles 1, 2 et 13) :
//   - l'e-mail de la personne ne sert de « Répondre à » qu'après une vérification stricte (aucun retour à la ligne,
//     aucun caractère de contrôle, forme ASCII fermée) : pas d'injection d'en-têtes ;
//   - l'objet est réduit à une ligne ; les liens du message sont neutralisés (hxxps://, [.]) pour que Gmail ne les rende
//     pas cliquables ;
//   - texte brut seulement (jamais de HTML) ;
//   - rien n'est journalisé ici : l'appelant journalise seulement {canal, statut, raison}, jamais le texte ni l'adresse.
// fetch et le module cloudflare:email sont injectés (deps) : les tests tournent dans Node sans réseau.

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 8000;

// ---------- adresses ----------
const LOCAL_RE = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const DOMAIN_RE = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

/** Adresse e-mail vérifiée strictement, en minuscules ; null si elle n'est pas sûre. Les espaces autour sont retirés,
 *  mais un retour à la ligne ou un caractère de contrôle, où qu'il soit, la rend invalide. */
export function strictEmail(value) {
  if (typeof value !== "string" || CONTROL_RE.test(value)) return null;
  const e = value.trim().toLowerCase();
  if (e.length < 6 || e.length > 254) return null;
  const at = e.lastIndexOf("@");
  if (at < 1 || e.indexOf("@") !== at) return null;
  const local = e.slice(0, at), domain = e.slice(at + 1);
  if (local.length > 64 || !LOCAL_RE.test(local) || !DOMAIN_RE.test(domain)) return null;
  return e;
}

// ---------- texte ----------
// Caractères invisibles : trait d'union conditionnel, inversions de sens (dont U+061C), largeur nulle, U+2060 à U+2064,
// U+2066 à U+206F, BOM, annotations U+FFF9 à U+FFFB et « tags » Unicode U+E0000 à U+E007F (texte ASCII caché). Un texte
// invisible dans Gmail ou le terminal pourrait porter une consigne cachée (règle 2 : le texte utilisateur est une donnée).
// La même liste est dans avis-model.js (clean) et scripts/avis.mjs (propre) : test avis-contrat.
const BIDI_RE = /[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff\ufff9-\ufffb]|[\u{e0000}-\u{e007f}]/gu;
/** Texte saisi : retours à la ligne unifiés, tabulations en espaces, caractères de contrôle, d'inversion de sens et
 *  invisibles retirés, espaces autour retirés, au plus deux lignes vides de suite. */
export function nettoyerTexte(value) {
  return String(value)
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/g, "")
    .replace(BIDI_RE, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
export const longueur = (s) => [...s].length;

/** Liens rendus inactifs : schémas cassés (hxxps://, mailto[:]) et points des noms de domaine entre crochets. */
export function neutraliserLiens(text) {
  return String(text)
    .replace(/\bhttps?:\/\//gi, (m) => (/^https/i.test(m) ? "hxxps://" : "hxxp://"))
    .replace(/\b(ftp|file|javascript|vbscript|data|mailto|tel|sms|intent|itms[a-z-]*|instagram|whatsapp|tg):/gi, "$1[:]")
    .replace(/([a-z0-9-])\.(?=[a-z]{2,63}\b)/gi, "$1[.]");
}
/** Une seule ligne coupée à `max` caractères, puis liens neutralisés. */
export function apercu(text, max) {
  const chars = [...nettoyerTexte(text).replace(/\s+/g, " ")];
  return neutraliserLiens(chars.length > max ? chars.slice(0, max - 1).join("").trimEnd() + "…" : chars.join(""));
}

// ---------- contenu des e-mails ----------
export const LIBELLES = {
  genre: { idee: "Idée", bug: "Bug", coeur: "Coup de cœur", spot_manquant: "Spot qui manque", spot_souci: "Souci sur un spot", autre: "Autre" },
  choix: { spots: "Plus de spots", previsions: "Des prévisions plus précises", pratique: "Plus d'infos pratiques", voyages: "Préparer mes voyages", autre: "Autre chose" },
  plateforme: { ios: "app iPhone", web: "site" },
  langue: { fr: "français", en: "anglais", es: "espagnol" },
};
function dateParis(ms) {
  try {
    return new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "medium", timeStyle: "short" }).format(new Date(ms)) + " (Paris)";
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";
  }
}
function contexteDe(a) {
  try {
    return typeof a.contexte === "string" ? JSON.parse(a.contexte) : a.contexte ?? {};
  } catch {
    return {};
  }
}
function lignesAvis(a) {
  const c = contexteDe(a);
  const out = [];
  if (a.choix) out.push(`Question rapide : ${LIBELLES.choix[a.choix] ?? a.choix}`);
  out.push(`Note : ${a.note ? `${a.note}/5` : "aucune"}`);
  out.push(`Type : ${a.genre ? LIBELLES.genre[a.genre] ?? a.genre : "non précisé"}`);
  out.push(`Version : ${c.v ?? "inconnue"}, ${LIBELLES.plateforme[c.p] ?? "plateforme inconnue"}, ${LIBELLES.langue[c.l] ?? "langue inconnue"}`);
  out.push(`Écran : ${c.e ?? "inconnu"}${c.s ? `, spot : ${c.s}` : ""}`);
  out.push(`Reçu le : ${dateParis(a.cree_le)}`);
  out.push(`Identifiant : ${a.id}`);
  return out;
}

/** Objet « [Avis] Idée, 4/5 : début du message ». */
export function sujetAvis(a) {
  const parts = [a.choix ? "Question rapide" : LIBELLES.genre[a.genre] ?? "Avis"];
  if (a.note) parts.push(`${a.note}/5`);
  const debut = a.texte ? apercu(a.texte, 60) : a.choix ? LIBELLES.choix[a.choix] ?? "" : "";
  return `[Avis] ${parts.join(", ")}${debut ? ` : ${debut}` : ""}`;
}

/** Un e-mail par avis (texte brut). L'adresse de la personne n'est PAS dans le corps : elle est en « Répondre à ». */
export function mailAvis(a) {
  const lines = ["Nouvel avis sur Ocean Buddy.", ""];
  // Nettoyé encore ici (défense en profondeur, même pour une ligne enregistrée avant l'élargissement de BIDI_RE).
  if (a.texte) lines.push("Message :", neutraliserLiens(nettoyerTexte(a.texte)), "");
  lines.push(...lignesAvis(a), "");
  if (a.email) {
    lines.push("Pour répondre : touche « Répondre ». L'adresse de la personne est déjà en « Répondre à ».");
    lines.push(`Ensuite : npm run avis:etat -- ${a.id} repondu`);
  } else {
    lines.push("Pas d'adresse e-mail : ne réponds pas à ce message, l'expéditeur n'a pas de boîte.");
    lines.push(`Une fois lu : npm run avis:etat -- ${a.id} lu`);
  }
  lines.push("", "Les liens du message sont désactivés exprès (hxxps://, [.]).");
  return { subject: sujetAvis(a), text: lines.join("\n") };
}

/** Récapitulatif de la nuit : avis encore « nouveau » qui n'ont pas eu leur e-mail (plafond du jour, panne, pas de canal). */
export function mailRecap(list, total) {
  const n = total ?? list.length;
  const lines = [`${n} avis ${n > 1 ? "n'ont" : "n'a"} pas encore eu leur e-mail.`, ""];
  for (const a of list) {
    lines.push("--------------------");
    lines.push(...lignesAvis(a));
    lines.push(`E-mail pour répondre : ${a.email ?? "aucun"}`);
    if (a.texte) lines.push("Message :", neutraliserLiens(nettoyerTexte(a.texte)));
    lines.push("");
  }
  if (n > list.length) lines.push(`Et ${n - list.length} de plus : npm run avis`, "");
  lines.push("Après une réponse : npm run avis:etat -- <identifiant> repondu (l'adresse est alors effacée).");
  lines.push("Les liens des messages sont désactivés exprès (hxxps://, [.]).");
  return { subject: `[Avis] Récapitulatif : ${n} avis`, text: lines.join("\n") };
}

// ---------- MIME (voie de secours de la liaison Cloudflare : message brut RFC 5322) ----------
function b64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
/** Objet encodé en mots RFC 2047 (UTF-8, base64), chacun de 36 octets au plus, repliés : aucune ligne de plus de 78 caractères. */
export function encoderEntete(text) {
  const enc = new TextEncoder();
  const words = [];
  let cur = "";
  for (const ch of String(text).replace(/[\r\n]+/g, " ")) {
    if (enc.encode(cur + ch).length > 36) {
      words.push(cur);
      cur = "";
    }
    cur += ch;
  }
  if (cur) words.push(cur);
  return words.map((w) => `=?UTF-8?B?${b64(enc.encode(w))}?=`).join("\r\n ");
}
export function construireMime({ from, to, subject, text, replyTo, messageId, date }) {
  for (const a of [from, to, replyTo].filter(Boolean)) if (!strictEmail(a)) throw new Error("adresse_invalide");
  const body = b64(new TextEncoder().encode(String(text).replace(/\r?\n/g, "\r\n"))).replace(/.{1,76}/g, "$&\r\n");
  const headers = [
    `From: Ocean Buddy <${from}>`,
    `To: <${to}>`,
    ...(replyTo ? [`Reply-To: <${replyTo}>`] : []),
    `Subject: ${encoderEntete(subject)}`,
    `Date: ${new Date(date).toUTCString()}`,
    `Message-ID: <${messageId}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
  ];
  return headers.join("\r\n") + "\r\n\r\n" + body;
}

// ---------- canaux ----------
/** Adresses de configuration (wrangler.toml), vérifiées comme celles des utilisateurs. */
export function adressesMail(env) {
  const dest = strictEmail(env.AVIS_DESTINATAIRE), exp = strictEmail(env.AVIS_EXPEDITEUR);
  return dest && exp ? { dest, exp } : null;
}
function resendKey(env) {
  const k = env.RESEND_API_KEY;
  return typeof k === "string" && /^[A-Za-z0-9_-]{10,200}$/.test(k) ? k : null;
}
/** "cloudflare" | "resend" | null. Aucun canal si les adresses de configuration ne sont pas valides. */
export function canalMail(env) {
  if (!adressesMail(env)) return null;
  if (env.AVIS_MAIL && typeof env.AVIS_MAIL.send === "function") return "cloudflare";
  if (resendKey(env)) return "resend";
  return null;
}

class Delai extends Error {}
async function avecDelai(promise, ms, controller) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller?.abort();
      reject(new Delai());
    }, ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Envoie un e-mail à AVIS_DESTINATAIRE par le meilleur canal disponible. Ne lève jamais d'erreur.
 * @param {object} env  variables et liaisons du Worker
 * @param {{fetcher?: Function, loadEmail?: Function, now?: Function, mailTimeoutMs?: number}} deps
 * @param {{subject: string, text: string, replyTo?: string|null, cle: string}} m  cle : anti-doublon (Idempotency-Key, Message-ID)
 * @returns {Promise<{ok: boolean, canal: string|null, status: number, reason: string}>}
 */
export async function envoyerMail(env, deps, m) {
  const canal = canalMail(env);
  if (!canal) return { ok: false, canal: null, status: 0, reason: "aucun_canal" };
  const { dest, exp } = adressesMail(env);
  const replyTo = m.replyTo ? strictEmail(m.replyTo) : null;
  const subject = String(m.subject).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").slice(0, 200);
  const ms = deps.mailTimeoutMs ?? TIMEOUT_MS;
  const cle = String(m.cle).replace(/[^a-z0-9_.-]/gi, "").slice(0, 120) || "avis";
  if (canal === "cloudflare") {
    try {
      // Méthode structurée (recommandée par Cloudflare).
      await avecDelai(
        Promise.resolve(env.AVIS_MAIL.send({ from: { email: exp, name: "Ocean Buddy" }, to: dest, subject, text: m.text, ...(replyTo ? { replyTo } : {}) })),
        ms,
      );
      return { ok: true, canal, status: 200, reason: "ok" };
    } catch (e) {
      if (e instanceof Delai) return { ok: false, canal, status: 0, reason: "timeout" };
    }
    // Secours : message MIME brut (EmailMessage de cloudflare:email), sans nouvel essai après un délai dépassé.
    try {
      const mod = await (deps.loadEmail ?? (() => import("cloudflare:email")))();
      const domain = exp.slice(exp.indexOf("@") + 1);
      const raw = construireMime({ from: exp, to: dest, subject, text: m.text, replyTo, messageId: `${cle}.${(deps.now ?? Date.now)()}@${domain}`, date: (deps.now ?? Date.now)() });
      await avecDelai(Promise.resolve(env.AVIS_MAIL.send(new mod.EmailMessage(exp, dest, raw))), ms);
      return { ok: true, canal, status: 200, reason: "ok_mime" };
    } catch (e) {
      return { ok: false, canal, status: 0, reason: e instanceof Delai ? "timeout" : "refused" };
    }
  }
  // Resend (API REST) : clé seulement dans l'en-tête Authorization, jamais journalisée.
  const controller = new AbortController();
  try {
    const r = await avecDelai(
      (deps.fetcher ?? fetch)(RESEND_URL, {
        method: "POST",
        headers: { authorization: `Bearer ${resendKey(env)}`, "content-type": "application/json", "idempotency-key": cle },
        body: JSON.stringify({ from: `Ocean Buddy <${exp}>`, to: [dest], subject, text: m.text, ...(replyTo ? { reply_to: replyTo } : {}) }),
        signal: controller.signal,
      }),
      ms,
      controller,
    );
    r.body?.cancel?.().catch(() => {}); // réponse jamais lue ni journalisée
    const ok = r.status >= 200 && r.status < 300;
    return { ok, canal, status: r.status, reason: ok ? "ok" : "refused" };
  } catch (e) {
    return { ok: false, canal, status: 0, reason: e instanceof Delai ? "timeout" : "network" };
  }
}
