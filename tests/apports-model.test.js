'use strict';
// « Ajouté par les membres » : modèle pur (apports-model.js), d'après server/ob-api/APPORTS-CONTRAT.md.
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const A=require('../apports-model.js');

/* Exemples de tests seulement (contrat § 0.5 : aucun faux contenu servi). */
const H1='0f1e2d3c4b5a69788796',H2='a1b2c3d4e5f6a7b8c9d0';
const ID1='c_8f2c41d09a7b4e6f',ID2='c_'+'b'.repeat(16),ID3='c_'+'d'.repeat(16),ID4='c_'+'e'.repeat(16);
const info=(o={})=>({id:ID1,type:'info',rubrique:'parking',nature:'ajout',origine:'jy_etais',texte:'Le parking du nord est gratuit avant 9 h, payant ensuite.',
  auteur:{h:H1,pseudo:null,verifie:false},date:'2026-12-14',verifieLe:'2026-12-15',mercis:2,monMerci:false,mien:false,...o});
const com=(o={})=>({id:ID2,type:'commentaire',rubrique:null,nature:null,origine:null,texte:'Très beau spot au lever du jour, peu de monde en semaine.',
  auteur:{h:H2,pseudo:'Lea_surf',verifie:false},date:'2026-12-13',verifieLe:'2026-12-14',mercis:0,monMerci:false,mien:false,...o});
const liste=(o={})=>({spot:'hossegor',ouvert:true,total:{info:1,commentaire:1},apports:[info(),com()],suite:null,...o});

test('fermé par défaut : serveur fermé, injoignable ou douteux = rien à afficher',()=>{
  for(const d of [null,undefined,{},{ouvert:'true'},{ouvert:1},[],'ouvert',{spot:'hossegor',ouvert:false,apports:[info()]}])
    assert.deepEqual(A.lireListe(d,'hossegor'),{ouvert:false});
  assert.deepEqual(A.lireListe(liste({spot:'biarritz'}),'hossegor'),{ouvert:false},'réponse d un autre spot');
  assert.deepEqual(A.lireEtat({}),{ouvert:false});
  assert.deepEqual(A.lireMiens(null),{ouvert:false});
  assert.deepEqual(A.vue(A.lireListe(null)),{etat:'ferme'},'fermé : aucune partie du service');
});

test('état du service : bornes du contrat, âge jamais sous 15 ans, relecture toujours active',()=>{
  const e=A.lireEtat({ouvert:true,relecture:false,ageMin:12,texteMax:5000,parJour:99,enAttenteMax:0});
  assert.deepEqual(e,{ouvert:true,relecture:true,ageMin:15,texteMax:500,parJour:5,enAttenteMax:10});
  assert.equal(A.lireEtat({ouvert:true,texteMax:300}).texteMax,300);
});

