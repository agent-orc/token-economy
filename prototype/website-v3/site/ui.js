/* Shared parts of all pages: icons, chips, address, pinned settings */
(() => {
  'use strict';
  const C = window.CORE,
    { T, usd } = C,
    $ = (s, e = document) => e.querySelector(s),
    $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const LABS = {
    any: 'Any lab',
    openai: 'OpenAI',
    anthropic: 'Anthropic',
    google: 'Google',
    other: 'Other labs',
  };
  const U = { VIEWS: Object.create(null) };
  let uhr = 0;
  /* Every model gets an icon. Shape and colour match the lab in all charts, unknown labs get their first letter. */
  U.icon = (key, n = 32) => {
    const m = T.models[key] || { name: key || '?', vendor: 'other' },
      v = m.vendor;
    const f = {
      anthropic: ['#2a78d6', '<circle cx="16" cy="16" r="8"/>'],
      openai: ['#c94f1d', '<rect x="8.5" y="8.5" width="15" height="15" rx="2"/>'],
      google: ['#0f8a5c', '<path d="M16 6.5 25.5 16 16 25.5 6.5 16z"/>'],
    }[v];
    const inner = f
      ? `<g fill="#fff">${f[1]}</g>`
      : `<text x="16" y="21.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="16" font-weight="700" fill="#fff">${esc((m.name.trim()[0] || '?').toUpperCase())}</text>`;
    return `<svg class="ic" width="${n}" height="${n}" viewBox="0 0 32 32" role="img" aria-label="${esc((T.vendors[v] || ['Other lab'])[0])}"><rect width="32" height="32" rx="8" fill="${f ? f[0] : '#526178'}"/>${inner}</svg>`;
  };
  U.mark = (v) =>
    `<svg class="mk" width="14" height="14" viewBox="0 0 32 32" aria-hidden="true"><g fill="${{ anthropic: '#3f8ff2', openai: '#f0683a', google: '#18a874', other: '#d9a900' }[v]}">${{ anthropic: '<circle cx="16" cy="16" r="13"/>', openai: '<rect x="4" y="4" width="24" height="24" rx="4"/>', google: '<path d="M16 1 31 16 16 31 1 16z"/>', other: '<path d="M16 3 31 28H1z"/>' }[v]}</g></svg>`;
  U.name = (key, sub, n) =>
    `<div class="mname">${U.icon(key, n)}<span>${esc(T.models[key].name)}${sub ? `<small>${esc(sub)}</small>` : ''}</span></div>`;
  U.toast = (t) => {
    const e = $('.toast');
    e.textContent = t;
    e.hidden = false;
    clearTimeout(uhr);
    uhr = setTimeout(() => (e.hidden = true), 2800);
  };
  U.copy = async (t, was) => {
    try {
      await navigator.clipboard.writeText(t);
      U.toast(was + ' copied');
    } catch {
      U.toast('Copying is blocked in this browser');
    }
  };
  U.save = (file, text, type) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    U.toast('Downloading ' + file);
  };
  U.csv = (l) =>
    l
      .map((r) =>
        r
          .map((v) => (/[",\n]/.test(v ?? '') ? '"' + String(v).replace(/"/g, '""') + '"' : (v ?? '')))
          .join(','),
      )
      .join('\n');
  U.opt = (v, t, on) => `<option value="${esc(v)}"${v === on ? ' selected' : ''}>${esc(t)}</option>`;
  U.seg = (id, o, on, l) =>
    `<div class="seg" role="group" aria-label="${l}" data-seg="${id}">${Object.entries(o)
      .map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${k === on}">${esc(t)}</button>`)
      .join('')}</div>`;
  U.chip = (attr, v, t, on, title) =>
    `<button type="button" class="chip" ${attr}="${esc(v)}" aria-pressed="${!!on}"${title ? ` title="${esc(title)}"` : ''}>${t}</button>`;
  U.label = (r) => T.models[r.key].name + ' ' + r.effort;
  U.q = (o) =>
    new URLSearchParams(
      Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== '' && v !== false)),
    ).toString();
  const aliases = new Map([['history', 'prices'], ['research', 'coverage'], ['routing', 'router'], ['routes', 'router'], ['guides', 'library']]);
  U.state = () => {
    const [v, q] = location.hash.slice(1).split('?');
    return {
      view: aliases.get(v) ?? (Object.hasOwn(U.VIEWS, v) ? v : 'router'),
      p: Object.fromEntries(new URLSearchParams(q || '')),
    };
  };
  // Quiet address change: the page updates itself, the link stays shareable
  U.put = (v, p) => {
    const current = location.hash.slice(1).split('?')[0];
    if (aliases.get(current) === v) v = current;
    const s = U.q(p);
    history.replaceState(null, '', '#' + v + (s ? '?' + s : ''));
  };
  U.go = (v, p, still) => {
    if (still) {
      U.put(v, p || {});
      U.render(true);
    } else location.hash = '#' + v + (p && U.q(p) ? '?' + U.q(p) : '');
  };
  U.setting = (s, fallback) => {
    const i = (s || '').indexOf(':'),
      k = i < 0 ? s : s.slice(0, i),
      e = i < 0 ? '' : s.slice(i + 1),
      key = C.byId[k] || k;
    return Object.hasOwn(T.models, key) && T.models[key].scored && e ? [key, e] : fallback;
  };
  U.code = ([k, e]) => `${T.models[k].id || k}:${e}`;
  U.efforts = (k) => {
    const l = C.efforts(k),
      std = l.filter((e) => C.RUNGS.includes(e));
    return std.length ? std : l;
  };
  // Pinned settings: collected on every page, compared side by side
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem('te2-pins') || '[]')
        .filter((s) => typeof s === 'string' && U.setting(s))
        .slice(0, 4);
    } catch {
      return [];
    }
  };
  U.pins = read();
  U.pin = (s) => {
    const on = U.pins.includes(s);
    if (!on && U.pins.length >= 4) return U.toast('Four settings are pinned. Remove one first.');
    U.pins = on ? U.pins.filter((x) => x !== s) : [...U.pins, s];
    try {
      localStorage.setItem('te2-pins', JSON.stringify(U.pins));
    } catch {}
    U.tray();
    $$('[data-pin]').forEach((b) => {
      if (b.dataset.pin === s) {
        b.setAttribute('aria-pressed', !on);
        if (b.dataset.long) b.textContent = on ? 'Pin to compare' : 'Pinned';
      }
    });
  };
  U.pinBtn = (s, long) => {
    const on = U.pins.includes(s);
    return `<button type="button" class="btn pinb" data-pin="${esc(s)}"${long ? ' data-long="1"' : ''} aria-pressed="${on}" aria-label="Pin ${esc(s)} to compare">${long ? (on ? 'Pinned' : 'Pin to compare') : '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 1.5h5l-.7 5 2.7 2.6v1.2H8.6V15h-1.2v-4.700H3.500V9.100l2.700-2.600z" fill="currentColor"/></svg>'}</button>`;
  };
  U.tray = () => {
    const t = $('#tray'),
      n = U.pins.length;
    t.hidden = !n || document.body.dataset.view === 'compare';
    t.innerHTML = `<div class="tl">${U.pins
      .map((s) => {
        const [k, e] = U.setting(s);
        return `<span>${U.icon(k, 24)}<b>${esc(T.models[k].name)}</b> ${esc(e)}<button type="button" data-pin="${esc(s)}" aria-label="Remove ${esc(T.models[k].name)}">×</button></span>`;
      })
      .join(
        '',
      )}</div>${n > 1 ? `<a class="btn main" href="#compare?${U.q(Object.fromEntries(U.pins.map((s, i) => ['abcd'[i], s])))}">Compare ${n}</a>` : '<span class="small">Pin one more to compare</span>'}`;
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pin]');
    if (b) {
      e.preventDefault();
      U.pin(b.dataset.pin);
    }
  });
  // Rank of a model per kind of work, dark cell = near the top
  U.skills = (key, wide) =>
    C.SKILLS.map(([, t, b]) => {
      const p = C.places(b),
        x = p.of[key];
      return `<span class="sk${x ? '' : ' no'}" style="--a:${x ? (1 - (x.place - 1) / Math.max(1, p.n - 1)).toFixed(2) : 0}" title="${esc(t)}: ${x ? `rank ${x.place} of ${p.n}, ${C.score(T.boards[b], x.row.score)}` : 'not measured'}">${wide ? `<i>${esc(t)}</i>` : ''}<b>${x ? x.place : '–'}</b></span>`;
    }).join('');
  U.ago = (d) => {
    const n = Math.floor((Date.now() - Date.parse(d + 'T00:00:00Z')) / 864e5);
    return n < 1 ? 'today' : n + (n === 1 ? ' day ago' : ' days ago');
  };
  U.fresh = `<div class="fresh" tabindex="0" title="Benchmarks ${C.day(T.asOf)}, prices ${C.day(T.pricesAsOf)}"><b>${C.day(T.asOf)}</b><span>data checked ${U.ago(T.asOf)}</span></div>`;
  Object.assign(U, { C, T, usd, $, $$, esc, LABS });
  window.U = U;
})();
