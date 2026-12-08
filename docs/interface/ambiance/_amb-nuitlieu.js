/* Ambiance « Nuit du lieu » (id nuitlieu). Surcharge seule, injectée par docs/maquettes/_h-amb-nuitlieu.html.
   L'exécution de « Nuit océane » (texte sable, corail brique à texte blanc, or réservé à un seul élément) avec la
   teinte de fond tirée de la photo affichée, comme Apple Music avec les pochettes.
   - On ne prend pas la moyenne de la photo : on cherche la MER (teintes 150°-250°), sinon la VÉGÉTATION (75°-150°).
     Le ciel (tiers haut) compte peu ; le bas de la photo, celui qui coule dans la page, compte le plus.
   - La teinte est ramenée dans la bande océane 183°-224° (un lagon reste cyan, jamais vert sapin) et les écarts autour de 196° sont amplifiés : un lagon
     turquoise et une mer bleu profond donnent deux nuits nettement différentes.
   - Planchers : saturation >= 0,56, luminosité du fond >= 11 % : une photo terne ne donne jamais un gris ardoise.
     Sans mer ni végétation lisible, c'est le pétrole de « Nuit océane » (197°) qui sert de teinte plancher.
   - Gamme : voile (le plus sombre), fond (bas de page), haut (sous la photo : plus clair et plus cyan), carte,
     carte2, filet. Le texte reste sable ; le sable secondaire est relevé si un fond le demande (WCAG mesuré). */
