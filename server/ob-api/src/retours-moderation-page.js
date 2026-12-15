// Page de modération du fondateur (GET /api/v1/moderation/page), servie par le Worker sur oceanbuddy.app.
// Réservée au compte OWNER_SUB (connexion par le site : cookie HttpOnly). Pas dans l'app iPhone.
// Une carte par élément, deux gros boutons, le motif en une touche. Le texte des membres est TOUJOURS posé par textContent
// (jamais par innerHTML) ; script autorisé seulement par son nonce ; images seulement depuis ce domaine.
// Étape 2 (TRIBU-CONTRAT.md) : pépites et spots secrets (photo, zone, lien de carte vers la position exacte, servi au
// fondateur seul), questions et réponses, alertes « Je suis du coin », signalements des contenus, badge vérifié.
// « Spots proposés » (PROPOSITIONS-CONTRAT.md) : Retenir ou Refuser (motif dans une liste courte) ; jamais publiés.
// Sections vides (ou absentes sans la migration 0004) : la page des retours reste la même.

export function pageModeration() {
  const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Modération · Ocean Buddy</title>
<style nonce="${nonce}">
body{font:16px/1.45 system-ui,-apple-system,sans-serif;background:#fef9eb;color:#074459;margin:0;padding:16px}
main{max-width:720px;margin:0 auto}h1{font-size:22px;margin:8px 0 4px}h2{font-size:17px;margin:24px 0 8px}
.n{color:#4a5a5f;margin:0 0 12px}.carte{background:#fffdf7;border:1px solid #becac5;border-radius:16px;padding:14px;margin:0 0 10px}
.meta{font-size:13px;color:#4a5a5f}.texte{font-size:17px;margin:8px 0;white-space:pre-wrap}.tag{display:inline-block;font-size:12px;border-radius:99px;padding:2px 8px;margin-right:4px;background:#fdecea;color:#b42318}
.btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}button{font:inherit;font-weight:700;border:0;border-radius:14px;padding:12px 16px;min-height:48px;cursor:pointer}
.titre{font-size:18px;font-weight:700;margin:6px 0 0}.oui{background:#074459;color:#fef9eb}.non{background:#fdbb53;color:#074459}.neutre{background:#e8ece9;color:#074459}
select,input{font:inherit;padding:10px;border-radius:12px;border:1px solid #becac5;background:#fff;min-height:44px}
img{max-width:100%;border-radius:12px;display:block;margin-top:8px}.vide{color:#4a5a5f;font-style:italic}
a{color:#074459;font-weight:700}
</style></head><body><main>
<h1>Modération</h1><p class="n" id="compte">Chargement…</p>
<h2>Photos en attente</h2><div id="photos"></div>
<h2>Conseils écrits</h2><div id="conseils"></div>
<h2>Signalements ouverts</h2><div id="signalements"></div>
<h2>Retours masqués</h2><div id="masques"></div>
<h2>Pépites et spots secrets</h2><div id="pepites"></div>
<h2>« Je suis du coin »</h2><div id="locaux"></div>
<h2>Apports aux fiches (compléments, corrections, commentaires)</h2><div id="apports"></div>
<h2>Spots proposés</h2><p class="n">Jamais publiés ni ajoutés seuls au catalogue : une proposition retenue sert à préparer une vraie fiche, à la main. <a href="/api/v1/propositions/retenues" target="_blank" rel="noopener noreferrer">Spots retenus (JSON)</a></p><div id="propositions"></div>
<h2>Questions</h2><div id="questions"></div>
<h2>Réponses</h2><div id="reponses"></div>
<h2>Signalements (questions, réponses, pépites, tribus, apports)</h2><div id="sigcontenus"></div>
<h2>Personnes signalées</h2><p class="n">Urgents d’abord (« semble avoir moins de 18 ans », « rencontre ») : objectif, décider en 24 h. Jamais de pièce d’identité ni de photo ; dans le doute sur l’âge, la mise en relation reste fermée.</p><div id="personnes"></div>
<h2>Décisions contestées</h2><p class="n">Réexamine, puis décide de nouveau (lever, rétablir) ou maintiens la décision : chaque issue écrit un nouvel exposé et sort la contestation de la file.</p><div id="contestations"></div>
<h2>Âge : lever une réponse « Non »</h2>
<div class="carte"><input id="pseudoage" placeholder="pseudo exact du membre qui a écrit" autocomplete="off">
<div class="btns"><button class="neutre" id="leverage">Lever la réponse « Non »</button></div></div>
<h2>Identités à supprimer chez Supabase</h2><p class="n">Comptes déjà effacés d’Ocean Buddy dont l’identité n’a pas pu être supprimée automatiquement. Supprime CET identifiant exactement (Supabase › Authentication › Users), puis confirme ici.</p><div id="identites"></div>
<h2>Badge vérifié (école, club, shaper)</h2>
<div class="carte"><input id="pseudo" placeholder="pseudo exact du membre" autocomplete="off">
<div class="btns"><button class="oui" id="verifier">Vérifier</button><button class="neutre" id="nonverifie">Retirer le badge</button></div></div>
<h2>Fermer ou rouvrir un spot</h2>
<div class="carte"><input id="spot" placeholder="identifiant du spot (ex. hossegor)" autocomplete="off">
<div class="btns"><button class="non" id="fermer">Fermer aux retours</button><button class="neutre" id="ouvrir">Rouvrir</button></div></div>
</main>
<script nonce="${nonce}">
const MOTIFS={zone_sensible:"Zone sensible (réserve, marae, nids)",local:"Local : doit rester discret",danger:"Conseil dangereux",faux:"Faux ou trompeur",insulte:"Insulte",perso:"Donnée personnelle",pub:"Pub ou spam",illegal:"Contenu illégal",hors_sujet:"Hors sujet",photo_personne:"Personne reconnaissable",photo_qualite:"Photo floue ou hors sujet",autre:"Autre"};
const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=String(txt);return e;};
const date=(t)=>new Date(t).toLocaleString("fr-FR",{dateStyle:"medium",timeStyle:"short"});
const ERREURS={faits_requis:"Écris les faits (ce qui est reproché, et la loi en cause pour « Contenu illégal ») : obligatoires pour « Autre », « Contenu illégal », « Restreindre » et « Maintenir la décision »."};
async function agir(action,cible,motif,faits){
  const corps={action,cible,motif:motif||null};const f=(faits&&faits.value!==undefined?faits.value:faits||"").trim();if(f)corps.faits=f;
  const r=await fetch("/api/v1/moderation",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json","x-ob-csrf":"1"},body:JSON.stringify(corps)});
  if(!r.ok){let c="";try{c=(await r.json()).error||"";}catch{}alert("Échec : "+r.status+(c?" ("+(ERREURS[c]||c)+")":""));return;}charger();
}
function champFaits(){const i=el("input");i.placeholder="Faits : ce qui est reproché (obligatoire pour Autre, Illégal, Restreindre)";i.maxLength=500;i.autocomplete="off";return i;}
function choixMotif(defaut){const s=el("select");for(const[k,v]of Object.entries(MOTIFS)){const o=el("option",null,v);o.value=k;if(k===defaut)o.selected=true;s.append(o);}return s;}
function bouton(txt,cls,f){const b=el("button",cls,txt);b.addEventListener("click",f);return b;}
function vide(box,txt){box.replaceChildren(el("p","vide",txt));}
async function charger(){
  const r=await fetch("/api/v1/moderation",{credentials:"same-origin"});
  if(!r.ok){document.getElementById("compte").textContent="Accès refusé ("+r.status+"). Connecte-toi d'abord sur le site avec le compte du fondateur.";return;}
  const d=await r.json();
  document.getElementById("compte").textContent="À modérer : "+d.aModerer;
  const ph=document.getElementById("photos");ph.replaceChildren();
  if(!d.photos.length)vide(ph,"Aucune photo en attente.");
  for(const p of d.photos){const c=el("div","carte");c.append(el("div","meta",p.spot+" · photo "+p.rang+" · "+date(p.creeLe)));
    const img=el("img");img.alt="Photo à valider";img.src=p.url;c.append(img);const m=choixMotif("photo_qualite"),f=champFaits();
    const b=el("div","btns");b.append(bouton("Valider","oui",()=>agir("valider_photo",p.photo)),bouton("Refuser","non",()=>agir("refuser_photo",p.photo,m.value,f)),m);c.append(b,f);ph.append(c);}
  const co=document.getElementById("conseils");co.replaceChildren();
  if(!d.conseils.length)vide(co,"Aucun conseil en attente.");
  for(const x of d.conseils){const c=el("div","carte");c.append(el("div","meta",x.spot+" (danger "+x.danger+" sur 4) · "+x.activite+" · "+x.niveau+" · "+date(x.creeLe)+(x.etat==="masque"?" · masqué par signalement":"")));
    for(const t of x.etiquettes)c.append(el("span","tag",t));c.append(el("p","texte",x.texte));const m=choixMotif(x.etiquettes.includes("prudence")?"danger":"autre"),f=champFaits();
    const b=el("div","btns");b.append(bouton("Publier","oui",()=>agir("publier_conseil",x.retour)),bouton("Refuser","non",()=>agir("refuser_conseil",x.retour,m.value,f)),m);c.append(b,f);co.append(c);}
  const si=document.getElementById("signalements");si.replaceChildren();
  if(!d.signalements.length)vide(si,"Aucun signalement ouvert.");
  for(const s of d.signalements){const c=el("div","carte");c.append(el("div","meta",s.spot+" · "+(MOTIFS[s.motif]||s.motif)+" · "+(s.avecCompte?"avec compte":"sans compte")+" · retour "+s.etatRetour));
    if(s.precision)c.append(el("p","texte",s.precision));if(s.explication)c.append(el("p","texte","Pourquoi c’est illégal (bonne foi déclarée) : "+s.explication));if(s.conseil)c.append(el("p","texte","Conseil : "+s.conseil));
    const m=choixMotif(s.motif),f=champFaits();
    const b=el("div","btns");b.append(bouton("Masquer le retour","non",()=>agir("masquer",s.retour,m.value,f)),bouton("Classer","neutre",()=>agir("classer_signalements",s.retour,m.value,f)),bouton("Restreindre l'auteur","neutre",()=>{if(confirm("Restreindre cet auteur ?"))agir("restreindre",s.retour,m.value,f);}),m);c.append(b,f);si.append(c);}
  const ma=document.getElementById("masques");ma.replaceChildren();
  if(!d.masques.length)vide(ma,"Aucun retour masqué.");
  for(const x of d.masques){const c=el("div","carte");c.append(el("div","meta",x.spot+" · "+x.activite+" · "+x.niveau+" · motif : "+(MOTIFS[x.motif]||x.motif)));
    if(x.conseil)c.append(el("p","texte",x.conseil));
    const m=choixMotif(x.motif==="signalements"?"autre":x.motif),f=champFaits();
    const b=el("div","btns");b.append(bouton("Rétablir","oui",()=>agir("retablir",x.retour)),bouton("Laisser masqué","neutre",()=>agir("classer_signalements",x.retour,m.value,f)),m);c.append(b,f);ma.append(c);}
  const liste=(id,items,vtxt,f)=>{const box=document.getElementById(id);box.replaceChildren();if(!items||!items.length){vide(box,vtxt);return;}for(const x of items)box.append(f(x));};
  liste("pepites",d.pepites,"Aucune pépite à relire.",(x)=>{const c=el("div","carte");
    c.append(el("div","meta",x.spot+" · "+(x.type==="secret"?"SPOT SECRET · "+x.ambiance+" · "+x.activite+" · niveau min "+x.niveauMin+(x.danger?" · danger "+x.danger:""):"pépite · "+x.categorie)+" · "+x.visibilite+" · "+x.statut+" · "+x.distanceKm+" km du spot"+(x.signale?" · "+x.signale+" signalement(s)":"")));
    c.append(el("p","texte",x.texte));if(x.photo){const img=el("img");img.alt="Photo de la pépite";img.src=x.photo.url;c.append(img);}
    const a=el("a",null,"Voir la position exacte sur la carte");a.href="https://www.openstreetmap.org/?mlat="+encodeURIComponent(x.position.lat)+"&mlon="+encodeURIComponent(x.position.lon)+"#map=15/"+encodeURIComponent(x.position.lat)+"/"+encodeURIComponent(x.position.lon);a.rel="noopener noreferrer";a.target="_blank";c.append(a);
    if(x.zone)c.append(el("div","meta","Zone floue publique : "+x.zone.lat+", "+x.zone.lon+" · rayon "+x.zone.rayon+" m"));
    const m=choixMotif("zone_sensible"),f=champFaits();const b=el("div","btns");
    if(x.statut==="discrete")b.append(bouton("Garder discret","non",()=>agir("garder_discret",x.id,"local",f)),bouton("Lever (pas fondé)","oui",()=>agir("lever_discret",x.id)));
    else if(x.statut==="en_attente")b.append(bouton("Valider","oui",()=>agir("valider_pepite",x.id)),bouton("Refuser","non",()=>agir("refuser_pepite",x.id,m.value,f)),m);
    else b.append(bouton("Masquer","non",()=>agir("masquer",x.id,m.value,f)),bouton(x.statut==="masquee"?"Laisser masquée":"Classer","neutre",()=>agir("classer_signalements",x.id,m.value,f)),m);
    c.append(b,f);return c;});
  liste("locaux",(d.locaux||[]).filter((x)=>x.cibleType==="spot"),"Aucune alerte sur une fiche de spot.",(x)=>{const c=el("div","carte");
    c.append(el("div","meta",x.spot+" · "+x.nombre+" alerte(s) · "+date(x.creeLe)));c.append(el("p","texte","Un local demande que les secrets de ce spot restent discrets. Ils sont masqués jusqu'à ta décision."));
    const b=el("div","btns");b.append(bouton("Garder discret","non",()=>agir("garder_discret",x.cible,"local")),bouton("Classer","neutre",()=>agir("classer_local",x.cible)));c.append(b);return c;});
  const RUB={acces:"Accès",parking:"Parking",dangers:"Dangers",periode:"Meilleure période",materiel:"Matériel",sur_place:"Sur place",niveau:"Niveau",autre:"Autre"},ORI={jy_etais:"J'y étais",local:"Du coin",pro:"C'est son métier",lu:"L'a lu"};
  liste("apports",d.apports||[],"Aucun apport à relire.",(x)=>{const c=el("div","carte");
    c.append(el("div","meta",x.spot+" · "+(x.type==="info"?(x.nature==="correction"?"Correction":"Ajout")+" · "+(RUB[x.rubrique]||x.rubrique):"Commentaire")+(x.origine?" · "+(ORI[x.origine]||x.origine):"")+" · "+x.etat+(x.restreint?" · auteur restreint":"")+(x.signale?" · "+x.signale+" signalement(s)":"")+((x.etiquettes||[]).length?" · à regarder : "+x.etiquettes.join(", "):"")+" · "+date(x.creeLe)));
    c.append(el("p","texte",x.texte));const m=choixMotif(x.type==="info"?"faux":"hors_sujet"),f=champFaits();const b=el("div","btns");
    if(x.etat==="attente")b.append(bouton("Publier (vérifié)","oui",()=>agir("publier_apport",x.id)),bouton("Refuser","non",()=>agir("refuser_apport",x.id,m.value,f)),m);
    else if(x.etat==="masque")b.append(bouton("Rétablir (vérifié)","oui",()=>agir("retablir",x.id)),bouton("Laisser masqué","neutre",()=>agir("classer_signalements",x.id,m.value,f)),m);
    else b.append(bouton("Masquer","non",()=>agir("masquer",x.id,m.value,f)),bouton("Classer","neutre",()=>agir("classer_signalements",x.id,m.value,f)),m);c.append(b,f);return c;});
  const MOTIFS_PROP={deja_catalogue:"Déjà au catalogue",imprecis:"Pas assez précis",lieu_interdit:"Lieu privé ou interdit",hors_sujet:"Hors sujet",autre:"Autre"};
  const ACT={surf:"Surf",bodyboard:"Bodyboard",windsurf:"Windsurf",kitesurf:"Kitesurf",plongee:"Plongée",snorkeling:"Snorkeling",baignade:"Baignade",kayak:"Kayak",paddle:"Paddle"},NIV={debutant:"Débutant",intermediaire:"Intermédiaire",expert:"Expert"};
  liste("propositions",d.propositions||[],"Aucun spot proposé à relire.",(x)=>{const c=el("div","carte");
    c.append(el("div","meta",x.pays+(x.lieu?" · "+x.lieu:"")+" · "+(x.activites||[]).map((a)=>ACT[a]||a).join(", ")+(x.niveau?" · "+(NIV[x.niveau]||x.niveau):"")+" · "+(ORI[x.origine]||x.origine)+(x.restreint?" · auteur restreint":"")+((x.etiquettes||[]).length?" · à regarder : "+x.etiquettes.join(", "):"")+" · "+date(x.creeLe)));
    c.append(el("p","titre",x.nom));c.append(el("p","texte",x.description));
    if(x.proche)c.append(el("p","meta","Existe peut-être déjà : "+x.proche.nom+" ("+x.proche.id+")"));
    if(x.position){const a=el("a",null,"Voir le secteur sur la carte (arrondi à 3 décimales)");a.href="https://www.openstreetmap.org/?mlat="+encodeURIComponent(x.position.lat)+"&mlon="+encodeURIComponent(x.position.lon)+"#map=14/"+encodeURIComponent(x.position.lat)+"/"+encodeURIComponent(x.position.lon);a.rel="noopener noreferrer";a.target="_blank";c.append(a);}
    const mp=el("select");for(const[k,v]of Object.entries(MOTIFS_PROP)){const o=el("option",null,v);o.value=k;if(k===(x.proche?"deja_catalogue":"imprecis"))o.selected=true;mp.append(o);}
    const b=el("div","btns");b.append(bouton("Retenir","oui",()=>agir("retenir_proposition",x.id)),bouton("Refuser","non",()=>agir("refuser_proposition",x.id,mp.value)),mp);c.append(b);
    /* Propositions abusives : restreindre l'auteur (retrouvé par le serveur, jamais affiché), avec le motif et les faits de l'exposé. */
    const m=choixMotif("hors_sujet"),f=champFaits(),r=el("div","btns");
    r.append(x.restreint?bouton("Lever la restriction","neutre",()=>agir("lever",x.id,null,f)):bouton("Restreindre l'auteur","neutre",()=>{if(confirm("Restreindre cet auteur ?"))agir("restreindre",x.id,m.value,f);}),m);
    c.append(r,f);return c;});
  liste("questions",d.questions,"Aucune question à relire.",(x)=>{const c=el("div","carte");c.append(el("div","meta",x.spot+" · "+x.etat+(x.signale?" · "+x.signale+" signalement(s)":"")+" · "+date(x.creeLe)));c.append(el("p","texte",x.texte));
    const m=choixMotif("hors_sujet"),f=champFaits();const b=el("div","btns");
    if(x.etat==="attente")b.append(bouton("Publier","oui",()=>agir("publier_question",x.id)),bouton("Refuser","non",()=>agir("refuser_question",x.id,m.value,f)),m);
    else b.append(bouton("Masquer","non",()=>agir("masquer",x.id,m.value,f)),bouton(x.etat==="masque"?"Laisser masquée":"Classer","neutre",()=>agir("classer_signalements",x.id,m.value,f)),m);c.append(b,f);return c;});
  liste("reponses",d.reponses,"Aucune réponse à relire.",(x)=>{const c=el("div","carte");c.append(el("div","meta",x.spot+" · "+x.etat+(x.signale?" · "+x.signale+" signalement(s)":"")+" · "+date(x.creeLe)));
    c.append(el("p","meta","Question : "+x.questionTexte));c.append(el("p","texte",x.texte));const m=choixMotif("hors_sujet"),f=champFaits();const b=el("div","btns");
    if(x.etat==="attente")b.append(bouton("Publier","oui",()=>agir("publier_reponse",x.id)),bouton("Refuser","non",()=>agir("refuser_reponse",x.id,m.value,f)),m);
    else b.append(bouton("Masquer","non",()=>agir("masquer",x.id,m.value,f)),bouton(x.etat==="masque"?"Laisser masquée":"Classer","neutre",()=>agir("classer_signalements",x.id,m.value,f)),m);c.append(b,f);return c;});
  liste("sigcontenus",d.signalementsContenus,"Aucun signalement ouvert.",(x)=>{const c=el("div","carte");c.append(el("div","meta",x.cibleType+" · "+(MOTIFS[x.motif]||x.motif)+" · "+(x.avecCompte?"avec compte":"sans compte")+" · "+date(x.creeLe)));
    if(x.precision)c.append(el("p","texte",x.precision));
    if(x.explication)c.append(el("p","texte","Pourquoi c’est illégal (bonne foi déclarée) : "+x.explication));
    if(x.textes){c.append(el("p","texte","Tribu : "+x.textes.nom));c.append(el("p","meta","Surnoms : "+x.textes.surnoms.join(", ")));if(x.textes.objets.length)c.append(el("p","meta","Objets : "+x.textes.objets.join(", ")));}
    const m=choixMotif(x.motif),f=champFaits();
    const b=el("div","btns");b.append(bouton(x.cibleType==="tribu"?"Fermer la tribu":"Masquer","non",()=>{if(x.cibleType!=="tribu"||confirm("Effacer cette tribu ?"))agir("masquer",x.cible,m.value,f);}),bouton("Classer","neutre",()=>agir("classer_signalements",x.cible,m.value,f)),bouton("Restreindre l'auteur","neutre",()=>{if(x.cibleType!=="tribu"&&confirm("Restreindre cet auteur ?"))agir("restreindre",x.cible,m.value,f);}),m);c.append(b,f);return c;});
  const MP={mineur:"Semble avoir moins de 18 ans",rencontre:"Rencontre dangereuse",harcelement:"Harcèlement",arnaque:"Arnaque (argent, papiers)",faux_profil:"Faux profil",insulte:"Insulte",perso:"Donnée personnelle",pub:"Pub ou spam",illegal:"Contenu illégal",autre:"Autre"};
  liste("personnes",d.personnes||[],"Aucune personne signalée.",(x)=>{const c=el("div","carte");
    c.append(el("div","meta",(x.urgent?"URGENT · ":"")+x.signalements.length+" signalement(s)"+(x.relationSuspendue?" · mise en relation suspendue":"")+(x.banni?" · banni":"")+(x.compteFerme?" · compte fermé (sous scellé)":"")+" · "+date(x.creeLe)));
    for(const s of x.signalements){c.append(el("p","meta",(MP[s.motif]||s.motif)+(s.pseudoVu?" · pseudo vu : "+s.pseudoVu:"")+" · "+date(s.creeLe)));
      if(s.precision)c.append(el("p","texte",s.precision));if(s.explication)c.append(el("p","texte","Pourquoi c’est illégal (bonne foi déclarée) : "+s.explication));
      if(s.signalement){const b=el("div","btns");b.append(bouton("Signalement infondé","neutre",()=>{if(confirm("Compter ce signalement comme infondé à son auteur ?"))agir("signaleur_abusif",s.signalement);}));c.append(b);}}
    const m=el("select");for(const[k,v]of Object.entries(MP)){const o=el("option",null,v);o.value=k;if(k===x.signalements[0].motif)o.selected=true;m.append(o);}
    const f=champFaits(),b=el("div","btns");
    b.append(x.relationSuspendue?bouton("Rétablir la mise en relation","oui",()=>agir("retablir_relation",x.cible,null,f)):bouton("Suspendre la mise en relation","non",()=>agir("suspendre_relation",x.cible,m.value,f)));
    if(!x.banni)b.append(bouton("Bannir le compte","non",()=>{if(confirm("Bannir ce compte ? L’empreinte de son e-mail sera gardée 3 ans."))agir("bannir",x.cible,m.value,f);}));
    b.append(m);c.append(b,f);return c;});
  liste("contestations",d.contestations||[],"Aucune décision contestée.",(x)=>{const c=el("div","carte");
    c.append(el("div","meta",x.code+(x.motif?" · "+x.motif:"")+" · "+(x.cibleType||"")+" · contestée le "+date(x.contesteLe)));c.append(el("p","texte",x.texte));
    /* Garder la décision : exposé « décision maintenue », avec les faits qui expliquent le choix (obligatoires). */
    const f=champFaits();f.placeholder="Pourquoi la décision est maintenue (obligatoire)";const b=el("div","btns");
    b.append(bouton("Maintenir la décision","neutre",()=>agir("maintenir_decision",x.decision,null,f)));c.append(b,f);return c;});
  liste("identites",d.identites,"Aucune identité en attente.",(x)=>{const c=el("div","carte");c.append(el("div","meta","Demandée le "+date(x.demandeLe)+" · "+x.essais+" essai(s)"+(x.abandonnee?" · essais arrêtés, à supprimer à la main":" · nouvel essai cette nuit")));
    c.append(el("p","texte",x.id));const b=el("div","btns");b.append(bouton("Supprimée chez Supabase","oui",()=>{if(confirm("As-tu supprimé l'identité "+x.id+" chez Supabase ?"))agir("identite_supprimee",x.id);}));c.append(b);return c;});
}
document.getElementById("verifier").addEventListener("click",()=>{const v=document.getElementById("pseudo").value.trim();if(v)agir("verifier",v);});
document.getElementById("nonverifie").addEventListener("click",()=>{const v=document.getElementById("pseudo").value.trim();if(v)agir("retirer_verifie",v);});
document.getElementById("leverage").addEventListener("click",()=>{const v=document.getElementById("pseudoage").value.trim();if(v)agir("lever_age",v);});
document.getElementById("fermer").addEventListener("click",()=>{const v=document.getElementById("spot").value.trim();if(v)agir("fermer_spot",v,"autre");});
document.getElementById("ouvrir").addEventListener("click",()=>{const v=document.getElementById("spot").value.trim();if(v)agir("ouvrir_spot",v);});
charger();
</script></body></html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex",
      "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}
