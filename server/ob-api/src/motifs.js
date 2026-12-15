// Règlement européen sur les services numériques (DSA), côté serveur :
//   - art. 17 : exposé des motifs de CHAQUE décision de modération (récit, conseil, photo, question, réponse, pépite, tribu,
//     restriction de compte, perte du titre de gardien), avec les cinq éléments que décrit community-rules.html (§ moderation) :
//     ce qui est décidé et sa portée, les faits et circonstances, si un outil automatique a servi, la règle en cause, les voies
//     de recours. Stocké dans decisions_motifs (migration 0006), lu par la seule personne visée (GET /api/v1/decisions) ;
//   - art. 16 : signalement fait AVEC un compte = accusé de réception immédiat (dans la réponse du signalement), puis
//     information de la décision (GET /api/v1/signalements, table signalements_suivi) ; motif « illegal » avec une
//     explication obligatoire (10 à 1 000 caractères) et la case de bonne foi obligatoire.
// Règles tenues ici : jamais de user_id, d'e-mail ni d'IP dans une réponse ; un exposé ne nomme jamais qui a signalé ;
// journaux {evt, route, status, reason} seulement. Sans la migration 0006 : rien n'est stocké, les routes répondent vide.
// Ce module n'importe aucun autre module du Worker (pas de cycle avec retours.js / pepites.js).

const HOUR = 3_600_000, DAY = 86_400_000;
export const CONTACT = "oceanbuddy.contact@gmail.com";
export const REGLES_URL = "https://oceanbuddy.app/community-rules.html";
export const RECOURS_MOIS = 6;
export const DUREE_MOTIFS_MS = 365 * DAY; // exposés et suivis effacés 12 mois après la décision (détails : motifsNuit)
export const EXPLICATION_MIN = 10, EXPLICATION_MAX = 1000;
export const FAITS_MAX = 500;

// ---------- présence de la migration 0006 ----------
const vues = new WeakMap();
/** Les tables de la migration 0006 existent-elles ? (Sinon : aucun exposé stocké, motif « illegal » refusé.) */
export async function tablesMotifs(db) {
  if (!db) return false;
  if (vues.get(db) === true) return true;
  try {
    const r = await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('decisions_motifs','signalements_suivi')").first();
    const s = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'signalements_contenus'").first();
    const ok = r?.n === 2 && /bonne_foi_le/.test(s?.sql ?? "");
    if (ok) vues.set(db, true);
    return ok;
  } catch {
    return false;
  }
}

// ---------- textes ----------
const NOMS = {
  retour: ["Ton récit", "m"], conseil: ["Le conseil écrit de ton récit", "m"], photo: ["Ta photo", "f"], question: ["Ta question", "f"],
  reponse: ["Ta réponse", "f"], pepite: ["Ta pépite", "f"], tribu: ["La tribu dont tu étais membre", "f"], compte: ["Ton compte", "m"],
  apport: ["Ton apport à la fiche", "m"], personne: ["Ta mise en relation", "f"],
};
const acc = (type, m, f) => (NOMS[type]?.[1] === "f" ? f : m);
const nom = (type) => NOMS[type]?.[0] ?? "Ta contribution";

