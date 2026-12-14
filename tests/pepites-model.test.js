'use strict';
// « Pépites et spots secrets » : modèle pur (pepites-model.js), d'après TRIBU-CONTRAT.md partie B.
const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('../pepites-model.js');

/* Exemples de tests seulement (contrat § 0.4 : aucun faux contenu servi). */
const H='0123456789abcdef0123',G1='g_'+'1'.repeat(16),G2='g_'+'2'.repeat(16),PH='p_'+'a'.repeat(16),T1='t_'+'9'.repeat(16),D1='d_'+'5'.repeat(16);
const photo={id:PH,url:'/api/v1/pepites/photo?id='+PH};
const pep=(o={})=>({id:G1,categorie:'manger',texte:'Crêpes au comptoir, ouvert tôt.',distanceKm:2,photo,auteur:{h:H,pseudo:'Lea_surf',verifie:false},mercis:4,monMerci:false,tribu:false,mienne:false,...o});
const sec=(o={})=>({id:G2,ambiance:'sauvage',activite:'surf',niveauMin:'intermediaire',danger:'courant_fort',texte:'Pic de sable derrière la dune.',
  region:'Hossegor',zone:{lat:43.68,lon:-1.45,rayon:4120},photo,auteur:{h:H,pseudo:null,verifie:false},mercis:1,acces:'aucun',peutDemander:false,pourquoi:'retours',...o});
const liste=(o={})=>({spot:'hossegor',ouvert:true,pepites:[pep()],secrets:[sec()],gardien:{pseudo:'Lea_surf',mercis:7},...o});
const HOSSEGOR=[43.664,-1.445];

test('fermé par défaut : serveur fermé, injoignable ou douteux = rien à afficher',()=>{
  for(const d of [null,undefined,{},{ouvert:'true'},[],{spot:'hossegor',ouvert:false,pepites:[pep()]}])assert.deepEqual(P.lireListe(d,'hossegor'),{ouvert:false});
  assert.deepEqual(P.lireListe(liste({spot:'biarritz'}),'hossegor'),{ouvert:false});
  assert.deepEqual(P.lireEtat(null),{ouvert:false});
  assert.deepEqual(P.lireMiennes({}),{ouvert:false});
  assert.deepEqual(P.lireDemandes(null),{ouvert:false});
  assert.deepEqual(P.vueSpot(P.lireListe(null)),{etat:'ferme'});
});

test('position exacte : JAMAIS dans une liste ni dans une vignette, même si le serveur l envoyait',()=>{
  const fuite={lat:43.67213,lon:-1.44321,position:{lat:43.67213,lon:-1.44321},zone_lat:43.68,user_id:'u1',email:'a@b.c'};
  const l=P.lireListe(liste({pepites:[pep(fuite)],secrets:[sec(fuite)]}),'hossegor');
  assert.equal(l.pepites.length,1);assert.equal(l.secrets.length,1);
  const v=P.vueSpot(l,{niveau:'expert'});
  for(const x of [l,v]){
    const s=JSON.stringify(x);
    for(const k of ['"position"','"user_id"','"email"','"zone_lat"','43.67213','-1.44321'])assert.ok(!s.includes(k),k);
  }
  assert.ok(!('lat' in l.pepites[0])&&!('zone' in l.pepites[0]),'une pépite n a qu une distance');
});

test('secret : un cercle sur la grille de 0,01°, de 3 à 5 km, jamais un point',()=>{
  const s=P.lireListe(liste()).secrets[0];
  assert.deepEqual(s.zone,{lat:43.68,lon:-1.45,rayon:4120});
  const v=P.vueSecret(s);
  assert.deepEqual(v.cercle,{lat:43.68,lon:-1.45,rayonM:4120});
  assert.ok(!('point' in v)&&!('lat' in v));
  /* Centre hors grille (peut-être le vrai point), rayon hors bornes ou absent : le secret est écarté. */
  for(const zone of [{lat:43.67213,lon:-1.45,rayon:4000},{lat:43.68,lon:-1.45,rayon:2999},{lat:43.68,lon:-1.45,rayon:5001},null,{lat:95,lon:0,rayon:4000}])
    assert.equal(P.lireListe(liste({secrets:[sec({zone})]})).secrets.length,0,JSON.stringify(zone));
  assert.equal(P.zoneFloue({lat:-0.07,lon:179.99,rayon:3000}).lon,179.99);
});