(function () {
  var D = document, R = D.documentElement;
  var cache = {}, pending = {}, cur = '';
  var PETROLE = { h: 197, s: 0.66, why: 'pétrole (plancher)' };

  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    function f(n) { var k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }
    return [f(0) * 255, f(8) * 255, f(4) * 255].map(Math.round);
  }
  function rgb2hsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0;
    if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    return [h, mx ? d / mx : 0, mx];
  }
  function hex(c) { return '#' + c.map(function (v) { return ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2); }).join(''); }
  function lum(c) {
    var a = c.map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mix(a, b, t) { return a.map(function (v, i) { return Math.round(v * (1 - t) + b[i] * t); }); }
  /* Sable secondaire : même teinte sable, éclairci jusqu'au contraste demandé contre chaque fond. */
  function liftSable(base, fonds, min) {
    for (var t = 0; t <= 1; t += 0.02) {
      var c = mix(base, [244, 231, 207], t);
      if (fonds.every(function (f) { return ratio(c, f) >= min; })) return c;
    }
    return [244, 231, 207];
  }

  /* --- Lecture de la photo : pic de la mer, pic de la végétation --- */
  function sample(img, box) {
    box = box || img;
    var W = 48, H = 64, cv = D.createElement('canvas'); cv.width = W; cv.height = H;
    var cx = cv.getContext('2d', { willReadFrequently: true });
    var nw = img.naturalWidth, nh = img.naturalHeight, bw = box.clientWidth || nw, bh = box.clientHeight || nh;
    var k = Math.max(bw / nw, bh / nh), sw = Math.min(nw, bw / k), sh = Math.min(nh, bh / k);
    var pos = ((box.isConnected ? getComputedStyle(box).objectPosition : '') || '50% 50%').split(' ');
    function pc(v) { return /%$/.test(v) ? parseFloat(v) / 100 : v === 'left' || v === 'top' ? 0 : v === 'right' || v === 'bottom' ? 1 : 0.5; }
    cx.drawImage(img, (nw - sw) * pc(pos[0]), (nh - sh) * pc(pos[1] || '50%'), sw, sh, 0, 0, W, H);
    var px = cx.getImageData(0, 0, W, H).data, N = 36, bins = new Float64Array(N), sat = new Float64Array(N), tot = 0;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var i = (y * W + x) * 4, v = rgb2hsv(px[i], px[i + 1], px[i + 2]);
      if (v[2] < 0.12 || v[2] > 0.985 || v[1] < 0.12) continue;
      var yy = y / H, w = Math.pow(v[1], 1.2) * Math.sqrt(v[2]) * (yy < 0.33 ? 0.25 : 0.5 + 1.5 * (yy - 0.33) / 0.67);
      var b = Math.floor(v[0] / 10) % N; bins[b] += w; sat[b] += w * v[1]; tot += w;
    }
    function peak(lo, hi) {
      var best = -1, bw2 = 0;
      for (var k2 = 0; k2 < N; k2++) {
        var c = k2 * 10 + 5; if (c < lo || c > hi) continue;
        var s3 = bins[(k2 + N - 1) % N] * 0.5 + bins[k2] + bins[(k2 + 1) % N] * 0.5;
        if (s3 > bw2) { bw2 = s3; best = k2; }
      }
      if (best < 0 || !tot) return null;
      var ax = 0, ay = 0, ss = 0, ww = 0;
      [-1, 0, 1].forEach(function (o) {
        var k3 = (best + o + N) % N, a = (k3 * 10 + 5) * Math.PI / 180, wk = o ? 0.5 : 1;
        ax += Math.cos(a) * bins[k3] * wk; ay += Math.sin(a) * bins[k3] * wk; ss += sat[k3] * wk; ww += bins[k3] * wk;
      });
      var h = Math.atan2(ay, ax) * 180 / Math.PI; if (h < 0) h += 360;
      return { h: h, s: ww ? ss / ww : 0.4, share: bw2 / tot };
    }
    return { mer: peak(150, 250), vert: peak(75, 150), tot: tot };
  }

  /* Choix de la teinte : la mer d'abord, la végétation sinon, le pétrole en plancher.
     v4 : trois familles nettement distinctes. LAGON (mer cyan, peu de végétation) : turquoise 178°-184°, fond plus
     lumineux (16,5 %). JUNGLE (côte verte) : émeraude profond (~171°). MER PROFONDE : bleu nuit 205°-224°. */
  function choisir(t) {
    var p, why;
    if (t && t.mer && t.mer.share > 0.1) { p = t.mer; why = 'mer'; }
    else if (t && t.vert && t.vert.share > 0.18) { p = { h: 176 - (150 - Math.min(150, t.vert.h)) * 0.05, s: t.vert.s }; why = 'végétation'; }
    else return PETROLE;
    var vs = t.vert ? t.vert.share : 0;
    var kv = Math.max(0, Math.min(0.9, (vs - 0.12) * 10));
    var lagon = kv < 0.3 ? Math.max(0, Math.min(1, (192 - p.h) / 12)) : 0;
    var h;
    if (lagon > 0) h = Math.max(176, Math.min(184, 178 + (p.h - 175) * 0.4)) * lagon + (196 + (p.h - 196) * 2.2) * (1 - lagon);
    else {
      h = Math.max(183, Math.min(224, 196 + (p.h - 196) * 2.2));
      h = h + (166 - h) * kv;                     // côte verte : vers l'émeraude
    }
    return { h: h, s: p.s, kv: kv, lagon: lagon, why: why + ' h' + Math.round(p.h) + ' (' + Math.round(p.share * 100) + ' %) vert ' + (t.vert ? Math.round(t.vert.h) + ' ' + Math.round(vs * 100) + ' %' : '-') + (lagon ? ' lagon' : kv > 0.3 ? ' jungle' : '') };
  }

  var SABLE = [244, 231, 207], SABLE2 = [196, 182, 156];
  function gamme(c) {
    var h = c.h, kv = c.kv || 0, lg = c.lagon || 0;
    var s = Math.max(0.56 + 0.08 * kv + 0.06 * lg, Math.min(0.8, c.s * 1.05 + 0.08 * kv));
    var bleu = Math.max(0, Math.min(1, (h - 200) / 17));              // 1 en mer profonde
    /* Sous la photo : plus clair et plus cyan ; en mer profonde on tire plus fort vers le cyan et on sature (pas de bleu corporate). */
    var hHaut = h + (186 - h) * (0.45 + 0.22 * bleu);
    var voile = hsl2rgb(h, s, 0.065 + 0.02 * lg),
        fond = hsl2rgb(h, s, 0.115 + 0.05 * lg + 0.005 * kv),
        haut = hsl2rgb(hHaut, Math.min(0.82, s + 0.08 + 0.08 * bleu), 0.25 + 0.005 * lg),
        carte = hsl2rgb(h, s * 0.86, 0.165 + 0.04 * lg + 0.012 * kv),
        carte2 = hsl2rgb(h, s * 0.8, 0.215 + 0.04 * lg + 0.012 * kv),
        filet = hsl2rgb(h, s * 0.55, 0.36 + 0.03 * lg);
    var sable2 = liftSable(SABLE2, [haut, fond, carte, carte2], 4.6);
    return { voile: voile, fond: fond, haut: haut, carte: carte, carte2: carte2, filet: filet, sable2: sable2 };
  }

  function apply(g, why) {
    var css = '';
    Object.keys(g).forEach(function (k) { R.style.setProperty('--nl-' + k, hex(g[k])); css += k + '=' + hex(g[k]) + ' '; });
    R.setAttribute('data-nuitlieu', why);
    var cor = [194, 61, 34], blanc = [255, 255, 255], or = [230, 194, 136];
    var c = {
      'sable/haut': ratio(SABLE, g.haut), 'sable/fond': ratio(SABLE, g.fond), 'sable/carte2': ratio(SABLE, g.carte2),
      'sable2/haut': ratio(g.sable2, g.haut), 'sable2/fond': ratio(g.sable2, g.fond), 'sable2/carte': ratio(g.sable2, g.carte), 'sable2/carte2': ratio(g.sable2, g.carte2),
      'or/fond': ratio(or, g.fond), 'or/haut': ratio(or, g.haut), 'filet/fond': ratio(g.filet, g.fond), 'filet/carte': ratio(g.filet, g.carte),
      'blanc/corail': ratio(blanc, cor), 'corail/fond': ratio(cor, g.fond), 'corail/haut': ratio(cor, g.haut)
    };
    Object.keys(c).forEach(function (k) { c[k] = Math.round(c[k] * 100) / 100; });
    window.__nl = { gamme: css, contrastes: c, source: why };
    window.__lieu = window.__nl;
  }

  function calc(img, box) {
    var t = null; try { t = sample(img, box); } catch (e) { t = null; }
    var ch = choisir(t);
    return { g: gamme(ch), why: ch.why + ' > h' + Math.round(ch.h) };
  }
  function heroImg() {
    var scr = D.body && D.body.getAttribute('data-screen');
    if (scr === 'detail') return D.getElementById('dHeroPhoto');
    var track = D.querySelector('#home .ac-slides') || (D.querySelector('#home .ac-slide') && D.querySelector('#home .ac-slide').parentNode);
    if (!track) return null;
    var slides = track.querySelectorAll('.ac-slide'); if (!slides.length) return null;
    var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    var on = D.querySelector('#home .ac-dot.on');
    if (on && on.getAttribute('data-ac-pick') != null) i = +on.getAttribute('data-ac-pick');
    var s = slides[Math.max(0, Math.min(slides.length - 1, i))];
    return s && s.querySelector('.ac-slide-img');
  }
  function fromImg(img) {
    var key = img.currentSrc || img.src;
    if (!key || /^data:/.test(key) || key === cur) return;
    if (cache[key]) { cur = key; apply(cache[key].g, cache[key].why); return; }
    if (!img.complete || !img.naturalWidth || pending[key]) return;
    var raw = new Image(); pending[key] = 1;
    raw.onload = function () {
      cache[key] = calc(raw, img); delete pending[key];
      var hi = heroImg() || {};
      if (hi.currentSrc === key || hi.src === key) { cur = key; apply(cache[key].g, cache[key].why); }
    };
    raw.onerror = function () { delete pending[key]; };
    raw.src = key;
  }
  function tick() { var im = heroImg(); if (im) fromImg(im); }

  apply(gamme(PETROLE), 'pétrole (défaut)');
  D.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') tick(); }, true);
  D.addEventListener('scroll', tick, true);
  setInterval(tick, 300);
  tick();
  window.__dump = function () { return JSON.stringify(window.__nl, null, 1); };
})();
