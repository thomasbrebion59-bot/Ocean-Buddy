/* Paillettes de Noël de l'accueil (home-feed.js, syncNoel) : le canevas .hf-noel-sky ne se pose jamais entre le grand titre
   (.as-large) et l'ouverture (.hf-top). Posé entre les deux (après home.firstElementChild, quand le fond d'ambiance n'existe
   pas encore), il faisait déplacer l'ouverture par order() au montage : le déplacement rejouait son entrée (fadeUp,
   base.css, opacité 0 au départ), et sur le site l'en-tête restait transparent juste après la levée du rideau
   (npm run check:boot, web-returning, 3 déc. 2026). */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const src=fs.readFileSync(path.join(__dirname,'..','home-feed.js'),'utf8');
/* Corps de la fonction par équilibre des accolades (chaînes et commentaires ignorés). */
function extract(name){
  const start=src.indexOf(`function ${name}(){`);
  if(start<0)return null;
  let depth=0,q=null;
  for(let i=src.indexOf('{',start);i<src.length;i++){
    const c=src[i];
    if(q){if(c==='\\')i++;else if(c===q)q=null;continue;}
    if(c==='/'&&src[i+1]==='*'){i=src.indexOf('*/',i+2)+1;continue;}
    if(c==='/'&&src[i+1]==='/'){i=src.indexOf('\n',i);continue;}
    if(c==='"'||c==="'"||c==='`'){q=c;continue;}
    if(c==='{')depth++;
    else if(c==='}'&&--depth===0)return src.slice(start,i+1);
  }
  return null;
}

/* Petit DOM : des enfants ordonnés, et seulement ce que syncNoel et order() utilisent. */
class El{
  constructor(cls){this.className=cls||'';this.parent=null;this.children=[];this.moves=0;this.attrs={};}
  get classList(){const el=this;return{contains:c=>el.className.split(' ').includes(c),toggle(){}};}
  setAttribute(k,v){this.attrs[k]=v;}
  get firstElementChild(){return this.children[0]||null;}
  get nextElementSibling(){const s=this.parent?.children;return s?s[s.indexOf(this)+1]||null:null;}
  detach(){if(this.parent){const s=this.parent.children;s.splice(s.indexOf(this),1);this.parent=null;}}
  prepend(el){if(el.parent)el.moves++;el.detach();el.parent=this;this.children.unshift(el);}
  append(el){if(el.parent)el.moves++;el.detach();el.parent=this;this.children.push(el);}
  after(el){if(el.parent)el.moves++;el.detach();const s=this.parent.children;el.parent=this.parent;s.splice(s.indexOf(this)+1,0,el);}
  remove(){this.detach();}
  matches(sel){return sel.split(',').some(p=>this.classList.contains(p.trim().replace(/^:scope>/,'').replace(/^\./,'')));}
  querySelector(sel){
    if(sel.startsWith(':scope>'))return this.children.find(c=>c.matches(sel))||null;
    for(const c of this.children){if(c.matches(sel))return c;const d=c.querySelector(sel);if(d)return d;}
    return null;
  }
}

function setup({ambient}){
  const home=new El('screen active hf-on');
  if(ambient)home.append(new El('hf-ambient'));
  const large=new El('as-large'),top=new El('hf-top ac-top'),band=new El('hf-noel-top'),feed=new El('hf-feed');
  top.append(band);home.append(large);home.append(top);top.after(feed);
  const ctx={
    home,noel:{on:true},sky:null,V2:true,OWNED:{},
    $:(sel,root)=>(root||home).querySelector(sel),
    noelTop:()=>'',watchSky(){},stopSky(){},
    document:{documentElement:{classList:{toggle(){}}},createElement:()=>new El()},
  };
  vm.createContext(ctx);
  vm.runInContext(`${extract('syncNoel')};${extract('order')};this.syncNoel=syncNoel;this.order=order;`,ctx);
  return {ctx,home,large,top,feed};
}

test('syncNoel et order sont extraits de home-feed.js', () => {
  assert.ok(extract('syncNoel'),'function syncNoel introuvable');
  assert.ok(extract('order'),'function order introuvable');
});

for(const ambient of [false,true]){
  test(`Noël allumé${ambient?', fond d’ambiance déjà posé':', avant le fond d’ambiance'} : le ciel ne sépare pas le grand titre de l’ouverture`, () => {
    const {ctx,home,large,top,feed}=setup({ambient});
    ctx.syncNoel();
    const sky=home.querySelector('.hf-noel-sky');
    assert.ok(sky,'canevas des paillettes posé dans l’accueil');
    assert.equal(sky.parent,home);
    assert.equal(large.nextElementSibling,top,'l’ouverture suit toujours le grand titre');
    if(ambient)assert.equal(home.querySelector(':scope>.hf-ambient').nextElementSibling,sky,'juste après le fond d’ambiance');
    /* Montage suivant : order() n’a rien à déplacer, l’entrée de l’ouverture n’est pas rejouée. */
    ctx.order();
    assert.equal(top.moves,0,'ouverture jamais déplacée (son entrée fadeUp serait rejouée)');
    assert.equal(feed.moves,0,'fil jamais déplacé');
  });
}

test('Fond d’ambiance posé après le ciel (bindHero, home.prepend) : il reste dessous, l’ouverture ne bouge pas', () => {
  const {ctx,home,large,top}=setup({ambient:false});
  ctx.syncNoel();
  home.prepend(new El('hf-ambient'));
  const kids=home.children.map(c=>c.className.split(' ')[0]);
  assert.ok(kids.indexOf('hf-ambient')<kids.indexOf('hf-noel-sky'),'le fond d’ambiance est peint sous les paillettes (même z-index, ordre du DOM)');
  ctx.order();
  assert.equal(large.nextElementSibling,top);
  assert.equal(top.moves,0);
});