test('position exacte : seulement par lirePosition, pour ce secret',()=>{
  assert.deepEqual(P.lirePosition({id:G2,lat:43.67213,lon:-1.44321},G2),{id:G2,lat:43.67213,lon:-1.44321});
  assert.equal(P.lirePosition({id:G1,lat:43.6,lon:-1.4},G2),null);
  assert.equal(P.lirePosition({error:'introuvable'},G2),null);
  assert.equal(P.lirePosition({id:G2,lat:91,lon:0},G2),null);
});

test('sécurité d un secret : niveau minimum, mention fixe, bandeau non fermable au-dessus du niveau',()=>{
  const s=P.lireListe(liste({secrets:[sec({niveauMin:'expert'})]})).secrets[0];
  const deb=P.vueSecret(s,{niveau:'debutant'});
  assert.equal(deb.surveillance,'Pas de surveillance connue. Jamais seul.');
  assert.equal(deb.niveauMin.libelle,'Niveau minimum : Expert');
  assert.equal(deb.prudence.fermable,false);
  assert.match(deb.prudence.texte,/expert/);
  assert.equal(P.vueSecret(s,{}).prudence.fermable,false,'niveau inconnu : prudence de débutant');
  assert.equal(P.vueSecret(s,{niveau:'expert'}).prudence,null);
  assert.equal(P.vueSecret(s,{niveau:'expert'}).surveillance,'Pas de surveillance connue. Jamais seul.','mention toujours là');
  assert.equal(P.prudence('debutant','debutant'),null);
});

test('demande à l auteur : bouton seulement si le serveur le permet, raison sinon, cadenas',()=>{
  const ferme=P.vueSecret(P.lireListe(liste()).secrets[0]);
  assert.equal(ferme.cadenas,true);assert.equal(ferme.emplacement,null);assert.equal(ferme.demande,null);
  assert.equal(ferme.pourquoi,'Il faut 3 sessions racontées depuis au moins 7 jours pour demander à l’auteur.');
  const peut=P.vueSecret(P.lireListe(liste({secrets:[sec({peutDemander:true,pourquoi:null})]})).secrets[0]);
  assert.equal(peut.demande.bouton,'Demander à l’auteur');
  for(const acces of ['accepte','tribu','auteur']){
    const v=P.vueSecret(P.lireListe(liste({secrets:[sec({acces,peutDemander:true})]})).secrets[0]);
    assert.equal(v.cadenas,false);assert.equal(v.emplacement.bouton,'Voir l’emplacement');assert.equal(v.demande,null,acces);
  }
  assert.equal(P.lireListe(liste({secrets:[sec({acces:'pirate'})]})).secrets[0].acces,'aucun');
  /* Aucun texte libre dans une demande. */
  assert.deepEqual(P.corpsDemande(D1,G2),{ok:true,corps:{id:D1,secret:G2}});
  assert.deepEqual(P.corpsDecision(D1,false),{ok:true,corps:{demande:D1,accepter:false}});
  assert.equal(P.corpsDecision(D1,'oui').ok,false);
});

test('vue du spot : invitations quand rien, jamais « 0 », gardien à partir de 5 « Merci »',()=>{
  const vide=P.vueSpot(P.lireListe(liste({pepites:[],secrets:[],gardien:null})));
  assert.equal(vide.etat,'vide');
  assert.equal(vide.invitations.pepites,'Tu connais un coin ? Ajoute une pépite.');
  assert.equal(vide.invitations.secrets,'Les spots secrets viennent des membres. Partage le tien avec ta tribu.');
  assert.ok(!/\b0\b/.test(JSON.stringify(vide)));
  const v=P.vueSpot(P.lireListe(liste()));
  assert.equal(v.etat,'plein');assert.equal(v.pepites[0].libelle,'Manger');assert.equal(v.pepites[0].distance,'2 km');
  assert.equal(v.gardien.pseudo,'Lea_surf');
  assert.equal(P.lireListe(liste({gardien:{pseudo:'Lea_surf',mercis:4}})).gardien,null);
  assert.equal(P.vueSpot(P.lireListe(liste()),{masques:[H]}).etat,'vide','auteur masqué');
});

