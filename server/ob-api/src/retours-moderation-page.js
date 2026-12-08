// Page de modération du fondateur (GET /api/v1/moderation/page), servie par le Worker sur oceanbuddy.app.
// Réservée au compte OWNER_SUB (connexion par le site : cookie HttpOnly). Pas dans l'app iPhone.
// Une carte par élément, deux gros boutons, le motif en une touche. Le texte des membres est TOUJOURS posé par textContent
// (jamais par innerHTML) ; script autorisé seulement par son nonce ; images seulement depuis ce domaine.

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
.oui{background:#074459;color:#fef9eb}.non{background:#fdbb53;color:#074459}.neutre{background:#e8ece9;color:#074459}
select,input{font:inherit;padding:10px;border-radius:12px;border:1px solid #becac5;background:#fff;min-height:44px}
img{max-width:100%;border-radius:12px;display:block;margin-top:8px}.vide{color:#4a5a5f;font-style:italic}
</style></head><body><main>
<h1>Modération</h1><p class="n" id="compte">Chargement…</p>
<h2>Photos en attente</h2><div id="photos"></div>
<h2>Conseils écrits</h2><div id="conseils"></div>
<h2>Signalements ouverts</h2><div id="signalements"></div>
<h2>Retours masqués</h2><div id="masques"></div>
<h2>Fermer ou rouvrir un spot</h2>
<div class="carte"><input id="spot" placeholder="identifiant du spot (ex. hossegor)" autocomplete="off">
<div class="btns"><button class="non" id="fermer">Fermer aux retours</button><button class="neutre" id="ouvrir">Rouvrir</button></div></div>
</main>
<script nonce="${nonce}">
const MOTIFS={danger:"Conseil dangereux",faux:"Faux ou trompeur",insulte:"Insulte",perso:"Donnée personnelle",pub:"Pub ou spam",hors_sujet:"Hors sujet",photo_personne:"Personne reconnaissable",photo_qualite:"Photo floue ou hors sujet",autre:"Autre"};
const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=String(txt);return e;};
const date=(t)=>new Date(t).toLocaleString("fr-FR",{dateStyle:"medium",timeStyle:"short"});
async function agir(action,cible,motif){
  const r=await fetch("/api/v1/moderation",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json","x-ob-csrf":"1"},body:JSON.stringify({action,cible,motif:motif||null})});
  if(!r.ok){alert("Échec : "+r.status);return;}charger();
}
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
    const img=el("img");img.alt="Photo à valider";img.src=p.url;c.append(img);const m=choixMotif("photo_qualite");
    const b=el("div","btns");b.append(bouton("Valider","oui",()=>agir("valider_photo",p.photo)),bouton("Refuser","non",()=>agir("refuser_photo",p.photo,m.value)),m);c.append(b);ph.append(c);}
  const co=document.getElementById("conseils");co.replaceChildren();
  if(!d.conseils.length)vide(co,"Aucun conseil en attente.");
  for(const x of d.conseils){const c=el("div","carte");c.append(el("div","meta",x.spot+" (danger "+x.danger+" sur 4) · "+x.activite+" · "+x.niveau+" · "+date(x.creeLe)+(x.etat==="masque"?" · masqué par signalement":"")));
    for(const t of x.etiquettes)c.append(el("span","tag",t));c.append(el("p","texte",x.texte));const m=choixMotif(x.etiquettes.includes("prudence")?"danger":"autre");
    const b=el("div","btns");b.append(bouton("Publier","oui",()=>agir("publier_conseil",x.retour)),bouton("Refuser","non",()=>agir("refuser_conseil",x.retour,m.value)),m);c.append(b);co.append(c);}
  const si=document.getElementById("signalements");si.replaceChildren();
  if(!d.signalements.length)vide(si,"Aucun signalement ouvert.");
  for(const s of d.signalements){const c=el("div","carte");c.append(el("div","meta",s.spot+" · "+(MOTIFS[s.motif]||s.motif)+" · "+(s.avecCompte?"avec compte":"sans compte")+" · retour "+s.etatRetour));
    if(s.precision)c.append(el("p","texte",s.precision));if(s.conseil)c.append(el("p","texte","Conseil : "+s.conseil));
    const b=el("div","btns");b.append(bouton("Masquer le retour","non",()=>agir("masquer",s.retour,s.motif)),bouton("Classer","neutre",()=>agir("classer_signalements",s.retour)),bouton("Restreindre l'auteur","neutre",()=>{if(confirm("Restreindre cet auteur ?"))agir("restreindre",s.retour);}));c.append(b);si.append(c);}
  const ma=document.getElementById("masques");ma.replaceChildren();
  if(!d.masques.length)vide(ma,"Aucun retour masqué.");
  for(const x of d.masques){const c=el("div","carte");c.append(el("div","meta",x.spot+" · "+x.activite+" · "+x.niveau+" · motif : "+(MOTIFS[x.motif]||x.motif)));
    if(x.conseil)c.append(el("p","texte",x.conseil));
    const b=el("div","btns");b.append(bouton("Rétablir","oui",()=>agir("retablir",x.retour)),bouton("Laisser masqué","neutre",()=>agir("classer_signalements",x.retour)));c.append(b);ma.append(c);}
}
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