function texteDecision(decision, type, spots, origine = null) {
  const n = nom(type);
  switch (decision) {
    // Contestation tranchée sans changer la décision (GENS-CONTRAT.md § 3.5) : on redit la décision d'origine.
    case "decision_maintenue": return `Thomas a réexaminé la décision que tu as contestée et la maintient. ${origine && origine !== "decision_maintenue" ? texteDecision(origine, type, spots) : ""}`.trim();
    case "refus": return `${n} n’est pas ${acc(type, "publié", "publiée")}.`;
    case "masquage": return `${n} est ${acc(type, "masqué", "masquée")} : plus personne d’autre que toi ne ${acc(type, "le", "la")} voit.`;
    case "mise_en_retrait": return `${n} est ${acc(type, "mis", "mise")} en retrait jusqu’à son examen par Thomas : les autres membres ne ${acc(type, "le", "la")} voient plus.`;
    case "discret": return type === "pepite"
      ? "Ton spot secret ou ta pépite reste visible pour toi seul : ses partages et les accès accordés sont retirés."
      : `${n} reste discret.`;
    case "restriction": return "Ton compte est restreint : tu ne peux plus publier, ton profil n’est plus visible et tu perds tes titres de gardien.";
    case "perte_gardien": return `Tu perds le titre de Gardien du spot${spots?.length > 1 ? "s" : ""}${spots?.length ? ` : ${spots.join(", ")}` : ""}.`;
    case "retablissement": return `${n} est de nouveau visible comme avant.`;
    case "levee_restriction": return "La restriction de ton compte est levée : tu peux de nouveau publier.";
    case "tribu_fermee": return "La tribu dont tu étais membre a été fermée par la modération.";
    // Sécurité de la personne (GENS-CONTRAT.md § 3.1, § 3.3, § 3.7).
    case "suspension_relation": return "Ta mise en relation avec d’autres membres est suspendue : ton profil n’est plus visible par les autres, tes contenus ne sont plus signés et tu ne peux pas rejoindre de tribu.";
    case "retablissement_relation": return "Ta mise en relation avec d’autres membres est rétablie.";
    case "age_leve": return "Ta réponse « Non » à la question « As-tu 18 ans ou plus ? » est levée : tu peux y répondre de nouveau.";
    case "signaleur_abusif": return "Tes signalements « semble avoir moins de 18 ans » et « rencontre » ne déclenchent plus de mesure automatique.";
    case "bannissement": return "Ton compte est banni : tu ne peux plus publier ni être mis en relation, et ton adresse e-mail ne peut plus ouvrir un nouveau compte.";
    case "levee_bannissement": return "Le bannissement de ton compte est levé.";
    case "demande_rejetee": return "Ta demande de contact n’a pas été transmise : son message ne respecte pas les règles de la communauté.";
    default: return "Une décision de modération te concerne.";
  }
}
function portee(decision, type, motif) {
  switch (decision) {
    case "refus":
      // Lieu fragile (GENS-CONTRAT.md § 2.4, point 9) : jamais une faute, comme la décision « discret » des pépites.
      if (motif === "lieu_fragile") return "Ce n’est pas une faute : seul ce texte est concerné et ton compte ne change pas.";
      if (type === "conseil") return "Seul le conseil écrit est concerné : les choix rapides de ton récit restent visibles et ton compte ne change pas.";
      if (type === "photo") return "Seule cette photo est concernée : elle n’est pas publiée et son fichier est effacé. Ton récit et ton compte ne changent pas.";
      if (type === "pepite") return "Seule cette pépite est concernée : elle n’est pas publiée, sa photo est effacée et les accès accordés sont retirés. Ton compte ne change pas.";
      return "Seul ce texte est concerné ; ton compte ne change pas. Tu peux le corriger et le renvoyer.";
    case "masquage":
      return "Seul ce contenu est concerné, jusqu’à un nouvel examen. Tu le vois toujours et tu peux le retirer. Ton compte n’est pas restreint.";
    case "mise_en_retrait":
      return type === "conseil"
        ? "Seul le conseil écrit est mis en retrait ; les choix rapides de ton récit restent visibles. Mesure provisoire, jusqu’à l’examen de Thomas."
        : "Seul ce contenu est concerné. Mesure provisoire, jusqu’à l’examen de Thomas. Ton compte n’est pas restreint.";
    case "discret": return "Seul ce lieu est concerné ; il reste dans ton carnet. Ton compte ne change pas.";
    case "restriction":
      return "Tout ton compte est concerné, sans durée fixe : Thomas lève la restriction dès que le risque a disparu. Tes contenus peuvent être masqués. Tu peux toujours lire, exporter tes données et supprimer ton compte.";
    case "perte_gardien": return "Seuls tes titres de gardien sont concernés ; tes récits et tes « Merci » restent.";
    case "retablissement": case "levee_restriction": return "La mesure précédente prend fin.";
    case "tribu_fermee": return "Toute la tribu est concernée : son contenu (spots, votes, dates, sac) est effacé pour tous ses membres. Ton compte ne change pas.";
    case "suspension_relation": return "Seule la mise en relation est concernée, jusqu’à l’examen de Thomas : tu peux toujours lire, publier des contenus non signés, exporter tes données et supprimer ton compte.";
    case "age_leve": return "Seule ta réponse à la question d’âge est concernée ; ton compte ne change pas.";
    case "signaleur_abusif": return "Tes signalements restent lus par Thomas ; ton compte ne change pas.";
    case "bannissement": return "Tout ton compte est concerné. Tu peux encore te connecter pour lire cet exposé, le contester, exporter tes données et supprimer ton compte. L’empreinte de ton adresse e-mail (jamais l’adresse elle-même) est gardée 3 ans.";
    case "retablissement_relation": case "levee_bannissement": return "La mesure précédente prend fin.";
    case "demande_rejetee": return "Seule cette demande est concernée : l’autre personne ne l’a jamais vue et ton moyen de contact est effacé. Ton compte ne change pas.";
    case "decision_maintenue": return "La décision d’origine reste en vigueur, avec la même portée. Ta contestation est close.";
    default: return "";
  }
}

const AUTOMATISATION = {
  aucune: "Aucun outil automatique n’a pris ni préparé cette décision : Thomas l’a prise lui-même.",
  detection: "Un outil automatique avait repéré ce contenu pour Thomas ; la décision a été prise par Thomas lui-même, après relecture.",
  decision: "Cette décision a été prise automatiquement, sans intervention humaine, selon une règle fixe annoncée dans les règles de la communauté. Thomas l’examine ensuite, et la réexamine lui-même sur demande.",
};

