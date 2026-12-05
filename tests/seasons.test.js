const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const text=f=>fs.readFileSync(path.join(root,f),'utf8');
const {months}=require('../scripts/build-seasons.cjs');
const P=require('../scripts/build-seasons-prudent.cjs');
const M=require('../spot-data-model.js');

const catalog=read('data/catalog.json'),guides=read('data/spot-guides.json'),climate=read('data/climate.json').spots;
const seasons=read('data/seasons.json'),risks=read('data/sources/season-risks.json');
const ids=new Set(catalog.map(s=>s.id)),raw=P.carnetMonths(guides);
const ISO=/^\d{4}-\d{2}-\d{2}$/;

test('months() lit « X à Y », les saisons et « toute l’année »',()=>{
  /* textes de carnet copiés tels quels : le test ne bouge pas quand un carnet est corrigé */
  /* l’automne au printemps : l’hiver est couvert (décembre, janvier, février) */
  const wimereux=months('De l’automne au printemps : les dépressions amènent un vent d’ouest soutenu et régulier ; l’été, les séances se jouent surtout l’après-midi.');
  for(const m of [11,0,1])assert.ok(wimereux.includes(m),'wimereux mois '+m);
  assert.ok(!wimereux.includes(6),'wimereux : juillet n’est pas lu dans la suite de la phrase');
  /* « mai à juin et en octobre » : les mois isolés après une plage restent lus */
  assert.deepEqual(months('De mai à juin et en octobre : eau chaude, lagon calme et moins de risque de typhon qu’en plein été.'),[4,5,9]);
  /* décembre à mars pour les requins-marteaux, « toute l’année » plus loin dans la phrase : pas 12 mois */
  assert.deepEqual(months('De décembre à mars pour les grands requins-marteaux dans la passe, mais dauphins et requins gris y sont toute l’année.'),[0,1,2,11]);
  /* « et » ne fait pas une plage */
  assert.deepEqual(months('Juin et septembre : bla'),[5,8]);
  assert.deepEqual(months('De novembre à mars : bla'),[0,1,2,10,11]);
  assert.equal(months('Toute l’année : bla').length,12);
});

test('data/seasons.json est exactement la sortie du générateur prudent, sur tout le catalogue',()=>{
  assert.deepEqual(seasons,P.build().out);
});

test('seasons.json : bien formé et toujours inclus dans les mois du carnet',()=>{
  assert.ok(Object.keys(seasons).length>500,'peu de spots : '+Object.keys(seasons).length);
  for(const [id,ms] of Object.entries(seasons)){
    assert.ok(ids.has(id),'spot inconnu '+id);
    assert.ok(ms.length>0,id+' vide');
    assert.ok(ms.every((m,i)=>Number.isInteger(m)&&m>=0&&m<=11&&(i===0||m>ms[i-1])),id+' mois mal formés '+ms);
    for(const m of ms)assert.ok(raw[id]?.includes(m),id+' : le mois '+m+' n’est pas dans le carnet');
  }
});

test('kata n’a aucun mois de mai à octobre ; aucun mois exclu par season-risks.json n’est présent',()=>{
  for(const m of seasons.kata||[])assert.ok(m<4||m>9,'kata en saison au mois '+m);
  for(const [id,r] of Object.entries(risks))
    for(const m of r.exclude)assert.ok(!(seasons[id]||[]).includes(m),id+' : le mois exclu '+m+' est proposé');
  /* whitehaven : mois de précaution compris (octobre à mai) */
  for(const m of [9,10,11,0,1,2,3,4])assert.ok(risks.whitehaven.exclude.includes(m),'whitehaven mois '+m);
});

test('le modèle d’un surfeur ne valide pas la mousson pour des nageurs (activités dans l’eau seules)',()=>{
  const kata=catalog.find(s=>s.id==='kata');
  assert.ok(kata.sports.includes('surf')&&kata.sports.includes('baignade'));
  assert.deepEqual(P.modelMonths(kata,climate.kata),M.best(M.year(climate.kata,'baignade',kata.level)).months);
  /* sans activité dans l’eau : l’union de toutes les activités */
  const surfOnly={sports:['surf','kitesurf'],level:'intermediaire'};
  const union=[...new Set(['surf','kitesurf'].flatMap(a=>M.topMonths(M.year(climate.hossegor,a,'intermediaire'),a).months))].sort((a,b)=>a-b);
  assert.deepEqual(P.modelMonths(surfOnly,climate.hossegor),union);
  assert.deepEqual(P.modelMonths(kata,null),[]);
});

test('prudent() : intersection du carnet et du modèle, moins les mois à risque sourcés',()=>{
  const s=catalog.find(x=>x.id==='turquoisebay'),model=P.modelMonths(s,climate.turquoisebay);
  const carnet=[0,1,2,3,4,5,6,7,8,9,10,11];
  assert.deepEqual(P.prudent(s,carnet,climate.turquoisebay,{}),model);
  assert.deepEqual(P.prudent(s,[],climate.turquoisebay,{}),[]);
  assert.deepEqual(P.prudent(s,carnet,null,{}),[]);
  const out=P.prudent(s,carnet,climate.turquoisebay,{turquoisebay:{status:'sourcé',exclude:model}});
  assert.deepEqual(out,[]);
  /* une entrée qui n’est pas « sourcé » n’exclut rien */
  assert.deepEqual(P.banned({x:{status:'à vérifier',exclude:[1]}},'x'),[]);
  assert.deepEqual(P.banned({x:{status:'sourcé',exclude:[1,2]}},'x'),[1,2]);
  assert.deepEqual(P.banned({},'x'),[]);
});

