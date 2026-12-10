/* Lot 0b, recette du 8 déc. (DIRECTION.md § 4.10, § 6.1, § 8) : mesuré dans le DOM d'un Chrome sans écran, iPhone émulé
   à 390 et 430 px.
   1. Le bouton flottant de Poulpy (.tab-poulpy) ne recouvre, au repos, AUCUN élément touchable visible sur Accueil,
      Explorer, Tribu, Voyages et Profil, en haut de l'écran comme en bas du défilement. Il est logé dans la rangée de la
      barre d'onglets : la bande de la barre est réservée (padding-bottom des écrans), on mesure donc au-dessus d'elle,
      et on vérifie qu'il est bien dans cette rangée. Un élément ne compte que s'il est vraiment touchable à cet endroit
      (elementFromPoint, bouton flottant masqué le temps de la mesure).
   2. Hors ligne, un seul message : la pilule du kit. Ni bandeau dans le héros de l'accueil, ni toast. La pilule est aussi
      sur la fiche ; réduite (6 s), elle ne recouvre aucun bouton.
   Sans Chrome, ces tests sont passés (pas échoués), comme ceux de tests/ob-kit-outils.cjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = createRequire(import.meta.url)('./ob-kit-outils.cjs').chromePath();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', webmanifest: 'application/json' };
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const ECRANS = { home: 'Accueil', spots: 'Explorer', tribu: 'Tribu', trips: 'Voyages', profile: 'Profil' };
const TAILLES = [[390, 844], [430, 932]];

/* Mesure dans la page : éléments touchables visibles dont la partie utile (sous le haut de l'écran, au-dessus de la barre)
   croise un rectangle donné, et vraiment touchables à cet endroit. */
const MESURE = `window.__obCouvre = function (cible, exclure) {
  var SEL = 'a[href],button,input:not([type=hidden]),select,textarea,summary,label[for],[role=button],[role=link],[role=tab],[role=switch],[role=checkbox],[onclick],[tabindex]:not([tabindex="-1"])';
  var barre = document.getElementById('obOnglets'), rb = barre && barre.getBoundingClientRect();
  var bas = rb && rb.height > 0 && getComputedStyle(barre).display !== 'none' ? rb.top : innerHeight;
  var ex = (exclure || []).map(function (s) { return document.querySelectorAll(s); });
  var exclu = function (el) { return ex.some(function (l) { for (var i = 0; i < l.length; i++) if (l[i] === el || l[i].contains(el)) return true; return false; }); };
  var out = [];
  document.querySelectorAll(SEL).forEach(function (el) {
    if (exclu(el)) return;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    if (getComputedStyle(el).pointerEvents === 'none') return;
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    var x1 = Math.max(r.left, cible.left, 0), x2 = Math.min(r.right, cible.right, innerWidth);
    var y1 = Math.max(r.top, cible.top, 0), y2 = Math.min(r.bottom, cible.bottom, bas);
    if (x2 - x1 <= 0.5 || y2 - y1 <= 0.5) return;
    var hit = document.elementFromPoint((x1 + x2) / 2, (y1 + y2) / 2);
    if (!hit || !(hit === el || el.contains(hit))) return;
    var t = (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).replace(/\\s+/g, ' ').trim().slice(0, 50);
    out.push(t + ' [' + Math.round(x2 - x1) + 'x' + Math.round(y2 - y1) + ' px]');
  });
  return out;
};
window.__obFab = function () {
  var f = document.querySelector('.tab-poulpy');
  if (!f || getComputedStyle(f).display === 'none') return null;
  var b = document.body;
  if (b.classList.contains('explore-immersive') || /^(detail|surf)$/.test(b.dataset.screen || '') || document.documentElement.classList.contains('ob-chat-ouvert')) return { masque: true };
  /* Mesure au repos, à sa taille pleine, même s'il est caché un instant (bulle de Poulpy visible) ou rentré au défilement. */
  var rentre = b.classList.contains('tabs-tucked'); b.classList.remove('tabs-tucked');
  var st = document.createElement('style'); st.textContent = '.tab-poulpy,#obOnglets{scale:none!important;translate:none!important;transition:none!important}';
  document.head.appendChild(st);
  var r = f.getBoundingClientRect(), barre = document.getElementById('obOnglets'), rb = barre ? barre.getBoundingClientRect() : null;
  var vis = f.style.visibility; f.style.visibility = 'hidden';
  var couverts = window.__obCouvre(r, ['.tab-poulpy', '#obOnglets', '.ob-horsligne', '.toast', '.ob-toast']);
  f.style.visibility = vis; st.remove(); if (rentre) b.classList.add('tabs-tucked');
  return { r: { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height }, barre: rb && { top: rb.top, bottom: rb.bottom, right: rb.right }, cache: f.classList.contains('ob-poulpy-fab--cache'), couverts: couverts };
};
true`;