test('pépite publique : photo validée obligatoire, distance de 1 à 30 km, catégorie fermée',()=>{
  const n=o=>P.lireListe(liste({pepites:[pep(o)]})).pepites.length;
  assert.equal(n({}),1);
  assert.equal(n({photo:null}),0);
  assert.equal(n({photo:{url:'https://exemple.com/a.jpg'}}),0);
  assert.equal(n({photo:{id:'p_'+'b'.repeat(16),url:photo.url}}),0,'id et adresse différents');
  assert.equal(n({distanceKm:0}),0);assert.equal(n({distanceKm:31}),0);
  assert.equal(n({categorie:'bar'}),0);
  assert.equal(n({texte:'a'.repeat(91)}),0);
});

test('dépôt : corps du contrat, position arrondie, 30 km au plus, photo déclarée',()=>{
  const base={id:G2,spot:'hossegor',type:'secret',ambiance:'sauvage',activite:'surf',niveauMin:'intermediaire',danger:'courant_fort',
    texte:'Pic de sable derrière la dune, meilleur à marée montante.',position:{lat:43.672134,lon:-1.443218},visibilite:'public',tribus:[T1],signe:true,photo:{type:'image/jpeg',octets:812345}};
  const r=P.corpsDepot(base,{spotPosition:HOSSEGOR});
  assert.equal(r.ok,true);
  assert.deepEqual(r.corps,{id:G2,spot:'hossegor',type:'secret',categorie:null,ambiance:'sauvage',activite:'surf',niveauMin:'intermediaire',danger:'courant_fort',
    texte:'Pic de sable derrière la dune, meilleur à marée montante.',position:{lat:43.67213,lon:-1.44322},visibilite:'public',tribus:[],signe:true,photo:{type:'image/jpeg',octets:812345}});
  assert.equal(P.corpsDepot({...base,position:{lat:44.0,lon:-1.44}},{spotPosition:HOSSEGOR}).erreur,'trop_loin');
  assert.equal(P.corpsDepot({...base,position:null}).erreur,'position_requise');
  assert.equal(P.corpsDepot({...base,photo:null}).erreur,'photo_requise');
  assert.equal(P.corpsDepot({...base,photo:{type:'image/gif',octets:10}}).erreur,'photo_type');
  assert.equal(P.corpsDepot({...base,photo:{type:'image/jpeg',octets:3145729}}).erreur,'photo_trop_lourde');
  assert.equal(P.corpsDepot({...base,texte:'a'.repeat(91)}).erreur,'texte_refuse');
  assert.equal(P.corpsDepot({...base,niveauMin:null}).erreur,'champ_invalide');
  assert.equal(P.corpsDepot({...base,visibilite:'tribu',tribus:[]}).erreur,'tribu_inconnue');
  assert.deepEqual(P.corpsDepot({...base,visibilite:'tribu',tribus:[T1,T1,'x']}).corps.tribus,[T1]);
  assert.equal(P.corpsDepot({...base,signe:true},{aPseudo:false}).erreur,'pseudo_requis');
  const pepite=P.corpsDepot({...base,id:G1,type:'pepite',categorie:'manger'});
  assert.equal(pepite.ok,true);
  assert.deepEqual([pepite.corps.ambiance,pepite.corps.activite,pepite.corps.niveauMin,pepite.corps.danger],[null,null,null,null]);
  assert.equal(P.corpsDepot({...base,type:'pepite',categorie:null}).erreur,'champ_invalide');
  const d=P.distanceKm([43.664,-1.445],[43.664,-1.0]);assert.ok(d>35&&d<36,String(d));
});

test('visibilité : rappelée avant chaque dépôt ; plus visible = retour en relecture',()=>{
  assert.deepEqual(P.rappelVisibilite('public','secret'),{visibilite:'public',libelle:'Public',texte:'Tout le monde verra la photo et une zone floue de 3 à 5 km. L’emplacement exact reste privé.'});
  assert.equal(P.rappelVisibilite('moi','pepite').libelle,'Moi seul');
  assert.equal(P.rappelVisibilite('n importe quoi','pepite').visibilite,'moi','par défaut, le plus discret');
  assert.equal(P.plusVisible('moi','public'),true);assert.equal(P.plusVisible('public','tribu'),false);
  assert.deepEqual(P.corpsVisibilite(G1,'tribu',[T1]),{ok:true,corps:{id:G1,visibilite:'tribu',tribus:[T1]}});
  assert.equal(P.corpsVisibilite(G1,'tribu',[]).erreur,'tribu_inconnue');
});

