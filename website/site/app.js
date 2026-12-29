/* Router, navigation, quick search */
(() => {
  'use strict';
  const { C, T, $, $$, esc } = U;
  const main = (U.main = $('#main'));
  const NAV = [
    ['finder', 'Finder'],
    ['explore', 'Explore'],
    ['models', 'Models'],
    ['prices', 'Prices'],
    ['how', 'How it works'],
    ['api/', 'API'],
  ];
  const MORE = [
    ['compare', 'Compare'],
    ['cost', 'Run cost'],
    ['coverage', 'Coverage'],
    ['routes', 'Task routes'],
    ['guides', 'Guides'],
  ];
  // Views live behind '#', separate pages end with a slash
  const adr = (h) => (h.endsWith('/') ? h : '#' + h);
  const moved = new Set([
    'human-friendly-language',
    'why',
    'cost-api',
    'pricing-history',
    'suggest',
    'matrix-results',
    'model-recommendation',
    'code-review',
    'usage',
    'worked-cost-example',
    'benchmarks',
    'benchmark-teaser',
    'family',
  ]);
  let now = null,
    last = '';

  U.render = (still) => {
    if (moved.has(location.hash.slice(1))) {
      location.replace('library.html' + location.hash);
      return;
    }
    if (location.hash === '#install') U.put('guides', {});
    if (location.hash === '#method') U.put('how', {});
    const { view, p } = U.state(),
      y = scrollY,
      f = document.activeElement?.id;
    now?.leave?.();
    document.body.classList.remove('noscroll');
    now = U.VIEWS[view](p);
    document.body.dataset.view = view;
    document.title = now.title + ' · Token Economy';
    main.innerHTML = now.html;
    now.wire?.();
    U.tray();
    const k = view === 'model' ? 'models' : view,
      m = MORE.find((x) => x[0] === k);
    if (last !== k) {
      last = k;
      $('#nav').innerHTML =
        NAV.map(([h, t]) => `<a href="${adr(h)}"${h === k ? ' aria-current="page"' : ''}>${t}</a>`).join('') +
        `<details><summary${m ? ' class="on"' : ''}>More</summary><div>${MORE.map(([h, t]) => `<a href="${adr(h)}"${h === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}<a href="https://github.com/agent-orc/token-economy" target="_blank" rel="noopener">GitHub ↗</a></div></details>`;
    }
    $('#nav').classList.remove('open');
    $$('#nav details').forEach((d) => (d.open = false));
    $('.menu').setAttribute('aria-expanded', 'false');
    $('#foot').innerHTML =
      `<span>Benchmarks of ${C.day(T.asOf)}, prices of ${C.day(T.pricesAsOf)}</span><span>List prices, no subscription quota</span>`;
    if (still) {
      scrollTo(0, y);
      if (f) document.getElementById(f)?.focus({ preventScroll: true });
    } else scrollTo(0, 0);
  };
  $('.menu').onclick = (e) => {
    const o = $('#nav').classList.toggle('open');
    e.target.setAttribute('aria-expanded', o);
  };
  document.addEventListener('click', (e) => {
    const d = $('#nav details');
    if (d?.open && !d.contains(e.target)) d.open = false;
  });
  addEventListener('hashchange', () => {
    if (location.hash !== '#main') U.render();
  });

  /* Quick search: models, tasks, benchmarks and pages in one field */
  const INDEX = [
    ...[...NAV, ...MORE].map(([h, t]) => ({ t, k: 'Page', h: adr(h) })),
    ...T.tasks.map((t) => ({ t: t.label, k: 'Task', h: '#finder?task=' + t.id })),
    ...Object.entries(T.models).map(([k, m]) => ({
      t: m.name,
      s: m.id,
      k: 'Model',
      i: k,
      h: '#model?id=' + encodeURIComponent(m.id),
    })),
    ...Object.entries(T.boards).map(([b, x]) => ({
      t: x.name,
      k: 'Benchmark',
      h:
        '#explore?' +
        U.q({
          x: C.rows(b).length > 1 ? 'c:' + b : 'rel',
          y: 's:' + b,
          z: C.rows(b).length > 1 ? 'eff' : 'out',
        }),
    })),
    ...T.insights.map((i) => ({
      t: i.t,
      k: 'Worth knowing',
      h:
        '#explore?' +
        U.q({
          x: C.rows(i.b).length > 1 ? 'c:' + i.b : 'rel',
          y: 's:' + i.b,
          z: C.rows(i.b).length > 1 ? 'eff' : 'out',
        }),
    })),
  ];
  const dlg = $('#quick'),
    inp = $('#qs'),
    res = $('#qr');
  let hits = [],
    at = 0;
  const list = () => {
    const w = inp.value.toLowerCase().split(/\s+/).filter(Boolean);
    hits = INDEX.map((x) => {
      const t = (x.t + ' ' + (x.s || '') + ' ' + x.k).toLowerCase();
      return w.every((q) => t.includes(q))
        ? { x, r: w.length && x.t.toLowerCase().startsWith(w[0]) ? 0 : 1 }
        : null;
    })
      .filter(Boolean)
      .sort((a, b) => a.r - b.r)
      .slice(0, 12)
      .map((h) => h.x);
    at = Math.min(at, Math.max(0, hits.length - 1));
    res.innerHTML =
      hits
        .map(
          (h, i) =>
            `<a role="option" id="qo${i}" href="${esc(h.h)}" aria-selected="${i === at}">${h.i ? U.icon(h.i, 24) : ''}<b>${esc(h.t)}</b><span>${h.k}</span></a>`,
        )
        .join('') || '<p class="empty">Nothing found.</p>';
    inp.setAttribute('aria-activedescendant', hits.length ? 'qo' + at : '');
  };
  const open = () => {
    inp.value = '';
    at = 0;
    list();
    dlg.showModal();
    inp.focus();
  };
  $('#qopen').onclick = open;
  inp.oninput = () => {
    at = 0;
    list();
  };
  res.onclick = (e) => {
    if (e.target.closest('a')) dlg.close();
  };
  dlg.onclick = (e) => {
    if (e.target === dlg) dlg.close();
  };
  inp.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1);
      list();
    } else if (e.key === 'Enter' && hits[at]) {
      e.preventDefault();
      dlg.close();
      const same = location.hash === hits[at].h;
      location.assign(hits[at].h);
      if (same) U.render();
    }
  };
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      dlg.open ? dlg.close() : open();
    } else if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !dlg.open) {
      e.preventDefault();
      const f = $('#fq');
      if (f) {
        f.focus();
        f.select();
      } else open();
    }
  });

  U.render();
})();
