/* Outil des tests d'ambiance : résout les jetons de activity-theme.css en « Nuit du lieu » (plancher) et en « Plein
   soleil », et relève dans TOUTES les feuilles les règles qui posent un aplat --t-main / --t-main2 avec un texte. */
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const sans = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
function decls(body) {
  const o = {};
  for (const m of body.matchAll(/(--?[\w-]+|[a-z-]+)\s*:\s*((?:[^;()]|\((?:[^()]|\([^()]*\))*\))*)/g)) o[m[1].trim()] = m[2].replace(/!important/g, '').trim();
  return o;
}
/* Jetons d'un mode : tous les blocs :root (sans media), puis le bloc de l'ambiance. */
function jetons(mode) {
  const css = sans(fs.readFileSync(path.join(ROOT, 'activity-theme.css'), 'utf8')).replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const v = {};
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    if (sel === ':root') Object.assign(v, decls(m[2]));
  }
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    if (sel.startsWith(`html[data-ambiance=${mode}]:root`)) Object.assign(v, decls(m[2]));
  }
  for (const m of css.matchAll(/@property (--[\w-]+)\{[^}]*initial-value:([^;}]+)/g)) if (!(m[1] in v)) v[m[1]] = m[2].trim();
  return v;
}
function hex(h) { h = h.slice(1); if (h.length <= 4) h = h.replace(/./g, '$&$&'); const n = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); n.push(h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1); return n; }
function split(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; }
function couleur(val, v, prof = 0) {
  if (prof > 30 || val == null) return null;
  val = val.trim();
  const mv = /^var\((--[\w-]+)\s*(?:,\s*([\s\S]*))?\)$/.exec(val);
  if (mv) return couleur(v[mv[1]] != null ? v[mv[1]] : mv[2], v, prof + 1);
  if (/^#[0-9a-f]{3,8}$/i.test(val)) return hex(val);
  if (val === 'transparent') return [0, 0, 0, 0];
  if (val === 'white') return [255, 255, 255, 1];
  if (val === 'black') return [0, 0, 0, 1];
  const rg = /^rgba?\(([^)]*)\)$/.exec(val);
  if (rg) { const p = rg[1].split(/[\s,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; }
  const cm = /^color-mix\(in srgb\s*,([\s\S]*)\)$/.exec(val);
  if (cm) {
    const [a, b] = split(cm[1]);
    const pa = /\s([\d.]+)%$/.exec(a), pb = /\s([\d.]+)%$/.exec(b);
    const ca = couleur(pa ? a.slice(0, pa.index) : a, v, prof + 1), cb = couleur(pb ? b.slice(0, pb.index) : b, v, prof + 1);
    if (!ca || !cb) return null;
    let wa = pa ? +pa[1] / 100 : pb ? 1 - pb[1] / 100 : 0.5, wb = pb ? +pb[1] / 100 : 1 - wa;
    const A = ca[3] * wa, Bw = cb[3] * wb, al = A + Bw;
    if (!al) return [0, 0, 0, 0];
    return [0, 1, 2].map(i => (ca[i] * A + cb[i] * Bw) / al).concat(al);
  }
  return null;
}
const lum = c => { const a = c.slice(0, 3).map(x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
const sur = (c, f) => c[3] >= 1 ? c : [0, 1, 2].map(i => c[i] * c[3] + f[i] * (1 - c[3])).concat(1);
function rapport(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
/* Règles « aplat --t-main + texte » de toutes les feuilles. couleurTexte : la valeur de color (jetons seulement). */
function aplats() {
  const out = [];
  for (const f of fs.readdirSync(ROOT).filter(n => n.endsWith('.css')).sort()) {
    const css = sans(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const d = decls(m[2]);
      const bg = d['background-color'] || d.background;
      if (!bg || !/^var\(--t-main2?\)$/.test(bg.trim())) continue;
      if (!d.color || !/^var\(--[\w-]+\)$/.test(d.color.trim())) continue;
      out.push({ fichier: f, selecteur: m[1].trim().replace(/\s+/g, ' ').slice(0, 160), fond: bg.trim(), texte: d.color.trim() });
    }
  }
  return out;
}
module.exports = { jetons, couleur, rapport, sur, aplats };
