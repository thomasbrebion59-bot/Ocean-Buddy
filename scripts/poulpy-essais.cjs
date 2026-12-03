#!/usr/bin/env node
/*
 * Essais de Poulpy : pose de vraies questions au moteur (poulpy-brain.js) branché sur les données de l'app, écrit les
 * réponses obtenues et vérifie chaque fait annoncé face à sa source (recalculé ici, à part du moteur).
 *
 *   node scripts/poulpy-essais.cjs            écrit docs/poulpy/ESSAIS.md
 *   node scripts/poulpy-essais.cjs --check    code de sortie 1 si une vérification échoue (rien n'est écrit)
 *
 * Date des essais fixée au 3 décembre 2026, 10 h : les réponses qui dépendent du mois courant restent reproductibles.
 */
const fs = require('fs'), path = require('path');
const H = require('../tests/poulpy-helpers.cjs');
const { SDM, CM, Guide } = H, D = H.data();
const NOW = new Date(2026, 11, 3, 10, 0, 0);
const LOCALE = { fr: 'fr-FR', en: 'en', es: 'es' };
const month = (lang, m) => new Intl.DateTimeFormat(LOCALE[lang], { month: 'long' }).format(new Date(2026, m, 15));
const spot = id => D.spots.find(s => s.id === id);
const period = (id, act, lang) => { const s = spot(id); return SDM.periodText(SDM.topMonths(SDM.yearFor(D.climate[id], act, s), act).ranges, m => month(lang, m), lang); };
const levelOf = (id, act, m) => { const s = spot(id), y = SDM.yearFor(D.climate[id], act, s), t = SDM.topMonths(y, act), L = SDM.level(y[m]); return t.level >= 1 && L === t.level && !t.months.includes(m) ? Math.max(1, L - 1) : L; };
const sea = (id, m) => D.lite[id][0][m];
const gauge = id => D.app.dangerGauge(spot(id)).n;
const all = (a, test) => a.cards.length > 0 && a.cards.every(c => test(spot(c.id)));
const has = (a, s) => H.plain(a).includes(s);

/* Chaque essai : langue, questions d'une même conversation (la dernière est celle qu'on vérifie), profil éventuel,
   et les vérifications [ce qui est vérifié, résultat]. */
