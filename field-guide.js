/* A practical visit sheet: sourced place information, no inferred seasons or equipment sizes. */
(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  /* Chaque case garde son rang : la progression est enregistrée sous « id:activité:rang ». On ajoute les nouvelles cases à la fin,
     jamais au milieu, sinon une case cochée changerait de sens. Rang d’une case : [titre, texte en mer, texte sur un plan d’eau, texte en rivière]. */
  const checks={
    surf:[['Lire les conditions','Consulter la hauteur et la période de la houle, le sens du vent (offshore ou onshore) et la marée avant de partir.','Consulter le vent et la météo avant de partir.','Consulter le niveau de l’eau, le courant et la météo avant de partir.'],['Repérer la session','Observer dix minutes depuis la plage pour identifier le pic, les courants et baïnes, et le point de mise à l’eau.','Identifier le pic, les zones réservées et les sorties depuis la berge.'],['Vérifier son matériel','Contrôler la planche, les ailerons et le leash.']],
    bodyboard:[['Lire les conditions','Consulter la hauteur et la période de la houle, le sens du vent et la marée.','Consulter le vent et la météo.','Consulter le niveau de l’eau, le courant et la météo.'],['Observer depuis le bord','Repérer les courants, les baïnes, les sorties et les autres pratiquants.'],['Vérifier son matériel','Contrôler le bodyboard, le leash et les palmes.']],
    plongee:[['Choisir la sortie','Confirmer le site, la profondeur et le niveau requis avec le centre de plongée.'],['Préparer le briefing','Vérifier le matériel, le binôme et les consignes avec l’encadrant.'],['Organiser le trajet','Confirmer le rendez-vous et les conditions de départ du bateau.','Confirmer le rendez-vous et les conditions de départ de la sortie.']],
    snorkeling:[['Choisir la zone','Demander les conditions locales, les zones autorisées et les points de sortie.'],['Préparer sa sortie','Prévoir un binôme et un moyen de rester visible en surface.'],['Respecter le récif','Observer sans toucher les coraux ni nourrir les animaux.']],
    paddle:[['Dessiner le parcours','Repérer le départ, le retour et les possibilités de sortie sur la côte.','Repérer le départ, le retour et les possibilités de sortie sur la berge.'],['Vérifier le vent','Consulter sa direction et son évolution sur toute la sortie.'],['Préparer son équipement','Vérifier la flottabilité et le matériel adapté au milieu avec un professionnel.']],
    kayak:[['Dessiner le parcours','Repérer le départ, le retour et les possibilités de sortie.'],['Lire les conditions','Vérifier le vent, la marée et l’état du plan d’eau.','Vérifier le vent et l’état du plan d’eau.','Vérifier le niveau de l’eau, le courant et la météo.'],['Préparer son équipement','Contrôler l’embarcation, la pagaie et l’aide à la flottabilité.']],
    baignade:[['Choisir la zone','Repérer les zones autorisées et surveillées ainsi que les drapeaux du jour.'],['Lire les consignes locales','Vérifier les informations affichées sur la plage.','Vérifier les informations affichées sur place.'],['Prévoir le retour','Repérer un accès et rester attentif à l’évolution de la mer.','Repérer un accès et rester attentif à l’évolution du plan d’eau.']],
    kitesurf:[['Choisir le créneau','Vérifier le vent et ses variations avec l’école ou le club local.'],['Repérer la zone','Identifier les aires autorisées de décollage, de navigation et de retour.'],['Contrôler le matériel','Vérifier les lignes et les systèmes de sécurité avant le départ.']],
    windsurf:[['Choisir le créneau','Vérifier le vent et l’état de l’eau sur la durée de la session.'],['Repérer le retour','Identifier une mise à l’eau autorisée et les zones de sortie.'],['Préparer le gréement','Adapter le matériel avec l’école ou le club local.']]
  };
  /* Milieu, déduit des textes déjà publiés (description, conseil, dangers, repli du carnet), par mots entiers sans accent :
     aucune donnée nouvelle, seulement le choix du bon geste générique. */
  const plain=text=>String(text??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const hasWord=(text,words)=>new RegExp('(^|[^a-z])('+words.join('|')+')([^a-z]|$)').test(text);
  function medium(s){
    const text=plain([s.desc,s.tip,s.carnet?.tip,...(s.dangers||[]).map(d=>d[1]),...(s.carnet?.dangers||[]).map(d=>d[1])].join(' '));
    const water=!isInland(s)?'mer':s.waterType==='inland'&&hasWord(text,['rapides?','crues?','courants?'])?'riviere':'lac';
    const reef=hasWord(text,['recifs?','corails?','coraux','reefs?']),grass=hasWord(text,['herbiers?','posidonies?','algues?']);
    return {water,bed:water==='mer'&&reef!==grass?(reef?'recif':'herbier'):'fonds'};
  }
  /* Respect du milieu (case n° 3 du snorkeling) : titre et geste selon le fond, sans fait ni chiffre. */
  const BED={recif:['Respecter le récif','Observer sans toucher les coraux ni nourrir les animaux.'],herbier:['Respecter les herbiers','Observer sans toucher ni piétiner les herbiers, ni nourrir les animaux.'],fonds:['Respecter les fonds','Observer sans toucher les fonds ni nourrir les animaux.']};
  /* Consigne gilet : la source (FFCK, Scottish Fire and Rescue Service, Water Safety Scotland) est celle de
     data/sources/schemas.json, consigne schema.riviere.consigne1 ; le navigateur ne garde que l’URL, le libellé et la date. */
  const VEST={label:'Équipement de flottabilité',copy:'Porte un gilet ou une aide à la flottabilité marquée CE.',sourceRef:'data/sources/schemas.json#schema.riviere.consigne1',src:[{u:'https://www.ffck.org/nos-sites/reglementation/prevention/',l:'Fédération française de canoë-kayak (FFCK)',d:'2026-10-20'},{u:'https://www.firescotland.gov.uk/your-safety/water-safety/',l:'Scottish Fire and Rescue Service',d:'2026-10-20'},{u:'https://www.watersafetyscotland.org.uk/advice-hub/inland-safety/',l:'Water Safety Scotland',d:'2026-10-20'}]};
  function checklist(s,act){
    const m=medium(s),column=m.water==='mer'?1:m.water==='riviere'?3:2;
    const items=(checks[act]||checks.surf).map(row=>({label:row[0],copy:row[column]||row[column===3?2:1]||row[1]}));
    if(act==='snorkeling')[items[2].label,items[2].copy]=BED[m.bed];
    /* Cases ajoutées après les trois premières : leur rang reste stable pour les sorties déjà préparées. */
    items.push({label:'Prévenir un proche',copy:'Donne ton heure de retour à quelqu’un qui reste à terre.'});
    items.push({label:'Repérer le numéro d’urgence',copy:'Note le numéro des secours du lieu avant d’entrer dans l’eau.',action:'emergency'});
    if(['kayak','paddle'].includes(act)||(m.water==='riviere'&&['surf','bodyboard'].includes(act)))items.push({...VEST});
    return items;
  }
  const icons={pin:'<path d="M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',check:'<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M9 3h6v4H9zM8 14l3 3 5-6"/>',water:'<path d="M2 10c3-4 5 4 8 0s5 4 8 0 3 0 4 0M2 17c3-4 5 4 8 0s5 4 8 0 3 0 4 0"/>',level:'<path d="M4 20V14h4v6M10 20V9h4v11M16 20V4h4v16"/>',leaf:'<path d="M5 20C2 6 13 3 21 3c0 10-5 19-16 17Zm0 0L16 9"/>'};
  /* Pictos dessinés (assets/pictos) ; le tracé reste en secours. */
  const PIC={pin:'pin',compass:'g-compass',check:'g-check',leaf:'feuille',level:'niveau',water:'g-water'};
  const icon=k=>window.PoulpyIcons?.has?.(PIC[k])?PoulpyIcons.svg(PIC[k]):`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]||icons.compass}</svg>`;
  const voyageArt='<svg class="field-voyage-art" viewBox="0 0 250 120" fill="none" aria-hidden="true"><path d="M-10 95c40-36 63 20 100-10s70 19 95-5 55-5 80-18" stroke="#84c8ec" stroke-width="2"/><path d="M-10 111c40-36 63 20 100-10s70 19 95-5 55-5 80-18" stroke="#84c8ec" stroke-width="2"/><path d="M46 75c-35-60 100-74 110-24s65 35 61-27" stroke="#ffb477" stroke-width="2" stroke-dasharray="4 5"/><circle cx="46" cy="75" r="6" fill="#ffb477"/><path d="m216 10 8 21-9-3-7 7z" fill="#fff" stroke="#fff"/></svg>';
  const storageKey='oceanbuddy_visit_checklist_v1';
  let completed={};try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))completed=saved;}catch(_){}
  const preparationKey=(s,act,i)=>s.id+':'+act+':'+i;
  function source(s){
    const record=s.source||window.OCEAN_SPOT_SOURCES?.[s.id];
    return record?.url&&/^https:\/\//i.test(record.url)?`<a class="field-source" href="${esc(record.url)}" target="_blank" rel="noopener noreferrer"><span><small>Source du catalogue</small><b>${esc(record.label)}</b></span></a>`:'<p class="field-source-pending">Informations éditoriales à confirmer auprès de sources locales.</p>';
  }
  function sourceLink(s){const html=source(s);return html.includes('field-source-pending')?'':html;}
  const frNum=(n,d)=>window.obNum?obNum(n,d):n.toFixed(d).replace('.',',');
  function visitRows(s){
    const record=s.source||window.OCEAN_SPOT_SOURCES?.[s.id];
    const visit=s.visit&&typeof s.visit==='object'?s.visit:{};
    const grounded=s.editorialStatus==='reviewed'&&/^https:\/\//i.test(record?.url||'')&&/^\d{4}-\d{2}-\d{2}$/.test(visit.reviewed||'');
    /* Lignes fixes de la carte ; « Meilleure période » ne vient que des anciennes fiches sourcées, jamais des nouvelles lignes. */
    const labels=[['Accès','access'],['Stationnement','parking'],['Marée','tide'],['Matériel','gear'],['À éviter','avoid'],['Règles locales','localRules']];
    if(visit.bestPeriod)labels.splice(1,0,['Meilleure période','bestPeriod']);
    return labels.map(([label,key])=>{
      const row=visit[key];let value='',src=[];
      if(typeof row==='string'){
        /* Forme historique : une chaîne, appuyée par la source éditoriale de la fiche. */
        if(grounded&&row.trim()){value=row.trim();src=[{u:record.url,l:record.label,d:visit.reviewed}];}
      }else if(row&&typeof row==='object'){
        /* Forme étendue : le texte et ses propres sources (https, ou les normales NOAA du catalogue), chacune datée. */
        const text=typeof row.t==='string'?row.t.trim():'';
        /* Une source citée deux fois (même lien, même date : Hossegor et Capbreton, « Règles locales ») ne s’affiche qu’une fois. */
        const seen=new Set();
        const cited=(Array.isArray(row.src)?row.src:[]).filter(x=>x&&(/^https:\/\//i.test(x.u||'')||x.u==='internal:climate')&&x.l&&/^\d{4}-\d{2}-\d{2}$/.test(x.d||''))
          .filter(x=>{const k=x.u+'|'+x.d;if(seen.has(k))return false;seen.add(k);return true;});
        if(text&&cited.length){value=text;src=cited;}
      }
      return {label,key,value:value||'À vérifier localement',verified:!!value,src};
    });
  }
  /* « Source : {libellé}, consultée le {date} » (fiche v2 : plus de point médian) : un lien, ou le simple libellé pour les normales NOAA de climate.json. */
  function visitCite(x){
    const date=x.d.split('-').reverse().join('/');
    return x.u==='internal:climate'?`<span class="field-visit-source" data-src="${esc(x.u)}">Source : ${esc(x.l)}, consultée le ${esc(date)}</span>`:`<a class="field-visit-source" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">Source : ${esc(x.l)}, consultée le ${esc(date)}</a>`;
  }
  function visitGuide(s){
    const rows=visitRows(s).filter(row=>row.verified);
    const key=row=>row.src.map(x=>x.u+'|'+x.d).join(',');
    /* Mêmes sources sur toutes les lignes (anciennes fiches) : une seule mention en bas ; sinon chaque ligne cite les siennes. */
    const shared=rows.length>0&&rows.every(row=>key(row)===key(rows[0]));
    /* Fiche v2 : un titre en casse de phrase, sans sur-titre en capitales (onglet « Le spot »). */
    const head='<h3 class="fx-title fx-title-s" id="fieldVisitTitle">Repères pratiques</h3>';
    const caution='<p class="field-visit-caution fx-note">Les accès, conditions et règles peuvent changer. Vérifie les consignes en vigueur sur place.</p>';
    if(!rows.length)return head+'<p class="field-visit-pending">À vérifier localement</p>'+caution;
    return head+`<dl>${rows.map(row=>`<div class="field-visit-row"><dt>${esc(row.label)}</dt><dd>${esc(row.value)}${shared?'':`<span class="field-visit-cites">${row.src.map(visitCite).join('')}</span>`}</dd></div>`).join('')}</dl>${shared?`<span class="field-visit-cites">${rows[0].src.map(visitCite).join('')}</span>`:''}${caution}`;
  }
  /* Une seule ligne : le premier danger du catalogue, ou à défaut du carnet (alors signalé « non vérifié »). Mêmes pastilles que la liste de l’onglet Sécurité. */
  function mainDanger(s){
    const ok=d=>Array.isArray(d)&&d[1];
    const own=(Array.isArray(s.dangers)?s.dangers:[]).filter(ok);
    const carnet=!own.length&&s.carnet&&Array.isArray(s.carnet.dangers)?s.carnet.dangers.filter(ok):[];
    const d=own[0]||carnet[0];
    if(!d)return '';
    const m=typeof dangerStyle==='function'?dangerStyle(d[0],d[1]):null;
    const dot=m&&typeof uic==='function'?`<span class="di" style="background:${m[1]};color:${m[2]}">${uic(m[0])}</span>`:'';
    return `<span class="field-main-danger-label">Danger principal</span><div class="danger-item">${dot}<span>${esc(d[1])}</span></div>${!own.length&&typeof carnetTag==='function'?carnetTag():''}`;
  }
  function mapURL(s){return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.name+' '+s.loc);}
  /* Repère de niveau par sport : « débutant » décrit le spot, pas une plongée ou une session de kite ou de planche sans
     encadrement ; les cénotes de plongée en caverne n’ont pas de niveau annoncé ici (le catalogue garde son niveau). */
  const SUPERVISED=['plongee','kitesurf','windsurf'],CAVE_DIVE=['cenote_dosojos','grancenote'];
  const caveDive=(s,act)=>act==='plongee'&&CAVE_DIVE.includes(s.id);
  function levelNote(s,act){
    if(caveDive(s,act))return 'Niveau à confirmer avec un centre local';
    if(s.level==='debutant'&&SUPERVISED.includes(act))return 'Accessible aux débutants encadrés';
    return '';
  }
  function facts(s,act){
    const values=[['Destination',s.loc],['Activité',SPORTMAP[act]?.label||'À choisir']];
    if(s.level!=='variable')values.push(['Repère de niveau',levelNote(s,act)||LVLTXT[s.level]||s.level]);
    return values;
  }
  /* Source d’une case (consigne gilet) : mêmes lignes « Source : … » que la carte « L’essentiel avant d’y aller ». */
  function checkItem(s,act,item,i){
    const key=preparationKey(s,act,i);
    const go=item.action==='emergency'?'<button type="button" class="field-check-go" data-field-action="emergency">Voir le numéro d’urgence</button>':'';
    const cites=item.src?`<span class="field-visit-cites">${item.src.map(visitCite).join('')}</span>`:'';
    return `<label class="field-check"${item.sourceRef===VEST.sourceRef?' data-safety':''}><input type="checkbox" data-visit-check="${esc(key)}" ${completed[key]?'checked':''}><span><b>${esc(item.label)}</b><small>${esc(item.copy)}</small>${go}${cites}</span></label>`;
  }
  function render(s,act){
    const items=checklist(s,act);
    const done=items.filter((_,i)=>completed[preparationKey(s,act,i)]).length;
    return `<div class="field-checklist"><div class="field-check-cover"><span class="field-check-emblem">${levelIcon('expert')}</span><span><small>Le départ se prépare ici</small><b>Prêt pour la session ?</b></span></div><div class="field-list-head"><h3 class="fx-title">Avant de partir</h3><span id="fieldProgress" class="fx-pill">${done} / ${items.length}</span></div><div class="field-progress-track" role="progressbar" aria-label="Préparation de la sortie" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${done}"><i style="width:${done/items.length*100}%"></i></div>${items.map((item,i)=>checkItem(s,act,item,i)).join('')}<button type="button" class="fx-more field-check-more" data-fx-reveal=".field-checklist">Voir le détail des étapes</button><button class="field-text-button" data-field-action="conditions">Consulter les conditions</button></div>
      <aside class="field-address"><h3>${esc(s.name.split(' — ')[0])}</h3><dl>${facts(s,act).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${s.level==='variable'?'<p class="field-level-note">Choisis un secteur adapté à ton expérience avec un encadrant local.</p>':'<p class="field-level-note">Le niveau indiqué reste à confronter aux conditions et au secteur choisis.</p>'}<a class="field-map-link" href="${mapURL(s)}" target="_blank" rel="noopener">Situer le lieu</a>${sourceLink(s)}</aside>${window.OceanNotebook?.note(s)||''}`;
  }
  function update(s,act){
    const overview=$('#fieldOverview');if(!overview)return;
    const c=COORDS[s.id];
    $('#fieldCoordinates').textContent=c?frNum(Math.abs(c.lat),2)+'° '+(c.lat>=0?'N':'S')+' / '+frNum(Math.abs(c.lon),2)+'° '+(c.lon>=0?'E':((window.OB_I18N&&OB_I18N.lang!=='fr')?'W':'O')):s.loc;
    $('#fieldCoordinates').title='Repère géographique du secteur ; consulte les accès locaux.';
    $('#fieldLocation').textContent=s.loc;
    $('#fieldActivityName').textContent=SPORTMAP[act]?.label||'Ta sortie';
    $('#fieldIntroTitle').textContent=s.name.split(' — ')[0];
    const name=s.name+' '+s.loc;
    const activity=SPORTMAP[act]?.label||'nautique';
    overview.innerHTML=`<span class="field-eyebrow">Situer et comparer</span><a class="field-map-link" href="${mapURL(s)}" target="_blank" rel="noopener">Situer le lieu sur la carte</a><div class="field-compare-slot">${window.OceanNotebook?.button(s.id)||''}</div>`;
    overview.classList.add('is-compact');
    const level=s.level==='variable'?'À définir sur place':(levelNote(s,act)||LVLTXT[s.level]||'À confirmer');
    $('#fieldAtAGlance').innerHTML=[['activity','Ton activité',SPORTMAP[act]?.label||'À choisir',sportIcon(act)],['water','Le cadre',isInland(s)?'Plan d’eau intérieur':'Mer & océan',sportIcon(isInland(s)?'kayak':'snorkeling')],['level','Repère de niveau',level,levelIcon(caveDive(s,act)?'variable':s.level)]].map(([key,label,value,art])=>`<button type="button" class="field-fact-card fact-${key}" data-im-open="${{activity:'terrain',water:'eau',level:'niveau'}[key]}"><span class="field-fact-icon">${art}</span><div><small>${label}</small><b>${esc(value)}</b></div></button>`).join('');
    $('#fieldVisit').innerHTML=visitGuide(s);
    $('#fieldVisit').hidden=!visitRows(s).some(r=>r.verified);
    const danger=$('#fieldMainDanger');
    if(danger){const html=mainDanger(s);danger.innerHTML=html;danger.hidden=!html;}
    window.OceanNotebook?.sync();
    $('#fieldLocalSource').innerHTML=sourceLink(s);
    const photo=OceanPhotos.lead(s.id,act);
    /* La légende de la photo (photo-catalog.js, en français, hors dictionnaires) est dans son propre nœud lang="fr" :
       fiche.css la masque dans les autres langues, où seul « Photographie : auteur » (traduit) reste. */
    const photoLink=$('#fieldPhotoLink'),photoCap=photo&&(photo.caption||s.photoContext);
    photoLink.href=photo?.source||'photos.html';
    if(photo){const cap=document.createElement('span');cap.className='fg-photo-cap';cap.lang='fr';cap.textContent=photoCap?photoCap.replace(/[.!?…]?\s*$/,m=>(m.trim()||'.')+' '):'';
      photoLink.replaceChildren(...(photoCap?[cap]:[]),document.createTextNode('Photographie : '+photo.author));}
    else photoLink.textContent='Crédits photographiques';
    $('#fieldSchoolLink').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('école '+activity+' '+name);
    $('#fieldShopLink').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('location matériel '+activity+' '+name);
    /* Avec « Autour d’ici » (spot-around.js), ce repli reste masqué (plus bas) : le tri de tous les spots du même monde
       par distance (~85 ms à x4, refait à chaque fiche) ne servait à rien. */
    const near=window.OceanAround?[]:SPOTS.filter(x=>x.id!==s.id&&SPOT_WORLD[x.id]===SPOT_WORLD[s.id]&&spotSports(x).includes(act)&&c&&COORDS[x.id]&&distKm(c.lat,c.lon,COORDS[x.id].lat,COORDS[x.id].lon)<=200).sort((a,b)=>{
      const ca=COORDS[a.id],cb=COORDS[b.id];if(!c||!ca||!cb)return 0;
      return distKm(c.lat,c.lon,ca.lat,ca.lon)-distKm(c.lat,c.lon,cb.lat,cb.lon);
    }).slice(0,3);
    $('#fieldNearby').innerHTML=near.map(x=>`<button class="field-nearby-card" data-field-spot="${esc(x.id)}"><img src="${esc(spotPhotoUrl(x.id,480)||WORLD_PHOTOS[SPOT_WORLD[x.id]].src)}" alt="" loading="lazy"><span><small>${esc(x.loc)}</small><b>${esc(x.name.split(' — ')[0])}</b></span></button>`).join('');
    /* « Autour d’ici » (spot-around.js, onglet « Le coin » : huit voisins en photo, avec la distance) montre déjà ces
       spots : ce repli de l’onglet Préparer faisait doublon (14 déc. 2026). Il ne reste que si ce module manque. */
    $('#fieldNearbyBlock').hidden=!near.length||!!window.OceanAround;
    $('#dDangers').closest('.block').hidden=false;
    try{renderSac(s,act);}catch(_){}
  }
  /* « Dans ton sac » (Préparer, maquette du 29 nov. 2026) : les objets que l’app conseille déjà d’emporter, rien d’autre.
     Matériel du sport : la case « matériel » de la liste d’un voyage (trip-model.js, EQUIPMENT) découpée en objets ;
     gourde et crème solaire : sa case « Emporter gourde et protection solaire ». Chaque objet se coche d’un toucher,
     mémorisé sur cet appareil pour ce spot (oceanbuddy_sac_v1). Peinture d’un objet : assets/fiche/sac/<clé>.webp, branchée
     dans SAC_ART_READY une fois peinte ; sans elle, le pictogramme fin au trait ci-dessous. */
  const SAC={surf:['planche','leash','combinaison'],bodyboard:['bodyboard','palmes','leash'],plongee:['plongee'],snorkeling:['masque','tuba','palmes'],
    paddle:['paddle','pagaie','gilet'],kayak:['kayak','pagaie','gilet'],baignade:['maillot','serviette'],kitesurf:['aile','lignes','securite'],windsurf:['planche','greement']};
  const SAC_ALL=['gourde','creme'];
  const SAC_LABEL={planche:'Planche',leash:'Leash',combinaison:'Combinaison',bodyboard:'Bodyboard',palmes:'Palmes',plongee:'Matériel de plongée',masque:'Masque',tuba:'Tuba',
    paddle:'Paddle',pagaie:'Pagaie',gilet:'Aide à la flottabilité',kayak:'Kayak',maillot:'Maillot',serviette:'Serviette',aile:'Aile',lignes:'Lignes',securite:'Systèmes de sécurité',greement:'Gréement',gourde:'Gourde',creme:'Protection solaire'};
  const SAC_SVG={
    planche:'<path d="M24 4c7 8 9 18 9 26s-4 14-9 14-9-6-9-14 2-18 9-26z"/><path d="M24 11v29"/>',
    leash:'<path d="M9 33a6 6 0 1 0 12 0 6 6 0 1 0-12 0z"/><path d="M21 31c5-2 7-6 5-9s-7-1-6 3 8 4 11-1 2-11-3-15"/><path d="M28 9l7-4"/>',
    combinaison:'<path d="M18 7h12l9 6.4-3.8 7.2-3.8-2v12.4l2 12h-8.2L24 33.6l-1.2 9.4h-8.2l2-12V18.6l-3.8 2L9 13.4z"/><path d="M24 7.2v17.2"/>',
    bodyboard:'<rect x="14" y="5" width="20" height="38" rx="8"/><path d="M14 33h20"/>',
    palmes:'<path d="M12 6h8l1 8 5 22c1 5-14 5-14 0l1-22z"/><path d="M28 10h8l1 8 3 18c1 4-12 4-12 0z"/>',
    plongee:'<rect x="17" y="13" width="14" height="30" rx="7"/><path d="M21 13V8h6v5M27 9h6v5"/>',
    masque:'<path d="M6 19c0-3 2-5 5-5h26c3 0 5 2 5 5v6c0 4-3 7-7 7h-6l-3-4-3 4h-6c-4 0-7-3-7-7z"/><path d="M24 15v10"/>',
    tuba:'<path d="M30 5v27a8 8 0 0 1-16 0v-2"/><path d="M11 30h7"/>',
    paddle:'<path d="M24 3c5 6 6 14 6 22s-1 15-6 20c-5-5-6-12-6-20s1-16 6-22z"/><path d="M20 22h8"/>',
    pagaie:'<path d="M24 4v30"/><path d="M20 4h8"/><path d="M19 34h10l-1 10h-8z"/>',
    gilet:'<path d="M17 6l-7 6v29h12V21l2-4 2 4v20h12V12l-7-6-4 7h-6z"/><path d="M10 27h12M26 27h12"/>',
    kayak:'<path d="M4 26c10-7 30-7 40 0-10 7-30 7-40 0z"/><path d="M19 26a5 2 0 1 0 10 0 5 2 0 1 0-10 0z"/>',
    maillot:'<path d="M10 10h28l2 28H28l-4-14-4 14H8z"/><path d="M10 15h28"/>',
    serviette:'<rect x="8" y="15" width="32" height="20" rx="10"/><path d="M13 25a5 5 0 1 0 10 0 5 5 0 1 0-10 0z"/>',
    aile:'<path d="M4 22C10 9 38 9 44 22l-6 3C32 17 16 17 10 25z"/><path d="M10 25l14 19 14-19"/>',
    lignes:'<path d="M10 6l14 30M38 6L24 36M18 6l6 30M30 6l-6 30"/><path d="M14 40h20"/>',
    securite:'<path d="M24 5v12"/><path d="M18 23a6 6 0 1 0 12 0 6 6 0 1 0-12 0z"/><path d="M24 29v6c0 4 4 6 8 4"/>',
    greement:'<path d="M20 4v36"/><path d="M20 6c11 6 17 18 15 32H20"/><path d="M12 42h26"/>',
    gourde:'<rect x="15" y="14" width="18" height="30" rx="5"/><path d="M19 14V8h10v6M18 8h12"/><path d="M15 24h18"/>',
    creme:'<path d="M16 6h16l-2 33H18z"/><path d="M18 39h12v4H18z"/><path d="M20 19a4 4 0 1 0 8 0 4 4 0 1 0-8 0z"/>'
  };
  const SAC_ART_READY=['planche','leash','combinaison','bodyboard','palmes','plongee','masque','tuba','paddle','pagaie','gilet','kayak','maillot','serviette','aile','lignes','securite','greement','gourde','creme'];
  const sacKey='oceanbuddy_sac_v1';
  let sacDone={};try{const v=JSON.parse(localStorage.getItem(sacKey)||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))sacDone=v;}catch(_){}
  const sacItems=act=>[...(SAC[act]||[]),...SAC_ALL];
  function sacArt(k){
    if(SAC_ART_READY.includes(k))return `<img src="assets/fiche/sac/${k}.webp" alt="" width="372" height="372" loading="lazy" decoding="async" draggable="false">`;
    return `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${SAC_SVG[k]||SAC_SVG.gourde}</svg>`;
  }
  function renderSac(s,act){
    const page=$('#detail .dcat[data-cat="activites"]');if(!page)return;
    let host=$('#fieldSac');
    if(!host){host=document.createElement('section');host.id='fieldSac';host.className='fx-sac';host.setAttribute('aria-labelledby','fieldSacTitle');page.prepend(host);}
    if(!s){host.hidden=true;return;}
    host.hidden=false;host.dataset.spot=s.id;
    const done=new Set(Array.isArray(sacDone[s.id])?sacDone[s.id]:[]);
    host.innerHTML=`<h3 class="fx-title" id="fieldSacTitle">Dans ton sac</h3><div class="sac-row" role="group" aria-labelledby="fieldSacTitle">${sacItems(act).map(k=>`<button type="button" class="sac-it" data-sac="${k}" aria-pressed="${done.has(k)}"><span class="sac-art">${sacArt(k)}</span><span class="sac-k">${esc(SAC_LABEL[k])}</span><span class="sac-ck" aria-hidden="true"></span></button>`).join('')}</div>`;
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('#fieldSac [data-sac]');if(!b)return;
    const id=b.closest('#fieldSac').dataset.spot;if(!id)return;
    const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(on));
    const list=new Set(Array.isArray(sacDone[id])?sacDone[id]:[]);if(on)list.add(b.dataset.sac);else list.delete(b.dataset.sac);
    if(list.size)sacDone[id]=[...list];else delete sacDone[id];
    try{localStorage.setItem(sacKey,JSON.stringify(sacDone));}catch(_){}
  });
  window.OceanFieldGuide={facts,render,update,visitRows,visitGuide,checklist,medium,levelNote,sacItems};
  // Keep the existing render targets while replacing the ornamental wrappers.
  const infos=$('#detail .dcat[data-cat="infos"]');infos.classList.add('field-overview');
  const intro=$('#dDesc').closest('.block');intro.className='block field-story';
  intro.querySelector('h4').innerHTML='<span class="field-eyebrow" id="fieldLocation"></span><span id="fieldIntroTitle"></span>';
  intro.insertAdjacentHTML('beforeend','<div id="fieldAtAGlance" class="field-at-a-glance" aria-label="Caractéristiques du spot"></div>');
  /* « L’essentiel » et « Danger principal » sont des enfants directs de l’onglet : l’ordre vient du CSS (order), aucun nœud ne bouge ensuite. */
  infos.insertAdjacentHTML('beforeend','<section id="fieldVisit" class="field-visit" aria-labelledby="fieldVisitTitle"></section><div id="fieldMainDanger" class="field-main-danger" hidden></div>');
  $('#dTip')?.closest('.block')?.classList.add('field-tip');
  /* Coordonnées après la description et sa provenance (fiche-apercu) : le repli « Le lieu » s’ouvre sur le texte du lieu. */
  $('#dSource').insertAdjacentHTML('afterend','<div class="field-coordinates" id="fieldCoordinates"></div>');
  infos.querySelectorAll('.block').forEach(b=>{if(b!==intro)b.classList.add('field-extra');});
  infos.insertAdjacentHTML('beforeend','<aside id="fieldOverview" class="field-trip"></aside><div class="field-reference"><div id="fieldLocalSource"></div><a id="fieldPhotoLink" target="_blank" rel="noopener"></a></div><section id="fieldNearbyBlock" class="field-nearby"><div class="field-section-heading"><div><span class="field-eyebrow">Prolonger l’escapade</span><h3>Dans les environs</h3></div><span>Même activité, rayon de 200 km</span></div><div id="fieldNearby"></div></section>');
  /* Fiche v2 (onglet Préparer, « Autour ») : les spots voisins sous un intertitre simple, sans sur-titre en capitales. */
  $('#fieldNearbyBlock .field-section-heading').outerHTML='<div class="field-section-heading"><h4 class="fx-title fx-title-s">Dans les environs</h4><p class="fx-note">Même activité, dans un rayon de 200 km</p></div>';
  $('#dZonesBlock').classList.add('field-zones');
  const guide=$('#dGuide').closest('.block');guide.className='block field-preparation';guide.removeAttribute('style');
  guide.querySelector('h4').innerHTML='<span class="field-eyebrow" id="fieldActivityName">Ta session</span><span>Préparer ta session.</span>';
  $('#dGuide').className='field-guide-layout';
  $('#dGuideSub').textContent='Choisis ton activité pour préparer ta sortie.';
  guide.querySelector('.g-note').textContent='Ces cases servent à préparer ta sortie. Sur place, les consignes du gestionnaire et de l’encadrant restent prioritaires.';
  const services=$('#dShop').closest('.block');services.className='block field-local';
  /* Fiche v2 (onglet Préparer) : « Matériel et cours », un titre simple et deux cartes à toucher (recherches sur la carte). */
  services.innerHTML=`<h3 class="fx-title">Matériel et cours</h3><div class="field-local-links"><a id="fieldSchoolLink" class="fx-card" target="_blank" rel="noopener"><span><b>Écoles & encadrants</b><small>Cours, briefing et sorties accompagnées</small></span></a><a id="fieldShopLink" class="fx-card" target="_blank" rel="noopener"><span><b>Location & matériel</b><small>Préparer et vérifier ton équipement</small></span></a></div><p class="fx-note">Ouvre la carte pour trouver un professionnel et vérifier ses disponibilités.</p><button id="dShop" hidden></button><button id="dSchool" hidden></button>`;
  const latest=document.createElement('section');latest.className='field-arrivals';latest.setAttribute('aria-labelledby','newPlacesHeading');
  const selection=['serreponcon','elnido','rottnest'].map(id=>SPOTS.find(s=>s.id===id)).filter(Boolean);
  latest.innerHTML=`<div class="field-arrivals-head"><div><span class="field-eyebrow">Le carnet s’agrandit : ${SPOTS.filter(s=>s.catalogNew).length} nouveaux spots</span><h2 id="newPlacesHeading">Et si on partait là ?</h2></div><button class="field-text-button" data-field-action="new">Voir les nouveautés</button></div><div class="field-arrivals-grid">${selection.map(s=>`<button class="field-arrival" data-field-spot="${s.id}"><span class="field-arrival-image"><img src="${esc(spotPhotoUrl(s.id,720))}"${spotPhotoSrcset(s.id)} sizes="(max-width:700px) 80vw, 360px" alt="" loading="lazy" decoding="async"><span>${esc(SPORTMAP[s.sports[0]].label)}</span></span><span class="field-arrival-text"><span><small>${esc(s.loc)}</small><b>${esc(s.name.split(' — ')[0])}</b></span></span></button>`).join('')}</div>`;
  $('.poulpy-activities').after(latest);
  const newFilter=document.createElement('button');newFilter.type='button';newFilter.className='chip';newFilter.dataset.f='new';newFilter.textContent='Nouveautés';newFilter.onclick=()=>filterSpots(newFilter,'new');$('#filters [data-f="all"]').after(newFilter);
  $('#filters').insertAdjacentHTML('afterend','<p class="field-result-count" id="spotResultCount" aria-live="polite"></p>');
  /* Légende de la jauge de danger, une seule fois pour toute la liste (le texte du compteur est réécrit par renderSpots, d’où sa propre ligne). */
  $('#spotResultCount').insertAdjacentHTML('afterend','<p class="field-danger-legend" id="spotDangerLegend">Points de danger : estimation Ocean Buddy d’après les dangers listés</p>');
  renderSpots(currentFilter,true);
  document.addEventListener('click',e=>{
    const action=e.target.closest('[data-field-action]');
    if(action?.dataset.fieldAction==='new'){setSport(null);openWorld('all');filterSpots(newFilter,'new',true);}
    if(action?.dataset.fieldAction==='trip')OceanTrips.fromSpot(currentSpot);
    if(action?.dataset.fieldAction==='conditions')showDetailCat('meteo');
    if(action?.dataset.fieldAction==='emergency'){showDetailCat('securite',false);requestAnimationFrame(()=>$('#dEmerg')?.scrollIntoView({block:'center',behavior:document.body.classList.contains('reduce-motion')?'auto':'smooth'}));}
    const spot=e.target.closest('[data-field-spot]');if(spot)openSpot(spot.dataset.fieldSpot);
  });
  document.addEventListener('change',e=>{
    const key=e.target.dataset.visitCheck;if(!key)return;
    if(e.target.checked)completed[key]=true;else delete completed[key];
    try{localStorage.setItem(storageKey,JSON.stringify(completed));}catch(_){}
    const boxes=[...document.querySelectorAll('[data-visit-check]')],done=boxes.filter(x=>x.checked).length;$('#fieldProgress').textContent=done+' / '+boxes.length;const progress=$('.field-progress-track');progress.setAttribute('aria-valuenow',done);progress.querySelector('i').style.width=done/boxes.length*100+'%';
  });
})();
