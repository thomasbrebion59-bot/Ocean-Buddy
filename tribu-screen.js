/* Tribu (lot 1, 8 décembre 2026) : l'onglet de la communauté, au centre de la barre.
   Quatre rubriques : Fil (récits « Ils y étaient »), Questions, Apprendre (leçons, lecons-model.js) et Pépites.
   Fil, Questions et Pépites viennent de la branche tribu (serveur ob-api) : tant que leurs modules ne sont pas là, chaque
   rubrique affiche un état vide honnête (OBUI.emptyState), jamais de faux contenu ni de faux compteur.
   Pour éviter la « ville fantôme », l'onglet s'ouvre sur la première rubrique qui a du contenu (Apprendre sinon).
   Une leçon se joue en story plein écran avec le lecteur de « Vis-le avant » (OceanVisLeAvant.jouer).
   Pictos peints attendus dans assets/pictos/tribu/ (docs/interface/PICTOS.md), lus par OBKit.picto ; repli sur les pictos actuels. */
(() => {
  'use strict';
  const root = document.getElementById('tribuRoot');
  if (!root) return;
  const T = s => (typeof window.obT === 'function' ? window.obT(s) : s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lang = () => (window.OB_I18N && OB_I18N.lang) || 'fr';
  const KEY = 'ob_tribu_rubrique';

  const RUBRIQUES = [
    { id: 'fil', label: 'Fil', repli: 'assets/pictos/guide/g-speech.webp' },
    { id: 'questions', label: 'Questions', repli: 'assets/pictos/guide/g-compass.webp' },
    { id: 'apprendre', label: 'Apprendre', repli: 'assets/pictos/guide/g-book.webp' },
    { id: 'pepites', label: 'Pépites', repli: 'assets/pictos/pictos/etoile.webp' }
  ];
  /* Chemin résolu à la fabrication (OBKit.picto, table de scripts/build-pictos.mjs) : le picto peint s'il est livré, sinon
     son repli, jamais un fichier absent (aucune erreur 404 au démarrage). */
  const ic = r => { try { const p = window.OBKit && typeof OBKit.picto === 'function' ? OBKit.picto('tribu/' + r.id) : null; return p && p.connu ? p.src : r.repli; } catch (_) { return r.repli; } };
  /* Contenu communautaire : fourni plus tard par la branche tribu (window.OceanTribu.contenu(rubrique) → tableau ou null). */
  const contenu = id => {
    try { return window.OceanTribu && typeof OceanTribu.contenu === 'function' ? OceanTribu.contenu(id) : null; } catch (_) { return null; }
  };
  const VIDES = {
    fil: { title: 'Sois le premier à raconter', text: 'Tu rentres d’une session ? Raconte-la depuis la fiche du spot : les prochains sauront à quoi s’attendre.', action: 'Choisir un spot' },
    questions: { title: 'Pose la première question', text: 'Une marée, un accès, un spot pour débuter : la Tribu répond depuis la fiche du spot.', action: 'Explorer les spots' },
    pepites: { title: 'Les pépites du coin', text: 'Le meilleur endroit pour manger, se changer ou voir le coucher du soleil, partagé par ceux qui y étaient.', action: 'Explorer les spots' }
  };

  let rubrique = null;
  const img = (src, repli, cls, alt = '') => `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" decoding="async" loading="lazy" onerror="if(this.dataset.r!=='1'){this.dataset.r='1';this.src='${esc(repli)}'}">`;

  function choisirDefaut() {
    let mem = null;
    try { mem = sessionStorage.getItem(KEY); } catch (_) {}
    if (mem && RUBRIQUES.some(r => r.id === mem)) return mem;
    const plein = ['fil', 'questions', 'pepites'].find(id => { const c = contenu(id); return Array.isArray(c) && c.length; });
    return plein || 'apprendre';
  }

  function shell() {
    root.innerHTML = `
      <header class="tb-head">
        <p class="tb-k">${esc(T('Tribu'))}</p>
        <h2 class="tb-h">${esc(T('Ceux qui y étaient'))}</h2>
        <p class="tb-sub">${esc(T('Récits, questions et bons plans de voyageurs, et des leçons pour bien démarrer.'))}</p>
      </header>
      <div class="tb-tabs" role="tablist" aria-label="${esc(T('Rubriques de la Tribu'))}">
        ${RUBRIQUES.map(r => `<button type="button" class="tb-tab" role="tab" id="tbTab-${r.id}" aria-controls="tbPanel" data-rub="${r.id}">${img(ic(r), r.repli, 'tb-tab-ic')}<span>${esc(T(r.label))}</span></button>`).join('')}
      </div>
      <div class="tb-panel" id="tbPanel" role="tabpanel" tabindex="-1"></div>`;
    root.querySelector('.tb-tabs').addEventListener('click', e => {
      const b = e.target.closest('[data-rub]');
      if (b) montrer(b.dataset.rub, true);
    });
    root.querySelector('.tb-tabs').addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = RUBRIQUES.findIndex(r => r.id === rubrique);
      const n = RUBRIQUES[(i + (e.key === 'ArrowRight' ? 1 : RUBRIQUES.length - 1)) % RUBRIQUES.length].id;
      montrer(n, true);
      root.querySelector(`[data-rub="${n}"]`).focus();
    });
  }

  function montrer(id, parGeste) {
    rubrique = id;
    try { sessionStorage.setItem(KEY, id); } catch (_) {}
    root.querySelectorAll('.tb-tab').forEach(b => {
      const on = b.dataset.rub === id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    const panel = root.querySelector('#tbPanel');
    panel.setAttribute('aria-labelledby', 'tbTab-' + id);
    panel.innerHTML = '';
    if (id === 'apprendre') panel.appendChild(apprendre());
    else panel.appendChild(communaute(id));
    if (parGeste) { panel.classList.remove('tb-in'); void panel.offsetWidth; panel.classList.add('tb-in'); }
  }

  function communaute(id) {
    const c = contenu(id);
    const box = document.createElement('div');
    if (Array.isArray(c) && c.length && window.OceanTribu && typeof OceanTribu.rendre === 'function') {
      box.appendChild(OceanTribu.rendre(id, c));
      return box;
    }
    const v = VIDES[id];
    if (window.OBUI && typeof OBUI.emptyState === 'function') {
      box.appendChild(OBUI.emptyState({ title: T(v.title), text: T(v.text), action: T(v.action), onAction: () => typeof go === 'function' && go('spots') }));
    } else {
      box.innerHTML = `<p class="tb-vide"><b>${esc(T(v.title))}</b>${esc(T(v.text))}</p>`;
    }
    /* Pendant que la Tribu se remplit, les leçons restent à un geste. */
    const lien = document.createElement('button');
    lien.type = 'button'; lien.className = 'tb-more';
    lien.textContent = T('En attendant, apprendre en 3 minutes');
    lien.addEventListener('click', () => montrer('apprendre', true));
    box.appendChild(lien);
    return box;
  }

  /* ---------------- Apprendre ---------------- */
  const NIVEAU = { tous: 'Pour tous', debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Confirmé' };
  function lecons() {
    const L = window.LeconsModel;
    if (!L) return [];
    let sport = null, niveau = null;
    try { sport = (typeof curSport === 'function' && curSport()) || null; } catch (_) {}
    try { niveau = (typeof myLevel === 'function' && myLevel()) || null; } catch (_) {}
    try { return L.liste({ sport, niveau, lang: lang(), traduire: T }) || []; } catch (_) { return []; }
  }
  function apprendre() {
    const list = lecons();
    const box = document.createElement('div');
    box.className = 'tb-learn';
    if (!list.length) { box.innerHTML = `<p class="tb-vide">${esc(T('Les leçons arrivent bientôt.'))}</p>`; return box; }
    const [une, ...autres] = list;
    const carte = (l, grand) => `<button type="button" class="tb-lesson${grand ? ' is-big' : ''}" data-lecon="${esc(l.id)}">
        <span class="tb-lesson-img">${l.illustration ? `<img src="${esc(l.illustration.url)}" alt="" loading="lazy" decoding="async">` : ''}<i class="tb-illu">${esc(T('Scène illustrée'))}</i></span>
        <span class="tb-lesson-txt"><b>${esc(l.titre)}</b><small>${esc(T(NIVEAU[l.niveau] || ''))}${l.duree ? ' · ' + esc(l.duree) : ''}${l.etapes ? ' · ' + l.etapes.length + ' ' + esc(T('étapes')) : ''}</small></span>
      </button>`;
    box.innerHTML = `<p class="tb-sec">${esc(T('Pour bien démarrer'))}</p>${carte(une, true)}
      <p class="tb-sec">${esc(T('Toutes les leçons'))}</p><div class="tb-grid">${autres.map(l => carte(l, false)).join('')}</div>`;
    box.addEventListener('click', e => { const b = e.target.closest('[data-lecon]'); if (b) jouerLecon(b.dataset.lecon); });
    return box;
  }
  function jouerLecon(id) {
    const L = window.LeconsModel, P = window.OceanVisLeAvant;
    if (!L || !P || typeof P.jouer !== 'function') return;
    let l = null;
    try { l = L.lecon(id, { lang: lang(), traduire: T }); } catch (_) {}
    if (!l || !Array.isArray(l.etapes)) return;
    const media = l.illustration ? { type: 'scene', url: l.illustration.url, alt: l.illustration.alt, illustree: true } : null;
    const src = (l.source || []);
    const chapitres = l.etapes.map((e, i) => ({
      id: 'etape-' + (i + 1), titre: e.titre, etat: 'plein', texte: e.texte, faits: [],
      medias: media ? [media] : [],
      source: (e.refs || []).map(k => src[k] && src[k].publisher).filter((v, k, a) => v && a.indexOf(v) === k).join(', ')
    }));
    if (Array.isArray(l.astuces) && l.astuces.length) {
      chapitres.push({ id: 'astuces', titre: T('À retenir'), etat: 'plein', texte: l.astuces.slice(0, 3).join(' '), medias: media ? [media] : [], faits: [], source: '' });
    }
    P.jouer({
      spot: { id: l.id, nom: l.titre, lieu: T('Apprendre') },
      accroche: { titre: l.titre, sousTitre: [l.duree, chapitres.length + ' ' + T('étapes')].filter(Boolean).join(' · '), media },
      chapitres, fin: { actions: [] }
    }, { nom: 'Apprendre', finK: 'Bien joué', finTitre: 'Tu en sais un peu plus' });
  }

  let pret = false;
  function rendre() {
    if (!pret) { shell(); pret = true; }
    montrer(rubrique || choisirDefaut(), false);
  }
  window.addEventListener('ocean:navigate', e => { if (e.detail === 'tribu') rendre(); });
  window.OceanTribuEcran = { rendre, montrer: id => { if (!pret) rendre(); montrer(id, true); } };
})();
