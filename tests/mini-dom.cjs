'use strict';
/* Un DOM minimal pour faire tourner pour de bon les feuilles de contrib.js et proposer.js dans node:test (sans dépendance).
   Couvre : analyse des gabarits HTML, sélecteurs simples (balise, #id, .classe, [attr], [attr=v], descendant, listes « , »),
   attributs, dataset, classList, hidden, disabled, value, textContent, id, firstChild, prepend, contains, événements qui remontent, click() qui soumet un
   formulaire, focus(). Rien de plus : si un écran a besoin d'autre chose, le test échoue au lieu de mentir. */
const VIDES = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'source']);
const decode = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[k]));
const camel = (s) => s.replace(/-([a-z])/g, (m, c) => c.toUpperCase());
const tiret = (s) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

class Event {
  constructor(type, o = {}) { this.type = type; this.bubbles = !!o.bubbles; this.cancelable = !!o.cancelable; this.defaultPrevented = false; this.arret = false; this.detail = o.detail; }
  preventDefault() { this.defaultPrevented = true; }
  stopPropagation() { this.arret = true; }
}
class CustomEvent extends Event { constructor(t, o = {}) { super(t, o); } }

class Texte {
  constructor(t) { this.data = t; this.parentNode = null; this.nodeType = 3; }
  get textContent() { return this.data; }
}