/** Règle en cause, par motif. source : "regles" (community-rules.html) ou "loi". */
const REGLES = {
  danger: ["interdit", "Ce qui est interdit : les conseils dangereux (minimiser un risque, pousser un débutant vers un spot pour experts, encourager à braver une interdiction)."],
  faux: ["interdit", "Ce qui est interdit : les faux récits, les récits copiés et l’usurpation d’identité ; une information fausse ou trompeuse."],
  insulte: ["interdit", "Ce qui est interdit : le harcèlement, les insultes, les menaces et la discrimination."],
  perso: ["interdit", "Ce qui est interdit : les données d’autrui (nom, visage reconnaissable sans accord, adresse, numéro, plaque d’immatriculation)."],
  pub: ["interdit", "Ce qui est interdit : la publicité, le démarchage, les liens commerciaux et le spam."],
  hors_sujet: ["encourage", "Ce qu’on encourage : raconter ce que tu as vraiment vécu sur ce spot ; un texte sans rapport avec le spot n’est pas publié."],
  photo_personne: ["interdit", "Ce qui est interdit : un visage reconnaissable sans accord. Ce que tu publies : seulement des photos que tu as prises toi-même."],
  photo_qualite: ["moderation", "Comment on modère : les photos sont relues avant d’être visibles ; une photo floue ou qui ne montre pas le spot n’est pas publiée."],
  delai: ["moderation", "Comment on modère : sans décision après 7 jours, un conseil, une question ou une réponse est refusé ; une photo, une pépite ou un apport à une fiche l’est après 30 jours."],
  signalements: ["moderation", "Comment on modère : trois signalements faits par des membres avec un compte masquent un récit, une question, une réponse, une pépite ou un apport à une fiche jusqu’à son examen."],
  danger_spot: ["moderation", "Comment on modère : sur un spot noté 3 ou 4 sur 4 en danger, un seul signalement « danger », fait par un membre avec un compte, masque le conseil écrit d’un récit jusqu’à son examen."],
  local: ["secrets", "Pépites et spots secrets : un appui sur « Je suis du coin » met une pépite en retrait jusqu’à son examen ; sur un spot entier, il cache tous ses spots secrets jusqu’à l’examen."],
  zone_sensible: ["interdit", "Ce qui est interdit : indiquer ou encourager l’accès à une propriété privée ou à une zone interdite ; déranger la faune protégée ou indiquer où l’approcher."],
  illegal: ["interdit", "Ce qui est interdit : les contenus illégaux. Le contenu est contraire à la loi applicable (France et Union européenne) ; la disposition en cause et la raison sont précisées dans les faits ci-dessus."],
  restriction: ["suspension", "Restriction d’un compte : un compte peut être restreint en cas de manquement grave ou répété aux règles."],
  gardien: ["badges", "Gardiens et membres fondateurs : un compte restreint perd son titre de Gardien du spot."],
  retablissement: ["moderation", "Comment on modère : décisions possibles : publier, refuser, masquer, rétablir, ou restreindre un compte."],
  autre: ["interdit", "Règles de la communauté (version en vigueur) : la règle précise et ce qui est reproché sont écrits par Thomas dans les faits ci-dessus."],
  // Contenu des gens (GENS-CONTRAT.md § 2.4).
  personne_privee: ["interdit", "Ce qui est interdit : nommer ou décrire une personne privée (un employé, un moniteur, un voisin), même sans son nom complet."],
  diffamation: ["interdit", "Ce qui est interdit : accuser quelqu’un d’un délit (« voleurs », « escrocs ») ; on raconte des faits vécus et datés, pas une accusation."],
  autopromotion: ["interdit", "Ce qui est interdit : recommander son propre commerce ou celui d’un proche, ou critiquer un concurrent ; on déclare n’avoir aucun lien avec l’établissement dont on parle."],
  hors_lieu: ["encourage", "Ce qu’on encourage : parler du lieu auquel le contenu est rattaché ; un texte sans rapport avec ce lieu n’est pas publié."],
  lieu_fragile: ["moderation", "Comment on modère : un coin fragile, ou que les gens du lieu protègent, peut rester discret. Ce n’est pas une faute : le compte de l’auteur ne change pas."],
  // Sécurité de la personne (GENS-CONTRAT.md § 3).
  relation: ["moderation", "Sécurité des membres : un signalement « semble avoir moins de 18 ans » ou « rencontre » fait par un membre fiable, ou trois membres fiables, suspendent la mise en relation jusqu’à l’examen de Thomas. Dans le doute sur l’âge, la mise en relation reste fermée ; aucune pièce d’identité ni photo n’est demandée."],
  age: ["moderation", "Âge : la mise en relation, la signature des contenus, le profil visible et les tribus sont réservés aux membres qui ont confirmé avoir 18 ans ou plus. Une réponse « Non » est gardée 12 mois ; Thomas peut la lever plus tôt sur demande."],
  signaleur_abusif: ["moderation", "Signalements : un signalement jugé infondé est compté à son auteur ; à trois, ses signalements « semble avoir moins de 18 ans » et « rencontre » ne déclenchent plus de mesure automatique."],
  bannissement: ["suspension", "Bannissement : quand une personne met les autres en danger, son compte est banni et l’empreinte de son adresse e-mail est gardée 3 ans pour qu’elle n’ouvre pas un nouveau compte."],
  mineur: ["moderation", "Mise en relation : réservée aux membres qui ont confirmé avoir 18 ans ou plus. Dans le doute sur l’âge, la mise en relation reste fermée ; aucune pièce d’identité ni photo n’est demandée."],
  rencontre: ["interdit", "Ce qui est interdit : un comportement dangereux lors d’une rencontre."],
  harcelement: ["interdit", "Ce qui est interdit : le harcèlement, les insultes, les menaces et la discrimination."],
  faux_profil: ["interdit", "Ce qui est interdit : les faux profils et l’usurpation d’identité."],
  arnaque: ["interdit", "Ce qui est interdit : demander de l’argent ou des papiers, les arnaques."],
};

function recours(automatique, decision) {
  // Réponse à une contestation (§ 3.5) : elle clôt le recours par la route ; restent le juge et un fait nouveau par e-mail.
  if (decision === "decision_maintenue") return { texte: `Ta contestation a été réexaminée par Thomas lui-même ; cette réponse la clôt. Si un fait nouveau apparaît, écris à ${CONTACT}. Tu gardes aussi le droit de saisir le juge.`,
    contact: CONTACT, delaiMois: null, juge: true, lien: `${REGLES_URL}#recours` };
  const base = `Tu peux contester cette décision dans les ${RECOURS_MOIS} mois : écris à ${CONTACT} avec le lien ou le spot concerné et tes raisons. Thomas la réexamine lui-même et te répond en expliquant son choix. Tu gardes aussi le droit de saisir le juge.`;
  const plus = [];
  if (automatique === "decision") plus.push("Comme cette décision est automatique, tu peux demander que Thomas la réexamine lui-même.");
  if (decision === "restriction") plus.push("Tu peux demander à Thomas de réexaminer la restriction quand tu veux.");
  if (decision === "refus") plus.push("Tu peux aussi corriger ton texte et le renvoyer, ou retirer tes propres contributions à tout moment.");
  return { texte: [base, ...plus].join(" "), contact: CONTACT, delaiMois: RECOURS_MOIS, juge: true, lien: `${REGLES_URL}#recours` };
}

