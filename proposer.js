/* Ocean Buddy : « Proposer un spot » et « Mes propositions » (feuilles), à côté de contrib.js.
   Un membre signale un spot qui manque au catalogue ; l’équipe relit. Une proposition n’est jamais publique et n’entre
   jamais seule dans le catalogue : une proposition retenue sert à préparer une vraie fiche.
   - FERMÉ par défaut : rien ne s’affiche tant que /api/v1/propositions/etat ne répond pas ouvert:true (une question par
     visite). Contrat : server/ob-api/PROPOSITIONS-CONTRAT.md. Mêmes lieux que contrib.js (oceanbuddy.app, app iPhone avec
     la capacité « account », essai local ?apports=essai).
   - Les feuilles reprennent le cadre et les règles de contrib.js (piège à Tab, Échap, focus rendu, erreurs role="alert") :
     window.OceanContrib.outils. Les textes des membres et du serveur sont toujours échappés, jamais traduits.
   - La position n’est demandée qu’au toucher de « Utiliser ma position », et arrondie avant de quitter l’appareil.
   - Brouillon gardé EN MÉMOIRE seulement (feuille fermée, fiche « existe peut-être déjà » ouverte), jusqu’à l’envoi.
   Expose window.OceanContrib.proposerSpot() et window.OceanContrib.propositionsPossibles() (promesse : service ouvert ?).
   Point d’entrée : une ligne dans « Parle-nous » (community.js). Modèle : propositions-model.js. Styles : contrib.css. */