test('data/sources/season-risks.json : chaque mois exclu a sa source officielle datée',()=>{
  assert.ok(Object.keys(risks).length>=9);
  for(const [id,r] of Object.entries(risks)){
    assert.ok(ids.has(id),'spot inconnu '+id);
    assert.equal(r.spot,id);
    assert.equal(r.status,'sourcé',id);
    assert.match(r.checked,ISO,id);
    assert.ok(typeof r.kind==='string'&&r.kind.length>10,id+' kind');
    assert.ok(Array.isArray(r.exclude)&&r.exclude.length>0,id+' exclude');
    assert.equal(new Set(r.exclude).size,r.exclude.length,id+' doublons');
    assert.ok(r.exclude.every(m=>Number.isInteger(m)&&m>=0&&m<=11),id+' mois');
    assert.ok(r.sources.length>=1,id+' sans source');
    for(const x of r.sources){
      assert.match(x.url,/^https:\/\//,id);
      assert.ok(x.publisher&&x.title&&x.supports,id+' source incomplète');
      assert.match(x.consulted,ISO,id);
      assert.ok(x.quote&&x.quote.length>10,id+' citation vide');
    }
  }
});

test('les spots sans mois commun (carnet et modèle) sont listés pour relecture, sans échec',t=>{
  const none=catalog.filter(s=>raw[s.id]&&!seasons[s.id]).map(s=>s.id);
  t.diagnostic(`${none.length} spots avec une saison de carnet n’ont aucun mois en commun avec le modèle climatique : ${none.join(', ')}`);
  /* ils ne sont ni dans le filtre « En saison » ni dans les rails de l’accueil */
  for(const id of none)assert.equal(seasons[id],undefined,id);
});

/* ---------- Accueil ---------- */
const feed=text('home-feed.js');
function debutRail(win){
  const i=feed.indexOf("{id:'debut'"),j=feed.indexOf("{id:'iles'");
  assert.ok(i>0&&j>i,'collection debut introuvable');
  const has=feed.match(/const has=[^\n]+;/)[0];
  const ctx=vm.createContext({window:win});
  vm.runInContext(`${has}\nthis.rail=(${feed.slice(i,j).trim().replace(/,$/,'')});`,ctx);
  return ctx.rail;
}
test('rail « Pour débuter en douceur » : écarte les jauges à 3 ou 4 points, reste correct sans la jauge',()=>{
  const surf={level:'debutant',sports:['surf']};
  assert.equal(debutRail({}).test(surf),true,'jauge absente');
  assert.equal(debutRail({}).test({level:'intermediaire',sports:['surf']}),false);
  assert.equal(debutRail({}).test({level:'debutant',sports:['kitesurf']}),false);
  const gauge=n=>({dangerGauge:()=>n===undefined?undefined:{n,basis:'catalogue'}});
  assert.equal(debutRail(gauge(4)).test(surf),false);
  assert.equal(debutRail(gauge(3)).test(surf),false);
  assert.equal(debutRail(gauge(2)).test(surf),true);
  assert.equal(debutRail(gauge(1)).test(surf),true);
  assert.equal(debutRail(gauge(0)).test(surf),true);
  assert.equal(debutRail(gauge(null)).test(surf),true,'fiche sans danger listé');
  assert.equal(debutRail(gauge(undefined)).test(surf),true);
});

test('accueil : le rail du mois et le toast parlent d’un repère indicatif, pas de « meilleure saison »',()=>{
  assert.ok(!/meilleure saison pour ces spots/.test(feed));
  assert.ok(feed.includes('Repère indicatif d’après nos carnets et les moyennes climatiques, à confirmer sur place.'));
  assert.ok(feed.includes('spots où nos carnets et les moyennes climatiques s’accordent ce mois-ci'));
  assert.ok(!/spots en saison ce mois-ci`/.test(feed));
  /* un seul fichier de saisons au démarrage : pas de requête de plus */
  assert.deepEqual([...new Set(feed.match(/data\/[\w-]+\.json/g).filter(f=>/season/.test(f)))],['data/seasons.json']);
});

/* ---------- « Le spot » (fiche v2) : plus de tuile « La bonne saison » ---------- */
function spirit(culture,cultures){
  const src=text('spot-guide.js'),i=src.indexOf('function spiritHTML('),j=src.indexOf('/* ---------- À découvrir autour');
  assert.ok(i>0&&j>i,'spiritHTML introuvable');
  const ctx=vm.createContext({culture:()=>culture,spotPhotoUrl:()=>'photo.jpg',country:()=>'France',esc:v=>String(v??''),escUrl:v=>String(v??''),NT:' translate="no" data-no-i18n',icon:()=>'',svg:(b,c)=>`<svg class="${c}"></svg>`,P:{speech:''},OceanCultures:cultures});
  vm.runInContext(src.slice(i,j)+';this.spiritHTML=spiritHTML;',ctx);
  return ctx.spiritHTML({id:'x'});
}
/* « Le spot, en vie » (20 nov.), repris le 29 nov. (maquettes « le coin » et « préparer ») : Le coin (liveHTML), le coût sur
   place (costHTML) et « Sur place » de Préparer (practicalHTML), rendus avec des données factices. */
function guideBlocks(culture,cultures,over={}){
  const src=text('spot-guide.js'),i=src.indexOf('  const ILLU=k=>'),j=src.indexOf('  /* Les chiffres comptent jusqu’à leur valeur');
  assert.ok(i>0&&j>i,'liveHTML introuvable');
  const est={type:'camping',label:'Camping',lo:12,hi:25,peakLo:16,peakHi:30,peak:[7,8],alt:{label:'Auberge de jeunesse',lo:25,hi:40},town:''};
  const ctx=vm.createContext({culture:()=>culture,country:()=>over.country||'France',esc:v=>String(v??''),escUrl:v=>String(v??''),NT:' translate="no" data-no-i18n',svg:()=>'<svg></svg>',P:{},lab:e=>e.label,LG:()=>over.lang||'fr',
    estimate:()=>('est' in over?over.est:est),allSpots:()=>[{id:'a'},{id:'b'},{id:'c'},{id:'d',custom:true}],coordsOf:()=>({lat:43.66,lon:-1.44}),place:()=>'Hossegor, France',tripDates:()=>null,
    M:{monthName:()=>'novembre',monthsLabel:()=>'juillet et août',euros:r=>r.lo===r.hi?`${r.lo} €`:`${r.lo}–${r.hi} €`,cheaperThan:(v,all)=>Math.round(all.filter(x=>x>v).length/all.length*100),EDITION:'septembre 2026',
      searchQueries:(lang,sport)=>({hotels:'hôtels pas chers',school:('école '+sport).trim(),rental:('location matériel '+sport).trim(),restaurants:'restaurants'}),
      searchLinks:()=>({booking:'https://www.booking.com/searchresults.html?ss=Hossegor',camping:'https://www.google.com/maps/search/camping',google:'https://www.google.com/travel/search?q=h%C3%B4tels'})},
    window:{OB_LOCALE:over.locale||'fr-FR',OCEAN_SPOT_EXTRAS:over.extras,CurrencyModel:require('../currency-model.js'),OB_CURRENCY:over.currency},
    OceanCultures:cultures,Date,Number,Math,encodeURIComponent,SPORTMAP:{surf:{label:'Surf'}},spotSports:()=>['surf']});
  vm.runInContext(src.slice(i,j)+';this.liveHTML=liveHTML;this.practicalHTML=practicalHTML;this.costHTML=costHTML;',ctx);
  const s={id:over.id||'x',waterType:over.water||'sea',sports:['surf']},e='est' in over?over.est:est;
  return {live:ctx.liveHTML(s),prep:ctx.practicalHTML(s,e,over.country||'France'),cost:ctx.costHTML(over.country||'France',over.costEst)};
}
const liveBlock=(c,cu,over)=>guideBlocks(c,cu,over).live;
test('Le coin : la saison se lit dans Saisons ; « Ici, on vit comme ça » porte la phrase du carnet, le mot du coin et le plat ; la page du pays est la carte du guide',()=>{
  const full={season:'De mai à octobre : test',respect:'Sois discret.',food:['Plat','Description'],hello:['Bonjour','pour saluer'],vibe:'Ambiance.',grounded:true};
  const html=spirit(full,{discover:c=>'Découvrir la '+c});
  /* L’esprit du lieu ne garde que le bon geste : ni saison, ni photo, ni ligne de culture en double. */
  assert.doesNotMatch(html,/La bonne saison|De mai à octobre|Repère indicatif|<img|Ambiance|guide-chapter|01|sg-cult|<button /);
  assert.match(html,/<h3 class="fx-title fx-title-s">Le bon geste<\/h3><p class="fx-text" translate="no" data-no-i18n>Sois discret\.<\/p>/);
  /* Ici, on vit comme ça : seulement ce que le carnet contient. */
  const live=liveBlock(full,{discover:c=>'Découvrir la '+c});
  assert.match(live,/<h3 class="fx-title">Ici, on vit comme ça<\/h3><p class="fx-text gl-vibe" id="glVibe" translate="no" data-no-i18n>Ambiance\.<\/p>/);
  assert.match(live,/<span class="fx-label">Le mot du coin<\/span><b translate="no" data-no-i18n>«&nbsp;Bonjour&nbsp;»<\/b><small translate="no" data-no-i18n>pour saluer<\/small>/);
  /* Le plat : son nom en vue, sa description d’un toucher. */
  assert.match(live,/<span class="fx-label">À goûter<\/span><b translate="no" data-no-i18n>Plat<\/b><button type="button" class="gl-more" aria-expanded="false" aria-controls="glfood">Lire la suite<\/button><span class="gl-more-tx" id="glfood" hidden><small translate="no" data-no-i18n>Description<\/small><\/span>/);
  /* Plus de carte « Culture du pays » en double : la carte « Le guide de … » (app.js) ouvre la page du pays. */
  assert.doesNotMatch(live,/data-cult-open=/);
  assert.match(text('app.js'),/a\.dataset\.cultOpen=country;/);
  assert.doesNotMatch(live.replace(/<[^>]+>/g,' '),/·/,'aucune chaîne reliée par des points médians');
  assert.doesNotMatch(live,/La fête|Festival/i,'aucune fête inventée : le carnet n’en contient pas');
  /* Phrase longue : trois lignes, puis « Lire la suite ». */
  const long=liveBlock({...full,vibe:'x'.repeat(200)},undefined);
  assert.match(long,/<p class="fx-text gl-vibe gl-clamp" id="glVibe"[^>]*>x+<\/p><button type="button" class="gl-more gl-vibe-more" aria-expanded="false" aria-controls="glVibe">Lire la suite<\/button>/);
  /* Repères généraux du pays : la note le dit. */
  const plain=liveBlock({...full,grounded:false},undefined);
  assert.match(plain,/Repères culturels généraux du pays\. La fiche détaillée de ce spot arrive bientôt\./);
  /* L’eau et la houle du mois ne sont plus dans Le coin : la page Saisons les porte. */
  assert.doesNotMatch(live,/Eau en|Houle en|gl-tiles|data-gl-go/);
  /* Rien du carnet : pas de bloc du tout. */
  assert.equal(liveBlock({grounded:true},undefined),'');
});
test('Préparer, « Sur place » : quatre tuiles illustrées (Dormir, Manger, École, Location) aux liens de recherche, aucune fourchette de nuit sans source ; adresses et réservations un toucher plus bas',()=>{
  const c={hello:['Bonjour'],food:['Plat'],grounded:true};
  const {prep:html,live}=guideBlocks(c,undefined);
  assert.match(html,/<h3 class="fx-title">Sur place<\/h3><div class="gl-ptiles gl-p4">/);
  assert.doesNotMatch(live,/Sur place|Booking|gl-ptile/,'Le coin ne double plus « Sur place »');
  assert.doesNotMatch(html,/La nuit, dès|12–25|16–30|25–40|Estimation indicative|par nuit/);
  assert.equal((html.match(/Booking\.com/g)||[]).length,1,'Booking une seule fois');
  for(const t of ['Dormir','Manger','École','Location'])assert.match(html,new RegExp('<b>'+t+'</b>'));
  /* Chaque tuile est un vrai lien : hôtels, puis la carte autour du spot (restaurants, école et location du sport). */
  assert.match(html,/<a class="gl-ptile" href="https:\/\/www\.google\.com\/travel\/search\?q=h%C3%B4tels"[^>]*><img [^>]*src="assets\/fiche\/cabane\.webp"[^>]*><b>Dormir<\/b><\/a>/);
  assert.match(html,/href="https:\/\/www\.google\.com\/maps\/search\/restaurants\/@43\.6600,-1\.4400,13z"[^>]*><img [^>]*><b>Manger<\/b>/);
  assert.match(html,/maps\/search\/%C3%A9cole%20Surf\/@43\.6600,-1\.4400,13z"[^>]*><img [^>]*src="assets\/ui\/sports\/surf\.webp"[^>]*><b>École<\/b>/);
  assert.match(html,/maps\/search\/location%20mat%C3%A9riel%20Surf\/@43\.6600,-1\.4400,13z"[^>]*><img [^>]*><b>Location<\/b>/);
  /* Adresses et réservations (replis.js, #glMore) : Booking, Hostelworld, Airbnb, la carte du spot, Comparer. */
  assert.match(html,/<div class="gl-more-zone" id="glMore">/);
  assert.match(html,/<a class="fx-pill" href="https:\/\/www\.booking\.com\/searchresults\.html\?ss=Hossegor" target="_blank" rel="noopener"><span translate="no" data-no-i18n>Booking\.com<\/span><\/a>/);
  assert.match(html,/<a class="fx-pill" href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=43\.6600,-1\.4400"[^>]*><span>Carte du spot<\/span><\/a>/);
  assert.doesNotMatch(html,/Google Maps|hôtels pas chers/);
  /* Camping seulement pour une estimation de type camping, en pastille. */
  assert.match(html,/<a class="fx-pill" href="https:\/\/www\.google\.com\/maps\/search\/camping"[^>]*><span>Camping<\/span><\/a>/);
  const noCamp=guideBlocks(c,undefined,{est:{type:'hotel',label:'Hôtel',lo:60,hi:120,peak:[]}}).prep;
  assert.doesNotMatch(noCamp,/Camping/);
  assert.match(html,/<p class="fx-note gl-links-src">Recherches publiques, sans lien sponsorisé\.<\/p>/);
  /* Sans estimation : le bloc reste (il ne montre aucun prix de nuit). */
  const none=guideBlocks(c,undefined,{est:null}).prep;
  assert.doesNotMatch(none,/La nuit, dès/); assert.match(none,/Booking\.com/);
  /* Motion : une fois par spot, jamais en mouvement réduit ; précisions rangées en pied de fiche. */
  const src=text('spot-guide.js'),css=text('fiche.css');
  assert.match(src,/paintLive\(s,lastLive!==s\.id\);lastLive=s\.id;/);
  assert.match(src,/const still=document\.body\.classList\.contains\('reduce-motion'\)\|\|\(window\.matchMedia&&matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\)/);
  assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{#detail #guideLive :is\(\.gl-tile,\.gl-card,\.gl-pin\)\{animation:none!important\}/);
  assert.match(css,/body\.reduce-motion #detail #guideLive :is\(\.gl-tile,\.gl-card,\.gl-pin\)\{animation:none!important\}/);
  assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{#detail \.sac-it\{transition:none\}\}/);
  assert.doesNotMatch(css.slice(css.indexOf('LE SPOT, EN VIE'), css.indexOf('SCÈNE ILLUSTRÉE DE CONDITIONS')), /animation:[^;}]*infinite/);
  assert.match(text('replis.js'),/'#guideLive \.guide-note'/);
  assert.doesNotMatch(text('replis.js'),/'#guideLive \.gl-src'/,'l’estimation des prix n’est jamais rangée dans « Sources et précisions »');
  for(const f of ['eau','houle','cabane','table','sac','panneau','accueil','fete','coutume','marche'])assert.ok(fs.existsSync(path.join(__dirname,'..','assets/fiche',f+'.webp')),f);
});

/* 21 nov. : niveau des prix du pays (Banque mondiale, sourcé) et lieux autour du spot (OpenStreetMap). */
const EXTRAS={osm:{extracted:'2026-11-20',license:"Données © les contributeurs d'OpenStreetMap, sous licence ODbL",source:'https://www.openstreetmap.org/copyright'},
  places:{hossegor:{R:[['Makai',270,'','node/1'],['Le Napoli',276,'pizza;regional','node/2']],E:[['Prévent Surf Cool',1145,'surfing','node/3']],r:3000},teahupoo:{R:[['Snack',5400,'','way/4']],r:8000}},
  prix:{meta:{name:'Banque mondiale, WDI',url:'https://data.worldbank.org/indicator/PA.NUS.PRVT.PLI',license:'CC BY 4.0',consulted:'2026-11-20'},c:{France:[82.8,2025,'FR'],Suisse:[128.2,2025,'CH'],Indonésie:[30.7,2025,'ID'],Portugal:[64.9,2025,'PT']}}};
test('Préparer, « Coût sur place » et adresses : niveau des prix du pays sourcé, jauge au rang parmi les pays du guide, lieux OpenStreetMap sans note ni prix',()=>{
  const c={hello:['Bonjour'],food:['Plat'],grounded:true};
  const {cost,prep:html}=guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor'});
  /* France 82,8 : deux pays moins chers sur quatre (50 %), un plus cher (25 %). */
  /* 5 déc. : plus d’indice « % des États-Unis » ; le pays est situé parmi les pays du guide, en mots. */
  assert.match(cost,/<h3 class="gl-cost-k">Coût sur place<\/h3><div class="gl-cost-v"><p class="gl-cost-tier">Dans la moyenne<\/p>/);
  assert.doesNotMatch(cost,/États-Unis|= 100|83&nbsp;%/);
  /* Le curseur est au rang du pays, comme la phrase qui suit : « plus cher que 50 % » = curseur à 50 %. */
  assert.match(cost,/<i class="gl-pin" style="--p:50\.0%"><\/i>/);
  const low=guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',country:'Indonésie'}).cost;
  assert.match(low,/<i class="gl-pin" style="--p:25\.0%"><\/i>/);
  assert.match(low,/<span>Moins cher que<\/span> <b translate="no" data-no-i18n>75&nbsp;%<\/b>/);
  assert.match(cost,/<span>Plus cher que<\/span> <b translate="no" data-no-i18n>50&nbsp;%<\/b> <span>des pays du guide<\/span>/);
  assert.match(cost,/<p class="fx-note gl-pli-src">.*Rang parmi les pays du guide.*<span>France<\/span>.*href="https:\/\/data\.worldbank\.org\/indicator\/PA\.NUS\.PRVT\.PLI".*<span translate="no" data-no-i18n>2025<\/span>.*licence CC BY 4\.0, consultée le<\/span> <span translate="no" data-no-i18n>20\/11\/2026<\/span>/);
  assert.doesNotMatch(cost+html,/gl-src|gl-prices|Estimation indicative/);
  /* Lieux (dans « Adresses et réservations ») : par catégorie présente, nom hors traduction, étiquette connue, distance « à environ », lien OSM. */
  assert.match(html,/<b>Autour du spot<\/b><a href="https:\/\/www\.openstreetmap\.org\/copyright"[^>]*>Données OpenStreetMap<\/a>/);
  assert.match(html,/<p class="fx-note gl-around-sub">Dans un rayon de 3 km<\/p>/);
  assert.match(html,/<h4 class="fx-label gl-around-h">Pour manger<\/h4>/);
  assert.match(html,/<h4 class="fx-label gl-around-h">Écoles et clubs<\/h4>/);
  assert.doesNotMatch(html,/Location et boutiques/,'catégorie vide : rien');
  assert.match(html,/<a class="gl-place" href="https:\/\/www\.openstreetmap\.org\/node\/2" target="_blank" rel="noopener noreferrer">.*?<b translate="no" data-no-i18n>Le Napoli<\/b><small>Pizzas<\/small><small class="gl-place-d">à environ 300 m<\/small>/);
  assert.match(html,/<b translate="no" data-no-i18n>Prévent Surf Cool<\/b><small>Surf<\/small><small class="gl-place-d">à environ 1 km<\/small>/);
  assert.match(html,/Lieux : © les contributeurs d’OpenStreetMap, sous licence ODbL, extraction du<\/span> <span translate="no" data-no-i18n>20\/11\/2026<\/span>/);
  assert.doesNotMatch(html.replace(/<[^>]+>/g,' '),/\b(note|étoiles?|avis|horaires?)\b|\d\s?€.*Makai/i);
  const far=guideBlocks(c,undefined,{extras:EXTRAS,id:'teahupoo'}).prep;
  assert.match(far,/Dans un rayon de 8 km/); assert.match(far,/à environ 5,5 km/);
  /* Pays sans indice : ni jauge ni pourcentage ; spot sans entrée : pas de liste ; les tuiles restent des liens. */
  const noneB=guideBlocks(c,undefined,{extras:{...EXTRAS,prix:{...EXTRAS.prix,c:{Suisse:[128.2,2025,'CH']}}},id:'tikehau'});
  assert.equal(noneB.cost,'');
  assert.doesNotMatch(noneB.prep,/Autour du spot|gl-pin|des pays du guide/);
  assert.match(noneB.prep,/<b>Location<\/b>/);
  const empty=guideBlocks(c,undefined,{extras:{...EXTRAS,places:{...EXTRAS.places,whitehaven:{r:8000}}},id:'whitehaven'}).prep;
  assert.match(empty,/<b>Autour du spot<\/b>/); assert.match(empty,/Aucune adresse trouvée sur OpenStreetMap autour de ce spot/);
  assert.doesNotMatch(empty,/gl-places|Pour manger<\/h4>/);
  /* Chargement à l’ouverture d’une fiche, jamais au démarrage ; sources rangées dans « Sources et précisions ». */
  const g=text('spot-guide.js');
  assert.match(g,/if\(!window\.OCEAN_SPOT_EXTRAS\)loadExtras\(\)\.then\(\(\)=>\{if\(current===s\.id\)paintLive\(s,false\);\}\);/);
  assert.match(g,/const EXTRAS_URL='assets\/data\/spot-extras\.js\?v=[0-9a-f]{12}';/);
  assert.doesNotMatch(text('index.html'),/spot-extras\.js/,'jamais chargé au démarrage');
  assert.match(text('replis.js'),/'#guideCost \.gl-pli-src', '#guidePrep \.gl-osm-src'/);
});

test('build-spot-extras : « locations ou boutiques » triées (hors-sujet écarté, école reclassée, un lieu dans une seule catégorie)',()=>{
  const B=require('../scripts/build-spot-extras.cjs');
  const base={extracted:'2026-11-20',license:"Données © les contributeurs d'OpenStreetMap, sous licence ODbL",source:'https://www.openstreetmap.org/copyright',radiusM:3000};
  const L=(name,distM,osm,kind='location')=>({name,lat:1,lon:1,distM,kind,osm});
  const json={...base,spots:{a:{
    ecoles:[{name:'French Kiss Divers Sairee',lat:1,lon:1,distM:900,sports:['scuba_diving'],osm:'node/50'}],
    locations:[L('Spirit Surf School',400,'node/1'),L('Jet Landes Family',500,'node/2'),L('Cap Pêche loisirs',600,'node/3'),L("XCAT agence d'excursion en bateau",610,'node/4'),
      L('Skipcool - sorties en voilier',620,'node/5'),L('Surf Shop',300,'node/6','boutique'),L('Pickle - Skate & Bike',310,'node/7'),L('310 skate shop',320,'node/8','boutique'),
      L('Sail Fish Scuba',330,'node/9','boutique'),L('French Kiss Divers - Sairee',905,'node/51','boutique')]}}};
  const out=B.buildPlaces(json,{a:['surf']});
  const names=k=>(out.spots.a[k]||[]).map(x=>x[0]);
  assert.deepEqual(names('E').sort(),['French Kiss Divers Sairee','Spirit Surf School']);
  assert.deepEqual(names('L'),['Surf Shop','Pickle - Skate & Bike','Sail Fish Scuba']);
  assert.equal(out.spots.a.E.find(x=>x[0]==='Spirit Surf School')[2],'surfing');
  /* Un jet-ski n’est gardé que si le spot a ce sport. */
  assert.ok(names('L').every(n=>!/Jet|Pêche|excursion|voilier/.test(n)));
  const jet=B.buildPlaces({...base,spots:{a:{locations:[L('Jet Landes Family',500,'node/2')]}}},{a:['jetski']});
  assert.deepEqual((jet.spots.a.L||[]).map(x=>x[0]),['Jet Landes Family']);
  /* Le jeu de données livré : aucune activité hors-sujet ni école en location. */
  const kept=JSON.parse(text('data/spot-extras.json')).places;
  for(const [id,v] of Object.entries(kept))for(const x of v.L||[])assert.doesNotMatch(x[0],/Jet\b|Pêche|excursion|voilier|Catavoile|Lokavoile|School|École|Eskola/i,id+' : '+x[0]);
});

test('build-spot-extras : lieux valides seulement (lien OSM, distance, aucun champ de note ou de prix), pays sans valeur absents',()=>{
  const B=require('../scripts/build-spot-extras.cjs');
  const base={extracted:'2026-11-20',license:"Données © les contributeurs d'OpenStreetMap, sous licence ODbL",source:'https://www.openstreetmap.org/copyright',radiusM:3000};
  const out=B.buildPlaces({...base,spots:{a:{restaurants:[{name:'Ok',lat:1,lon:1,distM:500,osm:'node/9'},{name:'Noté',lat:1,lon:1,distM:200,osm:'node/8',rating:4.5},{name:'Cher',lat:1,lon:1,distM:200,osm:'node/7',price:'€€'},{name:'Sans lien',lat:1,lon:1,distM:100,osm:'http://x'},{name:'Loin',lat:1,lon:1,distM:'3 km',osm:'node/6'}],ecoles:[],locations:[]},vide:{restaurants:[],ecoles:[],locations:[]}}});
  assert.deepEqual(out.spots.a.R,[['Ok',500,'','node/9']]);
  assert.equal(out.spots.a.r,3000);
  assert.deepEqual(out.spots.vide,{r:3000},'spot sans lieu : gardé, rayon seul (la fiche dit « aucune adresse trouvée »)');
  assert.deepEqual(out.dropped.map(x=>x.why),['champ interdit : rating','champ interdit : price','référence OpenStreetMap invalide','distance invalide']);
  assert.throws(()=>B.buildPlaces({...base,license:'',spots:{}}),/ODbL/);
  const pr=B.buildPrices({source:{name:'WDI',url:'https://data.worldbank.org/x',license:'CC BY 4.0',consulted:'2026-11-20'},countries:{FR:{index:82.8,year:2025},XX:{index:'?',year:2025}}},{France:'FR','La Réunion':'RE',Bidon:'XX'});
  assert.deepEqual(pr.countries,{France:[82.8,2025,'FR']});
  assert.deepEqual(pr.dropped.map(x=>x.country),['Bidon']);
  assert.throws(()=>B.buildPrices({source:{url:'http://x',license:'a',consulted:'2026-11-20'},countries:{}},{}),/https/);
  /* Donnée du dépôt : 5 lieux au plus par catégorie, aucun champ interdit, liens OSM valides, indices numériques datés. */
  const d=JSON.parse(text('data/spot-extras.json'));
  for(const [id,p] of Object.entries(d.places))for(const k of ['R','E','L'])if(p[k]){
    assert.ok(p[k].length<=5,id+k);
    for(const x of p[k]){assert.equal(x.length,4);assert.match(x[3],/^(node|way|relation)\/\d+$/);assert.ok(Number.isFinite(x[1]));}
  }
  for(const [n,v] of Object.entries(d.prix.c)){assert.ok(Number.isFinite(v[0])&&v[0]>0,n);assert.ok(Number.isInteger(v[1]),n);}
  for(const n of ['La Réunion','Guadeloupe','Martinique']) assert.ok(!(n in d.prix.c),'pays sans valeur absent : '+n);
  assert.match(d.osm.license,/ODbL/);
});

/* 5 déc. 2026 : « Coût sur place » en vrai budget, dans la devise de la personne, sans aucune mention des États-Unis. */
test('Coût sur place : nuit par personne dans la devise de la personne, rang en mots parmi les pays du guide, jamais les États-Unis',()=>{
  const C=require('../currency-model.js');
  /* Devise : compte, sinon région de l’appareil, sinon euro ; devise hors table = euro. */
  assert.equal(C.pick({languages:['fr-FR']}),'EUR');
  assert.equal(C.pick({languages:['en-US']}),'USD');
  assert.equal(C.pick({languages:['en-GB']}),'GBP');
  assert.equal(C.pick({languages:['es-MX']}),'MXN');
  assert.equal(C.pick({languages:['es-AR']}),'EUR','peso argentin absent de la table BCE');
  assert.equal(C.pick({languages:['fr']}),'EUR','sans région : euro');
  assert.equal(C.pick({languages:['es-419','en-US']}),'USD','première étiquette avec une région');
  assert.equal(C.pick({}),'EUR');
  assert.equal(C.pick({preferred:'GBP',languages:['en-US']}),'GBP','la devise du compte passe avant l’appareil');
  assert.equal(C.pick({preferred:'XYZ',languages:['en-US']}),'USD');
  assert.equal(C.convert(20,'XYZ'),20,'devise inconnue : euros');
  assert.equal(C.convert(12,'EUR'),12);
  assert.equal(C.RATES_DATE,'2026-12-04');assert.equal(C.RATES.USD,1.0801);
  assert.match(C.format(12,'EUR','fr-FR'),/^12\s€$/);
  assert.match(C.format(13,'USD','en-US'),/^\$13$/);
  assert.ok(C.range({lo:12,hi:25},'JPY','ja-JP','en').text.includes(' to '));
  const est={type:'camping',label:'Camping',lo:12,hi:25,peakLo:16,peakHi:30,peak:[7,8]};
  const c={hello:['Bonjour'],food:['Plat'],grounded:true};
  const fr=guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',costEst:est,currency:undefined}).cost;
  const flat=fr.replace(/<[^>]+>/g,' ');
  assert.doesNotMatch(flat,/États-Unis|United States|Estados Unidos|= 100/);
  assert.match(fr,/<p class="gl-cost-n"><b class="fx-num" translate="no" data-no-i18n>12\s€ à 25\s€<\/b> <span>par nuit et par personne<\/span><\/p>/);
  assert.match(fr,/<span>Camping<\/span>, <span>hors haute saison<\/span>/);
  /* Relecture du 5 déc. 2026 : « Estimation » à côté du chiffre, haute saison sans montant (aucun relevé). */
  assert.match(fr,/<p class="gl-cost-est">Estimation, repas non compris<\/p>/);
  assert.match(fr,/<span>Plus cher en haute saison<\/span> <span translate="no" data-no-i18n>\(juillet et août\)<\/span>\. <span>Vérifie les prix avant de réserver\.<\/span>/);
  assert.doesNotMatch(fr,/16\s€ à 30\s€/,'aucun montant de haute saison calculé');
  assert.match(fr,/Estimation indicative : une nuit à petit prix près du spot, pour une personne.*Repas, transport et activités non compris\./);
  assert.doesNotMatch(fr,/convertis depuis l’euro/,'en euros, aucune conversion annoncée');
  /* Dollar : montants convertis, date des taux BCE dans la note. */
  const us=guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',costEst:est,currency:'USD',locale:'en-US',lang:'en'}).cost;
  assert.match(us,/<b class="fx-num" translate="no" data-no-i18n>\$13 to \$27<\/b>/);
  assert.match(us,/taux de référence de la Banque centrale européenne du<\/span> <span translate="no" data-no-i18n>December 4, 2026<\/span> \(<a href="https:\/\/www\.ecb\.europa\.eu\/[^"]+" target="_blank" rel="noopener noreferrer" translate="no" data-no-i18n>ecb\.europa\.eu<\/a>\)\./);
  /* Pourcentage à l’américaine en anglais (« 72% »), avec une espace insécable en français. */
  assert.match(guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',country:'Indonésie',lang:'en'}).cost,/<b translate="no" data-no-i18n>\d+%<\/b>/);
  assert.match(guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',country:'Indonésie'}).cost,/<b translate="no" data-no-i18n>\d+&nbsp;%<\/b>/);
  /* Pays sans relevé : la note dit « grande région du monde », pas « près du spot ». */
  const w=guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',costEst:{...est,ref:'world'}}).cost;
  assert.match(w,/moyenne de cette grande région du monde/);assert.doesNotMatch(w,/près du spot/);
  assert.doesNotMatch(us.replace(/<[^>]+>/g,' '),/États-Unis/);
  /* Devise hors table : euros. */
  const xx=guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',costEst:est,currency:'XYZ'}).cost;
  assert.match(xx,/12\s€ à 25\s€/);
  /* Rang en mots : Indonésie, la moins chère des quatre ; Suisse, la plus chère. */
  assert.match(guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',country:'Indonésie'}).cost,/<p class="gl-cost-tier">Plutôt bon marché<\/p>/);
  assert.match(guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',country:'Suisse'}).cost,/<p class="gl-cost-tier">Plutôt cher<\/p>/);
  /* Pays sans indice mais nuit estimée : le budget seul ; ni l’un ni l’autre : rien. */
  const only=guideBlocks(c,undefined,{extras:EXTRAS,id:'hossegor',country:'Tikehau',costEst:est}).cost;
  assert.match(only,/par nuit et par personne/);assert.doesNotMatch(only,/gl-pin|pays du guide/);
  /* Le code de la fiche et Poulpy ne parlent plus d’un indice « États-Unis = 100 ». */
  for(const f of ['spot-guide.js','poulpy-brain.js','poulpy-knowledge.js','poulpy-assistant.js'])assert.doesNotMatch(text(f),/des États-Unis<\/span>|États-Unis = 100 :/,f);
  assert.match(text('index.html'),/<script src="currency-model\.js[^"]*"><\/script>\s*<script src="spot-guide-model\.js/);
});
