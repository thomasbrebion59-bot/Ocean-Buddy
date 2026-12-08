/* Ocean Buddy : window.OceanRecits, façade unique des récits pour l'interface (docs/interface/CONTRAT-MOTEUR.md, partie M3).
   Au-dessus de ce qui existe : spot-retours.js (chemin réseau, état « ouvert », lecture d'un spot, masques sur l'appareil),
   spot-retours-model.js et session-retour-model.js (contrôle des réponses), recits-model.js (modèle pur de cette façade).
   Routes lues : server/ob-api/RETOURS-CONTRAT.md, GET /retours/etat, GET /retours?spot=, POST /retours, POST /retours/signaler,
   POST /blocages. Aucune route nouvelle.
     etat()                          'ouvert' | 'ferme', synchrone (dernière réponse de GET /retours/etat ; rien lu : 'ferme')
     garder(recit)                   {ok:true, id} | {ok:false, erreur:'champ_invalide'|'stockage'} ; privé, hors ligne compris
     envoyer(recit)                  Promise<{etat:'envoye'|'file'|'prive'|'refuse', raison?}>
     liste(spot)                     Promise<{etat:'ferme'} | {etat:'vide'} | {etat:'plein', recits, synthese, suite}>
     signaler(id, motif, precision?) Promise<{ok:true} | {ok:false, erreur}>
     masquer(auteurOuRecitId)        Promise<{ok:true, enAttente?} | {ok:false, erreur}>
   FERMÉ par défaut : sans spot-retours.js, sans réponse ouvert:true, sur l'app iPhone sans le pont natif « retours », tout
   reste privé ou fermé. Aucune promesse ne rejette, aucune fonction ne lève. Aucun appel réseau au démarrage : la file des
   récits en attente se vide au retour du réseau (événement « online ») ou au prochain envoi. Rien n'est écrit à l'écran. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(root&&!root.OceanRecits){
    const R=api.creer({
      modele:()=>root.OceanRecitsModel||null,
      moteur:()=>root.OceanSpotRetours&&root.OceanSpotRetours.moteur||null,
      stockage:()=>root.localStorage,session:()=>root.sessionStorage,
      enLigne:()=>!root.navigator||root.navigator.onLine!==false,
      maintenant:()=>Date.now(),
      annoncer:etat=>{const d=root.document;if(d&&typeof root.CustomEvent==='function')d.dispatchEvent(new root.CustomEvent('ocean:retour-envoye',{bubbles:true,detail:{etat}}));},
      /* Marque de session du compte connecté (account-sync.js la tire à chaque connexion, l'efface à la déconnexion).
         Une file de récits ne part que sous la marque avec laquelle elle a été remplie. */
      compte:()=>{const s=root.OceanAccount&&typeof root.OceanAccount.state==='function'?root.OceanAccount.state():null;return s&&s.linked===true&&typeof s.sid==='string'?s.sid:null;}
    });
    root.OceanRecits=R;
    try{root.addEventListener('online',()=>{R.vider();});}catch(_){}
    /* File commune de l'interface (lot 0b), si elle existe : elle pourra confier ses récits à cette façade. Si OBKit se
       charge après ce fichier, l'inscription se refait une fois la page chargée. */
    let inscrit=false;
    const inscrire=()=>{if(inscrit)return;try{const k=root.OBKit&&root.OBKit.envois;if(k&&typeof k.traiter==='function'){k.traiter('recit',r=>R.envoyer(r));inscrit=true;}}catch(_){}};
    inscrire();
    if(!inscrit)try{root.addEventListener('load',inscrire,{once:true});}catch(_){}
  }
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  function creer(env){
    const e=env||{};
    const lire=f=>{try{return typeof f==='function'?f():null;}catch(_){return null;}};
    const M=()=>lire(e.modele);
    const moteur=()=>{const m=lire(e.moteur);return m&&typeof m.appel==='function'&&typeof m.etatServeur==='function'?m:null;};
    const maintenant=()=>{const t=Number(lire(e.maintenant));return Number.isFinite(t)&&t>0?t:Date.now();};
    const enLigne=()=>lire(e.enLigne)!==false;
    const compte=()=>{const m=M(),c=lire(e.compte);return m&&typeof m.compteValide==='function'?m.compteValide(c):null;};
    const lireCle=(st,k)=>{try{return st?st.getItem(k):null;}catch(_){return null;}};
    const ecrireCle=(st,k,v)=>{try{if(!st)return false;st.setItem(k,JSON.stringify(v));return true;}catch(_){return false;}};
    const jsonListe=(st,k)=>{try{const v=JSON.parse(lireCle(st,k)||'[]');return Array.isArray(v)?v:[];}catch(_){return [];}};

    /* ---------- état du service ---------- */
    let memoire=null;               /* {t, v:{ouvert, regles?}} : dernière réponse lue par cette façade */
    let enCours=null;
    function noter(ouvert,regles){memoire={t:maintenant(),v:ouvert===true?{ouvert:true,regles}:{ouvert:false}};}
    function lecture(){
      const m=M();if(!m)return {etat:'ferme',perime:true};
      const ss=lire(e.session);
      return m.etatDepuis([memoire,...m.CLES_ETAT.map(k=>lireCle(ss,k))],maintenant());
    }
    /* Relit GET /retours/etat (le moteur garde sa réponse 5 minutes). Rend 'ouvert' ou 'ferme'. */
    function actualiser(){
      if(enCours)return enCours;
      const mo=moteur();
      if(!mo||!M()){noter(false);return Promise.resolve('ferme');}
      enCours=Promise.resolve().then(()=>mo.etatServeur()).then(v=>{
        const ouvert=!!v&&v.ouvert===true;noter(ouvert,ouvert&&typeof v.regles==='string'?v.regles:undefined);
        return ouvert?'ouvert':'ferme';
      },()=>{noter(false);return 'ferme';}).finally(()=>{enCours=null;});
      return enCours;
    }
    function etat(){
      try{
        const l=lecture();
        /* Lecture ancienne ou absente : relue en arrière-plan, à la première demande de l'écran (jamais au démarrage). */
        if(l.perime&&moteur())actualiser().catch(()=>{});
        return l.etat==='ouvert'?'ouvert':'ferme';
      }catch(_){return 'ferme';}
    }

    /* ---------- stock local ---------- */
    function stock(){const m=M();return m?m.lireStock(lireCle(lire(e.stockage),m.CLE)):null;}
    function poser(s){const m=M();return !!m&&ecrireCle(lire(e.stockage),m.CLE,s);}
    /* Poulpy (DIRECTION § 6.4) salue un récit gardé ou envoyé : un seul événement par geste de l'utilisateur. */
    function annoncer(etat){try{if(typeof e.annoncer==='function')e.annoncer(etat);}catch(_){}}
    function garderPublic(recit){const g=garder(recit);if(g.ok)annoncer('garde');return g;}
    function garder(recit){
      try{
        const m=M();if(!m)return {ok:false,erreur:'stockage'};
        const n=m.normaliser(recit);
        if(!n.ok)return {ok:false,erreur:'champ_invalide'};
        const s=m.garderDans(stock(),n.recit);
        if(!s.recits.some(r=>r.id===n.recit.id)||!poser(s))return {ok:false,erreur:'stockage'};
        return {ok:true,id:n.recit.id};
      }catch(_){return {ok:false,erreur:'stockage'};}
    }
    function ranger(id,issue){try{const m=M();if(m)poser(m.marquerEnvoi(stock(),id,issue,maintenant(),compte()));}catch(_){}}

    /* ---------- envoi ---------- */
    async function envoyerMaintenant(recit){
      const m=M(),mo=moteur();
      if(!m||!mo)return {etat:'prive',raison:'retours_fermes'};
      if(!enLigne())return lecture().etat==='ouvert'?{etat:'file',raison:'reseau'}:{etat:'prive',raison:'retours_fermes'};
      if(await actualiser()!=='ouvert')return {etat:'prive',raison:'retours_fermes'};
      const corps=m.corpsEnvoi(recit,lecture().regles);
      if(!corps)return {etat:'refuse',raison:'champ_invalide'};
      let r;
      try{r=await mo.appel('/retours',{method:'POST',body:corps});}catch(_){r={status:0,data:null};}
      const issue=m.issueEnvoi(r&&r.status,r&&r.data);
      if(r&&r.status===503&&issue.raison==='retours_fermes')noter(false);
      if(issue.etat==='envoye')try{mo.oublierLectures&&mo.oublierLectures();}catch(_){}
      return issue;
    }
    async function envoyer(recit){
      try{
        const m=M();if(!m)return {etat:'prive',raison:'retours_fermes'};
        const n=m.normaliser(recit);
        if(!n.ok)return {etat:'refuse',raison:'champ_invalide'};
        const g=garder(n.recit);
        const issue=await envoyerMaintenant(n.recit);
        /* Rien n'attend dans une file qu'on n'a pas pu écrire : le récit reste alors privé. */
        if(issue.etat==='file'&&!g.ok)return {etat:'prive',raison:'stockage'};
        if(g.ok)ranger(n.recit.id,issue);
        if(issue.etat==='envoye')vider();
        if(issue.etat==='envoye'||issue.etat==='file'||(issue.etat==='prive'&&g.ok))annoncer(issue.etat);
        return issue;
      }catch(_){return {etat:'prive',raison:'erreur'};}
    }
    /* File : au retour du réseau, ou après un envoi réussi. S'arrête à la première panne de réseau. */
    let vidage=null;
    function vider(){
      if(vidage)return vidage;
      const m=M();
      if(!m||!moteur()||!enLigne())return Promise.resolve(0);
      /* Appareil partagé : ce qu'une autre personne (ou personne, sans compte) a mis en file ne part pas sous ce compte. */
      const c=compte(),avant=stock();
      if(avant&&m.aEnvoyer(avant,c).length!==Object.values(avant.envois).filter(x=>x.etat==='file').length)poser(m.isolerFile(avant,c,maintenant()));
      const file=m.aEnvoyer(stock(),c);
      if(!file.length)return Promise.resolve(0);
      vidage=(async()=>{
        let n=0;
        for(const r of file){
          const issue=await envoyerMaintenant(r);
          ranger(r.id,issue);
          if(issue.etat==='envoye')n++;
          if(issue.etat==='file'||issue.raison==='retours_fermes')break;
        }
        return n;
      })().catch(()=>0).finally(()=>{vidage=null;});
      return vidage;
    }

    /* ---------- lecture d'un spot ---------- */
    const auteurs={};               /* {idRecit: empreinte} des récits lus, pour masquer tout de suite sur l'appareil */
    function masquesLocaux(){const m=M(),st=lire(e.stockage);return m?jsonListe(st,m.CLE_MASQUES).filter(h=>typeof h==='string'):[];}
    async function liste(spot){
      try{
        const m=M(),mo=moteur();
        if(!m||!mo||typeof mo.lire!=='function'||typeof spot!=='string'||!/^[a-z0-9][a-z0-9_-]{1,79}$/.test(spot))return {etat:'ferme'};
        if(await actualiser()!=='ouvert')return {etat:'ferme'};
        let l;try{l=await mo.lire(spot);}catch(_){l=null;}
        const v=m.vueListe(l,masquesLocaux());
        if(v.etat==='plein')for(const r of v.recits)auteurs[r.id]=r.auteur.h;
        return v;
      }catch(_){return {etat:'ferme'};}
    }

    /* ---------- signaler ---------- */
    async function signaler(id,motif,precision){
      try{
        const m=M(),mo=moteur();
        if(!m)return {ok:false,erreur:'retours_fermes'};
        const corps=m.corpsSignalement(id,motif,precision);
        if(!corps)return {ok:false,erreur:'champ_invalide'};
        if(!mo||await actualiser()!=='ouvert')return {ok:false,erreur:'retours_fermes'};
        if(!enLigne())return {ok:false,erreur:'reseau'};
        let r;try{r=await mo.appel('/retours/signaler',{method:'POST',body:corps});}catch(_){r={status:0,data:null};}
        return m.issueSignaler(r&&r.status,r&&r.data);
      }catch(_){return {ok:false,erreur:'erreur'};}
    }

    /* ---------- masquer : sur l'appareil tout de suite, puis au serveur (compte connecté), sinon à la connexion ---------- */
    async function masquer(x){
      try{
        const m=M(),mo=moteur();
        if(!m)return {ok:false,erreur:'retours_fermes'};
        const c=m.cibleMasque(x,auteurs);
        if(!c)return {ok:false,erreur:'champ_invalide'};
        /* Récit lu ailleurs (fiche, story) : son auteur se retrouve dans les lectures gardées par spot-retours.js. */
        if(c.id&&!c.h&&mo&&typeof mo.auteurDe==='function')try{const h=mo.auteurDe(c.id);if(typeof h==='string'&&/^[0-9a-f]{20}$/.test(h))c.h=h;}catch(_){}
        if(!mo||await actualiser()!=='ouvert')return {ok:false,erreur:'retours_fermes'};
        const st=lire(e.stockage),cles=mo.cles||{};
        const kMasques=cles.masques||m.CLE_MASQUES,kAttente=cles.attente||m.CLE_ATTENTE;
        if(c.h&&!ecrireCle(st,kMasques,m.ajouterMasque(jsonListe(st,kMasques),c.h)))return {ok:false,erreur:'stockage'};
        /* Une empreinte seule ne se partage pas : le serveur a besoin d'un récit pour retrouver l'auteur. */
        if(!c.id)return {ok:true};
        const attendre=()=>ecrireCle(st,kAttente,m.ajouterAttente(jsonListe(st,kAttente),c.id))?{ok:true,enAttente:true}:{ok:false,erreur:'stockage'};
        let lie=false;try{lie=typeof mo.compteLie==='function'&&mo.compteLie()===true;}catch(_){lie=false;}
        if(!lie||!enLigne())return attendre();
        let r;try{r=await mo.appel('/blocages',{method:'POST',body:{retour:c.id,masque:true}});}catch(_){r={status:0,data:null};}
        const issue=m.issueMasquer(r&&r.status,r&&r.data);
        if(issue.ok&&issue.enAttente)return attendre();
        if(issue.ok)try{mo.oublierLectures&&mo.oublierLectures();}catch(_){}
        return issue;
      }catch(_){return {ok:false,erreur:'erreur'};}
    }

    return Object.freeze({etat,garder:garderPublic,envoyer,liste,signaler,masquer,actualiser,vider,
      gardes:()=>{try{const s=stock();return s?s.recits.map(r=>({...r,envoi:s.envois[r.id]||null})):[];}catch(_){return [];}}});
  }
  return {creer};
});
