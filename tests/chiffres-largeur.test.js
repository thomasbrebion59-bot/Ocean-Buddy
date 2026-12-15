/* Chiffres qui montent (spot-verdict.js, animate) : la largeur gardée pendant le décompte part toujours à la fin, même
   quand la ligne a quitté l’écran (liste virtuelle d’Explorer). Revue du 14 déc. 2026 : « 9    km/h » gardait la place
   d’un nombre plus large. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const V = require('../spot-verdict.js');

test('décompte : min-width retirée à la fin, ligne affichée ou sortie de l’écran', () => {
  const frames = [], timers = [];
  globalThis.requestAnimationFrame = f => frames.push(f);
  const oldTimeout = globalThis.setTimeout;
  globalThis.setTimeout = f => timers.push(f);
  try {
    V.setup({ reduced: () => false });
    const num = (connected, value) => ({ dataset: { uiN: String(value), uiD: '0' }, style: { minWidth: '' }, isConnected: connected, textContent: String(value), firstChild: null,
      getBoundingClientRect: () => ({ width: 30 }) });
    const shownA = num(true, 13), goneB = num(true, 9);
    const el = { querySelectorAll: () => [shownA, goneB] };
    V.animate(el);
    assert.equal(shownA.style.minWidth, '30.00px', 'largeur gardée pendant le décompte');
    goneB.isConnected = false; /* la ligne sort de l’écran pendant le décompte */
    let t = 0; while (frames.length && t < 100) { const f = frames.shift(); f(1000 + t * 100); t++; }
    assert.equal(shownA.style.minWidth, '', 'ligne affichée : largeur rendue');
    assert.equal(goneB.style.minWidth, '', 'ligne sortie : largeur rendue aussi');
    assert.equal(shownA.textContent, '13');
    /* Images arrêtées (onglet caché) : le secours rend la largeur. */
    const c = num(true, 7); V.animate({ querySelectorAll: () => [c] });
    assert.equal(c.style.minWidth, '30.00px');
    timers.forEach(f => f());
    assert.equal(c.style.minWidth, '');
  } finally { globalThis.setTimeout = oldTimeout; delete globalThis.requestAnimationFrame; }
});
