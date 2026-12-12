/* Ocean Buddy : « Ce qu'on en dit en ligne », le modèle (sans DOM).
   Données : assets/spots/retours-en-ligne.json, { id: [ { phrase, theme, date, sources:[{titre,url,auteur}] } ] }.
   Ces phrases sont des résumés écrits par l'équipe d'après des pages publiques : jamais de guillemets, jamais de nom de
   membre, et la phrase reste en français quand elle n'existe qu'en français (seuls les libellés sont traduits).
   Le fichier n'est lu qu'à la première demande (aperçu d'un spot dans Explorer, ou fiche ouverte), une seule fois :
   la promesse est gardée en mémoire. Rien n'est lu au démarrage.
   Liens : https seulement ; une source sans adresse https reste affichée en texte, sans lien.
   Tout le HTML produit ici passe par esc() : aucune donnée n'arrive non échappée dans innerHTML.
   Utilisé par avis-en-ligne.js (Explorer et fiche) ; testé par tests/avis-en-ligne.test.js. */
(function(root){
  'use strict';
  const LANGS=['fr','en','es'];
  const TXT={
    fr:{titre:"Ce qu'on en dit en ligne",voir1:"Voir l'avis",voirN:'Voir les {n} avis',dapres:"Résumé par l'équipe d'après",
      'th.danger':'Prudence','th.meilleur_moment':'Meilleur moment','th.acces':'Accès','th.foule':'Affluence','th.conseil':'Conseils','th.culture':'Culture','th.deception':'Ce qui déçoit'},
    en:{titre:'What people say online',voir1:'See the review',voirN:'See all {n} reviews',dapres:'Summarised by the team from',
      'th.danger':'Caution','th.meilleur_moment':'Best time','th.acces':'Getting there','th.foule':'Crowds','th.conseil':'Tips','th.culture':'Culture','th.deception':'Letdowns'},
    es:{titre:'Lo que se dice en internet',voir1:'Ver la opinión',voirN:'Ver las {n} opiniones',dapres:'Resumen del equipo a partir de',
      'th.danger':'Precaución','th.meilleur_moment':'Mejor momento','th.acces':'Acceso','th.foule':'Afluencia','th.conseil':'Consejos','th.culture':'Cultura','th.deception':'Lo que decepciona'}
  };
  /* La prudence d'abord (règle de l'app), puis ce qui aide à choisir le moment et à y aller. */
  const THEMES=['danger','meilleur_moment','acces','foule','conseil','culture','deception'];
  /* Un pictogramme peint par thème (ceux de l'app, assets/pictos) : on reconnaît le sujet avant de lire. */
  const PICTOS={danger:'assets/pictos/chiffres/danger.webp',meilleur_moment:'assets/pictos/fiche/saisons.webp',acces:'assets/pictos/faits/acces.webp',
    foule:'assets/pictos/chiffres/foule.webp',conseil:'assets/pictos/fiche/preparer.webp',culture:'assets/pictos/envies/culture.webp',deception:'assets/pictos/alertes/eau-sale.webp'};
  const pictoHtml=(theme,t)=>`<img class="ael-picto" src="${esc(PICTOS[theme]||PICTOS.conseil)}" alt="" width="${t}" height="${t}" loading="lazy" decoding="async">`;
  const LOCALE={fr:'fr-FR',en:'en-GB',es:'es-ES'};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const langue=l=>{l=String(l||'fr').slice(0,2).toLowerCase();return LANGS.includes(l)?l:'en';};
  function t(l,k,n){const d=TXT[langue(l)];let s=d[k]!=null?d[k]:TXT.fr[k]!=null?TXT.fr[k]:k;return n!=null?s.replace('{n}',String(n)):s;}
  const voirTous=(l,n)=>t(l,n>1?'voirN':'voir1',n);

  /* Adresse sûre : https seulement, analysée (pas de javascript:, data:, http:, ni d'adresse mal formée). */
  function urlSure(u){
    if(typeof u!=='string'||!/^https:\/\//i.test(u.trim()))return '';
    try{const p=new URL(u.trim());return p.protocol==='https:'&&p.hostname?p.href:'';}catch(_){return '';}
  }
  const texte=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
  /* Points propres d'un spot : phrase non vide, thème connu (sinon « conseil »), sources nettoyées, date gardée si lisible. */
  function points(liste){
    if(!Array.isArray(liste))return [];
    return liste.map(p=>{
      if(!p||typeof p!=='object')return null;
      const phrase=texte(p.phrase);if(!phrase)return null;
      const theme=THEMES.includes(p.theme)?p.theme:'conseil';
      const sources=(Array.isArray(p.sources)?p.sources:[]).map(s=>s&&typeof s==='object'?{titre:texte(s.titre),auteur:texte(s.auteur),url:urlSure(s.url)}:null).filter(s=>s&&(s.titre||s.auteur));
      const date=typeof p.date==='string'&&/^\d{4}(-\d{2})?$/.test(p.date)?p.date:null;
      return {phrase,theme,date,sources};
    }).filter(Boolean);
  }
  /* Date en clair : « décembre 2025 », « December 2025 », « diciembre de 2025 » ; une année seule reste l'année. */
  function dateClair(d,l){
    if(typeof d!=='string')return '';
    const m=/^(\d{4})(?:-(\d{2}))?$/.exec(d);if(!m)return '';
    if(!m[2])return m[1];
    const mo=+m[2];if(mo<1||mo>12)return m[1];
    try{return new Date(Date.UTC(+m[1],mo-1,15)).toLocaleDateString(LOCALE[langue(l)],{month:'long',year:'numeric',timeZone:'UTC'});}catch(_){return d;}
  }
  /* Aperçu d'Explorer : un ou deux points, de thèmes différents, dans l'ordre des thèmes. */
  function apercu(pts,max=2){
    const out=[],vus=new Set();
    for(const th of THEMES){if(out.length>=max)break;const p=pts.find(x=>x.theme===th);if(p&&!vus.has(th)){out.push(p);vus.add(th);}}
    return out;
  }
  function groupes(pts){return THEMES.map(theme=>({theme,points:pts.filter(p=>p.theme===theme)})).filter(g=>g.points.length);}

  /* ---------- HTML (tout échappé) ---------- */
  /* court (aperçu d'Explorer) : le nom de la source seul, pour tenir sur une ligne ; le titre complet reste dans la fiche. */
  function sourceHtml(s,court=false){
    const lib=court?esc(s.auteur||s.titre):s.titre&&s.auteur&&s.titre.toLowerCase()!==s.auteur.toLowerCase()?`${esc(s.titre)}, ${esc(s.auteur)}`:esc(s.titre||s.auteur);
    return s.url?`<a class="ael-lien" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${lib}</a>`:`<span class="ael-lien is-texte">${lib}</span>`;
  }
  function sourcesHtml(p,l,{une=false}={}){
    const src=une?p.sources.slice(0,1):p.sources,quand=dateClair(p.date,l);
    if(!src.length&&!quand)return '';
    return `<p class="ael-src">${src.length?`${esc(t(l,'dapres'))} ${src.map(x=>sourceHtml(x,une)).join(' · ')}`:''}${quand?`${src.length?', ':''}<span class="ael-date">${esc(quand)}</span>`:''}</p>`;
  }
  /* La phrase garde lang="fr" : elle n'existe qu'en français (lecteurs d'écran, césure). */
  const phraseHtml=p=>`<p class="ael-phrase" lang="fr">${esc(p.phrase)}</p>`;
  /* Bloc compact de l'aperçu d'Explorer. Sans point : chaîne vide (aucun bloc, aucun « 0 avis »). */
  function carteHtml(pts,l){
    if(!pts.length)return '';
    const ap=apercu(pts);
    return `<h4 class="ael-titre">${esc(t(l,'titre'))}</h4><ul class="ael-liste">${ap.map(p=>`<li class="ael-point">${pictoHtml(p.theme,44)}<div class="ael-corps"><span class="ael-etiquette">${esc(t(l,'th.'+p.theme))}</span>${phraseHtml(p)}${sourcesHtml(p,l,{une:true})}</div></li>`).join('')}</ul>`
      +`<button type="button" class="ael-tous" data-ael-tous>${esc(voirTous(l,pts.length))}</button>`;
  }
  /* Section de la fiche : tous les points, groupés par thème, chacun avec toutes ses sources. */
  function sectionHtml(pts,l){
    if(!pts.length)return '';
    return `<h3 class="fx-title ael-titre">${esc(t(l,'titre'))}</h3>`+groupes(pts).map(g=>`<div class="ael-groupe"><h4 class="ael-theme">${pictoHtml(g.theme,40)}<span>${esc(t(l,'th.'+g.theme))}</span></h4><ul class="ael-liste">${g.points.map(p=>`<li class="ael-point">${phraseHtml(p)}${sourcesHtml(p,l)}</li>`).join('')}</ul></div>`).join('');
  }

  /* ---------- Chargement paresseux, une seule fois ---------- */
  /* lire() : promesse unique gardée en mémoire ; un échec (hors ligne) est oublié pour qu'un prochain essai reparte. */
  function chargeur(fetchFn,url){
    let promesse=null,donnees=null,lectures=0;
    function lire(){
      if(donnees)return Promise.resolve(donnees);
      if(!promesse){
        lectures++;
        promesse=Promise.resolve().then(()=>fetchFn(url)).then(r=>{if(!r||!r.ok)throw Error('avis '+(r&&r.status));return r.json();})
          .then(d=>{donnees=d&&typeof d==='object'&&!Array.isArray(d)?d:{};return donnees;})
          .catch(e=>{promesse=null;throw e;});
      }
      return promesse;
    }
    async function pour(id){
      let d;try{d=await lire();}catch(_){return [];}
      return Object.prototype.hasOwnProperty.call(d,id)?points(d[id]):[];
    }
    return {lire,pour,charge:()=>!!donnees,lectures:()=>lectures};
  }

  const api={LANGS,THEMES,PICTOS,TXT,t,voirTous,esc,langue,urlSure,points,dateClair,apercu,groupes,carteHtml,sectionHtml,chargeur};
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.OceanAvisEnLigneModel=api;
})(typeof window!=='undefined'?window:null);
