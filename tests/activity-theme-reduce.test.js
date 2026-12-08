const test = require('node:test'), assert = require('node:assert/strict');
const vm = require('node:vm'), { read, load, APP_FILES } = require('./src-extract.cjs');
/* jeu-poulpy-langues-9 : « Réduire les animations » arrête les particules en cours. */
function env() {
  const cls = new Set(), cbs = [], calls = { clear: 0, cancel: 0 };
  const g2d = new Proxy({ clearRect() { calls.clear++; } }, { get: (t, k) => k in t ? t[k] : () => {}, set: () => true });
  const canvas = { getContext: () => g2d };
  const amb = { setAttribute() {}, set innerHTML(v) {}, querySelector: () => canvas };
  const style = { getPropertyValue: () => '#ffffff', setProperty() {}, removeProperty() {} };
  const document = { readyState: 'loading', hidden: false, body: { classList: { contains: c => cls.has(c), toggle: (c, f) => f ? cls.add(c) : cls.delete(c), add: c => cls.add(c) }, prepend() {} },
    documentElement: { dataset: {}, style, classList: { add() {}, remove() {} } }, createElement: () => amb, querySelector: () => null, getElementById: () => null, addEventListener() {} };
  const ctx = vm.createContext({ document, window: {}, matchMedia: q => ({ matches: /960/.test(q), addEventListener() {} }), getComputedStyle: () => style,
    addEventListener() {}, innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1, performance: { now: () => 0 }, setTimeout: () => 0, clearTimeout() {},
    requestAnimationFrame: f => { cbs.push(f); return cbs.length; }, cancelAnimationFrame() { calls.cancel++; }, SPORTMAP: {}, console });
  ctx.window = ctx;
  vm.runInContext(read('activity-theme.js'), ctx);
  return { ctx, cls, cbs, calls };
}
/* DIRECTION.md § 2.4 : #actAmb et ses particules sont retirés ; « Réduire les animations » n’a plus de boucle à couper
   dans le thème. refresh() reste (appelé par les Réglages) et ne planifie rien. */
test('sous reduce-motion comme sans, choisir une activité ne planifie aucune image', () => {
  for (const rm of [false, true]) {
    const e = env(); if (rm) e.cls.add('reduce-motion');
    e.ctx.OceanTheme.set('surf'); e.ctx.OceanTheme.refresh();
    assert.equal(e.cbs.length, 0);
    assert.equal(e.calls.clear, 0);
  }
});
test('OceanTheme.refresh est une fonction sans effet (aucune particule à relancer)', () => {
  const e = env(); e.ctx.OceanTheme.set('surf');
  e.cls.add('reduce-motion'); e.ctx.OceanTheme.refresh(); e.cls.delete('reduce-motion'); e.ctx.OceanTheme.refresh();
  assert.equal(typeof e.ctx.OceanTheme.refresh, 'function');
  assert.equal(e.cbs.length, 0);
});
test('toggleReduceMotion prévient le thème', () => {
  let n = 0; const c = load(APP_FILES, ['toggleReduceMotion'], { document: { body: { classList: { toggle() {} } } }, localStorage: { setItem() {} }, window: { OceanTheme: { refresh() { n++; } } } });
  c.toggleReduceMotion(true); assert.equal(n, 1);
});