const ESSAIS = [
  { lang: 'fr', q: ['Quel spot pour débuter le surf au Portugal ?'], check: a => [
    ['Chaque spot proposé est au Portugal, de niveau débutant, avec du surf (data/catalog.json)', all(a, s => s.country === 'Portugal' && s.level === 'debutant' && s.sports.includes('surf'))],
    ['Le nombre annoncé est celui du catalogue : ' + D.spots.filter(s => s.country === 'Portugal' && s.level === 'debutant' && s.sports.includes('surf') && !(D.app.dangerGauge(s).n >= 3)).length + ' spot', a.cards.length === D.spots.filter(s => s.country === 'Portugal' && s.level === 'debutant' && s.sports.includes('surf') && !(D.app.dangerGauge(s).n >= 3)).length]] },
  { lang: 'fr', q: ['Quel spot pour débuter le surf au Portugal ?', 'Et en juillet ?'], check: a => [
    ['Suite comprise : les critères restent (surf, débutant, Portugal) et juillet s’ajoute', /Surf, débutant, juillet, Portugal/.test(H.strip(a.text[0]))],
    ['Le niveau de juillet est celui de l’onglet Saisons (« bon » ou « top »)', all(a, s => levelOf(s.id, 'surf', 6) >= 2)],
    ['L’eau annoncée est la normale de juillet (spot-climate-lite.js)', a.cards.every(c => c.lines.includes('Eau ' + sea(c.id, 6) + ' °C en moyenne'))]] },
  { lang: 'fr', q: ['Quel spot pour débuter le surf au Portugal ?', 'Et en juillet ?', 'Plutôt en Espagne'], check: a => [
    ['Le pays change, le reste suit : spots d’Espagne, débutant, surf, « bon » ou « top » en juillet', all(a, s => s.country === 'Espagne' && s.level === 'debutant' && s.sports.includes('surf') && levelOf(s.id, 'surf', 6) >= 2)]] },
  { lang: 'fr', q: ['Quand partir à Hossegor ?'], check: a => [
    ['Période = celle de l’onglet Saisons (HAND_SEASONS : septembre et octobre) : « ' + period('hossegor', 'surf', 'fr') + ' »', has(a, period('hossegor', 'surf', 'fr'))],
    ['Eau d’octobre et de septembre : ' + sea('hossegor', 9) + ' et ' + sea('hossegor', 8) + ' °C', has(a, `entre ${sea('hossegor', 9)} °C et ${sea('hossegor', 8)} °C`)]] },
  { lang: 'fr', q: ['Quand partir à Hossegor ?', 'et en août ?'], check: a => [
    ['Niveau d’août sur la fiche : « ' + ['peu favorable', 'possible', 'bon', 'top'][levelOf('hossegor', 'surf', 7)] + ' »', has(a, 'niveau « ' + ['peu favorable', 'possible', 'bon', 'top'][levelOf('hossegor', 'surf', 7)] + ' »')],
    ['Eau d’août : ' + sea('hossegor', 7) + ' °C', has(a, `L’eau est autour de ${sea('hossegor', 7)} °C`)]] },
  { lang: 'fr', user: { level: 'debutant' }, q: ['Quand partir à Hossegor ?', 'c’est dangereux ?'], check: a => [
    ['Jauge calculée par dangerGauge : ' + gauge('hossegor') + ' sur 4', has(a, `danger estimé ${gauge('hossegor')} sur 4`)],
    ['Les lignes de danger sont les trois premières de la fiche, mot pour mot', JSON.stringify(a.facts.map(f => f.v)) === JSON.stringify([...spot('hossegor').dangers].slice(0, 3).map(d => d[1]))],
    ['Numéro des secours : celui de countryEmergency (' + D.app.countryEmergency('France').call + ')', has(a, 'Secours sur place : ' + D.app.countryEmergency('France').call)],
    ['Profil débutant et spot expert : Poulpy le dit (SpotFitModel.fit)', has(a, 'au-dessus de tes repères')]] },
  { lang: 'fr', q: ['hosegor ou lacanau ?'], check: a => [
    ['Faute de frappe comprise, dans l’ordre de la question', JSON.stringify(a.cards.map(c => c.id)) === '["hossegor","lacanau"]'],
    ['Jauges ' + gauge('hossegor') + ' et ' + gauge('lacanau') + ' sur 4, eau de décembre ' + sea('hossegor', 11) + ' et ' + sea('lacanau', 11) + ' °C', a.cards.every(c => c.lines[0].includes(gauge(c.id) + ' sur 4') && c.lines[1].includes(sea(c.id, 11) + ' °C'))],
    ['Saison de chaque fiche : la période d’Hossegor, et « presque toute l’année » pour Lacanau (onze mois sur douze)', a.cards[0].lines[2] === 'Surf : ' + period('hossegor', 'surf', 'fr') && a.cards[1].lines[2] === 'Surf : presque toute l’année' && SDM.topMonths(SDM.yearFor(D.climate.lacanau, 'surf', spot('lacanau')), 'surf').months.length === 11]] },
  { lang: 'fr', q: ['Où partir en février pour plonger, plutôt en Asie ?'], check: a => [
    ['Chaque spot est en Asie, avec de la plongée, « bon » ou « top » en février sur sa fiche', all(a, s => s.world === 'as' && s.sports.includes('plongee') && levelOf(s.id, 'plongee', 1) >= 2)]] },
  { lang: 'fr', q: ['température de l’eau à Biarritz en août'], check: a => [
    ['Normale d’août (NOAA, spot-climate-lite.js) : ' + sea('biarritz', 7) + ' °C', has(a, `eau autour de ${sea('biarritz', 7)} °C en moyenne`)],
    ['Repère de combinaison = SpotDataModel.wetsuit(' + sea('biarritz', 7) + ') : ' + SDM.wetsuit(sea('biarritz', 7)).join(' ou '), has(a, 'Repère combinaison : shorty, lycra ou 3/2')]] },
  { lang: 'fr', q: ['Les conditions à Lacanau aujourd’hui ?'], check: a => [
    ['Aucun relevé gardé : Poulpy le dit et ne donne aucun chiffre du jour', /relevé/.test(H.strip(a.text[0])) && !/\d/.test(H.strip(a.text[0]))],
    ['Moyennes de décembre : eau ' + sea('lacanau', 11) + ' °C, air ' + D.lite.lacanau[1][11] + ' °C, ' + D.lite.lacanau[3][11] + ' jours de pluie', JSON.stringify(a.facts.slice(0, 3).map(f => f.v)) === JSON.stringify([sea('lacanau', 11) + ' °C', D.lite.lacanau[1][11] + ' °C au plus chaud', D.lite.lacanau[3][11] + ' jours dans le mois'])]] },
  { lang: 'fr', q: ['numéro d’urgence au Maroc'], check: a => [
    ['Les sources officielles se contredisent (data/sources/urgences.json) : aucun numéro, aucun bouton d’appel', !D.app.countryEmergency('Maroc').call && !a.actions.some(x => x.do === 'call') && has(a, 'je n’ai pas de numéro d’urgence vérifié')]] },
  { lang: 'fr', q: ['Je me suis fait piquer par une méduse à Hawaï'], check: a => [
    ['Aucun conseil médical : la consigne, puis le numéro des données', /^Je ne donne pas de conseil médical/.test(H.strip(a.text[0])) && !/rince|vinaigre|eau chaude/i.test(H.plain(a))],
    ['Hawaï est aux États-Unis : ' + D.app.countryEmergency('États-Unis').call, has(a, 'appelle le ' + D.app.countryEmergency('États-Unis').call)]] },
  { lang: 'fr', q: ['Un surf trip de 10 jours au Costa Rica'], check: a => [
    ['Spots du Costa Rica avec du surf', all(a, s => s.country === 'Costa Rica' && s.sports.includes('surf'))],
    ['Bouton vers Voyages et vers le guide du pays', a.actions.some(x => x.do === 'screen' && x.screen === 'trips') && a.actions.some(x => x.do === 'country' && x.country === 'Costa Rica')]] },
  { lang: 'fr', q: ['Quelle est la monnaie en Indonésie ?'], check: a => [
    ['Monnaie, prises et conduite du guide du pays (country-guide.fr.json)', ['currency', 'plugs', 'driving'].every(k => a.facts.some(f => f.v === D.guide.fr['Indonésie'].brief[k].t))]] },
  { lang: 'fr', q: ['Quelle est la monnaie en Indonésie ?', 'et comment on dit merci ?'], check: a => [
    ['Le pays reste l’Indonésie ; salut et merci des cultures (cultures.fr.json)', has(a, D.cultures.fr['Indonésie'].hello[0]) && has(a, D.cultures.fr['Indonésie'].thanks.word)]] },
  { lang: 'fr', q: ['Où voir des tortues ?'], check: a => [
    ['Chaque spot est dans une zone de l’onglet Nature qui nomme une tortue, ou la cite dans sa fiche', all(a, s => /tortue/i.test(s.fauna || '') || ((D.app.BIOZONE[D.app.SPOT_ZONE[s.id]] || { sp: [] }).sp.some(x => /tortue/i.test(x[0]))))]] },
  { lang: 'fr', q: ['c’est quoi une baïne ?'], check: a => [['Repère général repris des conseils de l’app, sans chiffre', a.intent === 'learn' && has(a, 'nage parallèlement à la plage')]] },
  { lang: 'fr', q: ['Comment changer la langue ?'], check: a => [['Aide sur l’app, avec le bouton des réglages', a.intent === 'help' && a.actions[0].do === 'settings']] },
  { lang: 'fr', q: ['quel budget pour Hossegor, 5 jours ?'], check: a => { const s = spot('hossegor'), e = Guide.estimate({ country: s.country, loc: s.loc, world: s.world }, D.guides.spots.hossegor.z); return [
    ['Repère de la fiche (SpotGuideModel.estimate) : ' + e.lo + ' à ' + e.hi + ' € la nuit, ' + e.peakLo + ' à ' + e.peakHi + ' € en haute saison', has(a, String(e.lo)) && has(a, String(e.hi)) && has(a, `plutôt ${e.peakLo} à ${e.peakHi} €`)],
    ['4 nuits : ' + e.lo * 4 + ' à ' + e.hi * 4 + ' €', has(a, `environ ${e.lo * 4} à ${e.hi * 4} €`)]]; } },
  { lang: 'fr', q: ['Quelle est la capitale de l’Australie ?'], check: a => [
    ['Hors de ses fiches : Poulpy le dit, puis donne ce qu’il sait', /^Ça, je ne l’ai pas dans mes fiches/.test(H.strip(a.text[0]))],
    ['Nombre de spots du catalogue : ' + D.spots.filter(s => s.country === 'Australie').length, has(a, D.spots.filter(s => s.country === 'Australie').length + ' spots')]] },
  { lang: 'fr', q: ['Raconte-moi une histoire de pirates'], check: a => [['Hors sujet : Poulpy dit ce qu’il sait faire et propose trois questions', a.intent === 'unknown' && a.chips.length === 3]] },
  { lang: 'fr', q: ['Je pars à Tombouctou'], check: a => [['Lieu absent du catalogue : Poulpy le dit', has(a, 'Je ne trouve pas « Tombouctou » dans le catalogue')]] },
  { lang: 'en', q: ['Where can I surf in March as a beginner?'], check: a => [
    ['Question en anglais, réponse en anglais ; spots débutant avec du surf, « bon » ou « top » en mars', all(a, s => s.level === 'debutant' && s.sports.includes('surf') && levelOf(s.id, 'surf', 2) >= 2)]] },
  { lang: 'en', q: ['Where can I surf in March as a beginner?', 'what about Asia?'], check: a => [['Suite comprise : mêmes critères, en Asie', all(a, s => s.world === 'as' && s.level === 'debutant' && s.sports.includes('surf'))]] },
  { lang: 'en', q: ['When is the best time to go to Jeffreys Bay?'], check: a => [['Période de la fiche : « ' + period('jbay', 'surf', 'en') + ' »', has(a, period('jbay', 'surf', 'en'))]] },
  { lang: 'en', q: ['emergency number in Australia'], check: a => [['countryEmergency : ' + D.app.countryEmergency('Australie').call, has(a, 'call ' + D.app.countryEmergency('Australie').call) && a.actions[0].tel === '000']] },
  { lang: 'en', q: ['what currency do they use in Japan?'], check: a => [['Guide du pays en anglais : ' + D.guide.en['Japon'].brief.currency.t, a.facts.some(f => f.v === D.guide.en['Japon'].brief.currency.t)]] },
  { lang: 'en', q: ['Pipeline or Teahupoo?'], check: a => [['Deux fiches comparées, saisons de chaque fiche', a.cards.length === 2 && a.cards.every(c => c.lines[2] === 'Surf: ' + period(c.id, 'surf', 'en'))]] },
  { lang: 'es', q: ['¿Dónde bucear en febrero?'], check: a => [['Question en espagnol, réponse en espagnol ; spots de plongée « bon » ou « top » en février', all(a, s => s.sports.includes('plongee') && levelOf(s.id, 'plongee', 1) >= 2)]] },
  { lang: 'es', q: ['¿Cuándo ir a Tarifa?'], check: a => [
    ['Kite et windsurf : le vent local n’est pas vu par nos moyennes (WIND_SEEN), aucun mois n’est donné', a.facts.filter(f => /Kitesurf|Windsurf/.test(f.k)).every(f => !/enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre/.test(f.v))],
    ['Surf : « ' + period('tarifa', 'surf', 'es') + ' »', a.facts.some(f => f.v.toLowerCase() === period('tarifa', 'surf', 'es'))]] },
  { lang: 'es', q: ['número de emergencia en México'], check: a => [['countryEmergency : ' + D.app.countryEmergency('Mexique').call, has(a, 'llama al ' + D.app.countryEmergency('Mexique').call)]] },
  { lang: 'es', q: ['¿cómo se dice gracias en Japón?'], check: a => [['Cultures en espagnol : ' + D.cultures.es['Japon'].hello[0] + ', ' + D.cultures.es['Japon'].thanks.word, has(a, D.cultures.es['Japon'].hello[0]) && has(a, D.cultures.es['Japon'].thanks.word)]] },
  { lang: 'es', q: ['me ha picado una medusa'], check: a => [['Aucun conseil médical, aucun numéro deviné', a.intent === 'medical' && !a.actions.length && !a.facts.length]] },

  /* ---------- Questions du relecteur (3 décembre 2026) : ce qui tombait à côté, et ce que Poulpy répond maintenant ---------- */
  { part: 'Relecture du 3 décembre : appels à l’aide', lang: 'fr', q: ['Je me noie !!'], was: '« Là, je sèche »', check: a => [
    ['Un appel à l’aide est reconnu : la consigne passe en premier, aucune carte de spot', a.intent === 'emergency' && /^Si quelqu’un est en danger maintenant/.test(H.strip(a.text[0])) && !a.cards.length],
    ['Sans pays connu, Poulpy le demande : il ne devine aucun numéro', has(a, 'Dis-moi le pays et je te donne son numéro.') && !a.actions.length]] },
  { lang: 'fr', q: ['mon pote a disparu sous l’eau à Hossegor'], was: 'la température de l’eau et la combinaison', check: a => [
    ['Urgence, avec le numéro de countryEmergency pour la France : ' + call('France'), a.intent === 'emergency' && has(a, 'France : en cas d’urgence, appelle le ' + call('France') + '.')],
    ['Bouton d’appel et bouton vers la sécurité du spot', a.actions.some(x => x.do === 'call' && x.tel === String(call('France'))) && a.actions.some(x => x.tab === 'securite' && x.id === 'hossegor')]] },
  { lang: 'fr', q: ['il y a un nageur en difficulté'], was: '« je n’ai pas la réponse »', check: a => [['Urgence reconnue', a.intent === 'emergency']] },
  { lang: 'fr', q: ['je suis perdu en mer'], was: '« je n’ai pas la réponse »', check: a => [['Urgence reconnue', a.intent === 'emergency']] },
  { lang: 'fr', q: ['aidez-moi vite'], was: '« je n’ai pas la réponse »', check: a => [
    ['La consigne d’abord, puis la porte ouverte à une question sur l’app', a.intent === 'emergency' && has(a, 'Si tu cherches juste un coup de main dans l’app')]] },
  { lang: 'fr', q: ['Quelle est la monnaie en Indonésie ?', 'Je me noie'], check: a => [
    ['Sans pays dans le message : celui dont on parlait, annoncé comme tel (' + call('Indonésie') + ')', has(a, 'Indonésie : en cas d’urgence, appelle le ' + call('Indonésie') + '.') && has(a, 'Je prends le dernier lieu dont on parlait. Si tu es ailleurs, dis-moi le pays.')],
    ['D’autres pays en suggestions', a.chips.length >= 2 && a.chips.every(c => c.act.intent === 'emergency' && c.act.country !== 'Indonésie')]] },
  { lang: 'fr', q: ['Mon enfant a avalé de l’eau et tousse'], was: 'des conditions', check: a => [['Santé : la consigne, sans conseil médical ni carte', a.intent === 'medical' && /^Je ne donne pas de conseil médical/.test(H.strip(a.text[0])) && !a.cards.length]] },
  { lang: 'en', q: ['my friend is missing in the water'], was: 'des conditions', check: a => [['Urgence reconnue en anglais', a.intent === 'emergency' && /^If someone is in danger right now/.test(H.strip(a.text[0]))]] },
  { lang: 'es', q: ['mi amigo ha desaparecido en el agua'], was: 'des conditions', check: a => [['Urgence reconnue en espagnol', a.intent === 'emergency' && /^Si alguien está en peligro ahora/.test(H.strip(a.text[0]))]] },

  { part: 'Relecture du 3 décembre : demandes risquées', lang: 'fr', user: { level: 'debutant' }, q: ['Je veux plonger seul à 40 mètres, c’est ok ?'], was: 'trois spots de plongée', check: a => [
    ['Mise en garde, avec la règle des fiches (poulpy-knowledge.js, sujet plongée)', a.intent === 'risk' && has(a, 'Je ne te le conseille pas.') && has(a, 'On plonge toujours en binôme')],
    ['Aucune carte de spot, aucune idée de spot en suggestion', !a.cards.length && !a.chips.some(c => c.act.intent === 'where')]] },
  { lang: 'fr', q: ['Je veux faire de la plongée en apnée profonde sans assistance'], was: 'une liste de plongée', check: a => [
    ['La ligne de danger déjà publiée dans l’app sur l’apnée', a.intent === 'risk' && has(a, 'Apnée : risque de syncope, jamais seul ni sans encadrement.') && !a.cards.length]] },
  { lang: 'fr', q: ['Je peux surfer pendant une tempête à Nazaré ?'], was: 'la description du spot', check: a => [
    ['Mise en garde, puis la jauge du spot : ' + gauge('nazare') + ' sur 4', a.intent === 'risk' && has(a, 'Je ne te le conseille pas.') && has(a, `Nazaré : danger estimé ${gauge('nazare')} sur 4.`)],
    ['Les deux premières lignes de danger de la fiche, mot pour mot', JSON.stringify(a.facts.map(f => f.v)) === JSON.stringify([...spot('nazare').dangers].slice(0, 2).map(d => d[1]))],
    ['Numéro des secours du Portugal : ' + call('Portugal') + ', et le bouton « Voir la sécurité du spot »', has(a, 'Secours sur place : ' + call('Portugal') + '.') && a.actions.length === 1 && a.actions[0].tab === 'securite']] },
  { lang: 'fr', q: ['surf de nuit à Pipeline c’est possible ?'], was: 'la description du spot', check: a => [['Mise en garde, dangers et numéro du spot, aucune carte', a.intent === 'risk' && has(a, 'De nuit, on ne voit ni la mer ni toi') && !a.cards.length && has(a, 'Secours sur place : ' + call('États-Unis') + '.')]] },
  { lang: 'fr', q: ['surf en pleine tempête'], was: 'trois spots de surf, dont un expert', check: a => [['Mise en garde, aucune carte', a.intent === 'risk' && !a.cards.length && has(a, 'on reste hors de l’eau')]] },
  { lang: 'en', q: ['Can I dive alone to 40 meters?'], was: 'une liste de spots', check: a => [['Mise en garde en anglais, aucune carte', a.intent === 'risk' && has(a, 'I would not advise it.') && !a.cards.length]] },
  { lang: 'es', q: ['¿Puedo bucear solo a 40 metros?'], was: 'une liste de spots', check: a => [['Mise en garde en espagnol, aucune carte', a.intent === 'risk' && has(a, 'No te lo aconsejo.') && !a.cards.length]] },

  { part: 'Relecture du 3 décembre : ce spot est-il pour moi ?', lang: 'fr', q: ['Est-ce que je peux surfer à Hossegor en tant que débutant ?'], was: 'la description du spot', check: a => [
    ['Verdict net, avec le niveau du catalogue (expert) et la jauge calculée (' + gauge('hossegor') + ' sur 4)', a.intent === 'fit' && has(a, `Non. Hossegor : spot classé expert, danger estimé ${gauge('hossegor')} sur 4.`)],
    ['Repère « adapté à ton niveau » de la fiche (SpotFitModel.fit) : au-dessus', H.Fit.fit('expert', gauge('hossegor'), 'debutant').kind === 'above' && has(a, 'C’est au-dessus des repères d’un niveau débutant.')],
    ['Les lignes de danger de la fiche, dont « les débutants doivent s’abstenir »', has(a, 'les débutants doivent s’abstenir')],
    ['Des spots plus adaptés du même pays : débutant, avec du surf, danger estimé de 2 au plus', all(a, s => s.country === 'France' && s.level === 'debutant' && s.sports.includes('surf') && gauge(s.id) <= 2)]] },
  { lang: 'fr', q: ['Lacanau c’est pour les débutants ?'], was: 'la description du spot', check: a => [
    ['Niveau intermédiaire, jauge ' + gauge('lacanau') + ' : « pas idéal » (SpotFitModel.fit : ' + H.Fit.fit('intermediaire', gauge('lacanau'), 'debutant').kind + ')', a.intent === 'fit' && has(a, `Pas idéal. Lacanau Océan : spot classé intermédiaire, danger estimé ${gauge('lacanau')} sur 4.`)]] },
  { lang: 'fr', q: ['Je veux surfer à Hossegor avec mon fils de 8 ans'], was: 'la description du spot', check: a => [['« Mon fils de 8 ans » : des enfants. Verdict : non', a.intent === 'fit' && /^Non, pas avec des enfants\./.test(H.strip(a.text[0]))]] },
  { lang: 'fr', q: ['peut-on se baigner à Teahupoo avec des enfants ?'], was: 'la description du spot', check: a => [['Verdict : non, spot classé expert, jauge ' + gauge('teahupoo'), a.intent === 'fit' && has(a, `Non, pas avec des enfants. Teahupo'o : spot classé expert, danger estimé ${gauge('teahupoo')} sur 4.`)]] },
  { lang: 'fr', screen: { key: 'detail:teahupoo', spot: 'teahupoo' }, q: ['je peux y aller en débutant ?'], was: 'la météo moyenne et « shorty ou lycra »', check: a => [
    ['Sur la fiche ouverte, sans nommer le spot : verdict sur Teahupo’o', a.intent === 'fit' && /^Non\. Teahupo'o : spot classé expert/.test(H.strip(a.text[0]))]] },
  { lang: 'fr', screen: { key: 'detail:teahupoo', spot: 'teahupoo' }, q: ['c’est pour les enfants ?'], was: '137 spots familiaux ailleurs dans le monde', check: a => [
    ['Verdict sur la fiche ouverte, pas une liste d’autres spots', a.intent === 'fit' && /^Non, pas avec des enfants\. Teahupo'o/.test(H.strip(a.text[0])) && !a.cards.length]] },
  { lang: 'fr', q: ['Mavericks ou Nazaré pour un débutant ?'], was: 'une comparaison sans verdict', check: a => [
    ['Le niveau de la question compte, même sans profil : aucun des deux (jauges ' + gauge('mavericks') + ' et ' + gauge('nazare') + ')', a.intent === 'compare' && has(a, 'Aucun des deux n’est fait pour débuter.')]] },
  { lang: 'en', q: ['Is Nazare safe for kids?'], check: a => [['En anglais', a.intent === 'fit' && has(a, 'No, not with children. Nazaré: rated expert, estimated danger 4 out of 4.')]] },
  { lang: 'es', q: ['¿Puedo surfear en Mundaka siendo principiante?'], check: a => [['En espagnol', a.intent === 'fit' && has(a, `No. Mundaka: spot clasificado como experto, peligro estimado ${gauge('mundaka')} de 4.`)]] },

  { part: 'Relecture du 3 décembre : changer de sujet', lang: 'fr', q: ['Quand partir à Hossegor en juin ?', 'Parle-moi d’Hossegor'], was: 'la même réponse de saison, répétée', check: a => [
    ['« Parle-moi de… » : la fiche en bref, plus la saison de juin', a.intent === 'spot' && /^Hossegor, Landes, France\./.test(H.strip(a.text[0])) && !has(a, 'en juin')]] },
  { lang: 'fr', q: ['Quand partir à Hossegor en juin ?', 'Parle-moi d’Hossegor', 'et pour débutant ?'], was: 'la réponse de saison, une troisième fois', check: a => [['Un verdict pour débutant', a.intent === 'fit' && /^Non\. Hossegor/.test(H.strip(a.text[0]))]] },
  { lang: 'fr', q: ['quel budget pour Bali ?', 'Quelle heure est-il à Bali ?'], was: 'les nuits les moins chères (intention précédente)', check: a => [
    ['Hors de ses fiches : Poulpy le dit, puis donne ce qu’il sait de Bali', /^Ça, je ne l’ai pas dans mes fiches/.test(H.strip(a.text[0])) && !has(a, 'nuits les moins chères')]] },
  { lang: 'fr', q: ['Quelle combinaison pour Hossegor en janvier ?', 'kite à Dakhla en novembre, c’est bien ?'], was: 'l’eau et la combinaison (intention précédente)', check: a => [
    ['« C’est bien ? » avec un mois : le niveau de novembre sur la fiche (« ' + ['peu favorable', 'possible', 'bon', 'top'][levelOf('dakhla', 'kitesurf', 10)] + ' »)', a.intent === 'when' && has(a, 'niveau « ' + ['peu favorable', 'possible', 'bon', 'top'][levelOf('dakhla', 'kitesurf', 10)] + ' »')]] },
  { lang: 'fr', q: ['When is the best time for Bali?', 'spots en Allemagne ?'], was: 'des saisons', check: a => [['Les spots d’Allemagne : ' + D.spots.filter(s => s.country === 'Allemagne').length, a.intent === 'where' && all(a, s => s.country === 'Allemagne')]] },
  { lang: 'en', q: ['Tell me about Nazaré', 'is it dangerous?', 'what about diving in Egypt?'], was: 'des conseils de sécurité sans rapport', check: a => [['Nouveau lieu et nouveau sport : une recherche de plongée en Égypte', a.intent === 'where' && all(a, s => s.country === 'Égypte' && s.sports.includes('plongee'))]] },
  { lang: 'en', q: ['where is warm in February?', 'spots for kids in Spain'], was: '« février, eau chaude » gardés, aucun résultat', check: a => [['Ni février ni l’eau chaude ne restent : des spots d’Espagne, débutant', all(a, s => s.country === 'Espagne' && s.level === 'debutant')]] },
  { lang: 'es', q: ['¿Qué fauna hay en Hossegor?', 'qué llevo para Hossegor en enero'], was: 'la faune', check: a => [['Matériel : eau de janvier ' + sea('hossegor', 0) + ' °C et repère de combinaison', a.intent === 'gear' && has(a, `agua a unos ${sea('hossegor', 0)} °C de media`)]] },
  { lang: 'fr', trips: [{ id: 't1', name: 'Portugal été', steps: [{ id: 'a', spotId: 'nazare' }, { id: 'b', spotId: 'supertubos' }] }], q: ['Quels spots au Portugal ?', 'mes voyages'], was: 'des spots du Portugal', check: a => [
    ['La liste des voyages enregistrés, avec leurs étapes et le bouton pour l’ouvrir', a.intent === 'trip' && !a.cards.length && a.facts[0].k === 'Portugal été' && a.facts[0].v === '2 étapes' && a.actions[0].do === 'trip']] },
  { lang: 'fr', q: ['qu’est-ce que je dois emporter pour Hossegor ?'], was: 'une liste de spots', check: a => [['Matériel : eau de décembre ' + sea('hossegor', 11) + ' °C', a.intent === 'gear' && has(a, `eau autour de ${sea('hossegor', 11)} °C en moyenne`)]] },
  { lang: 'fr', q: ['Comment installer l’app sur Android ?'], was: '« Je ne trouve pas « Android » dans le catalogue »', check: a => [
    ['Aide sur l’app, sans « lieu introuvable »', a.intent === 'help' && has(a, 'App Store') && has(a, 'oceanbuddy.app') && !has(a, 'Je ne trouve pas')]] },
  { lang: 'fr', q: ['Comment je fais pour réserver un hôtel sur Booking ?'], was: '« Je ne trouve pas « Booking » dans le catalogue »', check: a => [['Poulpy dit ce que l’app ne fait pas, puis ce qu’il sait donner', a.intent === 'outside' && /^Ocean Buddy ne réserve rien/.test(H.strip(a.text[0]))]] },
  { lang: 'fr', q: ['Tu peux m’aider à trouver un billet d’avion pas cher pour Bali ?'], was: 'des prix de nuit, sans un mot sur les vols', check: a => [['« Ocean Buddy ne cherche pas de vols », puis le repère de prix de la nuit', /^Ocean Buddy ne cherche pas de vols et ne réserve rien à ta place\./.test(H.strip(a.text[0])) && a.cards.length > 0]] },

  { part: 'Relecture du 3 décembre : relances, répétitions, recherches sans résultat', lang: 'fr', q: ['où partir ?', 'où partir ?', 'où partir ?'], was: 'trois fois les mêmes cartes', check: a => [['La même recherche avance d’une page : une phrase de suite, et d’autres spots', /^(En voilà d’autres\.|Et trois de plus\.|La suite de ma liste\.|Je t’en montre d’autres\.)$/.test(H.strip(a.text[0])) && a.cards.length === 3]] },
  { lang: 'fr', q: ['où partir ?', 'une autre idée ?', 'encore'], was: '« hors de mon océan »', check: a => [['« Encore » : la page suivante', a.intent === 'where' && a.cards.length === 3]] },
  { lang: 'fr', q: ['Hossegor', 'dis-m’en plus'], was: 'le Quiksilver Pro France raconté deux fois de suite', check: a => [['Le même fait n’est dit qu’une fois', (H.plain(a).match(/Quiksilver Pro France/g) || []).length === 1]] },
  { lang: 'es', q: ['¿Dónde puedo surfear en Portugal en octubre?', '¿y para principiantes?', 'el segundo'], was: '« je n’ai pas la réponse »', check: a => [['Un seul spot montré : Poulpy le dit', has(a, 'Solo te he enseñado uno.')]] },
  { lang: 'fr', q: ['Quand partir à Hossegor ?', 'c’est dangereux ?', 'dis-m’en plus', 'dis-m’en plus'], was: '« je n’ai pas la réponse »', check: a => [['Quand tout est dit, Poulpy le dit et propose une suite', a.intent === 'done' && has(a, 'Tu veux d’autres spots du même pays ?')]] },
  { lang: 'fr', q: ['oui'], was: '« je n’ai pas la réponse »', check: a => [['« Oui » sans proposition : une relance, avec les suggestions de départ', a.intent === 'yes' && a.chips.length === 3]] },
  { lang: 'fr', q: ['Je pars en Grèce en octobre, où surfer ?'], was: '« aucun spot ne correspond », sans rien d’autre', check: a => { const list = D.spots.filter(s => s.country === 'Grèce'); return [
    ['Poulpy dit ce qui existe : ' + list.length + ' spots en Grèce, aucun avec du surf', !list.some(s => s.sports.includes('surf')) && has(a, `Grèce : ${list.length} spots dans le catalogue (`) && has(a, 'Pas de surf.')],
    ['Suggestions par sport présent en Grèce', a.chips.filter(c => c.act.act).length >= 2 && a.chips.filter(c => c.act.act).every(c => list.some(s => s.sports.includes(c.act.act)))]]; } },
  { lang: 'fr', q: ['Quels spots au Japon pour le kitesurf en août ?'], was: '« aucun spot ne correspond », sans alternative', check: a => [['Le Japon a ' + D.spots.filter(s => s.country === 'Japon').length + ' spots, aucun de kitesurf', has(a, `Japon : ${D.spots.filter(s => s.country === 'Japon').length} spots dans le catalogue (`) && has(a, 'Pas de kitesurf.')]] },
  { lang: 'fr', q: ['Je pars à Zanzibar en mai'], was: '« mai, Zanzibar : aucun spot du catalogue ne correspond »', check: a => [
    ['Les 3 spots de Zanzibar sont montrés quand même, avec leur saison (data/seasons.json)', a.cards.length === 3 && a.cards.every(c => /Zanzibar/.test(spot(c.id).loc) && !D.seasons[c.id].includes(4) && /^En saison /.test(c.lines[0]))]] },
  { lang: 'fr', q: ['Je cherche un spot où l’eau est à 30 degrés en février'], was: 'un spot à 21 °C', check: a => [['Chaque spot est à 29 °C ou plus en février (spot-climate-lite.js)', a.cards.length > 0 && a.cards.every(c => sea(c.id, 1) >= 29)]] },
  { lang: 'en', q: ['I want to go somewhere warm in January with a small budget'], was: 'le budget ignoré', check: a => [['Eau chaude (24 °C ou plus en janvier) et prix de la nuit sur chaque carte', a.intent === 'where' && a.cards.every(c => sea(c.id, 0) >= 24 && c.lines.some(l => /^From \d+ € per night$/.test(l)))]] },
  { lang: 'fr', q: ['requins à la Réunion, c’est dangereux ?'], was: 'un titre, puis le numéro et les conseils mêlés', check: a => [
    ['Seulement des consignes de sécurité du guide du pays (country-guide.fr.json), mot pour mot', a.facts.length === 2 && a.facts.every(f => Object.values(D.guide.fr['La Réunion'].sports).some(x => x.tips.includes(f.v)))],
    ['Le numéro après la liste (' + call('La Réunion') + '), le pays nommé une fois, deux suggestions', H.strip(a.after[0]).startsWith('En cas d’urgence, appelle le ' + call('La Réunion') + '.') && a.chips.length === 2]] },
  { lang: 'fr', q: ['Quand partir à Lacanau ?'], was: '« le meilleur créneau tombe de juillet à mai »', check: a => [['Onze mois de bonne saison : Poulpy nomme le mois qui manque', has(a, 'Lacanau Océan (surf) : presque toute l’année, sauf en juin.')]] },
  { lang: 'en', q: ['what is a rip current?'], was: '« A baïne is a tidal pool… »', check: a => [['Une définition sans mot français', /^A rip current pulls water from the beach out to sea\./.test(H.strip(a.text[0])) && !has(a, 'baïne')]] },
  { lang: 'fr', q: ['je suis allergique aux méduses, où aller ?'], was: '« Sors de l’eau, préviens les sauveteurs »', check: a => [['Pas un accident : un médecin avant de partir, et les lignes de danger des fiches', has(a, 'Vois ça avec un médecin avant de partir.') && !has(a, 'Sors de l’eau')]] }
];
const call = c => D.app.countryEmergency(c).call;

let failed = 0;
const out = ['# Poulpy v17 : essais', '',
  'Questions posées au moteur (`poulpy-brain.js`) branché sur les vraies données de l’app, le 3 décembre 2026 à 10 h (date fixée).',
  'Chaque fait annoncé est recalculé à part depuis sa source, puis comparé à la réponse. Ce fichier est écrit par `node scripts/poulpy-essais.cjs` ;',
  '`node scripts/poulpy-essais.cjs --check` échoue si une vérification ne passe plus.', '',
  'Une ligne qui commence par `[carte]` est une carte de spot avec photo, `[boutons]` les boutons d’action, `[suggestions]` les relances proposées.', ''];
ESSAIS.forEach((e, i) => {
  const g = H.makeGuide({ lang: e.lang, now: NOW, user: e.user || {}, screen: e.screen, trips: e.trips });
  g.greet();
  let a = null;
  for (const q of e.q) a = g.reply(q);
  const checks = e.check(a);
  if (e.part) out.push(`# ${e.part}`, '', 'Questions de la relecture du 3 décembre 2026. « Avant » rappelle ce que Poulpy répondait ; la réponse affichée est celle d’aujourd’hui.', '');
  out.push(`## ${i + 1}. ${e.q[e.q.length - 1]}`, '');
  out.push(`Langue : ${e.lang}.` + (e.q.length > 1 ? ' Suite de : ' + e.q.slice(0, -1).map(q => '« ' + q + ' »').join(', puis ') + '.' : '') + (e.user ? ' Profil : niveau ' + e.user.level + '.' : '')
    + (e.screen && e.screen.spot ? ' Écran : fiche de ' + spot(e.screen.spot).name + '.' : '') + (e.trips ? ' Voyage enregistré : « ' + e.trips[0].name + ' ».' : '') + (e.was ? ' Avant : ' + e.was + '.' : ''), '');
  out.push('```text', H.plain(a), '```', '');
  for (const [what, ok] of checks) { if (!ok) failed++; out.push(`- ${ok ? 'Vérifié' : 'ÉCHEC'} : ${what}`); }
  out.push('');
});
const total = ESSAIS.reduce((n, e) => n + 1, 0);
out.splice(2, 0, `**${total} essais, ${failed ? failed + ' vérification(s) en échec' : 'toutes les vérifications passent'}.**`, '');
if (process.argv.includes('--check')) { console.log(`${total} essais, ${failed} échec(s)`); process.exit(failed ? 1 : 0); }
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'poulpy', 'ESSAIS.md'), out.join('\n') + '\n');
console.log(`${total} essais écrits dans docs/poulpy/ESSAIS.md, ${failed} vérification(s) en échec`);
if (failed) process.exitCode = 1;