const dateFr = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Faits par défaut, quand Thomas n'en a pas écrit. */
function faitsParDefaut({ decision, type, motif, automatique, spot, signalements, dateContenu, retouche }) {
  const ou = spot ? ` sur le spot « ${spot} »` : "";
  const quand = dateContenu ? `, ${acc(type, "envoyé", "envoyée")} le ${dateFr(dateContenu)},` : "";
  if (decision === "perte_gardien") return "Ton compte a été restreint ; un compte restreint perd ses titres de gardien.";
  // Jamais « signalée par un membre » : dans une petite tribu, cela désignerait qui a signalé.
  if (decision === "tribu_fermee") return "La tribu a été examinée par Thomas, qui l’a jugée contraire aux règles de la communauté.";
  if (motif === "delai") return `${nom(type)}${ou}${quand} attendait une relecture depuis plus longtemps que le délai prévu, sans décision.`;
  if (motif === "signalements") return `${nom(type)}${ou}${quand} a été ${acc(type, "signalé", "signalée")} par ${signalements ?? 3} membres avec un compte.`;
  if (automatique === "decision" && motif === "danger") return `${nom(type)}${ou}${quand} a été ${acc(type, "signalé", "signalée")} comme dangereux par un membre avec un compte, sur un spot noté 3 ou 4 sur 4 en danger.`;
  if (motif === "local") return `Un membre qui se dit du coin a demandé que ce lieu${ou} reste discret (« Je suis du coin »).`;
  if (motif === "lieu_fragile") return `Des membres ont demandé que ce coin reste discret : c’est un lieu fragile, ou que les gens du lieu protègent. Ce n’est pas une faute : ton compte ne change pas.${retouche ? " Retire le détail qui situe le coin et propose-le de nouveau." : ""}`;
  if (decision === "suspension_relation" && automatique === "decision")
    return motif === "mineur" ? "Un membre fiable a signalé que tu sembles avoir moins de 18 ans. La mise en relation est suspendue en attendant l’examen de Thomas."
      : motif === "rencontre" ? "Un membre fiable a signalé un comportement dangereux lors d’une rencontre. La mise en relation est suspendue en attendant l’examen de Thomas."
        : "Plusieurs membres fiables ont signalé ton profil. La mise en relation est suspendue en attendant l’examen de Thomas.";
  if (decision === "age_leve") return "Tu as demandé à Thomas de lever ta réponse à la question d’âge ; il l’a fait.";
  if (decision === "signaleur_abusif") return "Trois de tes signalements « semble avoir moins de 18 ans » ou « rencontre » ont été jugés infondés par Thomas.";
  if (decision === "retablissement_relation" || decision === "levee_bannissement") return "Thomas a réexaminé la mesure précédente et l’a levée.";
  if (decision === "restriction") return `Thomas a constaté un manquement grave ou répété aux règles de la communauté${motif && motif !== "autre" ? ` (motif : ${motif})` : ""}.`;
  if (decision === "retablissement" || decision === "levee_restriction") return "Thomas a réexaminé la mesure précédente et l’a levée.";
  const sig = signalements ? ` après ${signalements} signalement${signalements > 1 ? "s" : ""}` : "";
  const envoi = dateContenu ? ` (envoyé le ${dateFr(dateContenu)})` : "";
  return `Thomas a relu ce contenu${ou}${envoi}${sig} et l’a jugé contraire à la règle citée ci-dessous.`;
}

/**
 * Exposé des motifs (les cinq éléments). Renvoie un objet sérialisable, sans aucun identifiant de compte.
 * @param {{decision:string, type:string, motif?:string|null, automatique?:'aucune'|'detection'|'decision', faits?:string|null,
 *          spot?:string|null, spots?:string[], signalements?:number, dateContenu?:number, regle?:string}} d
 */
export function construireExpose(d) {
  const automatique = d.automatique ?? "aucune";
  const cleRegle = d.regle ?? (d.decision === "restriction" ? "restriction" : d.decision === "perte_gardien" ? "gardien"
    : (d.decision === "retablissement" || d.decision === "levee_restriction") ? "retablissement"
    : d.decision === "tribu_fermee" ? (REGLES[d.motif] ? d.motif : "autre")
    : (REGLES[d.motif] ? d.motif : "autre"));
  const [ancre, texteRegle] = REGLES[cleRegle] ?? REGLES.autre;
  return {
    version: 1,
    decision: { code: d.decision, cible: d.type, texte: texteDecision(d.decision, d.type, d.spots, d.origine), portee: portee(d.decision, d.type, d.motif),
      ...(d.origine ? { origine: d.origine } : {}) },
    faits: d.faits || faitsParDefaut({ ...d, automatique }),
    automatisation: { code: automatique, texte: AUTOMATISATION[automatique] },
    regle: { code: cleRegle, motif: d.motif ?? null, source: cleRegle === "illegal" ? "loi" : "regles", texte: texteRegle, lien: `${REGLES_URL}#${ancre}` },
    recours: recours(automatique, d.decision),
  };
}

/** Exposé envoyé à ceux qui ont signalé (art. 16 § 5) : jamais le nom de l'auteur ni des autres signaleurs. */
export function construireExposeSignaleur({ issue, motif, type, partie = null }) {
  const quoi = partie === "conseil" ? "le conseil écrit du récit signalé" : `le contenu signalé (${TYPES_FR[type] ?? type})`;
  const texte = {
    retire: `Thomas a examiné ton signalement : ${quoi} n’est plus visible.`,
    maintenu: `Thomas a examiné ton signalement : ${quoi} reste en ligne, il ne lui paraît pas contraire aux règles ni à la loi.`,
    contenu_retire: `Le contenu signalé (${TYPES_FR[type] ?? type}) n’est plus en ligne : il a été retiré par son auteur ou effacé. Il n’y a plus rien à décider.`,
  }[issue];
  const cle = issue === "retire" ? (REGLES[motif] ? motif : "autre") : "retablissement";
  const [ancre, texteRegle] = REGLES[cle];
  return {
    version: 1,
    decision: { code: issue, cible: type, texte, portee: issue === "retire" ? "La décision porte seulement sur ce contenu." : "Aucune mesure n’est prise sur ce contenu." },
    faits: issue === "contenu_retire" ? "Le contenu a disparu avant la fin de l’examen." : "Ton signalement a été examiné avec les autres signalements de ce contenu.",
    automatisation: { code: issue === "contenu_retire" ? "decision" : "aucune",
      texte: issue === "contenu_retire" ? "Ce constat est fait automatiquement chaque nuit." : AUTOMATISATION.aucune },
    regle: { code: cle, motif: motif ?? null, source: cle === "illegal" ? "loi" : "regles", texte: texteRegle, lien: `${REGLES_URL}#${ancre}` },
    recours: { texte: `Si tu n’es pas d’accord, tu peux contester cette décision dans les ${RECOURS_MOIS} mois : écris à ${CONTACT} avec le lien ou le spot concerné et tes raisons. Thomas la réexamine lui-même et te répond en expliquant son choix. Tu gardes aussi le droit de saisir le juge.`,
      contact: CONTACT, delaiMois: RECOURS_MOIS, juge: true, lien: `${REGLES_URL}#recours` },
  };
}