test('lecture champ par champ : rien d inventé, rien sans date de vérification',()=>{
  const l=A.lireListe(liste(),'hossegor');
  assert.deepEqual(l.apports.map(a=>a.id),[ID1,ID2]);
  assert.deepEqual(Object.keys(l.apports[0]),['id','type','rubrique','nature','origine','texte','auteur','date','verifieLe','monMerci','mien']);
  assert.deepEqual(l.total,{info:1,commentaire:1});
  /* Champs en trop ignorés (jamais d'identifiant de compte ni d'heure qui traverse). */
  const sale=A.apportPublic(info({user_id:'u_1',cree_le:1765700000000,auteur:{h:H1,pseudo:null,email:'x@example.com'}}));
  assert.ok(!JSON.stringify(sale).includes('u_1')&&!JSON.stringify(sale).includes('example.com')&&!('cree_le' in sale));
  /* Écartés : sans vérification, en attente, type inconnu, info sans rubrique, texte trop long, auteur douteux, id d'un autre service. */
  for(const o of [{verifieLe:null},{verifieLe:undefined},{verifieLe:'bientôt'},{type:'article'},{rubrique:'bons_plans'},{nature:null},{origine:null},
    {texte:'x'.repeat(501)},{texte:'ab'},{texte:42},{auteur:{h:'pas-une-empreinte'}},{auteur:null},{id:'q_'+'a'.repeat(16)},{date:'hier'}])
    assert.equal(A.apportPublic(info(o)),null,JSON.stringify(o));
  /* Un commentaire n'a ni rubrique ni nature, même si le serveur en renvoyait. */
  const c=A.apportPublic(com({rubrique:'parking',nature:'correction',origine:'local'}));
  assert.deepEqual([c.rubrique,c.nature,c.origine],[null,null,'local']);
  /* Doublons retirés, le total ne descend jamais sous ce qui s'affiche, curseur contrôlé. */
  const d=A.lireListe(liste({apports:[info(),info(),com()],total:{info:0,commentaire:'9'},suite:'<script>'}),'hossegor');
  assert.deepEqual([d.apports.length,d.total,d.suite],[2,{info:1,commentaire:1},null]);
  assert.equal(A.lireListe(liste({suite:ID3}),'hossegor').suite,ID3);
  /* Spot fermé par la modération : une ligne, pas de liste. */
  assert.deepEqual(A.lireListe(liste({ferme:true}),'hossegor'),{ouvert:true,ferme:true,total:{info:0,commentaire:0},apports:[],suite:null});
  /* Texte toujours brut : rien n'est interprété. */
  assert.equal(A.apportPublic(com({texte:'<b>fort</b> courant'})).texte,'<b>fort</b> courant');
});

test('pages : la suite s ajoute sans doubler',()=>{
  const p1=A.lireListe(liste({suite:ID2}),'hossegor'),p2=A.lireListe(liste({apports:[com(),info({id:ID3,rubrique:'acces'})],suite:null}),'hossegor');
  const tout=A.ajouterPage(p1,p2);
  assert.deepEqual([tout.apports.map(a=>a.id),tout.suite],[[ID1,ID2,ID3],null]);
  assert.deepEqual(A.ajouterPage(p1,{ouvert:false}),p1);
  assert.deepEqual(A.ajouterPage(null,p2),{ouvert:false});
});

test('section affichée : fermée, spot fermé, invitation sans « 0 », infos par rubrique puis commentaires',()=>{
  assert.equal(A.vue(A.lireListe(liste({ferme:true}),'hossegor')).etat,'spot_ferme');
  const vide=A.vue(A.lireListe(liste({apports:[],total:{info:0,commentaire:0}}),'hossegor'));
  assert.equal(vide.etat,'vide');
  assert.deepEqual(vide.invitation,{titre:'Tu connais ce spot ?',texte:'Ajoute une info utile ou corrige la fiche. L’équipe relit avant de publier.'});
  assert.deepEqual(vide.boutons,{contribuer:'Contribuer',completer:'Compléter ou corriger cette fiche',commenter:'Laisser un commentaire'});
  assert.ok(!/\b0\b/.test(JSON.stringify(vide)),'jamais « 0 »');
  const l=A.lireListe(liste({apports:[info({id:ID3,rubrique:'dangers',nature:'correction',origine:'lu'}),com(),info(),info({id:ID4,rubrique:'acces',origine:'pro'})],total:{info:3,commentaire:1}}),'hossegor');
  const v=A.vue(l);
  assert.equal(v.etat,'plein');assert.equal(v.titre,'Ajouté par les membres');assert.equal(v.relu,'Chaque ajout est relu par l’équipe avant d’être publié.');
  assert.deepEqual(v.infos.groupes.map(g=>[g.rubrique,g.titre,g.apports.map(a=>a.id)]),[['acces','Accès',[ID4]],['parking','Parking',[ID1]],['dangers','Dangers',[ID3]]]);
  assert.deepEqual(v.commentaires.apports.map(a=>[a.id,a.auteurNom,a.marque,a.verifie]),[[ID2,'Lea_surf',null,'Vérifié le 14 décembre 2026']]);
  const [acces,parking,dangers]=v.infos.groupes.map(g=>g.apports[0]);
  assert.deepEqual([acces.marque,parking.marque,dangers.marque],['Du métier','Y était',null]);
  assert.deepEqual([parking.etiquette,dangers.etiquette],[null,'Correction']);
  assert.equal(parking.auteurNom,'Un membre');
  assert.equal(v.voirPlus,null);
  /* Seulement des commentaires : pas de bloc d'infos vide. */
  const vc=A.vue(A.lireListe(liste({apports:[com()]}),'hossegor'));
  assert.equal(vc.infos,null);assert.equal(vc.commentaires.apports.length,1);
  /* Masquer cet auteur : ses ajouts disparaissent pour moi ; s'il ne reste rien, l'invitation revient. */
  assert.deepEqual(A.vue(l,{masques:[H2]}).commentaires,null);
  assert.equal(A.vue(l,{masques:[H1,H2]}).etat,'vide');
  /* Date : dans la langue, ou par la fonction de l'app ; une fonction en erreur garde le défaut. */
  assert.equal(A.vue(l,{lang:'en'}).commentaires.apports[0].verifie,'Vérifié le December 14, 2026');
  assert.equal(A.vue(l,{jour:()=>'14/12'}).commentaires.apports[0].verifie,'Vérifié le 14/12');
  assert.equal(A.vue(l,{jour:()=>{throw Error('x');}}).commentaires.apports[0].verifie,'Vérifié le 14 décembre 2026');
  assert.equal(A.vue(l,{traduire:s=>s==='Vérifié le {0}'?'Checked on {0}':s,lang:'en'}).commentaires.apports[0].verifie,'Checked on December 14, 2026');
  assert.equal(A.vue(A.lireListe(liste({suite:ID3}),'hossegor')).voirPlus,'Voir plus');
});

