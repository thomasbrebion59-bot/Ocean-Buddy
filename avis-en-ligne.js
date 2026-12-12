/* Ocean Buddy : « Ce qu'on en dit en ligne » à l'écran.
   - Explorer : dans l'aperçu d'un spot touché sur la planète ou la carte (.omap-card, ocean-map.js renderCard), un bloc
     compact sous les activités : un ou deux points, chacun avec sa source en lien et sa date, puis « Voir les N avis »,
     qui ouvre la fiche du spot sur la section complète. Spot sans avis : rien du tout.
   - Fiche : à l'ouverture (événement « ocean:fiche »), la section complète en bas de la page Conditions (les conditions
     restent en premier), points groupés par thème, chacun avec toutes ses sources.
   - Données lues à la première demande seulement (avis-en-ligne-model.js, une promesse gardée en mémoire).
   - Liens https seulement : le navigateur du système les ouvre (lien target=_blank, intercepté dans l'app par
     mobile/client.js qui appelle OceanMobile.openExternal ; sur le site, nouvel onglet).
   Styles : avis-en-ligne.css. Rien n'est écrit sur l'accueil. */
(()=>{
  'use strict';
  const M=window.OceanAvisEnLigneModel;
  if(!M||window.OceanAvisEnLigne)return;
  /* Version des données, recalculée par scripts/version-assets.py. */
  const DATA_V='345008ef3341';
  const URL_DONNEES='assets/spots/retours-en-ligne.json?v='+DATA_V;
  const source=M.chargeur(u=>fetch(u),URL_DONNEES);
  const lang=()=>M.langue((window.OB_I18N&&window.OB_I18N.lang)||document.documentElement.lang||'fr');
  const noI18n=el=>{el.setAttribute('translate','no');el.setAttribute('data-no-i18n','');el.lang=lang();return el;};
  let ouvrirApres=null; /* id du spot dont la fiche doit s'ouvrir sur la section */

  /* ---------- Explorer : l'aperçu du spot ---------- */
  function carte(card,id){
    if(!card||!id)return;
    source.pour(id).then(pts=>{
      /* L'aperçu a pu changer de spot ou se fermer pendant la lecture. */
      if(!pts.length||card.hidden||card.dataset.spot!==id||card.querySelector('.ael-carte'))return;
      const box=noI18n(document.createElement('section'));box.className='ael-carte';
      box.setAttribute('aria-label',M.t(lang(),'titre'));
      box.innerHTML=M.carteHtml(pts,lang());
      box.querySelector('[data-ael-tous]').addEventListener('click',e=>{e.stopPropagation();voirTout(card,id);});
      const actions=card.querySelector('.omap-card-actions');
      if(actions)actions.before(box);else card.append(box);
    });
  }
  /* « Voir les N avis » : même chemin que « Voir le spot » de l'aperçu, puis la page Conditions sur la section. */
  function voirTout(card,id){
    const go=card.querySelector('[data-card="open"]');
    ouvrirApres=id;
    if(go)go.click();else if(typeof openSpot==='function')openSpot(id);
  }

  /* ---------- Fiche : la section complète ---------- */
  let jeton=0;
  function fiche(id){
    const n=++jeton;
    document.getElementById('dEnLigne')?.remove();
    const montrer=ouvrirApres===id;ouvrirApres=null;
    if(!id)return;
    source.pour(id).then(pts=>{
      if(n!==jeton||!pts.length)return;
      const meteo=document.querySelector('#dPages>.dcat[data-cat="meteo"]')||document.querySelector('#detail .dcat[data-cat="meteo"]');if(!meteo)return;
      const box=noI18n(document.createElement('section'));box.id='dEnLigne';box.className='ael-fiche';
      box.innerHTML=M.sectionHtml(pts,lang());
      meteo.append(box);
      if(montrer&&typeof showDetailCat==='function'){
        showDetailCat('meteo',false);
        requestAnimationFrame(()=>{if(typeof detailScrollTo==='function')detailScrollTo(box);else box.scrollIntoView({block:'start'});});
      }
    });
  }
  document.addEventListener('ocean:fiche',e=>{try{fiche(e.detail&&e.detail.id);}catch(err){try{console.warn('avis en ligne',err);}catch(_){}}});

  window.OceanAvisEnLigne={carte,fiche,_test:{source,url:URL_DONNEES}};
})();