/**
 * Faits obligatoires (400 faits_requis) quand l'exposé n'aurait sinon ni fait concret ni règle précise : restriction d'un
 * compte, motif absent ou « autre », motif « illegal » (la disposition légale doit être dite). À appeler seulement quand un
 * exposé va réellement être écrit (migration 0006 présente).
 */
export function exigerFaits({ motif, faits, restriction = false }, HttpError) {
  if (faits) return;
  if (restriction || !motif || motif === "autre" || motif === "illegal") throw new HttpError(400, "faits_requis");
}

/** Faits écrits par Thomas (POST /moderation, champ « faits ») : texte nettoyé, une ligne, 500 caractères au plus. null si absent. */
export function lireFaits(body, nettoyerTexte, HttpError) {
  if (body.faits === undefined || body.faits === null) return null;
  if (typeof body.faits !== "string" || body.faits.length > 2000) throw new HttpError(400, "champ_invalide");
  const f = nettoyerTexte(body.faits).replace(/\s+/g, " ");
  if ([...f].length > FAITS_MAX) throw new HttpError(400, "champ_invalide");
  return f || null;
}

// ---------- instructions SQL (à placer dans le même lot que la décision) ----------
const NOUVEL_ID = "'m_' || lower(hex(randomblob(12)))";
const COLONNES = "id, user_id, cible_type, cible_id, spot_id, decision, motif, automatique, expose, cree_le";

/** Exposé pour UNE personne (si son compte existe encore). */
export function exposePour(db, userId, { type, cibleId = null, spot = null, decision, motif = null, automatique = "aucune", now, ...reste }) {
  const expose = JSON.stringify(construireExpose({ decision, type, motif, automatique, spot, ...reste }));
  return db.prepare(`INSERT INTO decisions_motifs (${COLONNES}) SELECT ${NOUVEL_ID}, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9 WHERE EXISTS (SELECT 1 FROM accounts WHERE user_id = ?1)`)
    .bind(userId, type, cibleId, spot, decision, motif, automatique, expose, now);
}
/**
 * Exposés pour toutes les lignes d'une requête (décisions en lot : délais de la nuit, secrets d'un spot, membres d'une tribu).
 * `select` renvoie user_id, cible_id, spot_id ; ses paramètres sont ?1, ?2… ; les valeurs de l'exposé suivent.
 */
export function exposesSelect(db, select, args, { type, decision, motif = null, automatique = "aucune", now, ...reste }) {
  const expose = JSON.stringify(construireExpose({ decision, type, motif, automatique, ...reste }));
  const k = args.length;
  return db.prepare(`INSERT INTO decisions_motifs (${COLONNES}) SELECT ${NOUVEL_ID}, s.user_id, ?${k + 1}, s.cible_id, s.spot_id, ?${k + 2}, ?${k + 3}, ?${k + 4}, ?${k + 5}, ?${k + 6}
    FROM (${select}) s WHERE s.user_id IS NOT NULL AND EXISTS (SELECT 1 FROM accounts a WHERE a.user_id = s.user_id)`)
    .bind(...args, type, decision, motif, automatique, expose, now);
}
/**
 * Ceux qui ont signalé ce contenu avec un compte, et attendent encore la décision : informés dans le même lot.
 * seulMotif : seulement ceux qui l'ont signalé pour ce motif (conseil d'un récit masqué après un signalement « danger »).
 */
export function informerSignaleurs(db, type, cibleId, issue, motif, now, { seulMotif = null, partie = null } = {}) {
  const expose = JSON.stringify(construireExposeSignaleur({ issue, motif, type, partie }));
  return seulMotif
    ? db.prepare("UPDATE signalements_suivi SET decision = ?3, expose = ?4, decide_le = ?5 WHERE cible_type = ?1 AND cible_id = ?2 AND decision IS NULL AND motif = ?6")
      .bind(type, cibleId, issue, expose, now, seulMotif)
    : db.prepare("UPDATE signalements_suivi SET decision = ?3, expose = ?4, decide_le = ?5 WHERE cible_type = ?1 AND cible_id = ?2 AND decision IS NULL")
      .bind(type, cibleId, issue, expose, now);
}

/**
 * Restriction d'un compte : exposé de la restriction, et perte des titres de gardien (un exposé de plus s'il en avait).
 * Renvoie { stmts, spots } : spots dont le gardien est à recalculer APRÈS le lot.
 */
export async function exposesRestriction(db, userId, { motif, faits, now }, HttpError) {
  const p = await db.prepare("SELECT restreint_le FROM profils_publics WHERE user_id = ?1").bind(userId).first();
  if (!p || p.restreint_le) return { stmts: [], spots: [] }; // déjà restreint (ou sans profil) : pas de second exposé
  if (HttpError) exigerFaits({ motif, faits, restriction: true }, HttpError);
  const { results } = await db.prepare("SELECT spot_id FROM gardiens_spots WHERE user_id = ?1 ORDER BY spot_id LIMIT 50").bind(userId).all();
  const spots = results.map((r) => r.spot_id);
  const stmts = [exposePour(db, userId, { type: "compte", decision: "restriction", motif, faits, now })];
  if (spots.length) {
    stmts.push(exposePour(db, userId, { type: "gardien", cibleId: spots[0], decision: "perte_gardien", motif: "restriction", regle: "gardien", spots, now }));
    stmts.push(db.prepare(`DELETE FROM gardiens_spots WHERE user_id = ?1`).bind(userId));
  }
  return { stmts, spots };
}

/** Levée d'une restriction : exposé seulement si le compte était restreint. */
export async function exposesLevee(db, userId, { faits, now }) {
  const p = await db.prepare("SELECT restreint_le FROM profils_publics WHERE user_id = ?1").bind(userId).first();
  return p?.restreint_le ? [exposePour(db, userId, { type: "compte", decision: "levee_restriction", faits, now })] : [];
}

// ---------- signalement : motif « illegal », accusé de réception ----------
/**
 * Champs du motif « illegal » : explication (10 à 1 000 caractères après nettoyage) et case de bonne foi (true exactement).
 * Compte obligatoire (on doit pouvoir répondre). Renvoie { explication, bonneFoi } ou null pour un autre motif.
 */