test('formulaire : choix fermés du contrat, origine obligatoire pour une info seulement',()=>{
  const f=A.formulaire('info');
  assert.equal(f.titre,'Compléter ou corriger cette fiche');
  assert.deepEqual(f.rubriques.choix.map(c=>c.v),A.RUBRIQUES);
  assert.deepEqual(f.rubriques.choix.map(c=>c.libelle),['Accès','Parking','Dangers','Meilleure période','Matériel','Sur place','Niveau','Autre']);
  assert.deepEqual(f.natures,[{v:'ajout',libelle:'J’ajoute une info'},{v:'correction',libelle:'Je corrige une erreur'}]);
  assert.deepEqual(f.origines.choix.map(c=>c.libelle),['J’y étais','Je suis du coin','C’est mon métier','Je l’ai lu']);
  assert.equal(f.origines.obligatoire,true);assert.deepEqual([f.texteMin,f.texteMax],[3,500]);
  const c=A.formulaire('commentaire');
  assert.deepEqual([c.titre,c.rubriques,c.natures,c.origines.obligatoire],['Laisser un commentaire',null,null,false]);
  assert.equal(c.envoye.titre,'Merci ! Ton ajout est en relecture.');
  assert.equal(c.envoye.texte,'Il sera publié après vérification. Tu peux le suivre dans « Mes ajouts ».');
});

