/* Ocean Buddy : « Mes décisions » et « Mes signalements » (feuilles), à côté de contrib.js et proposer.js.
   Règlement européen sur les services numériques (DSA) : chaque décision qui touche un membre est expliquée (art. 17), et
   celui qui signale avec un compte apprend la suite (art. 16). Contrat : server/ob-api/RETOURS-CONTRAT.md § 12.
   Règles de réseau :
   - rien hors du site, de l’app iPhone avec la capacité « account » ou de l’essai local (OceanContrib.possible) ;
   - les lignes de « Parle-nous » ne se montrent qu’à un compte connecté, quand le service est ouvert (apports ou
     propositions) OU quand un drapeau local dit que la personne a déjà contribué ou signalé (on doit pouvoir lire une
     décision même si le service a été refermé). Les seules questions avant le toucher : l’état des services (déjà posées,
     une fois par visite) et, service ouvert seulement, le compteur des décisions non lues (au plus une fois par visite) ;
   - les listes ne sont demandées qu’au toucher ; à l’ouverture de « Mes décisions », les décisions affichées sont marquées
     comme lues (POST /decisions/lues, par paquets de 50).
   Les textes du serveur (exposés des motifs) sont toujours échappés et jamais traduits. Cadre et gestes : OceanContrib.outils
   (piège à Tab, Échap, focus rendu, erreurs role="alert"). Modèle : suivi-model.js. Styles : contrib.css. */