export function lireIllegal(body, u, { nettoyerTexte, HttpError, disponible }) {
  if (body.motif !== "illegal") return null;
  if (!disponible) throw new HttpError(400, "champ_invalide");
  if (!u) throw new HttpError(401, "compte_requis");
  if (typeof body.explication !== "string") throw new HttpError(400, "explication_requise");
  if (body.explication.length > 4000) throw new HttpError(400, "explication_trop_longue");
  const e = nettoyerTexte(body.explication).replace(/[ \t]+/g, " ");
  const n = [...e].length;
  if (n < EXPLICATION_MIN) throw new HttpError(400, "explication_requise");
  if (n > EXPLICATION_MAX) throw new HttpError(400, "explication_trop_longue");
  if (body.bonneFoi !== true) throw new HttpError(400, "bonne_foi_requise");
  return { explication: e, bonneFoi: true };
}

const TYPES_FR = { retour: "récit", question: "question", reponse: "réponse", pepite: "pépite", tribu: "tribu", apport: "apport à une fiche", personne: "une personne" };
// Personne visée (GENS-CONTRAT.md § 3.3) : son empreinte « u_ » reste au serveur ; rendue, elle relierait deux pseudos de la même
// personne pour qui l'a signalée.
const CIBLES_PERSONNE = ["personne", "depart", "demande"];
/** Cible rendue (accusé, décisions, export) : jamais l'identifiant d'une personne, d'un départ ou d'une demande. */
const cibleRendue = (type, id, extra = {}) => (CIBLES_PERSONNE.includes(type) ? { type, ...extra } : { type, id, ...extra });
// § 3.3 : les secours du pays, jamais « le 112 » seul (ce n'est pas le numéro officiel partout, au Maroc par exemple).
const SECOURS ="En danger, appelle tout de suite les secours du pays (numéros dans l’app, bouton Urgence). Ocean Buddy n’est pas un service d’urgence.";
function accuse(row) {
  const personne = CIBLES_PERSONNE.includes(row.cible_type);
  return {
    id: row.id, cible: cibleRendue(row.cible_type, row.cible_id), motif: row.motif, recuLe: new Date(row.recu_le).toISOString(),
    etat: row.decision ? "decide" : "en_examen",
    texte: personne
      ? `Nous avons bien reçu ton signalement de cette personne. Thomas l’examine avec soin, de façon objective et sans tarder. Tu verras sa décision et comment la contester dans « Mes signalements ». ${SECOURS}`
      : `Nous avons bien reçu ton signalement de ce contenu (${TYPES_FR[row.cible_type] ?? row.cible_type}). Thomas l’examine avec soin, de façon objective et sans tarder. Tu verras sa décision et comment la contester dans « Mes signalements ».`,
  };
}
/**
 * Signalement fait avec un compte, motif « illegal », alors que cette personne avait déjà signalé ce contenu : la ligne
 * existante devient « illegal » (explication, bonne foi) et est rouverte, au lieu d'être ignorée sans prévenir.
 */
export const SUR_CONFLIT_ILLEGAL = `DO UPDATE SET motif = 'illegal', avec_compte = 1, precision = COALESCE(excluded.precision, precision),
  explication = excluded.explication, bonne_foi_le = excluded.bonne_foi_le, ouvert = 1, cree_le = excluded.cree_le`;
/** Un motif réel (danger, faux…) remplace le « discret » du même compte, rouvert ; jamais un autre motif (GENS-CONTRAT.md § 2.4). */
export const SUR_CONFLIT_DISCRET = `DO UPDATE SET motif = excluded.motif, precision = excluded.precision, ouvert = 1, cree_le = excluded.cree_le
  WHERE signalements_contenus.motif = 'discret'`;

/**
 * Accusé de réception d'un signalement fait avec un compte (ou celui du signalement déjà fait). null sans compte, sans 0006,
 * si le compte n'existe plus (jeton encore valide) ou si aucun signalement OUVERT de cette personne n'existe sur ce contenu
 * (signalement déjà classé : on renvoie alors le suivi existant, sans en créer un qui resterait « en examen » pour rien).
 * Un signalement « illegal » rouvert remet son suivi en examen.
 */