test('envois : contrôlés avant de partir, le serveur refait tout',()=>{
  const id=A.nouvelId(crypto.randomBytes);
  assert.match(id,/^c_[0-9a-f]{16}$/);
  const base={id,spot:'hossegor',type:'info',rubrique:'parking',nature:'ajout',origine:'jy_etais',texte:'  Le parking du nord\nest gratuit avant 9 h.  '};
  assert.deepEqual(A.corpsApport(base),{ok:true,corps:{id,spot:'hossegor',type:'info',langue:'fr',rubrique:'parking',nature:'ajout',origine:'jy_etais',texte:'Le parking du nord est gratuit avant 9 h.',signe:false}});
  for(const [o,erreur] of [[{id:'c_court'},'champ_invalide'],[{id:'q_'+'a'.repeat(16)},'champ_invalide'],[{type:'article'},'champ_invalide'],[{spot:'A B'},'spot_inconnu'],
    [{rubrique:'bons_plans'},'champ_invalide'],[{nature:undefined},'champ_invalide'],[{origine:null},'champ_invalide'],[{signe:true,aPseudo:false},'pseudo_requis']])
    assert.equal(A.corpsApport({...base,...o}).erreur,erreur,JSON.stringify(o));
  assert.deepEqual(A.corpsApport({...base,texte:'ab'}),{ok:false,erreur:'texte_refuse',raison:'longueur'});
  assert.deepEqual(A.corpsApport({...base,texte:'x'.repeat(501)}),{ok:false,erreur:'texte_refuse',raison:'longueur'});
  assert.equal(A.corpsApport({...base,texte:'é'.repeat(500)}).ok,true);
  assert.equal(A.corpsApport({...base,signe:true,aPseudo:true}).corps.signe,true);
  /* Commentaire : ni rubrique ni nature ; origine facultative. */
  const c={id,spot:'hossegor',type:'commentaire',texte:'Très beau spot au lever du jour.'};
  assert.deepEqual(A.corpsApport(c).corps,{id,spot:'hossegor',type:'commentaire',langue:'fr',texte:'Très beau spot au lever du jour.',signe:false});
  assert.equal(A.corpsApport({...c,origine:'local'}).corps.origine,'local');
  for(const o of [{rubrique:'parking'},{nature:'ajout'},{origine:'internet'}])assert.equal(A.corpsApport({...c,...o}).erreur,'champ_invalide',JSON.stringify(o));
  assert.deepEqual(A.corpsRetirer(ID1),{ok:true,corps:{id:ID1}});assert.equal(A.corpsRetirer('x').ok,false);
  assert.deepEqual(A.corpsMerci(ID1,true),{ok:true,corps:{apport:ID1,merci:true}});
  assert.deepEqual(A.corpsMerci(ID1).corps,{apport:ID1,merci:false});
  assert.deepEqual(A.corpsSignalement(ID1,'faux','  Le parking est payant.  ').corps,{apport:ID1,motif:'faux',precision:'Le parking est payant.'});
  assert.deepEqual(A.corpsSignalement(ID1,'pub').corps,{apport:ID1,motif:'pub'});
  assert.equal(A.corpsSignalement(ID1,'local').ok,false);assert.equal(A.corpsSignalement('a_'+'a'.repeat(16),'faux').ok,false);
  assert.equal(A.corpsSignalement(ID1,'autre','x'.repeat(400)).corps.precision.length,300);
  assert.deepEqual(A.corpsMasquerAuteur(ID1),{ok:true,corps:{apport:ID1}});
  assert.deepEqual(A.lireEnvoi({id:ID1,etat:'attente'}),{id:ID1,etat:'attente'});
  for(const d of [null,{id:ID1},{id:'x',etat:'attente'},{id:ID1,etat:'publie'}])assert.equal(A.lireEnvoi(d),null);
});

test('merci et retrait appliqués à la lecture, sans la modifier',()=>{
  const l=A.lireListe(liste(),'hossegor');
  /* Réponse du serveur : {ok, merci}, sans nombre (GENS-CONTRAT.md § 2.5). Seul l'état du bouton change. */
  const m=A.appliquerMerci(l,ID1,{ok:true,merci:true});
  assert.deepEqual([m.apports[0].monMerci,l.apports[0].monMerci],[true,false]);
  assert.equal(A.appliquerMerci(m,ID1,{ok:true,merci:false}).apports[0].monMerci,false);
  assert.equal(A.appliquerMerci(l,ID1,{ok:false}),l);assert.equal(A.appliquerMerci(l,ID1,{ok:true,merci:'true'}),l);
  const r=A.sansApport(l,ID1);
  assert.deepEqual([r.apports.map(a=>a.id),r.total,l.apports.length],[[ID2],{info:0,commentaire:1},2]);
  assert.equal(A.sansApport(l,ID3),l);
});

