/* ================= DATA ================= */
const SPOTS=window.OCEAN_CATALOG;
if(!Array.isArray(SPOTS)||SPOTS.length<280)throw new Error('Catalogue Ocean Buddy indisponible');

const ANEC=Object.fromEntries(SPOTS.filter(s=>s.anecdote).map(s=>[s.id,s.anecdote]));
const FUN=Object.fromEntries(SPOTS.filter(s=>s.funFact).map(s=>[s.id,s.funFact]));
const MAPPOS={lapalue:{x:48.9,y:12.5},latorche:{x:50.6,y:16.1},penhors:{x:53.3,y:17.9},quiberon:{x:59.4,y:22.9},sauveterre:{x:59.4,y:35.7},latranche:{x:59.7,y:38.6},lapalmyre:{x:60,y:53.6},lacanau:{x:61.4,y:59.3},capferret:{x:60.8,y:63.6},mimizan:{x:61.4,y:69.3},seignosse:{x:61.7,y:76.8},hossegor:{x:61.9,y:78.2},capbreton:{x:62.2,y:79.3},anglet:{x:63.9,y:83.9},biarritz:{x:64.4,y:85.4},bidart:{x:65.3,y:87.1},guethary:{x:65.6,y:88.6},lafitenia:{x:66.4,y:90.7}};
const favs=new Set();
const sessions=[];
let userName='Explorateur';
/* Prénom par défaut : « Explorateur » est un mot français, montré dans la langue de l’interface (« Explorer », « Explorador »)
   dans Réglages, le profil, l’onboarding et « Bon retour ». Un prénom saisi par l’utilisateur n’est jamais traduit : le titre
   du profil est exclu de la traduction automatique (index.html, translate="no"), qui changeait « Rider » en « Surfista ». */
function shownName(){return userName==='Explorateur'&&typeof window.obT==='function'?window.obT('Explorateur'):userName;}
/* Message avec le prénom : la phrase entière est traduite d’un bloc (« Welcome back, {0}! The ocean was waiting for you. »),
   puis le prénom est posé à la place de {0}. Le prénom n’est jamais passé au traducteur : « Explorer » (déjà traduit) y
   redevenait le verbe « Explore ». Une phrase par message, ponctuation de la langue (pas d’espace avant « ! » en anglais). */
function greet(sentence,name){const t=typeof window.obT==='function'?window.obT(sentence):sentence;return t.replace('{0}',name==null?shownName():name);}
/* Le compteur de gestes écolo était une décoration : 23, écrit en dur,
   relié à rien. C'est maintenant un carnet, comme celui des sessions —
   on peut le toucher et voir ce qu'on a fait. */
var ecoLog=[];
function ecoAdd(titre,lieu,cle){
  ecoLog.unshift({t:titre,l:lieu||'',k:cle||'',
    d:new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'short'})});
  saveState();
  try{renderHomeStats();}catch(e){}
  try{renderProfile();}catch(e){}
}
function ecoHas(cle){
  for(var i=0;i<ecoLog.length;i++){ if(ecoLog[i].k===cle) return true; }
  return false;
}
function showEcoLog(){
  var c=document.getElementById('ecoInfoCard'); if(!c) return;
  var h='<button class="aqi-x" onclick="closeEcoLog()" aria-label="Fermer">'
      + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'
      + '<div class="eco-hd">'+uic('feuille')+'<div><h4>'+`${ecoLog.length} gestes`+'</h4>'
      + '<p>Ton carnet écolo, geste par geste.</p></div></div><div class="eco-l">';
  h+= ecoLog.length ? ecoLog.map(function(g){
        return '<div class="eco-g"><div class="eco-t">'+esc(g.t)+'</div>'
             + '<div class="eco-m">'+(g.l?esc(g.l)+', ':'')+esc(g.d)+'</div></div>';
      }).join('')
    : '<p class="eco-empty">Aucun geste enregistré pour l\'instant. Les défis écolo et les gestes des fiches spots viennent ici.</p>';
  h+='</div>';
  c.innerHTML=h;
  document.getElementById('ecoInfo').classList.add('open');
}
function closeEcoLog(){
  var o=document.getElementById('ecoInfo'); if(o)o.classList.remove('open');
}
function applyName(){var nm=shownName();var hh=document.getElementById('homeHello');if(hh)hh.textContent='Salut '+nm;var pn=document.getElementById('profName');if(pn)pn.textContent=nm;var rt=document.getElementById('readyTitle');if(rt)rt.textContent=greet('C’est parti, {0} !',nm);}
const COORDS=Object.fromEntries(SPOTS.map(spot=>[spot.id,spot.coords]));
/* ---- persistance (localStorage) ---- */
const STORE_KEY='oceanbuddy_v1';
function saveState(){try{localStorage.setItem(STORE_KEY,JSON.stringify({xp:xp,favs:[...favs],sessions:sessions,level:chosenLevel,sport:chosenSport,name:userName,eco:ecoLog,onboarded:onbDone}));}catch(e){}}
function loadState(){try{const d=JSON.parse(localStorage.getItem(STORE_KEY)||'null');if(!d)return false;
  onbDone=isOnboarded(d);
  if(typeof d.xp==='number')xp=d.xp;
  if(Array.isArray(d.favs))d.favs.forEach(f=>favs.add(window.OceanLegacySpots?.canonicalId(f)||f));
  if(Array.isArray(d.sessions)){sessions.length=0;d.sessions.forEach(s=>sessions.push(s));}
  if(d.level)chosenLevel=d.level;
  if(d.sport){chosenSport=d.sport;activeSport=(d.sport!=='all')?d.sport:null;}
  if(d.name)userName=d.name;
  if(Array.isArray(d.eco)){ecoLog.length=0;d.eco.forEach(function(g){ecoLog.push(g);});}
  return true;}catch(e){return false;}}
/* Onboarding terminé : drapeau explicite, ou profil existant qui a déjà une activité ou un niveau (même règle que le rideau de démarrage, index.html). */
function isOnboarded(d){return window.OceanBoot?.onboarded?OceanBoot.onboarded(d):!!d&&typeof d==='object'&&(d.onboarded===true||!!d.level||!!d.sport);}
/* Relance du WebView (mise à jour appliquée, copie native restaurée puis rechargement) : navigation.js rejoue l’écran
   de la session, activité comprise. Une route capturée avant la restauration (sport vide) effaçait le sport enregistré :
   le choix de la personne prime, on aligne la route avant que navigation.js la lise. */
function alignRelaunchRoute(){try{const st=history.state;if(!st||st.owner!=='oceanbuddy-navigation-v1'||!st.route)return;
  const sport=activeSport||null;if((st.route.sport||null)!==sport)history.replaceState({...st,route:{...st.route,sport}},'');}catch(e){}}

const ECO=[
  /* chaque défi porte désormais son « pourquoi ça compte » : sans lui, on
     distribue des points, on ne sensibilise personne. */
  {ic:'balai',bg:'var(--k-green)',color:'var(--k-green-ink)',id:'beach-clean',title:'Beach Clean Express',desc:'Ramasse 5 déchets sur la plage.',xp:50,
   why:"Ramassé avant la marée, un déchet ne part pas au large. Fragmenté en microplastiques, il devient irrécupérable."},
  {ic:'bouteille',bg:'var(--k-green)',color:'var(--k-green-ink)',id:'zero-plastique',title:'Zéro plastique',desc:'Viens surfer avec une gourde réutilisable.',xp:30,
   why:"Bouteilles et bouchons comptent parmi les déchets les plus ramassés sur les plages européennes."},
  {ic:'velo',bg:'var(--k-green)',color:'var(--k-green-ink)',id:'eco-mobilite',title:'Éco-mobilité',desc:'Rejoins ton spot à vélo ou en covoiturage.',xp:40,
   why:"Le trajet est le poste d'une session sur lequel tu as le plus de prise. À trois dans la voiture, il est divisé par trois."},
  {ic:'poisson',bg:'var(--k-green)',color:'var(--k-green-ink)',id:'gardien-recif',title:'Gardien du récif',desc:'Signale une pollution ou un animal en détresse.',xp:60,
   why:"Un animal échoué relève d'un réseau spécialisé (en France, le Réseau national échouages ; ailleurs, les secours ou le gestionnaire local). Signaler vaut mieux que le remettre à l'eau."},
  {ic:'recycle',bg:'var(--k-green)',color:'var(--k-green-ink)',id:'tri-selectif',title:'Tri sélectif',desc:'Trie tes déchets après la session.',xp:35,
   why:"Posé à côté d'une poubelle pleine, un emballage repart avec le vent. Le trier, c'est d'abord le sortir du sable."}
];
const SURF=[
  {ic:'sunrise',bg:'var(--k-coral)',color:'var(--k-coral-ink)',id:'dawn-patrol',title:'Dawn Patrol',desc:'Surfe une session au lever du soleil.',xp:45},
  {ic:'carte',bg:'var(--k-coral)',color:'var(--k-coral-ink)',id:'explorateur',title:'Explorateur',desc:'Découvre 3 nouveaux spots ce mois-ci.',xp:80},
  {ic:'planche',bg:'var(--k-coral)',color:'var(--k-coral-ink)',id:'regularite',title:'Régularité',desc:'Surfe 5 sessions cette semaine.',xp:70},
  {ic:'camera',bg:'var(--k-coral)',color:'var(--k-coral-ink)',id:'photographe',title:'Photographe',desc:'Partage une photo de ta session.',xp:25}
];
/* Badges calculés à partir de l'activité réelle (progression.js). */
function progCtx(){var q=0;try{q=quizLoad().badges.length;}catch(e){}return {xp:xp,sessions:sessions,eco:ecoLog.length,quiz:q,favs:favs.size};}
function currentBadges(){return window.OceanProgress?OceanProgress.badges(progCtx()):[];}
function checkBadges(){
  if(!window.OceanProgress)return;
  var got=OceanProgress.newBadges(progCtx());
  if(!got.length)return;
  try{renderBadges();renderProfile();}catch(e){}
  got.forEach(function(b,i){setTimeout(function(){toast('🏅 Badge débloqué : '+b.n+' !');vibrate([10,40,10]);},1400+i*2800);});
}

/* ================= POULPY ================= */
var _octoSeq=0;
/* poulpySVG() ne rend que l'INTERIEUR d'une balise svg. Colle tel quel dans
   une balise div — ce que faisaient les avatars du chat et l'en-tete du quiz —
   il ne dessine rien : on ne voyait qu'une pastille blanche vide. */
function octoTag(){
  return '<svg class="poulpy-svg" viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg">'
       + poulpySVG() + '</svg>';
}
/* Poulpy entier (casquette et tentacules compris) dans les avatars ronds : image carrée réduite et centrée, jamais rognée. */
function poulpySVG(){
  if(window.OceanPoulpy)return window.OceanPoulpy.svgImage(window.OceanPoulpy.context());
  return '<image href="assets/poulpy/adulte/voyageur.webp" x="12.6" y="12.6" width="114.8" height="114.8" preserveAspectRatio="xMidYMid meet"/>';
}

/* ================= OCEAN SCENE (rich) ================= */
var _sceneSeq=0;
function scene(s,big){
  const W=360,H=big?240:138;
  const hz=big?98:56;
  const cx=big?302:290,cy=big?46:34,r=big?24:18;
  /* un meme spot peut etre rendu deux fois (accueil + liste) : sans compteur,
     la seconde copie pointe sur les degrades de la premiere, qui est sur un
     ecran masque — et Chromium ne peint alors ni ciel ni mer. */
  const u='scene-'+(++_sceneSeq);
  const color=(value,fallback)=>/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(String(value))?value:fallback;
  const sky=color(s.sky,'#9bd8ec'),sky2=color(s.sky2,'#4b9dc4'),sea=color(s.sea,'#1984a8'),sea2=color(s.sea2,'#13516f');
  const a=big?1:(H/240);
  const rider=(s.sports||[]).some(x=>['surf','bodyboard','kitesurf','windsurf','paddle'].includes(x))||!(s.sports||[]).length;
  const wy=v=>Math.round(v*a);
  return `<svg class="scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sky-${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${sky}"/><stop offset="100%" stop-color="${sky2}"/></linearGradient>
      <linearGradient id="sea-${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${sea}"/><stop offset="100%" stop-color="${sea2}"/></linearGradient>
      <radialGradient id="sun-${u}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fffaee"/><stop offset="45%" stop-color="#ffe6ab" stop-opacity=".9"/><stop offset="100%" stop-color="rgba(255,224,154,0)"/></radialGradient>
      <radialGradient id="sund-${u}" cx="50%" cy="42%" r="55%"><stop offset="0%" stop-color="#fffdf5"/><stop offset="100%" stop-color="#ffdf8e"/></radialGradient>
      <linearGradient id="wf-${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#ffffff" stop-opacity=".25"/></linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#sky-${u})"/>
    <!-- sun glow + rays + disc -->
    <circle cx="${cx}" cy="${cy}" r="${r*3.1}" fill="url(#sun-${u})"/>
    <g stroke="#fff3cf" stroke-width="2" stroke-linecap="round" opacity=".5">
      <line x1="${cx}" y1="${cy-r-7}" x2="${cx}" y2="${cy-r-15}"/>
      <line x1="${cx+r+7}" y1="${cy}" x2="${cx+r+15}" y2="${cy}"/>
      <line x1="${cx-r-5}" y1="${cy+r+5}" x2="${cx-r-11}" y2="${cy+r+11}"/>
      <line x1="${cx+r+5}" y1="${cy+r+5}" x2="${cx+r+11}" y2="${cy+r+11}"/>
      <line x1="${cx-r-5}" y1="${cy-r-5}" x2="${cx-r-11}" y2="${cy-r-11}"/>
    </g>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#sund-${u})"/>
    <!-- birds -->
    <g stroke="rgba(255,255,255,.8)" stroke-width="1.7" fill="none" stroke-linecap="round">
      <path d="M44 ${wy(44)} q5 -6 9 0 q4 -6 9 0"/><path d="M96 ${wy(32)} q4 -5 7 0 q3 -5 7 0"/>
    </g>
    <!-- clouds (shaded) -->
    <g><ellipse cx="86" cy="${wy(40)}" rx="30" ry="10" fill="#ffffff" opacity=".55"/><ellipse cx="112" cy="${wy(35)}" rx="19" ry="7" fill="#ffffff" opacity=".5"/><ellipse cx="90" cy="${wy(45)}" rx="28" ry="6" fill="${sky2}" opacity=".25"/></g>
    <!-- distant cliff -->
    <path d="M0 ${hz} L0 ${hz-wy(34)} Q26 ${hz-wy(48)} 52 ${hz-wy(30)} Q72 ${hz-wy(18)} 96 ${hz} Z" fill="${sea2}" opacity=".35"/>
    <!-- sea -->
    <path d="M0 ${hz} H${W} V${H} H0Z" fill="url(#sea-${u})"/>
    <!-- sun glitter -->
    <g fill="#fff" opacity=".3">
      <rect x="${cx-12}" y="${hz+5}" width="24" height="3" rx="1.5"/><rect x="${cx-8}" y="${hz+12}" width="16" height="3" rx="1.5"/>
      <rect x="${cx-15}" y="${hz+20}" width="30" height="3" rx="1.5"/><rect x="${cx-9}" y="${hz+28}" width="18" height="3" rx="1.5"/>
    </g>
    <!-- back swell -->
    <path d="M-20 ${wy(150)} Q90 ${wy(132)} 200 ${wy(150)} T420 ${wy(150)} L420 ${H} L-20 ${H} Z" fill="${sea2}" opacity=".55"/>
    <!-- breaking wave: shadow, face, lip foam, curl -->
    <path d="M-20 ${wy(178)} C70 ${wy(122)} 150 ${wy(220)} 250 ${wy(156)} C300 ${wy(134)} 340 ${wy(156)} 380 ${wy(148)} L380 ${H} L-20 ${H} Z" fill="${sea2}" opacity=".9"/>
    <path d="M-20 ${wy(192)} C80 ${wy(144)} 160 ${wy(230)} 260 ${wy(170)} C310 ${wy(146)} 350 ${wy(168)} 380 ${wy(160)} L380 ${H} L-20 ${H} Z" fill="${sea}"/>
    <path d="M30 ${wy(168)} C70 ${wy(132)} 120 ${wy(150)} 150 ${wy(186)} C120 ${wy(172)} 80 ${wy(168)} 50 ${wy(190)} Z" fill="url(#wf-${u})" opacity=".5"/>
    <path d="M-20 ${wy(178)} C70 ${wy(122)} 150 ${wy(220)} 250 ${wy(156)}" stroke="#ffffff" stroke-width="${big?8:5.5}" fill="none" stroke-linecap="round"/>
    <path d="M-20 ${wy(184)} C70 ${wy(130)} 150 ${wy(224)} 250 ${wy(162)}" stroke="#ffffff" stroke-width="${big?3:2}" fill="none" stroke-linecap="round" opacity=".6"/>
    <!-- foam spray -->
    <g fill="#ffffff"><circle cx="116" cy="${wy(168)}" r="${big?5:3.4}"/><circle cx="138" cy="${wy(182)}" r="${big?4:2.8}" opacity=".9"/><circle cx="96" cy="${wy(186)}" r="${big?3:2.2}" opacity=".85"/><circle cx="162" cy="${wy(192)}" r="${big?4:2.6}" opacity=".9"/><circle cx="80" cy="${wy(160)}" r="${big?3:2}" opacity=".8"/><circle cx="130" cy="${wy(156)}" r="${big?2.5:1.8}" opacity=".75"/></g>
    ${rider?`<!-- surfer with board + splash -->
    <g transform="translate(${big?214:200},${wy(154)})">
      <g fill="#ffffff" opacity=".85"><circle cx="-12" cy="16" r="2"/><circle cx="-16" cy="13" r="1.4"/><circle cx="14" cy="16" r="1.8"/></g>
      <path d="M-15 15 Q0 11 15 15 Q0 19 -15 15 Z" fill="#f4f7fa"/>
      <path d="M-15 15 Q0 12 15 15" stroke="#cfd8de" stroke-width="1" fill="none"/>
      <line x1="1" y1="2" x2="2" y2="14" stroke="#1b4a66" stroke-width="3.4" stroke-linecap="round"/>
      <line x1="1.5" y1="6" x2="-7" y2="2" stroke="#1b4a66" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="1.5" y1="6" x2="10" y2="1" stroke="#1b4a66" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="2" y1="13" x2="-3" y2="16" stroke="#1b4a66" stroke-width="2.8" stroke-linecap="round"/>
      <line x1="2" y1="13" x2="7" y2="16" stroke="#1b4a66" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="1" cy="-2" r="3.4" fill="#7a4a32"/>
    </g>`:`<!-- bulles pour les spots sans planche -->
    <g fill="#ffffff" opacity=".55"><circle cx="228" cy="${wy(196)}" r="${big?4:2.6}"/><circle cx="236" cy="${wy(182)}" r="${big?2.6:1.8}"/><circle cx="231" cy="${wy(170)}" r="${big?1.8:1.3}"/></g>`}
  </svg>`;
}
/* header sky scene */
function headerSky(id){
  return `<svg class="sky" viewBox="0 0 392 150" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="hsk-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#28a0e4"/><stop offset="55%" stop-color="#0e66a4"/><stop offset="100%" stop-color="#073b68"/></linearGradient>
    <radialGradient id="hsun-${id}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fffaee"/><stop offset="45%" stop-color="#ffd87a" stop-opacity=".85"/><stop offset="100%" stop-color="rgba(255,216,122,0)"/></radialGradient>
    <radialGradient id="hsund-${id}" cx="50%" cy="42%" r="55%"><stop offset="0%" stop-color="#fffdf5"/><stop offset="100%" stop-color="#ffdd86"/></radialGradient></defs>
    <rect width="392" height="150" fill="url(#hsk-${id})"/>
    <circle cx="338" cy="34" r="74" fill="url(#hsun-${id})"/>
    <g stroke="#fff3cf" stroke-width="2.4" stroke-linecap="round" opacity=".45"><line x1="338" y1="2" x2="338" y2="-8"/><line x1="372" y1="34" x2="384" y2="34"/><line x1="362" y1="58" x2="370" y2="66"/><line x1="314" y1="58" x2="306" y2="66"/></g>
    <circle cx="338" cy="34" r="23" fill="url(#hsund-${id})"/>
    <g stroke="rgba(255,255,255,.55)" stroke-width="1.7" fill="none" stroke-linecap="round"><path d="M52 40 q5 -6 9 0 q4 -6 9 0"/><path d="M96 28 q4 -5 7 0 q3 -5 7 0"/></g>
    <g><ellipse cx="120" cy="44" rx="34" ry="11" fill="#ffffff" opacity=".18"/><ellipse cx="150" cy="38" rx="22" ry="8" fill="#ffffff" opacity=".15"/></g>
    <path d="M0 116 Q98 100 196 116 T392 116 V150 H0Z" fill="#ffffff" opacity=".08"/>
    <path d="M0 128 Q88 116 196 128 T392 128 V150 H0Z" fill="#ffffff" opacity=".07"/>
  </svg>`;
}

/* ================= WEATHER ICONS (SVG) ================= */
var _icoSeq=0;
function icoWind(){var _i='_i'+(++_icoSeq);return `<svg viewBox="0 0 24 24"><defs><linearGradient id="gw${_i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#5ed0ea"/><stop offset="100%" stop-color="#2b97c9"/></linearGradient></defs><g fill="none" stroke="url(#gw${_i})" stroke-width="2.4" stroke-linecap="round"><path d="M3 9h10a2.6 2.6 0 1 0-2.6-2.6"/><path d="M3 14h14a2.8 2.8 0 1 1-2.8 2.8"/></g></svg>`;}
function icoSwell(){var _i='_i'+(++_icoSeq);return `<svg viewBox="0 0 24 24"><defs><linearGradient id="gs${_i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3fb6d8"/><stop offset="100%" stop-color="#1268aa"/></linearGradient></defs><g fill="none" stroke="url(#gs${_i})" stroke-width="2.4" stroke-linecap="round"><path d="M2 13c2.5 0 2.5-3.2 5-3.2s2.5 3.2 5 3.2 2.5-3.2 5-3.2 2.5 3.2 5 3.2"/><path d="M2 18.5c2.5 0 2.5-3.2 5-3.2s2.5 3.2 5 3.2 2.5-3.2 5-3.2 2.5 3.2 5 3.2"/></g></svg>`;}
function icoTemp(){var _i='_i'+(++_icoSeq);return `<svg viewBox="0 0 24 24"><defs><linearGradient id="gt${_i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ff9d6e"/><stop offset="100%" stop-color="#ef5a4b"/></linearGradient></defs><path d="M10 13.4V5a2 2 0 1 1 4 0v8.4a4 4 0 1 1-4 0z" fill="#fff" stroke="url(#gt${_i})" stroke-width="2.2"/><circle cx="12" cy="16.6" r="2.4" fill="url(#gt${_i})"/><rect x="11.2" y="7" width="1.6" height="7" rx=".8" fill="url(#gt${_i})"/></svg>`;}
function icoTide(){var _i='_i'+(++_icoSeq);return `<svg viewBox="0 0 24 24"><defs><linearGradient id="gd${_i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#b89be0"/><stop offset="100%" stop-color="#8a5cc7"/></linearGradient></defs><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" fill="url(#gd${_i})"/><circle cx="9" cy="9.5" r="1" fill="#fff" opacity=".7"/></svg>`;}

/* ================= RENDER ================= */
const lvlLabel={debutant:'Débutant',intermediaire:'Intermédiaire',expert:'Expert',variable:'Niveau à évaluer'};
/* ====== SPORTS NAUTIQUES ====== */
const SPORTS=[
  {id:'surf',label:'Surf',emoji:'🏄',color:'#1f8fd6',desc:'Glisser sur les vagues'},
  {id:'bodyboard',label:'Bodyboard',emoji:'🌊',color:'#3aa6e0',desc:'Allongé sur la mousse'},
  {id:'baignade',label:'Baignade',emoji:'🏊',color:'#23b5a8',desc:'Nager en sécurité'},
  {id:'paddle',label:'Paddle (SUP)',emoji:'🛶',color:'#2bb673',desc:'Debout sur la planche'},
  {id:'kayak',label:'Kayak',emoji:'🚣',color:'#5cb85c',desc:'Pagayer le long de la côte'},
  {id:'snorkeling',label:'Snorkeling',emoji:'🐠',color:'#f0a830',desc:'Masque & tuba'},
  {id:'plongee',label:'Plongée',emoji:'🤿',color:'#e8773f',desc:'Explorer les fonds'},
  {id:'kitesurf',label:'Kitesurf',emoji:'🪁',color:'#e8503f',desc:'Tracté par une aile'},
  {id:'windsurf',label:'Windsurf',emoji:'⛵',color:'#9b6fd0',desc:'Planche à voile'}
];
const SPORTMAP={};SPORTS.forEach(x=>SPORTMAP[x.id]=x);
/* Activity and experience are represented by Poulpy, with explicit text labels. */
function sportIcon(id,color){return window.PoulpyIcons.html(id,'spico');}
function levelIcon(level){return window.PoulpyIcons.html(level,'level-poulpy');}
function spotSports(s){
  return Array.isArray(s.sports)?s.sports.filter((id,index,all)=>SPORTMAP[id]&&all.indexOf(id)===index):[];
}
function spotCardMeta(s){
  const live=LIVE[s.id]||{};
  if(!live.live)return '<span class="spot-preview">'+spotSports(s).slice(0,3).map(id=>SPORTMAP[id].label).join(', ')+'</span>';
  const checked=live.fetchedAt?new Date(live.fetchedAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'';
  return `<span>${icoWind()} ${esc(ud(live.wind||'—'))}</span><span>${icoSwell()} ${esc(ud(live.swell||'—'))}</span><span>${icoTemp()} ${esc(ud(live.temp||'—'))}</span><span class="live-dot" title="${checked?`Modèle Open-Meteo, consulté à ${checked}`:'Modèle Open-Meteo'}"></span>`;
}
/* Jauge de danger calculée : le poids le plus fort parmi les lignes de danger, de 1 à 4 (barème validé le
   20 octobre 2026). Même normalisation que dangerWords : sans accents ni casse, mots entiers (« approche »
   n'est pas « roche »). Le champ s.danger du catalogue n'est plus lu. Lignes du catalogue, sinon celles du
   carnet (basis « carnet », non vérifiées) ; aucune ligne : n vaut null (« non évalué », jamais « sans danger »). */
var DANGER_GAUGE=[
  [4,/\b(?:mortel|mortels|mortelle|mortelles|meurtriers?|meurtrieres?|victimes?|noyades?|tres dangereu(?:x|se|ses)|requins?|crocodiles?|alligators?|cubomeduses?|meduses?[- ]boites?|irukandji|baignade interdite|vagues? (?:geantes?|enormes?|xxl)|tow-?in|vagues? de (?:plus de )?\d+ (?:m|metres|pieds)|\d+ pieds|aucun secours|secours specialises?)\b/],
  [3,/\b(?:baines?|arrachement|courants? (?:forts?|violents?|puissants?|de passe)|shore[- ]?break|recifs? (?:tranchants?|coupants?|volcaniques?|a fleur d'eau|affleurants?|(?:tres )?peu profonds?)|recifs? (?:peu profond )?et coupants?|fonds? (?:de recif|de lave|rocheux|(?:tres )?peu profonds?)|fond rocheux peu profond|(?:vagues?|houles?|tubes?) (?:(?:extremement|tres) )?(?:lourdes?|puissantes?|creux|creuses?)|vagues? de gros|puissance elevee|tubes? (?:rapides?|puissants?)|courants? (?:tres |extremement )?(?:forts?|violents?|puissants?|extremes?)|tourbillons?|eau (?:glaciale|a [0-4]\b[^ ]*)|conditions arctiques|ferme brutalement|chute risquee|sauvetages? frequents?|grosse houle|forte houle|hypothermie|isole|isolee|isoles|isolees|secours eloignes?|cyclones?|typhons?|ouragans?|grottes?|cavites?|epaves?|pieges? de marees?)\b/],
  [2,/\b(?:courants?|houles?|vents? (?:forts?|offshore)|rochers?|roches?|falaises?|chutes? de pierres|oursins?|meduses?|bateaux?|trafic|jet-?skis?|profondeurs?)\b/]
];
function dangerGauge(s){
  var own=s&&Array.isArray(s.dangers)?s.dangers:[];
  var notebook=!own.length&&s&&s.carnet&&Array.isArray(s.carnet.dangers)?s.carnet.dangers:[];
  var lines=own.length?own:notebook,n=null;
  for(var i=0;i<lines.length;i++){
    var d=Array.isArray(lines[i])?lines[i][1]:lines[i],t=String(d==null?'':d).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’‘`]/g,"'");
    if(!t.trim())continue;
    var w=1;
    for(var k=0;k<DANGER_GAUGE.length;k++)if(DANGER_GAUGE[k][1].test(t)){w=DANGER_GAUGE[k][0];break;}
    if(n===null||w>n)n=w;
  }
  return {n:n,basis:own.length||!notebook.length?'catalogue':'carnet'};
}
window.dangerGauge=dangerGauge;
function spotCard(s){
  /* Aucune ligne de danger : la jauge ne dit pas « sans danger », elle dit « non évalué ».
     Sinon c'est une estimation d'Ocean Buddy, et celle tirée du carnet le dit aussi. */
  const gauge=dangerGauge(s),unrated=gauge.n===null;
  const dangerLabel=unrated?'Danger non évalué':gauge.basis==='carnet'?`Danger estimé : ${gauge.n} sur 4, estimation Ocean Buddy, carnet non vérifié`:`Danger estimé : ${gauge.n} sur 4, estimation Ocean Buddy`;
  let dots='';for(let i=0;i<4;i++)dots+=`<span class="dot ${!unrated&&i<gauge.n?'on':''}"></span>`;
  const sports=spotSports(s),sp=sports.slice(0,6).map(id=>`<span title="${esc(SPORTMAP[id].label)}">${sportIcon(id)}</span>`).join('');
  const dist=(nearMode&&userPos)?spotDist(s):null;
  const photo=spotPhotoUrl(s.id,480);
  const idArg=esc(JSON.stringify(String(s.id))),level=['debutant','intermediaire','expert','variable'].includes(s.level)?s.level:'variable';
  const levelMark=level==='variable'&&sports[0]?sportIcon(sports[0]):levelIcon(level);
  const levelText=level==='variable'&&sports[0]?SPORTMAP[sports[0]].label:lvlLabel[level];
  return `<article class="spot" data-spot-id="${esc(s.id)}" tabindex="0" role="button" aria-label="Découvrir ${esc(s.name)}" onclick="openSpot(${idArg})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openSpot(${idArg})}">
    <div class="spot-banner">${scene(s,false)}
      ${photo?`<img class="spot-photo" src="${esc(photo)}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'">`:''}
      <div class="spot-shade"></div>
      <button class="fav" aria-label="${favs.has(s.id)?'Retirer des favoris':'Ajouter aux favoris'}" aria-pressed="${favs.has(s.id)}" onclick="toggleFav(${idArg},event)">${favs.has(s.id)?FAV_ON:FAV_OFF}</button>
      ${dist!=null?`<span class="dist-tag"><svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg> ${fmtDist(dist)}</span>`:''}
      <span class="lvl-tag lvl-${level}">${levelMark}${esc(levelText)}</span>${window.OceanBefore?.cardPill(s)||''}
      ${s.catalogNew?'<span class="catalog-new">Nouveau</span>':''}
      ${s.custom?'<span class="spot-private">Spot privé</span>':''}
      ${!photo&&!s.custom?'<span class="spot-photo-pending">Photo du lieu à vérifier</span>':''}
      <div class="glass-name"><h3>${window.SpotName?SpotName.html(s.name):esc(s.name)}</h3><div class="gn-loc"><svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg> ${esc(s.loc)}</div></div>
      <span class="spot-go">Voir</span>
    </div>
    <div class="spot-info">
      <div class="spot-meta">${spotCardMeta(s)}</div>
      <div class="spot-sports">${sp}</div>
      ${window.OceanNotebook?.button(s.id)||''}
      <div class="danger-dots" role="img" aria-label="${dangerLabel}" title="${unrated?'Danger non évalué':'Danger : estimation Ocean Buddy'}">${dots}</div>
    </div>
  </article>`;
}
let currentFilter='all',currentSpot=null,currentSearch='';const LIVE={};let activeSport=null,favOnly=false;
const CONDITION_TTL=30*60*1000;
const conditionQueue=new Set(),conditionPending=new Set(),conditionAttempted=new Map();
let conditionObserver=null,conditionTimer=null;
var FAV_ON='<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 20.4S3.8 14.9 3.8 9.4A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.2 2.8c0 5.5-8.2 11-8.2 11z"/></svg>';
var FAV_OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.4S3.8 14.9 3.8 9.4A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.2 2.8c0 5.5-8.2 11-8.2 11z"/></svg>';
function toggleFavFilter(){favOnly=!favOnly;const c=document.getElementById('favChip');if(c)c.classList.toggle('active',favOnly);renderSpots();renderMap(true);if(favOnly&&!favs.size)toast('Touche le ❤️ d’un spot pour l’ajouter');}
/* Mes favoris en un geste (raccourci de l’accueil, cockpit, profil) : la liste d’Explorer filtrée sur tes favoris. */
function openFavorites(){go('spots');try{openWorld('all');setView('list');if(!favOnly)toggleFavFilter();}catch(e){}}
function renderSportFilters(){
  const el=document.getElementById('sportFilters');if(!el)return;
  let h='<div class="chip sp-chip'+(activeSport?'':' active')+'" onclick="setSport(null)">'+sportIcon('all')+' Tous</div>';
  h+=SPORTS.map(s=>{const a=activeSport===s.id;return `<div class="chip sp-chip${a?' active':''}" ${a?`style="background:linear-gradient(135deg,${s.color},${s.color}cc);border-color:transparent;box-shadow:0 8px 18px ${s.color}55"`:''} data-sp="${s.id}" onclick="setSport('${s.id}')">${sportIcon(s.id,a?'#fff':null)} ${s.label}</div>`;}).join('');
  el.innerHTML=h;
  syncActivity();
}
/* Une seule source de vérité : activeSport. Toutes les voies qui la changent (accueil, barre des sports, carte
   d’Explorer, navigation, recherche) redessinent la barre des sports ; on aligne alors les couleurs de l’interface
   et on prévient l’accueil, qui met à jour sa rangée sur place (attributs seulement, aucun rendu). */
function syncActivity(){
  try{if(window.OceanTheme&&window.OceanTheme.current!==(activeSport||''))window.OceanTheme.set(activeSport);}catch(e){}
  try{document.dispatchEvent(new CustomEvent('ocean:sport',{detail:activeSport||'all'}));}catch(e){}
}
/* opts.stay : choix fait depuis l’accueil (rangée d’activités, fin du choix d’activité) ; l’interface change de
   couleurs mais l’écran courant reste affiché (pas de saut vers Explorer). */
function setSport(id,opts){
  const stay=!!(opts&&opts.stay);
  /* Choisir une activité, c’est entrer dans son élément : transition immersive, l’écran change sous la scène. */
  if(id&&SPORTMAP[id]&&window.OceanTransition){window.OceanTransition.play(id,transition=>applySport(id,transition,stay));return;}
  if(!id&&activeSport&&window.OceanTransition?.neutral){window.OceanTransition.neutral(()=>applySport(null,null,stay));return;}
  window.OceanTransition?.cancel?.();
  applySport(id,null,stay);
}
function applySport(id,transition,stay){
  window.OceanNavigation?.begin();
  activeSport=id&&SPORTMAP[id]?id:null;chosenSport=activeSport||'all';
  window.OceanTheme?.set(activeSport);
  currentFilter='all';currentSearch='';favOnly=false;nearMode=false;
  document.getElementById('spotSearch').value='';
  document.getElementById('favChip')?.classList.remove('active');
  document.getElementById('nearBtn')?.classList.remove('on');
  if(typeof syncFilterChips==='function')syncFilterChips();else document.querySelectorAll('#filters [data-f]').forEach(el=>el.classList.toggle('active',el.dataset.f==='all'));
  /* backToWorlds rend déjà les destinations : évite de reconstruire deux fois les mêmes cartes. */
  renderSportFilters();backToWorlds();saveState();
  const render = () => {
    renderSpots();
    /* Depuis un autre écran, l’accueil se refait plus tard, hors champ. Si on reste sur l’accueil (stay), il se refait tout de
       suite, sous la scène encore opaque : jamais de réécriture visible après coup (un seul propriétaire de l’accueil). */
    if(stay)renderHome();else setTimeout(renderHome,1200);
  };
  if(transition){
    if(!stay)go('spots');
    /* Les fiches (photos et SVG) se préparent sur l’image suivante, sous la scène opaque. */
    return transition.nextFrame().then(()=>{if(transition.isCurrent())render();});
  }
  render();if(!stay)go('spots');
}
/* ====== GÉOLOCALISATION / AUTOUR DE MOI ====== */
let userPos=null,nearMode=false,userMarker=null;
function distKm(la1,lo1,la2,lo2){const R=6371,r=Math.PI/180;const dLa=(la2-la1)*r,dLo=(lo2-lo1)*r;const a=Math.sin(dLa/2)**2+Math.cos(la1*r)*Math.cos(la2*r)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(a));}
function spotDist(s){const c=COORDS[s.id];if(!c||!userPos)return null;return distKm(userPos.lat,userPos.lon,c.lat,c.lon);}
function fmtDist(d){if(d==null)return '';return d<1?Math.round(d*1000)+' m':(d<20?num1(d):Math.round(d))+' km';}
function requestGeo(ok,fail){
  if(!window.OceanMobile?.native&&!navigator.geolocation){fail&&fail();return;}
  toast('📍 Localisation en cours…');
  (window.OceanMobile?.native?window.OceanMobile:navigator.geolocation).getCurrentPosition(
    p=>{userPos={lat:p.coords.latitude,lon:p.coords.longitude};ok&&ok();},
    e=>{fail&&fail(e);},{enableHighAccuracy:true,timeout:9000,maximumAge:60000});
}
function mapsSearch(q,c){const u='https://www.google.com/maps/search/'+encodeURIComponent(q)+((c&&c.lat)?('/@'+c.lat+','+c.lon+',12z'):'');if(window.OceanMobile?.native)window.OceanMobile.openExternal(u);else window.open(u,'_blank');}
function centerOnUser(){
  if(!userPos)return;renderMap(true);window.OceanMap?.showUser(userPos);
}
function hideOnb(){const o=document.getElementById('onb');o.classList.add('hide');document.body.classList.remove('onb-open');setTimeout(()=>o.style.display='none',560);}
function goNearMe(){
  requestGeo(()=>{
    window.OceanNavigation?.begin();
    /* Le sport choisi reste (avant, « près de moi » l’effaçait) ; sans sport choisi, toutes les activités. */
    nearMode=true;if(!activeSport||chosenSport==='all'){chosenSport='all';activeSport=null;}quickGate=false;onbDone=true;hideOnb();
    currentFilter='all';currentSearch='';favOnly=false;
    document.getElementById('spotSearch').value='';
    document.getElementById('favChip').classList.remove('active');
    document.getElementById('nearBtn').classList.add('on');
    syncFilterChips();
    openWorld('all');
    renderSportFilters();renderSpots();saveState();renderHome();
    go('spots');setView('map');centerOnUser();
    document.getElementById('octoBubble').innerHTML='Voici tout ce que tu peux faire <b>près de toi</b> 🐙📍';
    toast('Les activités autour de toi 🌊');
  },()=>{
    quickGate=false;onbDone=true;hideOnb();saveState();setSport(chosenSport==='all'?null:chosenSport);
    toast('📍 Localisation indisponible — choisis une destination');
  });
}
function toggleNear(){
  const b=document.getElementById('nearBtn');
  if(nearMode){nearMode=false;if(b)b.classList.remove('on');renderSpots();renderMap(true);toast('Tri par distance désactivé');return;}
  requestGeo(()=>{nearMode=true;if(b)b.classList.add('on');renderSpots();if(document.getElementById('mapView').style.display!=='none')centerOnUser();toast('Spots triés par distance 📍');},
    ()=>toast('📍 Localisation refusée ou indisponible'));
}
/* Interface v2 : la liste d’Explorer est virtualisée (explore-list.js), elle n’est plus chargée par pages de 30.
   SPOT_PAGE et spotShown restent : l’historique (navigation.js) les enregistre encore dans ses routes. */
var SPOT_PAGE=30, spotShown=SPOT_PAGE;
/* ====== SEPT MONDES ======
   L'écran ouvrait sur 118 fiches à faire défiler : un inventaire, pas un choix.
   On entre par une page de sélection, chaque monde avec sa lumière et sa
   silhouette. La répartition vient du champ `loc` de chaque spot. */
var WORLDS=[{"id":"fr","lab":"France","sub":"Landes, Bretagne, Méditerranée","c":["#c6e2f8","#7ab8e0","#2b86c0","#12608f","#ffffff","#c2d4e1"],"sun":[214,28,17],"art":"<path fill=\"url(#wsh-fr)\" d=\"M40 78V34Q62 25 98 30L112 36L166 46L170 78H150V60Q150 51 139 51Q128 51 128 60V78Z\"/>\n    <path fill=\"#1b4a6b\" opacity=\".20\" d=\"M112 36L166 46L170 78H150V60Q150 51 139 51Z\"/>\n    <path fill=\"url(#wsh-fr)\" d=\"M186 78l8-36 8 36Z\"/>\n    <path fill=\"#1b4a6b\" opacity=\".20\" d=\"M194 42l8 36h-4Z\"/>\n    <path fill=\"url(#wsh-fr)\" d=\"M0 78V60q18-7 34-2v20Z\" opacity=\".8\"/>\n    <path fill=\"url(#wsh-fr)\" d=\"M300 78V68q28-9 60-4v14Z\" opacity=\".75\"/>"},{"id":"eu","lab":"Europe","sub":"Portugal, Espagne, Norvège","c":["#e3ecf3","#a8c4d6","#22759c","#0d4767","#9db6c7","#4d6779"],"sun":[176,24,15],"art":"<g fill=\"url(#wsh-eu)\">\n      <path d=\"M0 78V56q44-16 86-6l24 8v20Z\"/>\n      <path d=\"M250 78V68q36-13 72-8l38 6v12Z\"/>\n    </g>\n    <g fill=\"#f8fbfd\">\n      <path d=\"M50 64l4-28h18l4 28Z\"/>\n      <rect x=\"48\" y=\"31\" width=\"30\" height=\"5\" rx=\"2\"/>\n      <rect x=\"55\" y=\"21\" width=\"16\" height=\"10\"/>\n      <path d=\"M52 21h22l-11-9Z\"/>\n    </g>\n    <circle cx=\"63\" cy=\"26\" r=\"3.6\" fill=\"#ffd35e\"/>\n    <g fill=\"#e05a49\"><rect x=\"55\" y=\"40\" width=\"16\" height=\"5\"/><rect x=\"53\" y=\"52\" width=\"20\" height=\"5\"/></g>"},{"id":"af","lab":"Afrique","sub":"Maroc, Mer Rouge, Maurice","c":["#ffeccb","#ffbe86","#1cadc2","#0f7b98","#f1d29c","#cb9c5e"],"sun":[58,32,19],"art":"<path fill=\"url(#wsh-af)\" d=\"M0 78V62q66-26 138-12 60 12 118-6 52-15 104 4v30Z\"/>\n    <path fill=\"#ffffff\" opacity=\".22\" d=\"M0 78V62q66-26 138-12l-52 28Z\"/>\n    <path stroke=\"#6b5334\" stroke-width=\"4.5\" fill=\"none\" stroke-linecap=\"round\" d=\"M118 74q1-18 11-30\"/>\n    <g fill=\"#3f7a52\">\n      <path d=\"M129 44q-18-3-24 7 13-3 24-3Z\"/>\n      <path d=\"M129 44q17-6 25 4-13-2-25-1Z\"/>\n      <path d=\"M129 44q-10-14-24-13 10 5 24 15Z\"/>\n      <path d=\"M129 44q10-15 25-13-11 5-25 15Z\"/>\n    </g>"},{"id":"na","lab":"Amérique du Nord","sub":"Californie, Hawaï, Caraïbes","c":["#ffdcc6","#f79a86","#2f8dc6","#175f8d","#829584","#42574a"],"sun":[212,32,20],"art":"<path fill=\"url(#wsh-na)\" d=\"M0 78V48q34-16 74-8l92 14v24Z\"/>\n    <g fill=\"#2c4b3f\">\n      <path d=\"M28 44l8-18 8 18Z\"/><path d=\"M30 36l6-14 6 14Z\"/>\n      <path d=\"M64 41l9-20 9 20Z\"/><path d=\"M66 32l7-15 7 15Z\"/>\n      <path d=\"M104 45l7-16 7 16Z\"/>\n    </g>\n    <path fill=\"url(#wsh-na)\" opacity=\".6\" d=\"M262 78V68q34-12 66-5l32 6v9Z\"/>"},{"id":"sa","lab":"Amérique du Sud","sub":"Pérou, Brésil, Chili","c":["#ffeac6","#f6b06d","#2091ba","#0d5f81","#c68f68","#83583c"],"sun":[214,30,18],"art":"<path fill=\"url(#wsh-sa)\" d=\"M0 78V52q56-15 108-2 56 14 110 4 60-10 142-16v40Z\"/>\n    <path fill=\"#1b4a6b\" opacity=\".13\" d=\"M0 78V52q56-15 108-2l-64 28Z\"/>\n    <g fill=\"#3d7a4f\">\n      <path d=\"M152 78V36q0-7 6-7t6 7v42Z\"/>\n      <path d=\"M140 78V54q0-9 9-9v33Z\"/>\n      <path d=\"M176 78V48q0-9-9-9v39Z\"/>\n      <path d=\"M206 78V58q0-5 4-5t4 5v20Z\"/>\n      <path d=\"M198 78V66q0-6 6-6v18Z\"/>\n    </g>"},{"id":"as","lab":"Asie","sub":"Indonésie, Maldives, Japon","c":["#e2f6f2","#a8e3dd","#19bbb0","#0c7b81","#b9cdc2","#5e7d72"],"sun":[64,30,16],"art":"<g fill=\"url(#wsh-as)\">\n      <path d=\"M22 78V52q0-12 10-12t10 12v26Z\"/>\n      <path d=\"M62 78V28q0-18 16-18t16 18v50Z\"/>\n      <path d=\"M112 78V46q0-13 11-13t11 13v32Z\"/>\n      <path d=\"M244 78V56q0-11 9-11t9 11v22Z\"/>\n    </g>\n    <g fill=\"#1b4a6b\" opacity=\".16\">\n      <path d=\"M78 10q16 0 16 18v50h-10V28q0-14-6-18Z\"/>\n      <path d=\"M123 33q11 0 11 13v32h-7V46q0-10-4-13Z\"/>\n    </g>\n    <g fill=\"#2f5245\">\n      <path d=\"M62 30q16-13 32 0-16-5-32 0Z\"/>\n      <path d=\"M22 53q10-8 20 0-10-3-20 0Z\"/>\n      <path d=\"M112 47q11-9 22 0-11-3-22 0Z\"/>\n      <path d=\"M244 57q9-7 18 0-9-3-18 0Z\"/>\n    </g>"},{"id":"oc","lab":"Océanie","sub":"Australie, Tahiti, Fidji","c":["#d5edf9","#84c8e9","#1599d8","#0a5288","#7c92a8","#3a4c63"],"sun":[66,28,15],"art":"<path fill=\"url(#wsh-oc)\" d=\"M92 78l58-44q10-8 20 0l62 44Z\"/>\n    <path fill=\"#ffffff\" opacity=\".20\" d=\"M92 78l58-44q10-8 20 0l-26 44Z\"/>\n    <path fill=\"#16283c\" opacity=\".20\" d=\"M170 34l62 44h-38Z\"/>\n    <path fill=\"#f6fafc\" opacity=\".78\" d=\"M149 35q11-7 22 0-5-7-11-7t-11 7Z\"/>\n    <path fill=\"url(#wsh-oc)\" opacity=\".5\" d=\"M282 78V70q30-10 60-4l18 4v8Z\"/>"}];
var SPOT_WORLD=Object.fromEntries(SPOTS.map(spot=>[spot.id,spot.world]));
var spotWorld=null,spotCountry=null;
/* Pays dérivé du catalogue : cette étape garde les données locales et évite
   de charger une carte mondiale illisible avant que l'utilisateur ait choisi
   sa zone précise. */
var COUNTRY_RULES=[
  ['france','France'],['portugal','Portugal'],['espagne','Espagne'],['\u00e9cosse|uk','Royaume-Uni'],['irlande','Irlande'],
  ['maroc','Maroc'],['\u00e9gypte','Égypte'],['s\u00e9n\u00e9gal','Sénégal'],['afrique du sud','Afrique du Sud'],['kenya','Kenya'],['seychelles','Seychelles'],['maurice','Maurice'],['r\u00e9union','La Réunion'],['cap-vert','Cap-Vert'],['mozambique','Mozambique'],['grenadines','Grenadines'],
  ['usa|californie|hawa\u00ef|\u00e9tats-unis','États-Unis'],['mexique','Mexique'],['canada','Canada'],['costa rica','Costa Rica'],['belize','Belize'],['panama','Panama'],['r\u00e9publique dominicaine','République dominicaine'],
  ['br\u00e9sil','Brésil'],['p\u00e9rou','Pérou'],['chili','Chili'],['\u00e9quateur|galapagos','Équateur'],['uruguay','Uruguay'],['argentine','Argentine'],
  ['indon\u00e9sie|bali|java','Indonésie'],['japon|okinawa','Japon'],['philippines','Philippines'],['maldives','Maldives'],['malaisie','Malaisie'],['sri lanka','Sri Lanka'],['thaïlande|thailande','Thaïlande'],
  ['australie','Australie'],['nouvelle-z\u00e9lande','Nouvelle-Zélande'],['tahiti|polyn\u00e9sie|fidji','Pacifique insulaire'],['\u00eeles cook','Îles Cook']
];
function countryOf(s){
  if(s.country)return s.country;
  if(SPOT_WORLD[s.id]==='fr')return 'France';
  var text=String(s.loc||'').toLowerCase();
  for(var i=0;i<COUNTRY_RULES.length;i++)if(new RegExp(COUNTRY_RULES[i][0],'i').test(text))return COUNTRY_RULES[i][1];
  return 'Autres destinations';
}
/* Pays (et régions ultrapériphériques) de l’Union européenne, tels que les nomme countryOf. */
/* 112 aussi valable en Norvège, Islande, Suisse et au Royaume-Uni : le rappel y garde son sens. */
const EU_COUNTRY=/^(royaume-uni|ecosse|pays-de-galles|angleterre|norvege|islande|suisse|france|pyrenees-atlantiques|espagne|portugal|italie|grece|croatie|malte|chypre|irlande|allemagne|autriche|belgique|danemark|finlande|suede|pays-bas|pologne|slovenie|hongrie|estonie|lettonie|lituanie|bulgarie|roumanie|tchequie|slovaquie|luxembourg|guadeloupe|martinique|guyane|la-reunion|reunion|mayotte|saint-martin|canaries|madere|acores)\b/;
function inEU(s){var c=String(countryOf(s)||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,'-');return EU_COUNTRY.test(c);}
function countryId(label){return searchable(label).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
function inWorld(s){ return (!spotWorld||spotWorld==='all'||SPOT_WORLD[s.id]===spotWorld) && (!spotCountry||countryOf(s)===spotCountry); }
function worldOf(id){ for(var i=0;i<WORLDS.length;i++) if(WORLDS[i].id===id) return WORLDS[i]; return null; }
function exploreSpots(filter=currentFilter,options={}){
  const value=(key,fallback)=>Object.prototype.hasOwnProperty.call(options,key)?options[key]:fallback;
  const world=value('world',spotWorld),country=value('country',spotCountry),sport=value('sport',activeSport);
  const search=searchable(value('search',currentSearch)),favorite=value('favorite',favOnly);
  /* Filtres combinables (spot-rank-model.js) : niveaux (plusieurs à la fois), « en saison », « nouveautés ». */
  const SR=typeof SpotRank!=='undefined'?SpotRank:null,fparts=filter&&filter!=='all'?(SR?SR.parseFilter(filter):null):null;
  const fpass=s=>filter==='all'||!filter?true:SR?SR.matchFilter(s,fparts,{inSeason:x=>inSeason(x.id)}):(filter==='new'?s.catalogNew:filter==='season'?inSeason(s.id):s.level===filter);
  return SPOTS.filter(s=>(!world||world==='all'||SPOT_WORLD[s.id]===world)
    &&(!country||countryOf(s)===country)
    &&(!sport||spotSports(s).includes(sport))
    &&fpass(s)
    &&(!favorite||favs.has(s.id))
    &&(typeof OceanPlan==='undefined'||OceanPlan.ok(s))
    &&(!search||searchable(s.name+' '+s.loc+' '+countryOf(s)+' '+spotSports(s).map(id=>(typeof SPORTMAP!=='undefined'&&SPORTMAP[id]?.label)||id).join(' ')).includes(search)));
}
/* Meilleure saison (data/seasons.json, chargé par home-feed.js) : le spot est-il en saison ce mois-ci ? */
function inSeason(id){const m=window.OCEAN_SEASONS?.[id];return !!m&&m.includes(new Date().getMonth());}
function worldCount(id){
  return exploreSpots('all',{world:id,country:null,search:'',favorite:false}).length;
}
function countryCount(label){return exploreSpots('all',{world:spotWorld,country:label,search:'',favorite:false}).length;}
/* Photographies de destinations réelles, créditées dans photos.html. */
var WORLD_PHOTOS={"fr": {"src": "assets/spots/sugiton.jpg", "source": "https://commons.wikimedia.org/wiki/File:Panorama_calanque_de_Sugiton.jpg", "author": "Paco de la trillade", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "width": 1280, "height": 717, "place": "Calanque de Sugiton, France"}, "eu": {"src": "assets/spots/navagio.jpg", "source": "https://commons.wikimedia.org/wiki/File:Aerial_of_Navagio_Shipwreck_Beach_(46470701841).jpg", "author": "dronepicr", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0", "width": 1280, "height": 853, "place": "Navagio, Grèce"}, "af": {"src": "assets/spots/anse_source.jpg", "source": "https://commons.wikimedia.org/wiki/File:Anse_source_dagent_beach_la_digue.jpg", "author": "Svein-Magne Tunli - tunliweb.no", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "width": 1280, "height": 853, "place": "Anse Source d’Argent, Seychelles"}, "na": {"src": "assets/spots/islamujeres.jpg", "source": "https://commons.wikimedia.org/wiki/File:Playa_Norte,_Isla_Mujeres_(42695470885).jpg", "author": "dronepicr", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0", "width": 1280, "height": 719, "place": "Isla Mujeres, Mexique"}, "sa": {"src": "assets/spots/noronha.jpg", "source": "https://commons.wikimedia.org/wiki/File:Baia_dos_Porcos,_Fernando_de_Noronha.jpg", "author": "Marcia Luppi", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "width": 1280, "height": 853, "place": "Fernando de Noronha, Brésil"}, "as": {"src": "assets/spots/rajaampat.jpg", "source": "https://commons.wikimedia.org/wiki/File:Wayag_Island.jpg", "author": "Rolandandika", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "width": 1280, "height": 854, "place": "Raja Ampat, Indonésie"}, "oc": {"src": "assets/spots/whitehaven.jpg", "source": "https://commons.wikimedia.org/wiki/File:Whitehaven_Beach_-_Northern_End.jpg", "author": "Hush Neo", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0", "width": 1280, "height": 852, "place": "Whitehaven, Australie"}};
function worldVisited(id){
  /* la progression vient du carnet de sessions, pas d'un score décoratif */
  var seen={}; sessions.forEach(function(s){ seen[s.spot]=1; });
  var n=0;
  for(var i=0;i<SPOTS.length;i++){
    var s=SPOTS[i];
    if(SPOT_WORLD[s.id]!==id) continue;
    if(seen[s.name.split(' \u2014 ')[0]]) n++;
  }
  return n;
}
function renderWorlds(){
  const host=document.getElementById('worldGrid');if(!host)return;
  host.innerHTML=WORLDS.filter(w=>worldCount(w.id)>0).map((w,index)=>{
    /* Couverture choisie à la main pour chaque continent : la plus belle vue, quelle que soit l’activité. */
    const total=worldCount(w.id),photo=WORLD_PHOTOS[w.id];
    return `<button class="isl world-${w.id}" onclick="openWorld('${w.id}')" aria-label="Explorer ${w.lab}, ${total} spots">
      <img class="isl-img" src="${esc(photo.src)}" alt="" loading="lazy" decoding="async">
      <span class="world-num" aria-hidden="true">${String(index+1).padStart(2,'0')}</span>
      <span class="world-count">${total} spots</span>
      <span class="isl-plate"><span class="world-place">${esc(photo.place)}</span><b>${esc(w.lab)}</b><span class="world-sub">${esc(w.sub)}</span><span class="world-open">Explorer</span></span>
    </button>`;
  }).join('');
  const total=document.getElementById('worldTotal');if(total){const count=exploreSpots('all',{world:'all',country:null,search:'',favorite:false}).length;total.innerHTML='<b>'+(activeSport?`${count} spots de ${SPORTMAP[activeSport].label.toLowerCase()}.`:`${count} spots.`)+'</b> <span class="wt-hint">Choisis ta destination.</span>';}
  const allLabel=document.querySelector('.w-all-tx i');if(allLabel)allLabel.textContent='Ouvre la carte et trouve ton prochain terrain de jeu.';
}

function renderCountries(){
  const host=document.getElementById('worldGrid');if(!host||!spotWorld||spotWorld==='all')return;
  const scoped=exploreSpots('all',{world:spotWorld,country:null,search:'',favorite:false});
  const names=[...new Set(scoped.map(countryOf))].sort((a,b)=>a.localeCompare(b,'fr'));
  host.innerHTML=names.map((name,index)=>{
    const sample=scoped.find(s=>countryOf(s)===name&&spotPhotoUrl(s.id,720))||scoped.find(s=>countryOf(s)===name), photo=(sample&&spotPhotoUrl(sample.id,720))||WORLD_PHOTOS[spotWorld].src;
    return `<button class="isl country-card" onclick="openCountry(${esc(JSON.stringify(name))})" aria-label="Explorer ${esc(name)}, ${countryCount(name)} spots"><img class="isl-img" src="${esc(photo)}" alt="" loading="lazy" decoding="async"><span class="world-num" aria-hidden="true">${String(index+1).padStart(2,'0')}</span><span class="world-count">${countryCount(name)>1?`${countryCount(name)} spots`:`${countryCount(name)} spot`}</span><span class="isl-plate"><span class="world-place">${esc(worldOf(spotWorld)?.lab||'Destination')}</span><b>${esc(name)}</b><span class="world-sub">Spots et activités du pays</span><span class="world-open">Explorer</span></span></button>`;
  }).join('');
  const total=document.getElementById('worldTotal');if(total){const nb=names.reduce((n,x)=>n+countryCount(x),0),nd=names.length;total.innerHTML='<b>'+`${nb} spots`+'</b> <span>'+(nd===1?`répartis dans ${nd} destination.`:`répartis dans ${nd} destinations.`)+'</span> <span>Choisis un pays.</span>';}
}

/* Interface v2 : choisir une région ouvre tout de suite sa liste de spots (la grille des pays n’est plus une étape). */
function openWorld(id){
  window.OceanNavigation?.begin();
  spotWorld=id;
  spotCountry=id==='fr'?'France':null;
  syncWorldUI();
  renderSpots();
  try{ renderMap(true); }catch(e){}
  var w=document.getElementById('screenWrap'); if(w) w.scrollTop=0;
}
function openCountry(name){
  window.OceanNavigation?.begin(); spotCountry=name; syncWorldUI(); renderSpots(); try{renderMap(true)}catch(e){}; var w=document.getElementById('screenWrap');if(w)w.scrollTop=0;
}
function backToWorlds(){
  window.OceanNavigation?.begin();
  spotWorld=null;
  spotCountry=null;
  renderWorlds();
  currentSearch=''; favOnly=false;
  var si=document.getElementById('spotSearch'); if(si) si.value='';
  var fc=document.getElementById('favChip'); if(fc) fc.classList.remove('active');
  syncWorldUI();
  var w=document.getElementById('screenWrap'); if(w) w.scrollTop=0;
}
function backToDestination(){
  if(spotWorld==='fr'){backToWorlds();return;}
  if(spotCountry){window.OceanNavigation?.begin();spotCountry=null;renderCountries();syncWorldUI();renderSpots();var w=document.getElementById('screenWrap');if(w)w.scrollTop=0;return;}
  backToWorlds();
}
function syncWorldUI(){
  var on=!!spotWorld;
  ['spotTools','sportFilters','wBack'].forEach(function(id){
    var e=document.getElementById(id); if(e) e.style.display=on?'':'none';
  });
  var wp=document.getElementById('worldPick'); if(wp) wp.style.display=on?'none':'';
  var lv=document.getElementById('listView'), mv=document.getElementById('mapView');
  if(!on){ document.getElementById('spots').classList.remove('map-mode'); if(lv)lv.style.display='none'; if(mv)mv.style.display='none'; }
  else { setView('list'); }
  var w=spotWorld?worldOf(spotWorld):null;
  var top=document.getElementById('spotsTop');
  if(top){
    const sample=w&&activeSport?exploreSpots('all',{world:w.id,country:spotCountry||null,search:'',favorite:false})[0]:null;
    const photo=sample&&spotPhotoUrl(sample.id,720)||w&&WORLD_PHOTOS[w.id].src||'assets/photos/hero.jpg';
    top.style.setProperty('--region-photo',`url("${photo}")`);
    /* Choix de la destination après une activité : l’en-tête prend le décor de l’activité. */
    const act=!on&&activeSport&&window.OceanTransition?.FX[activeSport]?activeSport:'';
    top.dataset.act=act;if(act)top.style.setProperty('--act-scene',`url("assets/transitions/${act}.webp?v=5")`);
  }
  var ttl=document.getElementById('spotsTitle'), sub=document.getElementById('spotsSub');
  if(ttl) ttl.textContent = spotCountry||w?.lab || (spotWorld==='all'?'Trouve ton spot.':'Le monde est à toi.');
  if(ttl&&!on)ttl.innerHTML='Le monde<br> <span>est à toi.</span>';
  if(sub) sub.textContent = on
    ? (spotCountry?(countryCount(spotCountry)>1?`${countryCount(spotCountry)} spots à explorer dans ce pays`:'Un spot à explorer dans ce pays'):w? `${worldCount(w.id)} spots à explorer` : `${exploreSpots('all',{world:'all',country:null,search:'',favorite:false}).length} spots, partout dans le monde`)
    : 'Choisis un horizon. Prépare ta session. Vis ton aventure.';
}
function renderSpots(filter=currentFilter,keep){
  currentFilter=filter;
  let list=exploreSpots(filter);
  /* « Près de moi » : distance seule. Sinon, pertinence (spot-rank-model.js) : ton niveau, la saison du mois, la
     proximité si ta position est déjà connue, puis la photo. Aucun appel réseau, aucune demande de position. */
  if(nearMode&&userPos)list=list.slice().sort((a,b)=>(spotDist(a)??9e9)-(spotDist(b)??9e9));
  else if(typeof SpotRank!=='undefined')list=SpotRank.rank(list,spotRankCtx());
  /* Interface v2 : en-tête, filtres, nombre de résultats et lignes de la liste d’Explorer (explore-list.js).
     keep : rien ne bouge sous le doigt (cœur touché depuis une fiche, retour de l’historique). */
  window.OceanExploreList?.render(list,{keep:!!keep});
  const home=(nearMode&&userPos)?SPOTS.slice().sort((a,b)=>(spotDist(a)??9e9)-(spotDist(b)??9e9)).slice(0,3):SPOTS.slice(0,3);
  document.getElementById('homeSpots').innerHTML=home.map(spotCard).join('');
  watchConditionCards();
}
/* Filtres combinables : chaque puce (niveau, « En saison », « Nouveautés ») s’ajoute aux autres ; « Tous » efface tout.
   only=true impose ce seul filtre (« Voir les nouveautés »). Le menu de la planète lit et écrit le même currentFilter. */
function filterSpots(el,f,only){
  window.OceanNavigation?.begin();
  const next=typeof SpotRank==='undefined'?f:only?SpotRank.normFilter(f):SpotRank.toggleFilter(currentFilter,f);
  currentFilter=next;syncFilterChips();renderSpots(next);
  if(document.getElementById('mapView')?.style.display!=='none')renderMap(true);
}
function syncFilterChips(){
  const has=part=>typeof SpotRank!=='undefined'?SpotRank.hasPart(currentFilter,part):currentFilter===part;
  document.querySelectorAll('#filters [data-f]').forEach(el=>{const on=has(el.dataset.f);el.classList.toggle('active',on);el.setAttribute('aria-pressed',String(on));});
}
/* Contexte du classement partagé (spot-rank-model.js) : sport, niveau enregistré, mois, saisons et éclat des photos déjà
   chargés par l’accueil, position seulement si elle est déjà connue. Les favoris ne comptent pas ici : un cœur touché
   ne déplace pas la ligne sous le doigt. La jauge de danger est mise en cache par spot. */
const RANK_GAUGE=new Map();
function spotRankCtx(){
  const pos=userPos&&Number.isFinite(userPos.lat)?{lat:userPos.lat,lon:userPos.lon}:null;
  return {sport:activeSport||'all',strict:false,level:(typeof chosenLevel!=='undefined'&&chosenLevel)||null,month:new Date().getMonth(),
    seasons:window.OCEAN_SEASONS||null,photo:window.OCEAN_PHOTO_SCORES||null,pos,coords:s=>COORDS[s.id]||s.coords,
    gauge:s=>{if(!RANK_GAUGE.has(s.id))RANK_GAUGE.set(s.id,dangerGauge(s).n);return RANK_GAUGE.get(s.id);}};
}
/* Traits d'union, tirets et apostrophes comptent comme des espaces, des deux côtés : « saint gilles » trouve « Saint-Gilles-Croix-de-Vie ». */
function searchable(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-\u2010-\u2015\x27\u2019\u2018\x60\u00b4]+/g,' ').replace(/\s+/g,' ').trim();}
function clearSpotSearch(){const i=document.getElementById('spotSearch');if(i){i.value='';i.focus();}searchSpots('');}
/* Garde la recherche et la destination, retire seulement le filtre d'activité. */
function exploreAllActivities(){window.OceanNavigation?.begin();activeSport=null;chosenSport='all';renderSportFilters();renderWorlds();syncWorldUI();searchSpots(currentSearch);saveState();}
function searchSpots(q){currentSearch=(q||'').toLowerCase().trim();renderSpots();if(document.getElementById('mapView').style.display!=='none')renderMap(true);}
function toggleFav(id,ev){if(ev)ev.stopPropagation();
  if(favs.has(id))favs.delete(id);else favs.add(id);
  /* La liste garde sa longueur (avant, un cœur touché repliait la liste à la première page). */
  /* Le cœur touché répond tout de suite ; la liste et la carte se redessinent à l'image suivante (sous charge, le rendu
     synchrone retardait le cœur de la fiche d'environ 250 ms). */
  const df=document.getElementById('dFav');if(df&&currentSpot===id){df.innerHTML=favs.has(id)?FAV_ON:FAV_OFF;df.classList.toggle('on',favs.has(id));}
  saveState();
  toast(favs.has(id)?'Ajouté à tes favoris ❤️':'Retiré des favoris');
  const redraw=()=>{renderSpots(currentFilter,true);renderMap(true);};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>setTimeout(redraw,0));else setTimeout(redraw,0);
}
/* ---- map ---- */
function syncViewBtn(v){
  var b=document.getElementById('vtToggle'); if(!b)return;
  var onMap = (v==='map');
  b.innerHTML = onMap ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3.5 6.2v13.3L9 17.3l6 2.2 5.5-2.2V4L15 6.2z"/><path d="M9 4v13.3M15 6.2v13.3"/></svg>';
  b.setAttribute('aria-label', onMap ? 'Afficher la liste' : 'Afficher la carte');
  b.setAttribute('title', onMap ? 'Liste' : 'Carte');
  b.classList.toggle('on', onMap);
}
/* Bas de la page « Le coin » : « Le guide de l’Inde » ouvre la page du pays (cultures-boot.js, data-cult-open). Le nom du
   pays et son article viennent d’OceanCultures.guideLink, dans la langue de l’interface (« Guide to India »). */
/* Lieu de la fiche (bouton vers la page du pays, libellé lu) et carte « Le guide de … » du bas de « Le coin ». Repeint aussi quand le guide des pays
   est prêt, pour une fiche restaurée avant son chargement (relance du WebView, revue du 2 déc. 2026). */
function paintSpotLoc(s,_cty){
  document.getElementById('dLoc').innerHTML=_cty?'<button type="button" class="loc-link" data-cult-open="'+esc(_cty)+'" data-cult-from="fiche">'+uic('pin')+' <span>'+esc(s.loc)+'</span>'+(window.OceanCultures&&OceanCultures.guideLink?'<span class="sr-only" translate="no" data-no-i18n>, '+esc(OceanCultures.guideLink(_cty))+'</span>':'')+'</button>':uic('pin')+' '+esc(s.loc);
  renderCountryGuideLink(_cty);
}
addEventListener('ob-cultures-ready',function(){var s=currentSpot&&SPOTS.find(function(x){return x.id===currentSpot;});if(!s||!document.getElementById('dLoc'))return;paintSpotLoc(s,!s.custom&&typeof s.country==='string'&&s.country.trim()?s.country.trim():'');});
function renderCountryGuideLink(country){
  const page=document.querySelector('#detail .dcat[data-cat="infos"]');if(!page)return;
  let a=document.getElementById('dCountryGuide');
  if(!country||!window.OceanCultures||typeof OceanCultures.guideLink!=='function'){if(a)a.hidden=true;return;}
  if(!a){a=document.createElement('button');a.type='button';a.id='dCountryGuide';a.className='cg-link';a.dataset.cultFrom='fiche-coin';}
  if(a.parentNode!==page||a.nextElementSibling)page.append(a);
  a.dataset.cultOpen=country;a.hidden=false;
  /* Carte du guide (maquette « le coin », 29 nov.) : la photo d'un autre spot du pays, sinon celle du spot ; sans photo, le globe. */
  var other=SPOTS.find(function(x){return x.id!==currentSpot&&x.country===country&&spotPhotoUrl(x.id,480);});
  var ph=spotPhotoUrl(other?other.id:currentSpot,480);
  a.innerHTML=(ph?'<img class="cg-link-img" src="'+esc(ph)+'" alt="" width="224" height="168" loading="lazy" decoding="async" draggable="false">':'')+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="cg-link-globe'+(ph?' cg-link-globe-off':'')+'"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 3 4 5.9 4 9s-1.4 6-4 9c-2.6-3-4-5.9-4-9s1.4-6 4-9z"/></svg><span><b translate="no" data-no-i18n>'+esc(OceanCultures.guideLink(country))+'</b><small>Culture, sports et spots du pays</small></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
}
/* Trois vues dans Explorer : Liste, Carte et Pays (guide des pays, 29 nov. 2026 : #countryView, rempli par cultures.js). */
function setView(v){
  if(v!=='map'&&v!=='countries')v='list';
  const cv=document.getElementById('countryView');
  document.getElementById('spots').classList.toggle('map-mode',v==='map'&&!!spotWorld);
  document.getElementById('spots').classList.toggle('countries-mode',v==='countries'&&!!spotWorld);
  if(!spotWorld){document.getElementById('listView').style.display='none';document.getElementById('mapView').style.display='none';if(cv)cv.style.display='none';return;}
  syncViewBtn(v);
  if(v!=='map'&&typeof setMapFull==='function')setMapFull(false);
  const list=document.getElementById('listView'),map=document.getElementById('mapView');
  document.getElementById('vtList').classList.toggle('active',v==='list');
  document.getElementById('vtMap').classList.toggle('active',v==='map');
  list.style.display=v==='list'?'':'none';map.style.display=v==='map'?'':'none';
  if(cv){cv.style.display=v==='countries'?'':'none';
    if(v==='countries'&&window.OceanCultures)OceanCultures.ensure().then(x=>x.renderCountries(cv)).catch(()=>{cv.innerHTML='<p class="cty-off">La liste des pays n’a pas pu s’ouvrir. Vérifie ta connexion puis réessaie.</p>';});}
  if(v==='map'){mScale=1;mX=0;mY=0;renderMap(true);
    /* on recadre a CHAQUE ouverture, pas seulement a la premiere :
       sinon on retombe sur la vue calculee quand le conteneur n'avait
       pas encore sa taille. centerOnUser(), appele apres, reste prioritaire. */
    setTimeout(fitMapToSpots,60);}
  window.OceanExploreList?.view(v);
}
/* ---- zoom / pan controller ---- */
let mScale=1,mX=0,mY=0,mDragged=false,mPrevDist=0;const mPtrs=new Map();
function applyMap(){const c=document.getElementById('mapCanvas');if(!c)return;const W=c.clientWidth||1,H=c.clientHeight||1;
  mScale=Math.max(1,Math.min(4,mScale));
  mX=Math.max(W*(1-mScale),Math.min(0,mX));mY=Math.max(H*(1-mScale),Math.min(0,mY));
  c.style.transform=`translate(${mX}px,${mY}px) scale(${mScale})`;declutterPins();}
function mapZoomAt(f,cx,cy){const ns=Math.max(1,Math.min(4,mScale*f)),k=ns/mScale;mX=cx-(cx-mX)*k;mY=cy-(cy-mY)*k;mScale=ns;applyMap();}
function zoomBtn(d){const el=document.getElementById('spotMap');if(!el)return;const r=el.getBoundingClientRect();mapZoomAt(d>0?1.4:1/1.4,r.width/2,r.height/2);}
function zoomReset(){mScale=1;mX=0;mY=0;applyMap();}
function setupMapZoom(){const el=document.getElementById('spotMap');if(!el||el._zoomSet)return;el._zoomSet=true;
  const pos=e=>{const r=el.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};};
  el.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e);mapZoomAt(e.deltaY<0?1.12:1/1.12,p.x,p.y);},{passive:false});
  el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);mPtrs.set(e.pointerId,pos(e));mDragged=false;mPrevDist=0;el.classList.add('grabbing');});
  el.addEventListener('pointermove',e=>{if(!mPtrs.has(e.pointerId))return;const prev=mPtrs.get(e.pointerId),cur=pos(e);mPtrs.set(e.pointerId,cur);
    if(mPtrs.size===1){const dx=cur.x-prev.x,dy=cur.y-prev.y;if(Math.abs(dx)+Math.abs(dy)>3)mDragged=true;mX+=dx;mY+=dy;applyMap();}
    else if(mPtrs.size>=2){const p=[...mPtrs.values()];const d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);const mid={x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2};if(mPrevDist)mapZoomAt(d/mPrevDist,mid.x,mid.y);mPrevDist=d;mDragged=true;}});
  const up=e=>{mPtrs.delete(e.pointerId);if(mPtrs.size<2)mPrevDist=0;if(mPtrs.size===0)el.classList.remove('grabbing');};
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);
  el.addEventListener('click',e=>{if(mDragged){e.stopPropagation();e.preventDefault();mDragged=false;}},true);
}
function pineSVG(){return '<svg width="22" height="38" viewBox="0 0 22 38"><rect x="10" y="16" width="2" height="22" fill="#7a5230"/><g fill="#2f8a4a"><ellipse cx="11" cy="14" rx="10" ry="6.5"/><ellipse cx="11" cy="7.5" rx="6.5" ry="5.5"/></g><ellipse cx="8" cy="12" rx="3" ry="2" fill="#46ad62" opacity=".7"/></svg>';}
function treeSVG(){return '<svg width="20" height="20" viewBox="0 0 20 20"><rect x="9" y="14" width="2" height="6" fill="#6b4a2a"/><path d="M10 1 l8 13 -16 0Z" fill="#3f8f4e"/><path d="M10 5 l5 9 -10 0Z" fill="#347a42"/></svg>';}
function citySVG(){return '<svg width="32" height="20" viewBox="0 0 32 20"><g fill="#e7dccd"><rect x="3" y="12" width="8" height="7"/><rect x="21" y="12" width="8" height="7"/></g><g fill="#bf6f3e"><path d="M2 12 l5 -4 5 4Z"/><path d="M20 12 l5 -4 5 4Z"/></g><rect x="13" y="8" width="6" height="11" fill="#d3d8dc"/><path d="M13 8 l3 -6 3 6Z" fill="#8a8f95"/><rect x="15.4" y="3" width="1.2" height="3" fill="#8a8f95"/><g fill="#8a7e6e"><rect x="5" y="14" width="1.6" height="2.6"/><rect x="8" y="14" width="1.6" height="2.6"/><rect x="23" y="14" width="1.6" height="2.6"/><rect x="26" y="14" width="1.6" height="2.6"/></g></svg>';}
function declutterPins(){const c=document.getElementById('mapCanvas');if(!c)return;const W=c.clientWidth,H=c.clientHeight;
  const pins=[...c.querySelectorAll('.pin')];pins.sort((a,b)=>(+b.dataset.sc)-(+a.dataset.sc));
  const shown=[],min=44;
  pins.forEach(p=>{const sx=mX+(+p.dataset.x/100*W)*mScale,sy=mY+(+p.dataset.y/100*H)*mScale;
    const lbl=p.querySelector('.lbl');
    let ok=true;for(const s of shown){if(Math.hypot(sx-s.x,sy-s.y)<min){ok=false;break;}}
    if(lbl)lbl.style.visibility=ok?'':'hidden';
    if(ok)shown.push({x:sx,y:sy});});}
let leafMap=null,leafMarkers=null;
var mapFull=false;
function mapFullIcon(on){
  return on
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
}
function setMapFull(on,fromPop){
  var wrap=document.getElementById('spotMapWrap'); if(!wrap)return;
  if(on===mapFull)return;
  /* Sortie du plein écran par le bouton : on revient à l’entrée précédente au lieu d’en empiler une nouvelle
     (sinon « Retour » ramenait en plein écran, en boucle). */
  if(!on&&!fromPop&&history.state?.route?.mapFull&&history.state.index>0){history.back();return;}
  if(!fromPop)window.OceanNavigation?.begin();
  mapFull=on;
  wrap.classList.toggle('full',on);
  document.body.classList.toggle('mapfull',on);
  var btn=document.getElementById('mapFsBtn');
  if(btn){btn.innerHTML=mapFullIcon(on);
    btn.setAttribute('aria-label',on?'Quitter le plein écran':'Carte en plein écran');
    btn.setAttribute('title',on?'Quitter le plein écran':'Plein écran');}
  var bar=document.getElementById('mapBar');
  if(bar&&on){
    var w=(typeof worldOf==='function')?worldOf(spotWorld):null;
    var nb=window.OceanMap?window.OceanMap.count():0;
    bar.innerHTML='<b>'+(w?w.lab:'Tous les spots')+'</b><span>'+(nb>1?`${nb} spots`:`${nb} spot`)+'</span>'
                + '<button type="button" onclick="setMapFull(false)">Fermer</button>';
  }
  /* Leaflet cadre sur la taille du conteneur au moment de l'appel : on le
     previent tout de suite, puis une seconde fois APRES la transition, sinon la
     premiere passe tombe pendant l'animation et le zoom reste faux. */
  setTimeout(fitMapToSpots,30);
  setTimeout(fitMapToSpots,340);
  /* le bouton retour du telephone doit fermer le plein ecran, pas quitter l'appli */
  try{
    if(!window.OceanNavigation){
      if(on) history.pushState({mapFull:1},'');
      else if(!fromPop&&history.state&&history.state.mapFull) history.back();
    }
  }catch(e){}
}
function toggleMapFull(){ setMapFull(!mapFull); }
window.addEventListener('popstate',function(){ if(mapFull)setMapFull(false,true); });
window.addEventListener('keydown',function(e){ if(e.key==='Escape'&&mapFull)setMapFull(false); });
/* La carte se redimensionne ; elle ne se recadre que si la sélection de spots a changé. */
function fitMapToSpots(){window.OceanMap?.fit();}
function renderMap(refresh){window.OceanMap?.render(refresh);}
/* Photograph paths and credits come from the canonical 280 spot records. */
function spotPhotoUrl(id,w){
  const photo=window.OceanPhotos?.lead(id,activeSport)||window.SPOT_PHOTOS?.[id]||SPOTS.find(s=>s.id===id)?.photo;
  return photo?(w<=480&&photo.thumb?photo.thumb:photo.src):null;
}
/* Spot sans photo : le Poulpy de l'activité, jamais une image vide. Les personnages sont détourés : poulpy-adulte.css
   les montre entiers (contain) sur un fond calme, quel que soit le cadre. */
function spotIllustration(id,act){
  const s=SPOTS.find(x=>x.id===id),a=act||(s?spotSports(s)[0]:'');
  const file=/plongee|snorkeling/.test(a)?'plongeur':/paddle|kayak/.test(a)?'paddle':/kitesurf|windsurf/.test(a)?'kitesurfeur':/surf|bodyboard/.test(a)?'surfeur':'voyageur';
  return 'assets/poulpy/adulte/'+file+'.webp';
}
/* Laisse le navigateur choisir entre la miniature et la grande photo. */
function spotPhotoSrcset(id){
  const photo=window.OceanPhotos?.lead(id,activeSport)||window.SPOT_PHOTOS?.[id];
  if(!photo||!photo.thumb||!photo.src)return '';
  const e=v=>String(v).replace(/"/g,'&quot;');
  return ' srcset="'+e(photo.thumb)+' 640w, '+e(photo.src)+' '+(photo.width||1280)+'w"';
}
function spotPhotoCredit(id){
  const photo=window.OceanPhotos?.lead(id,activeSport)||window.SPOT_PHOTOS?.[id]||SPOTS.find(s=>s.id===id)?.photo;
  if(photo&&(photo.ai||photo.label==='Illustration'))return 'Illustration, ce n’est pas une photo du lieu';
  return photo?photo.author+', '+photo.license+', Wikimedia Commons':'';
}
/* Numéro d'urgence selon le champ « country » du spot, par égalité exacte sur le nom normalisé
   (minuscules, sans accents, tirets à la place des espaces) : ni sous-chaîne, ni lecture de « loc ».
   `s` est un spot ou un nom de pays. La table vient de data/sources/urgences.json (une source citée par
   numéro) : pas de bouton d'appel sans numéro sourcé, ni quand les sources officielles se contredisent
   (Maroc, Égypte, Nicaragua…). La ligne sous le numéro suit un vocabulaire fermé, pour la traduction ;
   les sigles et les numéros (CROSS, NSRI, VHF 16) passent tels quels. `checked` : date de vérification
   du numéro affiché (bouton ou ligne), null quand aucun numéro n'est donné. */
function countryEmergency(s){
  var raw=typeof s==='string'?s:(s&&s.country);
  var key=typeof raw==='string'?raw.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,'-'):'';
  var row=key&&Object.prototype.hasOwnProperty.call(EMERGENCY_BY_COUNTRY,key)?EMERGENCY_BY_COUNTRY[key]:null;
  var call=row&&row[0]||null,n=row&&row[2];
  var sea=!row?null
    :row[1]==='mer16'?`Secours en mer : ${n} (ou VHF 16)`
    :row[1]==='mer'?`Secours en mer : ${n}`
    :row[1]==='garde'?`Garde-côtes : ${n}`
    :row[1]==='urgences'?`Urgences : ${n}`
    :row[1]==='ambulance'?`Ambulance : ${n}`
    :row[1]==='conflit'?'Les sources officielles se contredisent : demande le numéro sur place.'
    :null;
  /* Autres numéros sourcés écrits à côté du bouton (police, ambulance, autre numéro général), un par ligne. */
  var more=(call&&row&&row[4]||[]).map(function(x){
    return x[0]==='police'?`Police : ${x[1]}`:x[0]==='ambulance'?`Ambulance : ${x[1]}`:x[0]==='aussi'?`Aussi : ${x[1]}`:null;
  }).filter(Boolean);
  return {emergency:call||'À confirmer',sea:sea||'Repère le numéro des secours locaux avant ta sortie.',call:call,more:more,checked:row&&(call||n)?row[3]:null};
}
/*EMERGENCY*/
/* Généré par scripts/build-emergency.cjs depuis data/sources/urgences.json : ne pas modifier à la main.
   nom normalisé -> [bouton, type de ligne, valeur de la ligne, vérifié le, autres numéros] */
var EMERGENCY_BY_COUNTRY={
 "afrique-du-sud":["112","mer","NSRI 087 094 9774","2026-10-20"],
 "allemagne":["112","mer16","+49 421 536 870","2026-10-20"],
 "angola":[null,"conflit",null,"2026-10-20"],
 "argentine":[null,null,null,"2026-10-20"],
 "aruba":["911","garde","913","2026-10-20"],
 "australie":["000","mer","1800 641 792","2026-10-20"],
 "autriche":["112","ambulance","144","2026-10-20"],
 "bahamas":["911",null,null,"2026-10-20"],
 "barbade":["511",null,null,"2026-10-20"],
 "belize":["911",null,null,"2026-10-20"],
 "bonaire":[null,"garde","913","2026-10-20"],
 "bresil":["192",null,null,"2026-10-20"],
 "cambodge":["119",null,null,"2026-10-20"],
 "canada":["911","garde","VHF 16","2026-10-20"],
 "cap-vert":["130",null,null,"2026-10-20"],
 "chili":["131",null,null,"2026-10-20"],
 "chine":["120","mer","12395","2026-10-20"],
 "chypre":["112","mer","1441","2026-10-20"],
 "colombie":["123",null,null,"2026-10-20"],
 "coree-du-sud":["119","mer","119","2026-10-20"],
 "costa-rica":["911",null,null,"2026-10-20"],
 "croatie":["112","mer16","195","2026-10-20"],
 "cuba":["104",null,null,"2026-10-20"],
 "curacao":["912","garde","913","2026-10-20",[["police","911"]]],
 "danemark":["112","mer","112","2026-10-20"],
 "djibouti":[null,"ambulance","21 35 09 62 / 21 35 27 12","2026-11-04"],
 "dominique":["999",null,null,"2026-10-20"],
 "egypte":[null,"conflit",null,"2026-10-20"],
 "emirats-arabes-unis":["999","ambulance","998","2026-10-20"],
 "equateur":["911",null,null,"2026-10-20"],
 "espagne":["112",null,null,"2026-10-20"],
 "etats-unis":["911","mer16","911","2026-10-20"],
 "fidji":["911",null,null,"2026-10-20"],
 "finlande":["112",null,null,"2026-10-20"],
 "france":["112","mer16","196","2026-10-20"],
 "gambie":[null,null,null,"2026-11-04"],
 "ghana":["112","garde","112","2026-10-20"],
 "grece":["112",null,null,"2026-10-20"],
 "grenade":["911",null,null,"2026-10-20"],
 "guadeloupe":["112","mer16","196","2026-10-20"],
 "guatemala":["122",null,null,"2026-10-20"],
 "honduras":["911",null,null,"2026-10-20"],
 "hong-kong":["999","mer","2233 7999","2026-10-20"],
 "hongrie":["112",null,null,"2026-10-20"],
 "iles-caimans":["911","mer","911","2026-10-20"],
 "iles-cook":["999",null,null,"2026-10-20"],
 "iles-salomon":["111","mer","977","2026-10-20"],
 "iles-turques-et-caiques":["911",null,null,"2026-10-20"],
 "iles-vierges-britanniques":[null,"mer","VISAR 767","2026-10-20"],
 "iles-vierges-des-etats-unis":["911",null,null,"2026-10-20"],
 "inde":["112",null,null,"2026-10-20"],
 "indonesie":["115","mer","Basarnas 115","2026-10-20"],
 "irlande":["112","mer16","112","2026-10-20",[["aussi","999"]]],
 "islande":["112",null,null,"2026-10-20"],
 "israel":["101",null,null,"2026-10-20"],
 "italie":["112","garde","1530","2026-10-20"],
 "jamaique":["110",null,null,"2026-10-20",[["police","119"]]],
 "japon":["119","garde","118","2026-10-20"],
 "jordanie":["911",null,null,"2026-10-20"],
 "kenya":["999",null,null,"2026-10-20"],
 "la-reunion":["112","mer16","196","2026-10-20"],
 "liberia":[null,"conflit",null,"2026-10-20"],
 "macedoine-du-nord":["194",null,null,"2026-10-20",[["police","192"]]],
 "madagascar":["117",null,null,"2026-10-20"],
 "malaisie":["999","mer","999","2026-10-20"],
 "malawi":["998",null,null,"2026-10-20"],
 "maldives":["102","garde","191","2026-10-20"],
 "malte":["112",null,null,"2026-10-20"],
 "maroc":[null,"conflit",null,"2026-10-20"],
 "martinique":["15","mer16","196","2026-10-20"],
 "maurice":["999","garde","177","2026-10-20"],
 "mayotte":["15",null,null,"2026-10-20"],
 "mexique":["911",null,null,"2026-10-20"],
 "micronesie":["911",null,null,"2026-10-20"],
 "montenegro":["112","mer16","129","2026-10-20"],
 "mozambique":["112",null,null,"2026-10-20"],
 "namibie":["10111",null,null,"2026-10-20",[["ambulance","10177"]]],
 "nicaragua":[null,"conflit",null,"2026-10-20"],
 "norvege":["112","mer16","112","2026-10-20"],
 "nouvelle-caledonie":["15","mer16","16","2026-10-20"],
 "nouvelle-zelande":["111","mer16","111","2026-10-20"],
 "oman":["9999",null,null,"2026-10-20"],
 "palaos":["911",null,null,"2026-10-20"],
 "panama":["911",null,null,"2026-10-20"],
 "papouasie-nouvelle-guinee":["111",null,null,"2026-10-20"],
 "pays-bas":["112","mer16","112","2026-10-20"],
 "perou":["106",null,null,"2026-10-20",[["police","105"]]],
 "philippines":["911","garde","(02) 8527-3877","2026-10-20"],
 "pologne":["112","ambulance","999","2026-10-20"],
 "polynesie-francaise":["15",null,null,"2026-10-20"],
 "porto-rico":["911",null,null,"2026-10-20"],
 "portugal":["112","mer16","+351 214 401 919","2026-10-20"],
 "republique-dominicaine":["911",null,null,"2026-10-20"],
 "royaume-uni":["999","mer16","999","2026-10-20"],
 "saint-barthelemy":["112","ambulance","15","2026-11-04",[["police","17"]]],
 "saint-martin":["112","mer16","196","2026-10-20"],
 "saint-vincent-et-les-grenadines":["999","garde","999","2026-10-20"],
 "sainte-lucie":["911",null,null,"2026-10-20"],
 "salvador":["911",null,null,"2026-10-20"],
 "samoa":["911",null,null,"2026-10-20"],
 "senegal":["15",null,null,"2026-10-20"],
 "seychelles":["999",null,null,"2026-10-20"],
 "sierra-leone":[null,"conflit",null,"2026-10-20"],
 "slovenie":["112",null,null,"2026-10-20"],
 "sri-lanka":["1990",null,null,"2026-10-20"],
 "suede":["112","mer16","112","2026-10-20"],
 "suisse":["112","ambulance","144","2026-10-20"],
 "taiwan":["119","garde","118","2026-10-20"],
 "tanzanie":["112",null,null,"2026-10-20"],
 "thailande":["1669",null,null,"2026-10-20",[["police","191"]]],
 "tonga":["911",null,null,"2026-10-20"],
 "tunisie":["190",null,null,"2026-10-20"],
 "turquie":["112",null,null,"2026-10-20"],
 "uruguay":["911",null,null,"2026-10-20"],
 "vanuatu":["115",null,null,"2026-10-20"],
 "venezuela":["911",null,null,"2026-10-20"],
 "vietnam":["115","mer","112","2026-10-20"],
 "wallis-et-futuna":["112","ambulance","15","2026-11-04",[["police","17"]]]
};
/*/EMERGENCY*/
// Phrases entières pour la traduction (« J'ai » + verbe se traduirait mot à mot).
var SPORT_DID={surf:"J'ai surfé ici",bodyboard:"J'ai ridé ici",baignade:"J'ai nagé ici",paddle:"J'ai pagayé ici",kayak:"J'ai pagayé ici",snorkeling:"J'ai fait du snorkeling ici",plongee:"J'ai plongé ici",kitesurf:"J'ai kité ici",windsurf:"J'ai navigué ici"};
var SPORT_VERB={surf:'surfé',bodyboard:'ridé',baignade:'nagé',paddle:'pagayé',kayak:'pagayé',snorkeling:'fait du snorkeling',plongee:'plongé',kitesurf:'kité',windsurf:'navigué'};

/* ================= FAUNE & FLORE ================= */
var BIOZONE={"manche_bzh":{"l":"Manche, mer du Nord & Bretagne","s":"Eaux fraîches à fort marnage, fonds de sable et de roche couverts d'algues.","sp":[["Bar européen","Dicentrarchus labrax","p","","Chasse dans l'écume et les courants de marée : les surfeurs le croisent souvent au lever du jour."],["Lieu jaune","Pollachius pollachius","p","","Poisson de roche curieux, fréquent autour des épaves et des tombants bretons."],["Vieille commune","Labrus bergylta","p","","Grosse labre colorée des champs de laminaires, chacune tient un territoire."],["Phoque veau-marin","Phoca vitulina","m","*","Colonies en baie de Somme et dans les Sept-Îles ; à observer de loin, sans l'approcher."],["Grand dauphin","Tursiops truncatus","m","*","Groupes sédentaires en Normandie et autour des Glénan."],["Araignée de mer","Maja squinado","i","","Migre vers la côte au printemps pour muer ; emblème des casiers bretons."],["Méduse boussole","Chrysaora hysoscella","i","!","Reconnaissable à ses 16 rayons bruns : urticante, on ne la touche pas."],["Laminaire digitée","Laminaria digitata","a","","Forme les forêts sous-marines découvertes aux grandes marées."],["Fucus vésiculeux","Fucus vesiculosus","a","","L'algue à vésicules qui craque sous le pied sur les rochers de l'estran."]]},"atl_iber":{"l":"Golfe de Gascogne & côtes ibériques","s":"Océan ouvert et remontées d'eau froide riches en plancton : beaucoup de vie au large.","sp":[["Bar européen","Dicentrarchus labrax","p","","Suit les bancs de sable et les baïnes, là où la vague brasse la nourriture."],["Sardine","Sardina pilchardus","p","","Les bancs argentés attirent dauphins, thons et oiseaux plongeurs."],["Maigre","Argyrosomus regius","p","","Grand poisson des estuaires landais, capable de grogner avec sa vessie natatoire."],["Dauphin commun","Delphinus delphis","m","*","Le plus fréquent du golfe ; on le voit chasser en groupes serrés."],["Poisson-lune","Mola mola","p","","Vient se chauffer à plat en surface les jours calmes : impressionnant mais inoffensif."],["Vive","Echiichthys vipera","p","!","Enfouie dans le sable, son épine dorsale est très douloureuse : traîne les pieds en entrant."],["Physalie","Physalia physalis","i","!","La « galère portugaise » arrive avec le vent d'ouest : brûlure sévère, ne jamais toucher."],["Oyat","Ammophila arenaria","a","*","L'herbe des dunes qui fixe le sable : marcher dessus détruit la dune."]]},"medit":{"l":"Méditerranée","s":"Mer chaude et claire, pauvre en plancton mais riche en espèces, autour des herbiers.","sp":[["Mérou brun","Epinephelus marginatus","p","*","Sauvé par la protection depuis 1980 ; curieux, il vient souvent voir les plongeurs."],["Saupe","Sarpa salpa","p","","Bancs dorés qui broutent l'herbier de posidonie en plein jour."],["Girelle","Coris julis","p","","Change de sexe et de couleur en grandissant : les mâles sont bleu-orange."],["Rascasse rouge","Scorpaena scrofa","p","!","Immobile et parfaitement camouflée sur la roche : ses épines sont venimeuses."],["Tortue caouanne","Caretta caretta","r","*","Pond de plus en plus souvent sur les plages du nord-ouest méditerranéen."],["Poulpe commun","Octopus vulgaris","i","","Change de couleur et de texture en une seconde ; il bouche son trou avec des coquilles."],["Grande nacre","Pinna nobilis","i","*","Le plus grand coquillage de Méditerranée, décimé depuis 2016 par un parasite."],["Posidonie","Posidonia oceanica","a","*","Ce n'est pas une algue mais une plante à fleurs : ses herbiers abritent 25 % des espèces."]]},"macaro":{"l":"Canaries & Macaronésie","s":"Îles volcaniques en plein Atlantique : eaux tièdes et tombants noirs.","sp":[["Ange de mer","Squatina squatina","p","*","Requin plat en danger critique ailleurs, encore régulier sur les fonds sableux canariens."],["Mérou des Canaries","Mycteroperca fusca","p","","Endémique de Macaronésie, souvent posé à l'entrée des grottes."],["Poisson-perroquet","Sparisoma cretense","p","","Broute la roche et fabrique du sable en la digérant."],["Tortue caouanne","Caretta caretta","r","*","Les juvéniles traversent l'Atlantique et grandissent autour des îles."],["Raie pastenague","Taeniura grabata","p","!","Posée dans le sable ; son dard est défensif, on la contourne sans la survoler."],["Dauphin tacheté","Stenella frontalis","m","*","Groupes joueurs au large, souvent visibles depuis les spots exposés."],["Cystoseire","Gongolaria abies-marina","a","","Petites forêts brunes des zones battues, en fort déclin aux Canaries."]]},"atl_nord":{"l":"Atlantique nord froid","s":"Eau froide et très oxygénée : peu d'espèces, mais des forêts d'algues et de grands animaux.","sp":[["Phoque gris","Halichoerus grypus","m","*","Colonies bruyantes sur les îlots ; curieux, il suit parfois les surfeurs."],["Requin pèlerin","Cetorhinus maximus","p","*","Deuxième plus grand poisson du monde : il filtre le plancton, bouche grande ouverte."],["Macareux moine","Fratercula arctica","o","*","Niche en terrier sur les falaises d'avril à août."],["Lompe","Cyclopterus lumpus","p","","Se colle aux rochers par une ventouse ; le mâle garde les œufs."],["Orque","Orcinus orca","m","*","Populations résidentes en Norvège, qui suivent les bancs de harengs en hiver."],["Laminaire hyperboréenne","Laminaria hyperborea","a","","Bâtit de vraies forêts sous-marines, refuge de milliers de juvéniles."],["Anémone dahlia","Urticina felina","i","","Fixée dans les cuvettes, elle se couvre de graviers pour se camoufler."]]},"redsea":{"l":"Mer Rouge","s":"Mer chaude et très salée, bordée d'un récif corallien presque continu.","sp":[["Poisson-clown à trois bandes","Amphiprion bicinctus","p","","Endémique de mer Rouge, il vit dans une anémone qui ne le pique pas."],["Napoléon","Cheilinus undulatus","p","*","Peut dépasser 2 m ; espèce menacée, protégée en Égypte."],["Poisson-lion","Pterois volitans","p","!","Magnifique et immobile : ses rayons sont venimeux, on garde ses distances."],["Requin-baleine","Rhincodon typus","p","*","Filtreur inoffensif, de passage au printemps."],["Tortue verte","Chelonia mydas","r","*","Broute les herbiers ; ne jamais la toucher ni lui barrer la remontée."],["Murène géante","Gymnothorax javanicus","p","!","Bouche ouverte pour respirer, pas pour menacer — mais elle mord si on l'approche."],["Corail de feu","Millepora dichotoma","c","!","Ce n'est pas un vrai corail : le frôler provoque une brûlure durable."],["Acropore de table","Acropora spp.","c","*","Bâtisseur du récif, très sensible au réchauffement de l'eau."]]},"carib":{"l":"Caraïbes","s":"Eaux tièdes et transparentes : récifs, herbiers et mangroves imbriqués.","sp":[["Poisson-perroquet feu","Sparisoma viride","p","*","Un seul individu produit des centaines de kilos de sable blanc par an."],["Raie pastenague américaine","Hypanus americanus","p","!","Se pose dans le sable des lagons ; on entre en traînant les pieds."],["Tarpon","Megalops atlanticus","p","","Argenté et massif, il remonte respirer à la surface."],["Poisson-lion","Pterois volitans","p","!","Espèce invasive venue du Pacifique, chassée pour protéger le récif."],["Tortue imbriquée","Eretmochelys imbricata","r","*","Broute les éponges du récif ; en danger critique."],["Lambi","Lobatus gigas","i","*","Grand coquillage rose, surexploité et désormais réglementé."],["Corail corne d'élan","Acropora palmata","c","*","Bâtisseur des crêtes récifales, décimé depuis les années 1980."],["Herbier de thalassie","Thalassia testudinum","a","","Nurserie des juvéniles et garde-manger des tortues vertes."]]},"bresil":{"l":"Côtes du Brésil","s":"Longue façade tropicale : plages de sable, récifs bas et mangroves.","sp":[["Mérou géant","Epinephelus itajara","p","*","Peut atteindre 400 kg ; pêche interdite au Brésil depuis 2002."],["Poisson-chirurgien bleu","Acanthurus coeruleus","p","","Porte un scalpel articulé à la base de la queue."],["Tortue olivâtre","Lepidochelys olivacea","r","*","Pond en masse sur les plages du nord-est."],["Dauphin de Guyane","Sotalia guianensis","m","*","Petit dauphin côtier discret, sensible au dérangement."],["Baleine à bosse","Megaptera novaeangliae","m","*","Vient mettre bas d'août à novembre au large d'Abrolhos."],["Crabe violoniste","Leptuca spp.","i","","Le mâle agite une pince démesurée sur la vase des mangroves."],["Palétuvier rouge","Rhizophora mangle","a","*","Ses racines en arceaux servent de nurserie à tout le récif."]]},"pac_trop":{"l":"Pacifique tropical","s":"Îles volcaniques cernées de récifs frangeants, en pleine eau chaude.","sp":[["Tortue verte","Chelonia mydas","r","*","La honu hawaïenne se repose sur le sable : garder 3 m de distance est la règle."],["Poisson-cocher","Zanclus cornutus","p","","Museau long et nageoire en fouet, il picore le corail par deux."],["Baliste Picasso","Rhinecanthus rectangulus","p","","Poisson-emblème d'Hawaï (humuhumunukunukuāpuaʻa), il défend son coin de récif sur les platiers du Pacifique."],["Requin à pointes noires","Carcharhinus melanopterus","p","!","Timide et commun dans les lagons ; on sort calmement de l'eau s'il insiste."],["Raie manta","Mobula alfredi","p","*","Filtre le plancton ; ses taches ventrales identifient chaque individu."],["Phoque moine d'Hawaï","Neomonachus schauinslandi","m","*","Moins de 1 500 individus : l'approcher est interdit par la loi."],["Corail corne de cerf","Pocillopora spp.","c","*","Premier bâtisseur des récifs jeunes, très sensible au blanchissement."]]},"indo_pac":{"l":"Triangle de corail","s":"La zone la plus riche du monde : plus de 600 espèces de coraux à elle seule.","sp":[["Poisson-clown","Amphiprion ocellaris","p","","Toujours dans son anémone ; le plus gros du groupe devient femelle."],["Poisson-ange empereur","Pomacanthus imperator","p","","Le juvénile, bleu à spirales blanches, ne ressemble pas à l'adulte."],["Napoléon","Cheilinus undulatus","p","*","Espèce menacée par la pêche pour l'aquarium et la restauration."],["Requin de récif à pointes blanches","Triaenodon obesus","p","!","Se repose sous les patates de corail la journée ; inoffensif si on le laisse."],["Tortue imbriquée","Eretmochelys imbricata","r","*","Bec en bec d'aigle pour extraire les éponges du récif."],["Bénitier géant","Tridacna gigas","i","*","Jusqu'à 200 kg ; sa chair colorée abrite des algues symbiotiques."],["Nudibranche","Nembrotha spp.","i","","Limace de mer fluo : ses couleurs préviennent qu'elle est toxique."],["Acropore branchu","Acropora spp.","c","*","Construit la charpente du récif ; blanchit dès +1 °C prolongé."]]},"oc_indien":{"l":"Océan Indien occidental","s":"Atolls et lagons peu profonds, sur fond de sable corallien blanc.","sp":[["Raie manta océanique","Mobula birostris","p","*","Jusqu'à 7 m d'envergure ; se rassemble sur les stations de nettoyage."],["Requin-baleine","Rhincodon typus","p","*","Filtreur pacifique ; nager devant lui est interdit aux Maldives."],["Poisson-papillon","Chaetodon spp.","p","","Vit en couple fidèle, indicateur de la santé du récif."],["Tortue verte","Chelonia mydas","r","*","Vient brouter les herbiers du lagon à marée haute."],["Murène ruban","Rhinomuraena quaesita","p","","Naît mâle noir, devient bleu puis femelle jaune."],["Poisson-pierre","Synanceia verrucosa","p","!","Le poisson le plus venimeux du monde, invisible sur le fond : ne jamais poser le pied nu."],["Corail cerveau","Platygyra spp.","c","*","Colonies massives dont les sillons évoquent un cerveau."]]},"pac_est":{"l":"Pacifique est tropical","s":"Côtes chaudes bordées de mangroves, balayées par des remontées d'eau riche.","sp":[["Raie mobula","Mobula munkiana","p","*","Saute hors de l'eau en groupes de plusieurs centaines."],["Tortue olivâtre","Lepidochelys olivacea","r","*","Pontes massives (arribadas) sur quelques plages seulement."],["Requin-marteau halicorne","Sphyrna lewini","p","!","Se rassemble en bancs au large ; espèce en danger critique."],["Dauphin tacheté pantropical","Stenella attenuata","m","*","Suit les bancs de thons, souvent en groupes de plusieurs centaines."],["Baleine à bosse","Megaptera novaeangliae","m","*","Deux populations s'y croisent, l'une du nord, l'autre du sud."],["Crocodile américain","Crocodylus acutus","r","!","Présent dans certains estuaires : se renseigner localement avant de se baigner."],["Palétuvier","Rhizophora mangle","a","*","La mangrove filtre l'eau et sert de nurserie au récif voisin."]]},"galapagos":{"l":"Galápagos","s":"Trois courants s'y rencontrent : une faune unique au monde, très protégée.","sp":[["Iguane marin","Amblyrhynchus cristatus","r","*","Le seul lézard au monde qui broute des algues en plongée."],["Otarie des Galápagos","Zalophus wollebaeki","m","*","Joueuse sous l'eau ; les mâles territoriaux se tiennent à distance."],["Manchot des Galápagos","Spheniscus mendiculus","o","*","Le seul manchot vivant au nord de l'équateur."],["Requin-marteau halicorne","Sphyrna lewini","p","!","Bancs de plusieurs centaines à Darwin et Wolf."],["Tortue verte du Pacifique","Chelonia mydas agassizii","r","*","Se nourrit dans les baies peu profondes de l'archipel."],["Poisson-lune à tête de mouton","Mola alexandrini","p","","Remonte des eaux froides pour se faire nettoyer en surface."],["Cormoran aptère","Phalacrocorax harrisi","o","*","A perdu l'usage du vol : il chasse uniquement en plongée."]]},"humboldt":{"l":"Courant de Humboldt","s":"Une des mers les plus productives du globe : eau froide, vie foisonnante.","sp":[["Anchois du Pérou","Engraulis ringens","p","","Le poisson le plus pêché de la planète ; base de toute la chaîne."],["Otarie à crinière","Otaria flavescens","m","*","Colonies bruyantes sur les rochers ; les mâles pèsent 300 kg."],["Manchot de Humboldt","Spheniscus humboldti","o","*","Niche dans le guano des îles ; population en déclin."],["Dauphin obscur","Lagenorhynchus obscurus","m","*","Acrobate, il enchaîne les sauts en groupes serrés."],["Poisson-lune","Mola mola","p","","Attiré par les eaux riches en méduses."],["Chinchorro géant","Macrocystis pyrifera","a","*","Le kelp géant pousse jusqu'à 50 cm par jour et abrite tout l'écosystème."],["Loutre de mer du Chili","Lontra felina","m","*","Le « chungungo », plus petite loutre marine du monde, très menacée."]]},"benguela":{"l":"Afrique australe","s":"Remontées d'eau glacée du Benguela : forêts de kelp et gros prédateurs.","sp":[["Otarie à fourrure du Cap","Arctocephalus pusillus","m","*","Colonies de dizaines de milliers d'individus le long de la côte."],["Grand requin blanc","Carcharodon carcharias","p","!","Présent au large ; se renseigner sur les consignes locales et les shark spotters."],["Baleine franche australe","Eubalaena australis","m","*","Vient mettre bas près du bord de juin à novembre."],["Manchot du Cap","Spheniscus demersus","o","*","En danger : la population a chuté de plus de 95 % en un siècle."],["Dauphin commun à long bec","Delphinus capensis","m","*","Suit la « sardine run », l'une des plus grandes migrations du monde."],["Kelp du Cap","Ecklonia maxima","a","","Ses stipes flottants forment des forêts denses le long des côtes rocheuses."],["Homard du Cap","Jasus lalandii","i","","Vit dans le kelp ; sa pêche est strictement encadrée."]]},"cal_kelp":{"l":"Californie","s":"Eau froide et forêts de kelp géant, parmi les habitats les plus riches du Pacifique.","sp":[["Loutre de mer","Enhydra lutris","m","*","Casse les oursins sur son ventre ; sans elle, le kelp disparaît."],["Otarie de Californie","Zalophus californianus","m","*","Bruyante sur les pontons, très rapide sous l'eau."],["Garibaldi","Hypsypops rubicundus","p","*","Poisson orange vif, emblème marin de Californie et protégé."],["Grand requin blanc","Carcharodon carcharias","p","!","Les juvéniles fréquentent les eaux peu profondes en été."],["Baleine grise","Eschrichtius robustus","m","*","Passe deux fois par an le long de la côte lors de sa migration."],["Kelp géant","Macrocystis pyrifera","a","*","Peut dépasser 30 m et pousser 50 cm par jour."],["Oursin violet","Strongylocentrotus purpuratus","i","","En surnombre, il rase les forêts de kelp et crée des « déserts d'oursins »."]]},"aus_nz":{"l":"Australie & Nouvelle-Zélande","s":"Des récifs tropicaux au nord aux forêts d'algues tempérées au sud.","sp":[["Dragon de mer feuillu","Phycodurus eques","p","*","Endémique du sud australien ; camouflé en algue, c'est le mâle qui porte les œufs."],["Requin-baleine","Rhincodon typus","p","*","Rassemblement de mars à juillet à Ningaloo."],["Dauphin de Nouvelle-Zélande","Cephalorhynchus hectori","m","*","Le plus petit dauphin marin du monde, en danger."],["Requin bouledogue","Carcharhinus leucas","p","!","Remonte dans les estuaires troubles : on évite de s'y baigner à l'aube."],["Cuboméduse","Chironex fleckeri","i","!","Au nord tropical d'octobre à mai : combinaison anti-méduse obligatoire."],["Otarie à fourrure","Arctocephalus forsteri","m","*","Recolonise peu à peu les côtes néo-zélandaises."],["Kelp taureau","Durvillaea antarctica","a","","Lanières coriaces qui encaissent les houles les plus violentes."]]},"japon":{"l":"Japon","s":"Rencontre du courant chaud Kuroshio et du courant froid Oyashio.","sp":[["Sériole du Japon","Seriola quinqueradiata","p","","Prédateur rapide qui longe les caps et les pointes exposées."],["Tortue caouanne","Caretta caretta","r","*","Le Japon accueille les principales pontes du Pacifique nord."],["Dauphin d'Indo-Pacifique","Tursiops aduncus","m","*","Groupes résidents autour des îles du sud."],["Poisson-lune","Mola mola","p","","Le Kuroshio en amène régulièrement près des côtes."],["Crabe-araignée géant","Macrocheira kaempferi","i","","Jusqu'à 3,8 m d'envergure : le plus grand arthropode vivant."],["Wakamé","Undaria pinnatifida","a","","Algue cultivée depuis des siècles, devenue invasive ailleurs dans le monde."]]},"atl_sud":{"l":"Patagonie atlantique","s":"Plateau continental froid et venteux, riche en mammifères marins.","sp":[["Baleine franche australe","Eubalaena australis","m","*","Vient se reproduire dans le golfe Nuevo de juin à décembre."],["Orque","Orcinus orca","m","*","Célèbre pour s'échouer volontairement pour attraper les jeunes otaries."],["Manchot de Magellan","Spheniscus magellanicus","o","*","Colonies de plusieurs centaines de milliers de couples."],["Otarie à crinière","Otaria flavescens","m","*","Présente toute l'année sur les plages de galets."],["Dauphin de Commerson","Cephalorhynchus commersonii","m","*","Noir et blanc, il joue volontiers dans les vagues d'étrave."],["Kelp géant","Macrocystis pyrifera","a","*","Forme des forêts jusqu'au détroit de Magellan."]]},"lac_alpin":{"l":"Lac d'eau douce","s":"Eau douce, froide et claire : rien à voir avec la mer, une faune bien à elle.","sp":[["Omble chevalier","Salvelinus alpinus","p","*","Poisson des lacs profonds et froids, indicateur d'une eau de qualité."],["Perche commune","Perca fluviatilis","p","","Chasse en bandes près des pontons et des herbiers."],["Brochet","Esox lucius","p","","Embusqué dans les roselières, c'est le grand prédateur du lac."],["Corégone","Coregonus lavaretus","p","","La « féra » des lacs alpins, pêchée depuis toujours."],["Écrevisse à pattes blanches","Austropotamobius pallipes","i","*","Espèce protégée, très sensible à la pollution."],["Roseau commun","Phragmites australis","a","*","La roselière filtre l'eau et abrite les nichées : on ne la piétine pas."],["Characée","Chara spp.","a","","Tapis d'herbiers immergés qui signalent une eau pauvre en nutriments."]]},"cenote":{"l":"Cénote (eau douce souterraine)","s":"Puits calcaire alimenté par une rivière souterraine : eau douce, claire et fraîche.","sp":[["Tétra aveugle","Astyanax mexicanus","p","*","La forme cavernicole a perdu les yeux et la pigmentation."],["Poisson-chat des cénotes","Rhamdia guatemalensis","p","","Se repère aux barbillons dans l'obscurité totale."],["Crevette de cénote","Typhlatya spp.","i","*","Translucide et minuscule, endémique du Yucatán."],["Molly du Yucatán","Poecilia velifera","p","","Vit dans la couche d'eau douce, au-dessus de l'eau salée."],["Racines aériennes","Ficus spp.","a","","Descendent parfois de 20 m pour atteindre l'eau."]]},"riviere":{"l":"Fleuve (eau douce)","s":"Eau douce courante, avec des poissons migrateurs qui font l'aller-retour vers l'océan.","sp":[["Saumon quinnat","Oncorhynchus tshawytscha","p","*","Le plus grand saumon du Pacifique ; remonte le fleuve pour se reproduire."],["Esturgeon blanc","Acipenser transmontanus","p","*","Peut vivre plus de 100 ans et dépasser 6 m."],["Truite arc-en-ciel","Oncorhynchus mykiss","p","","La forme migratrice, la steelhead, descend jusqu'à la mer."],["Pygargue à tête blanche","Haliaeetus leucocephalus","o","*","Pêche au-dessus des rapides, surtout en hiver."],["Loutre de rivière","Lontra canadensis","m","","Discrète, elle chasse dans les bras calmes."]]}};
var SPOT_ZONE={"imsouane":"atl_iber","safi":"atl_iber","sidikaouki":"atl_iber","ngor":"macaro","ouakam":"macaro","elandsbay":"benguela","muizenberg":"benguela","dahab":"redsea","nosybe":"oc_indien","watamu":"oc_indien","keramas":"indo_pac","nias":"indo_pac","gland":"indo_pac","komodo":"indo_pac","bunaken":"indo_pac","similan":"indo_pac","weligama":"indo_pac","ichinomiya":"japon","kerama":"japon","rincon":"carib","pavones":"pac_est","tamarindo":"pac_est","sayulita":"pac_est","todossantos":"cal_kelp","islamujeres":"carib","tofino":"cal_kelp","newsmyrna":"carib","montauk":"atl_nord","mancora":"pac_est","huanchaco":"humboldt","iquique":"humboldt","praiadorosa":"bresil","noronha":"bresil","ilhabela":"bresil","puntadeleste":"atl_sud","ayampe":"pac_est","burleigh":"aus_nz","byronbay":"aus_nz","manly":"aus_nz","ningaloo":"aus_nz","piha":"aus_nz","shipwreck":"aus_nz","restaurants":"pac_trop","borabora":"pac_trop","jardimdomar":"macaro","santabarbara":"macaro","capomannu":"medit","isolabella":"medit","zlatnirat":"medit","naxos":"medit","hossegor":"atl_iber","lacanau":"atl_iber","latorche":"manche_bzh","biarritz":"atl_iber","anglet":"atl_iber","quiberon":"manche_bzh","seignosse":"atl_iber","capbreton":"atl_iber","lafitenia":"atl_iber","guethary":"atl_iber","sauveterre":"atl_iber","latranche":"atl_iber","lapalue":"manche_bzh","penhors":"manche_bzh","lapalmyre":"atl_iber","mimizan":"atl_iber","capferret":"atl_iber","bidart":"atl_iber","nazare":"atl_iber","supertubos":"atl_iber","ericeira":"atl_iber","mundaka":"atl_iber","thurso":"atl_nord","bundoran":"atl_nord","rodiles":"atl_iber","somo":"atl_iber","zarautz":"atl_iber","pantin":"atl_iber","lasanta":"macaro","anchorpoint":"atl_iber","pipeline":"pac_trop","mavericks":"cal_kelp","trestles":"cal_kelp","malibu":"cal_kelp","puerto":"pac_est","santateresa":"pac_est","chicama":"humboldt","puntadelobos":"humboldt","jbay":"benguela","bells":"aus_nz","snapper":"aus_nz","margaret":"aus_nz","uluwatu":"indo_pac","padang":"indo_pac","cloudbreak":"pac_trop","teahupoo":"pac_trop","floripa":"bresil","puntaroca":"pac_est","raglan":"aus_nz","saquarema":"bresil","montanita":"pac_est","lobitos":"humboldt","mardelplata":"atl_sud","arica":"humboldt","itacare":"bresil","shonan":"japon","arugam":"indo_pac","cloud9":"indo_pac","waikiki":"pac_trop","unstad":"atl_nord","skeletonbay":"benguela","mentawai":"indo_pac","dungeons":"benguela","bluehole_belize":"carib","sipadan":"indo_pac","rasmohammed":"redsea","thistlegorm":"redsea","tulamben":"indo_pac","greatbarrier":"aus_nz","cenote_dosojos":"cenote","medes":"medit","portcros":"medit","calanques":"medit","richelieu":"indo_pac","rajaampat":"indo_pac","galapagos":"galapagos","maldives":"oc_indien","hanauma":"pac_trop","bonaire":"carib","tarifa":"medit","dakhla":"atl_iber","cabarete":"carib","lemorne":"oc_indien","cumbuco":"bresil","essaouira":"atl_iber","lafranqui":"medit","jericoacoara":"bresil","hookipa":"pac_trop","pozo":"macaro","gardalake":"lac_alpin","hoodriver":"riviere","annecy":"lac_alpin","verdon":"lac_alpin","glenan":"manche_bzh","capri":"medit","palombaggia":"medit","praia_marinha":"atl_iber","navagio":"medit","anse_source":"oc_indien","whitehaven":"aus_nz","wissant":"manche_bzh","letouquet":"manche_bzh","hardelot":"manche_bzh","wimereux":"manche_bzh","berck":"manche_bzh","malolesbains":"manche_bzh","lehavre":"manche_bzh","etretat":"manche_bzh","dieppe":"manche_bzh","siouville":"manche_bzh","vauville":"manche_bzh","hauteville":"manche_bzh","granville":"manche_bzh","saintmalo":"manche_bzh","saintlunaire":"manche_bzh","erquy":"manche_bzh","perros":"manche_bzh"};
var BIOCAT={
  p:['bpoisson','var(--k-blue)','var(--k-blue-ink)','Poisson'], m:['mammifere','var(--k-navy)','var(--k-navy-ink)','Mammifère'],
  r:['reptile','var(--k-green)','var(--k-green-ink)','Reptile'],  i:['invertebre','var(--k-violet)','var(--k-violet-ink)','Invertébré'],
  o:['oiseau','var(--k-sand)','var(--k-sand-ink)','Oiseau'],    a:['algue','var(--k-green)','var(--k-green-ink)','Flore'],
  c:['corail','var(--k-coral)','var(--k-coral-ink)','Corail']
};
var BIO_ORDER={m:0,r:1,p:2,i:3,o:4,c:5,a:6};
/* les photos sont embarquees (WebP en data-URI) : elles s'affichent partout,
   y compris hors connexion ; l'icone vectorielle reste dessous en secours */
var BIOPIC={"Acanthurus coeruleus":"assets/original/5e6feed239de98.webp","Acipenser transmontanus":"assets/original/a4ee4614533628.webp","Acropora palmata":"assets/original/41811e50af579d.webp","Acropora spp.":"assets/original/43d71d8ca65287.webp","Amblyrhynchus cristatus":"assets/original/4419b3be685671.webp","Ammophila arenaria":"assets/original/ed292619391a82.webp","Amphiprion bicinctus":"assets/original/0fcb817db0dbd1.webp","Amphiprion ocellaris":"assets/original/d74315d8ee556a.webp","Arctocephalus forsteri":"assets/original/2f384c7dfd5ee7.webp","Arctocephalus pusillus":"assets/original/771698c7154f19.webp","Argyrosomus regius":"assets/original/37805655c42e11.webp","Astyanax mexicanus":"assets/original/f7d89a677d17a8.webp","Austropotamobius pallipes":"assets/original/397c97a558c170.webp","Carcharhinus leucas":"assets/original/0eae18b96ef148.webp","Carcharhinus melanopterus":"assets/original/a64e7d441bbe5f.webp","Carcharodon carcharias":"assets/original/e7c472c7fa0f3d.webp","Caretta caretta":"assets/original/a768fffa041623.webp","Cephalorhynchus commersonii":"assets/original/726e5be269a7e7.webp","Cephalorhynchus hectori":"assets/original/17e1486415bf0e.webp","Cetorhinus maximus":"assets/original/63ec79bbc6c61a.webp","Chaetodon spp.":"assets/original/f3f35bdd804651.webp","Chara spp.":"assets/original/a30209b455f59e.webp","Cheilinus undulatus":"assets/original/df764014ff76e0.webp","Chelonia mydas":"assets/original/8ea4c3cf7cc8bf.webp","Chelonia mydas agassizii":"assets/original/e2b217ca99dbf6.webp","Chironex fleckeri":"assets/original/d022fc373f2792.webp","Chrysaora hysoscella":"assets/original/83088671ad6e8b.webp","Coris julis":"assets/original/8876a059f6aa64.webp","Crocodylus acutus":"assets/original/936835d0b90f7b.webp","Cyclopterus lumpus":"assets/original/a19f418c3c5537.webp","Delphinus capensis":"assets/original/5b832d026c8278.webp","Delphinus delphis":"assets/original/7537567624aac6.webp","Dicentrarchus labrax":"assets/original/c8f8e8f0d9ed6a.webp","Durvillaea antarctica":"assets/original/62d04f96ae1e4a.webp","Echiichthys vipera":"assets/original/2a4b35c644ac2a.webp","Ecklonia maxima":"assets/original/049c27017a2c06.webp","Engraulis ringens":"assets/original/919465e8ea883d.webp","Enhydra lutris":"assets/original/d3ef83e49708a3.webp","Epinephelus itajara":"assets/original/646658f06abbf8.webp","Epinephelus marginatus":"assets/original/bd41867f0d372b.webp","Eretmochelys imbricata":"assets/original/a1fc6280b9232b.webp","Eschrichtius robustus":"assets/original/4c2bcd49c07831.webp","Esox lucius":"assets/original/0bd3dc958aee76.webp","Eubalaena australis":"assets/original/eed26ca9abc732.webp","Ficus spp.":"assets/original/984895d3734584.webp","Fratercula arctica":"assets/original/5b7501f59078e8.webp","Fucus vesiculosus":"assets/original/f0feb7082a83ff.webp","Gongolaria abies-marina":"assets/original/2e483f334a0785.webp","Gymnothorax javanicus":"assets/original/362d3734a12956.webp","Haliaeetus leucocephalus":"assets/original/66eeaa6ad39344.webp","Halichoerus grypus":"assets/original/f812d522311ab8.webp","Hypanus americanus":"assets/original/b40a525eab79a1.webp","Hypsypops rubicundus":"assets/original/bcf58ea9fcc826.webp","Jasus lalandii":"assets/original/8d6d1c64b95f43.webp","Labrus bergylta":"assets/original/45f50a19044d27.webp","Lagenorhynchus obscurus":"assets/original/a28352f73cebe1.webp","Laminaria digitata":"assets/original/036137219f61b1.webp","Laminaria hyperborea":"assets/original/a4c246345e5d5e.webp","Lepidochelys olivacea":"assets/original/e747a844c95477.webp","Leptuca spp.":"assets/original/bb69ac53a014d1.webp","Lobatus gigas":"assets/original/ea33762bbd97a2.webp","Lontra canadensis":"assets/original/02f805f3f1937f.webp","Lontra felina":"assets/original/272f3c2e580000.webp","Macrocheira kaempferi":"assets/original/91a51811a5d4bc.webp","Macrocystis pyrifera":"assets/original/1d0582ebd76e13.webp","Maja squinado":"assets/original/c5e5d313b5ffe7.webp","Megalops atlanticus":"assets/original/a2c45f0dd15014.webp","Megaptera novaeangliae":"assets/original/8a4c90f475f09e.webp","Millepora dichotoma":"assets/original/b5932106cedb37.webp","Mobula alfredi":"assets/original/2f5d59a2bafa8a.webp","Mobula birostris":"assets/original/9ecc5b14a13960.webp","Mobula munkiana":"assets/original/6a1cab89db8b68.webp","Mola alexandrini":"assets/original/53de574b04289d.webp","Mola mola":"assets/original/6c5b1262265921.webp","Mycteroperca fusca":"assets/original/03e6eddd34e75d.webp","Nembrotha spp.":"assets/original/780ecc592c4efa.webp","Neomonachus schauinslandi":"assets/original/07793f0734e973.webp","Octopus vulgaris":"assets/original/89de02324d9a55.webp","Oncorhynchus mykiss":"assets/original/fe733d2a4ded01.webp","Oncorhynchus tshawytscha":"assets/original/5f79e9f9749ead.webp","Orcinus orca":"assets/original/c2ac5cd1e341c6.webp","Otaria flavescens":"assets/original/0e3efdf71966ef.webp","Perca fluviatilis":"assets/original/a9281f688e7854.webp","Phalacrocorax harrisi":"assets/original/b7c458a3c12068.webp","Phoca vitulina":"assets/original/6e0930740169a8.webp","Phragmites australis":"assets/original/bfe8fe5b2fc0a7.webp","Phycodurus eques":"assets/original/36db8a7ce35477.webp","Physalia physalis":"assets/original/4f9ba3722d8e85.webp","Pinna nobilis":"assets/original/f08adebfe5f505.webp","Platygyra spp.":"assets/original/121d872ff7629f.webp","Pocillopora spp.":"assets/original/128cd6d9a680f5.webp","Poecilia velifera":"assets/original/9b3f6e7bc0b04d.webp","Pollachius pollachius":"assets/original/6772191619c33d.webp","Pomacanthus imperator":"assets/original/a899483213c686.webp","Posidonia oceanica":"assets/original/50dac668085b7b.webp","Pterois volitans":"assets/original/5d6b7e765a173b.webp","Rhincodon typus":"assets/original/0a7dd6b36b098d.webp","Rhinecanthus rectangulus":"assets/original/9b25a2a8635dda.webp","Rhinomuraena quaesita":"assets/original/6802ecd30c73d0.webp","Rhizophora mangle":"assets/original/78d2d138b6128a.webp","Salvelinus alpinus":"assets/original/df43e5a894a8c9.webp","Sardina pilchardus":"assets/original/4df259987b2f45.webp","Sarpa salpa":"assets/original/963d30636ce3a2.webp","Scorpaena scrofa":"assets/original/65bc631d86faa0.webp","Seriola quinqueradiata":"assets/original/c9fec44d66e5db.webp","Sotalia guianensis":"assets/original/f2bf8ed90e558b.webp","Sparisoma cretense":"assets/original/793fe77eae2977.webp","Sparisoma viride":"assets/original/39d2259a4e4a29.webp","Spheniscus demersus":"assets/original/7a9d4461c1b5b5.webp","Spheniscus humboldti":"assets/original/23e9d4f4469d93.webp","Spheniscus magellanicus":"assets/original/f47f267855608a.webp","Spheniscus mendiculus":"assets/original/c363a652b583a4.webp","Sphyrna lewini":"assets/original/886b93067fbbf3.webp","Squatina squatina":"assets/original/cf13ab2ef0fa7a.webp","Stenella attenuata":"assets/original/89afcb0a9aa5b1.webp","Stenella frontalis":"assets/original/9c470f715d6dcd.webp","Strongylocentrotus purpuratus":"assets/original/79c099a02345e1.webp","Synanceia verrucosa":"assets/original/f45f91bef4329e.webp","Taeniura grabata":"assets/original/8d9fae2488e16a.webp","Thalassia testudinum":"assets/original/3187ef6f7c5def.webp","Triaenodon obesus":"assets/original/b86dabe2195d2c.webp","Tridacna gigas":"assets/original/94f54ac6ea9547.webp","Tursiops aduncus":"assets/original/8ca096a635e8c2.webp","Tursiops truncatus":"assets/original/7ac795b43c1e73.webp","Typhlatya spp.":"assets/original/95859f45b1e91a.webp","Undaria pinnatifida":"assets/original/cd7f2019550577.webp","Urticina felina":"assets/original/30eff987f3264e.webp","Zalophus californianus":"assets/original/c894c844d421d7.webp","Zalophus wollebaeki":"assets/original/1d396847e02385.webp","Zanclus cornutus":"assets/original/6b33ea9b6468ee.webp"};
function bioPh(sp,extra){
  var cat=BIOCAT[sp[2]]||BIOCAT.p, u=BIOPIC[sp[1]];
  var h='<div class="bio-ph" style="background:'+cat[1]+';color:'+cat[2]+'">';
  h+=uic(cat[0]);
  if(u) h+='<img alt="'+sp[0]+'" src="'+u+'" onerror="this.style.display=\'none\'">';
  h+=bioTag(sp[3]);
  return h+(extra||'')+'</div>';
}
function bioTag(st){
  if(st==='*') return '<span class="bio-badge keep">À préserver</span>';
  if(st==='!') return '<span class="bio-badge warn">Prudence</span>';
  return '';
}
function bioSec(t){ return '<div class="bio-sec"><b>'+t+'</b><i></i></div>'; }
/* ====== PRÉSERVER CE SPOT ======
   L'onglet Faune disait ce qui vit ici sans jamais dire ce qu'on lui fait.
   Un enjeu propre au milieu, puis trois ou quatre gestes faisables le jour même. */
var PRESERVE={"manche_bzh":{"e":"Un estran vivant : ce qui semble vide à marée basse est un garde-manger pour les oiseaux, et les phoques s'y reposent entre deux marées.","g":[["Laisse la laisse de mer","Le cordon d'algues échouées n'est pas un déchet : il abrite des puces de mer et nourrit les oiseaux du rivage."],["Repose les blocs que tu retournes","Sous chaque pierre de l'estran vit une petite communauté fixée. Retournée et laissée à l'envers, elle meurt en quelques heures."],["Garde tes distances avec les phoques","Un phoque à terre n'est pas en détresse, il se repose. S'en approcher le fait fuir à l'eau et l'épuise : reste loin et observe."],["Emporte les cordages et filets","Ce sont les déchets les plus fréquents sur ces côtes, et ceux qui piègent le plus d'oiseaux et de phoques."]]},"atl_iber":{"e":"La dune est ce qui tient la plage. Elle avance, recule, et ne se reconstitue que si sa végétation reste en place.","g":[["Passe par les accès aménagés","L'oyat fixe le sable avec ses racines. Quelques passages répétés hors sentier suffisent à ouvrir une brèche que le vent élargit ensuite tout seul."],["Remporte tes mégots","C'est l'un des déchets les plus ramassés sur les plages, et le filtre met des années à se fragmenter."],["Ne roule pas sur la plage","Les véhicules écrasent la laisse de mer et les nids d'oiseaux qui s'y installent au printemps."],["Signale un animal échoué","Dauphins et tortues s'échouent régulièrement sur cette côte. Préviens le réseau d'échouage local (en France, le Réseau national échouages). Ne le remets pas à l'eau toi-même."]]},"medit":{"e":"L'herbier de posidonie. Cette plante à fleurs marine oxygène l'eau, retient le sable et abrite des centaines d'espèces. Elle pousse d'environ un centimètre par an.","g":[["N'ancre jamais sur l'herbier","Une ancre qui laboure la posidonie ouvre une trouée qui mettra des décennies à se refermer. Mouille sur le sable clair, ou sur une bouée d'amarrage."],["Ne déblaie pas les banquettes","Les feuilles mortes accumulées sur la plage l'hiver ne sont pas des déchets : elles amortissent les tempêtes et limitent l'érosion."],["Ne touche pas la grande nacre","Ce grand coquillage dressé dans le sable est en danger critique depuis l'arrivée d'un parasite. Chaque individu encore vivant compte."],["Regarde sans nourrir","Nourrir les poissons déséquilibre les populations et les rend dépendants, même avec du pain."]]},"macaro":{"e":"Des îles volcaniques entourées d'aires marines protégées, où passent tortues et cétacés toute l'année.","g":[["Vérifie le statut de la zone","Une bonne partie du littoral est en réserve : certaines pratiques y sont réglementées, renseigne-toi avant d'entrer à l'eau."],["Ne poursuis pas les tortues","Se laisser approcher est leur choix. Nager après une tortue l'oblige à remonter respirer plus tôt que prévu."],["Ne prélève rien","Ni coquillage, ni galet de lave, ni algue : sur des îles, chaque prélèvement multiplié par le nombre de visiteurs se voit vite."]]},"atl_nord":{"e":"Des eaux froides très productives, où se concentrent oiseaux marins et grands poissons, et où le plastique dérive depuis très loin.","g":[["Ramasse ce que la mer dépose","Sur ces côtes, une grande part des déchets vient d'ailleurs, portée par les courants. Les ramasser ici, c'est les sortir du cycle."],["Approche les colonies d'oiseaux de loin","Un dérangement en période de nidification peut faire abandonner une couvée entière."],["Rince ton matériel entre deux sites","Combinaisons et planches transportent spores et larves d'une zone à l'autre."]]},"redsea":{"e":"Un récif corallien parmi les plus résistants au réchauffement, mais pas au contact physique ni aux eaux usées.","g":[["Ne pose jamais le pied sur le corail","Un appui casse en une seconde une colonie qui a mis des années à pousser. Palme au-dessus, ne te stabilise pas dessus."],["Choisis une crème solaire minérale","Certains filtres chimiques sont interdits dans plusieurs pays coralliens à cause de leur effet sur le corail. Un lycra couvrant règle la question."],["Ne touche pas, ne nourris pas","Le mucus qui protège les poissons et les coraux s'abîme au contact d'une main."],["Garde tes distances avec les raies et requins","Les approcher les fait quitter les stations de nettoyage dont ils dépendent."]]},"carib":{"e":"Des récifs qui ont déjà perdu une grande part de leurs coraux branchus, et des herbiers de tortue qui les relaient.","g":[["Ne casse pas le corail corne d'élan","Cette espèce est en danger critique : ce qui reste debout est précieux."],["Traverse les herbiers en palmant haut","Les herbiers de Thalassia nourrissent les tortues vertes et fixent le sédiment."],["Ne rapporte pas de conque","Le lambi est surexploité et son commerce est réglementé."],["Crème solaire minérale ou lycra","Le récif est déjà sous pression thermique, on lui épargne le reste."]]},"bresil":{"e":"Des mangroves et des estuaires qui servent de nurserie à presque tout ce qui vit ensuite au large.","g":[["Ne coupe pas à travers la mangrove","Les racines de palétuvier abritent les juvéniles de dizaines d'espèces et protègent la côte des houles de tempête."],["Remporte tout le plastique","Les estuaires concentrent les déchets venus des fleuves avant qu'ils ne partent au large."],["Respecte les zones de ponte","Les plages de ponte des tortues sont balisées en saison : on n'y circule pas la nuit avec une lampe."]]},"pac_trop":{"e":"Des récifs et des lagons peu profonds, très exposés au blanchissement et au moindre contact.","g":[["Ne marche pas sur le récif","Un platier corallien n'est pas un sol : chaque pas casse des colonies vivantes."],["Crème solaire minérale ou lycra","Plusieurs territoires du Pacifique interdisent certains filtres chimiques pour protéger leurs coraux."],["Ne nourris pas les poissons","Le nourrissage change les comportements et déséquilibre le récif."],["Mouille sur le sable","Une ancre dans le corail laisse une cicatrice pour des années."]]},"indo_pac":{"e":"Le Triangle de corail : la plus grande diversité marine de la planète, et aussi l'une des zones les plus touchées par le plastique.","g":[["Ne touche à rien, même du doigt","Un contact suffit à ouvrir une porte aux infections sur un corail."],["Refuse le plastique à usage unique","Dans cette région, une grande part du plastique marin arrive par les fleuves et les côtes proches."],["Contrôle ta flottabilité","La plupart des dégâts en plongée viennent des palmes de plongeurs mal lestés."],["Ne rapporte aucun souvenir vivant","Coraux, coquillages et étoiles de mer valent plus dans l'eau."]]},"oc_indien":{"e":"Des atolls bas, où le récif est à la fois l'écosystème et la digue qui protège l'île.","g":[["Le récif est la protection de l'île","Un récif vivant amortit la houle. Abîmé, c'est l'île elle-même qui s'expose."],["Distance avec les raies manta et requins-baleines","Ne nage pas devant eux et ne les touche pas : c'est interdit dans plusieurs pays de la zone."],["Palme au-dessus des platiers","À marée basse, quelques centimètres suffisent à racler le corail."],["Emporte tes déchets hors de l'atoll","Sur une île sans filière, le déchet reste sur place."]]},"pac_est":{"e":"Des remontées d'eau froide qui nourrissent une faune spectaculaire, concentrée sur quelques sites.","g":[["Observe sans encercler","Sur les sites d'agrégation, un groupe de nageurs qui entoure un animal le coupe de sa route de fuite."],["Choisis des opérateurs qui respectent les distances","La pression touristique se gère surtout par le choix du prestataire."],["Rien ne se ramasse","Coquillages et coraux morts font partie du sédiment qui reconstruit la plage."]]},"galapagos":{"e":"Un laboratoire vivant : la faune n'a pas peur de l'humain, ce qui la rend très facile à déranger.","g":[["Reste à bonne distance, même si l'animal ne fuit pas","L'absence de fuite n'est pas de la tolérance : c'est l'absence de prédateur terrestre dans leur histoire."],["N'introduis rien","Graines, insectes, terre sous les semelles : les espèces introduites sont la première menace de l'archipel."],["Suis les sentiers et les guides","La quasi-totalité de l'archipel est en parc national réglementé."]]},"humboldt":{"e":"L'un des courants les plus poissonneux du monde, dont dépendent des colonies entières d'oiseaux et d'otaries.","g":[["Ne dérange pas les colonies","Otaries et manchots se reposent à terre entre deux sorties en mer ; les faire fuir leur coûte de l'énergie qu'ils vont chercher très loin."],["Ramasse les filins et hameçons","Ce sont les déchets qui blessent le plus la faune de cette côte."],["Ne rapporte pas de coquillages","Ils servent d'abri et se dissolvent en sable."]]},"benguela":{"e":"Des forêts de laminaires et des colonies d'otaries, dans une eau froide très riche.","g":[["Traverse le kelp sans l'arracher","La forêt de laminaires est un habitat entier : elle abrite les juvéniles et amortit la houle."],["Laisse les otaries venir","Elles sont curieuses. C'est à elles de décider de la distance."],["Emporte le plastique fin","Sacs et films sont avalés par les tortues et les oiseaux de la zone."]]},"cal_kelp":{"e":"Des forêts de kelp géant qui ont beaucoup reculé, en partie faute d'étoiles de mer pour réguler les oursins.","g":[["Ne coupe pas les frondes de kelp","Chaque pied de macrocystis peut abriter des dizaines d'espèces."],["Ne déplace pas les oursins","Leur prolifération est déjà un problème ici ; les manipuler ne règle rien."],["Respecte les réserves marines","La côte est jalonnée de zones où tout prélèvement est interdit."]]},"aus_nz":{"e":"Des côtes où cohabitent récifs tempérés, forêts de laminaires et espèces endémiques qu'on ne trouve nulle part ailleurs.","g":[["Rince ton matériel entre deux sites","Les espèces introduites voyagent sur les combinaisons et les coques."],["Ne touche pas les dragons de mer","Ces poissons très lents sont protégés ; un contact peut les blesser."],["Respecte les zones interdites","Beaucoup de côtes sont en aire marine protégée avec des règles précises."]]},"japon":{"e":"Des courants chauds et froids qui se rencontrent, et un littoral très aménagé où chaque zone naturelle compte.","g":[["Ne prélève rien sur l'estran","Les estrans japonais sont très fréquentés : le prélèvement individuel se cumule vite."],["Emporte tes déchets","Les poubelles publiques sont rares : on repart avec ce qu'on a apporté."],["Garde tes distances avec la faune","Y compris avec les animaux habitués à l'humain."]]},"atl_sud":{"e":"Des côtes de Patagonie où se reproduisent baleines, manchots et otaries, sur des sites très localisés.","g":[["Respecte les distances d'approche des baleines","Elles sont réglementées dans la zone, et pour de bonnes raisons : ce sont des sites de reproduction."],["Ne traverse pas les colonies de manchots","Leurs terriers s'effondrent sous un pas."],["Emporte tout","Le vent emporte le moindre emballage vers la mer."]]},"lac_alpin":{"e":"Une eau douce froide et claire, avec des roselières qui filtrent l'eau et abritent les nichées.","g":[["Ne piétine pas la roselière","C'est la nurserie du lac et le filtre naturel de son eau."],["Nettoie et sèche ton matériel","Les espèces invasives d'un lac à l'autre voyagent dans l'eau restée dans une combinaison ou un kayak."],["Ne relâche jamais un animal d'aquarium","C'est l'une des voies d'introduction d'espèces les plus fréquentes en eau douce."]]},"cenote":{"e":"Une eau souterraine reliée à toute la nappe : ce qui entre dans un cénote circule dans le réseau entier.","g":[["Douche-toi avant d'entrer","Crèmes et produits corporels se diffusent dans une eau qui alimente la nappe. Plusieurs cénotes l'imposent."],["Ne touche ni stalactites ni stalagmites","Elles ont mis des milliers d'années à se former et le contact stoppe leur croissance."],["Ne remue pas le sédiment","La visibilité met des jours à revenir et l'écosystème est très pauvre en nutriments."]]},"riviere":{"e":"Un fleuve qui relie la montagne à l'océan, et transporte vers la mer tout ce qu'on y laisse.","g":[["Ce qui part d'ici finit à la mer","Les fleuves sont la principale voie d'arrivée du plastique dans l'océan."],["Nettoie ton matériel entre deux rivières","Les invasives remontent les bassins par le matériel nautique."],["Évite les frayères au printemps","Les zones de graviers peu profondes abritent les pontes."]]}};
function presScroll(){
  /* la pastille du bandeau Faune bascule maintenant sur l'onglet Préserver */
  try{ showDetailCat('preserver'); }catch(e){}
  return false;
}
/* Préserver (maquette « nature » du 29 nov. 2026) : un pictogramme et deux ou trois mots par geste, dans l'ordre des
   gestes de la zone (PRESERVE). Ces mots résument le geste écrit dans PRESERVE, sans rien ajouter ; le geste entier, son
   explication et « Je l'ai fait » (+15 XP, carnet écolo) s'ouvrent d'un toucher sur la tuile. Un geste absent d'ici garde
   son titre entier sur la tuile. Pictogrammes : assets/pictos/pictos/. Revue du 30 nov. : deux gestes voisins n'ont jamais
   le même pictogramme, un libellé court garde son verbe (sinon le geste entier), et VoiceOver lit le geste entier sur la
   tuile fermée (aria-label). */
var PRES_SHORT={
  manche_bzh:[['Laisse de mer intacte','algue'],['Repose les blocs','rocher'],['Loin des phoques','mammifere'],['Cordages et filets','recycle']],
  atl_iber:[['Accès aménagés','pin'],['Zéro mégot','recycle'],['Pas de véhicule','interdit'],['Signale un échouage','dauphin']],
  medit:[['Pas d’ancre','algue'],['Garde les banquettes','feuille'],['Nacre intacte','invertebre'],['Sans nourrir','poisson']],
  macaro:[['Vérifie la zone','pin'],['Laisse les tortues','tortue'],['Rien ne se prend','interdit']],
  atl_nord:[['Ramasse les déchets','recycle'],['Oiseaux de loin','oiseau'],['Rince ton matériel','materiel']],
  redsea:[['Pied hors du corail','corail'],['Crème minérale','soleil'],['Sans toucher','observer'],['Garde tes distances','requin']],
  carib:[['Corail intact','corail'],['Palme haut','algue'],['Laisse les conques','invertebre'],['Crème minérale','soleil']],
  bresil:[['Mangrove intacte','feuille'],['Zéro plastique','bouteille'],['Zones de ponte','tortue']],
  pac_trop:[['Pied hors du récif','corail'],['Crème minérale','soleil'],['Sans nourrir','poisson'],['Ancre sur le sable','fond']],
  indo_pac:[['Sans toucher','observer'],['Zéro plastique','bouteille'],['Flottabilité maîtrisée','profondeur'],['Aucun souvenir','invertebre']],
  oc_indien:[['Le récif protège','corail'],['Garde tes distances','requin'],['Palme au-dessus','fond'],['Remporte tes déchets','recycle']],
  pac_est:[['Sans encercler','observer'],['Bons opérateurs','bateau'],['Rien ne se prend','interdit']],
  galapagos:[['Garde tes distances','reptile'],['N’apporte rien','interdit'],['Sentiers et guides','pin']],
  humboldt:[['Colonies en paix','oiseau'],['Filins et hameçons','recycle'],['Laisse les coquillages','invertebre']],
  benguela:[['Kelp intact','algue'],['Laisse venir les otaries','mammifere'],['Remporte le plastique','bouteille']],
  cal_kelp:[['Kelp intact','algue'],['Laisse les oursins','oursin'],['Réserves marines','pin']],
  aus_nz:[['Rince ton matériel','materiel'],['Ne touche pas les dragons de mer','poisson'],['Zones interdites','interdit']],
  japon:[['Rien ne se prend','interdit'],['Remporte tes déchets','recycle'],['Garde tes distances','observer']],
  atl_sud:[['Loin des baleines','mammifere'],['Contourne les colonies','oiseau'],['Remporte tout','recycle']],
  lac_alpin:[['Roselière intacte','feuille'],['Matériel sec','materiel'],['Aucun lâcher','poisson']],
  cenote:[['Douche avant','plan_eau'],['Sans toucher','grotte'],['Sédiment calme','fond']],
  riviere:[['Rien à l’eau','recycle'],['Rince ton matériel','materiel'],['Évite les frayères','poisson']]
};
function presGeste(g,i,z){
  /* le geste n'est plus seulement lu : on peut le cocher, il part dans le
     carnet écolo avec le nom du spot, et il rapporte 15 XP. */
  var k='z:'+z+':'+i, fait=(typeof ecoHas==='function')&&ecoHas(k);
  var sh=(PRES_SHORT[z]||[])[i]||[g[0],'feuille'];
  return '<li class="pres-g">'
       + '<button type="button" class="pres-tile" aria-expanded="false" aria-controls="presTx'+i+'" aria-label="'+String(g[0]).replace(/"/g,'&quot;')+'">'
       + '<img class="pres-pic" src="assets/pictos/pictos/'+sh[1]+'.webp" alt="" width="96" height="96" loading="lazy" decoding="async" draggable="false">'
       + '<span class="pres-k">'+sh[0]+'</span></button>'
       + '<div class="pres-tx" id="presTx'+i+'"><b>'+g[0]+'</b><p class="fx-note">'+g[1]+'</p>'
       + '<button class="pres-do fx-pill'+(fait?' done':'')+'" data-k="'+k+'" '
       + 'onclick="presDone(this,\''+k+'\','+i+',\''+z+'\')"'+(fait?' disabled':'')+'>'
       + (fait?'✓ Fait ici':'Je l\'ai fait<span class="nx-xp">+15 XP</span>')+'</button>'
       + '</div></li>';
}
function presDone(btn,k,i,z){
  if(btn.classList.contains('done'))return;
  var p=PRESERVE[z]; if(!p||!p.g[i])return;
  var s=SPOTS.find(function(x){return x.id===currentSpot;});
  btn.classList.add('done'); btn.disabled=true; btn.textContent='✓ Fait ici';
  ecoAdd(p.g[i][0], s?s.name.split(' — ')[0]:'', k);
  addXP(15,'Geste enregistré ! +15 XP');
}
function renderPreserve(s){
  var p=PRESERVE[SPOT_ZONE[s.id]]; if(!p) return '';
  var z=SPOT_ZONE[s.id];
  /* Tuiles des gestes, puis l'enjeu de la zone d'un toucher (« Pourquoi ces gestes ? »). */
  var h='<div class="pres nx-pres" id="presBlock">'
   + '<h3 class="fx-title">Préserver</h3>'
   + '<ul class="pres-l pres-tiles" style="--n:'+Math.min(4,p.g.length)+'">'
   + p.g.map(function(g,i){ return presGeste(g,i,z); }).join('')
   + '</ul><p class="fx-text nx-pres-e">'+p.e+'</p><button type="button" class="fx-more pres-more" data-fx-reveal="#presBlock">Pourquoi ces gestes ?</button></div>';
  return h;
}
/* Une tuile touchée s'ouvre sur toute la largeur (geste entier, explication, « Je l'ai fait ») ; une seule à la fois. */
document.addEventListener('click',function(e){
  var t=e.target.closest&&e.target.closest('#presBlock .pres-tile'); if(!t)return;
  var open=t.getAttribute('aria-expanded')!=='true';
  document.querySelectorAll('#presBlock .pres-tile[aria-expanded="true"]').forEach(function(x){x.setAttribute('aria-expanded','false');x.parentNode.classList.remove('is-open');});
  t.setAttribute('aria-expanded',String(open)); t.parentNode.classList.toggle('is-open',open);
});
function preserveTab(on){
  /* Fiche v2 : « Préserver » n'est plus un onglet, ses gestes suivent la faune dans « Nature ». Sans gestes pour la zone
     du spot, son panneau reste vide (renderPreserve), rien d'autre à masquer. */
  var host=document.getElementById('dPreserve');if(host)host.hidden=!on;
}
function renderFaune(s){
  var host=document.getElementById('dFaune'); if(!host) return;
  var z=BIOZONE[SPOT_ZONE[s.id]];
  /* Pas de zone contrôlée (silfra, eaux douces…) : pas d'onglet Préserver plutôt qu'une carte générique. */
  preserveTab(!!(z&&PRESERVE[SPOT_ZONE[s.id]]));
  if(!z){host.innerHTML='<p class="field-empty">Pour identifier les espèces de ce secteur, renseigne-toi auprès d’un centre local ou du gestionnaire de l’espace naturel.</p>';var hp0=document.getElementById('dPreserve');if(hp0)hp0.innerHTML='';return;}
  var warn=[], flore=[], faune=[];
  /* Espèces endémiques d’Hawaï : seulement sur les spots hawaïens (le phoque moine n’existe pas à Fidji ni à Bora Bora). */
  var hawaii=/hawa/i.test((s.loc||'')+' '+(s.name||''));
  var species=z.sp.filter(function(sp){return hawaii||!/d['’]Hawa/i.test(sp[0]);});
  species.forEach(function(sp){
    if(sp[3]==='!') warn.push(sp);
    else if(sp[2]==='a'||sp[2]==='c') flore.push(sp);
    else faune.push(sp);
  });
  function bioRank(c){ var r=BIO_ORDER[c]; return (r===undefined)?9:r; }
  faune.sort(function(a,b){ return bioRank(a[2])-bioRank(b[2]); });

  /* « Qui vit ici » : titre de la page quand il n'y a pas de relevés près du spot (#dWild absent, fiche.css) ; la zone et
     ses espèces typiques s'ouvrent alors d'emblée (replis.js). */
  var h='<h3 class="fx-title nx-zone-title">Qui vit ici</h3><div class="bio-head"><h5>'+uic('bpoisson')+' '+z.l+'</h5><p>'+z.s+'</p>'
       +'<span class="bio-chip">'+species.length+' espèces typiques</span><a class="bio-chip act" href="#" onclick="return presScroll()">Préserver ce spot</a></div>';

  /* Les espèces à connaître avant d'entrer (piqûres, morsures) passent juste après la zone, toujours visibles ;
     « À observer » (faune, flore et fonds, #bioObserve) est replié par replis.js quand le spot a des relevés. */
  if(warn.length){
    h+=bioSec('À connaître avant de te mettre à l\'eau')+'<div class="bio-warn">'
     + warn.map(function(sp){
         return '<div class="bio-w">'+bioPh(sp)+'<div class="bio-tx"><div class="bio-n">'+sp[0]+'</div>'
              + '<div class="bio-sci">'+sp[1]+'</div><div class="bio-t">'+sp[4]+'</div></div></div>';
       }).join('')+'</div>';
  }
  /* Revue du 30 nov. (page Nature sans relevés plus longue qu'avant) : plus d'espèce mise en avant en grand ; faune puis
     flore et fonds en une bande de cartes à faire glisser (photo et nom ; la phrase d'un toucher, fiche.css). */
  var typ=faune.concat(flore);
  if(typ.length) h+='<div id="bioObserve" class="bio-part">'+bioSec('À observer')+bioGrid(typ,' aria-label="Espèces typiques de la zone"')+'</div>';
  h+='<p class="bio-note"><b>Espèces typiques de cette zone, pas une liste garantie sur cette plage.</b> '
   + 'La faune change avec la saison, l\'heure et la météo. Observe sans toucher ni nourrir. '
   + 'Photos : Wikimedia Commons.</p>';
  host.innerHTML=h;
  /* « Préserver » a son propre onglet : Faune ne porte plus que le vivant. */
  var hp=document.getElementById('dPreserve');
  if(hp) hp.innerHTML=renderPreserve(s);
}
/* Espèces typiques (Nature, maquette du 29 nov. 2026) : la carte montre la photo et le nom ; un toucher (ou Entrée)
   l'ouvre avec sa phrase et le nom savant, un second la referme (30 nov. : la phrase aussi d'un toucher). Le texte reste
   lu par VoiceOver. */
function bioCardToggle(c){
  var open=c.getAttribute('aria-expanded')!=='true';
  c.setAttribute('aria-expanded',String(open)); c.classList.toggle('is-open',open);
}
document.addEventListener('click',function(e){
  var c=e.target.closest&&e.target.closest('#dFaune :is(.bio-hero,.bio-c)'); if(c) bioCardToggle(c);
});
document.addEventListener('keydown',function(e){
  if(e.key!=='Enter'&&e.key!==' ')return;
  var c=e.target.closest&&e.target.closest('#dFaune :is(.bio-hero,.bio-c)'); if(!c||c!==e.target)return;
  e.preventDefault(); bioCardToggle(c);
});
function bioGrid(list,attr){
  var one = list.length===1;
  return '<div class="bio-grid'+(one?' one':'')+'"'+attr+'>'
       + list.map(function(sp){ return bioCard(sp,one); }).join('') + '</div>';
}
function bioCard(sp,wide){
  return '<div role="button" tabindex="0" aria-expanded="false" class="bio-c'+(wide?' wide':'')+'">'+bioPh(sp)+'<div class="bio-in"><div class="bio-n">'+sp[0]+'</div>'
       + '<div class="bio-sci">'+sp[1]+'</div><div class="bio-t">'+sp[4]+'</div></div></div>';
}
/* ================= ONGLETS DE L'ACCUEIL ================= */
function showHomeCat(cat){
  document.querySelectorAll('#home .hcat').forEach(function(e){
    e.style.display = (e.getAttribute('data-hcat')===cat) ? '' : 'none';
  });
  document.querySelectorAll('#homeTabs .htab').forEach(function(b){
    b.classList.toggle('active', b.getAttribute('data-hcat')===cat);
  });
  /* On reste à la hauteur des onglets (ils sont bas dans l’accueil) au lieu de remonter tout en haut. Jamais pendant le démarrage. */
  var tabs=document.getElementById('homeTabs'); if(tabs&&!document.documentElement.classList.contains('ob-booting')&&tabs.getBoundingClientRect().top<0) tabs.scrollIntoView({block:'start'});
}
/* Fiche v2 : sept onglets (index.html, #dTabs). « Prévisions » est une seconde vue du panneau des conditions
   (attribut data-view lu par fiche.css) ; « Nature » montre la faune puis les gestes pour préserver ; la sécurité a
   son propre onglet. Un ancien nom (« preserver ») mène à l'onglet qui porte ce contenu aujourd'hui. */
const DETAIL_TABS=['meteo','previsions','securite','infos','saisons','activites','faune'];
function detailTabOf(cat){return cat==='preserver'?'faune':DETAIL_TABS.indexOf(cat)>=0?cat:'meteo';}
/* La fiche en pages (29 nov. 2026, demande du fondateur : « dès qu'on clique sur une icône, il faut que ça ouvre
   directement une fiche spéciale que sur ça »). L'accueil de la fiche (photo, nom, niveau et sport, trois chiffres,
   « Ton voyage commence ici », six médaillons, puis « Ajouter à un voyage » et ♥) tient en un écran. Chaque médaillon
   ouvre la page de son seul sujet (#detail[data-page], #dPages) : elle glisse depuis la droite (320 ms ; mouvement réduit :
   fondu de 160 ms) et commence en haut. La barre de l'app y porte le retour (vers l'accueil de la fiche), le nom du sujet
   et celui du spot en petit (navigation.js) ; juste dessous, la rangée #dTabs des six sujets. Les panneaux .dcat gardent
   leurs nœuds et leurs id : les modules y écrivent toujours, même quand leur page est fermée (la sécurité n'attend rien).
   showDetailCat(cat) reste le point d'entrée de tous les appelants : il ouvre la page du sujet. « previsions » ouvre les
   7 jours et l'heure par heure dans Conditions ; « preserver » mène aux gestes, dans Nature.
   Historique : ouvrir une page depuis l'accueil ajoute une entrée (Retour, Échap et le retour d'Android ramènent à
   l'accueil de la fiche) ; passer d'une page à l'autre remplace l'entrée. */
const DETAIL_CHAPTERS=['meteo','infos','faune','securite','saisons','activites'];
const DETAIL_CHAPTER_TITLES={meteo:'Conditions',infos:'Le coin',faune:'Nature',securite:'Sécurité',saisons:'Saisons',activites:'Préparer'};
/* Durées : glissé d'une page (320 ms), fondu en mouvement réduit (160 ms), passage d'une page à sa voisine (220 ms). */
const DETAIL_PAGE_MS=320,DETAIL_PAGE_CALM_MS=160,DETAIL_SWAP_MS=220;
var detailJump=0,detailAnim=null;
function detailChapterOf(cat){var t=detailTabOf(cat);return t==='previsions'?'meteo':t;}
function detailReduced(){return document.body.classList.contains('reduce-motion')||!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);}
/* Page ouverte ('' = l'accueil de la fiche). */
function detailPage(){var d=document.getElementById('detail');return d&&d.dataset.page||'';}
/* Les panneaux portent display:none dans index.html (ancienne fiche à onglets) : retiré une fois, l'affichage d'une page
   passe ensuite par fiche.css (#detail[data-page]). */
function detailPanelsMount(){
  document.querySelectorAll('#detail .dcat').forEach(function(d){
    if(d.style.display==='none')d.style.display='';
    if(d.dataset.cat==='meteo'&&d.dataset.view!=='now')d.dataset.view='now';
  });
}
function detailMarkChapter(chap){
  var detail=document.getElementById('detail');if(!detail)return;
  if(detail.dataset.tab===chap&&document.querySelector('#dTabs .dtab.active')?.dataset.cat===chap)return;
  detail.dataset.tab=chap;
  var bar=document.getElementById('dTabs');
  document.querySelectorAll('#dTabs .dtab').forEach(function(b){var on=b.dataset.cat===chap;b.classList.toggle('active',on);b.setAttribute('aria-current',on?'page':'false');});
  /* six étiquettes ne tiennent pas toujours dans 375 px : l'étiquette du sujet ouvert reste dans le champ. */
  var act=bar&&bar.querySelector('.dtab.active');
  if(bar&&act&&bar.scrollTo&&bar.getClientRects().length)bar.scrollTo({left:Math.max(0,act.offsetLeft-14),behavior:detailReduced()?'auto':'smooth'});
}
/* Hauteur prise en haut de la zone qui défile par la rangée des sujets, collée (elle se mesure depuis le bord intérieur de la zone). */
function detailBarOffset(){
  var wrap=document.getElementById('screenWrap'),bar=document.getElementById('dTabs');if(!wrap||!bar)return 0;
  return (parseFloat(getComputedStyle(wrap).paddingTop)||0)+(parseFloat(getComputedStyle(bar).top)||0)+bar.offsetHeight;
}
/* Saut vers un bloc d'une page (« Toutes les prévisions », gestes de « Préserver »), sous la rangée des sujets. */
function detailScrollTo(el){
  var wrap=document.getElementById('screenWrap');if(!wrap||!el)return;
  var top=wrap.scrollTop+el.getBoundingClientRect().top-wrap.getBoundingClientRect().top-detailBarOffset()-10;
  var jump=++detailJump,t0=Date.now(),lastY=null;
  wrap.scrollTo({top:Math.max(0,top),behavior:detailReduced()?'auto':'smooth'});
  /* Des images et des blocs arrivent pendant et après le défilement et déplacent la cible (mesuré : 20 à 60 px, parfois
     bien plus juste après l'ouverture). Pendant 2,4 s, dès que la page est immobile, la cible est recalée sous la rangée,
     sans animation. Tout s'arrête au premier geste (toucher, molette, clavier) ou au saut suivant. Pas de boucle par
     image : une vérification toutes les 120 ms, vingt au plus. */
  function done(){
    if(jump!==detailJump)return;
    detailJump++;
    wrap.removeEventListener('touchstart',done);wrap.removeEventListener('wheel',done);document.removeEventListener('keydown',done);
  }
  function check(){
    if(jump!==detailJump)return;
    if(!el.isConnected||document.body.dataset.screen!=='detail'||Date.now()-t0>2400){done();return;}
    var y=wrap.scrollTop;
    if(lastY!==null&&Math.abs(y-lastY)<.5){
      var off=el.getBoundingClientRect().top-wrap.getBoundingClientRect().top-detailBarOffset()-10;
      /* En bas de page, la cible ne peut pas toujours monter jusqu'à la rangée : on ne force rien. */
      var room=off>0?wrap.scrollHeight-wrap.clientHeight-y:y;
      if(Math.abs(off)>1.5&&room>1){wrap.scrollTo({top:Math.max(0,y+off),behavior:'auto'});y=wrap.scrollTop;}
    }
    lastY=y;
    setTimeout(check,120);
  }
  wrap.addEventListener('touchstart',done,{passive:true});wrap.addEventListener('wheel',done,{passive:true});document.addEventListener('keydown',done);
  setTimeout(check,120);
}
/* Fin immédiate d'un passage en cours (nouveau toucher, autre spot, autre écran) : chaque élément retrouve sa place. */
function detailFinish(){var a=detailAnim;detailAnim=null;if(a)a.end();}
/* Ouvre une page ('' = l'accueil de la fiche).
   o.instant : sans mouvement (ouverture d'un spot, retour restauré, appelant qui fait lui-même défiler) ;
   o.target  : bloc à montrer une fois la page posée ; o.restoreY : position de l'accueil retrouvée au retour.
   Pendant le glissé, la page qui arrive (ou qui part) passe au-dessus de l'accueil, en position absolue, là où elle
   s'affichera (ou s'affichait) : l'accueil reste en place dessous, jamais d'écran vide. Seuls transform et opacity
   bougent (Web Animations, compositeur) ; à la fin, une seule bascule, sans saut. */
function detailShowPage(page,o){
  o=o||{};
  var detail=document.getElementById('detail'),wrap=document.getElementById('screenWrap'),pages=document.getElementById('dPages');
  if(!detail||!wrap||!pages)return;
  page=DETAIL_CHAPTERS.indexOf(page)>=0?page:'';
  detailFinish();
  detailPanelsMount();
  var from=detail.dataset.page||'';
  if(page)detailMarkChapter(page);
  var live=!o.instant&&document.body.dataset.screen==='detail'&&detail.classList.contains('active')&&!wrap.classList.contains('transitioning');
  var reduce=detailReduced(),hero=document.getElementById('detailHero'),start=document.getElementById('dStart');
  function apply(){
    if(page)detail.dataset.page=page;else delete detail.dataset.page;
    document.body.classList.toggle('fx-paged',!!page);
    /* La rangée des sujets était cachée (accueil) : l'étiquette du sujet ouvert est ramenée dans le champ, sans glissé. */
    var bar=page&&document.getElementById('dTabs'),act=bar&&bar.querySelector('.dtab.active');
    if(act&&bar.scrollTo&&bar.getClientRects().length)bar.scrollTo({left:Math.max(0,act.offsetLeft-14),behavior:'auto'});
  }
  function told(){try{window.dispatchEvent(new CustomEvent('ocean:fiche-page',{detail:page}));}catch(e){}}
  /* Lecteurs d'écran (revue du 29 nov. 2026) : la page d'un sujet est une région nommée par son titre (#dPageTitle, lu
     mais caché à l'écran : la barre du haut l'affiche déjà) ; à l'ouverture, le focus va sur ce titre ; au retour à
     l'accueil de la fiche, il revient sur le médaillon d'origine. Sans effet à l'ouverture d'un spot (o.noFocus) ou si
     le toucher vient de la rangée des sujets (le focus y reste). */
  function named(){
    var h=document.getElementById('dPageTitle');
    if(h)h.textContent=page?(DETAIL_CHAPTER_TITLES[page]||''):'';
    if(page){pages.setAttribute('role','region');pages.setAttribute('aria-labelledby','dPageTitle');}
    else{pages.removeAttribute('role');pages.removeAttribute('aria-labelledby');}
  }
  function focusAfter(){
    if(o.noFocus||document.body.dataset.screen!=='detail')return;
    try{
      if(page){var ae=document.activeElement;if(ae&&ae.closest&&ae.closest('#dTabs'))return;var h=document.getElementById('dPageTitle');if(h)h.focus({preventScroll:true});}
      else if(from){var m=document.querySelector('#dStart .px-med[data-fx-tab="'+from+'"]');if(m)m.focus({preventScroll:true});}
    }catch(e){}
  }
  if(from===page){
    if(page&&live&&!o.target)wrap.scrollTo({top:0,behavior:reduce?'auto':'smooth'});
    if(o.target)requestAnimationFrame(function(){try{detailScrollTo(o.target);}catch(e){}});
    return;
  }
  /* L'accueil quitté garde sa position pour le retour. */
  if(!from)detail.dataset.homeY=String(Math.round(wrap.scrollTop));
  named();
  if(!live){
    apply();told();focusAfter();
    if(document.body.dataset.screen==='detail'&&detail.classList.contains('active'))wrap.scrollTop=page?0:(o.restoreY!=null?o.restoreY:(+detail.dataset.homeY||0));
    if(o.target)requestAnimationFrame(function(){try{detailScrollTo(o.target);}catch(e){}});
    return;
  }
  var anims=[],timer=0,ended=false;
  var run=function(el,frames,ms,easing){if(!el||typeof el.animate!=='function')return;try{anims.push(el.animate(frames,{duration:ms,easing:easing,fill:'both'}));}catch(e){}};
  var OM=window.OceanMotion||{},snap=OM.snap||'cubic-bezier(.2,.9,.25,1)',easeOut=OM.easeOut||'cubic-bezier(.22,.8,.3,1)';
  /* D'une page à une autre (rangée des sujets, liens entre sujets) : la page arrive du côté du sujet choisi. */
  if(from&&page){
    apply();told();wrap.scrollTop=0;focusAfter();
    var dir=DETAIL_CHAPTERS.indexOf(page)>=DETAIL_CHAPTERS.indexOf(from)?1:-1,shown=pages.querySelectorAll('.dcat[data-cat="'+page+'"]'+(page==='faune'?',.dcat[data-cat="preserver"]':''));
    shown.forEach(function(el){run(el,reduce?[{opacity:0},{opacity:1}]:[{opacity:0,transform:'translate3d('+(dir*28)+'px,0,0)'},{opacity:1,transform:'none'}],reduce?DETAIL_PAGE_CALM_MS:DETAIL_SWAP_MS,easeOut);});
    var endSwap=function(){if(ended)return;ended=true;clearTimeout(timer);anims.forEach(function(a){try{a.cancel();}catch(e){}});if(detailAnim&&detailAnim.end===endSwap)detailAnim=null;};
    detailAnim={end:endSwap};timer=setTimeout(endSwap,(reduce?DETAIL_PAGE_CALM_MS:DETAIL_SWAP_MS)+60);
    if(o.target)requestAnimationFrame(function(){try{detailScrollTo(o.target);}catch(e){}});
    return;
  }
  var opening=!!page,ms=reduce?DETAIL_PAGE_CALM_MS:DETAIL_PAGE_MS,vh=wrap.clientHeight;
  /* Où la page s'affiche au repos (ouverture) ou s'affichait (retour), en coordonnées de l'écran. */
  var restY;
  if(opening){apply();wrap.scrollTop=0;restY=pages.getBoundingClientRect().top;}
  else restY=pages.getBoundingClientRect().top;
  var y0=opening?(+detail.dataset.homeY||0):(o.restoreY!=null?o.restoreY:(+detail.dataset.homeY||0));
  if(!opening)apply();
  focusAfter();
  detail.classList.add('fx-anim',opening?'fx-push':'fx-pop');
  pages.style.minHeight=vh+'px';
  wrap.scrollTop=y0;
  pages.style.top=Math.round(restY-detail.getBoundingClientRect().top)+'px';
  told();
  var home=[hero,start],off='translate3d(-22%,0,0)';
  if(reduce){
    run(pages,opening?[{opacity:0},{opacity:1}]:[{opacity:1},{opacity:0}],ms,'linear');
  }else{
    run(pages,opening?[{transform:'translate3d(100%,0,0)'},{transform:'none'}]:[{transform:'none'},{transform:'translate3d(100%,0,0)'}],ms,opening?snap:easeOut);
    home.forEach(function(el){run(el,opening?[{transform:'none',opacity:1},{transform:off,opacity:.55}]:[{transform:off,opacity:.55},{transform:'none',opacity:1}],ms,opening?snap:easeOut);});
  }
  var target=o.target||null;
  var end=function(){
    if(ended)return;ended=true;clearTimeout(timer);
    if(detailAnim&&detailAnim.end===end)detailAnim=null;
    detail.classList.remove('fx-anim','fx-push','fx-pop');
    pages.style.top='';pages.style.minHeight='';
    anims.forEach(function(a){try{a.cancel();}catch(e){}});
    if(opening&&document.body.dataset.screen==='detail')wrap.scrollTop=0;
    if(target)requestAnimationFrame(function(){try{detailScrollTo(target);}catch(e){}});
  };
  detailAnim={end:end};
  timer=setTimeout(end,ms+40);
}
/* Ouvre la page d'un sujet depuis un toucher : depuis l'accueil, une entrée d'historique ; d'une page à l'autre, la même entrée. */
function detailOpenPage(chap,o){
  var from=detailPage(),nav=window.OceanNavigation,onDetail=document.body.dataset.screen==='detail';
  if(!from&&onDetail&&nav&&nav.begin)nav.begin();
  detailShowPage(chap,o);
  if(from&&from!==chap&&onDetail&&nav&&nav.replace)nav.replace();
}
function showDetailCat(cat,shouldScroll=true){
  var tab=detailTabOf(cat),chap=detailChapterOf(cat);
  detailPanelsMount();
  var meteo=document.querySelector('#detail .dcat[data-cat="meteo"]');
  /* « Toutes les prévisions » : les 7 jours et l'heure par heure s'ouvrent dans la page Conditions, et y restent. */
  if(tab==='previsions'&&meteo)meteo.dataset.forecast='open';
  detailMarkChapter(chap);
  var target=!shouldScroll?null:tab==='previsions'?document.querySelector('#spotWeek .wx-week'):cat==='preserver'?document.getElementById('dPreserve'):null;
  /* Sans défilement demandé (révéler un bloc, puis l'appelant y fait défiler) : la page s'ouvre sans glissé. */
  detailOpenPage(chap,{instant:!shouldScroll,target:target});
}
/* Échap (clavier, iPad) : depuis une page, retour à l'accueil de la fiche. Une fenêtre ouverte se ferme d'abord (elle
   arrête l'événement elle-même, ou le Retour de l'app la referme : app-shell.js). */
document.addEventListener('keydown',function(e){
  if(e.key!=='Escape'||e.defaultPrevented||document.body.dataset.screen!=='detail'||!detailPage())return;
  var t=e.target;if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable],dialog'))return;
  if(document.querySelector('dialog[open]'))return;
  if(window.OceanShell?.closeTopOverlay?.())return;
  e.preventDefault();
  window.OceanNavigation?.back?.();
});
(function(){
  var wrap=document.getElementById('screenWrap');if(!wrap)return;
  /* Un autre écran ou un autre spot : un passage en cours se termine tout de suite. */
  window.addEventListener('ocean:navigate',function(e){if(e.detail!=='detail')detailFinish();});
  /* Parallaxe légère de la photo : transform seulement, une écriture par image au plus, tant que la photo est à l'écran.
     Aucune en mouvement réduit. */
  var raf=0,photo=null;
  function parallax(){
    raf=0;
    if(document.body.dataset.screen!=='detail'||detailPage())return;
    photo=photo||document.getElementById('dHeroPhoto');if(!photo)return;
    var y=wrap.scrollTop,hero=photo.parentElement,h=hero?hero.offsetHeight:0;
    if(detailReduced()||y<=0){if(photo.style.transform)photo.style.transform='';return;}
    if(y>h+40)return;
    photo.style.transform='translate3d(0,'+Math.round(y*.28)+'px,0)';
  }
  wrap.addEventListener('scroll',function(){if(!raf)raf=requestAnimationFrame(parallax);},{passive:true});
  /* Arrivée sur une fiche (une fois par ouverture, environ une seconde) : zoom arrière de la photo, chiffres qui comptent,
     points de danger qui s'allument, sommaire en cascade (fiche.css, #detail.px-in). Mouvement réduit : rien ne bouge. */
  var arrived=null,counted=null;
  function count(el){
    var txt=el.textContent,m=/^([-−]?)(\d+)([.,](\d+))?$/.exec(txt.trim());if(!m)return;
    var end=parseFloat((m[1]?'-':'')+m[2]+(m[4]?'.'+m[4]:'')),dec=m[4]?m[4].length:0,sep=m[3]?m[3][0]:',',t0=performance.now(),dur=600;
    function fmt(v){var a=Math.abs(v).toFixed(dec);return (v<0?m[1]:'')+(dec?a.replace('.',sep):a);}
    function step(now){
      var k=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-k,3);
      if(!el.isConnected)return;
      el.textContent=k>=1?txt:fmt(end*e);
      if(k<1)requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  window.addEventListener('ocean:navigate',function(e){
    if(e.detail!=='detail'){arrived=null;return;}
    var detail=document.getElementById('detail'),id=typeof currentSpot!=='undefined'?currentSpot:null;if(!detail)return;
    if(photo&&photo.style.transform)photo.style.transform='';
    if(arrived===id||detailReduced()){arrived=id;return;}
    arrived=id;counted=null;
    detail.classList.remove('px-in');void detail.offsetWidth;detail.classList.add('px-in');
    setTimeout(function(){detail.classList.remove('px-in');},1100);
  });
  document.addEventListener('ocean:hero-now',function(e){
    var d=e.detail||{};if(!d.ready||counted===d.id||detailReduced())return;
    if(document.body.dataset.screen!=='detail'||wrap.scrollTop>40)return;
    counted=d.id;
    /* Le niveau de danger ne compte pas depuis zéro : il s'affiche d'emblée à sa valeur (jamais « 0 sur 4 », même un instant). */
    document.querySelectorAll('#dHeroNow .hx-chip:not(.hx-danger) [data-hx-count]').forEach(count);
  });
})();
function worldLab(sid){
  if(typeof SPOT_WORLD==='undefined'||typeof WORLDS==='undefined')return '';
  var w=SPOT_WORLD[sid];
  for(var i=0;i<WORLDS.length;i++)if(WORLDS[i].id===w)return WORLDS[i].lab;
  return '';
}
function ctaLabel(act){
  return sportIcon(act,'var(--t-on-main)')+' '+(SPORT_DID[act]||"J'ai pratiqué ici")
       + '<span class="cta-xp">+40 XP</span>';
}
function setHeroPhoto(s){
  /* La photo se pose en fondu PAR-DESSUS le dessin, qui reste en place.
     Si elle n'arrive pas — spot sans photo, reseau coupe, fichier renomme —
     on ne retire jamais le dessin : le haut de la fiche n'est jamais vide. */
  var img=document.getElementById('dHeroPhoto'),
      cred=document.getElementById('dHeroCred'),
      more=document.getElementById('dHeroMore'),
      pu=spotPhotoUrl(s.id,1280);
  if(img){
    img.classList.remove('on');
    if(pu){
      img.onload=function(){img.classList.add('on');};
      img.onerror=function(){img.classList.remove('on');};
      img.src=pu;
    }
  }
  if(cred)cred.textContent=spotPhotoCredit(s.id)
    ||"Illustration Ocean Buddy — photo du lieu à venir";
  /* Les photos s'ouvrent dans la galerie de l'app (OceanGallery.update pose le bouton), plus dans Google Images. */
  if(more)more.onclick=function(){window.OceanGallery?.open(s);};
  window.OceanGallery?.update(s);
}
/* L'activite choisie ici ne vaut QUE pour la fiche ouverte : changer de sport
   sur un spot ne doit pas reconfigurer le filtre de toute l'app, qui se regle
   depuis l'accueil. */
var detailSport=null;
function detailAct(s){
  var l=spotSports(s);
  if(detailSport&&l.indexOf(detailSport)>=0)return detailSport;
  if(activeSport&&l.indexOf(activeSport)>=0)return activeSport;
  return l[0];
}
function renderDetailSports(s,act){
  var l=spotSports(s),e=document.getElementById('dSports');
  if(!e)return;
  e.className='dsports'+(l.length<2?' solo':'');
  e.innerHTML=l.map(function(id){
    var on=(id===act)?' on':'';
    return l.length<2
      ? '<span class="sp'+on+'">'+sportIcon(id)+' '+SPORTMAP[id].label+'</span>'
      : '<button type="button" class="sp'+on+'" onclick="setDetailSport(\''+id+'\')">'
        + sportIcon(id)+' '+SPORTMAP[id].label+'</button>';
  }).join('');
}
function renderGuideSub(s,act){
  var e=document.getElementById('dGuideSub'); if(!e)return;
  /* Un seul sport : pas de sous-titre (il répétait le titre « Préparer ta session. ») ; le paragraphe vide est masqué. */
  e.textContent=spotSports(s).length<2?'':'Choisis ton activité pour adapter ta préparation.';
}
function setDetailSport(id){
  var s=SPOTS.find(function(x){return x.id===currentSpot;}); if(!s)return;
  if(spotSports(s).indexOf(id)<0)return;
  detailSport=id;
  var act=detailAct(s);
  renderDetailSports(s,act);
  renderGuideSub(s,act);
  document.getElementById('dGuide').innerHTML=renderGuide(s,act);
  renderDetailFacts(s,act);
  window.OceanGallery?.update(s);
  var lb=document.getElementById('dLogBtn');
  if(lb)lb.innerHTML=ctaLabel(act);
  window.OceanExperience?.update(s,act);
  window.OceanPoulpy?.refresh();
  try{window.OceanSpotData?.sport();}catch(e){}
}
function renderDetailFacts(s,act){
  /* Trois reperes d'identite, pas de conditions : celles-ci ont leur onglet. */
  var e=document.getElementById('dFacts'); if(!e)return;
  var safeLevel=Object.prototype.hasOwnProperty.call(LVLTXT,s.level)?s.level:'variable';
  var lvl=LVLTXT[safeLevel];
  var lab=SPORTMAP[act]?SPORTMAP[act].label.replace(/\s*\(.*\)/,''):'';
  var h='';

  h+='<span class="dfact lv-'+safeLevel+'">'+levelIcon(safeLevel)+lvl+'</span>';
  if(lab)h+='<span class="dfact">'+sportIcon(act)+' '+lab+'</span>';
  e.innerHTML=h;
  window.OceanFieldGuide?.update(s,act);
  window.OceanImmersion?.update(s,act);
  window.OceanExperience?.update(s,act);
}
/* Étiquette des phrases reprises du carnet (champ « carnet » du catalogue) : elles ne sont jamais présentées comme vérifiées. */
function carnetTag(id){
  return `<small class="carnet-unverified"${id?` id="${id}"`:''} style="display:block;margin:6px 0;font-size:12px;font-weight:600;color:var(--t-ink2)">Carnet Ocean Buddy, non vérifié</small>`;
}
function openSpot(id){
  const s=SPOTS.find(x=>x.id===id);if(!s)return;
  window.OceanNavigation?.begin();
  if(id!==currentSpot)detailSport=null;   /* le choix d'activite ne suit pas d'un spot a l'autre */
  currentSpot=id;
  window.OceanProgress?.seeSpot(id);window.OceanHub?.visit(id);setTimeout(()=>{try{renderChallenges();checkBadges();}catch(e){}},600);
  const act=detailAct(s);
  var _df=document.getElementById('dFav');_df.innerHTML=favs.has(id)?FAV_ON:FAV_OFF;_df.classList.toggle('on',favs.has(id));
  /* Nom sur deux lignes (nom, puis précision en plus petit), sans le tiret décoratif : spot-name.js. */
  if(window.SpotName)SpotName.set(document.getElementById('dName'),s.name);else document.getElementById('dName').textContent=s.name;
  /* Le lieu (« Kerala, Inde ») ouvre la page du pays (cultures-boot.js, data-cult-open) ; un spot personnel garde le texte seul. */
  var _cty=!s.custom&&typeof s.country==='string'&&s.country.trim()?s.country.trim():'';
  paintSpotLoc(s,_cty);
  var _eb=document.getElementById('dEyebrow');
  if(_eb)_eb.textContent=worldLab(s.id);
  document.getElementById('detailHero').querySelectorAll('svg.scene').forEach(e=>e.remove());
  document.getElementById('detailHero').insertAdjacentHTML('afterbegin',scene(s,true));
  document.getElementById('dDesc').textContent=s.desc;
  renderSpotSource(s);
  renderDetailSports(s,act);
  const sp0=act;
  const spLab=SPORTMAP[sp0]?SPORTMAP[sp0].label.replace(/\s*\(.*\)/,'').toLowerCase():'sports nautiques';
  const cc=COORDS[s.id]||null,near=s.loc.split(',')[0];
  document.getElementById('dShop').onclick=()=>mapsSearch('magasin '+spLab+' '+near,cc);
  document.getElementById('dSchool').onclick=()=>mapsSearch('école '+spLab+' cours '+near,cc);
  setHeroPhoto(s);
  document.getElementById('dLogBtn').innerHTML=ctaLabel(sp0);
  var em=countryEmergency(s);
  document.getElementById('dEmerg').textContent=em.emergency;
  document.getElementById('dSea').textContent=isInland(s)?(em.call?'Secours : '+em.emergency:'Numéro local à confirmer avant la sortie.'):em.sea;
  /* Date de vérification du numéro (data/sources/urgences.json), seulement quand un numéro est affiché. */
  var _seaEl=document.getElementById('dSea'),_ck=document.getElementById('dEmergChecked');
  if(!_ck&&_seaEl){_ck=document.createElement('div');_ck.id='dEmergChecked';_ck.className='sc-sea';_seaEl.after(_ck);}
  var _more=document.getElementById('dEmergMore');
  if(!_more&&_seaEl){_more=document.createElement('div');_more.id='dEmergMore';_seaEl.after(_more);}
  if(_more){_more.innerHTML='';em.more.forEach(function(t){var d=document.createElement('div');d.className='sc-sea';d.textContent=t;_more.appendChild(d);});_more.hidden=!em.more.length;}
  var _shown=em.checked&&(em.call||!isInland(s));
  /* Date dans le format de la langue (20 octobre 2026, October 20, 2026, 20 de octubre de 2026). */
  var _cd=em.checked?new Date(em.checked+'T12:00:00'):null,_cds=_cd&&!isNaN(_cd)?_cd.toLocaleDateString(window.OB_LOCALE||'fr-FR',{day:'numeric',month:'long',year:'numeric'}):String(em.checked||'');
  if(/^fr/i.test(window.OB_LOCALE||'fr'))_cds=_cds.replace(/^1 /,'1er ');
  if(_ck){_ck.textContent=_shown?`Numéro vérifié le ${_cds}`:'';_ck.hidden=!_shown;}
  /* Le 112 n’est rappelé que pour un spot de l’Union européenne (régions ultrapériphériques comprises). */
  var _eu=document.getElementById('dSafeEU');if(_eu)_eu.hidden=!inEU(s);
  const callButton=document.getElementById('dCall');callButton.hidden=!em.call;
  if(em.call)callButton.href='tel:'+em.call;else callButton.removeAttribute('href');
  /* Fiche v2 : « Appeler le {numéro} », avec le numéro local réel de ce spot (jamais un numéro en dur). */
  if(em.call){var _ci=callButton.querySelector('svg');callButton.replaceChildren(...(_ci?[_ci]:[]),document.createTextNode(`Appeler le ${em.call}`));}
  document.getElementById('dRescue').onclick=function(){mapsSearch('poste de secours plage sauveteurs '+near,cc);};
  document.getElementById('dGuide').innerHTML=renderGuide(s,act);
  renderGuideSub(s,act);
  var z=ZONES[s.id],_zb=document.getElementById('dZonesBlock');
  if(_zb)_zb.style.display=z?'':'none';
  document.getElementById('dZones').innerHTML=z?('<div class="zwrap">'+z.map(function(zz){
    return '<div class="zone zl-'+zz.l+'"><div class="zh"><span class="zn">'+zz.n+'</span>'
         + '<span class="zlvl zl-'+zz.l+'">'+(LVLTXT[zz.l]||'')+'</span></div>'
         + (zz.d?('<div class="zd">'+zz.d+'</div>'):'')+'</div>';
  }).join('')+'</div>'):'';
  document.getElementById('dAnec').textContent=ANEC[s.id]||"Ce spot garde encore quelques secrets… 🐙";
  const fun=FUN[s.id];const fb=document.getElementById('dFunBlock');
  /* Pas d'anecdote ni d'histoire : on masque le bloc plutôt que d'afficher une phrase de remplissage. */
  const anecBlock=document.getElementById('dAnec').closest('.anec-block');if(anecBlock)anecBlock.style.display=(ANEC[s.id]||fun)?'':'none';
  if(fun){fb.style.display='';document.getElementById('dFun').textContent=fun;}else{fb.style.display='none';}
  /* Pas de conseil au catalogue : la phrase reprise mot pour mot du carnet, sous l'étiquette « non vérifié ».
     Sans l'une ni l'autre, on masque tout le bloc plutôt que d'afficher un titre sans texte. */
  var _hasTip=typeof s.tip==='string'&&s.tip.trim()!=='';
  var _carnetTip=!_hasTip&&s.carnet&&typeof s.carnet.tip==='string'&&s.carnet.tip.trim()!==''?s.carnet.tip:'';
  var _tipEl=document.getElementById('dTip');
  _tipEl.textContent=_hasTip?s.tip:_carnetTip;
  var _tipTag=document.getElementById('dTipCarnet');
  if(!_tipTag&&_carnetTip){_tipEl.insertAdjacentHTML('afterend',carnetTag('dTipCarnet'));_tipTag=document.getElementById('dTipCarnet');}
  if(_tipTag)_tipTag.style.display=_carnetTip?'block':'none';
  var _tipBlock=_tipEl.closest('.block');
  if(_tipBlock)_tipBlock.style.display=(_hasTip||_carnetTip)?'':'none';
  var _to=document.getElementById('dTipOcto');
  if(_to&&!_to.innerHTML)_to.innerHTML=octoTag();
  renderDetailFacts(s,act);
  try{window.OceanBefore?.update(s);}catch(e){console.warn('avant',e);}
  renderConditions(s,LIVE[s.id]?.live?LIVE[s.id]:null);fetchConditions(s);
  try{renderFaune(s);}catch(e){}
  /* Lignes du catalogue ; à défaut, celles du carnet, précédées une seule fois de l'étiquette « non vérifié ». */
  /* La première ligne est le danger principal, déjà écrit en entier en tête de l'onglet Sécurité (data-main : elle n'est
     pas répétée dans « À surveiller », fiche.css). Sans danger listé, « Danger non évalué » est déjà le titre de l’onglet :
     data-unrated ne le répète pas, la consigne reste. */
  /* 30 nov. : une ligne par danger, pictogramme et couleur de sa famille à gauche, phrase entière à droite, jamais
     repliée (dangerLine). Les tuiles d'un mot du 29 nov. cachaient la phrase et la rangeaient parfois sous un faux nom. */
  const dangerOk=d=>Array.isArray(d)&&typeof d[1]==='string'&&d[1].trim()!=='';
  const dangerRow=(d,i)=>dangerLine(d[0],d[1],i===0);
  const ownDangers=(Array.isArray(s.dangers)?s.dangers:[]).filter(dangerOk);
  const carnetDangers=!ownDangers.length&&s.carnet&&Array.isArray(s.carnet.dangers)?s.carnet.dangers.filter(dangerOk):[];
  document.getElementById('dDangers').innerHTML=ownDangers.map(dangerRow).join('')||(carnetDangers.length?carnetTag()+carnetDangers.map(dangerRow).join(''):'')||'<p data-unrated><b>Danger non évalué</b></p><p>Vérifie les consignes locales avant ta sortie.</p>';
  /* La fiche s'ouvre sur son accueil (photo, chiffres, médaillons) ; les prévisions détaillées repartent fermées. */
  document.querySelector('#detail .dcat[data-cat="meteo"]')?.removeAttribute('data-forecast');
  detailShowPage('',{instant:true,noFocus:true});
  /* Les modules annexes (communauté, guide, carte) ne doivent jamais bloquer l’ouverture de la fiche. */
  try{window.OceanCommunity?.mountSpot(id);}catch(e){console.warn('community',e);}
  try{window.OceanSpotGuide?.update(s);}catch(e){console.warn('guide',e);}
  try{window.OceanSpotData?.update(s);}catch(e){console.warn('data',e);}
  go('detail');
}
function renderSpotSource(s){
  const host=document.getElementById('dSource');if(!host)return;
  host.replaceChildren();
  const source=s.source||window.OCEAN_SPOT_SOURCES?.[s.id];
  const checked=s.reviewed||source?.reviewed;
  if(!source?.url||!/^https:\/\//i.test(source.url)){
    host.textContent=s.custom?'Spot privé enregistré sur cet appareil, informations non vérifiées.':'Informations éditoriales à confirmer auprès de sources locales.';
    return;
  }
  host.append('Source : ');
  const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=source.label||'Consulter la source';
  host.append(link);
  if(checked){const v=document.createElement('span');v.textContent=`Vérifié le ${new Date(checked+'T12:00:00Z').toLocaleDateString('fr-FR')}`;host.append('. ',v);}
}
function chalButton(ch,kind,i){
  var P=window.OceanProgress,done=P&&P.chalDone(ch.id),g=P&&P.goal(ch.id,{sessions:sessions});
  var bar='';
  if(g&&!done){var pc=Math.min(100,Math.round(g.cur/g.max*100));bar='<div class="progressbar" role="progressbar" aria-valuemin="0" aria-valuemax="'+g.max+'" aria-valuenow="'+Math.min(g.cur,g.max)+'" aria-label="'+esc(g.unit)+'"><i style="width:'+pc+'%"></i></div><span class="chal-goal">'+Math.min(g.cur,g.max)+' / '+g.max+' '+esc(g.unit)+'</span>';}
  var ready=!g||g.cur>=g.max;
  var fn=kind==='eco'?'claimEco(this,'+i+')':'claimChallenge(this,'+i+')';
  var btn='<button type="button" class="chal-btn '+(done?'done':'')+(!done&&!ready?' pending':'')+'" onclick="'+fn+'"'+(done?' aria-disabled="true"':'')+'>'+(done?'✓ Fait':(ready?'Valider':'En cours'))+'</button>';
  return {bar:bar,btn:btn,done:done};
}
function renderChallenges(){
  const c=(ch,i)=>{const b=chalButton(ch,'surf',i);return `<div class="chal${b.done?' is-done':''}">
    <div class="chal-ic" style="background:${ch.bg};color:${ch.color}">${uic(ch.ic)}</div>
    <div class="chal-body"><h4>${ch.title}</h4><p>${ch.desc}</p>
      <span class="chal-xp">+${ch.xp} XP</span>
      ${b.bar}
    </div>
    ${b.btn}
  </div>`;};
  const e=(ch,i)=>{const b=chalButton(ch,'eco',i);return `<div class="chal eco${b.done?' is-done':''}">
    <div class="chal-ic" style="background:${ch.bg};color:${ch.color}">${uic(ch.ic)}</div>
    <div class="chal-body"><h4>${ch.title}</h4><p>${ch.desc}</p>
      <span class="chal-xp">+${ch.xp} XP</span>
      ${b.bar}
    </div>
    ${b.btn}
    <details class="chal-why"><summary>${uic('feuille')}<b>Pourquoi ça compte</b></summary><span>${ch.why}</span></details>
  </div>`;};
  document.getElementById('ecoChallenges').innerHTML=ECO.map(e).join('');
  document.getElementById('surfChallenges').innerHTML=SURF.map(c).join('');
  try{chalShow(document.querySelector('#challenges .gsw button.on[data-g="b"]')?'b':'a');}catch(e){}
}
function renderBadges(){var el=document.getElementById('badges');if(!el)return;el.innerHTML=currentBadges().map(b=>`<div class="badge ${b.locked?'locked':''}" title="${esc(b.how)}"><div class="e">${b.locked?uic('cadenas'):uic(b.e)}</div><div class="n">${b.n}</div>${b.locked?`<div class="how">${esc(b.how)}</div>`:''}</div>`).join('');}
function pstatTile(svg,bg,color,v,l,on){return '<div class="pstat"'+(on?' onclick="'+on+'" style="cursor:pointer"':'')+'><div class="pstat-ic" style="background:'+bg+';color:'+color+'">'+svg+'</div><div class="pstat-v">'+v+'</div><div class="pstat-l">'+l+'</div></div>';}
function renderProfile(){
  var L=levelInfo();
  var fill=document.getElementById('profXpFill');if(fill)fill.style.width=L.pct+'%';
  var xt=document.getElementById('profXpText');if(xt)xt.textContent=L.max?`${L.title}, ${xp} XP, niveau maximum atteint`:`${L.title}, ${xp} XP, plus que ${L.remain} XP avant le niveau ${L.next.n}`;
  var pl=document.getElementById('profLevel');if(pl)pl.textContent=`Niv. ${L.n}`;
  var sk=window.OceanProgress?OceanProgress.streak():0;var ps=document.getElementById('profStreak');if(ps)ps.textContent=sk;var psl=document.getElementById('profStreakLab');if(psl)psl.textContent=sk>1?'jours d’affilée':(window.obT?obT('jour'):'jour');
  var rt=document.getElementById('profTrips');if(rt)rt.textContent=window.OceanTrips?OceanTrips.count():0;
  var appB=currentBadges().filter(function(b){return !b.locked;}).length;
  var quizB=0;try{quizB=quizLoad().badges.length;}catch(e){}
  var bt=document.getElementById('profBadges');if(bt)bt.textContent=(appB+quizB);
  var spotsSet={};sessions.forEach(function(s){spotsSet[s.spot]=1;});
  var grid=document.getElementById('profStats');
  if(grid)grid.innerHTML=pstatTile(sportIcon(activeSport||'surf'),'var(--k-blue)','var(--k-blue-ink)',sessions.length,'Sessions')+pstatTile(PIN_ICON,'var(--k-blue)','var(--k-blue-ink)',Object.keys(spotsSet).length,'Spots visités')+pstatTile(LEAF_ICON,'var(--k-green)','var(--k-green-ink)',ecoLog.length,'Gestes écolo','showEcoLog()')+pstatTile(HEART_ICON,'var(--k-pink)','var(--k-pink-ink)',favs.size,'Favoris','openFavorites()');
  renderArchivedFavorites();
}
function renderArchivedFavorites(){
  const host=document.getElementById('archivedFavorites');if(!host)return;
  const rows=[...favs].map(id=>window.OceanLegacySpots?.archive(id)).filter(row=>row&&!window.OceanLegacySpots?.canonicalId(row.id));
  host.hidden=!rows.length;
  host.innerHTML=rows.length?'<h2>Favoris archivés</h2><p>Ces lieux ne figurent plus dans le catalogue vérifié. Tu peux retrouver leur nom ici.</p>'
    +rows.map(row=>`<div class="archived-favorite"><span><b>${esc(row.name)}</b><small>${esc(row.loc)}</small></span><button type="button" data-archived-favorite="${esc(row.id)}" aria-label="Retirer ${esc(row.name)} des favoris">Retirer</button></div>`).join(''):'';
  if(!host.dataset.bound){host.dataset.bound='1';host.addEventListener('click',event=>{const button=event.target.closest('[data-archived-favorite]');if(!button)return;favs.delete(button.dataset.archivedFavorite);saveState();renderProfile();toast('Favori archivé retiré');});}
}
function renderQuizBadges(){var el=document.getElementById('quizBadgesProfile');if(!el||typeof QUIZ_CATS==='undefined')return;var d=quizLoad();
  el.innerHTML=QUIZ_CATS.filter(function(c){return c.id!=='tout';}).map(function(c){var got=d.badges.indexOf(c.id)>=0;return '<div class="qb '+(got?'got':'')+'"><div class="qb-e">'+(got?'🏅':c.emoji)+'</div><div class="qb-n">'+`Expert ${c.label}`+'</div><div class="qb-s">'+(got?'Débloqué ✓':'Sans-faute requis')+'</div></div>';}).join('');}
function renderSessions(){
  const el=document.getElementById('sessions');if(!el)return;
  el.innerHTML=sessions.length?sessions.slice(0,8).map(function(s){var em=(s.act&&typeof SPORTMAP!=='undefined'&&SPORTMAP[s.act])?sportIcon(s.act):sportIcon('surf');return '<div class="sess"><div class="si">'+em+'</div><div class="sn">'+esc(s.spot)+'</div><div class="sd">'+esc(s.ts?new Date(s.ts).toLocaleDateString('fr-FR',{day:'numeric',month:'short'}):s.date)+'</div></div>';}).join(''):'<div class="sess-empty"><img src="assets/poulpy/adulte/surfeur.webp" alt="" width="64" height="64" loading="lazy"><div><b>Ton carnet t’attend.</b><p>Sur la fiche d’un spot, touche « J’ai surfé ici » pour y noter ta première session.</p><button type="button" class="sess-empty-btn" onclick="go(\'spots\')">Choisir un spot</button></div></div>';
  renderSessionStats();
}
function renderSessionStats(){
  var el=document.getElementById('sessionStats');if(!el)return;
  el.hidden=!sessions.length;
  var total=sessions.length,spots={},acts={};
  sessions.forEach(function(s){spots[s.spot]=1;if(s.act)acts[s.act]=(acts[s.act]||0)+1;});
  var nspots=Object.keys(spots).length;
  var fav=Object.keys(acts).sort(function(a,b){return acts[b]-acts[a];})[0];
  var favLab=(fav&&typeof SPORTMAP!=='undefined'&&SPORTMAP[fav])?(sportIcon(fav)+' '+SPORTMAP[fav].label):'—';
  el.innerHTML='<div class="ss-item"><b>'+total+'</b><span>sessions</span></div><div class="ss-item"><b>'+nspots+'</b><span>spots</span></div><div class="ss-item"><b class="ss-act">'+favLab+'</b><span>activité préférée</span></div>';
}
/* ===== Réglages / personnalisation ===== */
function openSettings(section){renderMyChoice(true);try{window.OceanUnits?.syncSettings();}catch(e){}var i=document.getElementById('setName');if(i)i.value=shownName();var r=document.getElementById('setReduce');if(r)r.checked=document.body.classList.contains('reduce-motion');document.getElementById('settingsModal').classList.add('open');
  /* Depuis le profil : la section « Mon sport et mon niveau » s’affiche d’emblée. */
  if(section==='sport')requestAnimationFrame(()=>{const m=document.getElementById('setMine');if(m)m.scrollIntoView({block:'start'});});}
function closeSettings(){document.getElementById('settingsModal').classList.remove('open');}
function saveName(){var v=(document.getElementById('setName').value||'').trim();if(!v){toast('Entre un prénom 🐙');return;}/* Défaut enregistré sans changement : il reste le défaut (et suit la langue). */if(userName==='Explorateur'&&v===shownName())v='Explorateur';userName=v.slice(0,18);applyName();saveState();toast('Prénom enregistré ✅');closeSettings();}
function toggleReduceMotion(on){document.body.classList.toggle('reduce-motion',!!on);try{localStorage.setItem('oceanbuddy_reduce',on?'1':'0');}catch(e){}try{window.OceanTheme?.refresh?.();}catch(e){}}
async function resetProgress(){const q='Réinitialiser toute ta progression (XP, favoris, sessions, quiz) ?';if(!(await (window.OceanConfirm?OceanConfirm(q,{ok:'Réinitialiser',danger:true}):Promise.resolve(window.confirm(q)))))return;try{localStorage.removeItem(STORE_KEY);localStorage.removeItem('oceanbuddy_quiz_v1');localStorage.removeItem('oceanbuddy_progress_v1');localStorage.removeItem('oceanbuddy_badge_dates');localStorage.removeItem('oceanbuddy_daily');}catch(e){}await window.OceanMobile?.persist();location.reload();}

/* ================= HOME DASHBOARD ================= */
function recommendedSpot(){
  const bySport=s=>!activeSport||spotSports(s).includes(activeSport);
  let pool=SPOTS.filter(s=>bySport(s)&&(!chosenLevel||s.level===chosenLevel));
  if(!pool.length)pool=SPOTS.filter(bySport);
  if(!pool.length)pool=SPOTS;
  const reviewed=pool.filter(s=>s.editorialStatus==='reviewed');
  if(reviewed.length)pool=reviewed;
  const day=Math.floor(Date.now()/86400000);
  return pool[day%pool.length];
}
function setTodayPhoto(s){
  /* Meme principe que le hero de la fiche : la photo arrive en fondu PAR-DESSUS
     le dessin, qui n'est jamais retire. */
  var img=document.getElementById('todayPhoto'),
      cr=document.getElementById('todayCredit'),
      pu=(typeof spotPhotoUrl==='function')?spotPhotoUrl(s.id,720):null;
  if(img){
    img.classList.remove('on');
    if(pu){
      img.onload=function(){img.classList.add('on');};
      img.onerror=function(){img.classList.remove('on');};
      img.src=pu;
    }
  }
  if(cr)cr.textContent=(typeof spotPhotoCredit==='function'&&pu)?spotPhotoCredit(s.id):'';
}
function renderToday(){
  const s=recommendedSpot();
  queuePreviewCondition(s.id);
  const conditions=LIVE[s.id]||{};
  const dateStr=new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
  const todaySport=activeSport||spotSports(s)[0];
  const actLab=`${sportIcon(todaySport)} ${SPORTMAP[todaySport].label}`;
  document.getElementById('todayCard').innerHTML=`
    <div class="today-head"><span class="t"><span class="th"><svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.3"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.2 5.2l1.8 1.8M17 17l1.8 1.8M18.8 5.2 17 7M7 17l-1.8 1.8"/></svg> Le spot du jour</span></span><span class="d">${dateStr}</span></div>
    <div class="today-hero" onclick="openSpot(${esc(JSON.stringify(String(s.id)))})">
      ${scene(s,false)}
      <img class="th-photo" id="todayPhoto" alt="" decoding="async">
      <div class="th-shade"></div>
      <div class="th-note">À découvrir</div>
      <div class="th-credit" id="todayCredit"></div>
      <div class="th-cap">
        <div class="nm">${esc(s.name.split(' — ')[0])}</div>
        <div class="rc"><span>${actLab}</span>, <span>${(typeof LVLTXT!=='undefined'&&LVLTXT[s.level])||s.level}</span></div>
      </div>
      <div class="cond-row">
        <div class="cond">${icoWind()}<div class="cv">${ud(conditions.wind||'—')}</div><div class="cl">Vent</div></div>
        <div class="cond">${icoSwell()}<div class="cv">${ud(conditions.swell||'—')}</div><div class="cl">Houle</div></div>
        <div class="cond">${icoTemp()}<div class="cv">${ud(conditions.temp||'—')}</div><div class="cl">Eau</div></div>
        ${conditions.tide&&!/^[\s–—-]*$/.test(conditions.tide)?`<div class="cond">${icoTide()}<div class="cv small">${conditions.tide}</div><div class="cl">Marée</div></div>`:''}
      </div>
    </div>
    <div class="today-why" onclick="popPoulpy()">
      <svg class="poulpy-mini" id="octo" viewBox="0 0 140 140"></svg>
      <p id="octoBubble"></p>
    </div>`;
  setTodayPhoto(s);
  /* Poulpy vit maintenant DANS la carte : il explique le choix, la carte le nomme. */
  var _o=document.getElementById('octo');
  if(_o)_o.innerHTML=poulpySVG();
  var _ob=document.getElementById('octoBubble');
  if(_ob)_ob.textContent='Un lieu à découvrir et à garder dans ton prochain voyage. Consulte les conditions avant ta sortie.';
  window.__obKeep=false;
}
function renderForecast(){
  document.getElementById('fcBest').textContent='Prévisions indisponibles pour le moment';
  document.getElementById('fcBars').innerHTML='<p class="field-forecast-empty">La houle s’affichera lorsque les données du modèle seront disponibles.</p>';
}
function cardinal(deg){if(deg==null||isNaN(deg))return '';return ((window.OB_I18N&&OB_I18N.lang!=='fr')?['N','NE','E','SE','S','SW','W','NW']:['N','NE','E','SE','S','SO','O','NO'])[Math.round(deg/45)%8];}
function isInland(s){return ['lake','inland'].includes(s?.waterType);}
/* Météo d’un spot côtier : maille « mer » d’Open-Meteo (sinon la maille du relief voisin donnait 22 °C à Bora Bora). */
/* Unités choisies (Réglages : nœuds, pieds, °F) : les relevés restent écrits en métrique (« 12 km/h NO », « 1,8 m », « 17 °C »),
   seul l’affichage les convertit (units-model.js). Sans le module, la chaîne telle quelle. */
function ud(v){return window.OceanUnits&&typeof v==='string'?window.OceanUnits.showText(v):v;}
function meteoCell(s){return isInland(s)?'land':'sea';}
/* Aperçus de conditions : réponses gardées 30 min et pause de 2 min après un refus (429/503) du service. */
var meteoPauseUntil=0;
/* Travail non urgent (cache, accueil caché) : au repos du fil principal, pas pendant un défilement. */
function whenIdle(fn){try{if(window.requestIdleCallback)requestIdleCallback(()=>fn(),{timeout:1500});else setTimeout(fn,200);}catch(e){fn();}}
/* Réponse reprise du cache de session : son heure de relevé réelle (et non celle de la lecture) suit les données. */
const meteoTimes=new WeakMap();
function meteoCached(url,force){
  const key='oceanbuddy_meteo:'+url;
  /* force : tirer pour rafraîchir (accueil) redemande le service sans reprendre la réponse gardée 30 min. */
  try{const hit=force?null:JSON.parse(sessionStorage.getItem(key)||'null');if(hit&&Date.now()-hit.t<18e5){if(hit.d&&typeof hit.d==='object')meteoTimes.set(hit.d,hit.t);return Promise.resolve(hit.d);}}catch(e){}
  if(Date.now()<meteoPauseUntil)return Promise.resolve(null);
  return fetch(url).then(r=>{if(r.status===429||r.status===503){meteoPauseUntil=Date.now()+12e4;throw Error('busy');}if(!r.ok)throw Error('Conditions indisponibles');return r.json();})
    .then(d=>{const t=Date.now();whenIdle(()=>{try{sessionStorage.setItem(key,JSON.stringify({t,d}));}catch(e){}});return d;}).catch(()=>null);
}
function renderConditions(s,live){
  const wind=ud(live?.wind||'—'),swell=ud(live?.swell||'—'),temp=ud(live?.temp||'—'),tide=live?.tide||'—';
  document.getElementById('dWeather').innerHTML=`
    <div class="wc">${icoWind()}<div class="v" style="font-size:12px">${wind}</div><div class="l">Vent</div></div>
    <div class="wc">${icoSwell()}<div class="v">${isInland(s)?'—':swell}</div><div class="l">${isInland(s)?'Houle marine non applicable':'Houle'}</div></div>
    <div class="wc">${icoTemp()}<div class="v">${isInland(s)?'—':temp}</div><div class="l">${isInland(s)?'Température de l’eau non disponible':'Eau'}</div></div>
    <div class="wc">${icoTide()}<div class="v" style="font-size:10.5px;">${isInland(s)?'—':tide}</div><div class="l">${isInland(s)?'Sans marée océanique':'Marée'}</div></div>`;
  window.OceanImmersion?.refreshConditions(s,live);
  try{window.OceanSpotData?.live(s,live);}catch(e){}
  const head=document.getElementById('dCondHead');
  if(head){
    /* Heure du relevé, ou sa date si ce n’est pas aujourd’hui (même texte que « Maintenant », spot-before.js). */
    const stamp=live?.fetchedAt?(window.OceanBefore?.stamp?.(live.fetchedAt)||''):'';
    head.textContent=live?(isInland(s)?'Plan d’eau intérieur, vent Open-Meteo':'Prévisions du modèle Open-Meteo')+(stamp?', '+stamp:''):'Chargement…';
  }
}
function tideFromMarine(mar){
  const hh=(mar&&mar.hourly)||{};const t=hh.time||[],lv=hh.sea_level_height_msl||[];
  if(!t.length||!lv.length)return null;
  /* heures locales au spot : sans tideMs() on cherchait "maintenant" dans le
     fuseau du lecteur et le sens de la maree pouvait etre inverse. */
  const off=tideOffset(mar);
  const now=Date.now();let idx=0,best=Infinity;
  for(let i=0;i<t.length;i++){const d=Math.abs(tideMs(t[i],off)-now);if(d<best){best=d;idx=i;}}
  const cur=lv[idx];if(cur==null)return null;
  let nx=null;for(let i=idx+1;i<lv.length;i++){if(lv[i]!=null){nx=lv[i];break;}}
  let pv=null;for(let i=idx-1;i>=0;i--){if(lv[i]!=null){pv=lv[i];break;}}
  const rising=nx!=null?nx>cur:(pv!=null?cur>pv:true);
  return rising?'Montante':'Descendante';
}
/* Courbe du niveau modélisé autour de « maintenant » (lot 1) : 6 heures avant, 12 heures après, ramenées de 0 (le plus bas de la
   fenêtre) à 1 (le plus haut). Rien d'autre n'en sort : ni heure ni hauteur, donc aucune heure de pleine ou basse mer
   (Open-Meteo le déconseille près des côtes ; tests/spot-weather-model.test.js). null si le niveau n'est pas dans la réponse. */
function tideSeries(mar){
  const hh=(mar&&mar.hourly)||{};const t=hh.time||[],lv=hh.sea_level_height_msl||[];
  if(t.length<6||lv.length<6)return null;
  const off=tideOffset(mar),now=Date.now();let idx=0,best=Infinity;
  for(let i=0;i<t.length;i++){const d=Math.abs(tideMs(t[i],off)-now);if(d<best){best=d;idx=i;}}
  const pts=[];let at=-1;
  for(let i=Math.max(0,idx-6);i<=Math.min(lv.length-1,idx+12);i++){if(lv[i]==null||!Number.isFinite(+lv[i]))continue;if(i===idx)at=pts.length;pts.push(+lv[i]);}
  if(pts.length<6||at<0)return null;
  const lo=Math.min(...pts),hi=Math.max(...pts),span=hi-lo;
  return {pts:pts.map(v=>span>0.02?+((v-lo)/span).toFixed(3):0.5),now:at};
}
/* Conditions du moment de la fiche (vent, houle, eau, marée). Open-meteo répond parfois 503 : une partie refusée (statut
   d’erreur, réseau coupé, réponse illisible) est redemandée UNE fois, quelques secondes plus tard, et seule
   (SpotWeatherModel.retrier) ; l’écran garde « Chargement… » entre-temps et les parties reçues restent affichées. Si rien
   n’arrive : « Indisponible » et « Réessayer » dans « Maintenant » (Avant d’y aller) et en tête de l’onglet Conditions.
   Un toucher = un essai, jamais deux à la fois ; aucune autre reprise automatique. */
let nowTry=null,nowFailed=false;
function fetchConditions(s){
  if(nowTry)nowTry.stop();nowTry=null;nowFailed=false;
  const c=COORDS[s.id];if(!c){conditionsNone();return;}
  const inland=isInland(s),got={};
  const part=(k,url)=>got[k]?Promise.resolve(got[k]):fetch(url).then(r=>{if(!r.ok)throw Error('meteo-http-'+r.status);return r.json();}).then(d=>(got[k]=d||{}));
  const attempt=()=>Promise.all([
    part('w',`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=wind_speed_10m,wind_direction_10m,temperature_2m&wind_speed_unit=kmh&timezone=auto&cell_selection=${meteoCell(s)}`).catch(()=>null),
    inland?Promise.resolve({}):part('m',`https://marine-api.open-meteo.com/v1/marine?latitude=${c.lat}&longitude=${c.lon}&current=wave_height,wave_period,wave_direction,sea_surface_temperature,ocean_current_velocity,ocean_current_direction&hourly=sea_level_height_msl&forecast_days=2&timezone=auto`).catch(()=>null)
  ]).then(([w,mar])=>{
    if(currentSpot!==s.id)return;
    const shown=showConditions(s,w||{},mar||{});
    if(!w||!mar)throw Error('meteo-partielle');
    /* Réponses reçues mais vides : comme avant, « Prévision indisponible pour le moment ». */
    if(!shown&&!LIVE[s.id]?.live){window.OceanBefore?.live(s,null);conditionsNone();}
  });
  const W=window.SpotWeatherModel;
  if(!W||!W.retrier){attempt().catch(()=>{if(currentSpot===s.id&&!LIVE[s.id]?.live)window.OceanBefore?.live(s,null);});return;}
  const tryer=nowTry=W.retrier(attempt,state=>{
    if(nowTry!==tryer||currentSpot!==s.id)return;
    nowFailed=state==='failed';
    if(state==='busy')conditionsWait(s);
    else if(state==='failed'&&!LIVE[s.id]?.live)conditionsFailed(s);
  });
  tryer.start();
}
/* Tête de l’onglet Conditions : « Chargement… » à l’ouverture (une ligne, comme l’échec), puis l’heure du relevé ; sans
   position vérifiée ou sans donnée dans la réponse, le message d’avant. */
function conditionsNone(){
  const head=document.getElementById('dCondHead');
  if(head)head.textContent='Prévisions du modèle indisponibles pour le moment';
}
/* Échec après la reprise : « Indisponible » et « Réessayer », sur une ligne, dans les cases des conditions du moment. */
function conditionsFailed(s){
  try{window.OceanBefore?.retry(s,'live','now');}catch(e){}
  const head=document.getElementById('dCondHead');
  if(head)head.innerHTML='<span>Indisponible</span><button type="button" class="ob-retry" data-weather-retry="now">Réessayer</button>';
  try{window.OceanBefore?.oneRetry?.();}catch(e){}
}
/* Toucher « Réessayer » : les cases qui montraient l’échec repassent à « Chargement… » (jamais celles qui ont des données). */
function conditionsWait(s){
  try{window.OceanBefore?.wait(s,'live');}catch(e){}
  const head=document.getElementById('dCondHead');
  if(head&&head.querySelector('[data-weather-retry]'))head.textContent='Chargement…';
}
/* Un seul bouton « Réessayer » dans la fiche (OceanBefore.oneRetry) : il relance aussi les conditions du moment si elles ont échoué. */
document.addEventListener('click',e=>{if(e.target.closest?.('[data-weather-retry]')&&nowTry&&nowFailed)nowTry.again();});
/* Affiche ce que les réponses contiennent ; renvoie false quand il n’y a aucune donnée (rien n’est alors touché). */
function showConditions(s,w,mar){
  const wc=w.current||{},mc=mar.current||{};
  const ws=wc.wind_speed_10m,wd=wc.wind_direction_10m,wv=mc.wave_height,sst=mc.sea_surface_temperature;
  const tide=tideFromMarine(mar);
  if(ws==null&&wv==null&&sst==null&&!tide)return false;
  const o={
    wind:ws!=null?(`${Math.round(ws)} km/h ${cardinal(wd)}`).trim():'—',
    swell:wv!=null?`${num1(+wv)} m`:'—',
    temp:sst!=null?`${Math.round(sst)} °C`:'—',
    current:mc.ocean_current_velocity!=null?`${num1(+mc.ocean_current_velocity)} km/h ${cardinal(mc.ocean_current_direction)}`:'—',
    currentK:mc.ocean_current_velocity!=null?+mc.ocean_current_velocity:null,
    /* Période et direction de la houle du jour (modèle Open-Meteo, au large) : lues par « Lire les conditions ». */
    period:mc.wave_period!=null?`${num1(+mc.wave_period)} s`:'—',periodS:mc.wave_period!=null?+mc.wave_period:null,
    swellDir:mc.wave_direction!=null?cardinal(mc.wave_direction):'—',swellDirDeg:mc.wave_direction!=null?+mc.wave_direction:null,
    tide:tide||'—',tideCurve:tide?tideSeries(mar):null,live:true,fetchedAt:Date.now(),
    /* Valeurs brutes du moment, pour la scène de Conditions (« Maintenant » plutôt que le maximum du jour). */
    waveM:wv!=null?+wv:null,windK:ws!=null?+ws:null,windDeg:wd!=null?+wd:null,airC:wc.temperature_2m!=null?+wc.temperature_2m:null
  };
  LIVE[s.id]=Object.assign(LIVE[s.id]||{},o);
  renderConditions(s,o);
  window.OceanExperience?.refreshConditions(s,o,mar);
  window.OceanBefore?.live(s,o);
  return true;
}
function num1(v){ return typeof obNum==='function'?obNum(v,1):v.toFixed(1); }
/* Unités changées dans Réglages : les conditions de la fiche ouverte et la carte du jour sont réécrites, sans nouvel appel. */
document.addEventListener('ocean:units',()=>{
  try{const s=currentSpot&&SPOTS.find(x=>x.id===currentSpot),L=s&&LIVE[s.id];if(s&&L&&L.live){renderConditions(s,L);window.OceanBefore?.live(s,L);}}catch(e){}
  try{if(typeof renderToday==='function'&&document.getElementById('todayCard')?.firstChild)renderToday();}catch(e){}
});
/* SITUER un instant : l'heure murale du spot (timezone=auto) convertie en instant reel grace a
   utc_offset_seconds. Sert seulement a trouver le point "maintenant" pour le sens montant/descendant
   du niveau modelise : aucun horaire de pleine ou basse mer n'est affiche (Open-Meteo le deconseille pres des cotes). */
function tideMs(iso,off){
  if(!iso)return NaN;
  if(/(Z|[+\-]\d\d:?\d\d)$/.test(iso.slice(10)))return new Date(iso).getTime(); /* fuseau explicite */
  var m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(iso);
  if(!m)return new Date(iso).getTime();
  return Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5])-(off||0)*1000;
}
function tideOffset(mar){
  var o=mar&&mar.utc_offset_seconds;
  return (typeof o==='number')?o:-new Date().getTimezoneOffset()*60;
}
function watchConditionCards(){
  if(conditionObserver)conditionObserver.disconnect();
  const cards=document.querySelectorAll('#spotList .spot[data-spot-id],#homeSpots .spot[data-spot-id]');
  if(!('IntersectionObserver' in window)){
    [...cards].slice(0,4).forEach(card=>queuePreviewCondition(card.dataset.spotId));
    return;
  }
  conditionObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{if(entry.isIntersecting){conditionObserver.unobserve(entry.target);queuePreviewCondition(entry.target.dataset.spotId);}});
  },{rootMargin:'240px'});
  cards.forEach(card=>conditionObserver.observe(card));
}
function queuePreviewCondition(id){
  if(!COORDS[id]||conditionPending.has(id))return;
  const now=Date.now();
  if(LIVE[id]?.fetchedAt&&now-LIVE[id].fetchedAt<CONDITION_TTL)return;
  if(now-(conditionAttempted.get(id)||0)<5*60*1000)return;
  conditionQueue.add(id);
  if(!conditionTimer)conditionTimer=setTimeout(flushPreviewConditions,120);
}
/* Pendant un défilement, les prévisions attendent la fin du geste (banc creme-logo : leurs réponses
   tombaient au milieu du défilement de l’Explorer). */
let wrapScrolledAt=0;
document.getElementById('screenWrap')?.addEventListener('scroll',()=>{wrapScrolledAt=performance.now();},{passive:true});
async function flushPreviewConditions(){
  conditionTimer=null;
  if(performance.now()-wrapScrolledAt<250){conditionTimer=setTimeout(flushPreviewConditions,250);return;}
  const ids=[...conditionQueue].slice(0,8);
  ids.forEach(id=>{conditionQueue.delete(id);conditionPending.add(id);conditionAttempted.set(id,Date.now());});
  if(!ids.length)return;
  try{await fetchPreviewConditions(ids.map(id=>SPOTS.find(s=>s.id===id)).filter(Boolean));}
  catch(_){/* Forecasts are optional; the catalogue remains usable offline. */}
  finally{
    ids.forEach(id=>conditionPending.delete(id));
    if(conditionQueue.size)conditionTimer=setTimeout(flushPreviewConditions,200);
  }
}
async function fetchPreviewConditions(spots){
  if(!spots.length)return;
  const lats=spots.map(s=>COORDS[s.id].lat).join(','),lons=spots.map(s=>COORDS[s.id].lon).join(',');
  const marine=spots.filter(s=>!isInland(s)),marineIndex=new Map(marine.map((s,i)=>[s.id,i]));
  const mlats=marine.map(s=>COORDS[s.id].lat).join(','),mlons=marine.map(s=>COORDS[s.id].lon).join(',');
  const load=meteoCached;
  const cell=spots.some(isInland)?'nearest':'sea';
  const [weather,sea]=await Promise.all([
    load(`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&timezone=auto&cell_selection=${cell}`),
    marine.length?load(`https://marine-api.open-meteo.com/v1/marine?latitude=${mlats}&longitude=${mlons}&current=wave_height,sea_surface_temperature&timezone=auto`):Promise.resolve([])
  ]);
  const wa=weather?(Array.isArray(weather)?weather:[weather]):[],ma=sea?(Array.isArray(sea)?sea:[sea]):[];
  const fetchedAt=Math.min(...[weather,sea].map(d=>(d&&typeof d==='object'&&meteoTimes.get(d))||Date.now()));
  let updated=false;
  const cards=new Map();document.querySelectorAll('.spot[data-spot-id]').forEach(card=>{const l=cards.get(card.dataset.spotId);if(l)l.push(card);else cards.set(card.dataset.spotId,[card]);});
  spots.forEach((s,index)=>{
    const wc=(wa[index]||{}).current||{},mc=(ma[marineIndex.get(s.id)]||{}).current||{},data={};
    if(wc.wind_speed_10m!=null){data.wind=(`${Math.round(wc.wind_speed_10m)} km/h ${cardinal(wc.wind_direction_10m)}`).trim();data.windK=Math.round(wc.wind_speed_10m);}
    if(mc.wave_height!=null){data.swell=`${typeof obNum==='function'?obNum(+mc.wave_height,1):(+mc.wave_height).toFixed(1)} m`;data.waveM=+mc.wave_height;}
    if(mc.sea_surface_temperature!=null)data.temp=`${Math.round(mc.sea_surface_temperature)} °C`;
    if(!Object.keys(data).length)return;
    LIVE[s.id]=Object.assign(LIVE[s.id]||{},data,{live:true,fetchedAt});
    (cards.get(s.id)||[]).forEach(card=>{const meta=card.querySelector('.spot-meta');if(meta)meta.innerHTML=spotCardMeta(s);});
    updated=true;
  });
  if(updated)refreshLiveHome();
}
/* Les lots de prévisions arrivent par vagues : l’accueil (chiffres, « aujourd’hui », Poulpy) est remis à jour une fois,
   au repos, au lieu d’une fois par lot pendant le défilement d’un autre écran. */
let liveHomeQueued=false;
function refreshLiveHome(){
  if(liveHomeQueued)return;liveHomeQueued=true;
  whenIdle(()=>{liveHomeQueued=false;renderLiveTop();renderToday();window.OceanPoulpy?.refresh();});
}
function renderLiveTop(){
  const el=document.getElementById('liveTop');if(!el)return;
  const candidates=SPOTS.filter(s=>!activeSport||spotSports(s).includes(activeSport));
  const available=candidates.filter(s=>LIVE[s.id]?.live);
  const live=available.length>=2;
  const list=(live?available:candidates).slice(0,3);
  document.getElementById('liveTopTitle').textContent=live?'La mer en chiffres':'À découvrir';
  el.innerHTML=list.map(s=>{
    const L=LIVE[s.id]||{};
    const detail=live?[L.swell,L.wind,L.temp].filter(Boolean).map(ud).join(', '):s.loc;
    return `<button class="lt-row" onclick="openSpot(${esc(JSON.stringify(String(s.id)))})"><span class="lt-info"><b>${esc(s.name.split(' — ')[0])}</b><span>${esc(detail)}</span></span><span class="lt-badge lt-ref">Voir</span></button>`;
  }).join('')+(live?'<p class="lt-note">Prévisions du modèle Open-Meteo.</p>':'');
}
function dayLabel(iso,i){if(i===0)return 'Auj';const d=new Date(iso);
  if(window.OB_I18N&&OB_I18N.lang!=='fr'){try{const w=new Intl.DateTimeFormat(OB_I18N.locale,{weekday:'short'}).format(d).replace(/\.$/,'');return w.charAt(0).toUpperCase()+w.slice(1);}catch(e){}}
  return ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'][d.getDay()]||'J+'+i;}
function renderForecastBars(barsId,bestId,days,vals,opt){
  opt=opt||{};var unit=opt.unit||'m',dec=unit==='km/h'?0:1;
  var max=Math.max.apply(null,vals)||1;
  var bi=opt.best==='min'?vals.indexOf(Math.min.apply(null,vals)):vals.indexOf(Math.max.apply(null,vals));
  if(bestId)document.getElementById(bestId).innerHTML=(opt.liveOn?'<span class="live-badge"><i></i>'+(opt.badge||'Modèle Open-Meteo')+'</span>':'🤙 ')+(opt.bestLabel||'Houle la plus haute')+' : <b>'+days[bi]+'</b>, '+vals[bi].toFixed(dec)+' '+unit;
  document.getElementById(barsId).innerHTML=vals.map(function(v,i){var h=Math.round((v/max)*100);return '<div class="fc-col '+(i===bi?'best':'')+'"><div class="fc-val">'+(dec?num1(v):v.toFixed(0))+'</div><div class="fc-bar" style="height:'+h+'%"></div><div class="fc-day">'+days[i]+'</div></div>';}).join('');
}
async function fetchWaves(id,n){
  if(isInland(SPOTS.find(s=>s.id===id)))throw new Error('Marine forecast not applicable');
  const c=COORDS[id];if(!c)throw 0;
  const url=`https://marine-api.open-meteo.com/v1/marine?latitude=${c.lat}&longitude=${c.lon}&daily=wave_height_max&timezone=auto&forecast_days=${n}`;
  const r=await fetch(url);const j=await r.json();
  const t=j.daily.time,v=j.daily.wave_height_max;
  if(!v?.length||v.slice(0,n).some(x=>x==null||!Number.isFinite(+x)))throw new Error('Forecast unavailable');
  return {days:t.slice(0,n).map((iso,i)=>dayLabel(iso,i)),vals:v.slice(0,n).map(x=>Math.max(0,+(+x).toFixed(1)))};
}
function showForecastSkeleton(barsId,bestId){
  if(bestId)document.getElementById(bestId).innerHTML='<span class="live-badge"><i></i>Prévisions du modèle</span> chargement…';
  const hs=[55,78,62,90,70];
  document.getElementById(barsId).innerHTML=hs.map(h=>`<div class="fc-col"><div class="fc-bar skel" style="height:${h}%"></div><div class="fc-day skel" style="width:20px;height:9px;border-radius:4px">&nbsp;</div></div>`).join('');
}
var homeForecastRequest=0;
async function realHomeForecast(){
  const request=++homeForecastRequest;
  showForecastSkeleton('fcBars','fcBest');
  try{const s=recommendedSpot();const f=await fetchWaves(s.id,7);if(request!==homeForecastRequest)return;renderForecastBars('fcBars','fcBest',f.days,f.vals,{unit:'m',liveOn:true,badge:'Modèle Open-Meteo'});}
  catch(e){if(request===homeForecastRequest)renderForecast();}
}
function levelInfo(){return window.OceanProgress?OceanProgress.level(xp):{n:1,title:'Moussaillon',pct:0,remain:0,max:false,next:null};}
function renderProg(){
  const L=levelInfo();
  const el=document.getElementById('progCard');if(!el)return;
  el.innerHTML=`
    <div class="prog-medal"><div class="lv">${L.n}</div><div class="nv">NIVEAU</div></div>
    <div class="prog-left">
      <div class="pl-top"><span class="lvlnum">${esc(L.title)}</span><span class="lvlnext">${L.next?'Prochain : Niv. '+L.next.n+', '+esc(L.next.title):'Niveau maximum'}</span></div>
      <div class="progressbar" style="margin-top:9px"><i style="width:${L.pct}%"></i></div>
      <div class="pl-sub">${L.max?'Tu as tout débloqué. Continue à protéger l’océan !':'Plus que <b>'+L.remain+' XP</b> pour le niveau suivant'}</div>
    </div>
    <a class="prog-next" onclick="go('challenges')"><b>Continue à progresser</b><span>Voir mes défis</span></a>`;
  renderStreak();
}
function renderStreak(){
  const P=window.OceanProgress;if(!P)return;
  const n=P.streak(),days=P.week();
  const num=document.getElementById('streakNum'),lab=document.getElementById('streakLab'),row=document.getElementById('streakDays');
  if(num)num.textContent=n;
  if(lab)lab.textContent=n>=7?(n>1?'jours d’affilée — série de champion, bravo !':'jour'):(n<=1?'jour avec Poulpy — reviens demain pour lancer ta série !':`jours d’affilée — encore ${7-n} pour le badge 7 jours !`);
  if(row)row.innerHTML=days.map(d=>`<div class="sd${d.on?' on':''}${d.today?' today':''}"><span class="dd">${d.on?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M2 12c2.5 0 2.5-3 5-3s2.5 3 5 3 2.5-3 5-3 2.5 3 5 3"/></svg>':'·'}</span>${d.l}</div>`).join('');
}
var WAVE_ICON='<svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8.5c2.2 0 2.2-2.4 4.4-2.4S8.6 8.5 10.8 8.5 13 6.1 15.2 6.1 17.4 8.5 19.6 8.5"/><path d="M2 14c2.2 0 2.2-2.4 4.4-2.4S8.6 14 10.8 14 13 11.6 15.2 11.6 17.4 14 19.6 14"/><path d="M2 19.5c2.2 0 2.2-2.4 4.4-2.4S8.6 19.5 10.8 19.5 13 17.1 15.2 17.1 17.4 19.5 19.6 19.5"/></svg>';
function renderActivityBar(){
  const el=document.getElementById('homeActivity');if(!el)return;
  const a=activeSport?SPORTMAP[activeSport]:{emoji:'🌊',label:'Tous les sports'};
  el.innerHTML=`<span class="ab-l"><span class="th"><svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/></svg> Ton activité</span></span><span class="ab-v">${sportIcon(activeSport||'all')} ${a.label}</span><span class="ab-c">changer <svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 9.5 12 15l5.5-5.5"/></svg></span>`;
}
/* body.onb-open masque le bouton Retour de l’app : il doit tomber dès que #onb est refermé, quel que soit le chemin (finishOnb, Échap, « Retour à l’application »). */
function syncOnbOpen(){const o=document.getElementById('onb');if(!o||o.classList.contains('hide')||o.style.display==='none')document.body.classList.remove('onb-open');}
let onbWatch=false;
function openActivityGate(){
  quickGate=true;chosenSport=activeSport||'all';
  const o=document.getElementById('onb');o.style.display='';o.classList.remove('hide');document.body.classList.add('onb-open');
  if(!onbWatch&&typeof MutationObserver!=='undefined'){onbWatch=true;new MutationObserver(syncOnbOpen).observe(o,{attributes:true,attributeFilter:['style','class']});}
  const t=document.getElementById('sportStepTitle');if(t)t.textContent='Quelle activité aujourd\'hui ?';
  renderSportGuide();showStep(1);
  const sel=chosenSport;document.querySelectorAll('#sportGrid .sport-card').forEach(c=>c.classList.toggle('sel',c.dataset.sp===sel));
}
function renderHomeStats(){
  /* une seule source de vérité : le carnet de sessions, comme au profil.
     Avant, l'accueil avait 12 et 7 écrits en dur et le profil disait 3 et 3. */
  var spots={}; sessions.forEach(function(s){ spots[s.spot]=1; });
  var vals={hsSessions:sessions.length, hsSpots:Object.keys(spots).length, hsEco:ecoLog.length};
  Object.keys(vals).forEach(function(id){
    var e=document.getElementById(id); if(!e)return;
    e.setAttribute('data-count', vals[id]);
    if(e.textContent!=='0'&&+e.textContent!==vals[id]) e.textContent=vals[id];
  });
  /* la tuile « Gestes écolo » de l'accueil ouvre le carnet, comme au profil */
  var ec=document.getElementById('hsEco'), p=ec&&ec.parentElement;
  if(p&&!p.getAttribute('data-ecolink')){
    p.setAttribute('data-ecolink','1');
    p.style.cursor='pointer';
    p.addEventListener('click', showEcoLog);
  }
}
function welcomeText(){
  /* Rien d'ecrit en dur : chaque chiffre vient de l'etat de l'app. On ne
     nomme aucun spot ici — c'est le travail de la carte du jour. */
  var nb   = (typeof SPOTS!=='undefined')?SPOTS.length:0,
      ses  = (typeof sessions!=='undefined'&&sessions)?sessions.length:0,
      ges  = (typeof ecoLog!=='undefined'&&ecoLog)?ecoLog.length:0,
      rest = levelInfo().remain;
  var tete = "Moi c'est <b>Poulpy</b>, ton guide océan.";
  /* L'XP restant n'est PLUS repete ici : la barre de l'en-tete, quarante pixels
     plus haut, affiche deja « 320 / 500 XP ». Poulpy garde le carnet — ca, c'est
     a lui — et dit ce que lui seul peut dire. */
  var ctx;
  if(ses || ges){
    var b=[];
    if(ses)b.push(ses>1?`${ses} sessions`:`${ses} session`);
    if(ges)b.push(ges>1?`${ges} gestes pour l’océan`:`${ges} geste pour l’océan`);
    ctx = b.length>1 ? `${b[0]} et ${b[1]} à ton carnet.` : `${b[0]} à ton carnet.`;
  } else {
    ctx = `Explore les ${nb} spots du catalogue et prépare ton prochain voyage avec moi.`;
  }
  return '<span>' + tete + '</span> <span>' + ctx + '</span><span class="bub-cta">Pose-moi une question</span>';
}
function renderWelcome(){
  var o=document.getElementById('octoHi'), b=document.getElementById('welcomeBubble');
  if(o && !o.innerHTML)o.innerHTML=poulpySVG();
  if(!b)return;
  /* le mot de la fin d'onboarding passe devant, une seule fois */
  if(window.__obHello){ b.innerHTML=window.__obHello; window.__obHello=null; return; }
  b.innerHTML=welcomeText();
}
function renderHome(){renderWelcome();renderActivityBar();renderToday();realHomeForecast();renderProg();renderXpBar();renderLiveTop();renderHomeStats();window.OceanPoulpy?.refresh();}

/* ================= CREATURES ================= */
function cShoeShark(){return `<svg viewBox="0 0 64 64"><defs><linearGradient id="ssk" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9fb4c7"/><stop offset="100%" stop-color="#56707f"/></linearGradient></defs>
<path d="M8 28 q5 -15 27 -14 q15 1 19 9 q-7 0 -12 3 q9 3 12 10 q-11 -4 -20 -2 q-17 2 -26 -6Z" fill="url(#ssk)"/>
<path d="M28 13 q4 -9 8 -8 q-2 7 -4 10Z" fill="#4a6271"/>
<path d="M9 28 q-7 3 -9 9 q9 -1 12 -5Z" fill="#4a6271"/>
<path d="M12 30 q15 -6 30 -1 q-15 5 -30 1Z" fill="#dfe9ef"/>
<circle cx="42" cy="22" r="3.4" fill="#fff" stroke="#10130f" stroke-width="1"/><circle cx="43" cy="23" r="1.6" fill="#10130f"/>
<path d="M35 30 l2.5 2.5 2.5 -2.5 2.5 2.5 2.5 -2.5" stroke="#fff" stroke-width="1.3" fill="none"/>
<g stroke="#4a6271" stroke-width="3" stroke-linecap="round"><path d="M22 38 v6M34 40 v6"/></g>
<g transform="translate(22,48)"><path d="M-7 3 q-1 -5 4 -5 q4 0 6 3 l3 2 q2 1 0 3 l-14 0 q-1 -1 1 -3Z" fill="#fff" stroke="#1273b8" stroke-width="1"/><rect x="-7" y="5" width="15" height="2.4" rx="1" fill="#ff6f5e"/><path d="M-2 -1 q3 2 5 3" stroke="#ff6f5e" stroke-width="1.2" fill="none"/></g>
<g transform="translate(34,50)"><path d="M-7 3 q-1 -5 4 -5 q4 0 6 3 l3 2 q2 1 0 3 l-14 0 q-1 -1 1 -3Z" fill="#fff" stroke="#1273b8" stroke-width="1"/><rect x="-7" y="5" width="15" height="2.4" rx="1" fill="#ff6f5e"/><path d="M-2 -1 q3 2 5 3" stroke="#ff6f5e" stroke-width="1.2" fill="none"/></g></svg>`;}
function cPanpus(){return `<svg viewBox="0 0 64 64"><defs><radialGradient id="pap" cx="42%" cy="30%" r="72%"><stop offset="0%" stop-color="#c39ae8"/><stop offset="100%" stop-color="#7e4cc0"/></radialGradient></defs>
<ellipse cx="28" cy="56" rx="16" ry="3" fill="rgba(0,0,0,.1)"/>
<g fill="#8a59cc"><path d="M14 40 q-7 8 -7 15 q4 4 7 0 q-2 -7 5 -11Z"/><path d="M22 44 q-4 8 -2 13 q4 2 5 -2 q-2 -6 2 -9Z"/><path d="M34 44 q4 8 2 13 q-4 2 -5 -2 q2 -6 -2 -9Z"/></g>
<path d="M28 14 C16 14 11 27 11 36 C11 46 19 50 28 50 C37 50 45 46 45 36 C45 27 40 14 28 14Z" fill="url(#pap)"/>
<circle cx="23" cy="30" r="3" fill="#fff"/><circle cx="33" cy="30" r="3" fill="#fff"/><circle cx="23.5" cy="30.6" r="1.5" fill="#10130f"/><circle cx="33.5" cy="30.6" r="1.5" fill="#10130f"/>
<path d="M24 38 q4 3 8 0" stroke="#5a3a82" stroke-width="1.8" fill="none" stroke-linecap="round"/>
<path d="M43 30 q10 -2 13 -8" stroke="#8a59cc" stroke-width="5" fill="none" stroke-linecap="round"/>
<g transform="translate(56,18)"><ellipse cx="0" cy="0" rx="9" ry="4.4" fill="#3a3a3f"/><ellipse cx="0" cy="-1" rx="7" ry="3" fill="#55555c"/><rect x="6" y="-1.4" width="11" height="2.8" rx="1.4" fill="#6e4a2a" transform="rotate(-18 6 0)"/></g></svg>`;}
function cScissorCrab(){return `<svg viewBox="0 0 64 64"><defs><radialGradient id="scc" cx="50%" cy="30%" r="70%"><stop offset="0%" stop-color="#ff7d5e"/><stop offset="100%" stop-color="#d3402a"/></radialGradient></defs>
<ellipse cx="32" cy="52" rx="16" ry="2.6" fill="rgba(0,0,0,.1)"/>
<g stroke="#c4392b" stroke-width="2.6" stroke-linecap="round"><path d="M18 40 l-7 4M46 40 l7 4M21 45 l-6 3M43 45 l6 3"/></g>
<ellipse cx="32" cy="40" rx="16" ry="11" fill="url(#scc)"/>
<g stroke="#b0b6bd" stroke-width="2" fill="none" stroke-linecap="round"><path d="M16 32 l-10 -6M16 30 l-10 2"/><path d="M48 32 l10 -6M48 30 l10 2"/></g>
<g fill="#ffce54"><circle cx="7" cy="24" r="2.6"/><circle cx="6" cy="31" r="2.6"/><circle cx="57" cy="24" r="2.6"/><circle cx="58" cy="31" r="2.6"/></g>
<circle cx="26" cy="37" r="2.2" fill="#fff"/><circle cx="38" cy="37" r="2.2" fill="#fff"/><circle cx="26.4" cy="37.5" r="1.2" fill="#10130f"/><circle cx="38.4" cy="37.5" r="1.2" fill="#10130f"/>
<path d="M28 44 q4 2 8 0" stroke="#7d2018" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;}
function cBallFish(){return `<svg viewBox="0 0 64 64"><defs><radialGradient id="bf" cx="42%" cy="32%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#cfd8de"/></radialGradient></defs>
<ellipse cx="32" cy="55" rx="15" ry="3" fill="rgba(0,0,0,.1)"/>
<path d="M8 32 q-5 -4 -6 0 q1 4 6 4Z" fill="#9fb0bb"/><path d="M56 32 q5 -4 6 0 q-1 4 -6 4Z" fill="#9fb0bb"/>
<circle cx="32" cy="32" r="20" fill="url(#bf)"/>
<g fill="#1b2733"><path d="M32 22 l6 4 -2 7 -8 0 -2 -7Z"/><path d="M18 28 l5 1 1 6 -5 2 -4 -4Z"/><path d="M46 28 l-5 1 -1 6 5 2 4 -4Z"/><path d="M26 42 l6 2 6 -2 -2 -5 -8 0Z"/></g>
<g stroke="#9aa6b0" stroke-width="1" opacity=".5"><path d="M32 12 v6M14 26 l5 3M50 26 l-5 3"/></g>
<circle cx="24" cy="34" r="2" fill="#10130f"/><circle cx="40" cy="34" r="2" fill="#10130f"/>
<path d="M28 40 q4 2 8 0" stroke="#10130f" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".7"/></svg>`;}
function cBulbJelly(){return `<svg viewBox="0 0 64 64"><defs><radialGradient id="bj" cx="46%" cy="34%" r="60%"><stop offset="0%" stop-color="#fff6c0"/><stop offset="100%" stop-color="#ffd24a"/></radialGradient></defs>
<circle cx="32" cy="24" r="20" fill="#ffe98a" opacity=".25"/>
<path d="M22 32 q-3 -6 -3 -11 q0 -11 13 -11 q13 0 13 11 q0 5 -3 11Z" fill="url(#bj)"/>
<rect x="25" y="31" width="14" height="4" rx="1" fill="#b8b8be"/><rect x="26" y="35" width="12" height="3" rx="1" fill="#9a9aa0"/><path d="M27 38 q5 3 10 0Z" fill="#86868c"/>
<path d="M25 26 q7 -10 14 0" stroke="#cd9a2a" stroke-width="1" fill="none" opacity=".5"/>
<circle cx="27" cy="22" r="1.8" fill="#a06a08"/><circle cx="37" cy="22" r="1.8" fill="#a06a08"/>
<path d="M28 27 q4 2 8 0" stroke="#a06a08" stroke-width="1.4" fill="none" stroke-linecap="round"/>
<g stroke="#e6b93a" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M28 40 q-2 10 0 18M34 40 q2 10 0 18M24 40 q-3 8 -1 14M40 40 q3 8 1 14"/></g></svg>`;}
function cCarousel(){return `<svg viewBox="0 0 64 64"><defs><linearGradient id="cz" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffd062"/><stop offset="100%" stop-color="#e8930f"/></linearGradient></defs>
<rect x="30" y="6" width="4" height="52" rx="2" fill="#ffd24a"/>
<g stroke="#ff6f5e" stroke-width="2" stroke-linecap="round" opacity=".8"><path d="M30 10 l4 4M30 18 l4 4M30 26 l4 4M30 34 l4 4M30 42 l4 4M30 50 l4 4"/></g>
<circle cx="32" cy="6" r="3" fill="#ffce54"/>
<path d="M24 16 q12 1 12 13 q0 10 -8 14 q-6 4 -4 10 q2 7 9 6 q-3 5 -10 4 q-9 -2 -9 -12 q0 -8 7 -12 q5 -3 4 -9 q-1 -6 -7 -6 q2 -8 6 -8Z" fill="url(#cz)"/>
<path d="M14 34 q8 -3 14 0 q-1 4 -7 4 q-6 0 -7 -4Z" fill="#ff6f5e"/>
<path d="M10 25 q-6 1 -5 6 q5 -1 7 -4Z" fill="#cf7d0a"/>
<circle cx="18" cy="23" r="1.6" fill="#10130f"/>
<path d="M14 28 q4 2 7 0" stroke="#cf7d0a" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>`;}
function cLobPhone(){return `<svg viewBox="0 0 64 64"><defs><radialGradient id="lp" cx="50%" cy="30%" r="70%"><stop offset="0%" stop-color="#ff6a55"/><stop offset="100%" stop-color="#c8301c"/></radialGradient></defs>
<ellipse cx="30" cy="54" rx="16" ry="2.6" fill="rgba(0,0,0,.08)"/>
<path d="M26 18 q8 0 9 8 q1 8 -1 16 q-2 10 -7 16 q-5 -6 -7 -16 q-2 -8 -1 -16 q1 -8 7 -8Z" fill="url(#lp)"/>
<g stroke="#a8311f" stroke-width="1" opacity=".5"><path d="M22 34 h12M22 40 h12M23 46 h10"/></g>
<g stroke="#c8301c" stroke-width="2" stroke-linecap="round"><path d="M22 30 l-6 2M22 36 l-6 3M40 30 l6 2M40 36 l6 3"/></g>
<g stroke="#c8301c" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M28 16 q-3 -8 -8 -10M32 16 q3 -8 8 -10"/></g>
<path d="M44 30 q9 -3 12 2" stroke="#c8301c" stroke-width="3" fill="none" stroke-linecap="round"/>
<g transform="translate(54,26) rotate(30)"><rect x="-9" y="-3" width="18" height="5" rx="2.5" fill="#222"/><circle cx="-9" cy="0" r="3.5" fill="#222"/><circle cx="9" cy="0" r="3.5" fill="#222"/></g>
<circle cx="27" cy="26" r="1.6" fill="#10130f"/><circle cx="35" cy="26" r="1.6" fill="#10130f"/></svg>`;}
function cTankTurtle(){return `<svg viewBox="0 0 64 64"><defs><linearGradient id="tt" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6fae5e"/><stop offset="100%" stop-color="#3f7a3a"/></linearGradient></defs>
<rect x="6" y="44" width="44" height="10" rx="5" fill="#444"/>
<g fill="#777"><circle cx="14" cy="49" r="3"/><circle cx="24" cy="49" r="3"/><circle cx="34" cy="49" r="3"/><circle cx="44" cy="49" r="3"/></g>
<path d="M8 44 q24 -28 44 0Z" fill="url(#tt)"/>
<g fill="none" stroke="#2f5e2c" stroke-width="1.2" opacity=".5"><path d="M14 41 q14 -10 28 0"/><path d="M22 32 v10M30 30 v12M38 32 v10"/></g>
<rect x="30" y="14" width="28" height="5" rx="2.5" fill="#3a3a3f" transform="rotate(-14 30 16)"/>
<circle cx="30" cy="20" r="6" fill="#4a4a50"/>
<ellipse cx="52" cy="42" rx="6" ry="5" fill="#6fae5e"/>
<circle cx="54" cy="41" r="1.4" fill="#10130f"/></svg>`;}
function cFenceNarwhal(){return `<svg viewBox="0 0 64 64"><defs><linearGradient id="fnb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9ec3e6"/><stop offset="100%" stop-color="#5a86b8"/></linearGradient></defs>
<ellipse cx="30" cy="52" rx="18" ry="2.6" fill="rgba(0,0,0,.08)"/>
<path d="M8 36 q4 -20 30 -20 q16 0 20 9 q-8 0 -14 3 q10 3 14 11 q-13 -4 -24 -2 q-18 3 -26 -1Z" fill="url(#fnb)"/>
<path d="M30 16 q4 -10 9 -9 q-2 7 -5 12Z" fill="#4f79ab"/>
<path d="M9 36 q-7 3 -9 10 q10 -1 13 -6Z" fill="#4f79ab"/>
<path d="M12 36 q14 -7 30 -1 q-14 6 -30 1Z" fill="#dcecf8"/>
<circle cx="49" cy="25" r="3.4" fill="#c9c9cf"/>
<path d="M51 24 l13 -5" stroke="#d7d7dd" stroke-width="2" stroke-linecap="round"/>
<circle cx="64" cy="19" r="1.4" fill="#8a8a90"/>
<path d="M30 14 q6 -3 11 0 q-1 -4 -6 -4 q-4 0 -5 4Z" fill="#c0392b"/><circle cx="35.5" cy="9.5" r="1.2" fill="#c0392b"/>
<circle cx="42" cy="27" r="1.5" fill="#10130f"/></svg>`;}
function cPlaneWhale(){return `<svg viewBox="0 0 64 64"><defs><linearGradient id="pw" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6f9cd6"/><stop offset="100%" stop-color="#365f9e"/></linearGradient></defs>
<path d="M22 34 l-14 8 18 -2Z" fill="#2f5690"/><path d="M40 34 l14 8 -18 -2Z" fill="#2f5690"/>
<path d="M8 32 q3 -16 24 -16 q22 0 26 14 q2 6 -2 10 q-11 6 -28 4 q-18 -2 -20 -12Z" fill="url(#pw)"/>
<path d="M10 30 q-7 -8 -10 -8 q1 6 4 11Z" fill="#2f5690"/>
<path d="M10 37 q19 8 40 2 q-3 5 -9 6 q-18 4 -31 -8Z" fill="#cfe2f7"/>
<circle cx="57" cy="30" r="2" fill="#222"/>
<g stroke="#444" stroke-width="2.4" stroke-linecap="round"><path d="M57 22 v16M49 30 h16"/></g>
<g stroke="#aecbef" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M26 16 q-2 -6 0 -9"/><path d="M26 16 q3 -6 5 -8"/></g>
<circle cx="20" cy="30" r="1.6" fill="#10130f"/>
<path d="M15 35 q5 3 10 0" stroke="#2f5690" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;}

const CREATURES=[
  {id:'shoeshark',name:'Squalo Scarpino',sp:'Requin-baskets',xp:0,svg:cShoeShark},
  {id:'panpus',name:'Polpo Padellino',sp:'Poulpe-poêle',xp:100,svg:cPanpus},
  {id:'scissorcrab',name:'Granchio Forbicino',sp:'Crabe-ciseaux',xp:250,svg:cScissorCrab},
  {id:'ballfish',name:'Pesce Pallone',sp:'Globe-ballon',xp:400,svg:cBallFish},
  {id:'bulbjelly',name:'Medusa Lampadina',sp:'Méduse-ampoule',xp:550,svg:cBulbJelly},
  {id:'carousel',name:'Cavalluccio Giostrino',sp:'Hippocampe-manège',xp:700,svg:cCarousel},
  {id:'lobphone',name:'Aragosta Telefonino',sp:'Homard-téléphone',xp:900,svg:cLobPhone},
  {id:'tankturtle',name:'Tartaruga Carrarmato',sp:'Tortue-tank',xp:1200,svg:cTankTurtle},
  {id:'fencenarwhal',name:'Narvalo Spadaccino',sp:'Narval-escrimeur',xp:1500,svg:cFenceNarwhal},
  {id:'planewhale',name:'Balena Aeroplanino',sp:'Baleine-avion',xp:1800,svg:cPlaneWhale}
];



function gswPair(a,b,on,sel){
  [[a,on],[b,!on]].forEach(function(p){
    var el=document.getElementById(p[0]); if(!el) return;
    el.style.display=p[1]?'':'none';
    var s=el.previousElementSibling;
    if(s&&s.classList&&s.classList.contains('sec')) s.style.display='none';
  });
  document.querySelectorAll(sel+' .gsw button').forEach(function(btn){
    btn.classList.toggle('on', btn.getAttribute('data-g')===(on?'a':'b'));
  });
}
/* Les Points Ocean : un score PROPRE a la competition, calcule sur des donnees
   reelles de l'app. Volontairement distinct de l'XP, qui pilote deja le niveau
   ; les voyages restent indépendants de ce score.
   Un geste vaut plus qu'une session : c'est la mission de l'app. */
var CMP_TIERS=[
  {n:'Bronze', k:'bronze', min:0},
  {n:'Argent', k:'argent', min:150},
  {n:'Or',     k:'or',     min:400},
  {n:'Platine',k:'platine',min:800}
];
function cmpPoints(){
  var g=(typeof ecoLog!=='undefined'&&ecoLog)?ecoLog.length:0,
      s=(typeof sessions!=='undefined'&&sessions)?sessions.length:0;
  return {pts:g*15+s*10, gestes:g, sessions:s};
}
function cmpTier(p){
  var cur=CMP_TIERS[0],nxt=null,i;
  for(i=0;i<CMP_TIERS.length;i++){ if(p>=CMP_TIERS[i].min)cur=CMP_TIERS[i]; }
  for(i=0;i<CMP_TIERS.length;i++){ if(CMP_TIERS[i].min>p){nxt=CMP_TIERS[i];break;} }
  return {cur:cur,next:nxt};
}
/* Epreuves reelles. Aucune date, aucune edition, aucun nom de sponsor de
   l'annee : ces noms changent tous les ans. Le lien pointe le site de
   l'organisateur, qui fait foi. `spot` relie au spot de l'appli quand il y est. */
var CMP_EVENTS=[
  {t:'Rip Curl Pro Bells Beach', when:'1–11 avril', org:'World Surf League', loc:'Bells Beach, Victoria, Australie', spot:'bells', url:'https://www.worldsurfleague.com/', d:'La plus ancienne compétition professionnelle de surf encore disputée, et l\'ouverture de la saison.'},
  {t:'Western Australia Margaret River Pro', when:'16–26 avril', org:'World Surf League', loc:'Margaret River, Australie-Occidentale', spot:'margaret', url:'https://www.worldsurfleague.com/', d:'Un gros récif exposé à la houle de l\'océan Indien, réputé pour ses vagues puissantes.'},
  {t:'Bonsoy Gold Coast Pro', when:'2–12 mai', org:'World Surf League', loc:'Gold Coast, Queensland, Australie', spot:'snapper', url:'https://www.worldsurfleague.com/', d:'Les longues droites de sable de la Gold Coast, où la vague peut dérouler sur des centaines de mètres.'},
  {t:'Corona Cero New Zealand Pro', when:'15–25 mai', org:'World Surf League', loc:'Raglan, Nouvelle-Zélande', spot:'raglan', url:'https://www.worldsurfleague.com/', d:'L\'une des plus longues gauches du monde, sur un fond de galets.'},
  {t:'Surf City El Salvador Pro', when:'5–15 juin', org:'World Surf League', loc:'Punta Roca, La Libertad, Salvador', spot:'puntaroca', url:'https://www.worldsurfleague.com/', d:'Une droite de pointe rapide, devenue l\'étape centraméricaine du circuit.'},
  {t:'VIVO Rio Pro', when:'19–27 juin', org:'World Surf League', loc:'Saquarema, Rio de Janeiro, Brésil', spot:'saquarema', url:'https://www.worldsurfleague.com/', d:'Le public brésilien y est le plus dense du circuit ; la vague est un beach break nerveux.'},
  {t:'Outerknown Tahiti Pro', when:'8–18 août', org:'World Surf League', loc:'Teahupo\'o, Tahiti, Polynésie française', spot:'teahupoo', url:'https://www.worldsurfleague.com/', d:'L\'étape la plus redoutée : une vague épaisse qui déferle sur un récif à fleur d\'eau.'},
  {t:'Fiji Pro', when:'25 août – 4 septembre', org:'World Surf League', loc:'Cloudbreak, Tavarua, Fidji', spot:'cloudbreak', url:'https://www.worldsurfleague.com/', d:'Une gauche de récif au large, à plusieurs centaines de mètres de la première île.'},
  {t:'Lexus Trestles Pro', when:'11–20 septembre', org:'World Surf League', loc:'Lower Trestles, Californie, États-Unis', spot:'trestles', url:'https://www.worldsurfleague.com/', d:'Une vague régulière et joueuse, longtemps utilisée pour désigner le champion du monde.'},
  {t:'MEO Rip Curl Pro Portugal', when:'16–25 octobre', org:'World Surf League', loc:'Supertubos, Peniche, Portugal', spot:'supertubos', url:'https://www.worldsurfleague.com/', d:'Le beach break le plus tubulaire d\'Europe, surnommé « le Pipeline européen ».'},
  {t:'Philippines Pro', when:'31 octobre – 10 novembre', org:'World Surf League', loc:'Cloud 9, Siargao, Philippines', spot:'cloud9', url:'https://www.worldsurfleague.com/', d:'Une droite de récif courte et creuse, au-dessus d\'un platier peu profond.'},
  {t:'Lexus Pipe Masters', when:'8–20 décembre', org:'World Surf League', loc:'Banzai Pipeline, Oahu, Hawaï', spot:'pipeline', url:'https://www.worldsurfleague.com/', d:'La finale de la saison, sur le tube le plus photographié du monde.'},
];
function renderCompetition(){
  var body=document.getElementById('cmpBody');
  if(body){
    var p=cmpPoints(),T=cmpTier(p.pts);
    var lo=T.cur.min, hi=T.next?T.next.min:T.cur.min;
    var pct=T.next?Math.max(4,Math.min(100,Math.round((p.pts-lo)/((hi-lo)||1)*100))):100;
    var h='<div class="cmp-score"><div class="cmp-pts">'+p.pts+'<span>Points Océan</span></div>'
        + '<span class="cmp-tier t-'+T.cur.k+'"><span class="dot"></span>'+T.cur.n+'</span></div>';
    h+='<div class="cmp-bar"><div class="cmp-fill" style="width:'+pct+'%"></div></div>';
    h+='<div class="cmp-next">'+(T.next
        ? `Encore <b>${T.next.min-p.pts} points</b> pour passer ${T.next.n}.`
        : 'Palier maximum atteint. Continue, le compteur ne s\'arrête pas.')+'</div>';
    h+='<div class="cmp-rules">'
      + cmpRule('feuille','Un geste pour l\'océan',15,p.gestes)
      + cmpRule('planche','Une session notée',10,p.sessions)
      + '</div>';
    body.innerHTML=h;
  }
  var ev=document.getElementById('cmpEvents');
  if(ev){
    ev.innerHTML=CMP_EVENTS.map(function(e){
      var sp=e.spot&&typeof SPOTS!=='undefined'&&SPOTS.some(function(x){return x.id===e.spot;});
      return '<div class="evt"><div class="evt-t">'+e.t+'</div>'
        + '<div class="evt-m">'+e.when+', '+e.loc+'</div>'
        + '<div class="evt-o">'+e.org+'</div>'
        + '<div class="evt-d">'+e.d+'</div>'
        + '<div class="evt-a">'
        + '<a class="off" href="'+e.url+'" target="_blank" rel="noopener noreferrer">'
        + 'Site officiel</a>'
        + (sp?('<button type="button" onclick="openSpot(\''+e.spot+'\');go(\'detail\')">'+uic('pin')+' Voir le spot</button>'):'')
        + '</div></div>';
    }).join('');
  }
}
function cmpRule(ic,label,pts,n){
  return '<div class="cmp-rule">'+uic(ic)+'<span class="rt">'+label
       + (n?(' <b>×'+n+'</b>'):'')+'</span><span class="rn">+'+pts+' pts</span></div>';
}
function chalShow(g){ gswPair('ecoChallenges','surfChallenges',g==='a','#challenges'); }
/* ================= ONBOARDING ================= */
let onbStep=0,chosenLevel=null,chosenSport=null,quickGate=false,onbDone=false;
function renderSportGuide(){
  const g=document.getElementById('sportGrid');if(!g)return;
  let h=SPORTS.map(s=>`<div class="sport-card" data-sp="${s.id}" onclick="pickSport(this,'${s.id}')"><div class="se" style="background:linear-gradient(135deg,${s.color}33,${s.color}1a);box-shadow:inset 0 0 0 2px ${s.color}4d">${sportIcon(s.id)}</div><h4>${s.label}</h4><p>${s.desc}</p></div>`).join('');
  h+=`<div class="sport-card" data-sp="all" onclick="pickSport(this,'all')"><div class="se" style="background:linear-gradient(135deg,var(--t-tint),color-mix(in srgb,var(--t-tint) 40%,transparent));box-shadow:inset 0 0 0 2px var(--t-line)">${sportIcon('all')}</div><h4>Tout voir</h4><p>Tous les sports</p></div>`;
  g.innerHTML=h;
  window.OceanPoulpy?.decorateOnboarding();
}
function pickSport(el,id){document.querySelectorAll('#sportGrid .sport-card').forEach(c=>c.classList.remove('sel'));el.classList.add('sel');chosenSport=id;window.OceanTheme?.preview(id==='all'?null:id);rememberChoice();}
/* Sport ET niveau choisis pendant l’onboarding : enregistrés tout de suite, sans attendre « Plonger dans l’app ».
   Avant, rien n’était écrit avant ce dernier bouton : l’app fermée (ou tuée par iOS) sur l’écran « C’est parti »
   reposait les deux questions au lancement suivant. La porte rapide (quickGate) n’enregistre qu’à sa validation. */
function rememberChoice(){if(quickGate||!chosenSport||!chosenLevel)return;onbDone=true;saveState();}
function showStep(n){document.querySelectorAll('.onb-step').forEach(s=>s.classList.toggle('active',+s.dataset.step===n));onbStep=n;window.OceanPoulpy?.focusOnboarding();}
function onbNext(){
  if(onbStep===1&&!chosenSport){toast('Choisis une activité 🐙');return;}
  if(quickGate&&onbStep===1){finishOnb();return;}
  if(onbStep===2&&!chosenLevel){toast('Choisis ton niveau 🐙');return;}
  showStep(Math.min(3,onbStep+1));
}
function pickLevel(el){document.querySelectorAll('#lvlCards .lvl-card').forEach(c=>c.classList.remove('sel'));el.classList.add('sel');chosenLevel=el.dataset.lvl;rememberChoice();}
function finishOnb(){
  window.OceanNavigation?.begin();
  const o=document.getElementById('onb');o.classList.add('hide');document.body.classList.remove('onb-open');setTimeout(()=>o.style.display='none',560);
  /* Fin de l’onboarding complet ou du choix rapide d’activité : il ne reviendra plus au lancement. */
  quickGate=false;onbDone=true;saveState();
  /* A-02 : l’onboarding et le choix d’activité ouvert depuis l’accueil ramènent à l’accueil, pas à Explorer. */
  setSport(chosenSport==='all'?null:chosenSport,{stay:true});
  realHomeForecast();
}
/* ===== Mon sport et mon niveau : Réglages (mêmes cartes que l’onboarding) et résumé du profil =====
   Chaque choix est enregistré tout de suite (oceanbuddy_v1, copié côté natif) et l’interface prend la couleur
   de l’activité (fondu des jetons --t-*, sans scène de transition par-dessus les Réglages). */
const LEVELS=[{id:'debutant',label:'Débutant',desc:'Je découvre, je veux des conditions douces.'},
  {id:'intermediaire',label:'Intermédiaire',desc:'Je gère les bases, je progresse.'},
  {id:'expert',label:'Expert',desc:'Je suis expérimenté et j’adapte chaque sortie.'}];
function levelLabel(id){const l=LEVELS.find(x=>x.id===id);return l?l.label:'';}
/* full : (re)construit les cartes des Réglages (à l’ouverture seulement : rien de plus au démarrage) ; sinon on ne fait
   que déplacer la sélection, sans réécrire les boutons (le focus clavier reste sur la carte touchée). */
function renderMyChoice(full){
  const cur=activeSport&&SPORTMAP[activeSport]?activeSport:'all',sp=SPORTMAP[cur];
  const v=document.getElementById('profSportVal');
  if(v)v.innerHTML=esc(sp?sp.label:'Tous les sports')+(chosenLevel?', '+esc(levelLabel(chosenLevel)):'');
  const pi=document.getElementById('profSportIc');if(pi&&pi.dataset.sp!==cur){pi.dataset.sp=cur;pi.innerHTML=sportIcon(cur).replace('<img ','<img style="width:32px;height:32px" ');}
  if(!full){
    document.querySelectorAll('#setSportGrid .sport-card').forEach(c=>{const on=c.dataset.sp===cur;c.classList.toggle('sel',on);c.setAttribute('aria-pressed',String(on));});
    document.querySelectorAll('#setLvlCards .lvl-card').forEach(c=>{const on=c.dataset.lvl===chosenLevel;c.classList.toggle('sel',on);c.setAttribute('aria-pressed',String(on));});
    return;
  }
  const g=document.getElementById('setSportGrid');
  /* Styles en ligne : les cartes de l’Explorer (spot-immersion.css) imposent 146 px de haut et des icônes de 84 px. */
  const ic=(html,px)=>html.replace('<img ',`<img style="width:${px}px;height:${px}px;padding:0;background:none" `);
  if(g)g.innerHTML=SPORTS.map(s=>[s.id,s.label]).concat([['all','Tout voir']]).map(([id,label])=>
    `<button type="button" class="sport-card${id===cur?' sel':''}" data-sp="${id}" aria-pressed="${id===cur}" onclick="chooseMySport('${id}')" style="font:inherit;min-height:0;padding:8px 4px 9px;gap:4px;min-width:0">`
    +`<span class="se" style="width:46px;height:46px;margin:0 auto;border-radius:14px;background:var(--t-tint)!important;box-shadow:none!important">${ic(sportIcon(id),34)}</span>`
    +`<h4 style="font-size:13px!important;line-height:1.15;margin:0;max-width:100%;overflow-wrap:break-word;hyphens:auto;-webkit-hyphens:auto">${esc(label)}</h4></button>`).join('');
  const l=document.getElementById('setLvlCards');
  if(l)l.innerHTML=LEVELS.map(x=>`<button type="button" class="lvl-card${x.id===chosenLevel?' sel':''}" data-lvl="${x.id}" aria-pressed="${x.id===chosenLevel}" onclick="chooseMyLevel('${x.id}')" style="font:inherit;width:100%;padding:10px 12px;gap:12px">`
    +`<span class="lc-ic" style="width:44px;height:44px;border-radius:14px">${ic(levelIcon(x.id),34)}</span><span><h4 style="font-size:15px;margin:0">${esc(x.label)}</h4><p style="font-size:12px;margin:2px 0 0">${esc(x.desc)}</p></span></button>`).join('');
}
function chooseMySport(id){
  if(id!=='all'&&!SPORTMAP[id])return;
  const next=id==='all'?null:id;
  onbDone=true;
  if(activeSport!==next||chosenSport!==(next||'all')){
    window.OceanTransition?.cancel?.();
    applySport(next,null,true);
    toast('Ton sport est enregistré ✅');
  }else saveState();
  renderMyChoice();
}
function chooseMyLevel(id){
  if(!LEVELS.some(x=>x.id===id))return;
  const changed=chosenLevel!==id;
  chosenLevel=id;onbDone=true;saveState();renderMyChoice();
  if(changed){toast('Ton niveau est enregistré ✅');try{document.dispatchEvent(new CustomEvent('ocean:level',{detail:id}));}catch(e){}}
}

/* ================= XP ================= */
let xp=0;
function popPoulpy(){['octo','octoHi'].forEach(function(id){var o=document.getElementById(id);if(!o)return;o.classList.remove('pop');void o.offsetWidth;o.classList.add('pop');});}
function renderXpBar(){
  const L=levelInfo();
  const f=document.getElementById('xpFill');if(f)f.style.width=L.pct+'%';
  const t=document.getElementById('xpText');if(t)t.textContent=L.max?`${xp} XP, niveau max`:`Niv. ${L.n}, ${xp - L.min} / ${L.next.min - L.min} XP`;
}
function addXP(n,msg){
  const before=levelInfo().n;xp+=n;
  const L=levelInfo();
  renderXpBar();
  toast(msg||`+${n} XP !`);popPoulpy();
  renderProg();renderProfile();renderCompetition();saveState();
  if(L.n>before){spawnConfetti();vibrate([14,45,14]);setTimeout(()=>toast(`🎉 Niveau ${L.n} : ${L.title} !`),2600);}else{vibrate(12);}
}
function spawnConfetti(){
  const c=document.getElementById('confetti');if(!c)return;
  const cols=['#ff7d6e','#ffce54','#36b5d8','#7fe3d4','#9b6bd1','#3ec98a'];const stars=['✨','⭐','🌟'];let h='';
  for(let i=0;i<38;i++){const l=Math.random()*100,d=1.2+Math.random()*0.9,dl=Math.random()*0.5,rot=Math.random()*360;
    if(i%5===0){h+=`<i class="star" style="left:${l}%;animation-duration:${d}s;animation-delay:${dl}s;transform:rotate(${rot}deg)">${stars[i%stars.length]}</i>`;}
    else{const col=cols[i%cols.length];h+=`<i style="left:${l}%;background:${col};animation-duration:${d}s;animation-delay:${dl}s;transform:rotate(${rot}deg)"></i>`;}}
  c.innerHTML=h;setTimeout(()=>{c.innerHTML='';},2800);
}
/* Défi du jour : une seule validation par jour (mémorisée), sinon l’XP se gagnait à chaque toucher. */
function dailyKey(){return window.OceanProgress?.dayKey?window.OceanProgress.dayKey():new Date().toISOString().slice(0,10);}
function dailyDone(){try{return localStorage.getItem('oceanbuddy_daily')===dailyKey();}catch(e){return false;}}
function markDaily(btn){btn.textContent='✓';btn.classList.add('done');btn.classList.remove('pulse');btn.setAttribute('aria-label','Défi du jour déjà validé');btn.style.background='var(--t-ok)';}
function completeDaily(btn){
  if(dailyDone()||btn.classList.contains('done')){markDaily(btn);toast('Défi du jour déjà validé. Reviens demain !');return;}
  try{localStorage.setItem('oceanbuddy_daily',dailyKey());}catch(e){}
  markDaily(btn);addXP(50,'Défi du jour validé ! +50 XP');
}
function claimFrom(list,i,btn,eco){
  var ch=list[i];if(!ch||!window.OceanProgress)return;
  if(OceanProgress.chalDone(ch.id)){toast('Défi déjà réussi cette semaine. Rendez-vous lundi !');return;}
  var g=OceanProgress.goal(ch.id,{sessions:sessions});
  if(g&&g.cur<g.max){toast('Pas encore : '+g.cur+' / '+g.max+' '+g.unit);return;}
  OceanProgress.completeChal(ch.id);
  if(eco)ecoAdd(ch.title,'');
  addXP(ch.xp,'Défi validé ! +'+ch.xp+' XP');
  renderChallenges();checkBadges();
}
/* valider un défi écolo écrit une ligne dans le carnet : le compteur de
   l'accueil et du profil ne peut plus mentir. Les défis se renouvellent
   chaque lundi, on ne peut donc plus les valider en boucle. */
function claimEco(btn,i){claimFrom(ECO,i,btn,true);}
function claimChallenge(btn,i){claimFrom(SURF,i,btn,false);}
function logSession(){
  const s=SPOTS.find(x=>x.id===currentSpot);
  if(s){var sp0=(activeSport&&spotSports(s).includes(activeSport))?activeSport:spotSports(s)[0];
    sessions.unshift({spot:s.name.split(' — ')[0],date:new Date().toLocaleDateString('fr-FR',{day:'numeric',month:'short'}),act:sp0,ts:Date.now(),id:s.id});
    /* Note App Store (review-prompt.js) : la 2e session notée arme une demande, posée plus tard à un moment calme. */
    try{window.OceanNoteApp?.reussite('session',{total:sessions.length});}catch(e){}}
  renderSessions();saveState();addXP(40,'Session enregistrée ! +40 XP 🏄');renderChallenges();checkBadges();go('profile');
}

/* ================= UI ================= */
let tt;
function toast(msg,ms){const t=document.getElementById('toast');const m=String(window.obT?obT(String(msg)):msg);/* Traduit avant le préfixe : le 🐙 empêcherait les gabarits « {0} XP » de s’appliquer. Pas de double pieuvre ni d’emoji en double en tête. */t.textContent=/^\p{Extended_Pictographic}/u.test(m)||m.includes('🐙')?m:'🐙 '+m;/* Explorer : l’aperçu du spot occupe le bas de l’écran ; le message se pose juste au-dessus, jamais sur ses boutons (ocean-hub.css, .toast.is-lifted). Position de mise en page (offsetTop), sans la translation de l’arrivée de l’aperçu. */try{const c=document.body.dataset.screen==='spots'&&document.querySelector('#spotMapWrap .omap-card:not([hidden])'),p=c&&c.offsetParent;t.classList.toggle('is-lifted',!!p);if(p)t.style.setProperty('--toast-lift',Math.round(Math.min(innerHeight-90,Math.max(0,innerHeight-(p.getBoundingClientRect().top+c.offsetTop)+12)))+'px');}catch(e){}t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),ms||2600);}
const HEADBUB={home:'hb',profile:'pb',spots:'sb',challenges:'cb',community:'cb',trips:'tb'};
function vibrate(pattern){try{if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;if(navigator.vibrate)navigator.vibrate(pattern);}catch(e){}}
/* Ordre des écrans (sens du glissement) : celui de la barre d’onglets, Accueil, Explorer, Voyages, Profil ; Jeu et Défis
   s’ouvrent depuis le Profil (interface v2), donc après lui. */
const SCREEN_ORDER={home:0,spots:1,detail:2,trips:2,community:3,profile:4,surf:5,challenges:5};
function resetScreenLive(el){el.classList.remove('sw-live');el.style.top='';el.style.left='';el.style.right='';el.style.maxWidth='';el.style.transform='';el.style.transformOrigin='';el.style.opacity='';el.style.transition='';}
/* Interface v2 : la barre a quatre onglets. Jeu et Défis s’ouvrent depuis Profil > Jouer : pendant qu’ils sont affichés,
   l’onglet actif reste le Profil (barre d’onglets, menu latéral, barre native iOS). */
const TAB_PARENT={surf:'profile',challenges:'profile'};
/* Parle-nous (#community) : sur téléphone, il s’ouvre depuis le Profil (pas d’onglet), qui reste actif ; sur ordinateur,
   il garde son entrée en bas du menu latéral. */
const COMMUNITY_PHONE='(max-width:959px)';
/* Écrans de la barre d’onglets : de l’un à l’autre, glissé court dans le sens de la barre (vers la gauche ou vers la
   droite, selon SCREEN_ORDER), avec fondu. */
const TAB_ROOT={home:1,spots:1,trips:1,community:1,profile:1};
function tabOf(s){return TAB_PARENT[s]||(s==='community'&&typeof window.matchMedia==='function'&&window.matchMedia(COMMUNITY_PHONE).matches?'profile':s);}
/* Durée d’un changement d’écran (ms) : sous 350 ms, l’écran suivant répond tout de suite. TAB_GO_MS : d’un onglet à
   l’autre ; GO_MS : la fiche et les pages ouvertes depuis un onglet, poussée plus franche. Distances (px) : GO_TAB_IN
   et GO_TAB_OUT entre deux onglets ; GO_PUSH pour la page qui arrive ou repart par le côté, GO_UNDER et GO_BACK
   (échelle) pour l’écran du dessous, qui recule un peu quand on avance et se rapproche quand on revient. */
const GO_MS=340,GO_ZOOM_MS=300,TAB_GO_MS=280,GO_TAB_IN=44,GO_TAB_OUT=26,GO_PUSH=104,GO_UNDER=34,GO_BACK=.965;let goAnims=[];
function stopGoAnims(){const l=goAnims;goAnims=[];l.forEach(a=>{try{a.cancel();}catch(_){}});}
let navPillHidden=null;
function updateNavPill(s){
  const pill=document.getElementById('navPill');if(!pill)return;
  const btn=document.querySelector('.nav button[data-s="'+s+'"]:not(.center)');
  if(!btn){pill.style.opacity='0';return;}
  /* Pastille masquée (coque actuelle) : pas de mesure, donc pas de mise en page forcée à chaque changement d’onglet. */
  if(navPillHidden==null)navPillHidden=getComputedStyle(pill).display==='none';
  if(navPillHidden)return;
  const left=btn.offsetLeft+(btn.offsetWidth-42)/2;
  const colors={home:'rgba(17,117,189,.14)',spots:'rgba(31,155,191,.14)',profile:'rgba(155,107,209,.16)',trips:'rgba(33,84,221,.16)',surf:'rgba(31,155,191,.16)'};
  pill.style.transform='translateX('+left+'px)';
  pill.style.background=colors[s]||'rgba(18,115,184,.12)';
  pill.style.opacity='1';
}
let goTimer=null,goSeq=0;
/* Position de défilement tenue à jour par l’événement scroll : go() la connaît sans forcer de mise en page. */
let wrapScrollY=0;
document.getElementById('screenWrap')?.addEventListener?.('scroll',function(){wrapScrollY=this.scrollTop;},{passive:true});
let liveScreenId=(document.querySelector('.screen.active')||{id:'home'}).id;
function go(s){
  window.OceanNavigation?.begin();
  if(s!=='spots'&&typeof setMapFull==='function')setMapFull(false);
  const wrap=document.getElementById('screenWrap');
  const target=document.getElementById(s);
  if(!target)return;
  const request=++goSeq,covered=!!window.OceanTransition?.covered;
  if(!covered)target.classList.remove('sw-covered');
  const curId=liveScreenId;
  const cur=(curId&&curId!==s)?document.getElementById(curId):null;
  liveScreenId=s;
  document.body.dataset.screen=s;
  window.dispatchEvent(new CustomEvent("ocean:navigate",{detail:s}));
  stopGoAnims();
  if(goTimer){clearTimeout(goTimer);goTimer=null;
    wrap.querySelectorAll('.screen.active').forEach(el=>{if(el!==target&&el!==cur){el.classList.remove('active');resetScreenLive(el);}});
    if(cur)resetScreenLive(cur);
    wrap.style.minHeight='';wrap.classList.remove('transitioning');}
  const tab=tabOf(s);
  document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.s===tab));
  updateNavPill(tab);
  if(cur)vibrate(8);
  if(HEADBUB[s])bubbles(HEADBUB[s]);
  const reduce=document.body.classList.contains('reduce-motion')||(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* motion.js: OceanMotion.instant = bascule immédiate pendant une View Transition (zoom carte -> fiche). */
  /* Mouvement réduit : plus de bascule sèche, mais le même passage que les autres, sans aucun glissement : un
     fondu enchaîné court (160 ms), l’ancien écran restant dessous (jamais d’écran vide entre les deux). */
  if(!cur||covered||window.OceanMotion?.instant){
    wrap.querySelectorAll('.screen.active').forEach(el=>{if(el!==target){el.classList.remove('active');resetScreenLive(el);}});
    resetScreenLive(target);
    /* Garde les entrées CSS désactivées après le retrait de la photo, même sur l’écran déjà actif. */
    if(covered){target.classList.add('sw-done','sw-covered');target.style.visibility='';}
    wrap.style.minHeight='';wrap.classList.remove('transitioning');
    target.classList.add('active');
    /* Retour ou Avancer : l’écran retrouvé s’affiche déjà à sa position de défilement (sinon en haut). */
    wrap.scrollTop=window.OceanNavigation?.restoreScroll?.()||0;
    wrap.focus({preventScroll:true});
    if(s==='home')animateCounts();
    if(s==='profile')renderProfile();
    window.OceanNavigation?.settled();
    return;
  }
  const dirFrom=SCREEN_ORDER.hasOwnProperty(cur.id)?SCREEN_ORDER[cur.id]:0;
  const dirTo=SCREEN_ORDER.hasOwnProperty(s)?SCREEN_ORDER[s]:0;
  /* Sens : ouvrir une fiche, c’est toujours avancer (elle arrive par la droite, d’où qu’on vienne) ; la quitter, c’est
     toujours revenir. Ailleurs, l’ordre des écrans décide. */
  const dir=s==='detail'?1:cur.id==='detail'?-1:dirTo>=dirFrom?1:-1;
  /* Seul l’écran qui part sort du flux, posé exactement là où il se trouvait (marges intérieures de #screenWrap,
     largeur max.). Celui qui arrive reste dans le flux, à sa place définitive : il n’est mis en page qu’une fois,
     et la fin du glissement ne déclenche plus aucune mise en page (avant : les deux écrans passaient en absolu puis
     revenaient dans le flux, soit une seconde mise en page complète en fin de transition, jusqu’à 186 ms à x4 au
     retour vers l’accueil). Lectures de style seulement, faites avant toute écriture : ni clientHeight ni offsetWidth. */
  resetScreenLive(target);
  const pad=getComputedStyle(wrap),padT=pad.paddingTop,padL=pad.paddingLeft,padR=pad.paddingRight;
  const maxC=getComputedStyle(cur).maxWidth;
  wrap.classList.add('transitioning');
  target.classList.add('active','sw-done');cur.classList.add('sw-live','sw-done');
  /* L’écran qui part reste là où on le regardait ; celui qui arrive s’affiche déjà à sa position de défilement
     (Retour ou Avancer : celle qu’on avait laissée, sinon le haut). Avant : les deux repartaient du haut, puis l’écran
     retrouvé sautait à sa place une fois la transition finie. fromY vient de l’événement scroll (aucune lecture de
     mise en page ici, comme le reste de cette fonction). */
  const fromY=wrapScrollY,toY=window.OceanNavigation?.restoreScroll?.()||0;
  cur.style.top=toY===fromY?padT:'calc('+padT+' + '+(toY-fromY)+'px)';cur.style.left=padL;cur.style.right=padR;cur.style.maxWidth=maxC;
  wrap.scrollTop=toY;
  /* D’un onglet à l’autre : glissé court dans le sens de la barre, avec fondu. Une page ouverte depuis un onglet
     (fiche, Jeu, Défis) est poussée par la droite pendant que l’écran d’avant recule un peu (il glisse d’un rien et
     rétrécit autour du milieu de ce qu’on regardait) ; au retour, le chemin inverse. transform et opacity seulement.
     motion.js (OceanMotion.zoom) : la photo de la carte fait le trajet, les écrans se fondent sans glisser. */
  const swap=!!(TAB_ROOT[s]&&TAB_ROOT[cur.id]),far=!swap;
  /* zoom : la photo de la carte fait le trajet (motion.js) ; les deux écrans se fondent sur place, en 300 ms comme
     avant (GO_ZOOM_MS) : l’ancien écran ne reste pas affiché plus longtemps pendant que la fiche se construit. */
  const zoom=!!window.OceanMotion?.zoom,still=reduce||zoom;
  const inX=still?0:dir*(swap?GO_TAB_IN:dir>0?GO_PUSH:GO_UNDER),outX=still?0:-dir*(swap?GO_TAB_OUT:dir>0?GO_UNDER:GO_PUSH);
  const goMs=reduce?160:zoom?GO_ZOOM_MS:far?GO_MS:TAB_GO_MS;
  /* Fondus : l’écran qui arrive, puis celui qui part (120 ms au moins ; 160 ms en mouvement réduit). En quittant
     Explorer, l’arrivée est la plus courte : la planète disparaît d’un coup (app-shell), il ne faut pas de vide. */
  const fadeIn=reduce?goMs:Math.max(120,Math.round(goMs*(cur.id==='spots'?.35:zoom?.6:far?.55:.7))),fadeOut=reduce?goMs:Math.max(120,Math.round(goMs*(far?.5:.45)));
  const OM=window.OceanMotion||{},spring=OM.snap||'cubic-bezier(.2,.9,.25,1)',easeOut=OM.easeOut||'cubic-bezier(.22,.8,.3,1)';
  /* Écran du dessous (celui qu’on quitte en avançant, celui qu’on retrouve en revenant) : son échelle part du milieu
     de l’écran visible. La hauteur de l’écran vient de motion.js (lue au redimensionnement), jamais d’une mesure ici. */
  const under=still||swap?null:dir>0?cur:target;
  const at=(el,x,k)=>'translate3d('+x+'px,0,0)'+(el===under?' scale('+k+')':'');
  if(under&&under.id!=='spots')under.style.transformOrigin='50% '+Math.round((under===cur?fromY:toY)+(OM.vh||800)/2)+'px';
  let waapi=false;
  if(typeof target.animate==='function'){
    /* Web Animations : part dès la première image (plus d’attente de deux images), sur le compositeur (transform/opacity),
       sans style en ligne à nettoyer. Courbes partagées de motion.js (OceanMotion.snap / easeOut). */
    try{
      const run=(el,frames,duration,easing,fill)=>{let a;try{a=el.animate(frames,{duration,easing,fill});}catch(_){a=el.animate(frames,{duration,easing:'cubic-bezier(.22,.9,.3,1)',fill});}goAnims.push(a);};
      /* Explorer : ses calques sont en position fixe (planète plein écran). Une animation de transform en ferait leur
         bloc conteneur et les rognerait pendant le glissement : fondu seul pour cet écran. */
      if(s!=='spots'&&inX)run(target,[{transform:at(target,inX,GO_BACK)},{transform:at(target,0,1)}],goMs,spring,'backwards');
      /* En quittant Explorer, la planète disparaît d’un coup (app-shell) : fondu d’arrivée plus court, pas de vide. */
      run(target,[{opacity:0},{opacity:1}],fadeIn,easeOut,'backwards');
      if(cur.id!=='spots'&&outX)run(cur,[{transform:at(cur,0,1)},{transform:at(cur,outX,GO_BACK)}],Math.round(goMs*.7),easeOut,'forwards');
      run(cur,[{opacity:1},{opacity:0}],fadeOut,easeOut,'forwards');
      waapi=true;
    }catch(_){stopGoAnims();}
  }
  if(!waapi){
    target.style.opacity='0';target.style.transform='translateX('+inX+'px)';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      /* Une navigation plus récente peut avoir remplacé ce fondu sous la scène d’activité. */
      if(request!==goSeq)return;
      target.style.transition='transform '+goMs+'ms var(--ob-snap,cubic-bezier(.2,.9,.25,1)), opacity '+fadeIn+'ms var(--ob-ease-out,ease)';
      cur.style.transition='transform '+Math.round(goMs*.7)+'ms var(--ob-ease-out,cubic-bezier(.4,0,.2,1)), opacity '+fadeOut+'ms var(--ob-ease-out,ease)';
      target.style.transform='translateX(0)';target.style.opacity='1';
      cur.style.transform='translateX('+outX+'px)';cur.style.opacity='0';
    }));
  }
  goTimer=setTimeout(()=>{
    if(request!==goSeq)return;
    goTimer=null;
    cur.classList.remove('active');stopGoAnims();
    resetScreenLive(cur);resetScreenLive(target);
    wrap.classList.remove('transitioning');
    if(wrap.scrollTop!==toY)wrap.scrollTop=toY;
    /* Ne reprend pas le focus à un champ déjà activé (ex. recherche ouverte depuis la loupe). */
    if(!target.contains(document.activeElement))wrap.focus({preventScroll:true});
    if(s==='home')animateCounts();
    if(s==='profile')renderProfile();
    window.OceanNavigation?.settled();
  },goMs+20);
}
function countUp(el){const t=+el.dataset.count;let c=0;const step=Math.max(1,Math.ceil(t/22));
  const id=setInterval(()=>{c+=step;if(c>=t){c=t;clearInterval(id);}el.textContent=c;},30);}
function animateCounts(){document.querySelectorAll('[data-count]').forEach(countUp);}
function bubbles(id){
  const c=document.getElementById(id);if(!c)return;let h='';
  for(let i=0;i<9;i++){const sz=4+Math.random()*10;h+=`<i style="left:${Math.random()*100}%;width:${sz}px;height:${sz}px;animation-duration:${4+Math.random()*4}s;animation-delay:${Math.random()*4}s"></i>`;}
  c.innerHTML=h;
}

/* ================= POULPY ASSISTANT ================= */
const QUICK=[["🏄 Quel spot aujourd'hui ?",'spot'],['🛟 Sécurité','secu'],['🌱 Geste écolo','eco'],['📈 Ma progression','prog']];
const SECU=[
  "Avant d'entrer, observe la mer 5 min : repère les zones où l'eau retourne vers le large, ce sont les <b>baïnes</b>. Évite-les ! 🌀",
  "Pour la baignade, respecte les <b>drapeaux</b> ; pour surfer, demande au <b>poste de secours</b> où te mettre à l’eau, et ne surfe jamais seul.",
  "Pris dans un courant ? <b>Ne lutte pas de face</b> : laisse-toi porter et nage parallèle à la plage pour en sortir.",
  "Au canard, garde ta planche <b>du côté de la vague</b> et protège ta tête à la remontée.",
  "Vérifie les <b>horaires de marée</b> : beaucoup de spots ne marchent qu'à marée basse ou haute. 🌙",
  "Échauffe-toi avant la session et garde toujours un œil sur les autres surfeurs autour de toi."
];
const ECO_T=[
  "Ramasse <b>3 déchets</b> à chaque session : si chaque surfeur le fait, les plages restent propres 🌊",
  "Viens avec une <b>gourde réutilisable</b> plutôt qu'une bouteille en plastique.",
  "Utilise une <b>wax écologique</b> et une crème solaire sans filtres nocifs pour les coraux.",
  "Covoiture ou viens à vélo au spot pour réduire ton empreinte carbone 🚲",
  "Signale les animaux en détresse ou les pollutions que tu croises : tu deviens un vrai gardien de l'océan 🐢"
];
let chatSeeded=false;
function renderQuick(){document.getElementById('chatQuick').innerHTML=QUICK.map(q=>`<div class="qchip" onclick="quick('${q[1]}')">${q[0]}</div>`).join('');}
function openChat(){
  document.getElementById('chatSheet').classList.add('open');
  setChatStatus();
  const fab=document.getElementById('poulpyFab');fab.classList.add('seen');fab.style.display='none';
  if(!chatSeeded){chatSeeded=true;
    addMsg('bot',"Coucou, c'est <b>Poulpy</b> 🐙 ! Demande-moi ce que tu veux sur l'océan : un <b>spot</b> à surfer, de la <b>technique</b> (take-off, canard…), la <b>faune marine</b> (requins, dauphins, méduses…), la <b>météo des vagues</b> (houle, marées, vent), l'<b>écologie</b> ou ta <b>progression</b>. Tu peux aussi me déplacer en glissant cette barre 👆");}
}
function closeChat(){document.getElementById('chatSheet').classList.remove('open');const f=document.getElementById('poulpyFab');f.style.display='';}
function chatDragInit(){
  const sheet=document.getElementById('chatSheet'),head=sheet.querySelector('.chat-head');if(!head||head._drag)return;head._drag=1;
  let on=false,sx,sy,sl,st;
  head.addEventListener('pointerdown',e=>{if(e.target.closest('.chat-close'))return;on=true;head.setPointerCapture(e.pointerId);
    const r=sheet.getBoundingClientRect(),pr=sheet.parentElement.getBoundingClientRect();sl=r.left-pr.left;st=r.top-pr.top;sx=e.clientX;sy=e.clientY;sheet.style.transition='none';});
  head.addEventListener('pointermove',e=>{if(!on)return;const pr=sheet.parentElement.getBoundingClientRect();
    let nl=sl+(e.clientX-sx),nt=st+(e.clientY-sy);
    nl=Math.max(6,Math.min(pr.width-sheet.offsetWidth-6,nl));nt=Math.max(6,Math.min(pr.height-sheet.offsetHeight-6,nt));
    sheet.style.left=nl+'px';sheet.style.top=nt+'px';sheet.style.right='auto';sheet.style.bottom='auto';});
  const end=()=>{on=false;sheet.style.transition='';};
  head.addEventListener('pointerup',end);head.addEventListener('pointercancel',end);
}
function addMsg(who,html,btn){
  const m=document.createElement('div');m.className='msg '+who;
  m.innerHTML=(who==='bot'?`<div class="msg-av">${octoTag()}</div>`:'')+`<div class="bubble2">${html}${btn?`<button class="msg-btn" onclick="${btn.onclick}">${btn.label}</button>`:''}</div>`;
  const c=document.getElementById('chatMsgs');c.appendChild(m);c.scrollTop=c.scrollHeight;
}
function showTyping(){const c=document.getElementById('chatMsgs');const m=document.createElement('div');m.className='msg bot typing';m.id='typingMsg';m.innerHTML=`<div class="msg-av">${octoTag()}</div><div class="bubble2"><i></i><i></i><i></i></div>`;c.appendChild(m);c.scrollTop=c.scrollHeight;}
function hideTyping(){const t=document.getElementById('typingMsg');if(t)t.remove();}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function pick(a){return a[Math.floor(Math.random()*a.length)];}
/* poulpy-assistant.js completes this chat; every answer comes from the guide below. */
function setChatStatus(){const el=document.getElementById('chatStatus');if(el)el.textContent='Ton guide océan, prêt';}
function chatSend(text){text=String(text||'').trim();if(!text)return;addMsg('user',esc(text));const reply=poulpyReply(text);addMsg('bot',reply.html,reply.btn);}
function chatSendInput(){const i=document.getElementById('chatInput');chatSend(i.value);i.value='';}
function quick(t){const map={spot:"Quel spot tu me conseilles aujourd'hui ?",secu:"Donne-moi un conseil de sécurité",eco:"Un geste écolo à faire ?",prog:"Où en est ma progression ?"};chatSend(map[t]);}
function openFromChat(s){closeChat();go(s);}
function openSpotFromChat(id){closeChat();openSpot(id);}
/* ---- Poulpy : connaissances spots, faune & planches ---- */
const ALIAS={jbay:['j-bay','jeffreys'],teahupoo:['teahupo'],pipeline:['banzai','oahu'],puerto:['escondido','zicatela'],lapalmyre:['royan','pontaillac'],capferret:['ferret'],lafitenia:['jean-de-luz','luz'],guethary:['parlementia'],anchorpoint:['taghazout','anchor'],cloud9:['siargao'],skeletonbay:['skeleton'],dungeons:['cape town','sentinelle'],mavericks:['maverick'],snapper:['superbank'],mardelplata:['mar del'],puntadelobos:['pichilemu'],puntaroca:['libertad'],waikiki:['honolulu'],nazare:['nazaré'],biarritz:['basques'],floripa:['florianopolis'],supertubos:['peniche']};
const FAUNA=Object.fromEntries(SPOTS.filter(s=>s.fauna).map(s=>[s.id,s.fauna]));
const ZONES=Object.fromEntries(SPOTS.filter(s=>s.zones).map(s=>[s.id,s.zones]));
function spotGuide(s,act){
  return window.OceanFieldGuide?OceanFieldGuide.facts(s,act):[];
}

var ICON={
fond:'<path d="M3 18c2-1 4-1 6 0s4 1 6 0 4-1 6 0"/><path d="M3 13c2-1 4-1 6 0s4 1 6 0 4-1 6 0"/><path d="M3 8c2-1 4-1 6 0s4 1 6 0 4-1 6 0"/>',
wave:'<path d="M2 9c2.2 0 2.2-2.4 4.4-2.4S8.6 9 10.8 9 13 6.6 15.2 6.6 17.4 9 19.6 9"/><path d="M2 14c2.2 0 2.2-2.4 4.4-2.4S8.6 14 10.8 14 13 11.6 15.2 11.6 17.4 14 19.6 14"/><path d="M2 19c2.2 0 2.2-2.4 4.4-2.4S8.6 19 10.8 19 13 16.6 15.2 16.6 17.4 19 19.6 19"/>',
planche:'<path d="M12 2c3.5 3 5 8 5 13a5 5 0 0 1-10 0c0-5 1.5-10 5-13z"/><path d="M12 7v10"/>',
saison:'<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16"/><path d="M8 3v4M16 3v4"/>',
affluence:'<circle cx="9" cy="8" r="3"/><path d="M4 19c0-3.5 2.2-5.5 5-5.5s5 2 5 5.5"/><circle cx="17" cy="9.5" r="2.3"/><path d="M14.7 19c.2-2.6 1.6-4.2 3.6-4.2 2.3 0 3.9 2 4 4.7"/>',
plan_eau:'<path d="M12 3.5c3.4 4.4 6 8 6 11a6 6 0 1 1-12 0c0-3 2.6-6.6 6-11z"/>',
vent:'<path d="M3 8h9a2.5 2.5 0 1 0-2.3-3.4"/><path d="M3 13h13a2.7 2.7 0 1 1-2.5 3.7"/><path d="M3 18h7"/>',
materiel:'<path d="M8 8V6a4 4 0 0 1 8 0v2"/><rect x="5" y="8" width="14" height="12" rx="3"/><path d="M9 12h6"/>',
temperature:'<path d="M12 3.5a2.3 2.3 0 0 0-2.3 2.3v8.4a4 4 0 1 0 4.6 0V5.8A2.3 2.3 0 0 0 12 3.5z"/><path d="M12 9v5"/>',
visibilite:'<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
observer:'<path d="M3 12c3-4 8-6 12-4 2 1 4 2.5 6 4-2 1.5-4 3-6 4-4 2-9 0-12-4z"/><circle cx="15.5" cy="10.7" r=".9" fill="currentColor"/>',
profondeur:'<path d="M12 3v13"/><path d="M7.5 12 12 16.5 16.5 12"/><path d="M5 20h14"/>',
surveillance:'<path d="M6 3v18"/><path d="M6 4h11l-2.5 3.5L17 11H6"/>',
conditions_ok:'<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3 11 15l5-6"/>',
vigilance:'<path d="M12 3.5 2.5 20.5h19z"/><path d="M12 9.5v5M12 17.5h.01"/>',
pin:'<path d="M12 21s-6.5-6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',etoile:'<path d="M12 3.6l2.5 5.4 5.9.7-4.4 4 1.2 5.8L12 16.6 6.8 19.5 8 13.7l-4.4-4 5.9-.7z"/>',feuille:'<path d="M20.2 3.8C10.4 4.4 4.6 9.4 4.6 16.6c0 1.3.2 2.4.6 3.2 7.6.5 13.1-4.6 14.4-11.6.4-2.2.6-3.4.6-4.4z"/><path d="M4.2 20.4C6 15 9.8 11.2 15.4 9"/>',niveau:'<path d="M5.5 20v-4.5M12 20V9.5M18.5 20V4.5"/>',bpoisson:'<ellipse cx="10.5" cy="12" rx="7.5" ry="4.6"/><path d="M18 12 22 8.6v6.8z"/><path d="M14.4 9.4 15.6 12l-1.2 2.6"/><circle cx="6.5" cy="11.2" r=".9" fill="currentColor"/>',mammifere:'<path d="M2.5 13.5 6 10.5v6z"/><path d="M6 13.5c2.6-3.6 7-5.4 11-4.3 2.2.6 3.8 2 4.5 3.6-1.4 2.4-4.6 3.8-8.4 3.6-3-.2-5.6-1.2-7.1-2.9z"/><path d="M12.5 9.2q.6-3 2.4-3.6-.5 1.8 0 3.6"/><circle cx="18.4" cy="12.2" r=".9" fill="currentColor"/>',reptile:'<ellipse cx="11" cy="12.5" rx="6.5" ry="5"/><path d="M17.5 12.5h3.5"/><path d="M6 8.2 4.4 6.4M6 16.8 4.4 18.6M15 8.6l1.4-1.8M15 16.4l1.4 1.8"/><path d="M8 10.5h6M8 14.5h6M11 8v9"/>',invertebre:'<path d="M12 4c4 0 6.5 2.6 6.5 6 0 3.4-2.5 5.4-6.5 5.4S5.5 13.4 5.5 10C5.5 6.6 8 4 12 4z"/><path d="M8 15q-1.5 3 0 5M12 15.4v5M16 15q1.5 3 0 5"/><circle cx="9.6" cy="9.6" r=".9" fill="currentColor"/><circle cx="14.4" cy="9.6" r=".9" fill="currentColor"/>',oiseau:'<path d="M4 14q5-7 11-7 3 0 5 2-3 1-4 3.5-1.6 4-6 4.5-4 .4-6-3z"/><path d="M8 17.5 6.5 21"/><circle cx="16.6" cy="9.4" r=".9" fill="currentColor"/>',algue:'<path d="M9 21q-3-6 0-10 3-4 0-8"/><path d="M15 21q3-5 0-9 -3-4 0-7"/><path d="M12 21q-1.6-7 0-12"/>',corail:'<path d="M12 21V11"/><path d="M12 15q-3-1.4-4-5M12 13q3-1.4 4-5"/><path d="M8 10q-2.6-.6-3-3.4M16 8q2.6-.6 3-3.4"/><path d="M6 21h12"/>',
spirale:'<path d="M12 12c-3 0-3-4 0-4s4 3 4 6-3 6-7 6-7-4-7-8 3-9 9-9"/>',
eclair:'<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>',
rocher:'<path d="M3 17c0-2 1.6-3 3-4.6C7.6 10 9 8 12 8s4 2 5.6 4.4c1.4 1.7 3.4 2.7 3.4 4.6 0 1.7-2 3-9 3s-9-1.3-9-3z"/>',
interdit:'<circle cx="12" cy="12" r="8.5"/><path d="M6.5 6.5l11 11"/>',
coeur:'<path d="M12 20.2s-7.5-4.6-9.7-9.2C.6 7.6 2.3 4 5.8 3.4c2-.3 3.8.7 5 2.3l1.2 1.6 1.2-1.6c1.2-1.6 3-2.6 5-2.3 3.5.6 5.2 4.2 3.5 7.6-2.2 4.6-9.7 9.2-9.7 9.2z"/>',
balai:'<path d="M6 8h12l-1 11.2a1.8 1.8 0 0 1-1.8 1.6H8.8A1.8 1.8 0 0 1 7 19.2z"/><path d="M4.5 8h15M9.5 8V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V8"/><path d="M10 12v5M14 12v5"/>',
bouteille:'<path d="M10 2h4v3.2l1.6 2.4c.3.4.4.9.4 1.4V20a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9c0-.5.1-1 .4-1.4L10 5.2z"/><path d="M9 12h6"/>',
velo:'<circle cx="6" cy="17" r="3.4"/><circle cx="18" cy="17" r="3.4"/><path d="M6 17l4-9h4l3 9M10 8h3M9 12h7"/>',
poisson:'<path d="M3 12c3-4 8-6 12-4 2 1 4 2.5 6 4-2 1.5-4 3-6 4-4 2-9 0-12-4z"/><circle cx="15.5" cy="10.7" r=".9" fill="currentColor"/>',
soleil:'<circle cx="12" cy="12" r="4.2"/><path d="M12 3v2.2M12 18.8V21M4.2 12H2M22 12h-2.2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5"/>',
neige:'<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/>',
grotte:'<path d="M3 20c0-6 4-11 9-11s9 5 9 11"/><path d="M3 20h18"/>',
bateau:'<path d="M4 14h16l-2 5.5a2 2 0 0 1-1.9 1.5H7.9A2 2 0 0 1 6 19.5z"/><path d="M12 14V4M12 4l4 3M12 7 8.5 9.3"/>',
marche:'<circle cx="13" cy="4.3" r="1.8"/><path d="M9 21l2-6-2.3-2 .8-4.4L12 7l2 2.3 3 1"/><path d="M9.5 15l-3 2.5"/>',
carte:'<path d="M9 4 4 6v14l5-2 6 2 5-2V4l-5 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
sunrise:'<path d="M4 18h16"/><path d="M6 18a6 6 0 0 1 12 0"/><path d="M12 4v3M5 11l1.8 1.2M19 11l-1.8 1.2"/>',
camera:'<rect x="3" y="7" width="18" height="13" rx="3.2"/><circle cx="12" cy="13.5" r="3.4"/><path d="M8 7l1.4-2.4h5L16 7"/>',
recycle:'<path d="M4 12a8 8 0 0 1 13.6-5.7M20 12a8 8 0 0 1-13.6 5.7"/><path d="M17.6 4v3.3h-3.3M6.4 20v-3.3h3.3"/>',
flamme:'<path d="M12 3.2c1 3-1 4-2.1 5.8-.9 1.5-.8 3.6.6 4.6.5-1 1-1.9 1.9-2.4.4 2 1.9 2.6 1.9 4.6a4.3 4.3 0 0 1-8.6 0c0-2.1 1.6-3.7 3.2-5.3C8 9.4 11 7.2 12 3.2z"/>',
trophee:'<path d="M7 4h10v1.5h2.5a.8.8 0 0 1 .8.9c-.2 2-1.6 3.4-3.6 3.7A5.2 5.2 0 0 1 13 13v2h2.2a.8.8 0 0 1 0 1.6H8.8a.8.8 0 0 1 0-1.6H11v-2a5.2 5.2 0 0 1-3.7-2.9C5.3 9.8 3.9 8.4 3.7 6.4a.8.8 0 0 1 .8-.9H7zM5.6 7c.2.9.8 1.6 1.5 1.9V7zm12.9 0H17v1.9c.7-.3 1.3-1 1.5-1.9z" fill="currentColor"/><rect x="8" y="18.4" width="8" height="2" rx="1" fill="currentColor"/>',
dauphin:'<path d="M3 15c3-6 9-10 15-8-1 1-1 2 0 3 2 .5 3 2 2 4-3 3-8 3-11 1-2 1-4 1-6 0z" fill="currentColor"/><circle cx="16" cy="9" r=".9" fill="#fff"/>',
couronne:'<path d="M4 18h16l-1.4-8-4 3-2.6-5-2.6 5-4-3z" fill="currentColor"/>',
cadenas:'<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
requin:'<path d="M2.5 15c4-5.5 11-8 17-4.5-1.6.4-2.8 1.4-3.4 2.8 1.7 1.6 4 1.9 6 .9-1.7 2.4-4.6 3.4-7.3 2.5-2.7 2.6-6.7 3.1-10 1.3 2-.6 3.5-2 4.2-3.8-2.2.2-4.4.1-6.5-.2z" fill="currentColor"/><path d="M12.8 9.6c.3-1.6 1.4-2.9 2.9-3.5-.1 1.5.4 2.9 1.4 4-1.5.2-3-.1-4.3-.5z" fill="currentColor"/>',
tortue:'<ellipse cx="10.3" cy="12.5" rx="6.3" ry="4.9" fill="currentColor"/><circle cx="18.2" cy="12.2" r="2" fill="currentColor"/><ellipse cx="7.6" cy="7.6" rx="1.7" ry="1.1" fill="currentColor" transform="rotate(-25 7.6 7.6)"/><ellipse cx="7.6" cy="17.4" rx="1.7" ry="1.1" fill="currentColor" transform="rotate(25 7.6 17.4)"/><ellipse cx="3.2" cy="12.5" rx="1.5" ry=".9" fill="currentColor"/>'
};
/* Pictos dessinés (Rivages découpés, assets/pictos) quand ils existent ; tracé au trait sinon (commandes, flèches). */
function uic(key,cls){var P=window.PoulpyIcons;if(P&&P.has){if(P.has(key))return P.svg(key,cls);if(!ICON[key])return P.svg('pin',cls);}return '<svg'+(cls?' class="'+cls+'"':'')+' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+(ICON[key]||ICON.pin)+'</svg>';}
var SURF_ICON=uic('surf');
var PIN_ICON=uic('pin');
var LEAF_ICON=uic('feuille');
var HEART_ICON=uic('coeur');
var GICON={
  "Type de fond":['fond','var(--k-sand)','var(--k-sand-ink)'],
  "Mar\u00e9e":['wave','var(--k-blue)','var(--k-blue-ink)'],
  "Planche conseill\u00e9e":['planche','var(--k-coral)','var(--k-coral-ink)'],
  "Saison":['saison','var(--k-green)','var(--k-green-ink)'],
  "Affluence":['affluence','var(--k-violet)','var(--k-violet-ink)'],
  "Plan d'eau":['plan_eau','var(--k-blue)','var(--k-blue-ink)'],
  "Vent id\u00e9al":['vent','var(--k-blue)','var(--k-blue-ink)'],
  "Mat\u00e9riel":['materiel','var(--k-coral)','var(--k-coral-ink)'],
  "Temp\u00e9rature de l'eau":['temperature','var(--k-coral)','var(--k-coral-ink)'],
  "Visibilit\u00e9":['visibilite','var(--k-blue)','var(--k-blue-ink)'],
  "\u00c0 observer":['observer','var(--k-green)','var(--k-green-ink)'],
  "Profondeur":['profondeur','var(--k-blue)','var(--k-blue-ink)'],
  "Type de plage":['fond','var(--k-sand)','var(--k-sand-ink)'],
  "Surveillance":['surveillance','var(--k-coral)','var(--k-coral-ink)'],
  "Conditions id\u00e9ales":['conditions_ok','var(--k-green)','var(--k-green-ink)'],
  "Vigilance":['vigilance','var(--k-sand)','var(--k-sand-ink)'],
  "Meilleure période":['saison','var(--k-green)','var(--k-green-ink)'],
  "Vent dominant":['vent','var(--k-blue)','var(--k-blue-ink)'],
  "Niveau du spot":['niveau','var(--k-violet)','var(--k-violet-ink)']
};
/* Libelles courts pour la grille : en petites capitales dans une demi-colonne,
   « Planche conseillee » passait a la ligne et decalait la valeur. La cle
   longue reste celle de GICON et de spotGuide(). */
var GSHORT={"Type de fond":"Fond","Vent dominant":"Vent","Planche conseillée":"Planche",
  "Meilleure période":"Période","Niveau du spot":"Niveau",
  "Température de l'eau":"Eau","Type de plage":"Plage",
  "Conditions idéales":"Conditions"};
function gline(k,v,wide){
  /* Tuile et non plus ligne : le libelle passe au-dessus de la valeur, donc il
     ne decale plus rien. Une valeur longue prend la largeur entiere plutot que
     de s'empiler sur quatre lignes etroites. */
  var gi=GICON[k]||['pin','var(--k-grey)','var(--k-grey-ink)'];
  if(wide===undefined)wide=String(v).length>32;
  /* La famille de couleur de GICON ne teintait qu'un carre de 26 px ; elle
     habille maintenant la tuile entiere, et la pastille passe en aplat. */
  return '<div class="gt'+(wide?' wide':'')+'" style="background:linear-gradient(160deg,#fff 12%,'
       + gi[1]+');border-color:'+gi[1]+'"><div class="gth">'
       + '<span class="gic" style="background:'+gi[2]+'">'+uic(gi[0])+'</span>'
       + '<span class="gk">'+(GSHORT[k]||k)+'</span></div>'
       + '<div class="gv">'+v+'</div></div>';
}
function renderGuide(s,act){
  return window.OceanFieldGuide?OceanFieldGuide.render(s,act):'';
}

var LVLTXT={debutant:'Débutant',intermediaire:'Intermédiaire',expert:'Expert',variable:'Niveau à évaluer'};
/* Pictos des lignes de danger (« À surveiller »). Les emojis du catalogue sont normalisés SANS le sélecteur de
   variante U+FE0F (dangerStyle le retire du texte cherché) : « ☀ » et « ☀️ » donnent la même entrée.
   La couleur est un signal de gravité, jamais un décor : corail = danger sérieux (requin, crocodile, méduse,
   cyclone, secours éloignés, interdit, santé), sable = vigilance, bleu = l'eau (courant, vent, froid, bateaux),
   violet = affluence, vert = faune et nature, pierre = relief. Quatrième valeur à 1 : emoji trop général
   (⚠️, bateaux, voiture…) dont le texte de la ligne peut préciser le picto. */
var DANGER_FAMILY={
  coral:['var(--k-coral)','var(--k-coral-ink)'],sand:['var(--k-sand)','var(--k-sand-ink)'],
  blue:['var(--k-blue)','var(--k-blue-ink)'],violet:['var(--k-violet)','var(--k-violet-ink)'],
  green:['var(--k-green)','var(--k-green-ink)'],stone:['var(--k-stone)','var(--k-stone-ink)']
};
var DANGER_MAP=(function(){
  var m={};
  function add(key,fam,soft,emojis){emojis.forEach(function(e){m[e]=[key,DANGER_FAMILY[fam][0],DANGER_FAMILY[fam][1],soft?1:0];});}
  /* eau, courants, météo */
  add('spirale','blue',0,['\u{1F300}']);                                  /* 🌀 courants, baïnes */
  add('wave','blue',0,['\u{1F30A}','\u{1F4A7}','⏳','\u{1F9B5}']);      /* 🌊 vagues · 💧 eau · ⏳ marée · 🦵 effort */
  add('vent','blue',0,['\u{1F4A8}','\u{1F32C}','\u{1FA81}']);              /* 💨 🌬 vent · 🪁 kite */
  add('neige','blue',0,['\u{1F976}','❄','\u{1F9CA}']);                /* 🥶 ❄ 🧊 eau froide */
  add('eclair','sand',0,['⚡']);                                      /* ⚡ éclairs */
  add('orage_pluie','sand',0,['⛈']);                                 /* ⛈ orages */
  add('pluie','blue',0,['\u{1F327}']);                                    /* 🌧 pluie, mousson, crues */
  add('cyclone_typhon','coral',0,['\u{1F32A}']);                          /* 🌪 typhons */
  add('soleil','sand',0,['☀']);                                      /* ☀ soleil, UV */
  add('temperature','sand',0,['\u{1F321}']);                              /* 🌡 chaleur */
  add('profondeur','blue',0,['⬇']);                                  /* ⬇ profondeur */
  add('visibilite','blue',0,['\u{1F319}']);                               /* 🌙 plongée de nuit */
  /* relief, plage, accès */
  add('fond','sand',0,['\u{1F3D6}','\u{1F3DC}']);                          /* 🏖 🏜 fond, plage */
  add('rocher','stone',0,['\u{1FAA8}','\u{1F9D7}','\u{1FAB5}']);           /* 🪨 rochers · 🧗 falaises · 🪵 bois flottés */
  add('rocher','stone',1,['\u{1F3D4}','⛰']);                         /* 🏔 ⛰ montagne, altitude */
  add('grotte','stone',0,['\u{1F573}','\u{1F56F}','\u{1F526}']);          /* 🕳 🕯 🔦 grottes, plongée en cavité */
  add('marche','green',0,['\u{1F6B6}','\u{1F97E}','\u{1F9B6}']);          /* 🚶 🥾 🦶 marche d'accès */
  add('flamme','coral',0,['\u{1F525}','\u{1F30B}']);                      /* 🔥 🌋 feu, volcan */
  add('vigilance','sand',1,['⚠','ℹ','\u{1F9ED}','\u{1F697}','\u{1F699}']); /* ⚠ ℹ 🧭 🚗 🚙 */
  add('vigilance','sand',0,['\u{1F5FF}','\u{1F3A3}','\u{1FA82}','\u{1F965}','\u{1F3AB}']); /* 🗿 🎣 🪂 🥥 🎫 */
  add('vigilance','coral',0,['\u{1F4A3}','\u{1F43B}']);                   /* 💣 munitions · 🐻 ours */
  add('interdit','coral',0,['\u{1F6AB}','\u{1F6B7}','\u{1F9F4}','\u{1F3AF}']); /* 🚫 🚷 🧴 🎯 interdictions */
  add('drapeau_attention','sand',0,['\u{1F6A9}']);                        /* 🚩 drapeaux */
  add('surveillance','sand',0,['\u{1F3CA}']);                             /* 🏊 baignade surveillée */
  add('secours_eloignes','coral',0,['\u{1F3E5}','\u{1F691}']);            /* 🏥 🚑 secours éloignés */
  add('sante_maladie','coral',0,['\u{1F9A0}','\u{1FA79}','\u{1F441}']);   /* 🦠 🩹 👁 santé */
  add('moustique','sand',0,['\u{1F99F}']);                                /* 🦟 moustiques */
  add('feuille','coral',0,['\u{1F333}']);                                 /* 🌳 mancenillier toxique */
  /* bateaux et épaves */
  add('bateau','blue',0,['\u{1F6A4}']);                                   /* 🚤 */
  add('bateau','blue',1,['⛵','\u{1F6A2}','\u{1F6E5}','⛴','\u{1F6F3}','⚓','\u{1F6A3}']); /* ⛵ 🚢 🛥 ⛴ 🛳 ⚓ 🚣 */
  /* foule */
  add('affluence','violet',0,['\u{1F465}','\u{1F3C4}']);                   /* 👥 🏄 affluence, line-up chargé */
  /* faune : verte quand on la protège, corail quand elle est à risque */
  add('requin','coral',0,['\u{1F988}']);                                  /* 🦈 */
  add('animal_a_risque','coral',0,['\u{1F40A}']);                         /* 🐊 crocodiles */
  add('meduse','coral',0,['\u{1FABC}']);                                  /* 🪼 méduses */
  add('reptile','coral',0,['\u{1F40D}']);                                 /* 🐍 serpents marins */
  add('reptile','green',0,['\u{1F98E}']);                                 /* 🦎 iguanes */
  add('tortue','green',0,['\u{1F422}']);                                  /* 🐢 */
  add('dauphin','green',0,['\u{1F42C}']);                                 /* 🐬 */
  add('mammifere','green',0,['\u{1F9AD}','\u{1F998}','\u{1F40B}']);        /* 🦭 🦘 🐋 */
  add('poisson','blue',0,['\u{1F41F}','\u{1F420}']);                      /* 🐟 🐠 raies, mantas */
  add('invertebre','green',0,['\u{1F419}']);                              /* 🐙 */
  add('oursin','sand',0,['\u{1F994}']);                                   /* 🦔 (oursins) */
  add('oiseau','green',0,['\u{1F9A9}','\u{1F426}','\u{1F427}']);          /* 🦩 🐦 🐧 */
  add('corail','sand',0,['\u{1FAB8}']);                                   /* 🪸 coraux, récifs */
  add('feuille','green',0,['\u{1F33F}']);                                 /* 🌿 herbiers, parc */
  add('algue','green',0,['\u{1F33E}']);                                   /* 🌾 roselières */
  return m;
})();
/* Repli du texte quand l'emoji est inconnu (ou « souple ») : mots entiers, sans accents ni casse, du plus grave
   au plus courant. Dernier recours : un picto d'attention (plus l'épingle grise). */
var DANGER_FALLBACK=['repli_attention',DANGER_FAMILY.sand[0],DANGER_FAMILY.sand[1]];
var DANGER_WORDS=[
  [/\brequins?\b/,'requin','coral'],
  [/\b(?:crocodiles?|alligators?|caimans?)\b/,'animal_a_risque','coral'],
  [/\b(?:meduses?|cubomeduses?|physalies?)\b/,'meduse','coral'],
  [/\b(?:cyclones?|typhons?|ouragans?|tornades?|tempetes?)\b/,'cyclone_typhon','coral'],
  [/\b(?:secours|hopital|hopitaux|isole|isolee|isoles|isolees|isolement|evacuation)\b/,'secours_eloignes','coral'],
  [/\b(?:bateaux?|ferr(?:y|ies)|navires?|paquebots?|cargos?|barques?|navettes?|navigation|croisieres?|jet-?skis?|pirogues?|boutres?|mouillages?|pontons?|liveaboard|trafic)\b/,'bateau','blue'],
  [/\b(?:epaves?|penetration|penetrer|penetre)\b/,'epave_penetration','coral'],
  [/\b(?:bilharziose|paludisme|dengue|toxiques?|venimeux|venimeuse|urticant|urticante|irritante?)\b/,'sante_maladie','coral'],
  [/\b(?:orages?|orageux|foudre|eclairs?)\b/,'orage_pluie','sand'],
  [/\b(?:rochers?|rocheux|rocheuse|rocheuses|pierres?|falaises?|cailloux|galets|lave)\b/,'rocher','stone'],
  [/\b(?:pluies?|pluvieux|mousson|crues?|averses?|inondations?)\b/,'pluie','blue'],
  [/\boursins?\b/,'oursin','sand'],
  [/\b(?:moustiques?|moucherons?)\b/,'moustique','sand'],
  [/\b(?:coraux|corail|recifs?|reef)\b/,'corail','sand'],
  [/\b(?:herbiers?|algues?|kelp|posidonie|roselieres?)\b/,'algue','green'],
  [/\b(?:interdit|interdite|interdits|interdites|interdiction|obligatoire|obligatoires|permis|taxe|reglemente|reglementee|reglementes|reglementees|ferme|fermee|fermes|fermees|fermeture|autorisation)\b/,'interdit','coral'],
  [/\b(?:courants?|baines?|arrachement|dessalage|derive)\b/,'spirale','blue'],
  [/\b(?:vent|vents|mistral|brise|tramontane|rafales?|kite)\b/,'vent','blue'],
  [/\b(?:froid|froide|froides|glacial|glaciale|glaciaire|fraiche|fraiches|frais|hypothermie|combinaison)\b/,'neige','blue'],
  [/\b(?:soleil|insolation|chaleur|canicule|uv)\b/,'soleil','sand'],
  [/\b(?:marees?)\b/,'wave','blue'],
  [/\b(?:profond|profonde|profonds|profondes|profondeur|profondeurs|tombant)\b/,'profondeur','blue'],
  [/\b(?:affluence|foule|frequente|frequentes|frequentee|frequentees|ecoles?|line-?up)\b/,'affluence','violet'],
  [/\b(?:drapeaux?)\b/,'drapeau_attention','sand'],
  [/\b(?:surveillance|surveillee|surveillees)\b/,'surveillance','sand'],
  [/\btortues?\b/,'tortue','green'],
  [/\bdauphins?\b/,'dauphin','green'],
  [/\b(?:baleines?|phoques?|otaries?|lamantins?)\b/,'mammifere','green'],
  [/\b(?:raies?|mantas?|poissons?)\b/,'poisson','blue'],
  [/\b(?:oiseaux|manchots?|flamants?)\b/,'oiseau','green'],
  [/\b(?:serpents?|iguanes?)\b/,'reptile','green'],
  [/\bours\b/,'vigilance','coral']
];
function dangerWords(text){
  var t=String(text==null?'':text).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[’‘`]/g,"'");
  for(var i=0;i<DANGER_WORDS.length;i++){
    if(DANGER_WORDS[i][0].test(t)){var f=DANGER_FAMILY[DANGER_WORDS[i][2]];return [DANGER_WORDS[i][1],f[0],f[1]];}
  }
  return null;
}
/* [picto, fond, encre] d'une ligne de danger : l'emoji d'abord (sans U+FE0F), puis le texte, puis le repli. */
function dangerStyle(emoji,text){
  var e=String(emoji==null?'':emoji).replace(/️/g,'').trim();
  var hit=Object.prototype.hasOwnProperty.call(DANGER_MAP,e)?DANGER_MAP[e]:null;
  if(hit&&!hit[3])return [hit[0],hit[1],hit[2]];
  var w=dangerWords(text);
  if(w)return w;
  return hit?[hit[0],hit[1],hit[2]]:DANGER_FALLBACK.slice();
}
/* Fiche v2, onglet Sécurité, « À surveiller » : un pictogramme en trait par ligne de danger (maquette validée), dessiné
   comme ceux des relevés (24 × 24, trait 1,6, couleur du texte). Même clé que dangerStyle ; une clé sans dessin propre
   prend le plus proche (DANGER_TRAIT_ALIAS), sinon le triangle d'attention. Le texte du danger reste entier à côté. */
var DANGER_TRAIT={
  spirale:'<path d="M12 12c-3 0-3-4 0-4s4 3 4 6-3 6-7 6-7-4-7-8 3-9 9-9"/>',
  wave:'<path d="M2.5 8c2.2 0 2.2-2.2 4.4-2.2S9.1 8 11.3 8s2.2-2.2 4.4-2.2S17.9 8 20.1 8M2.5 13c2.2 0 2.2-2.2 4.4-2.2S9.1 13 11.3 13s2.2-2.2 4.4-2.2 2.2 2.2 4.4 2.2M2.5 18c2.2 0 2.2-2.2 4.4-2.2s2.2 2.2 4.4 2.2 2.2-2.2 4.4-2.2 2.2 2.2 4.4 2.2"/>',
  rocher:'<path d="M2.5 19.5h19"/><path d="M4 19.5l3.2-6.5 2.8 2.4L13.5 8.5l6 11"/>',
  bateau:'<path d="M4 14h16l-2 5.5a2 2 0 0 1-1.9 1.5H7.9A2 2 0 0 1 6 19.5z"/><path d="M12 14V3.5l6 7.5h-6"/>',
  vent:'<path d="M3 8h9a2.5 2.5 0 1 0-2.3-3.4M3 13h13a2.7 2.7 0 1 1-2.5 3.7M3 18h7"/>',
  corail:'<path d="M12 21v-8.5M12 12.5c-2.6 0-4-1.8-4-4.5V5M12 15.5c2.6 0 4-1.8 4-4.5V7M8 8.5 5.5 6.5M16 11l2.4-2M7 21h10"/>',
  neige:'<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M10 4.5 12 6.5l2-2M10 19.5l2-2 2 2"/>',
  affluence:'<circle cx="9" cy="8" r="3"/><path d="M3.5 19.5c0-3.6 2.3-5.8 5.5-5.8s5.5 2.2 5.5 5.8"/><circle cx="17" cy="9.5" r="2.3"/><path d="M15.3 14.2c.6-.2 1.2-.3 1.7-.3 2.5 0 4 1.9 4 5"/>',
  interdit:'<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  soleil:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8V5M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/>',
  eclair:'<path d="M13.5 2.5 4.5 14h6.5l-1.5 7.5 9-11.5H12z"/>',
  vigilance:'<path d="M12 3.5 2.5 20h19z"/><path d="M12 9.5v5M12 17.3h.01"/>',
  requin:'<path d="M2.5 18.5c2 0 3-1.3 5-1.3s3 1.3 5 1.3 3-1.3 5-1.3 3 1.3 4 1.3"/><path d="M6 15C8 9.8 12 6 17.5 5c-1.5 2.8-1.9 6-1 10"/>',
  secours:'<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/>',
  sante:'<circle cx="12" cy="12" r="8.5"/><path d="M12 8.2v7.6M8.2 12h7.6"/>',
  fond:'<path d="M2.5 20h19M5 20c1-3.2 3.6-5 7-5s6 1.8 7 5"/><path d="M12 15V4.5M5.5 8.5C6.5 6 9 4.5 12 4.5s5.5 1.5 6.5 4z"/>',
  cyclone:'<circle cx="12" cy="12" r="3"/><path d="M15 12c0-4.6-2.6-8-7.5-9.5M9 12c0 4.6 2.6 8 7.5 9.5"/>',
  meduse:'<path d="M5 12a7 7 0 0 1 14 0z"/><path d="M8.2 12v3c0 1.6-1 2.6-1 4.5M12 12v8.5M15.8 12v3c0 1.6 1 2.6 1 4.5"/>',
  surveillance:'<path d="M7.5 21l2-10M16.5 21l-2-10M8.6 16h6.8M6.5 11h11M9 11V7.5h6V11M12 7.5V3l3.5 1.3L12 5.6"/>',
  drapeau:'<path d="M6 21V3.5"/><path d="M6 4.5h11l-2.5 3.5 2.5 3.5H6"/>',
  feuille:'<path d="M5 19C5 10.5 10 5.5 19 5c0 9-5 14-14 14z"/><path d="M5 19l8-8"/>',
  tortue:'<ellipse cx="10.5" cy="12" rx="7" ry="5.2"/><path d="M17.4 10.8c.9-1.5 3.8-1.4 4 .7.2 1.7-1.8 2.4-3.6 1.4M6.4 7.7 5 5.3M6.4 16.3 5 18.7M14.6 16.4l1.3 2.3M14.6 7.6l1.3-2.3"/><ellipse cx="10.5" cy="12" rx="3.6" ry="2.5"/>',
  marche:'<circle cx="13" cy="4.3" r="1.8"/><path d="M9 21l2-6-2.3-2 .8-4.4L12 7l2 2.3 3 1M9.5 15l-3 2.5"/>',
  poisson:'<path d="M3.5 7.5 7 12l-3.5 4.5"/><path d="M7 12c2.5-3.6 5.5-5.5 8.5-5.5S20.5 9 21 12c-.5 3-2.5 5.5-5.5 5.5S9.5 15.6 7 12z"/><path d="M16.5 10.7h.01"/>',
  orage:'<path d="M7 16.5a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.7 1.3A3.4 3.4 0 0 1 17 16.5"/><path d="M12.6 12.5l-2.2 4h3.2l-2.2 4"/>',
  pluie:'<path d="M7 14.5a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.7 1.3A3.4 3.4 0 0 1 17 14.5"/><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/>',
  grotte:'<path d="M3 20c0-6 4-11 9-11s9 5 9 11M3 20h18"/><path d="M9.5 20c0-2.5 1.1-4.5 2.5-4.5s2.5 2 2.5 4.5"/>',
  profondeur:'<path d="M12 3v13M7.5 11.5 12 16l4.5-4.5M5 20h14"/>',
  mammifere:'<path d="M10.9 19.3c.5-2 .9-4 1.1-6.3M13.1 19.3c-.5-2-.9-4-1.1-6.3M12 13c-1-3.6-4.4-5.6-8.5-5.2 1 3.6 4.3 5.6 8.5 5.2zM12 13c1-3.6 4.4-5.6 8.5-5.2-1 3.6-4.3 5.6-8.5 5.2z"/><path d="M3 20.5c3-1.3 6-1.3 9 0s6 1.3 9 0"/>',
  flamme:'<path d="M12 3.2c1 3-1 4-2.1 5.8-.9 1.5-.8 3.6.6 4.6.5-1 1-1.9 1.9-2.4.4 2 1.9 2.6 1.9 4.6a4.3 4.3 0 0 1-8.6 0c0-2.1 1.6-3.7 3.2-5.3C8 9.4 11 7.2 12 3.2z"/>',
  oiseau:'<path d="M3 10.5c2.6-2.6 5.8-2.6 9 .8 3.2-3.4 6.4-3.4 9-.8M8 16.5c1.3-1.2 2.7-1.2 4 .4 1.3-1.6 2.7-1.6 4-.4"/>',
  oursin:'<circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v3.4M12 17.1v3.4M3.5 12h3.4M17.1 12h3.4M6 6l2.4 2.4M15.6 15.6 18 18M18 6l-2.4 2.4M8.4 15.6 6 18"/>',
  visibilite:'<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  algue:'<path d="M8 21c0-4 2.2-5.2 2.2-8.5S8 8 8 4M14.5 21c0-3 2.5-4.5 2.5-7.5S14.5 9 14.5 6"/>',
  temperature:'<path d="M12 3.5a2.3 2.3 0 0 0-2.3 2.3v8.4a4 4 0 1 0 4.6 0V5.8A2.3 2.3 0 0 0 12 3.5z"/><path d="M12 9v5"/>'
};
var DANGER_TRAIT_ALIAS={secours_eloignes:'secours',sante_maladie:'sante',cyclone_typhon:'cyclone',orage_pluie:'orage',drapeau_attention:'drapeau',
  dauphin:'mammifere',invertebre:'poisson',epave_penetration:'bateau',animal_a_risque:'vigilance',reptile:'vigilance',moustique:'vigilance',repli_attention:'vigilance'};
/* Clé du pictogramme en trait : celle de dangerStyle, sauf quand l'emoji désigne un animal et que la phrase parle d'autre
   chose de précis : la foule, les bateaux, une règle, la surveillance ou les secours (« 🐠 Forte affluence. »). Un mot
   de nature ne remplace jamais l'animal (« poissons-pierres » ne devient pas un rocher). */
var DANGER_FAUNA={poisson:1,dauphin:1,tortue:1,mammifere:1,oiseau:1,invertebre:1,reptile:1};
var DANGER_HUMAN={affluence:1,bateau:1,interdit:1,surveillance:1,drapeau_attention:1,secours_eloignes:1};
function dangerTraitKey(emoji,text){
  var k=dangerStyle(emoji,text)[0];
  if(!DANGER_FAUNA[k])return k;
  var w=dangerWords(text);
  return w&&DANGER_HUMAN[w[0]]?w[0]:k;
}
function dangerTrait(key){
  var k=Object.prototype.hasOwnProperty.call(DANGER_TRAIT,key)?key:DANGER_TRAIT_ALIAS[key];
  return '<svg class="fx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(DANGER_TRAIT[k]||DANGER_TRAIT.vigilance)+'</svg>';
}
/* Sécurité, « À surveiller » (correction du 30 nov. 2026) : chaque danger est une ligne, pictogramme et couleur de sa
   famille à gauche, phrase entière à droite, toujours visible. La famille n'est retenue que si la phrase la confirme :
   l'emoji du catalogue seul ne suffit pas (« 🌊 » pour une alerte tsunami, « ⚡ » pour des vagues puissantes). Mots de la
   phrase : DANGER_WORDS, plus quelques mots qui confirment une famille sans la décider ailleurs (DANGER_CONFIRM). Si
   l'emoji est parmi les familles de la phrase, il départage ; une seule famille dans la phrase, c'est elle ; sinon
   (aucune, ou plusieurs sans l'emoji) : pictogramme neutre, aucune famille affirmée. Jamais de libellé de famille. */
var DANGER_CONFIRM=[
  [/\b(?:vagues?|houles?|shore[ -]?break|deferlantes?|clapot)\b/,'wave'],
  [/\b(?:contre-courants?|rips?)\b/,'spirale'],
  [/\b(?:roches?|rocs?|blocs?|eboulements?)\b/,'rocher'],
  [/\b(?:alizes?|thermiques?|bise|meltem|meltemi|onshore|offshore)\b/,'vent'],
  [/\b(?:du monde|convoite|convoitee|disputes?|dispute|bondee?s?)\b/,'affluence'],
  [/\b(?:sable|sableux|bancs?|fonds?|hauts?-fonds?)\b/,'fond'],
  [/\b(?:sauveteurs?|maitres?[ -]nageurs?|surveillent|poste de secours)\b/,'surveillance'],
  [/\b(?:morsures?|squales?)\b/,'requin'],
  [/\b(?:grottes?|cavernes?|cavites?|cenotes?)\b/,'grotte'],
  [/\b(?:escaliers?|sentiers?|chemins?|descentes?|pistes?|randonnee)\b/,'marche'],
  [/\b(?:incendies?|feux|volcans?|volcanique|eruptions?)\b/,'flamme'],
  [/\b(?:chaudes?|chauds?|brulures?|brulantes?)\b/,'temperature'],
  [/\breefs\b/,'corail'],
  /* Mots sans famille ici : ils empêchent une autre famille de la phrase de passer pour le sujet (« tsunami… ton bateau »). */
  [/\b(?:tsunamis?|raz-de-maree)\b/,'_sans_famille']
];
var DANGER_EMOJI_EXTRA={'\u{1F6DF}':'surveillance'}; /* 🛟 bouée : la plage surveillée (ou non), jamais une autre famille */
var DANGER_KEY_BG=(function(){
  var m={};
  Object.keys(DANGER_MAP).forEach(function(e){if(!m[DANGER_MAP[e][0]])m[DANGER_MAP[e][0]]=DANGER_MAP[e][1];});
  DANGER_WORDS.forEach(function(w){if(!m[w[1]])m[w[1]]=DANGER_FAMILY[w[2]][0];});
  return m;
})();
function dangerSureKey(emoji,text){
  var t=String(text==null?'':text).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[’‘`]/g,"'");
  var keys=[];
  DANGER_WORDS.concat(DANGER_CONFIRM).forEach(function(w){if(w[0].test(t)&&keys.indexOf(w[1])<0)keys.push(w[1]);});
  var e=String(emoji==null?'':emoji).replace(/️/g,'').trim();
  var ek=Object.prototype.hasOwnProperty.call(DANGER_MAP,e)?DANGER_MAP[e][0]:(DANGER_EMOJI_EXTRA[e]||null);
  var k=ek&&keys.indexOf(ek)>=0?ek:keys.length===1?keys[0]:null;
  return k&&DANGER_KEY_BG[k]?k:null;
}
/* Une ligne de danger : picto (peint, assets/pictos) sur la couleur de sa famille, phrase entière. Le pictogramme est
   décoratif (aria-hidden) : la phrase seule est lue. */
function dangerLine(emoji,text,main){
  var k=dangerSureKey(emoji,text),bg=k&&DANGER_KEY_BG[k]?DANGER_KEY_BG[k]:'var(--fiche-wash)';
  return '<div class="danger-item sx-row"'+(main?' data-main':'')+(k?' data-family="'+k+'"':' data-family="neutre"')+'>'
    +'<span class="di sx-row-ic" style="--sx-bg:'+bg+'" aria-hidden="true"><img src="assets/pictos/pictos/'+(k||'repli_attention')+'.webp" alt="" width="96" height="96" loading="lazy" decoding="async" draggable="false"></span>'
    +'<span class="sx-row-tx">'+esc(text)+'</span></div>';
}
function spotTokens(s){const t=[s.id];s.name.split('—')[0].toLowerCase().split(/[^a-zà-ÿ0-9]+/).forEach(function(w){if(w.length>=5)t.push(w);});(ALIAS[s.id]||[]).forEach(function(a){t.push(a);});return t;}
function findSpotInQuery(q){for(const s of SPOTS){const tk=spotTokens(s);for(const k of tk){if(k.length>=4&&q.indexOf(k)>=0)return s;}}return null;}
/* Pays et activité cités dans la question (« débuter le surf en France ») : ils restreignent les suggestions. */
function queryCountry(q){const n=searchable(q);return [...new Set(SPOTS.map(s=>s.country).filter(Boolean))].sort((a,b)=>b.length-a.length).find(c=>new RegExp('(^|[^a-z])'+searchable(c).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^a-z]|$)').test(n))||null;}
function querySport(q){const n=searchable(q);const hit=SPORTS.find(sp=>n.includes(searchable(sp.label))||n.includes(sp.id));return hit?hit.id:null;}
function bestSpotsByLevel(level,q){const lab={debutant:'débutant',intermediaire:'intermédiaire',expert:'expert'}[level];const place=q?queryCountry(q):null,sport=(q&&querySport(q))||activeSport;
  let pool=SPOTS.filter(s=>s.level===level&&(!sport||spotSports(s).includes(sport))&&(!place||s.country===place));
  if(!pool.length&&place)pool=SPOTS.filter(s=>s.level===level&&(!sport||spotSports(s).includes(sport)));const list=pool.filter(s=>s.editorialStatus==='reviewed').concat(pool.filter(s=>s.editorialStatus!=='reviewed')).slice(0,5);const items=list.map(s=>'• <b>'+esc(s.name.split(' — ')[0])+'</b> <span style="opacity:.65">('+esc(s.loc)+')</span>').join('<br>');return {html:'Quelques spots pour un niveau <b>'+lab+'</b> :<br>'+items+'<br><small>Le niveau dépend des conditions du jour et du secteur choisi.</small>',btn:{label:'Ouvrir la carte 🗺️',onclick:"openFromChat('spots')"}};}
function spotFauna(s){const f=FAUNA[s.id]||'Les observations locales ne sont pas encore documentées dans le catalogue. Renseigne-toi auprès d’un club ou du gestionnaire du site.';return {html:'La faune à <b>'+esc(s.name.split(' — ')[0])+'</b> ('+esc(s.loc)+') : '+esc(f),btn:{label:'Voir la fiche',onclick:'openSpotFromChat('+JSON.stringify(String(s.id))+')'}};}
function spotInfo(s){return {html:'<b>'+esc(s.name.split(' — ')[0])+'</b> — '+esc(s.loc)+'<br><br>'+esc(s.desc),btn:{label:'Voir la fiche',onclick:'openSpotFromChat('+JSON.stringify(String(s.id))+')'}};}
function boardReco(level){if(level==='expert')return {html:"Pour un niveau <b>expert</b> 🛹 : un <b>shortboard</b> performant (5'8\"–6'2\") pour le surf radical, et un <b>gun</b> pour les grosses vagues. Faible volume, réactivité max."};if(level==='intermediaire')return {html:"En <b>intermédiaire</b> 🛹 : un <b>funboard / évolutive</b> (6'6\"–7'2\") ou un shortboard un peu volumineux — manœuvrabilité tout en gardant de la rame."};if(level==='debutant')return {html:"Pour <b>débuter</b> 🛹 : une <b>planche en mousse</b> ou un <b>mini-malibu (7'–8')</b>, large et volumineuse : ça rame tout seul et ça stabilise."};return {html:"Le bon choix dépend de ton niveau 🛹 :<br>• <b>Débutant</b> : mousse / mini-malibu 7'–8'<br>• <b>Intermédiaire</b> : funboard 6'6\"–7'2\"<br>• <b>Confirmé</b> : shortboard 5'8\"–6'2\"<br>Plus tu progresses, moins tu mets de volume."};}
function smartReply(q){
  const spot=findSpotInQuery(q);
  const lvl=/(débutant|debutant|débuter|debuter|novice)/.test(q)?'debutant':/(intermédiaire|intermediaire|moyen)/.test(q)?'intermediaire':/(expert|confirmé|confirme|avancé|avance)/.test(q)?'expert':null;
  if(/(planche|board|\bshape\b|funboard|shortboard|longboard|mini.?malibu)/.test(q))return boardReco(lvl);
  if(lvl&&/(spot|surf|vague|plage|meilleur|recommand|liste|conseil|aller|pour)/.test(q))return bestSpotsByLevel(lvl,q);
  if(/(faune|vie marine|animaux|quels animaux|qu'on (voit|croise|peut)|qu'y a.?t.?il|espèce|espece|poissons)/.test(q))return spot?spotFauna(spot):{html:"Ça dépend de l'endroit 🐠 ! Eaux tropicales : tortues, poissons colorés, raies, requins de récif. Eaux tempérées/froides : dauphins, phoques, bancs de poissons, oiseaux marins, forêts de kelp. Demande-moi la faune d'un spot précis (ex. « la faune à Pipeline »)."};
  if(spot)return spotInfo(spot);
  return null;
}
function poulpyReply(q){
  q=q.toLowerCase();
  if(/(surf.?trip|voyage|itinéraire|itineraire|préparer.*séjour|preparer.*sejour)/i.test(q))return {html:'Prépare ton aventure dans <b>Voyages</b> : choisis tes spots, organise les étapes, ajoute tes dates et ta checklist.',btn:{label:'Préparer mon voyage',onclick:"openFromChat('trips')"}};
  const sr=smartReply(q);if(sr)return sr;
  const spotReco=()=>{const s=recommendedSpot();return {html:`Une idée pour ton prochain voyage : <b>${esc(s.name.split(' — ')[0])}</b>, ${esc(s.loc)}.<br>Retrouve sa photo, les prévisions disponibles et ta liste de préparation sur sa fiche.`,btn:{label:'Découvrir le spot',onclick:'openSpotFromChat('+JSON.stringify(String(s.id))+')'}};};
  const prog=()=>({html:`Tu as <b>${xp} XP</b>. Continue à explorer, pratiquer et protéger l’océan pour progresser.`,btn:{label:'Voir mes défis',onclick:"openFromChat('challenges')"}});
  const eco=()=>({html:'🌱 '+pick(ECO_T),btn:{label:'Voir les défis écolo 🌊',onclick:"openFromChat('challenges')"}});
  const KB=[
   [/(merci|thanks|génial|genial|parfait|top\b|cool|super|nickel|excellent)/,()=>({html:pick(["Avec plaisir ! 🌊","Toujours là pour toi 🐙 !","De rien ! Bon surf et prends soin de l'océan 💚"])})],
   [/\b(bonjour|salut|coucou|hello|hey|hi|yo|wesh|bonsoir)\b/,"Coucou ! 🐙 Je suis Poulpy, ton assistant océan. Demande-moi un <b>spot</b>, de la <b>technique de surf</b>, des questions sur la <b>faune marine</b>, la <b>météo des vagues</b> ou l'<b>écologie</b>… vas-y, teste-moi !"],
   [/(qui es.?tu|tu es qui|c'est quoi poulpy|qui est poulpy|présente|presente|ton nom|tu fais quoi|tu sais faire)/,"Je suis <b>Poulpy</b> 🐙, ton poulpe-assistant surf &amp; océan ! Je connais les spots, la technique, la vie marine, la météo des vagues et l'écologie. Pose-moi tout ce que tu veux sur l'océan."],
   [/(poulpe|pieuvre|octopus|tentacule|combien de c(œ|oe)ur|sang bleu)/,"Nous les poulpes, on est des cracks 🐙 : <b>3 cœurs</b>, du <b>sang bleu</b>, 8 bras couverts de ventouses qui goûtent ce qu'elles touchent, et on peut <b>changer de couleur</b> et se faufiler par un trou de la taille de notre bec !"],
   [/(requin|shark)/,"Les requins impressionnent, mais les attaques sont <b>très rares</b> 🦈. La plupart nous ignorent. Évite l'aube/le crépuscule, l'eau trouble et les zones de pêche, et suis les consignes du lieu."],
   [/(dauphin|orque|cétac|cetac|marsouin)/,"Croiser des dauphins à l'eau, c'est le plus beau cadeau du surf 🐬 ! Curieux et joueurs. Reste calme, profite, et ne les poursuis pas."],
   [/(baleine|rorqual|cachalot)/,"Les baleines sont les plus grands animaux ayant jamais existé 🐋 : le rorqual bleu dépasse 30 m, et son cœur fait la taille d'une petite voiture !"],
   [/(tortue)/,"Les tortues marines existent depuis plus de 100 millions d'années 🐢. Si tu en croises : garde tes distances et ne les touche pas, elles sont protégées."],
   [/(méduse|meduse|piqûre|piqure|urtic)/,"Piqûre de méduse 🪼 ? Rince à l'<b>eau de mer</b> (jamais à l'eau douce !), retire les filaments avec une carte, et n'urine surtout pas dessus (ça empire). Consulte si ça gonfle ou si la douleur est forte."],
   [/(corail|coraux|récif|recif|reef)/,"Les récifs coralliens abritent <b>25 % de la vie marine</b> sur moins de 1 % de la surface des océans 🪸. Pour les protéger : crème solaire sans oxybenzone, et on ne marche jamais dessus."],
   [/(plancton|oxygène|oxygene|on respire)/,"Surprise : le <b>plancton</b> océanique produit plus de la <b>moitié de l'oxygène</b> qu'on respire 🌍 ! Une respiration sur deux vient de la mer, pas de la forêt."],
   [/(pourquoi.*bleu|bleu.*mer|bleu.*océan|couleur.*(mer|océan|ocean))/,"L'océan est bleu car l'eau <b>absorbe les rouges</b> de la lumière et renvoie le bleu 💙. Plus c'est profond, plus le bleu est intense."],
   [/(pourquoi.*sel|sel.*mer|salée|salee|salinité|salinite|c'est salé)/,"La mer est salée car les rivières arrachent depuis des millions d'années des <b>sels minéraux</b> aux roches et les déversent dans l'océan 🧂."],
   [/(profond|fosse|mariannes|marianne|abysse|abyssal)/,"Le point le plus profond est la <b>fosse des Mariannes</b> (~11 000 m) 🌊 — plus profond que l'Everest n'est haut, dans le noir total et une pression écrasante."],
   [/(plus grand océan|plus grand ocean|combien d'océan|combien d'ocean|pacifique|cinq océans)/,"Il y a <b>5 océans</b>, et le <b>Pacifique</b> est le plus grand : il couvre à lui seul un tiers de la planète 🌏."],
   [/(courant|gulf.?stream)/,"De grands courants comme le <b>Gulf Stream</b> transportent la chaleur autour du globe et règlent le climat 🌡️. À l'eau, méfie-toi surtout des courants locaux et des baïnes."],
   [/(comment.*(vague|houle)|d'où vienn|forme.*(vague|houle)|naissance.*vague|(vague|houle).*se form)/,"Les vagues naissent du <b>vent qui souffle au large</b> 💨. Cette énergie voyage sur des milliers de km sous forme de <b>houle</b>, puis se dresse en vague en arrivant sur les hauts-fonds près de la côte."],
   [/(houle|swell|période|periode|train de vague|les sets|c'est quoi un set)/,"Une bonne houle a une <b>longue période</b> (12-16 s) : vagues espacées, propres et puissantes. Une mer de vent (période courte) donne du clapot. Les vagues arrivent par <b>séries (sets)</b> entre des accalmies."],
   [/(marée|maree)/,"Les marées viennent de l'<b>attraction de la Lune</b> (et du Soleil) 🌙. Pleine/nouvelle lune = grandes marées (vives-eaux), quartiers = petites marées (mortes-eaux). Beaucoup de spots ne marchent qu'à une certaine marée."],
   [/(offshore|onshore|vent de terre|vent de mer|sens du vent|side.?shore)/,"Le vent <b>offshore</b> (de la terre vers la mer) lisse et creuse les vagues : c'est l'idéal 🤙. Le vent <b>onshore</b> (de la mer) hache la surface et abîme les vagues."],
   [/(take.?off|me lever|pop.?up|me redresser|debout.*planche|me mettre debout)/,"Le take-off : rame fort, <b>mains sous les épaules</b>, pousse en amenant le pied arrière puis le pied avant d'un coup, et <b>regarde devant</b> (jamais tes pieds) 🏄."],
   [/(canard|duck.?dive|passer la barre|passer les vagues|franchir|passer dessous)/,"Le <b>canard</b> pour passer sous la vague : enfonce l'avant avec les bras, puis le pont avec le genou/pied, file sous la mousse et ressors derrière. En longboard, fais la <b>tortue</b> (retourne la planche)."],
   [/(bottom turn|virage|manœuvre|manoeuvre|cut.?back|tourner|tourne)/,"Le <b>bottom turn</b> est la base de tout : en bas de la vague, appuie sur tes carres et regarde la section visée pour relancer vers le haut. Toutes les manœuvres partent de là."],
   [/(quelle planche|choisir.*planche|type de planche|funboard|shortboard|longboard|mini.?malibu|volume.*planche)/,"Pour débuter : <b>grand et volumineux</b> (mousse / mini-malibu 7-8'), ça rame et ça stabilise. Plus tu progresses, plus tu réduis vers un shortboard 🛹."],
   [/(combinaison|combi|néoprène|neoprene|épaisseur|j'ai froid|quelle combi)/,"Selon la température de l'eau 🥶 : >22°C shorty/lycra · 17-21°C une 3/2 · 13-17°C une 4/3 + chaussons · <13°C une 5/4 + chaussons/gants/cagoule."],
   [/(wax|paraffine|cirer)/,"La <b>wax</b> t'empêche de glisser : choisis-la selon la temp. de l'eau (tropical/warm/cool/cold), une sous-couche + une couche de surface en quadrillage 🧴."],
   [/(baïne|baine|\brip\b|arrachement|aspiré|aspire|emporté|emporte|courant me)/,"Pris dans une baïne/un rip 🌀 ? <b>Ne lutte pas de face</b> : reste calme, lève le bras pour signaler, et nage <b>parallèlement à la plage</b> pour sortir du courant, puis reviens avec les vagues."],
   [/(priorité|priorite|règle|regle|qui passe|brûler|bruler|étiquette|etiquette|respect)/,"Règle d'or 🤙 : le surfeur <b>le plus proche du pic</b> a la priorité. On ne brûle pas la priorité, on ne lâche jamais sa planche, et on respecte les locaux."],
   [/(prévision|prevision|forecast|lire.*houle|windguru|surfline|magicseaweed|savoir.*condition)/,"Pour lire une prévi 📊 : <b>hauteur + période</b> de houle, <b>direction</b> de la houle, <b>force/direction du vent</b> (offshore = top) et la <b>marée</b>. Le combo gagnant : houle longue + vent offshore léger."],
   [/(débuter|debuter|commencer.*surf|apprendre.*surf|première fois|premiere fois|je débute|comment surfer|faire du surf)/,"Pour débuter 🏄 : un spot de plage à vagues douces (🟢), une grande planche en mousse, et tu commences par te lever dans la <b>mousse</b>. Une école au début pour la sécurité, c'est l'idéal. Et surtout, amuse-toi !"],
   [/(peur|angoiss|stress|j'ose pas|jose pas)/,"C'est normal d'avoir un peu peur 🐙. Commence petit, par conditions calmes et accompagné, reste dans la zone surveillée et progresse à ton rythme. La confiance vient vague après vague."],
   [/(saison|quand surfer|meilleur moment|automne|hiver)/,"En Europe atlantique, l'<b>automne</b> est souvent le top 🍂 : houles régulières, eau encore douce, moins de monde. L'été est plus calme — parfait pour débuter."],
   [/(phoque|otarie|lion de mer)/,"Phoques et otaries sont curieux et joueurs 🦭, inoffensifs en général. Garde tes distances, surtout près des petits, et ne les nourris jamais."],
   [/(manchot|pingouin)/,"Les manchots ne volent pas mais nagent comme des fusées 🐧 — jusqu'à 30 km/h ! On les croise surtout dans les eaux froides de l'hémisphère sud."],
   [/(loutre)/,"Les loutres de mer 🦦 se tiennent par la patte en dormant pour ne pas dériver, et cassent des coquillages sur une pierre posée sur leur ventre. Adorables !"],
   [/(oursin)/,"Sur les fonds rocheux, marche avec des chaussons : les piquants d'oursin 🦔 cassent sous la peau. Si tu te piques, retire ce que tu peux, désinfecte, et consulte si ça s'infecte."],
   [/(poisson.?vive|weever|piqûre.*sable|piqué.*sable)/,"La vive est un petit poisson enfoui dans le sable des plages 🏖️ : sa piqûre est très douloureuse. Le bon réflexe : tremper le pied dans de l'eau <b>chaude</b> (le venin craint la chaleur) et consulter si besoin."],
   [/(\braies?\b|stingray|pastenague)/,"Les raies sont pacifiques 🥷. Pour éviter de marcher dessus dans le sable, fais le « shuffle » (glisse les pieds sans les lever). Leur dard ne sert qu'en défense."],
   [/(hippocampe|cheval de mer)/,"Chez les hippocampes 🐴, c'est le <b>mâle</b> qui porte les bébés et accouche ! Ils nagent debout et s'accrochent aux herbiers avec leur queue."],
   [/(poisson.?pierre|rascasse|poisson.?lion|lionfish)/,"En eaux tropicales, méfie-toi du poisson-pierre et du poisson-lion : très venimeux 🐟. Ne touche rien et regarde où tu poses pieds et mains."],
   [/(blanchissement)/,"Le blanchissement, c'est quand le corail, stressé par une eau trop chaude, expulse ses algues et devient blanc 🪸. S'il dure, le corail meurt — d'où l'urgence climatique pour les récifs."],
   [/(bioluminescen|mer qui brille|eau qui brille)/,"Cette lumière bleue magique dans les vagues la nuit ✨, c'est du <b>plancton bioluminescent</b> qui s'illumine quand l'eau s'agite. Spectacle rare et féérique !"],
   [/(beach.?break|point.?break|reef.?break|type de spot|type de vague|type de fond|fond de sable|fond rocheux)/,"3 grands types de spots 🌊 : <b>beach break</b> (fond de sable), <b>reef break</b> (fond de récif/roche : vague précise mais coupante), <b>point break</b> (la vague déroule le long d'une pointe, longue et régulière)."],
   [/(banc de sable|sandbar|bancs de sable)/,"Un beach break dépend de ses <b>bancs de sable</b> : ils bougent avec les marées et les tempêtes, ce qui change la qualité des vagues d'une semaine à l'autre."],
   [/(coefficient.*mar|gros coeff|fort coeff)/,"Le <b>coefficient de marée</b> (20 à 120) indique l'amplitude : plus il est haut, plus la mer monte/descend vite et plus les <b>courants</b> sont forts. Au-delà de 90, prudence sur les spots à baïnes."],
   [/(groundswell|windswell|mer de vent|houle de fond)/,"La <b>houle de fond</b> (groundswell) vient de tempêtes lointaines : longue période, vagues propres et puissantes. La <b>mer de vent</b> est générée localement : courte période, clapot désordonné."],
   [/(glassy|mer d'huile|mer lisse|sans vent|conditions parfaites)/,"« Glassy » = pas un souffle de vent, surface lisse comme de l'huile 🪞. Souvent tôt le matin : les vagues sont propres et parfaites."],
   [/(tube|barrel|tonneau|prendre un tube)/,"Le <b>tube</b> (barrel), c'est le Graal 🤙 : quand la vague s'enroule au-dessus de toi et que tu surfes dans le cylindre d'eau. Il faut des vagues creuses et beaucoup d'expérience."],
   [/(el niño|el nino|la niña|la nina)/,"El Niño / La Niña sont des cycles de réchauffement/refroidissement du Pacifique qui modifient vents et houles 🌊 — certaines saisons de surf sont bien meilleures (ou pires) selon le cycle."],
   [/(\brame\b|ramer|comment ramer|bien ramer)/,"Pour bien ramer 🏄 : allonge-toi centré (ni trop avant = tu plantes, ni trop arrière = tu freines), dos cambré, et rame profond avec des bras alternés, mains en cuillère."],
   [/(line.?up|le pic|où se placer|ou se placer|se positionner|où se mettre)/,"Le <b>pic</b>, c'est là où la vague commence à déferler. Place-toi juste à côté (pas dedans), observe les locaux, et n'encombre pas le pic quand tu débutes."],
   [/(regular|goofy|pied avant|pied arrière|quel pied)/,"<b>Regular</b> = pied gauche devant, <b>goofy</b> = pied droit devant 🏄. Astuce : fais-toi pousser par surprise, le pied qui avance pour te rattraper est ton pied arrière."],
   [/(vague de gauche|vague de droite|une gauche|une droite|frontside|backside)/,"Une « droite » déroule vers la droite (vue de la mer), une « gauche » vers la gauche. Tu es <b>frontside</b> quand tu fais face à la vague, <b>backside</b> dos à la vague."],
   [/(pomper|pumping|générer.*vitesse|generer.*vitesse|prendre de la vitesse|aller plus vite)/,"Pour prendre de la vitesse, « pompe » : remonte et redescends sur la face de la vague en fléchissant puis poussant sur les jambes, comme sur une balançoire 🏄."],
   [/(chute|wipeout|tomber|comment tomber)/,"Quand tu chutes 🌊 : protège ta tête avec les bras, tombe à plat (jamais tête la première), reste calme sous l'eau, laisse-toi remonter et protège-toi de ta planche en surface."],
   [/(nose.?riding|hang ten|marcher sur la planche|cross.?step)/,"Le nose-riding (longboard) : on marche jusqu'à l'avant de la planche pour poser les orteils au nose 🛹. Ça demande une vague molle et un bon trim — le grand art du longboard !"],
   [/(aileron|\bfins\b|quel aileron|combien d'aileron|dérives)/,"Les <b>ailerons</b> donnent accroche et stabilité 🛹 : un seul (single) pour le longboard glissé, trois (thruster) pour le shortboard polyvalent, quatre (quad) pour la vitesse."],
   [/(volume.*planche|litres|litrage|combien de litres|flottabilité)/,"Le <b>volume</b> d'une planche (en litres) = sa flottabilité. Plus de litres = ça rame et c'est stable (débutant) ; moins de litres = plus maniable mais exigeant (confirmé)."],
   [/(snorkeling|masque et tuba|masque tuba|palmes.*tuba|\btuba\b)/,"Snorkeling 🐠 : respire calmement par le tuba, vide ton masque en soufflant par le nez s'il s'embue, reste en surface, ne touche jamais le corail, et ne pars jamais seul ni par mer agitée."],
   [/(plongée|plongee|\bscuba\b|bouteille de plong|brevet de plong)/,"Plongée 🤿 : règle d'or, ne retiens <b>jamais</b> ta respiration en remontant, équilibre tes oreilles tôt et souvent, plonge toujours en binôme, et passe un brevet avec un club."],
   [/(apnée|apnee|freediving|en apnée)/,"Apnée 🫁 : <b>jamais seul</b> — toujours avec un binôme qui te surveille en surface. Ne force pas, remonte avant le besoin d'air, et forme-toi (la syncope est le vrai danger)."],
   [/(kitesurf|\bkite\b|kiteboard|aile de kite)/,"Kitesurf 🪁 : commence avec une <b>école</b> (l'aile est puissante). Évite absolument le vent de terre (offshore) seul, vérifie ta fenêtre de vent, et porte casque + gilet."],
   [/(windsurf|planche à voile|planche a voile)/,"Windsurf ⛵ : débute en eau plane avec peu de vent et une grande planche stable. Apprends à remonter la voile et à te placer ; quelques cours accélèrent énormément la progression."],
   [/(\bpaddle\b|\bsup\b|stand.?up|paddleboard)/,"Paddle (SUP) 🛶 : porte le <b>leash</b> (ta planche est ton flotteur de sécurité) et méfie-toi du vent de terre qui peut t'emporter au large. Pagaie avec le tronc, pas seulement les bras."],
   [/(kayak|canoë|canoe)/,"Kayak de mer 🚣 : gilet obligatoire, vérifie météo et courants, reste près de la côte, et préviens quelqu'un de ton itinéraire et de ton heure de retour."],
   [/(bodyboard|boogie)/,"Bodyboard 🌊 : avec des palmes pour ramer, tu attrapes les vagues facilement. Idéal dans les shore breaks creux où le surf est difficile."],
   [/(baignade|se baigner|nager en mer|nager dans la mer|nager en sécurité)/,"Baignade 🏊 : baigne-toi dans les <b>zones surveillées</b> entre les drapeaux, surveille les enfants en permanence, méfie-toi des baïnes, et n'entre pas dans une eau que tu ne « lis » pas."],
   [/(chausson|gant|cagoule|froid aux pieds|froid aux mains)/,"En eau froide 🥶 : chaussons dès ~15°C, gants et cagoule sous ~12°C. Ça change tout sur la durée de session et le plaisir."],
   [/(entretien.*combi|rincer.*combi|laver.*combi|sécher.*combi|nettoyer.*combi)/,"Pour faire durer ta combi : rince-la à l'eau douce après chaque session, sèche-la à l'ombre (jamais au soleil ni au sèche-linge) et range-la sur un cintre large."],
   [/(crème solaire|creme solaire|protection solaire|reef.?safe|quelle crème)/,"Choisis une crème solaire « <b>reef safe</b> » (sans oxybenzone ni octinoxate) 🧴 : elle protège ta peau sans empoisonner les coraux. Et pense au lycra pour les longues sessions."],
   [/(bouchon.*oreille|surfer.?s ear|otite.*surf|protéger.*oreille|exostose)/,"L'eau froide répétée peut causer la « <b>surfer's ear</b> » (l'os de l'oreille se referme) 👂. Porte des <b>bouchons</b> adaptés en eau froide pour protéger tes oreilles sur le long terme."],
   [/(surpêche|surpeche|pêche durable|poisson durable|trop de pêche)/,"La surpêche vide les océans 🐟. Côté assiette : privilégie les espèces durables (labels MSC/ASC), varie les poissons et évite les espèces menacées comme le thon rouge sauvage."],
   [/(filet fantôme|filet fantome|ghost net|filet perdu)/,"Les <b>filets fantômes</b> (filets de pêche perdus) continuent de tuer la faune pendant des années 🪢. Si tu en croises à l'eau, signale-les plutôt que d'essayer de les retirer seul."],
   [/(herbier|posidonie|seagrass)/,"Les herbiers de posidonie sont les « poumons » et nurseries de la Méditerranée 🌿 : ils stockent énormément de carbone. On évite d'y jeter l'ancre et de les piétiner."],
   [/(acidification|océan acide|mer acide)/,"En absorbant le CO₂, l'océan s'<b>acidifie</b>, ce qui fragilise coquilles et coraux 🐚. C'est l'autre face cachée du changement climatique."],
   [/(comment aider|que faire pour.*océan|comment protéger|agir pour.*océan|aider la planète)/,"Pour aider l'océan 💙 : réduis le plastique à usage unique, ramasse ce que tu croises, choisis une crème reef-safe, respecte la faune à distance et participe à des ramassages de plage. Petit + petit = grand !"],
   [/(combien.*océan.*terre|surface des océan|recouvr.*océan|océans? couvrent)/,"Les océans couvrent <b>71 % de la Terre</b> 🌍 et contiennent 97 % de l'eau de la planète. Pourtant on en a exploré moins d'un quart en détail !"],
   [/(explore.*océan|exploré.*océan|fonds marins|connait.*fond|mystère.*océan|inexploré)/,"On a mieux cartographié Mars que nos océans 🛰️ : plus de 80 % des fonds marins restent inexplorés. Les abysses sont la plus grande frontière inconnue de la Terre."],
   [/(plus grande vague|plus grosse vague|record.*vague|vague la plus|plus haute vague)/,"La plus grosse vague jamais surfée l'a été à <b>Nazaré</b> (Portugal), autour de 26 m 🌊 — merci le canyon sous-marin qui amplifie la houle."],
   [/(continent de plastique|7e continent|septième continent|garbage patch|vortex de déchets)/,"Le « continent de plastique » du Pacifique n'est pas une île solide mais une immense <b>soupe</b> de micro-plastiques 🌊, grande comme plusieurs fois la France. D'où l'importance de réduire le plastique."],
   [/(qui a inventé le surf|origine du surf|histoire du surf|né le surf|inventé le surf)/,"Le surf est né en <b>Polynésie</b> et à <b>Hawaï</b> il y a des siècles ('he'e nalu') 🏄. Sport des rois hawaïens, il a failli disparaître avant de renaître au XXᵉ siècle."],
   [/(blague|raconte.*drôle|fais.*rire|une blague|fais moi rire)/,"Quelle est la danse préférée du poulpe ? 🐙 Le <b>break dance</b>… avec 8 bras, forcément ! 🕺 Allez, retourne vite à l'eau 🌊."],
   [/(je t'aime|tu gères|tu assures|t'es le meilleur|trop fort poulpy)/,"Aw, merci 🐙💙 ! Toujours là pour t'aider à explorer l'océan en sécurité. File rider une belle vague pour moi !"],
   [/(crabe|homard|langouste|crustacé)/,"Crabes et homards portent leur squelette à l'extérieur (carapace) 🦀 et muent pour grandir. Un homard peut vivre plus de 50 ans !"],
   [/(étoile de mer|etoile de mer|astérie)/,"L'étoile de mer ⭐ peut <b>régénérer un bras</b> coupé, et certaines reconstituent tout le corps à partir d'un seul bras ! Elle n'a ni cerveau ni sang."],
   [/(physalie|galère portugaise|galere portugaise|caravelle portugaise)/,"La physalie (« galère portugaise ») n'est pas une méduse mais une colonie 🪼. Sa piqûre est très douloureuse : ne la touche jamais, même échouée sur la plage."],
   [/(nudibranche|limace de mer)/,"Les nudibranches (limaces de mer) sont les bijoux du récif 🌈 : des couleurs folles qui préviennent qu'ils sont toxiques. Le rêve des photographes sous-marins."],
   [/(écholocation|echolocation|sonar)/,"Dauphins et baleines à dents « voient » avec le son 🔊 : ils émettent des clics et écoutent l'écho (écholocation) pour chasser et naviguer dans le noir total."],
   [/(poisson volant|exocet)/,"Les poissons volants planent au-dessus de l'eau jusqu'à 50 m pour échapper aux prédateurs 🐟 — leurs nageoires servent d'ailes !"],
   [/(espadon|marlin)/,"L'espadon et le marlin comptent parmi les poissons les plus rapides de l'océan 🗡️ — le marlin peut filer à plus de 100 km/h !"],
   [/(\bthon\b|thons)/,"Le thon est un nageur infatigable au sang chaud 🐟 : il doit nager en permanence pour respirer. Le thon rouge sauvage est surpêché — privilégie des sources durables."],
   [/(calmar|calamar|seiche|encornet)/,"Le calmar géant peut dépasser 12 m 🦑 ! Calmars et seiches sont, comme les poulpes, des céphalopodes ultra-intelligents qui changent de couleur en un éclair."],
   [/(mérou|merou)/,"Le mérou est un gros poisson curieux et placide des récifs 🐟. Très sensible à la pêche, il revient en confiance dans les réserves protégées."],
   [/(barracuda)/,"Le barracuda impressionne avec ses dents 🐟, mais il est surtout curieux et inoffensif. Évite juste de nager avec des objets brillants qui l'attirent."],
   [/(\bkrill\b)/,"Le krill, minuscule crevette des mers froides 🦐, est à la base de toute la chaîne alimentaire : il nourrit baleines, manchots et phoques par milliards."],
   [/(dugong|lamantin|sirène|sirénien)/,"Dugongs et lamantins, les « vaches de mer » 🌊, broutent les herbiers tranquillement. Ce sont eux qui ont inspiré les légendes de sirènes !"],
   [/(albatros|goéland|goeland|mouette|oiseau marin|fou de bassan)/,"Les oiseaux marins comme l'albatros planent des jours sans battre des ailes 🪽 et font le tour du globe. Beaucoup sont menacés par le plastique et la pêche."],
   [/(anguille|congre|murène|murene)/,"Murènes et congres se cachent dans les trous du récif 🐍. Pas agressifs si on ne met pas les doigts dans leur trou — on regarde, on ne touche pas !"],
   [/(vague scélérate|vague scelerate|rogue wave|vague monstre|vague géante isolée)/,"Les <b>vagues scélérates</b> sont des vagues géantes et imprévisibles, nées quand plusieurs houles s'additionnent 🌊. Rares, mais redoutées des marins en haute mer."],
   [/(tsunami)/,"Un <b>tsunami</b> naît surtout d'un séisme sous-marin 🌊. Signe d'alerte : la mer qui se retire d'un coup. Le réflexe : s'éloigner vite de la côte vers les hauteurs."],
   [/(algue toxique|efflorescence|eau rouge)/,"La « marée rouge » est une explosion d'algues parfois toxiques 🔴 qui colore l'eau : baignade et coquillages peuvent devenir dangereux. Évite l'eau quand c'est signalé."],
   [/(upwelling|remontée d'eau|remontee d'eau|pourquoi.*eau.*froide)/,"L'<b>upwelling</b> : le vent pousse l'eau de surface au large, remplacée par de l'eau froide profonde et riche en nutriments 🌊. D'où des eaux froides mais très poissonneuses (Pérou, Afrique du Sud…)."],
   [/(thermocline)/,"La <b>thermocline</b> est la couche où l'eau passe brusquement du chaud (surface) au froid (profondeur) 🌡️. En plongée, on la traverse nettement en descendant !"],
   [/(montée des eaux|montee des eaux|niveau de la mer|montée du niveau)/,"Le niveau de la mer monte (~20 cm depuis 1900, et ça s'accélère) à cause de la fonte des glaces et de la dilatation de l'eau chaude 🌡️ — un enjeu majeur pour les côtes."],
   [/(\bgyre\b|tourbillon océan|tourbillon ocean)/,"Un <b>gyre</b> est un immense tourbillon de courants océaniques 🌀. C'est au centre de ces gyres que s'accumulent les déchets plastiques."],
   [/(coriolis)/,"La <b>force de Coriolis</b>, due à la rotation de la Terre 🌍, fait dévier courants et tempêtes : vers la droite dans l'hémisphère Nord, vers la gauche dans l'hémisphère Sud."],
   [/(sargasse|mer des sargasses)/,"Les <b>sargasses</b> sont des algues brunes flottantes 🟤. En pleine mer elles abritent une vie incroyable ; échouées en masse (Caraïbes), elles posent problème."],
   [/(écume|ecume|mousse de mer)/,"L'écume blanche sur la plage 🫧, c'est de l'eau de mer riche en matières organiques (algues, plancton) fouettée par les vagues — naturelle et le plus souvent inoffensive."],
   [/(floater|top.?turn|\bsnap\b|réenroul|reenroul)/,"Le <b>top turn</b> (snap) : un virage sec en haut de la vague pour repartir vers le bas et projeter de la gerbe 💦. Le <b>floater</b> glisse sur le sommet d'une section qui ferme."],
   [/(aerial|figure aérienne|saut.*vague|décoller.*vague)/,"L'<b>aerial</b> : tu utilises la vague comme tremplin pour décoller et retomber sur la face 🛹. Niveau avancé : vitesse, lecture et… beaucoup de chutes avant d'y arriver !"],
   [/(voyage surf|trip surf|où partir|ou partir|destination surf|partir surfer)/,"Pour un trip surf 🌴, débutant : Portugal, Maroc, Bali, Canaries (eau douce, écoles) ; confirmé : Indonésie, Mentawai, Fidji. Vérifie la <b>saison de houle</b> avant de réserver !"],
   [/(échauffement|echauffement|étirement|etirement|s'échauffer|avant de surfer)/,"Avant l'eau, échauffe épaules, dos et jambes 🤸 : rotations des bras, fentes, étirements doux. Ça améliore ta rame et réduit le risque de blessure."],
   [/(réparer.*planche|reparer.*planche|\bding\b|trou.*planche|planche cassée)/,"Un « ding » (trou) laisse entrer l'eau et abîme la planche 🛠️. Sèche-la et répare avec un kit résine (type Solarez) avant de retourner à l'eau, sinon le pâton gonfle."],
   [/(transporter.*planche|porter.*planche|sur le toit|voiture.*planche)/,"Porte ta planche sous le bras, ailerons vers l'arrière et côté toi 🏄. En voiture : sur des barres avec sangles, pont vers le bas, nose vers l'arrière."],
   [/(traction pad|pad arrière|\bgrip\b)/,"Le <b>pad</b> (grip arrière) aide ton pied arrière à accrocher pour les manœuvres 🛹. À l'avant, on met de la <b>wax</b> pour ne pas glisser."],
   [/(école de surf|ecole de surf|prendre des cours|choisir.*école|moniteur)/,"Pour débuter, une bonne <b>école</b> (label, petits groupes, matériel adapté) te fait progresser vite et en sécurité 🏄. Demande un moniteur diplômé et un spot abrité."],
   [/(crampe|crampes)/,"Une crampe à l'eau 🦵 ? Reste calme, allonge-toi sur ta planche, étire doucement le muscle et rentre tranquillement. Bien s'hydrater et s'échauffer aide à les éviter."],
   [/(coupure.*corail|coupure.*récif|coupure.*recif|plaie.*corail|coupé.*corail)/,"Les coupures de corail s'infectent vite 🪸 : nettoie bien à l'eau claire, retire les débris, désinfecte et surveille. Consulte si ça rougit ou gonfle."],
   [/(déshydrat|deshydrat|hydrater|boire.*surf)/,"Même dans l'eau on se déshydrate 💧 ! Bois avant et après ta session, surtout par temps chaud ou venté — ça réduit fatigue et crampes."],
   [/(coup de soleil|insolation|protéger du soleil|protection du soleil)/,"Sur l'eau, le soleil tape double (réverbération) ☀️ : crème reef-safe, lycra à manches, casquette et lunettes. Réapplique après chaque longue session."],
   [/(hypothermie|choc thermique|eau glacée|eau glacee)/,"En eau froide 🥶, l'hypothermie guette : combinaison adaptée, sessions plus courtes, et sors dès que tu frissonnes fort. Réchauffe-toi ensuite progressivement."],
   [/(plonger.*tête|eau peu profonde|sauter.*eau|plonger.*sable)/,"Ne plonge JAMAIS tête la première dans une eau dont tu ignores la profondeur 🚫 : les blessures au cou en eau peu profonde sont graves. Entre par les pieds d'abord."],
   [/(planche en mousse|softboard|mousse ou rigide|foam board)/,"Pour débuter, la <b>planche en mousse</b> (softboard) est reine 🟦 : stable, elle pardonne les erreurs et est moins dangereuse pour toi et les autres. Tu passeras au rigide en progressant."],
   [/(poncho|robe de change|se changer.*plage|se changer.*parking)/,"Le <b>poncho</b> (robe de change) te permet de te changer discrètement sur le parking 🧥 et de te réchauffer vite. Un classique du surfeur !"],
   [/(aire marine protégée|aire marine protegee|réserve marine|reserve marine|zone protégée)/,"Les <b>aires marines protégées</b> laissent la vie se régénérer 🐠 : des poissons plus gros et plus nombreux, qui « débordent » ensuite vers les zones voisines. Un outil clé pour l'océan."],
   [/(mangrove)/,"Les <b>mangroves</b> (forêts les pieds dans l'eau) 🌳 sont des nurseries à poissons, protègent les côtes des tempêtes et stockent énormément de carbone. Précieuses et menacées."],
   [/(forêt de kelp|foret de kelp|laminaire|forêt d'algue)/,"Les <b>forêts de kelp</b> (grandes algues) sont des jungles sous-marines 🌿 qui abritent loutres, poissons et invertébrés, et capturent du CO₂. Superbes à explorer en palmes."],
   [/(es.?tu une.*ia|es.?tu une vraie ia|t'es une ia|intelligence artificielle|es.?tu un robot)/,"Je suis Poulpy, le guide d'Ocean Buddy 🐙 ! Je réponds directement dans l'application, à partir de ses fiches sur les spots, les activités, la faune et la sécurité : tes messages restent sur ton appareil."],
   [/(sécur|secur|danger|noyade|risque|leash|seul|accompagn|sauvet)/,()=>({html:'🛟 '+pick(SECU)})],
   [/(écolo|ecolo|déchet|dechet|plastique|planète|planete|environ|propre|pollution|nature|protég|proteg|sauver.*océan)/,eco],
   [/(quel spot|un spot|où surfer|ou surfer|spot.*aujourd|conseille.*spot|recommand|aller surfer|meilleur spot|spot du jour|où aller|ou aller)/,spotReco],
   [/(progres|niveau|\bxp\b|badge|créature|creature|débloqu|debloqu|défi|defi|coach|motiv)/,prog]
  ];
  for(const k of KB){ if(k[0].test(q)) return typeof k[1]==='function'?k[1]():{html:k[1]}; }
  return {html:"Bonne question ! 🐙 Je gère plein de sujets : 🏄 spots &amp; <b>technique de surf</b>, 🌊 <b>vagues / houle / marées</b>, 🐢 <b>faune marine</b>, 🌦️ <b>météo</b>, 🌱 <b>écologie</b>, 📈 ta <b>progression</b>… reformule ta question ou choisis un sujet ci-dessous !"};
}

/* ================= OCEAN AMBIANCE (persistant, en couleurs) ================= */
function ambTurtle(){return '<svg viewBox="0 0 64 42"><ellipse cx="12" cy="14" rx="6" ry="3.4" transform="rotate(-26 12 14)" fill="#4eae5c"/><ellipse cx="12" cy="32" rx="6" ry="3.4" transform="rotate(26 12 32)" fill="#4eae5c"/><ellipse cx="46" cy="34" rx="6" ry="3.4" fill="#4eae5c"/><circle cx="52" cy="20" r="6" fill="#4eae5c"/><ellipse cx="32" cy="22" rx="18" ry="13" fill="#3f9a55"/><path d="M14 18 q18 -11 36 0 q-18 9 -36 0Z" fill="#6cc070"/><g fill="none" stroke="#2f7a44" stroke-width="1.2" opacity=".5"><path d="M22 14 v16M32 12 v18M42 14 v16"/></g><circle cx="54" cy="19" r="1.1" fill="#10130f"/></svg>';}
function ambDolphin(t){return '<g transform="'+t+'"><path d="M2 16 Q14 0 38 4 Q50 2 52 12 Q50 20 40 16 Q16 24 2 16Z" fill="#5d8fc0"/><path d="M24 5 q4 -8 9 -7 q-2 6 -5 9Z" fill="#4a79a8"/><path d="M8 16 q14 -6 30 -1 q-14 5 -30 1Z" fill="#dbe9f7"/><circle cx="45" cy="9" r="1" fill="#10130f"/></g>';}
function ambDolphinPod(){return '<svg viewBox="0 0 124 44">'+ambDolphin('translate(0,8)')+ambDolphin('translate(34,0) scale(.92)')+ambDolphin('translate(66,16) scale(.8)')+'</svg>';}
function ambRay(){return '<svg viewBox="0 0 66 40"><path d="M33 8 C18 8 4 27 8 31 C16 27 22 29 28 33 C30 27 33 26 33 26 C33 26 36 27 38 33 C44 29 50 27 58 31 C62 27 48 8 33 8Z" fill="#5a6b94"/><path d="M33 26 q1 11 -1 15" stroke="#46577f" stroke-width="2.2" fill="none" stroke-linecap="round"/><g stroke="#8a99bd" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M29 11 q-2 -4 -5 -5"/><path d="M37 11 q2 -4 5 -5"/></g><circle cx="27" cy="18" r="1.2" fill="#10130f"/><circle cx="39" cy="18" r="1.2" fill="#10130f"/></svg>';}
function ambWhale(){return '<svg viewBox="0 0 82 46"><path d="M6 24 q4 -16 30 -16 q30 0 38 14 q3 8 -3 12 q-14 8 -36 5 q-26 -3 -29 -15Z" fill="#4f7fc4"/><path d="M72 22 q10 -5 10 3 q0 8 -10 8 q-3 -6 0 -11Z" fill="#3f6cad"/><path d="M8 28 q26 10 56 3 q-4 6 -12 8 q-26 5 -44 -11Z" fill="#cfe2f7"/><g stroke="#aecbef" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="M32 8 q-3 -8 0 -11"/><path d="M32 8 q3 -8 6 -10"/></g><circle cx="22" cy="22" r="1.5" fill="#10130f"/></svg>';}
function ambFishSchool(){let g='';[[4,6],[18,2],[16,16],[30,9],[28,23],[42,14]].forEach(p=>g+='<g transform="translate('+p[0]+','+p[1]+')"><path d="M0 5 Q4 0 9 3 Q12 1 12 5 Q12 9 9 7 Q4 10 0 5Z" fill="#ff9a3d"/><circle cx="9" cy="4.4" r=".9" fill="#10130f"/></g>');return '<svg viewBox="0 0 58 36">'+g+'</svg>';}
function ambJelly(){return '<svg viewBox="0 0 30 42"><path d="M3 16 a12 12 0 0 1 24 0 q0 3 -3 4 l-18 0 q-3 -1 -3 -4Z" fill="#d77ab8"/><ellipse cx="11" cy="11" rx="4" ry="5" fill="#fff" opacity=".35"/><g stroke="#c46bb0" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M8 22 q-1 9 1 16M15 22 v18M22 22 q1 9 -1 16"/></g></svg>';}
function ambReef(){return '<svg class="reef" viewBox="0 0 392 176" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">'
+'<defs><linearGradient id="rfSand" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f8e9bf"/><stop offset="100%" stop-color="#e0c489"/></linearGradient>'
+'<linearGradient id="rfFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2f95bf" stop-opacity=".26"/><stop offset="100%" stop-color="#1a6b98" stop-opacity=".5"/></linearGradient>'
+'<linearGradient id="rfVeil" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2f9ec7" stop-opacity=".26"/><stop offset="100%" stop-color="#2f9ec7" stop-opacity="0"/></linearGradient></defs>'
+'<path d="M0 104 Q34 74 70 92 Q108 110 146 84 Q188 56 232 84 Q278 112 318 80 Q350 56 392 76 L392 176 L0 176Z" fill="url(#rfFar)"/>'
+'<path d="M0 134 Q60 118 130 130 Q210 144 280 126 Q340 114 392 128 L392 176 L0 176Z" fill="url(#rfSand)"/>'
+'<g stroke="#d9bd83" stroke-width="1.6" fill="none" opacity=".5"><path d="M16 152 q26 -6 52 0M104 162 q30 -6 60 0M226 150 q28 -6 56 0M306 164 q26 -5 52 0"/></g>'
+'<ellipse cx="58" cy="150" rx="34" ry="16" fill="#7f95a5"/><ellipse cx="336" cy="154" rx="38" ry="17" fill="#71879a"/>'
+'<g class="weedA" fill="#2f9e6a"><path d="M26 176 Q15 130 26 96 Q37 64 26 40 Q34 84 34 136 Q34 162 26 176Z"/><path d="M42 176 Q33 138 42 108 Q51 82 42 60 Q49 100 49 144 Q49 164 42 176Z" fill="#3bb17c"/></g>'
+'<g class="weedC" fill="#4fc48d"><path d="M158 176 Q148 136 158 106 Q168 78 158 52 Q165 96 165 140 Q165 164 158 176Z"/></g>'
+'<g class="weedB" fill="#37b377"><path d="M368 176 Q379 132 368 100 Q357 70 368 46 Q360 92 360 140 Q360 164 368 176Z"/></g>'
+'<path d="M60 176 Q54 96 87 86 Q120 96 114 176Z" fill="#ff8fa3"/>'
+'<g stroke="#e2708c" stroke-width="2" fill="none" opacity=".5"><path d="M72 172 q8 -34 2 -66M87 174 q8 -38 0 -74M102 172 q-8 -36 -1 -66"/></g>'
+'<g stroke="#ff8f4e" stroke-width="7" fill="none" stroke-linecap="round"><path d="M136 176 V112"/><path d="M136 130 q-14 -12 -19 -32M136 118 q14 -13 20 -30"/></g>'
+'<g stroke="#ffb07a" stroke-width="3" fill="none" stroke-linecap="round"><path d="M117 98 v-10M156 88 v-10M136 112 v-12"/></g>'
+'<g class="fanS"><g stroke="#b06fd0" stroke-width="4" fill="none" stroke-linecap="round"><path d="M198 176 V78"/><path d="M198 118 q-18 -10 -26 -32M198 118 q18 -10 26 -32M198 96 q-14 -8 -19 -25M198 96 q14 -8 19 -25M198 78 q-10 -6 -13 -18M198 78 q10 -6 13 -18"/></g></g>'
+'<g fill="#ffce54"><path d="M240 176 V80 q0 -9 9 -9 q9 0 9 9 V176Z"/><path d="M256 176 V100 q0 -8 8 -8 q8 0 8 8 V176Z"/><path d="M228 176 V104 q0 -8 8 -8 q8 0 8 8 V176Z"/></g>'
+'<g fill="#eba824" opacity=".6"><ellipse cx="249" cy="80" rx="8" ry="3"/><ellipse cx="264" cy="100" rx="7" ry="2.6"/><ellipse cx="236" cy="104" rx="7" ry="2.6"/></g>'
+'<g fill="#e56ba8"><circle cx="284" cy="112" r="16"/><circle cx="301" cy="128" r="12"/><circle cx="269" cy="130" r="11"/><circle cx="290" cy="137" r="13"/></g>'
+'<g fill="#f492c6" opacity=".65"><circle cx="279" cy="106" r="5"/><circle cx="298" cy="123" r="3.6"/><circle cx="268" cy="126" r="3.4"/></g>'
+'<g class="anemS"><ellipse cx="320" cy="150" rx="17" ry="8" fill="#3fb9ab"/><g stroke="#5fdcc9" stroke-width="3.6" stroke-linecap="round" fill="none"><path d="M320 148 V96M320 148 l-16 -30M320 148 l16 -30M320 148 l-24 -18M320 148 l24 -18M320 148 l-9 -40M320 148 l9 -40"/></g></g>'
+'<g stroke="#ff7d6e" stroke-width="5" fill="none" stroke-linecap="round"><path d="M348 176 V128"/><path d="M348 142 q-9 -9 -12 -22M348 134 q9 -8 12 -19"/></g>'
+'<g class="rfishA"><g transform="translate(66,66) scale(1.3)"><path d="M0 6 Q6 0 14 4 Q18 1 18 6 Q18 11 14 8 Q6 12 0 6Z" fill="#ffd34e"/><circle cx="14" cy="5.4" r="1.1" fill="#123"/></g></g>'
+'<g class="rfishB"><g transform="translate(214,54) scale(1.3)"><path d="M0 5 Q5 0 12 3 Q15 1 15 5 Q15 9 12 7 Q5 10 0 5Z" fill="#ff8a3d"/><path d="M6 1.5 q1.6 3.5 0 7" stroke="#fff" stroke-width="1.6" fill="none"/><circle cx="12" cy="4.4" r="1" fill="#123"/></g></g>'
+'<g class="rfishC"><g transform="translate(292,74) scale(1.25)"><path d="M0 5 Q5 0 12 3 Q15 1 15 5 Q15 9 12 7 Q5 10 0 5Z" fill="#5fb8ea"/><circle cx="12" cy="4.4" r="1" fill="#123"/></g></g>'
+'<rect x="0" y="0" width="392" height="104" fill="url(#rfVeil)"/>'
+'</svg>';}
function ambient(){const a=document.getElementById('ambiance');if(!a)return;
  let h='<div class="caustics"></div><div class="ray2" style="left:18%"></div><div class="ray2" style="left:60%;animation-delay:3s"></div>';
  for(let i=0;i<18;i++){const s=(5+Math.random()*14).toFixed(0);h+='<i class="bub" style="left:'+(Math.random()*100).toFixed(1)+'%;width:'+s+'px;height:'+s+'px;animation-duration:'+(9+Math.random()*9).toFixed(1)+'s;animation-delay:'+(Math.random()*12).toFixed(1)+'s"></i>';}
  const sw=[[ambTurtle(),'11',64,'right',42,0,.8],[ambDolphinPod(),'32',106,'left',28,6,.78],[ambRay(),'56',68,'right',48,13,.72],[ambWhale(),'66',118,'left',64,22,.6],[ambFishSchool(),'24',56,'right',22,9,.85],[ambJelly(),'74',30,'bob',20,2,.8]];
  sw.forEach(s=>{h+='<div class="swimmer '+s[3]+'" style="top:'+s[1]+'%;width:'+s[2]+'px;opacity:'+s[6]+';animation-duration:'+s[4]+'s;animation-delay:'+s[5]+'s">'+s[0]+'</div>';});
  h+=ambReef();
  h+='<div class="depth"></div>';
  a.innerHTML=h;}

/* ================= QUIZ DE POULPY ================= */
const QUIZ_CATS=[{id:'tout',label:'Tout',emoji:'<svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9c2.2 0 2.2-2.4 4.4-2.4S8.6 9 10.8 9 13 6.6 15.2 6.6 17.4 9 19.6 9"/><path d="M2 14c2.2 0 2.2-2.4 4.4-2.4S8.6 14 10.8 14 13 11.6 15.2 11.6 17.4 14 19.6 14"/><path d="M2 19c2.2 0 2.2-2.4 4.4-2.4S8.6 19 10.8 19 13 16.6 15.2 16.6 17.4 19 19.6 19"/></svg>'},{id:'faune',label:'Faune',emoji:'<svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12c3-4 9.5-4 13 0-3.5 4-10 4-13 0z"/><path d="M16 9c1.8-1.1 3.6-1.1 5 0-1 2-1 4 0 6-1.4 1.1-3.2 1.1-5 0"/><circle cx="7.5" cy="11" r="1" fill="currentColor" stroke="none"/></svg>'},{id:'secu',label:'Sécurité',emoji:'<svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.4"/><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5"/></svg>'},{id:'tech',label:'Technique',emoji:'<svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 18.5C3 16 6 8.5 11 4.5s9-1.5 7.5 1.5"/><path d="M5.5 18.5c2.5 2.5 9-.5 13-5.5"/><path d="M8 16 16 7.5"/></svg>'},{id:'ocean',label:'Océan',emoji:'<svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 2.6 3 14.4 0 17M12 3.5c-3 2.6-3 14.4 0 17"/></svg>'},{id:'eco',label:'Écologie',emoji:'<svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20C5 12 10 8 19 8c0 8-5 12-14 12z"/><path d="M5 20c2-5 5-7 9-8.5"/></svg>'}];
const QUIZ_BANK=[
 {c:'faune',q:'Combien de cœurs a un poulpe ?',a:['1','2','3','8'],k:2,e:'Trois cœurs… et du sang bleu !'},
 {c:'faune',q:'Quel animal peut régénérer un bras coupé ?',a:['Le requin','L’étoile de mer','Le thon','Le manchot'],k:1,e:'Certaines étoiles repoussent même tout le corps depuis un bras.'},
 {c:'faune',q:'La « galère portugaise » (physalie) est…',a:['une méduse','une colonie d’organismes','un poisson','une algue'],k:1,e:'Une colonie flottante — et elle pique très fort.'},
 {c:'faune',q:'Qui produit plus de la moitié de l’oxygène qu’on respire ?',a:['Les arbres','Le plancton océanique','Les coraux','Le krill'],k:1,e:'Une respiration sur deux vient de la mer !'},
 {c:'faune',q:'Le requin-baleine, plus grand poisson du monde, mange surtout…',a:['des phoques','du plancton','des tortues','des dauphins'],k:1,e:'Un géant doux et totalement inoffensif.'},
 {c:'faune',q:'Chez l’hippocampe, qui porte les bébés ?',a:['La femelle','Le mâle','Les deux','Personne'],k:1,e:'C’est le mâle qui accouche !'},
 {c:'faune',q:'Les dauphins « voient » dans le noir grâce à…',a:['leurs yeux','l’écholocation','l’odorat','la chaleur'],k:1,e:'Des clics sonores et leur écho.'},
 {c:'faune',q:'Le krill est…',a:['un gros poisson','une minuscule crevette','une algue','un oiseau'],k:1,e:'La base de la chaîne alimentaire des mers froides.'},
 {c:'faune',q:'Quel animal a inspiré les légendes de sirènes ?',a:['Le dauphin','Le lamantin / dugong','Le phoque','La raie'],k:1,e:'Les « vaches de mer » brouteuses d’herbiers.'},
 {c:'secu',q:'Pris dans une baïne (courant), il faut…',a:['nager droit vers la plage','nager parallèlement à la plage','paniquer','plonger au fond'],k:1,e:'On nage parallèlement pour sortir du courant.'},
 {c:'secu',q:'Quel drapeau signifie « baignade interdite » ?',a:['Vert','Orange','Rouge','Bleu'],k:2,e:'Rouge = interdit ; violet = animaux dangereux.'},
 {c:'secu',q:'Quel numéro permet de joindre les secours dans toute l’Union européenne ?',a:['911','112','15','18'],k:1,e:'Le 112 est le numéro d’urgence commun aux pays de l’Union européenne, joignable depuis un téléphone fixe ou mobile.'},
 {c:'secu',q:'Piqûre de vive (poisson du sable) : on trempe le pied dans…',a:['de la glace','de l’eau chaude','du vinaigre','du sable'],k:1,e:'Le venin de la vive craint la chaleur.'},
 {c:'secu',q:'En surf, le surfeur prioritaire sur la vague est…',a:['le plus loin','le plus proche du pic','le plus rapide','le plus âgé'],k:1,e:'Le plus proche du pic a la priorité.'},
 {c:'secu',q:'Dans une eau dont on ignore la profondeur, on entre…',a:['tête la première','par les pieds','en courant','en sautant'],k:1,e:'Jamais tête la première — risque de blessure au cou.'},
 {c:'secu',q:'La règle d’or de l’apnée :',a:['y aller seul','toujours avec un binôme','retenir le plus longtemps','plonger très profond'],k:1,e:'Jamais seul : la syncope est le vrai danger.'},
 {c:'secu',q:'Signe d’alerte d’un tsunami :',a:['la mer qui se retire d’un coup','un ciel rouge','des oiseaux qui chantent','rien'],k:0,e:'On s’éloigne vite vers les hauteurs.'},
 {c:'secu',q:'Par quel vent les vagues sont-elles les plus propres ?',a:['onshore','offshore','peu importe','très fort'],k:1,e:'Offshore (de la terre) lisse et creuse les vagues.'},
 {c:'tech',q:'Le « take-off », c’est…',a:['tomber','se redresser sur la planche','ramer','attendre'],k:1,e:'Le moment où tu te lèves sur la vague.'},
 {c:'tech',q:'Pour passer sous la vague en shortboard, on fait…',a:['un canard','une tortue','un saut','rien'],k:0,e:'Le canard ; la tortue, c’est en longboard.'},
 {c:'tech',q:'« Regular » signifie…',a:['pied droit devant','pied gauche devant','débutant','expert'],k:1,e:'Goofy = pied droit devant.'},
 {c:'tech',q:'Une planche avec beaucoup de volume (litres) est…',a:['plus maniable','plus stable et facile à ramer','plus rapide','réservée aux experts'],k:1,e:'Idéal pour débuter.'},
 {c:'tech',q:'Le « tube » (barrel), c’est quand…',a:['tu tombes','la vague s’enroule au-dessus de toi','tu rames','la vague ferme'],k:1,e:'Le Graal du surfeur !'},
 {c:'tech',q:'Pour débuter, la meilleure planche est…',a:['un shortboard','une planche en mousse','un gun','une planche fine'],k:1,e:'Stable et qui pardonne les erreurs.'},
 {c:'tech',q:'La wax sert à…',a:['aller plus vite','ne pas glisser sur la planche','mieux flotter','protéger la planche'],k:1,e:'De l’accroche pour les pieds.'},
 {c:'tech',q:'Un « beach break » a un fond de…',a:['récif','sable','rochers','corail'],k:1},
 {c:'tech',q:'Pour prendre de la vitesse sur la vague, on…',a:['freine','pompe (haut/bas)','s’assoit','rame'],k:1,e:'Comme sur une balançoire.'},
 {c:'tech',q:'Combien d’ailerons a un « thruster » ?',a:['1','2','3','4'],k:2,e:'Trois ailerons, le set-up le plus polyvalent.'},
 {c:'ocean',q:'Quelle part de la Terre est couverte par les océans ?',a:['30 %','50 %','71 %','90 %'],k:2,e:'71 % — et 97 % de l’eau de la planète.'},
 {c:'ocean',q:'Où a été surfée la plus grosse vague du monde ?',a:['Hawaï','Nazaré (Portugal)','Tahiti','Australie'],k:1,e:'~26 m, grâce au canyon sous-marin.'},
 {c:'ocean',q:'Le point le plus profond des océans est…',a:['la fosse des Mariannes','le Triangle des Bermudes','le Gulf Stream','la mer Rouge'],k:0,e:'Près de 11 000 m de profondeur.'},
 {c:'ocean',q:'Pourquoi la mer est-elle salée ?',a:['à cause des poissons','les rivières y apportent des sels','c’est le sable','à cause du soleil'],k:1,e:'Des sels arrachés aux roches depuis des millions d’années.'},
 {c:'ocean',q:'L’« upwelling » apporte en surface…',a:['de l’eau chaude','de l’eau froide riche en nutriments','du sable','du plastique'],k:1,e:'D’où des eaux froides mais très poissonneuses.'},
 {c:'ocean',q:'Une « vague scélérate » est…',a:['une petite vague','une vague géante imprévisible','une vague de surf','une marée'],k:1,e:'Plusieurs houles qui s’additionnent.'},
 {c:'ocean',q:'Les marées sont causées surtout par…',a:['le vent','l’attraction de la Lune','les courants','les bateaux'],k:1,e:'La Lune (et le Soleil).'},
 {c:'ocean',q:'Combien y a-t-il d’océans sur Terre ?',a:['3','4','5','7'],k:2,e:'Cinq, le Pacifique étant le plus grand.'},
 {c:'ocean',q:'Une houle de longue période donne des vagues…',a:['désordonnées','propres et puissantes','minuscules','dangereuses'],k:1,e:'12–16 s = vagues espacées et nettes.'},
 {c:'eco',q:'Pour protéger les coraux, on choisit une crème solaire…',a:['waterproof','« reef safe » sans oxybenzone','la moins chère','parfumée'],k:1,e:'Sans oxybenzone ni octinoxate.'},
 {c:'eco',q:'Le « continent de plastique » est…',a:['une île solide','une soupe de micro-plastiques','un mythe','une plage'],k:1,e:'Une immense soupe, pas une île.'},
 {c:'eco',q:'Les herbiers de posidonie servent à…',a:['rien','stocker du carbone et abriter la vie','polluer','faire du sable'],k:1,e:'Les « poumons » de la Méditerranée.'},
 {c:'eco',q:'Le blanchissement du corail est dû surtout à…',a:['la pollution sonore','une eau trop chaude','les poissons','la Lune'],k:1,e:'Le réchauffement stresse le corail.'},
 {c:'eco',q:'Le geste le plus simple pour aider l’océan :',a:['acheter plus','réduire le plastique à usage unique','pêcher plus','ne rien faire'],k:1,e:'Refuser le jetable, et ramasser ce qu’on croise.'},
 {c:'eco',q:'Une aire marine protégée permet…',a:['moins de poissons','plus de poissons qui débordent autour','rien','plus de pêche'],k:1,e:'La vie se régénère et profite aux alentours.'}
,
 {c:'faune',q:'Le plus grand animal ayant jamais existé est…',a:['le requin-baleine','la baleine bleue','le cachalot','le mégalodon'],k:1,e:'Jusqu’à 30 m, cœur gros comme une voiture.'},
 {c:'faune',q:'Le poisson-clown vit en symbiose avec…',a:['le corail','l’anémone','l’éponge','l’algue'],k:1,e:'Protégé par les tentacules urticants de l’anémone.'},
 {c:'faune',q:'Combien de bras a une étoile de mer, en général ?',a:['3','4','5','6'],k:2,e:'Cinq le plus souvent, mais certaines en ont bien plus !'},
 {c:'faune',q:'Le barracuda est surtout attiré par…',a:['les algues','les objets brillants','le bruit','rien'],k:1,e:'Évite donc bijoux et montres brillantes à l’eau.'},
 {c:'faune',q:'Les nudibranches sont des…',a:['poissons','limaces de mer','méduses','crabes'],k:1,e:'De superbes limaces colorées du récif.'},
 {c:'faune',q:'Le krill nourrit principalement…',a:['les requins','les baleines, manchots et phoques','les coraux','les tortues'],k:1,e:'La base de la chaîne alimentaire des mers froides.'},
 {c:'secu',q:'Que signifie un drapeau violet sur la plage ?',a:['eau froide','présence d’animaux dangereux','baignade autorisée','vent fort'],k:1,e:'Méduses ou autres animaux signalés.'},
 {c:'secu',q:'Le numéro des secours en mer en France est…',a:['le 15','le 18','le 196','le 17'],k:2,e:'Le 196 (ou VHF canal 16).'},
 {c:'secu',q:'Si quelqu’un est en difficulté à l’eau, tu…',a:['plonges seul le chercher','alertes les secours et cherches une aide flottante','l’ignores','attends'],k:1,e:'Ne te mets pas en danger : alerte et tends un objet flottant.'},
 {c:'secu',q:'À quoi sert le leash (cordon) en surf ?',a:['aller plus vite','garder ta planche près de toi','mieux flotter','freiner'],k:1,e:'Ta planche reste à portée après une chute.'},
 {c:'secu',q:'Avant de surfer un nouveau spot, on…',a:['fonce à l’eau','observe courants et autres surfeurs','surfe seul','ferme les yeux'],k:1,e:'On lit l’eau et on repère les dangers d’abord.'},
 {c:'tech',q:'« Goofy » signifie…',a:['pied gauche devant','pied droit devant','maladroit','très rapide'],k:1,e:'Regular = pied gauche devant.'},
 {c:'tech',q:'Le « bottom turn » se fait…',a:['en haut de la vague','en bas de la vague','sur le sable','à plat'],k:1,e:'C’est le virage de base, en bas de la vague.'},
 {c:'tech',q:'En longboard, pour passer la barre on fait…',a:['un canard','une tortue','un saut','un plongeon'],k:1,e:'On retourne la planche (la tortue).'},
 {c:'tech',q:'Quelle combinaison pour une eau à 14°C ?',a:['un shorty','une 4/3 + chaussons','un maillot','rien'],k:1,e:'Eau froide = 4/3 et chaussons.'},
 {c:'tech',q:'Le « line-up », c’est…',a:['la plage','la zone où on attend les vagues','le parking','la digue'],k:1,e:'Là où les surfeurs patientent au pic.'},
 {c:'ocean',q:'Le Gulf Stream est…',a:['un poisson','un grand courant chaud','une vague','une marée'],k:1,e:'Il transporte la chaleur et règle le climat.'},
 {c:'ocean',q:'À la pleine lune, les marées sont…',a:['plus faibles','plus fortes (vives-eaux)','inexistantes','identiques'],k:1,e:'Lune + Soleil alignés = grandes marées.'},
 {c:'ocean',q:'Une houle traverse un océan en…',a:['quelques heures','plusieurs jours','un mois','un an'],k:1,e:'L’énergie voyage sur des milliers de km en quelques jours.'},
 {c:'ocean',q:'L’eau de mer gèle vers…',a:['0°C','-2°C','-10°C','4°C'],k:1,e:'Le sel abaisse le point de congélation.'},
 {c:'ocean',q:'La bioluminescence des vagues vient…',a:['de la pollution','du plancton','de la lune','du sel'],k:1,e:'Du plancton qui s’illumine quand l’eau s’agite.'},
 {c:'eco',q:'Les filets de pêche perdus en mer sont appelés…',a:['filets dormants','filets fantômes','filets fous','filets verts'],k:1,e:'Ils continuent de tuer la faune des années durant.'},
 {c:'eco',q:'Pour une consommation responsable, on évite…',a:['les algues','le thon rouge sauvage surpêché','les moules','les sardines'],k:1,e:'On privilégie les espèces durables (labels MSC/ASC).'},
 {c:'eco',q:'L’acidification des océans est due à l’absorption de…',a:['plastique','CO₂','sel','sable'],k:1,e:'Elle fragilise coquilles et coraux.'},
 {c:'eco',q:'Les mangroves servent à…',a:['polluer','protéger les côtes et abriter la vie','faire du sable','rien'],k:1,e:'Nurseries à poissons et boucliers anti-tempêtes.'}
];
let quizQs=[],quizIdx=0,quizScore=0,quizStreak=0,quizCat='tout',quizAnswered=false;
let quizTimed=false,quizDaily=false,quizTimer=null,quizTimeLeft=0;
const QUIZ_KEY='oceanbuddy_quiz_v1';
function quizLoad(){try{var d=JSON.parse(localStorage.getItem(QUIZ_KEY));if(d&&d.best)return d;}catch(e){}return {best:{},badges:[],daily:''};}
function quizSave(d){try{localStorage.setItem(QUIZ_KEY,JSON.stringify(d));}catch(e){}}
function quizToday(){var d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function quizShuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function openQuiz(){document.getElementById('quizModal').classList.add('open');renderQuizPicker();}
function closeQuiz(){clearQuizTimer();document.getElementById('quizModal').classList.remove('open');}
function quizSetTimed(v){quizTimed=v;renderQuizPicker();}
function renderQuizPicker(){
  var d=quizLoad();var done=d.daily===quizToday();
  var h='<div class="quiz-head"><div class="quiz-octo">'+octoTag()+'</div><h3>Le Quiz de Poulpy</h3><p>Choisis un thème et gagne de l’XP 🌊</p></div>';
  h+='<button class="quiz-daily'+(done?' done':'')+'" onclick="quizStartDaily()"><span class="qd-ic"><svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/></svg></span><span class="qd-tx"><b>Défi du jour</b><span>'+(done?'Déjà relevé aujourd’hui ✓, rejouable':'Bonus +30 XP au 1ᵉʳ essai !')+'</span></span></button>';
  h+='<div class="quiz-mode"><span>Mode</span><button class="qm-btn'+(quizTimed?'':' on')+'" onclick="quizSetTimed(false)">Normal</button><button class="qm-btn'+(quizTimed?' on':'')+'" onclick="quizSetTimed(true)">⏱️ Chrono</button></div>';
  h+='<div class="quiz-cats">'+QUIZ_CATS.map(function(c){var bs=d.best[c.id]||0;var bd=d.badges.indexOf(c.id)>=0;return '<button class="quiz-cat" onclick="quizPick(\''+c.id+'\')"><span class="qc-e">'+c.emoji+'</span><span class="qc-l">'+c.label+(bd?' 🏅':'')+'</span>'+(bs?'<span class="qc-best">★ '+bs+'</span>':'')+'</button>';}).join('')+'</div>';
  if(d.badges.length){h+='<div class="quiz-badges"><b>🏅 Tes badges :</b> '+d.badges.map(function(id){var c=QUIZ_CATS.filter(function(x){return x.id===id;})[0];return c?`Expert ${c.label}`:'';}).filter(Boolean).join(', ')+'</div>';}
  document.getElementById('quizBody').innerHTML=h;
}
function quizStartDaily(){quizDaily=true;quizCat='tout';quizQs=quizShuffle(QUIZ_BANK).slice(0,7);quizIdx=0;quizScore=0;quizStreak=0;renderQuizQuestion();}
function quizPick(cat){quizDaily=false;quizCat=cat;var pool=cat==='tout'?QUIZ_BANK:QUIZ_BANK.filter(function(q){return q.c===cat;});quizQs=quizShuffle(pool).slice(0,Math.min(7,pool.length));quizIdx=0;quizScore=0;quizStreak=0;renderQuizQuestion();}
function clearQuizTimer(){if(quizTimer){clearInterval(quizTimer);quizTimer=null;}}
function startQuizTimer(){quizTimeLeft=15;quizTimer=setInterval(function(){quizTimeLeft-=0.1;var b=document.getElementById('quizTimerBar');if(b)b.style.width=Math.max(0,quizTimeLeft/15*100)+'%';if(quizTimeLeft<=0){clearQuizTimer();quizTimeout();}},100);}
function renderQuizQuestion(){
  quizAnswered=false;clearQuizTimer();
  var q=quizQs[quizIdx],n=quizQs.length,pct=Math.round(quizIdx/n*100);
  var h='<div class="quiz-top"><button class="quiz-x2" onclick="renderQuizPicker()">‹ Thèmes</button><div class="quiz-prog"><i style="width:'+pct+'%"></i></div><span class="quiz-count">'+(quizIdx+1)+'/'+n+'</span></div>';
  if(quizDaily)h+='<div class="quiz-tag"><span class="th"><svg class="uic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/></svg> Défi du jour</span></div>';
  if(quizTimed)h+='<div class="quiz-timer"><i id="quizTimerBar" style="width:100%"></i></div>';
  h+='<div class="quiz-q">'+q.q+'</div>';
  h+='<div class="quiz-answers" id="quizAnswers">'+q.a.map(function(t,i){return '<button class="quiz-a" data-i="'+i+'" onclick="quizAnswer('+i+')">'+t+'</button>';}).join('')+'</div>';
  h+='<div class="quiz-feedback" id="quizFb"></div>';
  document.getElementById('quizBody').innerHTML=h;
  if(quizTimed)startQuizTimer();
}
function quizRevealNext(){return (quizIdx+1<quizQs.length)?'Question suivante':'Voir mon score 🏁';}
function quizAnswer(i){
  if(quizAnswered)return;quizAnswered=true;clearQuizTimer();
  var q=quizQs[quizIdx];var ok=i===q.k;
  document.querySelectorAll('#quizAnswers .quiz-a').forEach(function(b){var bi=+b.dataset.i;b.disabled=true;if(bi===q.k)b.classList.add('correct');else if(bi===i)b.classList.add('wrong');});
  if(ok){quizScore++;quizStreak++;}else{quizStreak=0;}
  document.getElementById('quizFb').innerHTML='<div class="qf-res '+(ok?'good':'bad')+'">'+(ok?('✅ Bravo !'+(quizStreak>=3?' 🔥 série de '+quizStreak+' !':'')):'❌ Raté')+'</div>'+(q.e?'<div class="qf-exp">💡 '+q.e+'</div>':'')+'<button class="quiz-next" onclick="quizNext()">'+quizRevealNext()+'</button>';
}
function quizTimeout(){
  if(quizAnswered)return;quizAnswered=true;var q=quizQs[quizIdx];
  document.querySelectorAll('#quizAnswers .quiz-a').forEach(function(b){b.disabled=true;if(+b.dataset.i===q.k)b.classList.add('correct');});
  quizStreak=0;
  document.getElementById('quizFb').innerHTML='<div class="qf-res bad">⏱️ Temps écoulé !</div>'+(q.e?'<div class="qf-exp">💡 '+q.e+'</div>':'')+'<button class="quiz-next" onclick="quizNext()">'+quizRevealNext()+'</button>';
}
function quizNext(){clearQuizTimer();if(quizIdx+1<quizQs.length){quizIdx++;renderQuizQuestion();}else{renderQuizResult();}}
function renderQuizResult(){
  clearQuizTimer();
  var n=quizQs.length,s=quizScore,pct=s/n,title,emo;
  if(s===n){title='Maître des océans !';emo='🏆';}
  else if(pct>=0.66){title='Beau niveau, futur pro !';emo='🌊';}
  else if(pct>=0.34){title='En progression, continue !';emo='🐠';}
  else{title='Poulpy va t’apprendre, recommence !';emo='🐚';}
  var xp=s*10+(s===n?20:0),extra='';
  if(quizTimed){xp+=s*3;extra+=', ⏱️ bonus chrono';}
  var d=quizLoad();
  if(quizDaily&&d.daily!==quizToday()){xp+=30;d.daily=quizToday();extra+=', 🎯 +30 défi du jour';}
  var key=quizDaily?'tout':quizCat;
  if(!d.best[key]||s>d.best[key])d.best[key]=s;
  var newBadge=null,bc=null;
  if(!quizDaily&&quizCat!=='tout'&&s===n&&d.badges.indexOf(quizCat)<0){d.badges.push(quizCat);newBadge=quizCat;bc=QUIZ_CATS.filter(function(x){return x.id===quizCat;})[0];}
  quizSave(d);renderQuizBadges();
  var h='<div class="quiz-result"><div class="qr-emo">'+emo+'</div><h3>'+title+'</h3><div class="qr-score">'+s+' / '+n+'</div><div class="qr-xp">+'+xp+' XP ✨'+extra+'</div>';
  if(newBadge&&bc)h+='<div class="qr-badge">🏅 Nouveau badge : <b>Expert '+bc.label+'</b> !</div>';
  h+='<div class="qr-btns"><button class="quiz-next" onclick="renderQuizPicker()">Rejouer 🔁</button><button class="quiz-close2" onclick="closeQuiz()">Fermer</button></div></div>';
  document.getElementById('quizBody').innerHTML=h;
  if(xp>0)addXP(xp,'Quiz : +'+xp+' XP 🧠');
  if(newBadge&&bc)setTimeout(function(){toast('🏅 Badge débloqué : Expert '+bc.label+' !');},1100);
  if(pct>=0.66&&typeof spawnConfetti==='function')spawnConfetti();
}

/* ================= INIT ================= */
var _oi=document.getElementById('octo');if(_oi)_oi.innerHTML=poulpySVG();/* #octo est rendu par renderToday : il peut ne pas exister ici */
document.getElementById('octoProfile').innerHTML=poulpySVG();
document.getElementById('logoOcto').innerHTML=poulpySVG();
document.getElementById('logoOcto2').innerHTML=poulpySVG();
/* Interface v2 : Défis et Profil n’ont plus de grande affiche (#chalTop, #profTop) ; seuls l’accueil et Explorer en gardent une. */
['homeTop','spotsTop'].forEach(id=>{const el=document.getElementById(id);if(!el)return;el.insertAdjacentHTML('afterbegin',headerSky(id));el.insertAdjacentHTML('beforeend','<svg class="hwave" viewBox="0 0 392 30" preserveAspectRatio="none"><path d="M0 14 Q49 2 98 14 T196 14 T294 14 T392 14 V30 H0Z" fill="#eef9f8"/></svg>');});
document.getElementById('fabOcto').innerHTML=poulpySVG();
document.getElementById('chatOcto').innerHTML=poulpySVG();
const returning=loadState();
if(returning&&onbDone)alignRelaunchRoute();
/* Après loadState : les Points Océan s’affichaient à 0 au lancement. */
renderCompetition();
if(dailyDone())document.querySelectorAll('[onclick^="completeDaily"]').forEach(markDaily);
try{
  const storedReduce=localStorage.getItem('oceanbuddy_reduce');
  if(storedReduce==='1')document.body.classList.add('reduce-motion');
  else if(storedReduce===null&&window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)document.body.classList.add('reduce-motion');
}catch(e){}
document.body.classList.add('motion-pref-checked');
applyName();
renderMyChoice();document.addEventListener('ocean:sport',()=>renderMyChoice());
ambient();renderSportGuide();renderSportFilters();renderSpots();try{renderWorlds();syncWorldUI();}catch(e){}renderChallenges();renderBadges();renderQuizBadges();renderSessions();renderHome();renderProfile();renderQuick();chatDragInit();bubbles('hb');bubbles('pb');bubbles('sb');bubbles('cb');animateCounts();
requestAnimationFrame(()=>requestAnimationFrame(()=>updateNavPill('home')));
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{const ab=document.querySelector('.nav button.active:not(.center)');updateNavPill(ab?ab.dataset.s:'home');}).catch(()=>{});
window.addEventListener('resize',()=>{navPillHidden=null;const ab=document.querySelector('.nav button.active:not(.center)');if(ab)updateNavPill(ab.dataset.s);});
/* Une personne qui revient arrive directement dans l'app : l'activité se
   change depuis l'accueil ou l'étape 1 d'Explorer, sans barrière à chaque visite. */
if(returning&&onbDone){
  const o=document.getElementById('onb');o.classList.add('hide');o.style.display='none';
  realHomeForecast();
  /* Bon retour : discret, après la levée du rideau de démarrage (jamais par-dessus l’écran qui se construit), et jamais sur
     le texte d’une fenêtre ouverte. Il attend qu’elle se ferme (au plus deux minutes, sinon il ne s’affiche pas), y compris
     « C’est sauvegardé », rouvert par account-sync.js (chargé plus tard) après la synchronisation et le rechargement qui
     suivent la connexion au compte (ob_account_after) ; une fenêtre qui s’ouvre pendant le message le fait disparaître. */
  const overlayOpen=()=>{try{if(sessionStorage.getItem('ob_account_after'))return true;}catch(_){}return !!document.querySelector('.oba,.as-confirm,.quiz-modal.open,.aqi.open,.app-update,.tb-cele,dialog[open]');};
  let helloWait=0;
  const hello=()=>{if(overlayOpen()){if(helloWait++<240)setTimeout(hello,500);return;}
    toast(greet('Bon retour, {0} ! L’océan t’attendait.'),2500);
    /* Texte comparé sans les espaces insécables que le français pose à l’affichage (i18n.js, passage français). */
    const plain=s=>String(s).replace(/\u00a0/g,' '),t=document.getElementById('toast'),said=plain(t.textContent);let n=0;
    const watch=()=>{if(!t.classList.contains('show')||plain(t.textContent)!==said||n++>15)return;if(overlayOpen()){t.classList.remove('show');return;}setTimeout(watch,200);};
    setTimeout(watch,200);};
  const welcome=()=>setTimeout(hello,700);
  if(window.OceanBoot)OceanBoot.after(welcome);else welcome();
}
/* Le rideau masquait #onb d’après le stockage (html.ob-onboarded) : app.js en reprend la main. */
document.documentElement.classList.remove('ob-onboarded');