function creerDocument() {
  let actif = null;
  const ecoutes = new Map();
  class Element {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.attrs = new Map(); this.childNodes = []; this.parentNode = null; this.ecoutes = new Map(); this.nodeType = 1; this._value = null; }
    get localName() { return this.tagName.toLowerCase(); }
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    removeAttribute(k) { this.attrs.delete(k); }
    hasAttribute(k) { return this.attrs.has(k); }
    get id() { return this.getAttribute('id') || ''; }
    set id(v) { this.setAttribute('id', v); }
    get className() { return this.getAttribute('class') || ''; }
    set className(v) { this.setAttribute('class', v); }
    get classList() {
      const el = this, liste = () => el.className.split(/\s+/).filter(Boolean), ecrire = (l) => el.setAttribute('class', l.join(' '));
      return {
        add: (...c) => ecrire([...new Set([...liste(), ...c])]),
        remove: (...c) => ecrire(liste().filter((x) => !c.includes(x))),
        contains: (c) => liste().includes(c),
        toggle: (c, on) => { const a = on === undefined ? !liste().includes(c) : !!on; if (a) ecrire([...new Set([...liste(), c])]); else ecrire(liste().filter((x) => x !== c)); return a; },
      };
    }
    get dataset() {
      const el = this;
      return new Proxy({}, {
        get: (t, k) => (typeof k === 'string' ? el.getAttribute('data-' + tiret(k)) ?? undefined : undefined),
        set: (t, k, v) => { el.setAttribute('data-' + tiret(k), v); return true; },
        ownKeys: () => [...el.attrs.keys()].filter((k) => k.startsWith('data-')).map((k) => camel(k.slice(5))),
        getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
      });
    }
    get hidden() { return this.hasAttribute('hidden'); }
    set hidden(v) { if (v) this.setAttribute('hidden', ''); else this.removeAttribute('hidden'); }
    get disabled() { return this.hasAttribute('disabled'); }
    set disabled(v) { if (v) this.setAttribute('disabled', ''); else this.removeAttribute('disabled'); }
    get tabIndex() { return Number(this.getAttribute('tabindex') ?? -1); }
    set tabIndex(v) { this.setAttribute('tabindex', v); }
    get value() { return this._value ?? (this.tagName === 'TEXTAREA' ? this.textContent : this.getAttribute('value') ?? ''); }
    set value(v) { this._value = String(v); }
    get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
    get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === doc.documentElement; }
    get offsetParent() { return this.isConnected ? doc.body : null; }
    get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
    set textContent(t) { this.vider(); if (t !== '' && t != null) this.ajouter(new Texte(String(t))); }
    get innerHTML() { return this.childNodes.map(serialiser).join(''); }
    set innerHTML(html) { this.vider(); for (const n of analyser(String(html))) this.ajouter(n); }
    set outerHTML(html) { const p = this.parentNode; if (!p) return; const i = p.childNodes.indexOf(this); const nodes = analyser(String(html)); this.parentNode = null; p.childNodes.splice(i, 1, ...nodes); nodes.forEach((n) => { n.parentNode = p; }); }
    insertAdjacentHTML(pos, html) {
      if (pos !== 'afterend' && pos !== 'beforeend') throw Error('insertAdjacentHTML ' + pos);
      const nodes = analyser(String(html));
      if (pos === 'beforeend') { nodes.forEach((n) => this.ajouter(n)); return; }
      const p = this.parentNode, i = p.childNodes.indexOf(this); p.childNodes.splice(i + 1, 0, ...nodes); nodes.forEach((n) => { n.parentNode = p; });
    }
    vider() { this.childNodes.forEach((n) => { n.parentNode = null; }); this.childNodes = []; }
    ajouter(n) { if (n.parentNode) n.parentNode.childNodes.splice(n.parentNode.childNodes.indexOf(n), 1); n.parentNode = this; this.childNodes.push(n); }
    get firstChild() { return this.childNodes[0] || null; }
    prepend(n) { if (n.parentNode) n.parentNode.childNodes.splice(n.parentNode.childNodes.indexOf(n), 1); n.parentNode = this; this.childNodes.unshift(n); }
    contains(n) { for (let e = n; e; e = e.parentNode) if (e === this) return true; return false; }
    append(...ns) { for (const n of ns) this.ajouter(typeof n === 'string' ? new Texte(n) : n); }
    remove() { if (this.parentNode) { this.parentNode.childNodes.splice(this.parentNode.childNodes.indexOf(this), 1); this.parentNode = null; } }
    descendants() { const out = []; const f = (e) => { for (const c of e.children) { out.push(c); f(c); } }; f(this); return out; }
    querySelectorAll(sel) { return this.descendants().filter((e) => correspond(e, sel, this)); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    matches(sel) { return correspond(this, sel, null); }
    closest(sel) { for (let e = this; e && e.nodeType === 1; e = e.parentNode) if (e.matches(sel)) return e; return null; }
    addEventListener(t, f) { if (!this.ecoutes.has(t)) this.ecoutes.set(t, []); this.ecoutes.get(t).push(f); }
    removeEventListener(t, f) { const l = this.ecoutes.get(t); if (l) l.splice(l.indexOf(f) >>> 0, 1); }
    dispatchEvent(ev) {
      ev.target = this;
      for (let e = this; e; e = e.parentNode) {
        ev.currentTarget = e;
        for (const f of [...(e.ecoutes.get(ev.type) || [])]) f.call(e, ev);
        if (ev.arret || !ev.bubbles) return !ev.defaultPrevented;
      }
      if (this.isConnected) for (const f of [...(ecoutes.get(ev.type) || [])]) f.call(doc, ev);
      return !ev.defaultPrevented;
    }
    click() {
      if (this.disabled) return;
      const ok = this.dispatchEvent(new Event('click', { bubbles: true, cancelable: true }));
      if (ok && this.tagName === 'BUTTON' && (this.getAttribute('type') || 'submit') === 'submit') this.closest('form')?.requestSubmit();
    }
    requestSubmit() { this.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }
    focus() { actif = this; }
    blur() { if (actif === this) actif = null; }
    scrollTo() {}
    scrollIntoView() {}
  }
  function serialiser(n) {
    if (n.nodeType === 3) return n.data.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const a = [...n.attrs].map(([k, v]) => (v === '' ? ' ' + k : ` ${k}="${v.replace(/"/g, '&quot;')}"`)).join('');
    return `<${n.localName}${a}>` + (VIDES.has(n.localName) ? '' : n.innerHTML + `</${n.localName}>`);
  }
  function analyser(html) {
    const racine = new Element('#racine'), pile = [racine];
    const re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
    let m;
    while ((m = re.exec(html))) {
      const haut = pile[pile.length - 1];
      if (m[1]) { const t = m[1].toLowerCase(); for (let i = pile.length - 1; i > 0; i--) if (pile[i].localName === t) { pile.length = i; break; } }
      else if (m[2]) {
        const e = new Element(m[2].toLowerCase());
        for (const a of (m[3] || '').matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) e.attrs.set(a[1].toLowerCase(), decode(a[2] ?? a[3] ?? a[4] ?? ''));
        haut.ajouter(e);
        if (!m[4] && !VIDES.has(e.localName)) pile.push(e);
      } else if (m[5]) haut.ajouter(new Texte(decode(m[5])));
    }
    const out = racine.childNodes.slice(); out.forEach((n) => { n.parentNode = null; }); return out;
  }
  /* Sélecteurs : listes « a, b » ; descendants « a b » ; composés tag#id.classe[attr=v]. */
  const decouper = (s) => { const out = []; let p = 0, cur = ''; for (const c of s) { if (c === '[') p++; if (c === ']') p--; if (c === ',' && !p) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out.map((x) => x.trim()).filter(Boolean); };
  const parties = (s) => { const out = []; let p = 0, cur = ''; for (const c of s) { if (c === '[') p++; if (c === ']') p--; if (/\s/.test(c) && !p) { if (cur) out.push(cur); cur = ''; } else cur += c; } if (cur) out.push(cur); return out; };
  function simple(e, s) {
    const re = /^([a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]/g;
    let m, lu = 0;
    while ((m = re.exec(s)) && m[0]) {
      lu += m[0].length;
      if (m[1] && e.localName !== m[1].toLowerCase()) return false;
      if (m[2] && e.id !== m[2]) return false;
      if (m[3] && !e.classList.contains(m[3])) return false;
      if (m[4]) { const v = e.getAttribute(m[4]); if (v === null) return false; const att = m[5] ?? m[6] ?? m[7]; if (att !== undefined && v !== att) return false; }
    }
    if (lu !== s.length) throw Error('sélecteur non pris en charge par mini-dom : ' + s);
    return true;
  }
  function correspond(e, sel, borne) {
    return decouper(sel).some((un) => {
      const ps = parties(un);
      if (!simple(e, ps[ps.length - 1])) return false;
      let i = ps.length - 2, n = e.parentNode;
      while (i >= 0 && n && n !== borne && n.nodeType === 1) { if (simple(n, ps[i])) i--; n = n.parentNode; }
      return i < 0;
    });
  }
  const html = new Element('html'), body = new Element('body');
  html.ajouter(body);
  const doc = {
    documentElement: html, body,
    get activeElement() { return actif && actif.isConnected ? actif : body; },
    createElement: (t) => new Element(t),
    querySelector: (s) => html.querySelector(s),
    querySelectorAll: (s) => html.querySelectorAll(s),
    getElementById: (id) => html.querySelector('#' + id),
    addEventListener: (t, f) => { if (!ecoutes.has(t)) ecoutes.set(t, []); ecoutes.get(t).push(f); },
    removeEventListener: () => {},
    dispatchEvent: (ev) => { ev.target = doc; for (const f of [...(ecoutes.get(ev.type) || [])]) f.call(doc, ev); return true; },
  };
  html.setAttribute('lang', 'fr');
  Object.defineProperty(html, 'lang', { get: () => html.getAttribute('lang') });
  return doc;
}

module.exports = { creerDocument, Event, CustomEvent };