(() => {
  'use strict';
  const C=window.OceanContrib,M=window.OceanPropositionsModel;
  if(!C||!C.outils||!M||C.proposerSpot)return;
  const {raw,api,passager,frame,fermer,ouverte,radios,radio,IC,esc,o,NO,dire,octets,avecProfil}=C.outils;
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
  const L=k=>M.libelle(k,o());
  const P=()=>C.outils.profil();

  /* ---------- le service : une question par visite (sauf panne passagère, au plus une fois par minute) ---------- */
  let etatP=null,etatApres=0;
  function propositionsPossibles(){
    if(!C.possible())return Promise.resolve(false);
    if(etatP)return etatP.then(e=>e.ouvert);
    if(Date.now()<etatApres)return Promise.resolve(false);
    etatP=raw('GET','/propositions/etat').then(r=>{
      if(passager(r.status)){etatP=null;etatApres=Date.now()+60000;}
      return M.lireEtat(r.status===200?r.data:null);
    });
    return etatP.then(e=>e.ouvert);
  }
  const fermeAuServeur=()=>{etatP=Promise.resolve({ouvert:false});try{document.dispatchEvent(new CustomEvent('ob:propositions'));}catch(_){}};

  /* ---------- « Mes propositions » sans le service : compte connecté + drapeau local « j’ai déjà proposé » ----------
     Le drapeau ('1' seulement, jamais de contenu) est posé après un envoi réussi et suit la liste lue ensuite. */
  const DRAPEAU='ob_propositions_miennes';
  const aPropose=()=>{try{return localStorage.getItem(DRAPEAU)==='1';}catch(_){return false;}};
  function marquer(on){
    if(on===aPropose())return;
    try{if(on)localStorage.setItem(DRAPEAU,'1');else localStorage.removeItem(DRAPEAU);}catch(_){}
    try{document.dispatchEvent(new CustomEvent('ob:propositions-miennes'));}catch(_){}
  }
  /* Compte connecté sur cet appareil : l’état d’account-sync.js (chargé tard), ou sa copie locale (même clé, lecture seule). */
  const connecte=()=>{try{const st=window.OceanAccount?.state?.()??JSON.parse(localStorage.getItem('oceanbuddy_sync_v1')||'null');return !!st&&st.linked===true;}catch(_){return false;}};
  const miennesPossibles=()=>C.possible()&&connecte()&&aPropose();

  /* ---------- « Proposer un spot » ---------- */
  let brouillon=null;
  const PIN='<path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>';
  const pin=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${PIN}</svg>`;
  function ouvrirFormulaire(){
    const f=M.formulaire(o()),b=brouillon;
    const st={id:b?b.id:M.nouvelId(octets),activites:b?b.activites.slice():[],niveau:b?b.niveau:'',origine:b?b.origine:null,position:b?b.position:null,confirme:false};
    brouillon=null;
    const champ=(nom,id,c,{facultatif=false,first=false}={})=>`<label class="avis-l" for="${id}" ${NO}>${esc(c.libelle)}${facultatif?` <small>${esc(f.facultatif)}</small>`:''}</label>
      <input id="${id}" name="${nom}" type="text" autocomplete="off" maxlength="${c.max*2}" ${c.placeholder?`placeholder="${esc(c.placeholder)}"`:''} aria-describedby="${id}Err" ${first?'data-ct-first':''} ${NO}>
      <p class="avis-err" role="alert" id="${id}Err" data-err="${nom}" hidden ${NO}></p>`;
    const check=c=>`<button type="button" role="checkbox" aria-checked="${st.activites.includes(c.v)?'true':'false'}" data-v="${esc(c.v)}" ${NO}>${esc(c.libelle)}</button>`;
    const w=frame(`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(f.titre)}</h2><p class="avis-spot ct-intro" ${NO}>${esc(f.intro)}</p>
      <form class="avis-form ct-form ct-prop" novalidate>
        ${champ('nom','cpNom',f.nom,{first:true})}
        ${champ('pays','cpPays',f.pays)}
        ${champ('lieu','cpLieu',f.lieu,{facultatif:true})}
        <fieldset class="avis-set"><legend ${NO}>${esc(f.activites.question)}</legend><div class="avis-chips" role="group" aria-label="${esc(f.activites.question)}" aria-describedby="cpActErr" data-cp-acts>${f.activites.choix.map(check).join('')}</div>
          <p class="avis-err" role="alert" id="cpActErr" data-err="activites" hidden ${NO}></p></fieldset>
        <fieldset class="avis-set"><legend ${NO}>${esc(f.niveaux.question)} <small>${esc(f.facultatif)}</small></legend><div class="avis-chips" role="radiogroup" aria-label="${esc(f.niveaux.question)}" data-cp-g="niveau">${f.niveaux.choix.map(c=>radio(c.v,esc(c.libelle),c.v===st.niveau)).join('')}</div></fieldset>
        <fieldset class="avis-set"><legend ${NO}>${esc(f.origines.question)}</legend><div class="avis-chips" role="radiogroup" aria-label="${esc(f.origines.question)}" aria-describedby="cpOriErr" data-cp-g="origine">${f.origines.choix.map((c,i)=>radio(c.v,esc(c.libelle),c.v===st.origine,{tab:st.origine==null&&i===0})).join('')}</div>
          <p class="avis-err" role="alert" id="cpOriErr" data-err="origine" hidden ${NO}></p></fieldset>
        <label class="avis-l" for="cpDesc" ${NO}>${esc(f.description.libelle)}</label>
        <textarea id="cpDesc" name="description" rows="4" maxlength="${f.description.max*2}" aria-describedby="cpDescErr" placeholder="${esc(f.description.placeholder)}" ${NO}></textarea>
        <div class="avis-under"><p class="avis-err" role="alert" id="cpDescErr" data-err="description" hidden ${NO}></p><span class="avis-count" ${NO}>0 / ${f.description.max}</span></div>
        <div class="cp-pos" data-cp-pos></div>
        <div class="avis-alert" role="alert" hidden></div>
        <button type="submit" class="avis-send" ${NO}>${esc(f.envoyer)}</button>
        <p class="avis-fine ct-fine" ${NO}>${IC.check}<span>${esc(f.prive)} ${esc(f.regles)}</span></p>
      </form>
      <button type="button" class="avis-later" data-cp-miennes ${NO}>${esc(f.miennes)}</button>`);
    w.classList.add('cp-wrap');
    const form=$('form',w),ta=$('#cpDesc',form),count=$('.avis-count',form),box=$('.avis-alert',form),pos=$('[data-cp-pos]',form);
    const inputs={nom:$('#cpNom',form),pays:$('#cpPays',form),lieu:$('#cpLieu',form),description:ta};
    if(b){for(const k of Object.keys(inputs))inputs[k].value=b[k]||'';}
    const err=(nom,msg)=>{const el=$(`[data-err="${nom}"]`,form);if(el){el.hidden=!msg;el.textContent=msg||'';}
      const c=inputs[nom];if(c){if(msg)c.setAttribute('aria-invalid','true');else c.removeAttribute('aria-invalid');}};
    const valeurs=()=>({id:st.id,nom:inputs.nom.value,pays:inputs.pays.value,lieu:inputs.lieu.value,description:ta.value,activites:st.activites,niveau:st.niveau,origine:st.origine,position:st.position});
    w.garde=()=>{const v=valeurs();brouillon=(v.nom+v.pays+v.lieu+v.description).trim()||v.activites.length||v.origine||v.position?{...v,activites:v.activites.slice()}:null;};
    for(const k of Object.keys(inputs))inputs[k].addEventListener('input',()=>err(k,''));
    $$('[data-cp-g]',form).forEach(g=>radios(g,v=>{st[g.dataset.cpG]=v;err(g.dataset.cpG,'');}));
    $('[data-cp-acts]',form).addEventListener('click',e=>{const x=e.target.closest('[role=checkbox]');if(!x)return;
      const on=x.getAttribute('aria-checked')!=='true';x.setAttribute('aria-checked',on?'true':'false');
      st.activites=on?[...st.activites,x.dataset.v]:st.activites.filter(a=>a!==x.dataset.v);err('activites','');});
    const compte=()=>{const n=[...ta.value.trim()].length;count.textContent=n+' / '+f.description.max;count.classList.toggle('is-over',n>f.description.max);};
    ta.addEventListener('input',compte);compte();

    /* Position : demandée seulement ici, au toucher ; arrondie tout de suite, jamais gardée plus précise. */
    function dessinerPosition(etat,focus){
      pos.innerHTML=st.position
        ?`<p class="cp-pos-ok" ${NO}>${pin}<span>${esc(f.position.ok)}</span></p><button type="button" class="cp-pos-btn is-soft" data-cp-pos-off ${NO}>${esc(f.position.retirer)}</button>`
        :`<button type="button" class="cp-pos-btn" data-cp-pos-on ${etat==='cherche'?'disabled':''} ${etat==='cherche'?'aria-busy="true"':''} ${NO}>${pin}<span>${esc(etat==='cherche'?f.position.enCours:f.position.bouton)}</span></button>
          <p class="cp-pos-aide${etat==='echec'?' is-err':''}" ${etat==='echec'?'role="alert"':''} ${NO}>${esc(etat==='echec'?f.position.echec:f.position.aide)}</p>`;
      if(focus)$('button',pos)?.focus({preventScroll:true});
    }
    dessinerPosition();
    pos.addEventListener('click',e=>{
      if(e.target.closest('[data-cp-pos-off]')){st.position=null;st.confirme=false;dessinerPosition('',true);return;}
      if(!e.target.closest('[data-cp-pos-on]'))return;
      const src=window.OceanMobile?.native?window.OceanMobile:navigator.geolocation;
      if(!src||typeof src.getCurrentPosition!=='function'){dessinerPosition('echec',true);return;}
      dessinerPosition('cherche');
      try{
        src.getCurrentPosition(p=>{
          if(ouverte()!==w)return;
          const c=p&&p.coords;
          if(!c||!Number.isFinite(c.latitude)||!Number.isFinite(c.longitude)){dessinerPosition('echec',true);return;}
          st.position={lat:M.arrondi(c.latitude),lon:M.arrondi(c.longitude)};st.confirme=false;dessinerPosition('',true);
        },()=>{if(ouverte()===w)dessinerPosition('echec',true);},{enableHighAccuracy:false,timeout:10000,maximumAge:300000});
      }catch(_){dessinerPosition('echec',true);}
    });

    /* « Ce spot existe peut-être déjà » : la fiche du catalogue, ou l’envoi confirmé. */
    /* Tant que le rappel est affiché, son bouton « envoyer » remplace celui du formulaire ; un changement le retire. */
    const envoi=$('.avis-send',form);
    function sansProche(){if(box.classList.contains('is-info')){box.hidden=true;box.innerHTML='';box.classList.remove('is-info');envoi.hidden=false;}}
    form.addEventListener('input',sansProche);form.addEventListener('click',e=>{if(e.target.closest('[role=radio],[role=checkbox],[data-cp-pos-off]'))sansProche();});
    function montrerProche(p){
      const v=M.vueProche(p,o());
      envoi.hidden=true;
      box.classList.add('is-info');
      box.innerHTML=`<p class="cp-proche-t" ${NO}><b>${esc(v.titre)}</b></p><p ${NO}>${esc(v.texte)}</p>
        <div class="cp-proche-acts">${typeof window.openSpot==='function'?`<button type="button" class="avis-btn is-soft" data-cp-voir="${esc(p.id)}" ${NO}>${esc(v.voir)}</button>`:''}
        <button type="button" class="avis-btn" data-cp-confirme ${NO}>${esc(v.envoyer)}</button></div>`;
      box.hidden=false;
      $('[data-cp-voir],[data-cp-confirme]',box)?.focus({preventScroll:true});
    }
    w.addEventListener('click',e=>{
      const voir=e.target.closest('[data-cp-voir]');
      if(voir){const id=voir.dataset.cpVoir;fermer();try{window.openSpot(id);}catch(_){}return;}
      if(e.target.closest('[data-cp-confirme]')){st.confirme=true;form.requestSubmit?form.requestSubmit():form.dispatchEvent(new Event('submit',{cancelable:true}));return;}
      if(e.target.closest('[data-cp-miennes]')){ouvrirMiennes();return;}
      if(e.target.closest('[data-ct-compte]')){fermer(true);try{window.OceanAccount.open();}catch(_){}return;}
    });
    /* Pas de profil, ou règles changées : la feuille du profil, puis le formulaire revient avec le brouillon. */
    w.addEventListener('click',async e=>{
      const x=e.target.closest('[data-ct-profil]');if(!x||x.disabled)return;
      w.garde();const garde=brouillon;
      x.disabled=true;const lu=await C.outils.lireProfil(true);x.disabled=false;
      if(ouverte()!==w)return;
      const revenir=()=>{brouillon=garde;ouvrirFormulaire();};
      if(P()&&P().aDemander(lu))return C.outils.ouvrirProfil(lu,revenir);
      if(lu.etat==='a_jour')return revenir();
      echec(M.issue(lu.etat==='compte'?401:lu.etat==='passager'?0:503,null,o()));
    });
    function echec(i){
      box.classList.remove('is-info');
      box.innerHTML=`<p ${NO}>${esc(i.message)}</p>${i.etat==='compte'&&window.OceanAccount?.open?`<button type="button" class="avis-btn is-soft" data-ct-compte ${NO}>${esc(L('connecter'))}</button>`:''}${i.etat==='profil'&&P()?`<button type="button" class="avis-btn is-soft" data-ct-profil ${NO}>${esc(P().libelle(i.code==='regles_requises'?'majProfil':'creer',o()))}</button>`:''}`;
      box.hidden=false;
    }
    const ORDRE=['nom','pays','lieu','activites','origine','description'];
    const cibleDe=k=>inputs[k]||(k==='activites'?$('[data-cp-acts] button',form):k==='origine'?$('[data-cp-g="origine"] [tabindex="0"]',form):null);
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      const btn=$('.avis-send',form);if(btn.disabled)return;
      box.hidden=true;box.innerHTML='';box.classList.remove('is-info');envoi.hidden=false;ORDRE.forEach(k=>err(k,''));
      const c=M.corpsProposition({...valeurs(),confirme:st.confirme});
      if(!c.ok){
        const k=ORDRE.filter(x=>c.erreurs[x]);
        k.forEach(x=>err(x,M.messageErreur(x,c.erreurs[x],o())));
        if(k.length)cibleDe(k[0])?.focus();else echec(M.issue(400,{error:'champ_invalide'},o()));
        return;
      }
      btn.disabled=true;const label=btn.textContent;btn.textContent=f.envoi;
      const r=await api('POST','/propositions',c.corps),i=M.issue(r.status,r.data,o()),lu=i.ok?M.lireEnvoi(r.data):null;
      btn.disabled=false;btn.textContent=label;
      if(lu&&lu.etat==='proche'){if(ouverte()===w)montrerProche(lu.proche);else{w.garde=null;}return;}
      if(lu){
        w.garde=null;brouillon=null;marquer(true);
        if(ouverte()===w)ouvrirMerci(f);else dire(f.merci.titre);
        return;
      }
      st.confirme=false;
      if(i.etat==='ferme'){fermer();fermeAuServeur();dire(i.message);return;}
      if(i.etat==='texte'){const k=M.champRefuse(r.data)||'description';err(k,i.message);inputs[k]?.focus();return;}
      /* Réponse reçue mais illisible : la proposition est peut-être arrivée ; renvoyer est sans risque (même identifiant). */
      echec(i.ok?M.issue(400,null,o()):i);
    });
  }
  function ouvrirMerci(f){
    frame(`<div class="avis-merci"><img src="assets/poulpy/adulte/voyageur.webp" alt="" width="96" height="96" decoding="async">
      <h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(f.merci.titre)}</h2><p ${NO}>${esc(f.merci.texte)}</p>
      <button type="button" class="avis-btn" data-ct-close data-ct-first ${NO}>${esc(L('fermer'))}</button>
      <button type="button" class="avis-later" data-cp-miennes ${NO}>${esc(f.miennes)}</button></div>`)
      .addEventListener('click',e=>{if(e.target.closest('[data-cp-miennes]'))ouvrirMiennes();});
  }

  /* ---------- « Mes propositions » ---------- */
  async function ouvrirMiennes(){
    const w=frame(`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(L('miennes'))}</h2><div class="cp-list" aria-busy="true"></div><div class="avis-alert" role="alert" hidden></div>`);
    w.classList.add('cp-wrap');
    const list=$('.cp-list',w),box=$('.avis-alert',w);
    const r=await api('GET','/propositions/miennes');
    if(ouverte()!==w)return;
    list.removeAttribute('aria-busy');
    const lu=M.lireMiennes(r.status===200?r.data:null);
    if(lu.ok)marquer(lu.propositions.length>0);
    if(!lu.ok){const i=M.issue(r.status===200?0:r.status,r.data,o());box.innerHTML=`<p ${NO}>${esc(i.message)}</p>${i.etat==='compte'&&window.OceanAccount?.open?`<button type="button" class="avis-btn is-soft" data-ct-compte ${NO}>${esc(L('connecter'))}</button>`:''}`;box.hidden=false;}
    else if(!lu.propositions.length)list.innerHTML=`<p class="cp-vide" ${NO}>${esc(L('miennesVide'))}</p>`;
    else list.innerHTML=lu.propositions.map(x=>{const e=M.etatAffiche(x,o());
      return `<article class="cp-row" data-cp-id="${esc(x.id)}"><div class="cp-row-h"><h3 ${NO}>${esc(x.nom)}</h3><span class="ct-state is-${esc(e.etat)}" ${NO}>${esc(e.libelle)}</span></div>
        <p class="cp-where" ${NO}>${esc(x.lieu?x.lieu+' · '+x.pays:x.pays)}</p>
        ${e.detail?`<p class="cp-detail is-${esc(e.etat)}" ${NO}>${esc(e.detail)}</p>`:''}
        ${e.retirable?`<button type="button" class="ct-drop" data-cp-retirer ${NO}>${esc(L('retirer'))}</button>`:''}</article>`;}).join('');
    w.addEventListener('click',e=>{
      if(e.target.closest('[data-ct-compte]')){fermer(true);try{window.OceanAccount.open();}catch(_){}return;}
      const row=e.target.closest('[data-cp-retirer]')?.closest('[data-cp-id]');if(!row)return;
      const x=lu.ok&&lu.propositions.find(y=>y.id===row.dataset.cpId);if(x)ouvrirRetirer(x);
    });
  }
  function ouvrirRetirer(x){
    const w=frame(`<h2 id="ctSheetT" tabindex="-1" ${NO}>${esc(L('retirerConfirme'))}</h2><p class="ct-quote" ${NO}>${esc(x.nom)} · ${esc(x.pays)}</p>
      <div class="avis-alert" role="alert" hidden></div>
      <button type="button" class="avis-btn" data-cp-oui data-ct-first ${NO}>${esc(L('retirer'))}</button><button type="button" class="avis-later" data-cp-non ${NO}>${esc(L('annuler'))}</button>`);
    w.addEventListener('click',async e=>{
      if(e.target.closest('[data-cp-non]')){ouvrirMiennes();return;}
      const b=e.target.closest('[data-cp-oui]');if(!b||b.disabled)return;
      b.disabled=true;
      const c=M.corpsRetirer(x.id),r=c.ok?await api('POST','/propositions/retirer',c.corps):{status:400,data:null},i=M.issue(r.status,r.data,o());
      b.disabled=false;
      if(ouverte()!==w)return;
      /* Déjà retirée ailleurs (404) : c’est fait. */
      if(!i.ok&&i.etat!=='introuvable'){const box=$('.avis-alert',w);box.innerHTML=`<p ${NO}>${esc(i.message)}</p>`;box.hidden=false;return;}
      dire(L('retiree'));ouvrirMiennes();
    });
  }

  /* Le point d’entrée : le service doit être ouvert ; le profil public est demandé avant d’écrire. */
  async function proposerSpot(bouton){
    if(!(await propositionsPossibles()))return false;
    await avecProfil(ouvrirFormulaire,bouton&&bouton.getAttribute?bouton:null);
    return true;
  }
  C.proposerSpot=proposerSpot;
  C.propositionsPossibles=propositionsPossibles;
  C.miennesPossibles=miennesPossibles;
  /* Geste explicite : ne dépend ni de l’état du service ni du profil, seulement du compte et du drapeau local. */
  C.mesPropositions=()=>{if(!miennesPossibles())return false;ouvrirMiennes();return true;};
})();
