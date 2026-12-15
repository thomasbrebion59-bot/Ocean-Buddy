/* Relecture de code des lots B et C (15 déc. 2026) : mémoire du tampon de dessin de la planète. On exécute le vrai
   ocean-globe.js avec un faux DOM, un faux three.js et un faux renderer qui note chaque setPixelRatio / setSize, sur une
   horloge simulée (même principe que tests/globe-echec-liberation.test.js).
   1. Planète cachée (cadre vide : fiche ouverte, vue Liste) : tampon ramené à 1 × 1, puis rendu à la bonne taille au
      retour, sans changer l'échelle gardée.
   2. Plafond de 6 Mpx aussi pour un appareil tactile (iPad), compté « mobile » à la création.
   3. Jamais sous ×1 (écran 4K à 100 %).
   4. Résolution adaptative : les crans partent de la définition réellement dessinée, plancher à 60 % du plafond. */
const test = require('node:test'), assert = require('node:assert');
const vm = require('vm');
const { read } = require('./src-extract.cjs');
const M = require('../ocean-map-model.js');

function any(over = {}) {
  const store = Object.assign(Object.create(null), over);
  return new Proxy(function () {}, {
    get(_, k) {
      if (k in store) return store[k];
      if (k === 'then') return undefined;
      if (k === Symbol.toPrimitive) return () => 0;
      if (typeof k === 'symbol') return undefined;
      return (store[k] = any());
    },
    set(_, k, v) { store[k] = v; return true; },
    apply: () => any(), construct: () => any(), has: () => true
  });
}

function horloge() {
  let now = 0, seq = 0;
  const file = new Map(), tick = () => new Promise(r => setImmediate(r));
  return {
    get now() { return now; },
    poser(fn, ms) { const id = ++seq; file.set(id, { id, at: now + Math.max(0, ms || 0), fn }); return id; },
    annuler(id) { file.delete(id); },
    async avancer(ms) {
      const fin = now + ms;
      for (let tours = 0; ; tours++) {
        await tick();
        let n = null;
        for (const t of file.values()) if (t.at <= fin && (!n || t.at < n.at || (t.at === n.at && t.id < n.id))) n = t;
        if (!n) break;
        if (tours > 50000) throw Error('horloge emballée');
        file.delete(n.id); now = Math.max(now, n.at); n.fn();
      }
      now = fin; await tick();
    }
  };
}