async function ouvrirChrome() {
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-poulpy-couvre-'));
  const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--disable-extensions', '--hide-scrollbars',
    '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { try { port = +fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (_) { await sleep(100); } }
  let wsUrl = null;
  for (let i = 0; i < 75 && !wsUrl; i++) { try { const j = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); wsUrl = j.find(t => t.type === 'page')?.webSocketDebuggerUrl; } catch (_) { /* pas prêt */ } if (!wsUrl) await sleep(200); }
  const sock = new WebSocket(wsUrl); await new Promise(r => sock.addEventListener('open', r));
  let id = 0; const pend = new Map(); const erreurs = [];
  sock.addEventListener('message', m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') erreurs.push(d.params.exceptionDetails.exception?.description?.split('\n')[0] || d.params.exceptionDetails.text); });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, d => d.error ? rej(Error(d.error.message)) : res(d.result)); sock.send(JSON.stringify({ id: i, method, params })); });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  const reseau = hors => send('Network.emulateNetworkConditions', { offline: hors, latency: 0, downloadThroughput: hors ? 0 : -1, uploadThroughput: hors ? 0 : -1 });
  async function charger(W, H) {
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await send('Emulation.setUserAgentOverride', { userAgent: UA, platform: 'iPhone' });
    try { await send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } }); } catch (_) { /* Chrome ancien */ }
    await reseau(false);
    const url = `http://127.0.0.1:${srv.address().port}/index.html`;
    await send('Page.navigate', { url }); await sleep(1500);
    await ev(`localStorage.setItem('oceanbuddy_v1',JSON.stringify({onboarded:true,level:'intermediaire',sport:'surf'}));1`);
    await send('Page.navigate', { url });
    for (let i = 0; i < 60; i++) { if (await ev(`document.readyState==='complete'&&!!(window.OceanBoot&&OceanBoot.lifted)`).catch(() => false)) break; await sleep(200); }
    await sleep(1500);
    await ev(`[].forEach.call(document.querySelectorAll('button'),b=>{if(/Plus tard/.test(b.textContent))b.click()});1`);
    await ev(MESURE); await sleep(400);
  }
  const url = () => `http://127.0.0.1:${srv.address().port}/index.html`;
  const fermer = () => { try { sock.close(); } catch (_) {} ch.kill('SIGKILL'); srv.close(); try { fs.rmSync(prof, { recursive: true, force: true }); } catch (_) {} };
  return { ev, send, reseau, charger, fermer, erreurs, url };
}

let C = null;
test.before(async () => { if (CHROME) C = await ouvrirChrome(); });
test.after(() => { if (C) C.fermer(); });

