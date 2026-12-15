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

/* Revue du 3 décembre : les photos de 1280 px, rognées au centre en portrait, étaient agrandies plus de deux fois sur un
   iPhone ×3 (et réduites à 1080 px dans l’app). Chaque destination du haut a maintenant son recadrage portrait, tiré de
   l’original de Commons : 1320 × 1980 et 880 × 1320, hors de assets/spots/ (l’app ne le réduit pas). */
/* Taille d’un JPEG (segment SOF) ; le JPEG est décodé environ quatre fois plus vite qu’un WebP de même poids, et c’est
   la photo que le démarrage attend. */
function jpeg(file) {
  const b = fs.readFileSync(path.join(root, file));
  assert.equal(b.readUInt16BE(0), 0xffd8, file + ' : JPEG');
  for (let i = 2; i < b.length;) {
    const m = b.readUInt16BE(i), len = b.readUInt16BE(i + 2);
    if (m >= 0xffc0 && m <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(m)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5), progressive: m === 0xffc2 };
    i += 2 + len;
  }
  throw new Error(file + ' : taille introuvable');
}
test('photo du haut sur téléphone : un recadrage portrait en haute définition pour chaque destination, jamais réduit par l’app', () => {
  const ids = new Set(ambient.flat().map(x => x[0]));
  for (const id of ids) {
    assert.deepEqual(jpeg(`assets/hero/${id}.jpg`), { w: 1320, h: 1980, progressive: false }, id + ' : ×3');
    assert.deepEqual(jpeg(`assets/hero/${id}-880.jpg`), { w: 880, h: 1320, progressive: false }, id + ' : ×2');
  }
  /* Aucun recadrage oublié dans le dossier (rien d’inutile dans l’app). */
  const files = fs.readdirSync(path.join(root, 'assets/hero'));
  assert.deepEqual(files.filter(f => !/\.jpg$/.test(f)), [], 'que des JPEG');
  assert.deepEqual(files.map(f => f.replace(/(-880)?\.jpg$/, '')).filter(id => !ids.has(id)), []);
  /* scripts/compress-mobile-images.py ne réduit que assets/spots/ : les recadrages gardent leur définition dans l’app. */
  assert.match(read('scripts/build-mobile.cjs'), /compress-mobile-images\.py'\),path\.join\(dest,'assets\/spots'\)/);
  /* Le recadrage vient de l’original (build-home-hero.py) : un point choisi pour chaque photo, sans agrandir. */
  const py = read('scripts/build-home-hero.py');
  for (const id of ids) assert.match(py, new RegExp(`'${id}': \\.\\d+`), id + ' : point de recadrage');
  assert.match(py, /MIN_H = 1980/);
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
  const HERO_SIZES=eval(feed.match(/const HERO_SIZES=(\[[^\]]+\]\.join\(' '\));/)[1]);
  for(const [y,mo,d,phone,native] of [[2026,11,3,true],[2027,0,14,false],[2027,6,31,true],[2026,11,3,false],[2026,11,3,false,true]]){
    const links=[];
    const el=()=>({classList:{c:new Set(),add(k){this.c.add(k);},remove(k){this.c.delete(k);},contains(k){return this.c.has(k);}},setAttribute(k,v){this[k]=v;}});
    class FakeDate extends Date{constructor(...a){super(...(a.length?a:[y,mo,d,9]));}}
    const context={
      Date:FakeDate,
      document:{documentElement:el(),getElementById:()=>null,createElement:()=>el(),head:{appendChild:l=>links.push(l)}},
      location:{protocol:native?'capacitor:':'https:'},performance:{now:()=>0},localStorage:{getItem:()=>null},
      setTimeout:()=>1,clearTimeout(){},addEventListener(){},
      matchMedia:q=>({matches:q==='(max-width:599px)'&&phone})
    };
    context.window=context;vm.createContext(context);vm.runInContext(bootSource,context);
    assert.equal(links.length,1);
    assert.equal(links[0].rel,'preload');assert.equal(links[0].as,'image');assert.equal(links[0].fetchpriority,'high');
    const list=ambient[mo],[id,src,w,hd,hw]=list[d%list.length];
    /* Téléphone : le recadrage portrait, même srcset et même sizes que la photo (home-feed.js) ; ordinateur sur le site :
       la photo et sa version grand écran (photo.hd), mêmes srcset et sizes que la photo (HERO_SIZES) ; app native : la
       photo seule (pas de dossier assets/spots/hd dans l’app). */
    if(phone){assert.equal(links[0].imagesrcset,`assets/hero/${id}-880.jpg 880w, assets/hero/${id}.jpg 1320w`,`${d}/${mo+1}`);assert.equal(links[0].imagesizes,'100vw');assert.equal(links[0].href,undefined);}
    else if(hd&&!native){assert.equal(links[0].imagesrcset,`${src} ${w}w, ${hd} ${hw}w`,`${d}/${mo+1}`);assert.equal(links[0].imagesizes,HERO_SIZES);assert.equal(links[0].href,undefined);}
    else{assert.equal(links[0].href,src,`${d}/${mo+1}`);assert.equal(links[0].imagesrcset,undefined);}
    /* Même rotation que l’accueil (HomeLayout.rotate) : la destination du jour en premier. */
    assert.equal(L.rotate(list,d)[0][0],id);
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
  assert.match(v2,/<picture><source media="\$\{HERO_MQ\}" \$\{i\?'data-srcset':'srcset'\}="\$\{esc\(heroSet\(s\.id\)\)\}" sizes="100vw"><img class="ac-slide-img"\$\{heroBig\(p,i\)\} \$\{i\?'data-src':'src'\}="\$\{esc\(p\.src\)\}" alt="" decoding="async"\$\{i\?'':' fetchpriority="high"'\}><\/picture>/);
  /* Les autres photos (entières), une à la fois : la suivante après la levée du rideau ou au premier geste sur la photo. */
  assert.match(feed,/if\(V2\)setTimeout\(heroLater,900\);\}\);/);
  assert.match(v2,/\['pointerdown','touchstart'\]\.forEach\(t=>track\.addEventListener\(t,heroLater,\{passive:true,once:true\}\)\);/);
  assert.match(feed,/const imgs=V2\?\[home\.querySelector\('\[data-ac-hero\] \.ac-slide-img'\),/);
  /* #home commence toujours par la place réservée du grand titre ; aucune couche d’ambiance statique. */
  const home=html.slice(html.indexOf('id="home"'));
  assert.equal(home.slice(home.indexOf('>')+1).match(/<(?!!--)[^>]+>/)[0],'<header class="as-large">');
  assert.doesNotMatch(html,/class="hf-ambient"/);
});
