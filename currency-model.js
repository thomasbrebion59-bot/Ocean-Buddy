/* Devise d’affichage des estimations Ocean Buddy : pure, testable, sans réseau.
   Les estimations sont relevées en euros. On les montre dans la devise de la personne :
   1) devise choisie dans son compte (le compte n’en a pas encore : paramètre `preferred`, prévu pour plus tard),
   2) sinon devise de la région de l’appareil (fr-FR → EUR, en-US → USD, en-GB → GBP, es-MX → MXN),
   3) sinon l’euro. Une devise absente de la table reste en euros : jamais de taux inventé.
   Taux : instantané des taux de référence de la BCE (unités pour 1 euro), page officielle lue le 5 décembre 2026,
   taux du 4 décembre 2026. Indicatifs, la BCE les déconseille pour des transactions. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CurrencyModel=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const RATES_DATE='2026-12-04';
  const SOURCE={name:'Banque centrale européenne, taux de change de référence de l’euro',url:'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',consulted:'2026-12-05'};
  const RATES={EUR:1,USD:1.0801,JPY:173.95,CZK:24.398,DKK:7.4731,GBP:0.83413,HUF:369.65,PLN:4.4490,RON:5.3496,SEK:11.2360,CHF:0.9223,ISK:137.00,
    NOK:10.7485,TRY:55.0820,AUD:1.6444,BRL:6.1604,CAD:1.5412,CNY:7.2049,HKD:8.4613,IDR:19880.54,ILS:3.5488,INR:100.4270,KRW:1425.57,MXN:21.3902,
    MYR:4.5235,NZD:2.0117,PHP:69.213,SGD:1.4002,THB:36.783,ZAR:18.8890};
  /* Région (ISO 3166) → devise, seulement pour les devises de la table. Zone euro au 1er janvier 2026 (Bulgarie comprise),
     territoires français d’outre-mer en euro, puis pays dont la devise a un taux BCE. */
  const EURO=['AT','BE','BG','CY','DE','EE','ES','FI','FR','GR','HR','IE','IT','LT','LU','LV','MT','NL','PT','SI','SK',
    'AD','MC','SM','VA','ME','XK','GF','GP','MQ','RE','YT','PM','BL','MF','AX'];
  const REGION={US:'USD',PR:'USD',VI:'USD',GU:'USD',AS:'USD',MP:'USD',EC:'USD',SV:'USD',PA:'USD',TL:'USD',FM:'USD',MH:'USD',PW:'USD',
    GB:'GBP',IM:'GBP',JE:'GBP',GG:'GBP',JP:'JPY',CZ:'CZK',DK:'DKK',FO:'DKK',GL:'DKK',HU:'HUF',PL:'PLN',RO:'RON',SE:'SEK',CH:'CHF',LI:'CHF',
    IS:'ISK',NO:'NOK',TR:'TRY',AU:'AUD',BR:'BRL',CA:'CAD',CN:'CNY',HK:'HKD',ID:'IDR',IL:'ILS',IN:'INR',KR:'KRW',MX:'MXN',MY:'MYR',NZ:'NZD',
    PH:'PHP',SG:'SGD',TH:'THB',ZA:'ZAR'};
  EURO.forEach(r=>{REGION[r]='EUR';});
  const known=c=>typeof c==='string'&&Object.prototype.hasOwnProperty.call(RATES,c.toUpperCase());
  /* Région d’une étiquette de langue : « fr-FR » → FR, « zh-Hant-HK » → HK, « es-419 » ou « fr » → aucune. */
  function regionOf(tag){
    const parts=String(tag||'').replace(/_/g,'-').split('-').slice(1);
    for(const p of parts){if(/^[A-Za-z]{2}$/.test(p))return p.toUpperCase();if(p.length>3)continue;break;}
    return null;
  }
  /* opts = {preferred, languages: [étiquettes de l’appareil]} → code de devise de la table. */
  function pick(opts){
    const o=opts||{};
    if(known(o.preferred))return o.preferred.toUpperCase();
    for(const tag of (Array.isArray(o.languages)?o.languages:[o.languages]).filter(Boolean)){
      const r=regionOf(tag);if(!r)continue;
      return REGION[r]||'EUR';
    }
    return 'EUR';
  }
  /* Arrondi lisible : à l’unité sous 100, à 5 sous 1 000, puis deux chiffres significatifs (2 100 yens, 240 000 roupies). */
  function nice(v){
    if(!Number.isFinite(v)||v<=0)return 0;
    if(v<100)return Math.max(1,Math.round(v));
    if(v<1000)return Math.round(v/5)*5;
    const p=Math.pow(10,Math.floor(Math.log10(v))-1);return Math.round(v/p)*p;
  }
  /* Montant en euros → montant dans la devise, arrondi. L’euro reste tel quel. Devise inconnue : euros. */
  function convert(eur,cur){
    const c=known(cur)?cur.toUpperCase():'EUR';
    if(!Number.isFinite(eur))return null;
    return c==='EUR'?Math.round(eur):nice(eur*RATES[c]);
  }
  function format(v,cur,locale){
    const c=known(cur)?cur.toUpperCase():'EUR';
    try{return new Intl.NumberFormat(locale||'fr-FR',{style:'currency',currency:c,minimumFractionDigits:0,maximumFractionDigits:0}).format(v);}
    catch(_){return `${v} ${c}`;}
  }
  /* Fourchette en euros {lo,hi} → {lo,hi,text,cur} : « 12 € à 25 € », « $13 to $27 », « 12 € a 25 € ». */
  const TO={fr:'à',en:'to',es:'a'};
  function range(r,cur,locale,lang){
    if(!r||!Number.isFinite(r.lo)||!Number.isFinite(r.hi))return null;
    const c=known(cur)?cur.toUpperCase():'EUR',lo=convert(r.lo,c),hi=Math.max(lo,convert(r.hi,c));
    const a=format(lo,c,locale),b=format(hi,c,locale);
    return {lo,hi,cur:c,text:lo===hi?a:`${a} ${TO[lang]||TO.fr} ${b}`};
  }
  return {RATES,RATES_DATE,SOURCE,REGION,regionOf,pick,nice,convert,format,range};
});