for (const [W, H] of TAILLES) {
  test(`bouton Poulpy : au repos, aucun élément touchable recouvert (${W} px)`, { skip: !CHROME && 'Chrome absent', timeout: 120000 }, async () => {
    await C.charger(W, H);
    const fautes = [], rangee = [];
    let mesures = 0;
    for (const [ecran, nom] of Object.entries(ECRANS)) {
      await C.ev(`go('${ecran}');1`); await sleep(1300);
      for (const pos of ['haut', 'bas']) {
        await C.ev(`(()=>{const w=document.getElementById('screenWrap')||document.scrollingElement;w.scrollTop=${pos === 'haut' ? 0 : 'w.scrollHeight'};return 1})()`);
        await sleep(700);
        const m = await C.ev('window.__obFab()');
        if (!m || m.masque) continue;
        mesures++;
        assert.ok(Math.abs(m.r.w - 62) < 1 && Math.abs(m.r.h - 62) < 1, `${nom} : bouton de 62 px (${m.r.w}x${m.r.h})`);
        for (const c of m.couverts) fautes.push(`${nom} (${pos}) : ${c}`);
        if (m.barre) {
          if (!(m.r.top >= m.barre.top - 1 && m.r.bottom <= m.barre.bottom + 1)) rangee.push(`${nom} : bouton ${Math.round(m.r.top)}-${Math.round(m.r.bottom)}, barre ${Math.round(m.barre.top)}-${Math.round(m.barre.bottom)}`);
          /* Poulpy caché (un autre Poulpy à l'écran) : la pilule reprend toute la largeur (arbitrage F du lot Ambiance). */
          if (m.cache) { if (m.barre.right < m.r.right - 1) rangee.push(`${nom} : Poulpy caché, la barre s'arrête à ${Math.round(m.barre.right)}`); }
          else if (!(m.barre.right <= m.r.left - 4)) rangee.push(`${nom} : barre jusqu'à ${Math.round(m.barre.right)}, Poulpy dès ${Math.round(m.r.left)}`);
        }
      }
    }
    assert.ok(mesures >= 8, `le bouton a été mesuré sur les écrans à onglets (${mesures} mesures)`);
    assert.deepEqual(fautes, [], `Poulpy recouvre des éléments touchables à ${W} px`);
    assert.deepEqual(rangee, [], `Poulpy logé dans la rangée de la barre, à droite de la pilule (${W} px)`);
  });

  test(`hors ligne : un seul message, la pilule du kit, aussi sur la fiche (${W} px)`, { skip: !CHROME && 'Chrome absent', timeout: 120000 }, async () => {
    await C.charger(W, H);
    await C.ev(`go('home');1`); await sleep(800);
    await C.reseau(true);
    await C.ev(`window.dispatchEvent(new Event('offline'));1`);
    /* On attend des ÉTATS, jamais un délai fixe (recette : 1 échec sur 3 sous charge) : la pilule visible, puis sa
       position stable (data-place, posé par ob-kit.js une fois l'écran et la pilule immobiles). */
    const attendre = async (expr, quoi, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await C.ev(expr).catch(() => false)) return; await sleep(100); } assert.fail(`attente dépassée : ${quoi}`); };
    const VISIBLE = `(()=>{const p=document.querySelector('.ob-horsligne');return !!p&&!p.hidden&&!p.classList.contains('ob-horsligne--sortie')&&p.getBoundingClientRect().height>0&&(!p.checkVisibility||p.checkVisibility({opacityProperty:true,visibilityProperty:true}))})()`;
    const STABLE = `(()=>{const p=document.querySelector('.ob-horsligne');return !!p&&p.getAttribute('data-place')==='stable'})()`;
    const MINI = `!!document.querySelector('.ob-horsligne.ob-horsligne--mini')`;
    await attendre(VISIBLE, 'pilule visible sur l’accueil');
    const MESSAGES = `(()=>{const vis=e=>!!e&&(!e.checkVisibility||e.checkVisibility({opacityProperty:true,visibilityProperty:true}))&&e.getBoundingClientRect().height>0;
      const pil=[...document.querySelectorAll('.ob-horsligne')].filter(vis);
      const autres=[...document.querySelectorAll('.toast,.ob-toast,[data-ac-offline],.ac-offline')].filter(vis).filter(e=>/connexion|ligne|réseau|reseau/i.test(e.textContent)).map(e=>e.className+' : '+e.textContent.trim().slice(0,60));
      const chrome=document.querySelector('.app-chrome'),apres=chrome&&getComputedStyle(chrome,'::after').content;
      if(apres&&apres!=='none'&&apres!=='normal'&&/connexion/i.test(apres)&&getComputedStyle(chrome,'::after').display!=='none')autres.push('pastille .app-chrome::after');
      const p=pil[0];
      /* Zone touchable réelle (pilule + cible ::after de 44 px) : relevée point par point, pas seulement le rectangle dessiné. */
      const zone=p&&(()=>{const r=p.getBoundingClientRect();const z={left:r.left,right:r.right,top:r.top,bottom:r.bottom};
        for(let y=Math.max(0,r.top-48);y<=r.bottom+48;y+=2)for(let x=Math.max(0,r.left-48);x<=r.right+48;x+=2){const h=document.elementFromPoint(x,y);if(h&&p.contains(h)){z.left=Math.min(z.left,x);z.right=Math.max(z.right,x);z.top=Math.min(z.top,y);z.bottom=Math.max(z.bottom,y);}}
        return z;})();
      return {pilules:pil.length,autres,mini:!!p&&p.classList.contains('ob-horsligne--mini'),r:zone};})()`;
    let m = await C.ev(MESSAGES);
    assert.equal(m.pilules, 1, 'accueil : la pilule du kit est là, une seule');
    assert.deepEqual(m.autres, [], 'accueil : aucun autre message hors ligne (bandeau du héros, toast)');
    /* Fiche hors ligne : la pilule y est aussi, seule. */
    await C.ev(`openSpot('uluwatu');1`);
    await attendre(`document.body.dataset.screen==='detail'&&${VISIBLE}`, 'pilule visible sur la fiche');
    m = await C.ev(MESSAGES);
    assert.equal(m.pilules, 1, 'fiche : la pilule du kit est là');
    assert.deepEqual(m.autres, [], 'fiche : aucun autre message hors ligne');
    /* Réduite (dépliée au plus 6 s), elle ne recouvre aucun bouton, ni sur la fiche ni sur l'accueil. */
    await attendre(MINI, 'pilule réduite');
    await attendre(STABLE, 'position stable sur la fiche');
    m = await C.ev(MESSAGES);
    assert.ok(m.mini, 'fiche : la pilule s’est réduite après 6 s');
    const pilCache = `(()=>{const p=document.querySelector('.ob-horsligne');const v=p.style.visibility;p.style.visibility='hidden';const r=window.__obCouvre(${'%R%'},['.ob-horsligne','.tab-poulpy','#obOnglets','.toast','.ob-toast']);p.style.visibility=v;return r})()`;
    assert.deepEqual(await C.ev(pilCache.replace('%R%', JSON.stringify(m.r))), [], 'fiche : la pilule réduite ne recouvre aucun bouton');
    await C.ev(`go('home');1`);
    await attendre(`document.body.dataset.screen==='home'&&${VISIBLE}`, 'retour à l’accueil');
    await attendre(STABLE, 'position stable sur l’accueil');
    m = await C.ev(MESSAGES);
    assert.equal(m.pilules, 1); assert.ok(m.mini, 'accueil : pilule réduite');
    assert.deepEqual(m.autres, [], 'accueil : toujours un seul message');
    assert.deepEqual(await C.ev(pilCache.replace('%R%', JSON.stringify(m.r))), [], 'accueil : la pilule réduite ne recouvre aucun bouton');
    await C.reseau(false);
  });
}