/* w × h : cadre de la planète ; dpr : densité de l'écran ; mobile : appareil tactile ; image : intervalle entre deux images (ms). */
function globe({ w = 400, h = 300, dpr = 1, mobile = false, image = 16 } = {}) {
  const hl = horloge(), observers = [], calls = [];
  const rect = { width: w, height: h };
  const el = tag => {
    const e = {
      tagName: tag, children: [], parent: null, style: { setProperty() {} }, clientWidth: w, hidden: false,
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute() {}, querySelector: () => el('b'), getContext: () => any({ getImageData: () => ({ data: [0, 0, 255, 255] }) }),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: rect.width, height: rect.height }),
      append(...k) { for (const c of k) { c.parent = e; e.children.push(c); } },
      remove() {}, addEventListener() {}, removeEventListener() {}
    };
    return e;
  };
  const renderer = any({
    capabilities: any({ maxTextureSize: 16384, getMaxAnisotropy: () => 8 }),
    render() {}, copyTextureToTexture() {}, dispose() {}, forceContextLoss() {},
    setPixelRatio(v) { calls.push(['pr', v]); }, setSize(a, b) { calls.push(['size', a, b]); }
  });
  const noeud = () => { const kids = [], o = any({ children: kids, add(...k) { kids.push(...k); return o; }, traverse(f) { f(o); } }); return o; };
  const THREE = new Proxy({
    WebGLRenderer: function () { return renderer; },
    TextureLoader: function () { return { load(url, ok) { hl.poser(() => ok(any()), 40); } }; },
    Scene: function () { return noeud(); }
  }, {
    get(t, k) {
      if (typeof k === 'symbol' || k === 'then') return undefined;
      if (k in t) return t[k];
      if (/^(Mesh|Points|Line|LineSegments|Sprite|Group|Object3D)$/.test(k)) return function () { return noeud(); };
      return function () { return any(); };
    },
    has: () => true
  });
  const document = {
    baseURI: 'http://x/', hidden: false, body: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => false } },
    createElement: el, addEventListener() {}, removeEventListener() {}
  };
  const fetch = url => new Promise((ok, ko) => hl.poser(() => {
    if (/stars\.bin/.test(url)) return ok({ ok: true, arrayBuffer: async () => new ArrayBuffer(6 * 40) });
    if (/borders\.json/.test(url)) return ok({ ok: true, json: async () => [] });
    if (/earth-(day|normal)-4k/.test(url)) return ok({ ok: true, blob: async () => ({ w: 1024, h: 512 }) });
    ko(Error('hors ligne'));
  }, 20));
  const ctx = vm.createContext({
    console, document, OceanMapModel: M, navigator: {}, URL, devicePixelRatio: dpr, fetch,
    performance: { now: () => hl.now },
    setTimeout: (fn, ms) => hl.poser(fn, ms), clearTimeout: id => hl.annuler(id),
    requestAnimationFrame: f => hl.poser(() => f(hl.now), image), cancelAnimationFrame: id => hl.annuler(id),
    matchMedia: q => ({ matches: mobile && /pointer:coarse/.test(q), addEventListener() {} }),
    getComputedStyle: () => ({ fontFamily: 'Inter', getPropertyValue: () => '' }),
    createImageBitmap: (src, ...a) => new Promise(ok => hl.poser(() => ok(a.length ? { close() {} } : { width: src.w || 1, height: src.h || 2, close() {} }), 5)),
    ResizeObserver: class {
      constructor(cb) { this.cb = cb; observers.push(this); }
      observe() { hl.poser(() => this.cb([]), 16); }
      disconnect() {}
    },
    __import: async () => THREE
  });
  ctx.window = ctx;
  vm.runInContext(read('ocean-globe.js').replace(/\bimport\(/g, '__import('), ctx);
  const host = el('div');
  async function creer(opts = {}) {
    const p = ctx.OceanGlobe.create(host, opts);
    let api = null, err = null;
    p.then(a => { api = a; }, e => { err = e; });
    for (let i = 0; i < 700 && !api && !err; i++) await hl.avancer(16);
    if (err) throw err;
    if (!api) throw Error('create() ne se termine pas');
    await hl.avancer(200);
    return api;
  }
  /* Le cadre change, puis l'observateur se déclenche (comme ResizeObserver). */
  const cadre = async (nw, nh) => { rect.width = nw; rect.height = nh; observers.forEach(o => o.cb([])); await hl.avancer(50); };
  const dernier = k => [...calls].reverse().find(c => c[0] === k);
  return { creer, cadre, calls, dernier, avancer: hl.avancer };
}

test('relecture 1 : planète cachée (cadre vide) → tampon 1 × 1 ; au retour, taille et échelle d’avant', async () => {
  const g = globe({ w: 390, h: 700, dpr: 3, mobile: true });
  const api = await g.creer();
  assert.deepStrictEqual(g.dernier('size'), ['size', 390, 700], 'doublure : tampon plein format après création');
  assert.strictEqual(g.dernier('pr')[1], 3, 'doublure : iPhone ×3 en pleine définition');
  const avant = api.view();
  await g.cadre(0, 0);
  assert.deepStrictEqual(g.dernier('size'), ['size', 1, 1], 'planète cachée : le tampon doit revenir à 1 × 1');
  assert.strictEqual(g.dernier('pr')[1], 1, 'planète cachée : densité 1');
  await g.cadre(390, 700);
  assert.deepStrictEqual(g.dernier('size'), ['size', 390, 700], 'retour : tampon à la taille du cadre');
  assert.strictEqual(g.dernier('pr')[1], 3, 'retour : pleine définition');
  const apres = api.view();
  assert.ok(Math.abs(apres.kmPerPx - avant.kmPerPx) / avant.kmPerPx < 1e-9, `échelle gardée (${avant.kmPerPx} → ${apres.kmPerPx})`);
  assert.ok(Math.abs(apres.dist - avant.dist) < 1e-9, 'distance de la caméra gardée');
});