export async function accuserReception(db, u, type, cibleId, motif, now) {
  if (!u || !(await tablesMotifs(db))) return null;
  const b = crypto.getRandomValues(new Uint8Array(12));
  const id = "s_" + [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  const ouvert = type === "retour"
    ? "SELECT 1 FROM retour_signalements WHERE retour_id = ?4 AND auteur = ?2 AND ouvert = 1"
    : "SELECT 1 FROM signalements_contenus WHERE cible_type = ?3 AND cible_id = ?4 AND auteur = ?2 AND ouvert = 1";
  // Un motif réel remplace un « discret » du même compte (GENS-CONTRAT.md § 2.4, point 9) ; « discret » ne remplace jamais rien.
  const conflit = motif === "illegal"
    ? "DO UPDATE SET motif = 'illegal', recu_le = excluded.recu_le, decision = NULL, expose = NULL, decide_le = NULL"
    : motif === "discret" ? "DO NOTHING"
      : "DO UPDATE SET motif = excluded.motif, recu_le = excluded.recu_le, decision = NULL, expose = NULL, decide_le = NULL WHERE signalements_suivi.motif = 'discret'";
  await db.prepare(`INSERT INTO signalements_suivi (id, user_id, cible_type, cible_id, motif, recu_le) SELECT ?1, ?2, ?3, ?4, ?5, ?6
    WHERE EXISTS (SELECT 1 FROM accounts WHERE user_id = ?2) AND EXISTS (${ouvert})
    ON CONFLICT(user_id, cible_type, cible_id) ${conflit}`).bind(id, u.sub, type, cibleId, motif, now).run();
  const row = await db.prepare("SELECT * FROM signalements_suivi WHERE user_id = ?1 AND cible_type = ?2 AND cible_id = ?3").bind(u.sub, type, cibleId).first();
  return row ? accuse(row) : null;
}

// ---------- routes ----------
/** Outils de index.js : { json, limit, readBody, HttpError, requireUser, nettoyerTexte }. */
export function routesMotifs(t) {
  const { json, limit, readBody, HttpError, requireUser } = t;
  const lireJson = (s) => { try { return JSON.parse(s); } catch { return null; } };
  const iso = (x) => (x ? new Date(x).toISOString() : null);

  /** GET /api/v1/decisions : les exposés des décisions qui ME visent (100 derniers), plus récents d'abord. */
  async function decisions(ctx) {
    const u = await requireUser(ctx);
    if (!(await tablesMotifs(ctx.env.DB))) return json(200, { decisions: [], nonLues: 0 }, { "cache-control": "private, no-store" });
    await limit(ctx, "decisions-lire", u.sub, [[60, HOUR]]);
    const db = ctx.env.DB;
    const { results } = await db.prepare(
      "SELECT * FROM decisions_motifs WHERE user_id = ?1 ORDER BY cree_le DESC, rowid DESC LIMIT 100", // même instant : la plus récente d'abord
    ).bind(u.sub).all();
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM decisions_motifs WHERE user_id = ?1 AND lu_le IS NULL").bind(u.sub).first();
    return json(200, {
      decisions: results.map((r) => ({
        id: r.id, cible: cibleRendue(r.cible_type, r.cible_id, { spot: r.spot_id }), decision: r.decision, motif: r.motif, automatique: r.automatique,
        expose: lireJson(r.expose), creeLe: iso(r.cree_le), lu: r.lu_le !== null,
        // Contestation par la route (migration 0009) : date seulement, le texte reste dans l'export.
        ...(r.conteste_le !== undefined ? { contesteLe: iso(r.conteste_le) } : {}),
      })),
      nonLues: n,
    }, { "cache-control": "private, no-store" });
  }
  /** POST /api/v1/decisions/lues : { ids: [...] } (50 au plus) ou { tous: true }. Seulement ses propres exposés. */
  async function lues(ctx) {
    const u = await requireUser(ctx);
    let body;
    try { body = await readBody(ctx.request, 4096); } catch (e) { if (e instanceof HttpError && e.status === 413) throw e; throw new HttpError(400, "champ_invalide"); }
    const db = ctx.env.DB;
    if (!(await tablesMotifs(db))) return json(200, { ok: true, nonLues: 0 });
    await limit(ctx, "decisions-lues", u.sub, [[60, HOUR]]);
    const now = ctx.now();
    if (body.tous === true) await db.prepare("UPDATE decisions_motifs SET lu_le = ?2 WHERE user_id = ?1 AND lu_le IS NULL").bind(u.sub, now).run();
    else {
      const ids = body.ids;
      if (!Array.isArray(ids) || !ids.length || ids.length > 50 || !ids.every((x) => typeof x === "string" && /^m_[a-z0-9]{16,32}$/.test(x))) throw new HttpError(400, "champ_invalide");
      const marks = ids.map((_, i) => `?${i + 3}`).join(",");
      await db.prepare(`UPDATE decisions_motifs SET lu_le = ?2 WHERE user_id = ?1 AND lu_le IS NULL AND id IN (${marks})`).bind(u.sub, now, ...ids).run();
    }
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM decisions_motifs WHERE user_id = ?1 AND lu_le IS NULL").bind(u.sub).first();
    return json(200, { ok: true, nonLues: n });
  }
  /** GET /api/v1/signalements : MES signalements faits avec un compte (accusé de réception, puis décision), 200 derniers. */
  async function signalements(ctx) {
    const u = await requireUser(ctx);
    if (!(await tablesMotifs(ctx.env.DB))) return json(200, { signalements: [] }, { "cache-control": "private, no-store" });
    await limit(ctx, "signalements-lire", u.sub, [[60, HOUR]]);
    const { results } = await ctx.env.DB.prepare("SELECT * FROM signalements_suivi WHERE user_id = ?1 ORDER BY recu_le DESC, id LIMIT 200").bind(u.sub).all();
    return json(200, {
      signalements: results.map((r) => ({ ...accuse(r), decision: r.decision, decideLe: iso(r.decide_le), expose: r.expose ? lireJson(r.expose) : null })),
    }, { "cache-control": "private, no-store" });
  }
  /**
   * POST /api/v1/decisions/contester {id:"m_…", texte} (GENS-CONTRAT.md § 3.5) : une fois par décision, dans les 6 mois
   * (RECOURS_MOIS). Seulement une décision qui ME vise. La contestation entre dans la file du fondateur ; la nouvelle
   * décision écrit un nouvel exposé. Le texte est privé (fondateur seul) : nettoyé, 10 à 1 000 caractères.
   */
  async function contester(ctx) {
    const u = await requireUser(ctx);
    let body;
    try { body = await readBody(ctx.request, 6144); } catch (e) { if (e instanceof HttpError && e.status === 413) throw e; throw new HttpError(400, "champ_invalide"); }
    const db = ctx.env.DB;
    if (!(await tablesMotifs(db))) throw new HttpError(404, "introuvable");
    if (typeof body.id !== "string" || !/^m_[a-z0-9]{16,32}$/.test(body.id) || typeof body.texte !== "string" || body.texte.length > 4000) throw new HttpError(400, "champ_invalide");
    const texte = t.nettoyerTexte(body.texte).replace(/[ \t]+/g, " ");
    const n = [...texte].length;
    if (n < EXPLICATION_MIN || n > EXPLICATION_MAX) throw new HttpError(400, "champ_invalide");
    const col = await db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'decisions_motifs'").first();
    if (!/conteste_le/.test(col?.sql ?? "")) throw new HttpError(404, "introuvable"); // migration 0009 absente
    await limit(ctx, "decisions-contester", u.sub, [[10, DAY]]);
    const now = ctx.now();
    const d = await db.prepare("SELECT cree_le, conteste_le, decision FROM decisions_motifs WHERE id = ?1 AND user_id = ?2").bind(body.id, u.sub).first();
    if (!d) throw new HttpError(404, "introuvable");
    if (d.conteste_le) throw new HttpError(409, "deja_conteste");
    // La réponse à une contestation (« décision maintenue ») clôt le recours par la route : restent l'e-mail et le juge.
    if (d.cree_le < now - RECOURS_MOIS * 30 * DAY || d.decision === "decision_maintenue") throw new HttpError(409, "recours_clos");
    await db.prepare("UPDATE decisions_motifs SET conteste_le = ?3, contestation = ?4 WHERE id = ?1 AND user_id = ?2 AND conteste_le IS NULL").bind(body.id, u.sub, now, texte).run();
    return json(200, { ok: true, contesteLe: iso(now) });
  }
  return {
    "POST /api/v1/decisions/contester": ["decisions_contester", contester],
    "GET /api/v1/decisions": ["decisions", decisions, { csrf: false }],
    "POST /api/v1/decisions/lues": ["decisions_lues", lues],
    "GET /api/v1/signalements": ["signalements_miens", signalements, { csrf: false }],
  };
}

// ---------- compte, export, nuit ----------
/** Suppression du compte : exposés et suivis de signalements (même lot, avant « DELETE FROM accounts »). */
export async function instructionsSuppressionMotifs(db, sub) {
  if (!(await tablesMotifs(db))) return [];
  return [
    db.prepare("DELETE FROM decisions_motifs WHERE user_id = ?1").bind(sub),
    db.prepare("DELETE FROM signalements_suivi WHERE user_id = ?1").bind(sub),
  ];
}
/** Export : décisions qui me visent et mes signalements suivis (null sans la migration 0006). */
export async function exportMotifs(db, sub) {
  if (!(await tablesMotifs(db))) return null;
  const iso = (x) => (x ? new Date(x).toISOString() : null);
  const lireJson = (s) => { try { return JSON.parse(s); } catch { return null; } };
  const { results: d } = await db.prepare("SELECT * FROM decisions_motifs WHERE user_id = ?1 ORDER BY cree_le").bind(sub).all();
  const { results: s } = await db.prepare("SELECT * FROM signalements_suivi WHERE user_id = ?1 ORDER BY recu_le").bind(sub).all();
  return {
    decisions: d.map((r) => ({ id: r.id, cible: cibleRendue(r.cible_type, r.cible_id, { spot: r.spot_id }), decision: r.decision, motif: r.motif,
      automatique: r.automatique, expose: lireJson(r.expose), le: iso(r.cree_le), lu: iso(r.lu_le) })),
    signalementsSuivis: s.map((r) => ({ id: r.id, cible: cibleRendue(r.cible_type, r.cible_id), motif: r.motif, recuLe: iso(r.recu_le),
      decision: r.decision, expose: r.expose ? lireJson(r.expose) : null, decideLe: iso(r.decide_le) })),
  };
}
/**
 * Tâche de nuit : signalements dont le contenu a disparu (retiré par l'auteur, effacé) = « contenu_retire » ; exposés et suivis
 * effacés 12 mois après la décision (exposé d'une restriction en cours gardé ; suivi sans décision gardé tant que le signalement
 * est ouvert, sinon effacé 12 mois après sa réception). Ne lève jamais d'erreur.
 */
export async function motifsNuit(env, deps, logEvent) {
  const db = env.DB, now = deps.now();
  if (!(await tablesMotifs(db))) return;
  try {
    const parti = (type, table) => db.prepare(
      `UPDATE signalements_suivi SET decision = 'contenu_retire', expose = ?3, decide_le = ?2
       WHERE decision IS NULL AND cible_type = ?1 AND NOT EXISTS (SELECT 1 FROM ${table} x WHERE x.id = signalements_suivi.cible_id)`,
    ).bind(type, now, JSON.stringify(construireExposeSignaleur({ issue: "contenu_retire", motif: null, type })));
    const seuil = now - DUREE_MOTIFS_MS;
    // Apports aux fiches : seulement si la migration 0007 est appliquée (sinon la table n'existe pas et le lot échouerait).
    const apports = !!(await db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'apports_spots'").first());
    // Départs et demandes de contact (migration 0011, lot c) : un signalement dont la cible a disparu est clos pour son auteur.
    const quiYVa = !!(await db.prepare("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'demandes_contact'").first());
    await db.batch([
      parti("retour", "retours"), parti("question", "questions_spots"), parti("reponse", "reponses_questions"), parti("pepite", "pepites"), parti("tribu", "tribus"),
      ...(apports ? [parti("apport", "apports_spots")] : []),
      ...(quiYVa ? [parti("depart", "departs"), parti("demande", "demandes_contact")] : []),
      // L'exposé d'une restriction encore en cours est gardé : la personne peut en demander le réexamen à tout moment.
      db.prepare(`DELETE FROM decisions_motifs WHERE cree_le < ?1 AND NOT (decision = 'restriction'
        AND EXISTS (SELECT 1 FROM profils_publics p WHERE p.user_id = decisions_motifs.user_id AND p.restreint_le IS NOT NULL))`).bind(seuil),
      // Suivis décidés : 12 mois après la décision. Sans décision : jamais tant que le signalement est encore ouvert dans la file.
      db.prepare("DELETE FROM signalements_suivi WHERE decision IS NOT NULL AND decide_le < ?1").bind(seuil),
      db.prepare(`DELETE FROM signalements_suivi WHERE decision IS NULL AND recu_le < ?1
        AND NOT EXISTS (SELECT 1 FROM retour_signalements s WHERE signalements_suivi.cible_type = 'retour' AND s.retour_id = signalements_suivi.cible_id
                          AND s.auteur = signalements_suivi.user_id AND s.ouvert = 1)
        AND NOT EXISTS (SELECT 1 FROM signalements_contenus s WHERE s.cible_type = signalements_suivi.cible_type AND s.cible_id = signalements_suivi.cible_id
                          AND s.auteur = signalements_suivi.user_id AND s.ouvert = 1)`).bind(seuil),
    ]);
    logEvent({ evt: "motifs_nuit", reason: "ok" });
  } catch {
    logEvent({ evt: "motifs_nuit", reason: "purge_echec" });
  }
}