/* Lot Ambiance, tour 6 (recette : BLOQUANT) : la pilule hors ligne ne recouvre AUCUN texte visible ni AUCUN élément
   touchable, sur l'Accueil, Explorer, Tribu, Voyages, Profil et la fiche, dans les deux ambiances, à 390 et à 430 :
   - au DÉMARRAGE hors ligne sur cet écran (l'app rouvre le dernier écran) : dépliée, dans la bande de 44 px réservée
     avant le rideau (html.ob-hors-boot) ;
   - à une COUPURE en cours de session : le médaillon de 28 px (nuage barré), placé dans une zone libre mesurée, sa cible
     de 44 px comprise.
   Textes : rectangles des lignes de texte visibles (Range), vérifiés par elementFromPoint. */
const COUVRE = String.raw`(()=>{const p=document.querySelector('.ob-horsligne');if(!p||p.hidden)return {absente:true};
const b=p.querySelector('.ob-horsligne__corps');const r=b.getBoundingClientRect();const mini=p.classList.contains('ob-horsligne--mini');
const cx=r.left+r.width/2,cy=r.top+r.height/2;const tz=mini?{left:Math.min(r.left,cx-22),right:Math.max(r.right,cx+22),top:Math.min(r.top,cy-22),bottom:Math.max(r.bottom,cy+22)}:r;
const v=p.style.visibility;p.style.visibility='hidden';
const inter=(a,q,m=0)=>q.right>a.left-m&&q.left<a.right+m&&q.bottom>a.top-m&&q.top<a.bottom+m;
const vu=e=>!e.checkVisibility||e.checkVisibility({opacityProperty:true,visibilityProperty:true});
const textes=new Set(),touch=new Set();
const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const rg=document.createRange();
while((n=tw.nextNode())){if(!/\S/.test(n.nodeValue))continue;const e=n.parentElement;if(!e||p.contains(e)||/SCRIPT|STYLE/.test(e.nodeName)||!vu(e))continue;rg.selectNodeContents(n);for(const q of rg.getClientRects()){if(q.width<1||q.height<1)continue;if(inter(r,q,0)){const h=document.elementFromPoint(Math.min(Math.max(q.left+1,r.left+1),q.right-1),Math.min(Math.max(q.top+1,r.top+1),q.bottom-1));if(h&&(h===e||e.contains(h)||h.contains(e)))textes.add('«'+n.nodeValue.trim().slice(0,30)+'» '+[q.left|0,q.top|0,q.right|0,q.bottom|0]);}}}
const SEL='a[href],button,input:not([type=hidden]),select,textarea,summary,label[for],[role=button],[role=link],[role=tab],[role=switch],[role=checkbox],[onclick],[tabindex]:not([tabindex="-1"])';
document.querySelectorAll(SEL).forEach(e=>{if(p.contains(e)||!vu(e)||getComputedStyle(e).pointerEvents==='none')return;const q=e.getBoundingClientRect();if(q.width<2||q.height<2||!inter(tz,q))return;const x1=Math.max(q.left,tz.left),x2=Math.min(q.right,tz.right),y1=Math.max(q.top,tz.top),y2=Math.min(q.bottom,tz.bottom);if(x2-x1<=0.5||y2-y1<=0.5)return;const h=document.elementFromPoint((x1+x2)/2,(y1+y2)/2);if(h&&(h===e||e.contains(h)))touch.add((e.getAttribute('aria-label')||e.textContent||e.className).replace(/\s+/g,' ').trim().slice(0,30)+' '+[q.left|0,q.top|0,q.right|0,q.bottom|0]);});
p.style.visibility=v;
return {mini,rect:[r.left|0,r.top|0,r.right|0,r.bottom|0],texte:b.innerText.replace(/\s+/g,' ').trim(),textes:[...textes],touchables:[...touch]};})()`;
const ECRANS_HL = { home: "go('home')", spots: "go('spots')", tribu: "go('tribu')", trips: "go('trips')", profile: "go('profile')", detail: "openSpot('uluwatu')" };
for (const [W, H] of TAILLES) {
  test(`hors ligne : la pilule ne recouvre ni texte ni bouton, au démarrage et à la coupure, sur 6 écrans, nuit et soleil (${W} px)`, { skip: !CHROME && 'Chrome absent', timeout: 300000 }, async () => {
    await C.charger(W, H);
    const leve = async () => { for (let i = 0; i < 60; i++) { if (await C.ev(`document.readyState==='complete'&&!!(window.OceanBoot&&OceanBoot.lifted)`).catch(() => false)) break; await sleep(150); } };
    const fautes = [];
    for (const amb of ['nuit', 'soleil']) for (const [ecran, aller] of Object.entries(ECRANS_HL)) {
      await C.reseau(false);
      await C.ev(`localStorage.setItem('ob_ambiance_v1','${amb}');1`);
      await C.send('Page.navigate', { url: C.url() }); await leve(); await sleep(700);
      await C.ev(`${aller};1`); await sleep(1200);
      /* Coupure en cours de session. */
      await C.reseau(true); await C.ev(`window.dispatchEvent(new Event('offline'));1`);
      /* Position stable (ob-kit.js, data-place) plutôt qu'un délai fixe. */
      for (let i = 0, t = Date.now(); Date.now() - t < 8000; i++) { if (await C.ev(`document.querySelector('.ob-horsligne')?.getAttribute('data-place')==='stable'`).catch(() => false)) break; await sleep(100); }
      let m = await C.ev(COUVRE);
      if (m.absente) fautes.push(`${amb} ${ecran} coupure : pas de pilule`);
      else {
        if (!m.mini) fautes.push(`${amb} ${ecran} coupure : pas le médaillon réduit`);
        for (const t of m.textes) fautes.push(`${amb} ${ecran} coupure : texte ${t}`);
        for (const t of m.touchables) fautes.push(`${amb} ${ecran} coupure : bouton ${t}`);
      }
      /* Démarrage hors ligne sur ce même écran. */
      await C.send('Page.navigate', { url: C.url() }); await leve(); await sleep(700);
      const ec = await C.ev('document.body.dataset.screen');
      m = await C.ev(COUVRE);
      if (m.absente) fautes.push(`${amb} ${ecran} démarrage : pas de pilule`);
      else {
        if (m.mini) fautes.push(`${amb} ${ec} démarrage : réduite d'emblée (bande non réservée ?)`);
        for (const t of m.textes) fautes.push(`${amb} ${ec} démarrage : texte ${t}`);
        for (const t of m.touchables) fautes.push(`${amb} ${ec} démarrage : bouton ${t}`);
      }
    }
    await C.reseau(false);
    await C.ev(`localStorage.removeItem('ob_ambiance_v1');1`);
    assert.deepEqual(fautes, [], `pilule hors ligne à ${W} px`);
  });
}

test('sources : plus de bandeau hors ligne dans le héros, plus de toast hors ligne dans polish.js', () => {
  const feed = fs.readFileSync(path.join(ROOT, 'home-feed.js'), 'utf8');
  assert.doesNotMatch(feed, /data-ac-offline|Hors connexion\. Derniers relevés gardés/, 'home-feed.js ne pose plus le bandeau');
  assert.match(feed, /const bootOffline=offlineNow\(\);/, 'réserve de 44 px décidée une fois, au montage (§ 4.10)');
  const polish = fs.readFileSync(path.join(ROOT, 'polish.js'), 'utf8');
  assert.doesNotMatch(polish, /addEventListener\('offline'/, 'polish.js n’écoute plus le passage hors ligne');
  const tab = fs.readFileSync(path.join(ROOT, 'ui-tabbar.css'), 'utf8');
  assert.match(tab, /right:calc\(12px \+ var\(--ob-rangee-poulpy\)\)/, 'la barre laisse la place de Poulpy dans sa rangée');
  assert.match(tab, /height:64px!important/, 'hauteur de la barre inchangée');
});