test('relecture 2 : écran tactile (pointer:coarse, 2560 × 1440 en ×1,5) → plafond de 6 Mpx appliqué aussi', async () => {
  const g = globe({ w: 2560, h: 1440, dpr: 1.5, mobile: true });
  await g.creer();
  const pr = g.dernier('pr')[1];
  assert.ok(M.budgetRatio(2560, 1440) < 1.5, 'doublure : sans plafond, 8,3 Mpx');
  assert.ok(Math.abs(pr - M.budgetRatio(2560, 1440)) < 1e-9, `densité ${pr} : attendu ${M.budgetRatio(2560, 1440)}`);
  assert.ok(2560 * pr * 1440 * pr <= 6e6 + 1, 'tampon sous 6 millions de pixels');
  /* iPhone : rien ne change (390 × 844 en ×3 = 2,96 Mpx, sous le plafond). */
  const p = globe({ w: 390, h: 844, dpr: 3, mobile: true });
  await p.creer();
  assert.strictEqual(p.dernier('pr')[1], 3);
});

test('relecture 3 : écran 4K à 100 % (scène 3600 × 2000 en ×1) → densité 1, jamais en dessous', async () => {
  assert.ok(M.budgetRatio(3600, 2000) < 1, 'doublure : le plafond seul donnerait moins de 1');
  const g = globe({ w: 3600, h: 2000, dpr: 1 });
  await g.creer();
  assert.strictEqual(g.dernier('pr')[1], 1);
  /* Carte détaillée : même plancher (mapDpr, ocean-map.js), exécuté avec un faux conteneur. */
  const src = read('ocean-map.js'), line = src.match(/const mapDpr=\(\)=>\{[^\n]*\};/)[0];
  const ctx = vm.createContext({ M, DPR: () => 1, $: () => ({ clientWidth: 3600, clientHeight: 2000 }) });
  vm.runInContext(line.replace('const mapDpr', 'globalThis.mapDpr'), ctx);
  assert.strictEqual(ctx.mapDpr(), 1);
  const ctx2 = vm.createContext({ M, DPR: () => 2, $: () => ({ clientWidth: 1692, clientHeight: 1080 }) });
  vm.runInContext(line.replace('const mapDpr', 'globalThis.mapDpr'), ctx2);
  assert.ok(Math.abs(ctx2.mapDpr() - M.budgetRatio(1692, 1080)) < 1e-9, 'grand écran ×2 : toujours plafonné');
});

test('relecture 4 : images lentes pendant un vol sur un écran plafonné → la définition baisse dès le premier cran, jusqu’à 60 % du plafond', async () => {
  /* 2560 × 1440 en ×2 : plafond mémoire 1,276 ; dprFull = 2. Images toutes les 30 ms (sous 45 i/s). */
  const cap = M.budgetRatio(2560, 1440);
  const g = globe({ w: 2560, h: 1440, dpr: 2, image: 30 });
  const api = await g.creer();
  assert.ok(Math.abs(g.dernier('pr')[1] - cap) < 1e-9, 'doublure : plafond appliqué au repos');
  const n = g.calls.length;
  api.flyTo({ lat: -33, lon: 151 }, { duration: 4000 });
  await g.avancer(1500);
  const pendant = g.calls.slice(n).filter(c => c[0] === 'pr').map(c => c[1]);
  assert.ok(pendant.length >= 1, 'aucun cran de résolution pendant le vol');
  assert.ok(pendant[0] < cap - 0.1, `premier cran sans effet : ${pendant[0]} (plafond ${cap})`);
  assert.ok(Math.abs(pendant[0] - cap * .82) < 1e-9, `premier cran : 82 % du plafond, reçu ${pendant[0]}`);
  const floor = Math.max(1, cap * .6);
  assert.ok(Math.min(...pendant) >= floor - 1e-9, `jamais sous le plancher ${floor} : ${Math.min(...pendant)}`);
  /* Après l’arrêt, la pleine définition (plafonnée) revient. */
  await g.avancer(5000);
  assert.ok(Math.abs(g.dernier('pr')[1] - cap) < 1e-9, `retour à ${cap}, reçu ${g.dernier('pr')[1]}`);
});