(() => {
  'use strict';
  const C=window.OceanContrib,M=window.OceanSuiviModel;
  if(!C||!C.outils||!M||C.mesDecisions)return;
  const {api,frame,ouverte,esc,o,NO,connecte,suivre}=C.outils;
  const $=(s,r=document)=>r.querySelector(s);
  const L=k=>M.libelle(k,o());
  const nomSpot=id=>{const s=typeof SPOTS!=='undefined'&&Array.isArray(SPOTS)?SPOTS.find(x=>x.id===id):null;if(!s)return '';return window.SpotName?SpotName.parts(s.name).main:String(s.name).split(' — ')[0];};
  const opts=()=>o({nomSpot});
  const signal=n=>{try{document.dispatchEvent(new CustomEvent(n));}catch(_){}};

  /* ---------- qui voit les lignes ---------- */
  const DRAPEAUX=['ob_apports_miens','ob_propositions_miennes','ob_signalements_miens'];
  const drapeau=()=>{try{return DRAPEAUX.some(k=>localStorage.getItem(k)==='1');}catch(_){return false;}};
  /* Un des services est-il ouvert ? Les questions d’état déjà en place (une par visite chacune), rien d’autre. */
  function serviceOuvert(){
    const a=Promise.resolve(C.outils.etat?C.outils.etat():{ouvert:false}).then(e=>!!(e&&e.ouvert)).catch(()=>false);
    const p=typeof C.propositionsPossibles==='function'?Promise.resolve(C.propositionsPossibles()).catch(()=>false):Promise.resolve(false);
    return Promise.all([a,p]).then(([x,y])=>x||y===true);
  }
  /* Les lignes « Mes décisions » et « Mes signalements » : compte connecté, puis drapeau local (aucun appel) ou service ouvert. */
  function suiviPossible(){
    if(!C.possible()||!connecte())return Promise.resolve(false);
    if(drapeau())return Promise.resolve(true);
    return serviceOuvert();
  }
  /* Le compteur des décisions non lues : au plus une question par visite, service ouvert seulement. */
  let nonLuesP=null,nonLuesN=0;
  function nonLues(){
    if(!C.possible()||!connecte())return Promise.resolve(0);
    if(nonLuesP)return nonLuesP.then(()=>nonLuesN);
    nonLuesP=serviceOuvert().then(ok=>ok?api('GET','/decisions').then(r=>{nonLuesN=r.status===200?M.nonLues(r.data):0;}):null).catch(()=>{});
    return nonLuesP.then(()=>nonLuesN);
  }

  /* ---------- les feuilles ---------- */
  const lien=l=>l?`<a class="sv-link" href="${esc(l.href)}" target="_blank" rel="noopener" ${NO}>${esc(l.libelle)}</a>`:'';
  const bloc=(b,extra='')=>b?`<div class="sv-part"><h4 ${NO}>${esc(b.titre)}</h4>${b.texte?`<p ${NO}>${esc(b.texte)}</p>`:''}${extra}</div>`:'';
  function contester(v){
    return `<section class="sv-recours" aria-labelledby="svRecoursT"><h3 id="svRecoursT" ${NO}>${esc(v.contester.titre)}</h3><p ${NO}>${esc(v.contester.texte)}</p>
      <a class="avis-btn is-soft sv-mail" href="${esc(v.contester.mailto)}" ${NO}>${esc(v.contester.bouton)}</a></section>`;
  }
  function carteDecision(x){
    return `<article class="sv-card" data-sv-id="${esc(x.id)}">
      <div class="sv-top"><span class="sv-chip is-${esc(x.chip.code)}" ${NO}>${esc(x.chip.libelle)}</span>${x.nouveau?`<span class="sv-new" ${NO}>${esc(x.nouveau)}</span>`:''}${x.date?`<small ${NO}>${esc(x.date)}</small>`:''}</div>
      ${x.texte?`<h3 ${NO}>${esc(x.texte)}</h3>`:''}
      <p class="sv-target" ${NO}>${esc(x.contenu)}</p>
      ${x.portee?`<p class="sv-scope" ${NO}>${esc(x.portee)}</p>`:''}
      ${bloc(x.faits)}
      ${x.regle?bloc({titre:x.regle.titre,texte:x.regle.texte},`${x.regle.motif?`<p class="sv-motif" ${NO}>${esc(x.regle.motif)}</p>`:''}${lien(x.regle.lien)}`):''}
      ${bloc(x.qui)}
      <p class="sv-ref" ${NO}>${esc(x.reference)}</p>
    </article>`;
  }
  function carteSignalement(x){
    return `<article class="sv-card" data-sv-id="${esc(x.id)}">
      <div class="sv-top"><span class="sv-chip is-${esc(x.chip.code)}" ${NO}>${esc(x.chip.libelle)}</span>${x.decide||x.recu?`<small ${NO}>${esc(x.decide||x.recu)}</small>`:''}</div>
      <p class="sv-target" ${NO}><b>${esc(x.contenu)}</b>${x.motif?` · ${esc(x.motif)}`:''}</p>
      ${x.texte?`<p class="sv-text" ${NO}>${esc(x.texte)}</p>`:''}
      ${x.portee?`<p class="sv-scope" ${NO}>${esc(x.portee)}</p>`:''}
      ${bloc(x.faits)}
      ${x.regle?bloc({titre:x.regle.titre,texte:x.regle.texte},lien(x.regle.lien)):''}
      ${x.decide&&x.recu?`<p class="sv-ref" ${NO}>${esc(x.recu)}</p>`:''}
    </article>`;
  }
  /* Feuille commune : titre, intro, liste demandée au toucher, contester une seule fois en bas. */
  async function ouvrirListe({titre,chemin,lire,vue,carte,apres}){
    const w=suivre(frame(`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(titre)}</h2><div class="sv-list" aria-busy="true"></div><div class="avis-alert" role="alert" hidden></div>`));
    w.classList.add('sv-wrap');
    const r=await api('GET',chemin);
    if(ouverte()!==w)return;
    const list=$('.sv-list',w),box=$('.avis-alert',w);
    list.removeAttribute('aria-busy');
    const lu=lire(r.status===200?r.data:null),v=vue(lu,opts());
    if(v.etat==='erreur'){
      const i=M.issue(r.status===200?0:r.status,r.data,o());
      box.innerHTML=`<p ${NO}>${esc(i.message)}</p>${C.outils.suites(i)}`;box.hidden=false;return;
    }
    list.innerHTML=`<p class="sv-intro" ${NO}>${esc(v.intro)}</p>
      ${v.etat==='vide'?`<p class="sv-vide" ${NO}>${esc(v.vide)}</p>`:v.items.map(carte).join('')}
      ${v.sansCompte?`<p class="sv-note" ${NO}>${esc(v.sansCompte)}</p>`:''}
      ${v.etat==='plein'?contester(v):''}`;
    if(apres)apres(lu);
  }
  /* « Mes décisions » : à l’ouverture, les décisions affichées sont marquées comme lues ; la pastille suit. */
  function mesDecisions(){
    if(!C.possible())return false;
    ouvrirListe({titre:L('decisions'),chemin:'/decisions',lire:M.lireDecisions,vue:M.vueDecisions,carte:carteDecision,apres:async lu=>{
      if(!lu.ok)return;
      nonLuesN=lu.nonLues;
      let n=null;
      for(const corps of M.corpsLues(lu)){const r=await api('POST','/decisions/lues',corps);if(r.status===200&&r.data&&Number.isInteger(r.data.nonLues))n=r.data.nonLues;}
      if(n!==null)nonLuesN=n;else if(!M.corpsLues(lu).length)nonLuesN=0;
      signal('ob:decisions-lues');
    }});
    return true;
  }
  function mesSignalements(){
    if(!C.possible())return false;
    ouvrirListe({titre:L('signalements'),chemin:'/signalements',lire:M.lireSignalements,vue:M.vueSignalements,carte:carteSignalement});
    return true;
  }

  C.mesDecisions=mesDecisions;
  C.mesSignalements=mesSignalements;
  C.suiviPossible=suiviPossible;
  C.decisionsNonLues=nonLues;
  C.decisionsNonLuesConnues=()=>nonLuesN;
})();