test('mes ajouts : état lisible, motif d un refus',()=>{
  const m=A.lireMiens({ouvert:true,apports:[
    {id:ID1,spot:'hossegor',type:'info',rubrique:'parking',nature:'ajout',origine:'jy_etais',texte:'Parking gratuit avant 9 h.',signe:true,etat:'visible',motif:null,mercis:2,creeLe:'2026-12-14',verifieLe:'2026-12-15'},
    {id:ID2,spot:'hossegor',type:'commentaire',texte:'Un commentaire.',signe:false,etat:'refuse',motif:'delai',mercis:0,creeLe:'2026-11-01',verifieLe:null},
    {id:ID3,spot:'hossegor',type:'commentaire',texte:'Un autre.',etat:'inconnu',motif:'<b>',creeLe:'2026-12-14'},
    {id:'x',spot:'hossegor',type:'info'},{id:ID4,spot:'A B',type:'info'},{id:ID4,spot:'hossegor',type:'article'}]});
  assert.deepEqual(m.apports.map(a=>[a.id,a.etat,a.motif,a.verifieLe]),[[ID1,'visible',null,'2026-12-15'],[ID2,'refuse','delai',null],[ID3,'attente',null,null]]);
  assert.deepEqual(A.etatAffiche(m.apports[0]),{etat:'visible',libelle:'Publié',detail:null});
  assert.deepEqual(A.etatAffiche(m.apports[1]),{etat:'refuse',libelle:'Refusé',detail:'Pas relu à temps. Tu peux le proposer à nouveau.'});
  assert.deepEqual(A.etatAffiche(m.apports[2]),{etat:'attente',libelle:'En relecture',detail:'Chaque ajout est relu par l’équipe avant d’être publié.'});
  assert.equal(A.etatAffiche({etat:'refuse',motif:'danger'}).detail,'Refusé à la relecture.');
  assert.equal(A.etatAffiche({etat:'masque'}).libelle,'Masqué');
});

test('issues du serveur : fermé = rien, plein, relecture saturée, messages du contrat',()=>{
  assert.equal(A.issue(503,{error:'apports_fermes'}).etat,'ferme');
  assert.equal(A.issue(503,{}).etat,'ferme');
  assert.deepEqual([A.issue(503,{error:'apports_pleins'}).etat,A.issue(503,{error:'apports_pleins'}).message],['plein','Trop de demandes aujourd’hui. Réessaie demain.']);
  assert.equal(A.issue(503,{error:'file_pleine'}).message,'Beaucoup d’ajouts attendent déjà une relecture. Réessaie dans quelques jours.');
  assert.equal(A.issue(409,{error:'apports_en_attente'}).message,'Tu as déjà 10 ajouts en relecture. Attends qu’ils soient relus.');
  assert.equal(A.issue(409,{error:'deja_propose'}).message,'Tu as déjà proposé ce texte sur ce spot.');
  assert.equal(A.issue(403,{error:'propre_apport'}).message,'C’est ton propre ajout.');
  assert.equal(A.issue(403,{error:'spot_ferme'}).message,'Les ajouts sont fermés sur ce spot.');
  assert.equal(A.issue(404,{error:'introuvable'}).message,'Cet ajout n’est plus disponible.');
  assert.equal(A.issue(401,{}).etat,'compte');assert.equal(A.issue(403,{error:'profil_requis'}).etat,'profil');
  assert.equal(A.issue(403,{error:'compte_restreint'}).etat,'restreint');assert.equal(A.issue(429,{}).etat,'limite');
  const t=A.issue(422,{error:'texte_refuse',raison:'telephone'});
  assert.deepEqual([t.etat,t.raison,t.message],['texte','telephone','Les numéros de téléphone ne sont pas acceptés.']);
  assert.equal(A.issue(201,{}).ok,true);
});

