/* Découverte des cultures : modèle PUR (aucun accès au DOM, au réseau ni au stockage).
   Partagé par cultures.js (chargé après la levée du rideau), scripts/build-cultures.cjs et les tests.
   - Schéma des fiches culturelles (validateEntry) : faits sourcés écrits dans data/cultures-src/*.json.
   - Tampons du passeport (readState, stamp) : un tampon par pays découvert (page ouverte ou mot du jour réussi).
   - Le mot du jour (quiz, answer) : un mot local, trois pays, un seul juste ; même mot pour tout le monde ce jour-là.
   - Recherche (matchCountry) et prochaine escale (nextCountry). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CulturesModel=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const LANGS=['fr','en','es'];
  const STORE='oceanbuddy_cultures_v1';
  /* Longueurs maximales (caractères) : au-delà, la carte déborde sur un téléphone. */
  const LIMITS={seaTitle:40,seaText:170,feteTitle:44,feteText:150,when:60,word:40,thanksLang:40,label:90,
    baseLang:160,gloss:90,foodName:48,foodText:170,respect:180};

  /* ---------- outils ---------- */
  const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
  const str=v=>typeof v==='string'&&v.trim().length>0;
  const pad=n=>(n<10?'0':'')+n;
  function dayKey(d){d=d instanceof Date?d:new Date(d);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
  /* Numéro du jour local (heure de l’appareil), stable de minuit à minuit. */
  function dayNumber(d){d=d instanceof Date?d:new Date(d);return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5);}
  function prevKey(key){const [y,m,dd]=String(key).split('-').map(Number);return dayKey(new Date(y,m-1,dd-1,12));}
  /* Tirage déterministe (Park-Miller) : même ordre pour une même graine. */
  function rng(seed){let s=Math.abs(Math.floor(seed))%2147483647||7;return ()=>{s=s*16807%2147483647;return s/2147483647;};}
  function shuffle(list,seed){const r=rng(seed);return list.map(x=>({x,k:r()})).sort((a,b)=>a.k-b.k).map(o=>o.x);}
  /* Comparaison souple : accents, casse, ponctuation et apostrophes ignorés. */
  const norm=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[’'ʻʼ`´]/g,'').replace(/[^a-z0-9]+/g,' ').trim();

  /* ---------- schéma d’une fiche (data/cultures-src) ---------- */
  const HTTPS=u=>{if(typeof u!=='string'||!/^https:\/\//.test(u))return false;try{const x=new URL(u);return x.protocol==='https:'&&!!x.hostname&&x.hostname.includes('.');}catch(_){return false;}};
  /* Écriture latine seulement (lettres latines avec accents, apostrophes, espaces, tirets, ponctuation simple). */
  const LATIN=/^[\p{Script=Latin}\p{M}\s’'ʻʼ`´.,!?¡¿\-/()]+$/u;
  /* Règle du fondateur : pas de tiret cadratin ni de flèche décorative dans les textes. */
  const FORBIDDEN=/[—→←↗↘⟶➜➔]/;
  const DATE=/^\d{4}-\d\d-\d\d$/;
  function checkText(errs,where,v,max){
    if(!str(v)){errs.push(`${where} : texte manquant`);return;}
    if(v!==v.trim())errs.push(`${where} : espaces au début ou à la fin`);
    if(v.length>max)errs.push(`${where} : ${v.length} caractères (maximum ${max})`);
    if(FORBIDDEN.test(v))errs.push(`${where} : tiret cadratin ou flèche interdits`);
    if(/<[a-z/]/i.test(v))errs.push(`${where} : balise HTML interdite`);
  }
  function checkI18n(errs,where,v,max){
    if(!isObj(v)){errs.push(`${where} : objet {fr, en, es} attendu`);return;}
    for(const k of Object.keys(v))if(!LANGS.includes(k))errs.push(`${where} : langue inconnue « ${k} »`);
    for(const l of LANGS)checkText(errs,`${where}.${l}`,v[l],max);
  }
  function checkSource(errs,where,v){
    if(!isObj(v)){errs.push(`${where} : source manquante ({label, url})`);return;}
    for(const k of Object.keys(v))if(!['label','url'].includes(k))errs.push(`${where} : champ inconnu « ${k} »`);
    checkText(errs,where+'.label',v.label,LIMITS.label);
    if(!HTTPS(v.url))errs.push(`${where}.url : adresse https:// valide attendue (reçu ${JSON.stringify(v.url)})`);
  }
  function only(errs,where,v,keys){for(const k of Object.keys(v))if(!keys.includes(k))errs.push(`${where} : champ inconnu « ${k} »`);}
  /* Renvoie la liste des erreurs (vide si la fiche est valide). */
  function validateEntry(name,e){
    const errs=[],at=k=>`${name} › ${k}`;
    if(!isObj(e))return [`${name} : objet attendu`];
    only(errs,name,e,['sea','fete','thanks','base','reviewed','manques']);
    if(!e.sea&&!e.fete&&!e.thanks&&!e.base)errs.push(`${name} : aucun champ (sea, fete, thanks ou base)`);
    if(e.sea!==undefined){
      if(!isObj(e.sea))errs.push(at('sea')+' : objet attendu');
      else{only(errs,at('sea'),e.sea,['title','text','source']);checkI18n(errs,at('sea.title'),e.sea.title,LIMITS.seaTitle);checkI18n(errs,at('sea.text'),e.sea.text,LIMITS.seaText);checkSource(errs,at('sea.source'),e.sea.source);}
    }
    if(e.fete!==undefined){
      if(!isObj(e.fete))errs.push(at('fete')+' : objet attendu');
      else{only(errs,at('fete'),e.fete,['title','when','text','source']);checkI18n(errs,at('fete.title'),e.fete.title,LIMITS.feteTitle);checkI18n(errs,at('fete.when'),e.fete.when,LIMITS.when);checkI18n(errs,at('fete.text'),e.fete.text,LIMITS.feteText);checkSource(errs,at('fete.source'),e.fete.source);}
    }
    if(e.thanks!==undefined){
      if(!isObj(e.thanks))errs.push(at('thanks')+' : objet attendu');
      else{
        only(errs,at('thanks'),e.thanks,['word','lang','source']);
        checkText(errs,at('thanks.word'),e.thanks.word,LIMITS.word);
        if(str(e.thanks.word)&&!LATIN.test(e.thanks.word))errs.push(`${at('thanks.word')} : écriture latine attendue (translittération), reçu « ${e.thanks.word} »`);
        checkI18n(errs,at('thanks.lang'),e.thanks.lang,LIMITS.thanksLang);checkSource(errs,at('thanks.source'),e.thanks.source);
      }
    }
    if(e.base!==undefined){
      const b=e.base;
      if(!isObj(b))errs.push(at('base')+' : objet attendu');
      else{
        only(errs,at('base'),b,['lang','hello','food','respect','source']);
        if(!b.lang&&!b.hello&&!b.food&&!b.respect)errs.push(at('base')+' : vide');
        if(b.lang!==undefined)checkI18n(errs,at('base.lang'),b.lang,LIMITS.baseLang);
        if(b.hello!==undefined){
          if(!isObj(b.hello))errs.push(at('base.hello')+' : objet {word, gloss} attendu');
          else{only(errs,at('base.hello'),b.hello,['word','gloss']);checkText(errs,at('base.hello.word'),b.hello.word,LIMITS.word);
            if(str(b.hello.word)&&!LATIN.test(b.hello.word))errs.push(`${at('base.hello.word')} : écriture latine attendue, reçu « ${b.hello.word} »`);
            checkI18n(errs,at('base.hello.gloss'),b.hello.gloss,LIMITS.gloss);}
        }
        if(b.food!==undefined){
          if(!isObj(b.food))errs.push(at('base.food')+' : objet {name, text} attendu');
          else{only(errs,at('base.food'),b.food,['name','text']);checkI18n(errs,at('base.food.name'),b.food.name,LIMITS.foodName);checkI18n(errs,at('base.food.text'),b.food.text,LIMITS.foodText);}
        }
        if(b.respect!==undefined)checkI18n(errs,at('base.respect'),b.respect,LIMITS.respect);
        checkSource(errs,at('base.source'),b.source);
      }
    }
    if(!DATE.test(String(e.reviewed||''))||isNaN(new Date(e.reviewed+'T12:00:00')))errs.push(`${at('reviewed')} : date AAAA-MM-JJ attendue (reçu ${JSON.stringify(e.reviewed)})`);
    if(e.manques!==undefined&&!Array.isArray(e.manques)&&!isObj(e.manques)&&typeof e.manques!=='string')errs.push(at('manques')+' : liste attendue');
    return errs;
  }

  /* ---------- tampons du passeport (localStorage oceanbuddy_cultures_v1) ---------- */
  function emptyState(){return {v:1,stamps:{},quiz:null,run:0,best:0,last:null};}
  function readState(raw){
    const s=emptyState();let d=null;
    try{d=typeof raw==='string'?JSON.parse(raw):raw;}catch(_){return s;}
    if(!isObj(d))return s;
    if(isObj(d.stamps))for(const [k,v] of Object.entries(d.stamps))if(str(k)&&typeof v==='string'&&DATE.test(v))s.stamps[k]=v;
    if(isObj(d.quiz)&&DATE.test(String(d.quiz.d))&&str(d.quiz.c)&&str(d.quiz.a))s.quiz={d:d.quiz.d,c:d.quiz.c,a:d.quiz.a,w:typeof d.quiz.w==='string'?d.quiz.w:'',k:d.quiz.k==='thanks'?'thanks':'hello',ok:!!d.quiz.ok};
    s.run=Math.max(0,Math.floor(+d.run||0));s.best=Math.max(s.run,Math.floor(+d.best||0));
    s.last=DATE.test(String(d.last))?d.last:null;
    return s;
  }
  const writeState=s=>JSON.stringify(s);
  /* Tampon (première découverte seulement : la date ne change plus ensuite). */
  function stamp(state,country,day){
    const s=readState(state);if(!str(country))return {state:s,isNew:false};
    if(s.stamps[country])return {state:s,isNew:false};
    s.stamps={...s.stamps,[country]:dayKey(day)};
    return {state:s,isNew:true};
  }
  const stamped=(state,country)=>!!(state&&state.stamps&&state.stamps[country]);
  function count(state,names){const set=state&&state.stamps||{};return (names||Object.keys(set)).filter(n=>set[n]).length;}
  /* Tampons du plus récent au plus ancien (puis par nom). */
  function recent(state,n){return Object.entries(state&&state.stamps||{}).sort((a,b)=>b[1].localeCompare(a[1])||a[0].localeCompare(b[0],'fr')).slice(0,n??Infinity).map(([c,d])=>({country:c,date:d}));}

  /* ---------- le mot du jour ---------- */
  /* Mots que tout le monde connaît déjà : jamais proposés comme mot du jour. */
  const EASY=new Set(['bonjour','salut','merci','hello','hi','hey','thank you','thanks','hola','gracias']);
  /* Mots vides des noms de langues (fr, en, es) : seuls les noms de langues comparent deux pays. */
  const STOP=new Set('langue langues regionale regionales locale locales officielle officielles dialectal dialecte dialectes et autres beaucoup aussi tres sont les des du de la le ses language languages regional local official dialect dialects and other others also the lengua lenguas oficial oficiales y otras otros el los las del'.split(' '));
  const langTokens=s=>new Set(norm(s).split(' ').filter(w=>w.length>2&&!STOP.has(w)));
  /* Mots jouables : « bonjour » du carnet et « merci » des fiches culturelles, un seul pays par mot. */
  function quizItems(countries){
    const names=Object.keys(countries||{}).sort((a,b)=>a.localeCompare(b,'fr')),seen=new Set(),out=[];
    for(const name of names){
      const c=countries[name]||{};
      const add=(kind,word)=>{const w=norm(word);if(!w||EASY.has(w)||seen.has(kind+':'+w))return;seen.add(kind+':'+w);out.push({country:name,kind,word});};
      if(Array.isArray(c.hello)&&str(c.hello[0]))add('hello',c.hello[0]);
      if(c.thanks&&str(c.thanks.word))add('thanks',c.thanks.word);
    }
    return out;
  }
  function wordsOf(c){const w=[];if(Array.isArray(c?.hello)&&c.hello[0])w.push(norm(c.hello[0]));if(c?.thanks?.word)w.push(norm(c.thanks.word));return w;}
  function tokensOf(c){const t=langTokens(c?.langs||'');for(const x of langTokens(c?.thanks?.lang||''))t.add(x);return t;}
  /* Deux pays « se ressemblent » s’ils partagent une langue ou un mot : jamais ensemble dans les choix. */
  function close(a,b,word){
    const wb=wordsOf(b),w=norm(word);
    if(w&&wb.includes(w))return true;
    if(wordsOf(a).some(x=>wb.includes(x)))return true;
    const ta=tokensOf(a),tb=tokensOf(b);for(const x of ta)if(tb.has(x))return true;
    return false;
  }
  /* Question du jour : chaque mot revient une fois par cycle, dans un ordre fixe ; les deux autres choix sont des pays
     dont on connaît les langues et qui ne parlent pas celle du mot. Renvoie null s’il n’y a pas assez de pays. */
  function quiz(countries,day){
    const items=quizItems(countries);if(!items.length)return null;
    const order=shuffle(items,982451653),n=dayNumber(day);
    const it=order[((n%order.length)+order.length)%order.length],answer=countries[it.country];
    const known=name=>str(countries[name]?.langs)||str(countries[name]?.thanks?.lang);
    const pool=shuffle(Object.keys(countries).filter(name=>name!==it.country&&known(name)&&!close(answer,countries[name],it.word)).sort((a,b)=>a.localeCompare(b,'fr')),n*7+3);
    const others=[];
    for(const name of pool){if(others.length===2)break;if(others.every(o=>!close(countries[o],countries[name],'')))others.push(name);}
    if(others.length<2)return null;
    return {day:dayKey(day),country:it.country,kind:it.kind,word:it.word,choices:shuffle([it.country,...others],n*13+5)};
  }
  /* Réponse : une seule par jour ; un bon choix donne le tampon du pays et prolonge la série de bonnes réponses. */
  function answer(state,q,choice,day){
    const s=readState(state),today=dayKey(day);
    if(!q||s.quiz&&s.quiz.d===today)return {state:s,ok:s.quiz?s.quiz.ok:false,isNew:false,already:true};
    const ok=choice===q.country;
    s.quiz={d:today,c:q.country,a:String(choice||''),w:q.word,k:q.kind,ok};
    let isNew=false;
    if(ok){
      s.run=s.last===prevKey(today)?s.run+1:1;s.best=Math.max(s.best,s.run);s.last=today;
      const r=stamp(s,q.country,day);s.stamps=r.state.stamps;isNew=r.isNew;
    }else s.run=0;
    return {state:s,ok,isNew,already:false};
  }
  /* Réponse déjà donnée aujourd’hui (pour réafficher le résultat). */
  const answered=(state,day)=>state&&state.quiz&&state.quiz.d===dayKey(day)?state.quiz:null;
  /* Série en cours : remise à zéro si la dernière bonne réponse date d’avant-hier. */
  function streak(state,day){const t=dayKey(day);return state&&(state.last===t||state.last===prevKey(t))?state.run:0;}

  /* ---------- recherche et prochaine escale ---------- */
  /* labels : {pays: [nom fr, nom en, nom es]} ; renvoie le pays si la recherche le nomme (ou en est le début, 4 lettres au moins). */
  function matchCountry(query,labels){
    const q=norm(query);if(q.length<3)return null;
    const exact=[],start=[];
    for(const [key,list] of Object.entries(labels||{})){
      const ns=[key,...(list||[])].map(norm).filter(Boolean);
      if(ns.includes(q))exact.push(key);
      else if(q.length>=4&&ns.some(x=>x.startsWith(q)))start.push(key);
    }
    if(exact.length===1)return exact[0];
    if(!exact.length&&start.length===1)return start[0];
    return null;
  }
  /* Prochaine escale : un pays pas encore tamponné, tiré au sort pour la journée (sinon un autre pays). */
  function nextCountry(names,state,current,day){
    const list=(names||[]).filter(n=>n!==current).sort((a,b)=>a.localeCompare(b,'fr'));if(!list.length)return null;
    const order=shuffle(list,dayNumber(day)*31+norm(current).length);
    return order.find(n=>!stamped(state,n))||order[0];
  }

  /* ---------- guide des pays (data/country-guide.json) ----------
     En bref (monnaie, prises, conduite, urgence) et une section par famille de sports, chaque phrase en fr, en, es,
     chaque section avec au moins une source https. Une famille n’existe pour un pays que si au moins un de ses spots
     (data/catalog.json, champ country) pratique un de ses sports. Baignade, kayak et paddle n’ont pas de famille. */
  const FAMILIES={surf:['surf','bodyboard'],vent:['kitesurf','windsurf'],sousleau:['plongee','snorkeling']};
  const FAMILY_ORDER=['surf','vent','sousleau'];
  const BRIEF=['currency','plugs','driving','emergency'];
  /* Tiret long, tiret moyen, point médian, flèches décoratives : jamais dans le contenu du guide. */
  const GUIDE_FORBIDDEN=/[—–·•→←↗↘⟶➜➔]/;
  /* Familles présentes dans les spots d’un pays (ordre fixe : surf, vent, sous l’eau). */
  function familiesOf(spots,country){
    const sp=new Set();
    for(const s of spots||[])if(s&&s.country===country&&!s.custom)for(const a of s.sports||[])sp.add(a);
    return FAMILY_ORDER.filter(f=>FAMILIES[f].some(a=>sp.has(a)));
  }
  /* Spots d’un pays qui pratiquent au moins un sport de la famille. */
  const familySpots=(spots,country,family)=>(spots||[]).filter(s=>s&&s.country===country&&!s.custom&&(s.sports||[]).some(a=>FAMILIES[family].includes(a)));
  function validateGuide(guide,catalog){
    const errs=[],countries=isObj(guide)&&isObj(guide.countries)?guide.countries:null;
    if(!countries)return ['country-guide : objet {countries: {Pays: …}} attendu'];
    const known=new Set((catalog||[]).map(s=>s&&s.country).filter(Boolean));
    const text=(where,v)=>{
      if(!isObj(v)){errs.push(`${where} : objet {fr, en, es} attendu`);return;}
      for(const l of LANGS){
        const t=v[l];
        if(!str(t)){errs.push(`${where}.${l} : texte manquant`);continue;}
        if(t!==t.trim())errs.push(`${where}.${l} : espaces au début ou à la fin`);
        if(GUIDE_FORBIDDEN.test(t))errs.push(`${where}.${l} : tiret long, point médian ou flèche interdits`);
        if(/<[a-z/]/i.test(t))errs.push(`${where}.${l} : balise HTML interdite`);
      }
    };
    const source=(where,s)=>{
      if(!isObj(s)){errs.push(`${where} : source {label, url} attendue`);return;}
      if(!str(s.label))errs.push(`${where}.label : texte manquant`);
      else if(GUIDE_FORBIDDEN.test(s.label))errs.push(`${where}.label : tiret long, point médian ou flèche interdits`);
      if(!HTTPS(s.url))errs.push(`${where}.url : adresse https:// valide attendue (reçu ${JSON.stringify(s.url)})`);
    };
    for(const [name,e] of Object.entries(countries)){
      if(!known.has(name)){errs.push(`${name} : pays inconnu du catalogue`);continue;}
      if(!isObj(e)){errs.push(`${name} : objet attendu`);continue;}
      only(errs,name,e,['reviewed','brief','sports']);
      if(!DATE.test(String(e.reviewed||'')))errs.push(`${name}.reviewed : date AAAA-MM-JJ attendue`);
      if(e.brief!==undefined){
        if(!isObj(e.brief))errs.push(`${name}.brief : objet attendu`);
        else{only(errs,name+'.brief',e.brief,BRIEF);for(const k of Object.keys(e.brief)){if(!BRIEF.includes(k))continue;const b=e.brief[k];text(`${name}.brief.${k}`,b);source(`${name}.brief.${k}.src`,b&&b.src);}}
      }
      const fams=familiesOf(catalog,name);
      if(e.sports!==undefined){
        if(!isObj(e.sports)){errs.push(`${name}.sports : objet attendu`);continue;}
        for(const [f,s] of Object.entries(e.sports)){
          const at=`${name}.sports.${f}`;
          if(!FAMILIES[f]){errs.push(`${at} : famille inconnue (surf, vent ou sousleau)`);continue;}
          if(!fams.includes(f))errs.push(`${at} : aucun spot du pays ne pratique ${FAMILIES[f].join(' ni ')}`);
          if(!isObj(s)){errs.push(`${at} : objet attendu`);continue;}
          only(errs,at,s,['story','tips','sources']);
          text(at+'.story',s.story);
          if(!Array.isArray(s.tips)||!s.tips.length)errs.push(`${at}.tips : au moins un conseil attendu`);
          else s.tips.forEach((t,i)=>text(`${at}.tips[${i}]`,t));
          if(!Array.isArray(s.sources)||!s.sources.length)errs.push(`${at}.sources : au moins une source attendue`);
          else s.sources.forEach((x,i)=>source(`${at}.sources[${i}]`,x));
        }
      }
      if(!e.brief&&!(e.sports&&Object.keys(e.sports).length))errs.push(`${name} : ni « brief » ni « sports »`);
    }
    return errs;
  }
  /* Adresse propre : espaces et lettres accentuées encodées (une adresse déjà encodée ne change pas). */
  const cleanUrl=u=>{try{return new URL(u).href;}catch(_){return u;}};
  /* Fichier de l’app pour une langue (assets/data/country-guide.<langue>.json) : textes de la langue, sources [nom, adresse]. */
  function guideRuntime(guide,lang,typo=v=>v){
    const out={};
    for(const [name,e] of Object.entries(guide&&guide.countries||{})){
      const c={reviewed:e.reviewed};
      if(isObj(e.brief)){c.brief={};for(const k of BRIEF){const b=e.brief[k];if(b)c.brief[k]={t:typo(b[lang]),src:[typo(b.src.label),cleanUrl(b.src.url)]};}}
      if(isObj(e.sports)){c.sports={};for(const f of FAMILY_ORDER){const s=e.sports[f];if(!s)continue;
        c.sports[f]={story:typo(s.story[lang]),tips:s.tips.map(t=>typo(t[lang])),sources:s.sources.map(x=>[typo(x.label),cleanUrl(x.url)])};}}
      out[name]=c;
    }
    return {lang,countries:out};
  }
  /* Meilleurs mois d’une famille, d’après nos spots du pays, avec la règle EXACTE du calendrier Saisons de la fiche
     (SpotDataModel.topMonths(y, a) : les mois au plus haut niveau de l’année, au moins « possible » ; « toute l’année » seulement si les douze notes tiennent dans 0,08). Chaque ligne du calendrier
     d’une fiche compte : un spot, un sport de la famille, avec des normales.
     - all : les mois « Top » pour toutes ces lignes. C’est ce que le guide appelle les meilleurs mois du pays ; « toute
       l’année » seulement si les douze mois le sont partout.
     - most : faute de mois commun, les mois « Top » pour la moitié des lignes ou plus (dit « surtout »).
     Bande des douze mois : « best » (toutes les lignes), « good » (la moitié ou plus), « low ». Ainsi un mois de mousson,
     « Top » à Kovalam mais pas à Varkala, n’est jamais donné comme meilleur mois de l’Inde. null si aucune normale, « unseen » si tout le vent de la famille est non vu. */
  function bestMonths(spots,family,climate,SDM){
    if(!SDM||!climate||!FAMILIES[family]||typeof SDM.topMonths!=='function')return null;
    const votes=Array(12).fill(0);let rows=0,unseen=0;const ids=new Set();
    for(const s of spots||[]){
      const c=climate[s.id];if(!c)continue;
      for(const a of (s.sports||[]).filter(a=>FAMILIES[family].includes(a))){
        /* Vent non vu (SpotDataModel.WIND_SEEN) : pas de note, donc pas de ligne ; si toute la famille est dans ce cas, on le dit. */
        if(['kitesurf','windsurf','wingfoil'].includes(a)&&SDM.WIND_SEEN!=null){const k=(SDM.month(c,0)||{}).kiteMax;if(k!=null&&k<=SDM.WIND_SEEN){unseen++;continue;}}
        const y=(SDM.yearFor?SDM.yearFor(c,a,s):SDM.year(c,a,s.level));if(!y.some(v=>v!=null&&Number.isFinite(v)))continue;
        rows++;ids.add(s.id);for(const m of SDM.topMonths(y,a).months)votes[m]++;
      }
    }
    if(!rows)return unseen?'unseen':null;
    const share=votes.map(v=>v/rows);
    const all=votes.map((v,m)=>v===rows?m:-1).filter(m=>m>=0);
    const most=all.length?[]:share.map((v,m)=>v>=.5?m:-1).filter(m=>m>=0);
    const months=all.length?all:most;
    return {votes,share,rows,spots:ids.size,all,most,months,mostly:!all.length&&most.length>0,
      ranges:SDM.ranges(months),levels:votes.map((v,m)=>v===rows?'best':share[m]>=.5?'good':'low')};
  }

  /* ---------- Onglet « Pays » (3 déc. 2026) ----------
     Photo d’un pays : la plus éclatante (data/photo-scores.json), un peu d’avance aux photos en haute définition (même
     règle que la page du pays), moins de points au-delà d’un quart de ciel (assets/data/photo-sky.json, part de la
     hauteur prise par le ciel). Sans ce retrait, l’éclat compte le ciel bleu comme la mer : le Danemark et l’Espagne ne
     montraient que du ciel dans une carte verticale. score : éclat (0 à 100, 55 si inconnu) ; w : largeur en pixels ;
     sky : part de ciel (0 à 100). */
  const SKY_FREE=25,SKY_K=1.2;
  function coverKey(score,w,sky){
    const v=Number.isFinite(score)?score:55,k=Number.isFinite(sky)?sky:0;
    return v+((Number(w)||0)>=1200?6:0)-SKY_K*Math.max(0,k-SKY_FREE);
  }
  /* Les pays de l’onglet : nombre de spots, spots en saison ce mois-ci (data/seasons.json : mois 0 à 11 où carnet et
     moyennes climatiques s’accordent), continent. Rangés du plus grand nombre de spots au plus petit (la France, 98 spots,
     d’abord), puis par nom dans la langue affichée. Seulement les données de l’app : un pays sans saison connue n’est
     jamais « en saison ».
     names : pays des fiches culturelles ; spots : [{id, country, custom}] ; seasons : {id: [mois]} ; month : 0 à 11 ;
     worldOf(pays) : continent ('eu', 'af', 'as', 'oc', 'na', 'sa') ; label(pays) : nom affiché ; lang : langue du tri ;
     sea(spot, mois) : eau du mois en °C (normales), facultatif : chaque ligne reçoit alors `warm`, l’eau moyenne de ses
     spots en saison (null sans relevé), comme les pays du mois de l’accueil (scripts/build-home-ambient.py). */
  function paysRows({names,spots,seasons,month,worldOf,label,lang,sea}={}){
    const count=new Map(),inSeason=new Map(),temps=new Map(),m=Number(month);
    for(const s of spots||[]){
      if(!s||!s.country||s.custom)continue;
      count.set(s.country,(count.get(s.country)||0)+1);
      const ms=seasons&&Object.prototype.hasOwnProperty.call(seasons,s.id)?seasons[s.id]:null;
      if(Array.isArray(ms)&&ms.includes(m)){
        inSeason.set(s.country,(inSeason.get(s.country)||0)+1);
        const t=typeof sea==='function'?sea(s,m):null;
        if(t!=null&&Number.isFinite(+t)){const a=temps.get(s.country)||[];a.push(+t);temps.set(s.country,a);}
      }
    }
    const name=c=>String(label?label(c):c),avg=a=>a&&a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
    return (names||[]).map(c=>({country:c,world:(worldOf&&worldOf(c))||'eu',n:count.get(c)||0,season:inSeason.get(c)||0,warm:avg(temps.get(c))}))
      .sort((a,b)=>b.n-a.n||name(a.country).localeCompare(name(b.country),lang||'fr'));
  }
  /* « En saison en <mois> » : les pays qui ont au moins un spot en saison, du plus grand nombre de spots en saison au
     plus petit, puis par la clé du pays (même ordre que l’accueil). */
  function paysSeason(rows){
    /* Égalité : la clé du pays, dans l’ordre des points de code, comme scripts/build-home-ambient.py pour l’accueil
       (revue du 14 déc. : l’accueil et l’onglet Pays rangeaient différemment deux pays à égalité). */
    const key=(a,b)=>a.r.country<b.r.country?-1:a.r.country>b.r.country?1:0;
    return (rows||[]).map((r,i)=>({r,i})).filter(x=>x.r.season>0).sort((a,b)=>b.r.season-a.r.season||key(a,b)||a.i-b.i).map(x=>x.r);
  }
  /* « À découvrir en <mois> » (rangée du haut de l’onglet Pays) : même règle que « Les pays à découvrir » de l’accueil,
     au moins trois spots en saison et une eau moyenne d’au moins 20 °C ; du plus grand nombre de spots en saison au plus
     petit. Sans eau connue (paysRows sans `sea`) : aucun pays, l’écran garde alors « En saison en <mois> ». */
  const WARM_PAYS=20;
  function paysWarm(rows,{min=WARM_PAYS,spots=3}={}){
    return paysSeason(rows).filter(r=>r.season>=spots&&r.warm!=null&&r.warm>=min);
  }
  /* Filtre de l’onglet : 'all' (tous), 'season' (au moins un spot en saison) ou un continent ; plus la recherche (début
     d’un mot du nom, déjà normalisé par norm()). key : texte de recherche du pays, normalisé. */
  function paysShown(row,filter,key,q){
    const f=filter||'all';
    if(f==='season'&&!(row.season>0))return false;
    if(f!=='all'&&f!=='season'&&row.world!==f)return false;
    const n=norm(q);return !n||(' '+norm(key)).includes(' '+n);
  }

  return {LANGS,LIMITS,STORE,norm,dayKey,dayNumber,shuffle,validateEntry,emptyState,readState,writeState,stamp,stamped,count,recent,
    quizItems,quiz,answer,answered,streak,matchCountry,nextCountry,
    FAMILIES,FAMILY_ORDER,BRIEF,GUIDE_FORBIDDEN,familiesOf,familySpots,validateGuide,guideRuntime,bestMonths,
    SKY_FREE,coverKey,paysRows,paysSeason,WARM_PAYS,paysWarm,paysShown};
});
