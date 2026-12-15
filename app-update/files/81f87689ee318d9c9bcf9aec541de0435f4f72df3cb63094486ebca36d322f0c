/* Ocean Buddy : socle commun de la communauté, étape 2 (questions, pépites et secrets, tribus de voyage).
   Modèle PUR : aucun accès au DOM ni au réseau. Utilisé par questions-model.js, pepites-model.js et tribu-voyage-model.js.
   Contrat du serveur : server/ob-api/TRIBU-CONTRAT.md, § 0 (règles communes) ; erreurs comme RETOURS-CONTRAT.md.
   Règles tenues ici, vérifiées par tests/community-model.test.js :
   - identifiants donnés par l'appareil (q_, a_, g_, d_, t_…) : un renvoi du même identifiant ne crée pas de doublon ;
   - texte d'un membre : toujours du texte brut, caractères de contrôle retirés, longueur contrôlée en caractères ; le vrai
     filtre (liens, e-mails, téléphones, « @ », coordonnées, mots) est celui du serveur, qui répond 422 avec une raison ;
   - réponse du serveur → issue lisible. Un 503 « …_fermees » ou « …_fermes » FERME le service : l'app n'en montre rien.
     Un serveur injoignable n'est jamais lu comme une liste vide ;
   - textes en français : le français est la clé de window.obT ; options.traduire(s, lang) les rend dans la langue choisie. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.OceanCommunityModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  /* Deux seuils (GENS-CONTRAT.md § 3.1) : 15 ans pour publier sans signer ; 18 ans pour signer et pour les tribus. */
  const AGE_MIN=15,AGE_RELATION=18;
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const entier=(v,min=0,max=1e7)=>Number.isInteger(v)&&v>=min&&v<=max?v:null;
  const HID=/^[0-9a-f]{20}$/,PSEUDO=/^[A-Za-z0-9][A-Za-z0-9._-]{2,19}$/,SPOT=/^[a-z0-9][a-z0-9_-]{1,79}$/,JOUR=/^\d{4}-\d{2}-\d{2}$/;
  /* q question, a réponse, g pépite ou secret, d demande, p photo, t tribu, i invitation, o objet du sac, c apport à une fiche,
     n spot proposé (propositions-model.js). */
  const PREFIXES=['q','a','g','d','p','t','i','o','c','n'];
  const ID_RE={};for(const p of PREFIXES)ID_RE[p]=new RegExp('^'+p+'_[a-z0-9]{16,32}$');
  const idValide=(p,id)=>typeof id==='string'&&!!ID_RE[p]&&ID_RE[p].test(id);
  /* randomBytes(n) : crypto.getRandomValues dans l'app, crypto.randomBytes dans les tests. */
  function nouvelId(p,randomBytes){
    if(!ID_RE[p]||typeof randomBytes!=='function')return null;
    const b=randomBytes(8);let s=p+'_';
    for(let i=0;i<8;i++)s+=(b[i]&255).toString(16).padStart(2,'0');
    return s;
  }
  const spotValide=s=>typeof s==='string'&&SPOT.test(s);
  const hValide=h=>typeof h==='string'&&HID.test(h);
  const pseudoValide=p=>typeof p==='string'&&PSEUDO.test(p);
  /* Date du jour réelle (AAAA-MM-JJ), comme trip-model.js. */
  const jourValide=v=>typeof v==='string'&&JOUR.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
  /* creeLe : le jour seulement (jamais l'heure exacte à l'écran). Accepte « AAAA-MM-JJ » ou des millisecondes. */
  function jourDe(v){
    if(jourValide(v))return v;
    if(Number.isInteger(v)&&v>0&&v<4102444800000)return new Date(v).toISOString().slice(0,10);
    return null;
  }
  const longueur=s=>[...s].length;
  /* Texte d'un membre : caractères de contrôle en espaces, espaces serrés. */
  const nettoyer=t=>String(t??'').replace(/[\u0000-\u001f\u007f\u2028\u2029]/g,' ').replace(/\s+/g,' ').trim();
  /* Contrôle AVANT l'envoi (le serveur refait tout). {ok:true, texte} ou {ok:false, raison:'format'|'longueur'}. */
  function verifierTexte(t,{min=3,max=140}={}){
    if(typeof t!=='string')return {ok:false,raison:'format'};
    const s=nettoyer(t),n=longueur(s);
    if(n<min||n>max)return {ok:false,raison:'longueur'};
    return {ok:true,texte:s};
  }
  /* Texte reçu du serveur : rendu tel quel en texte brut, ou null s'il sort des bornes du contrat. */
  function texteRecu(t,min,max){
    if(typeof t!=='string')return null;
    const s=nettoyer(t),n=longueur(s);
    return n>=min&&n<=max?s:null;
  }
  /* Auteur public : empreinte de 20 caractères, pseudo seulement si le texte est signé ; jamais d'autre champ. */
  function auteurPublic(a){
    if(!isObj(a)||!hValide(a.h))return null;
    const pseudo=pseudoValide(a.pseudo)?a.pseudo:null;
    return {h:a.h,pseudo,verifie:!!pseudo&&a.verifie===true};
  }
  const sansMasques=(l,masques)=>{const m=new Set(Array.isArray(masques)?masques:[]);return (Array.isArray(l)?l:[]).filter(x=>x&&x.auteur&&!m.has(x.auteur.h));};

  /* ---------- textes ---------- */
  const RAISONS={
    lien:'Les liens ne sont pas acceptés.',
    email:'Les adresses e-mail ne sont pas acceptées.',
    telephone:'Les numéros de téléphone ne sont pas acceptés.',
    pseudo:'Ne cite personne avec « @ ».',
    coordonnees:'Les coordonnées GPS ne sont pas acceptées dans le texte.',
    mot:'Un mot n’est pas accepté. Reformule ton texte.',
    longueur:'Ton texte est trop court ou trop long.',
    format:'Ce texte n’est pas accepté.',
    doublon:'Tu as déjà publié ce texte.'
  };
  const COMMUNS={
    reseau:'Pas de connexion. Réessaie plus tard.',
    limite:'Doucement : réessaie dans un moment.',
    plein:'Trop de demandes aujourd’hui. Réessaie demain.',
    ferme:'Ce service n’est pas encore ouvert.',
    compte:'Connecte ton compte gratuit pour ça.',
    profil_requis:'Crée ton profil public pour continuer (15 ans ou plus).',
    regles_requises:'Les règles ont changé : relis-les et accepte-les pour continuer.',
    age_requis:'Réponds d’abord à la question sur ton âge, dans ton profil public.',
    /* Jamais « majeurs » ni « vérifiés » : l'âge est confirmé par la personne, pas garanti. {0} : 18. */
    age_18_requis:'Réservé aux membres qui ont confirmé avoir {0} ans ou plus.',
    compte_restreint:'Ton compte ne peut plus publier. Écris-nous.',
    compte_banni:'Ce compte ne peut plus écrire sur Ocean Buddy. Écris-nous si tu penses que c’est une erreur.',
    compte_ferme:'Ce compte est fermé : il ne peut plus rien publier.',
    introuvable:'Ce contenu n’est plus disponible.',
    champ_invalide:'Une information manque ou n’est pas valide.',
    erreur:'Ça n’a pas marché. Réessaie plus tard.'
  };
  /* Reconnaissance d'un membre (Profil) : badge « Membre fondateur », « Merci » reçus, Gardien du spot. */
  const RECONNAISSANCE={
    fondateur:'Membre fondateur',
    merci1:'1 « Merci » reçu',
    mercis:'{0} « Merci » reçus',
    gardien:'Gardien du spot'
  };
  /* traduire(s, lang) → texte, ou s si rien d'utilisable ; {0}, {1}… remplis après traduction. */
  function traducteur(o){
    const f=isObj(o)&&typeof o.traduire==='function'?o.traduire:null,lang=isObj(o)?o.lang:undefined;
    return (s,...vals)=>{
      let r=s;
      if(f){let x;try{x=f(s,lang);}catch(_){x=null;}if(typeof x==='string'&&x.trim())r=x;}
      return r.replace(/\{(\d)\}/g,(_,i)=>vals[+i]==null?'':String(vals[+i]));
    };
  }

  /* ---------- réponse du serveur → issue ----------
     status : code HTTP (0 si le réseau a échoué). body : corps JSON {error, raison?}. o : {messages, fermes, pleins, traduire, lang}.
     etat : ok, reseau, limite, plein, ferme (le service est fermé : ne rien montrer), compte, profil, restreint,
     introuvable, texte (422, avec raison), refuse. */
  function issue(status,body,o={}){
    const tr=traducteur(o),msgs=isObj(o.messages)?o.messages:{};
    const code=isObj(body)&&typeof body.error==='string'&&body.error.length<=40?body.error:null;
    /* Jamais une propriété héritée (« constructor », « toString »…) : seulement un texte posé dans la table. */
    const de=(t,c)=>typeof c==='string'&&Object.hasOwn(t,c)&&typeof t[c]==='string'?t[c]:null;
    /* {0} : seuil d'âge de la mise en relation, celui que le serveur a donné (o.ageRelation), jamais sous 18. */
    const ageRel=Math.max(AGE_RELATION,Number.isInteger(o.ageRelation)&&o.ageRelation<100?o.ageRelation:0);
    const msg=c=>tr(de(msgs,c)||de(COMMUNS,c)||COMMUNS.erreur,ageRel);
    const out=(etat,c,extra)=>({ok:false,etat,code:c,message:msg(c),...extra});
    if(status>=200&&status<300)return {ok:true,etat:'ok',code:null,message:null};
    if(!Number.isInteger(status)||status===0||status===408||(status>=500&&status!==503))return out('reseau','reseau');
    if(status===429)return out('limite','limite');
    if(status===503){
      const fermes=Array.isArray(o.fermes)?o.fermes:[],pleins=Array.isArray(o.pleins)?o.pleins:[];
      if(code&&pleins.includes(code))return {ok:false,etat:'plein',code,message:tr(de(msgs,code)||COMMUNS.plein)};
      /* Tout autre 503 (dont les codes « fermés ») : le service est fermé. */
      return {ok:false,etat:'ferme',code:code||'ferme',message:tr(COMMUNS.ferme)};
    }
    if(status===401)return out('compte','compte');
    /* Le profil d'abord : le créer, accepter les règles, ou répondre à la question sur l'âge (chacun son message). */
    if(status===403&&(code==='profil_requis'||code==='regles_requises'||code==='age_requis'))return out('profil',code);
    if(status===403&&code==='compte_restreint')return out('restreint','compte_restreint');
    if(status===404)return out('introuvable',code&&de(msgs,code)?code:'introuvable');
    if(status===422){
      const raison=isObj(body)&&Object.hasOwn(RAISONS,body.raison)?body.raison:'format';
      return {ok:false,etat:'texte',code:code||'texte_refuse',raison,message:tr(de(msgs,code)||RAISONS[raison])};
    }
    return {ok:false,etat:'refuse',code:code||'erreur',message:msg(code&&(de(msgs,code)||de(COMMUNS,code))?code:'erreur')};
  }
  /* ---------- reconnaissance (GET /profil/moi : profil.fondateur, mercisRecus, gardien) ----------
     {ouvert:false} si la réponse ne dit pas exactement ouvert:true ou s'il n'y a pas de profil. mercisRecus : entier ou null
     (absent = inconnu, jamais lu comme 0). gardien : les spots dont le membre est Gardien, 50 au plus. */
  function lireReconnaissance(d){
    if(!isObj(d)||d.ouvert!==true||!isObj(d.profil))return {ouvert:false};
    const gardien=[...new Set((Array.isArray(d.gardien)?d.gardien:[]).filter(spotValide))].slice(0,50);
    return {ouvert:true,fondateur:d.profil.fondateur===true,mercisRecus:entier(d.mercisRecus),gardien};
  }
  /* etat : « ferme » (rien), « vide » (rien à montrer, jamais « 0 »), « plein ». Chaque bloc vaut null s'il est vide. */
  function vueReconnaissance(lect,o){
    if(!isObj(lect)||lect.ouvert!==true)return {etat:'ferme'};
    const tr=traducteur(o),n=entier(lect.mercisRecus);
    const fondateur=lect.fondateur===true?{libelle:tr(RECONNAISSANCE.fondateur)}:null;
    const mercis=n?{n,texte:n===1?tr(RECONNAISSANCE.merci1):tr(RECONNAISSANCE.mercis,n)}:null;
    const spots=Array.isArray(lect.gardien)?lect.gardien.filter(spotValide):[];
    const gardien=spots.length?{titre:tr(RECONNAISSANCE.gardien),spots}:null;
    if(!fondateur&&!mercis&&!gardien)return {etat:'vide'};
    return {etat:'plein',fondateur,mercis,gardien};
  }
  const textes=()=>[...new Set([...Object.values(RAISONS),...Object.values(COMMUNS),...Object.values(RECONNAISSANCE)])];

  return {AGE_MIN,AGE_RELATION,PREFIXES,isObj,entier,idValide,nouvelId,spotValide,hValide,pseudoValide,jourValide,jourDe,nettoyer,longueur,
    verifierTexte,texteRecu,auteurPublic,sansMasques,traducteur,issue,lireReconnaissance,vueReconnaissance,RAISONS,COMMUNS,RECONNAISSANCE,textes};
});
