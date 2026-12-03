/* Photo du haut de l’accueil (accueil v17, 3 décembre 2026) : l’élément LCP. Pour chaque mois, cinq destinations en
   saison, à l’eau chaude, avec une vraie photo (scripts/build-home-ambient.py) ; le script de démarrage de index.html
   précharge celle du jour (jour du mois modulo 5), home-feed.js pose la même adresse sur la première photo du haut. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html');
const head=html.slice(0,html.indexOf('</head>'));
const bootSource=[...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('OceanBoot'));
const feed=read('home-feed.js');
const ambient=JSON.parse(bootSource.match(/\/\*ambient\*\/(.*?)\/\*\/ambient\*\//)[1].replace(/'/g,'"'));
const moisSrc=read('assets/data/home-mois.js');
const MOIS=JSON.parse(moisSrc.slice(moisSrc.indexOf('window.OB_HOME_MOIS=')+20).trim().replace(/;$/,''));
const L=require('../home-layout-model.js');
const catalog=JSON.parse(read('data/catalog.json'));
const spots=Object.fromEntries(catalog.map(s=>[s.id,s]));
const pc=read('photo-catalog.js'),PH=JSON.parse(pc.slice(pc.indexOf('window.SPOT_PHOTOS = ')+21).split(';\nwindow.')[0].trim().replace(/;$/,''));
const seasons=JSON.parse(read('data/seasons.json'));
const climate=JSON.parse(read('data/climate.json')).spots;

test('douze mois, cinq destinations chacun : la même liste dans index.html et dans assets/data/home-mois.js',()=>{
  assert.equal(ambient.length,12);
  assert.equal(MOIS.months.length,12);
  ambient.forEach((list,m)=>{
    assert.equal(list.length,5,'mois '+(m+1));
    assert.deepEqual(list.map(x=>x[0]),MOIS.months[m].hero.map(h=>h.id),'mois '+(m+1));
  });
  /* index.html charge les données avant home-feed.js. */
  const at=s=>html.indexOf(s);
  assert.ok(at('src="assets/data/home-mois.js')>0&&at('src="assets/data/home-mois.js')<at('src="home-feed.js'));
});

test('chaque photo du haut est une vraie photo du spot (celle de photo() : SPOT_PHOTOS d’abord), jamais une illustration',()=>{
  for(const list of ambient)for(const [id,src] of list){
    const p=PH[id]||spots[id].photo;
    assert.ok(p&&!p.ai&&!/-ia\./.test(p.src),id);
    assert.equal(src,p.src,id+' : même adresse que photo().src dans home-feed.js');
    assert.ok(fs.existsSync(path.join(root,src)),src);
    assert.ok((p.width||0)>=1200,id+' : photo en haute définition');
  }
});

test('destinations du mois : en saison ce mois-là, eau d’au moins 21 °C (normales NOAA), un seul spot par pays ; nombres tirés des données',()=>{
  MOIS.months.forEach((mo,m)=>{
    const countries=mo.hero.map(h=>spots[h.id].country);
    assert.equal(new Set(countries).size,countries.length,'un par pays, mois '+(m+1));
    for(const h of mo.hero){
      assert.ok(seasons[h.id].includes(m),h.id+' en saison au mois '+(m+1));
      assert.deepEqual(h.season,seasons[h.id]);
      assert.equal(h.sea,Math.round(climate[h.id].sea[m]),h.id);
      assert.ok(h.sea>=21,h.id+' : eau '+h.sea);
    }
  });
});

test('le démarrage précharge la photo du jour (priorité haute) et attend toujours « shell » et « feed »',()=>{
  for(const [y,mo,d] of [[2026,11,3],[2027,0,14],[2027,6,31]]){
    const links=[];
    const el=()=>({classList:{add(){},remove(){},contains(){return false;}},setAttribute(k,v){this[k]=v;}});
    class FakeDate extends Date{constructor(...a){super(...(a.length?a:[y,mo,d,9]));}}
    const context={
      Date:FakeDate,
      document:{documentElement:el(),getElementById:()=>null,createElement:()=>el(),head:{appendChild:l=>links.push(l)}},
      location:{protocol:'https:'},performance:{now:()=>0},localStorage:{getItem:()=>null},
      setTimeout:()=>1,clearTimeout(){},addEventListener(){}
    };
    context.window=context;vm.createContext(context);vm.runInContext(bootSource,context);
    assert.equal(links.length,1);
    assert.equal(links[0].rel,'preload');assert.equal(links[0].as,'image');assert.equal(links[0].fetchpriority,'high');
    const list=ambient[mo];
    assert.equal(links[0].href,list[d%list.length][1],`${d}/${mo+1}`);
    /* Même rotation que l’accueil (HomeLayout.rotate) : la destination du jour en premier. */
    assert.equal(L.rotate(list,d)[0][1],links[0].href);
    assert.deepEqual({...context.OceanBoot.steps},{shell:false,feed:false});
  }
  assert.match(bootSource,/B\.wait\('shell'\);B\.wait\('feed'\);/);
  /* Sans document.head (navigateur très ancien, test) : le démarrage continue. */
  const ctx={document:{documentElement:{classList:{add(){},remove(){}}},getElementById:()=>null},location:{protocol:'https:'},performance:{now:()=>0},localStorage:{getItem:()=>null},setTimeout:()=>1,clearTimeout(){},addEventListener(){}};
  ctx.window=ctx;vm.createContext(ctx);assert.doesNotThrow(()=>vm.runInContext(bootSource,ctx));
});

test('home-feed.js : la première photo du haut est celle du démarrage, en priorité haute, sans chargement différé, attendue avant la levée',()=>{
  const v2=feed.slice(feed.indexOf('/* ================= Accueil v2'),feed.indexOf('/* ================= Fin de l’accueil v2'));
  assert.match(v2,/const day=Layout\?\.rotate\?Layout\.rotate\(list,now\.getDate\(\)\):list;/);
  assert.match(v2,/<img class="ac-slide-img" \$\{i\?'data-src':'src'\}="\$\{esc\(p\.src\)\}" alt="" decoding="async"\$\{i\?'':' fetchpriority="high"'\}>/);
  /* Les quatre autres photos (entières) : demandées après la levée du rideau, ou au premier geste sur la photo. */
  assert.match(feed,/if\(V2\)setTimeout\(heroLater,900\);\}\);/);
  assert.match(v2,/\['pointerdown','touchstart'\]\.forEach\(t=>track\.addEventListener\(t,heroLater,\{passive:true,once:true\}\)\);/);
  assert.match(feed,/const imgs=V2\?\[home\.querySelector\('\[data-ac-hero\] \.ac-slide-img'\),/);
  /* #home commence toujours par la place réservée du grand titre ; aucune couche d’ambiance statique. */
  const home=html.slice(html.indexOf('id="home"'));
  assert.equal(home.slice(home.indexOf('>')+1).match(/<(?!!--)[^>]+>/)[0],'<header class="as-large">');
  assert.doesNotMatch(html,/class="hf-ambient"/);
});