test('textes : simples, sans mention d IA, sans tiret long ; le modèle correspond au serveur',()=>{
  for(const s of A.textes()){
    assert.ok(!/\bIA\b|intelligence artificielle|\bAI\b/.test(s),s);
    assert.ok(!s.includes('—')&&!s.includes('–'),s);
    assert.ok(!/\b(meilleur|top)\b/i.test(s)||s==='Meilleure période',s);
  }
  /* Les listes fermées sont celles du serveur (src/apports.js). */
  const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','server','ob-api','src','apports.js'),'utf8');
  for(const [nom,l] of [['TYPES_APPORT',A.TYPES],['RUBRIQUES',A.RUBRIQUES],['NATURES',A.NATURES],['ORIGINES',A.ORIGINES]]){
    const m=src.match(new RegExp('export const '+nom+'\\s*=\\s*(\\[[^\\]]*\\])'));
    assert.ok(m,nom);assert.deepEqual(JSON.parse(m[1].replace(/'/g,'"')),l,nom);
  }
  assert.match(src,new RegExp('export const APPORT_MAX\\s*=\\s*'+A.TEXTE_MAX+'\\b'));
});

/* ---------- Contenu des gens, lot (a) côté app (server/ob-api/GENS-CONTRAT.md) ---------- */

test('point 1, langue : envoyée avec CHAQUE apport, info et commentaire compris ; la langue de l’interface par défaut',()=>{
  const id=A.nouvelId(crypto.randomBytes);
  const info={id,spot:'hossegor',type:'info',rubrique:'acces',nature:'ajout',origine:'local',texte:'Accès par le chemin du nord.'};
  const com={id,spot:'hossegor',type:'commentaire',texte:'Très beau spot au lever du jour.'};
  for(const base of [info,com]){
    /* Sans langue : le français, langue source de l'app (jamais un envoi sans langue, le serveur répondrait 400). */
    assert.equal(A.corpsApport(base).corps.langue,'fr',base.type);
    for(const [l,attendu] of [['fr','fr'],['en','en'],['es','es'],['en-GB','en'],['es-419','es'],['pt_BR','pt'],['PT','pt'],['nb','no'],
      ['xx','fr'],['',  'fr'],[null,'fr'],[42,'fr'],['zh-Hans','zh']])
      assert.equal(A.corpsApport({...base,langue:l}).corps.langue,attendu,base.type+' '+String(l));
  }
  /* La liste fermée est celle du serveur (src/langues.js, LANGUES : 30 langues). */
  const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','server','ob-api','src','apports.js'),'utf8');
  /* Depuis le lot (c), la liste vit dans src/langues.js (apports.js la réexporte). */
  const srcL=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','server','ob-api','src','langues.js'),'utf8');
  assert.match(src,/import \{ LANGUES \} from "\.\/langues\.js";/);
  const m=srcL.match(/export const LANGUES\s*=\s*(\[[^\]]*\])/);
  assert.ok(m);assert.deepEqual(JSON.parse(m[1]),A.LANGUES);assert.equal(A.LANGUES.length,30);
  /* Le serveur la rend obligatoire : la règle est bien dans son code. */
  assert.match(src,/if \(!LANGUES\.includes\(body\.langue\)\) throw new HttpError\(400, "champ_invalide"\);/);
});

test('point 4, « Merci » : aucun nombre lu ni affiché, seulement l’état du bouton (monMerci)',()=>{
  /* Un serveur plus ancien renvoie encore « mercis » : il n'est jamais lu. */
  const l=A.lireListe(liste({apports:[info({mercis:12,monMerci:true}),com({mercis:3})]}),'hossegor');
  for(const a of l.apports)assert.ok(!('mercis' in a),'aucun nombre dans la lecture');
  assert.deepEqual(l.apports.map(a=>a.monMerci),[true,false]);
  const v=A.vue(l);
  assert.ok(!/mercis/.test(JSON.stringify(v)),'aucun nombre dans la section affichée');
  /* POST /apports/merci : {ok, merci} ; un nombre en trop est ignoré, jamais recopié. */
  const m=A.appliquerMerci(l,ID2,{ok:true,merci:true,mercis:99});
  assert.equal(m.apports[1].monMerci,true);assert.ok(!('mercis' in m.apports[1]));
  /* Mes ajouts : aide (au moins un « Merci »), jamais un nombre. */
  const miens=A.lireMiens({ouvert:true,apports:[{id:ID1,spot:'hossegor',type:'commentaire',texte:'Un commentaire.',etat:'visible',aide:true,mercis:5,creeLe:'2026-12-14'},
    {id:ID2,spot:'hossegor',type:'commentaire',texte:'Un autre.',etat:'visible',creeLe:'2026-12-14'}]});
  assert.deepEqual(miens.apports.map(a=>[a.aide,'mercis' in a]),[[true,false],[false,false]]);
  /* L'écran ne lit plus de nombre de « Merci ». */
  const js=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','contrib.js'),'utf8');
  assert.ok(!/\.mercis\b/.test(js),'contrib.js ne lit aucun nombre de « Merci »');
});

test('signé : le serveur ne rend que le mois (G4) ; l’apport reste affiché, « Vérifié en décembre 2026 »',()=>{
  const signe=com({auteur:{h:H2,pseudo:'Lea_surf',verifie:false},date:'2026-12',verifieLe:'2026-12'});
  const a=A.apportPublic(signe);
  assert.ok(a);assert.deepEqual([a.date,a.verifieLe,a.auteur.pseudo],['2026-12','2026-12','Lea_surf']);
  const v=A.vue(A.lireListe(liste({apports:[signe]}),'hossegor'));
  assert.equal(v.commentaires.apports[0].verifie,'Vérifié en décembre 2026');
  assert.equal(A.vue(A.lireListe(liste({apports:[signe]}),'hossegor'),{lang:'en',traduire:s=>s==='Vérifié en {0}'?'Checked in {0}':s}).commentaires.apports[0].verifie,'Checked in December 2026');
  for(const d of ['2026-13','2026-1','2026','12-2026'])assert.equal(A.apportPublic(com({verifieLe:d})),null,d);
});

test('point 3, erreurs du contrat : un message humain en français simple, sans code ni jargon',()=>{
  const cas=[[400,'lieu_inconnu','Ce lieu n’est pas dans le catalogue.'],
    [400,'lien_requis','Coche la case « Je n’ai aucun lien avec cet établissement » pour envoyer.'],
    [403,'autopromotion','Tu ne peux ni recommander ni critiquer un établissement auquel tu es lié (ton travail, un proche, un paiement).'],
    [403,'type_ferme','Ce type d’ajout n’est pas encore ouvert.'],
    [403,'compte_banni','Ce compte ne peut plus écrire sur Ocean Buddy. Écris-nous si tu penses que c’est une erreur.'],
    [403,'compte_ferme','Ce compte est fermé : il ne peut plus rien publier.'],
    [403,'regles_requises','Les règles ont changé : relis-les et accepte-les pour continuer.'],
    [403,'age_requis','Réponds d’abord à la question sur ton âge, dans ton profil public.']];
  for(const [s,code,message] of cas){
    const i=A.issue(s,{error:code});
    assert.equal(i.message,message,code);assert.equal(i.ok,false);
    assert.ok(!/[a-z]+_[a-z]+|\b(40\d|HTTP|erreur \d)/i.test(i.message),'pas de code dans le message : '+i.message);
  }
  /* Règles et âge : le bouton du profil (« Mettre à jour mon profil ») suit le message. */
  assert.deepEqual(['regles_requises','age_requis'].map(c=>[A.issue(403,{error:c}).etat,A.issue(403,{error:c}).code]),[['profil','regles_requises'],['profil','age_requis']]);
  assert.equal(A.issue(403,{error:'profil_requis'}).code,'profil_requis');
  /* Texte refusé : chaque raison du filtre du serveur a son message. */
  const filtre=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','server','ob-api','src','retours-filtre.js'),'utf8');
  const corps=filtre.slice(filtre.indexOf('export function filtrerConseil'),filtre.indexOf('\n}',filtre.indexOf('export function filtrerConseil')));
  const raisons=[...new Set([...corps.matchAll(/raison: "([a-z_]+)"/g)].map(m=>m[1]))];
  assert.ok(raisons.length>=6,raisons.join(','));
  for(const r of [...raisons,'doublon']){
    const t=A.issue(422,{error:'texte_refuse',raison:r});
    assert.equal(t.raison,r,r);assert.equal(t.etat,'texte');assert.ok(t.message.length>10&&!/_/.test(t.message),r);
  }
});

test('relecture : le script d’essai local envoie la langue avec chacun de ses apports (le serveur la rend obligatoire)',()=>{
  const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','scripts','apports-essai.mjs'),'utf8');
  const envois=src.split('\n').filter(l=>/'POST', '\/api\/v1\/apports'/.test(l));
  assert.ok(envois.length>=3,'les envois du script sont trouvés');
  for(const l of envois)assert.match(l,/langue: 'fr'/,l.trim());
});
