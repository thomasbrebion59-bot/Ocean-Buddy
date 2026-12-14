/* Jauge de danger calculée (app.js, dangerGauge) : poids le plus fort parmi les lignes de danger, de 1 à 4,
   mots entiers sans accents ; le champ « danger » du catalogue n'est plus lu ; rien ne dit « sans danger ». */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/catalog.json'),'utf8'));
const byId=Object.fromEntries(catalog.map(s=>[s.id,s]));

const code=src=>src.replace(/\/\*[\s\S]*?\*\//g,'');
function functionSource(start,end){const i=app.indexOf(start);assert.ok(i>=0,start);const j=app.indexOf(end,i);assert.ok(j>i,end);return app.slice(i,j);}
function load(){
 const ctx={window:{}};
 vm.runInNewContext(functionSource('var DANGER_GAUGE','function spotCard')+';this.gauge=dangerGauge;',ctx);
 return ctx;
}
const {gauge,window:win}=load();
const line=(text,emoji='⚠️')=>({dangers:[[emoji,text]]});
const n=text=>gauge(line(text)).n;

test('dangerGauge est exposée sur window, pour le rail « débuter » de l’accueil',()=>{
 assert.equal(typeof win.dangerGauge,'function');
 assert.deepEqual({...win.dangerGauge(byId.tayrona)},{n:4,basis:'catalogue'});
});

test('valeurs attendues : tayrona et havelock à 4, jervisbay, kata, tikehau et hossegor à 3 ou plus',()=>{
 assert.equal(gauge(byId.tayrona).n,4);assert.equal(gauge(byId.havelock).n,4);
 for(const id of ['jervisbay','kata','tikehau','hossegor'])assert.ok(gauge(byId[id]).n>=3,id+' : '+gauge(byId[id]).n);
});

test('aucune ligne : null (« non évalué »), jamais 0',()=>{
 for(const s of [{},{dangers:[]},{dangers:[],carnet:{dangers:[]}},{dangers:[['⚠️','  ']]},null])assert.equal(gauge(s).n,null,JSON.stringify(s));
 assert.equal(gauge({dangers:[]}).basis,'catalogue');
 for(const s of catalog){
  const g=gauge(s),has=(s.dangers||[]).some(d=>String(d[1]||'').trim())||(s.carnet?.dangers||[]).some(d=>String(d[1]||'').trim());
  if(has)assert.ok([1,2,3,4].includes(g.n),s.id+' : '+g.n);else assert.equal(g.n,null,s.id);
 }
});

test('barème : mots entiers, sans accents ni casse',()=>{
 assert.equal(n('Requins signalés.'),4);assert.equal(n('NOYADES chaque été'),4);assert.equal(n('Méduses-boîtes en saison'),4);
 assert.equal(n('Irukandji possibles'),4);assert.equal(n('Baignade interdite au pied de la falaise'),4);
 assert.equal(n('Courants très dangereux'),4);assert.equal(n('Accidents mortels déjà survenus'),4);
 assert.equal(n('BAÏNES à marée descendante'),3);assert.equal(n('Courants forts dans la passe'),3);assert.equal(n('Courant de passe'),3);
 assert.equal(n('Récif tranchant à marée basse'),3);assert.equal(n('Récif à fleur d’eau'),3);assert.equal(n('Secours éloignés'),3);
 assert.equal(n('Spot isolé'),3);assert.equal(n('Typhons possibles'),3);assert.equal(n('Grotte : jamais sans guide'),3);
 assert.equal(n('Shorebreak puissant'),3);assert.equal(n('Piège de marée sous la falaise'),3);
 assert.equal(n('Courant le long de la digue'),2);assert.equal(n('Houle du large'),2);assert.equal(n('Vent fort l’après-midi'),2);
 assert.equal(n('Roches glissantes'),2);assert.equal(n('Chutes de pierres'),2);assert.equal(n('Jet-skis en été'),2);
 assert.equal(n('Méduses certains étés'),2);assert.equal(n('Trafic de bateaux'),2);
 assert.equal(n('Affluence en août'),1);assert.equal(n('Soleil fort'),1);assert.equal(n('Moustiques le soir'),1);
 /* le maximum des lignes l'emporte */
 assert.equal(gauge({dangers:[['☀️','Soleil fort'],['🦈','Requins de récif']]}).n,4);
});

test('requin-baleine et requin-pèlerin ne comptent pas comme des requins dangereux',()=>{
 assert.equal(n('Requins-baleines de juin à septembre : garder ses distances.'),1);
 assert.equal(n('Approche des requins-baleines réglementée : suis l’opérateur à la lettre.'),1);
 assert.equal(n('Un requin baleine passe parfois au large'),1);assert.equal(n('Requins-pèlerins au printemps'),1);assert.equal(n('Requin pèlerin possible'),1);
 /* les autres requins comptent toujours, même dans la même phrase */
 assert.equal(n('Requins signalés au large.'),4);assert.equal(n('Requins-tigres'),4);assert.equal(n('Requins blancs fréquents'),4);
 assert.equal(n('Requins-baleines en été, requins de récif toute l’année'),4);
 /* le reste de la phrase garde son poids */
 assert.equal(n('Requins-baleines : reste loin des bateaux en mouvement'),2);
 /* fiches du catalogue : aucune ligne qui ne parle que de requins-baleines ou de requins-pèlerins ne vaut 4 sur 4
    (Isla Mujeres et Arta Plage y étaient pour une consigne d’approche) */
 let vues=0;
 for(const s of catalog)for(const l of s.dangers||[]){
  const t=String(Array.isArray(l)?l[1]:l);
  if(!/requins?[- ](?:baleines?|p[eè]lerins?)/i.test(t)||/requins?(?![- ](?:baleines?|p[eè]lerins?))/i.test(t.replace(/requins?[- ](?:baleines?|p[eè]lerins?)/gi,'')))continue;
  vues++;assert.ok(gauge({dangers:[l]}).n<4,s.id+' : '+t);
 }
 assert.ok(vues>=3,'lignes du catalogue vérifiées : '+vues);
});

test('« approche » ne compte pas comme « roche », ni « isolement » comme « isolé »',()=>{
 assert.equal(n('Approche par la plage seulement'),1);
 assert.equal(n('Rapprochez-vous du poste de secours'),1);
 assert.equal(n('Rochers à l’entrée'),2);
});

test('le champ « danger » du catalogue n’est plus lu par la jauge ni par la carte',()=>{
 const base=line('Soleil fort');
 assert.equal(gauge({...base,danger:4}).n,gauge({...base,danger:0}).n);
 assert.doesNotMatch(code(functionSource('var DANGER_GAUGE','function spotCard')),/\.danger\b(?!s)/);
 assert.doesNotMatch(code(functionSource('function spotCard(s){','let currentFilter')),/\bs\.danger\b(?!s)/);
});

test('fiche sans danger au catalogue : la jauge lit le carnet et le dit (basis « carnet »)',()=>{
 const s={dangers:[],carnet:{tip:'x',dangers:[['🌀','Les baïnes créent des courants qui t’entraînent vers le large.']],status:'non vérifié'}};
 assert.deepEqual({...gauge(s)},{n:3,basis:'carnet'});
 /* le catalogue l'emporte quand il a ses propres lignes */
 assert.deepEqual({...gauge({...s,dangers:[['☀️','Soleil fort']]})},{n:1,basis:'catalogue'});
});

test('carte de spot : role="img", aria-label et title disent qu’il s’agit d’une estimation',()=>{
 const card=functionSource('function spotCard(s){','let currentFilter');
 assert.match(card,/class="danger-dots" role="img" aria-label="\$\{dangerLabel\}"/);
 assert.match(card,/`Danger estimé : \$\{gauge\.n\} sur 4, estimation Ocean Buddy`/);
 assert.match(card,/`Danger estimé : \$\{gauge\.n\} sur 4, estimation Ocean Buddy, carnet non vérifié`/);
 assert.match(card,/'Danger : estimation Ocean Buddy'/);
 assert.match(card,/'Danger non évalué'/);
 assert.doesNotMatch(code(card),/sans danger/i);
});

test('carnet : étiquette « Carnet Ocean Buddy, non vérifié » (fiche v2 : sans point médian) sur le conseil et les dangers repris',()=>{
 const ctx={};vm.runInNewContext(functionSource('function carnetTag','function openSpot')+';this.tag=carnetTag;',ctx);
 assert.match(ctx.tag('dTipCarnet'),/^<small class="carnet-unverified" id="dTipCarnet"[^>]*>Carnet Ocean Buddy, non vérifié<\/small>$/);
 assert.doesNotMatch(ctx.tag(),/ id=/);
 assert.doesNotMatch(ctx.tag(),/#[0-9a-f]{3,6}\b|rgb\(/i,'couleur codée en dur');
 const open=functionSource('function openSpot','function renderSpotSource');
 assert.match(open,/s\.carnet\.tip/);assert.match(open,/carnetTag\(\)\+carnetDangers\.map\(dangerRow\)/);
});

test('rail « Pour débuter en douceur » : aucun spot débutant à 3 points ou plus',()=>{
 /* Les catégories de spots ont une seule définition (spot-collections.js), lue par l’accueil et par Explorer. */
 const M=require(path.join(root,'spot-collections.js'));
 assert.match(fs.readFileSync(path.join(root,'home-feed.js'),'utf8'),/const COLLECTIONS=COLM\?COLM\.LIST\.map/);
 const def=M.byId('debut');assert.ok(def);
 const debut={test:s=>def.test(s,{lat:()=>0,danger:x=>gauge(x).n})};
 const picked=catalog.filter(s=>debut.test(s));
 assert.ok(picked.length>=3,'rail vide : '+picked.length);
 assert.deepEqual(picked.filter(s=>gauge(s).n>=3).map(s=>s.id),[]);
 for(const id of ['tayrona','havelock','jervisbay'])assert.equal(picked.some(s=>s.id===id),false,id);
});

/* 21 nov. 2026 : plusieurs des vagues les plus dangereuses du monde étaient à 1 ou 2 sur 4, leurs phrases de danger
   (« Récif affleurant », « Vague extrêmement lourde », « Vagues XXL réservées au tow-in ») ne contenant aucun mot de la
   liste. La jauge reste calculée sur les lignes de danger (décision du 20 oct.), avec les mots qui manquaient. */
test('vagues de gros et récifs peu profonds : jamais sous 3 sur 4',()=>{
 for(const id of ['teahupoo','pipeline','supertubos','padang','cloud9','hookipa','keramas'])assert.ok(gauge(byId[id]).n>=3,id+' : '+gauge(byId[id]).n);
 for(const id of ['nazare','jaws'])assert.equal(gauge(byId[id]).n,4,id);
 assert.equal(n('Vague extrêmement lourde.'),3);
 assert.equal(n('Récif affleurant.'),3);
 assert.equal(n('Vagues XXL réservées au tow-in.'),4);
 assert.equal(n('Courants très forts près des passes.'),3);
 assert.equal(n('Aucun secours sur place.'),4);
 /* ce qui n'est pas un danger sérieux ne monte pas */
 assert.equal(n('Soleil intense, hydrate-toi.'),1);
 assert.equal(n('Foule.'),1);
});