test('mes pépites : « En relecture », discrète, refus avec motif, photo',()=>{
  const m=P.lireMiennes({ouvert:true,pepites:[
    {id:G1,spot:'hossegor',type:'pepite',categorie:'manger',texte:'Crêpes.',position:{lat:43.6,lon:-1.4},distanceKm:2,visibilite:'public',statut:'en_attente',photo:{id:PH,etat:'attente'},acces:0,demandes:0},
    {id:G2,spot:'hossegor',type:'secret',ambiance:'calme',activite:'surf',niveauMin:'debutant',texte:'Calme.',position:{lat:43.6,lon:-1.4},zone:{lat:43.6,lon:-1.4,rayon:3500},visibilite:'public',statut:'refusee',motif:'zone_sensible',photo:{id:PH,etat:'refusee',motif:'photo_personne'},acces:2,demandes:1}]});
  assert.equal(m.pepites[0].position.lat,43.6,'l auteur voit sa position');
  const a=P.statutAffiche(m.pepites[0]);
  assert.equal(a.enRelecture,true);assert.equal(a.libelle,'En relecture');assert.equal(a.photo,'Photo en relecture');
  const b=P.statutAffiche(m.pepites[1]);
  assert.equal(b.libelle,'Refusée');assert.equal(b.detail,'Zone protégée : l’emplacement exact ne peut pas être publié.');
  assert.equal(b.photo,'Photo refusée : On reconnaît une personne sur la photo.');
  assert.equal(P.statutAffiche({statut:'discrete'}).detail,'Un local a demandé la discrétion. Examen en cours.');
  assert.equal(P.lireDepot({id:G1,statut:'en_attente',photo:{envoi:'/api/v1/pepites/photo?id='+PH,expireLe:1795000000000}}).photo.id,PH);
  assert.equal(P.lireDepot({id:G1,statut:'publiee'}),null,'un dépôt n est jamais publié d office');
});

test('je suis du coin, signalement, merci : corps du contrat',()=>{
  assert.deepEqual(P.corpsLocal(G1),{ok:true,corps:{pepite:G1}});
  assert.deepEqual(P.corpsLocal('hossegor'),{ok:true,corps:{spot:'hossegor'}});
  assert.deepEqual(P.corpsSignalement(G1,'local'),{ok:true,corps:{pepite:G1,motif:'local'}});
  assert.deepEqual(P.corpsMerci(G1,true),{ok:true,corps:{pepite:G1,merci:true}});
  const d=P.lireDemandes({ouvert:true,recues:[{id:D1,secret:G2,etat:'acceptee',demandeur:{pseudo:'Tom_x',niveau:'expert',retours:4,membreDepuis:'2026-12',verifie:false,email:'a@b.c'},creeLe:'2026-12-08'}],envoyees:[]});
  assert.deepEqual(Object.keys(d.recues[0].demandeur).sort(),['membreDepuis','niveau','pseudo','retours','verifie']);
  /* L'état de chaque demande reçue est gardé : une demande acceptée ne se décide plus, elle se retire. */
  assert.deepEqual([d.recues[0].etat,d.recues[0].aDecider,d.recues[0].accesOuvert],['acceptee',false,true]);
  assert.deepEqual(P.lireDemandes({ouvert:false,recues:[],envoyees:[]}),{ouvert:false},'fermé : rien');
  assert.equal(P.lireDemandes({ouvert:true,recues:[{id:D1,secret:G2,etat:'refusee',demandeur:{pseudo:'Tom_x'}}],envoyees:[]}).recues.length,0);
});

test('relectures du 8 déc. : photo de 2 Mo au plus (comme le serveur), spot fermé par la modération',()=>{
  assert.equal(P.PHOTO_MAX_OCTETS,2*1024*1024);
  const base={id:G1,spot:'hossegor',type:'pepite',categorie:'manger',texte:'Crêpes au comptoir.',position:{lat:43.66,lon:-1.44},visibilite:'public'};
  assert.equal(P.corpsDepot({...base,photo:{type:'image/jpeg',octets:2500000}}).erreur,'photo_trop_lourde');
  assert.equal(P.corpsDepot({...base,photo:{type:'image/jpeg',octets:2097152}}).ok,true);
  assert.equal(P.MESSAGES.photo_trop_lourde,'Photo trop lourde : 2 Mo au plus.');
  const f=P.lireListe({spot:'x-y',ouvert:true,ferme:true,pepites:[],secrets:[]},'x-y');
  assert.equal(f.ferme,true);
  assert.deepEqual(P.vueSpot(f),{etat:'spot_ferme',message:'Les pépites sont fermées sur ce spot.'});
});
