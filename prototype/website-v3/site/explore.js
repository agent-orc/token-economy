/* Start page: all settings in a 3D space with free axes. Replaces the 2D chart of version 1 and brings back the Atlas. */
(() => {
  'use strict';
  const { C, T, usd, $, $$, esc, LABS } = U,
    S = window.SPACE;
  const QUESTIONS = [
    {
      t: 'What does more effort buy?',
      p: { x: 'c:aacode21', y: 's:aacode21', z: 'eff', color: 'lab', size: 'same' },
      d: 'Each line is one model from low to max effort. Right is dearer, up is better.',
    },
    {
      t: 'Code and reasoning?',
      p: { x: 's:aacode21', y: 's:aa51', z: 'c:aacode21', color: 'v:aacode21', size: 'same' },
      d: 'Up and right is strong in both. Bright dots give many points per dollar.',
    },
    {
      t: 'Low price, low bill?',
      p: { x: 'out', y: 'c:aa502', z: 's:aa502', color: 's:aa502', size: 'same' },
      d: 'Dots in one column share a list price. Their height is the real cost of a task.',
    },
    {
      t: 'How fast does it improve?',
      p: { x: 'rel', y: 's:aa502', z: 'c:aa502', color: 'v:aa502', size: 'same' },
      d: 'From left to right by release date. Bright dots give many points per dollar.',
    },
    {
      t: 'Who finishes terminal work?',
      p: { x: 'c:tb41', y: 's:tb41', z: 'rel', color: 'lab', size: 'v:tb41' },
      d: 'Cost per solved task. Large dots give many points per dollar.',
    },
    {
      t: 'Who solves puzzles?',
      p: { x: 'c:arc2', y: 's:arc2', z: 'eff', color: 'eff', size: 'same' },
      d: 'ARC-AGI-2 with 81 settings. The colour shows the effort.',
    },
  ];
  const LAYERS = [
    ['lines', 'Model lines'],
    ['curtain', 'Curtains'],
    ['front', 'Best for the money'],
    ['drop', 'Shadows'],
    ['labels', 'Names'],
  ];
  const layers = { lines: true, curtain: true, front: true, drop: true, labels: true };
  let view = null;

  function axisSelect(id, on, t) {
    const g = {};
    for (const m of S.METRICS.map(S.metric)) (g[m.group] ||= []).push(m);
    return `<select id="${id}" aria-label="${t}">${Object.entries(g)
      .map(([k, l]) => `<optgroup label="${k}">${l.map((m) => U.opt(m.id, m.label, on)).join('')}</optgroup>`)
      .join('')}</select>`;
  }
  function read(p) {
    const d = QUESTIONS[0].p,
      ok = (v, f) => (v && S.metric(v) ? v : f),
      r = (s) => {
        const a = (s || '').split('-').map(Number);
        return a.length === 2 && a.every((v) => v >= 0 && v <= 100) && a[0] < a[1]
          ? a.map((v) => v / 100)
          : [0, 1];
      };
    return {
      x: ok(p.x, d.x),
      y: ok(p.y, d.y),
      z: ok(p.z, d.z),
      color: p.color === 'lab' ? 'lab' : ok(p.color, 'lab'),
      size: p.size === 'same' ? 'same' : ok(p.size, 'same'),
      labs: (p.labs || '').split(',').filter((x) => LABS[x] && x !== 'any'),
      q: p.q || '',
      budget: +p.budget || null,
      sel: p.sel && U.setting(p.sel) ? U.setting(p.sel).join(':') : null,
      restricted: p.restricted === '1',
      range: { x: r(p.rx), y: r(p.ry), z: r(p.rz) },
    };
  }
  const write = (c) => {
    const r = (a) =>
      c.range[a][0] === 0 && c.range[a][1] === 1
        ? null
        : c.range[a].map((v) => Math.round(v * 100)).join('-');
    U.put('explore', {
      x: c.x,
      y: c.y,
      z: c.z,
      color: c.color,
      size: c.size,
      labs: c.labs.join(','),
      q: c.q,
      budget: c.budget ? +c.budget.toPrecision(3) : null,
      sel: c.sel,
      restricted: c.restricted ? '1' : null,
      rx: r('x'),
      ry: r('y'),
      rz: r('z'),
    });
  };

  U.VIEWS.explore = (p) => {
    const c = read(p);
    const dual = (a) =>
      `<div class="dual" data-a="${a}"><i></i><input type="range" min="0" max="100" value="${c.range[a][0] * 100}" aria-label="${a.toUpperCase()} axis from"><input type="range" min="0" max="100" value="${c.range[a][1] * 100}" aria-label="${a.toUpperCase()} axis to"></div><div class="ends" id="ends-${a}"><span></span><span></span></div>`;
    const html = `<div class="exhead"><div><h1>Explore models in 3D</h1><p class="lead" id="say"></p></div>${U.fresh}</div>
  <div class="chips scrollx" id="questions" aria-label="Questions">${QUESTIONS.map((q, i) => U.chip('data-ask', i, esc(q.t))).join('')}</div>
  <div class="exgrid"><section class="night" id="stage" aria-label="3D space">
    <div class="axes">${['x', 'y', 'z'].map((a) => `<div class="axis"><span class="tag ${a}">${a.toUpperCase()}</span>${axisSelect('ax-' + a, c[a], a.toUpperCase() + ' axis')}${dual(a)}</div>`).join('')}<button type="button" class="btn nb" id="cycle" title="X becomes Y, Y becomes Z, Z becomes X">Swap axes</button></div>
    <div id="space"></div>
    <div class="under"><div class="seg" role="group" aria-label="View" id="views">${[
      ['free', '3D'],
      ['front', 'Front'],
      ['top', 'Top'],
      ['side', 'Side'],
    ]
      .map(([k, t]) => `<button type="button" data-view="${k}" aria-pressed="${k === 'free'}">${t}</button>`)
      .join(
        '',
      )}</div><div class="zoom"><button type="button" class="btn nb" data-zoom="-1" aria-label="Zoom out">−</button><button type="button" class="btn nb" data-zoom="1" aria-label="Zoom in">+</button><button type="button" class="btn nb" id="full">Full screen</button></div><div class="legend" id="legend"></div></div>
  </section>
  <aside class="side" id="side"></aside></div>
  <section class="card dials" id="dials">
    <div><span class="lab">Labs</span><div class="chips">${Object.keys(T.vendors)
      .map((v) => U.chip('data-lab', v, U.mark(v) + esc(LABS[v]), c.labs.includes(v)))
      .join('')}</div></div>
    <div id="budgetbox"><label for="budget">Budget <output id="budgetout"></output></label><input type="range" id="budget" min="0" max="1000" step="1"></div>
    <div><label for="find">Find a model</label><input id="find" type="search" value="${esc(c.q)}" placeholder="opus, sol max …"></div>
    <div><label for="color">Colour</label><select id="color">${U.opt('lab', 'Lab', c.color)}${S.METRICS.map(
      S.metric,
    )
      .filter((m) => m.group !== 'Cost')
      .map((m) => U.opt(m.id, m.label, c.color))
      .join('')}</select></div>
    <div><label for="dot">Dot size</label><select id="dot">${U.opt('same', 'All the same', c.size)}${S.METRICS.map(
      S.metric,
    )
      .filter((m) => m.group !== 'Score')
      .map((m) => U.opt(m.id, m.label, c.size))
      .join('')}</select></div>
    <div class="wide"><span class="lab">Show</span><div class="chips">${LAYERS.map(([k, t]) => U.chip('data-layer', k, t, layers[k])).join('')}${U.chip('data-restricted', '1', 'Restricted models', c.restricted, 'Models you can only use with a special agreement')}</div></div>
  </section>
  <details class="card" id="astable"><summary><b>The same data as a table</b> <span class="small" id="count"></span></summary><div class="scroll" id="table"></div></details>
  <section id="insights"><div class="cardhead"><h2>${T.insights.length} things the list price does not tell you</h2><span class="small">Choose one to see it in the space.</span></div><div class="tilesx">${T.insights.map((i, n) => `<button type="button" class="ins" data-ins="${n}"><b>${esc(i.t)}</b><span>${esc(i.x)}</span></button>`).join('')}</div></section>
  <section class="card" id="changed"><div class="cardhead"><h2>What changed</h2><a href="#prices">All price changes</a></div><ol class="news">${T.releases
    .slice()
    .sort((a, b) => (a.d < b.d ? 1 : -1))
    .slice(0, 8)
    .map(
      (r) =>
        `<li><time>${C.day(r.d)}</time><div>${r.m
          .filter((k) => T.models[k])
          .map(
            (k) =>
              `<a href="#model?id=${encodeURIComponent(T.models[k].id)}">${U.icon(k, 22)}${esc(T.models[k].name)}</a>`,
          )
          .join('')}<p>${esc(r.c)}</p></div></li>`,
    )
    .join('')}</ol></section>`;
    return {
      title: 'Explore',
      html,
      wire() {
        wire(c);
      },
      leave() {
        view?.destroy();
        view = null;
      },
    };
    function wire(c) {
      view?.destroy();
      const fire = { t: 0 };
      let R = null;
      view = new S.View($('#space'), {
        spin: !p.x && !p.sel,
        onSelect: (r) => {
          c.sel = r.id;
          draw();
        },
        onView: (v) =>
          $$('#views button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v)),
        onHint: () => {
          if (Date.now() - fire.t > 9000) {
            fire.t = Date.now();
            U.toast('Hold Ctrl while scrolling to zoom');
          }
        },
      });
      $('#space').view = view;
      const draw = () => {
        R = view.set({ ...c, layers });
        write(c);
        const on = QUESTIONS.find((q) => ['x', 'y', 'z'].every((k) => q.p[k] === c[k]));
        $$('[data-ask]').forEach((b, i) => b.setAttribute('aria-pressed', QUESTIONS[i] === on));
        $('#say').textContent = on ? on.d : 'Your own view. Drag to turn it, choose a dot for details.';
        for (const [i, a] of ['x', 'y', 'z'].entries()) {
          $('#ax-' + a).value = c[a];
          const s = $$('#ends-' + a + ' span');
          s[0].textContent = R.metrics[i].fmt(R.scale[i].lo);
          s[1].textContent = R.metrics[i].fmt(R.scale[i].hi);
          const d = $(`.dual[data-a=${a}]`),
            n = $$('input', d);
          n[0].value = c.range[a][0] * 100;
          n[1].value = c.range[a][1] * 100;
          d.style.setProperty('--l', c.range[a][0]);
          d.style.setProperty('--r', 1 - c.range[a][1]);
        }
        const ci = view.costAxis;
        $('#budgetbox').classList.toggle('off', ci < 0);
        $('#budget').disabled = ci < 0;
        if (ci >= 0) {
          const s = R.scale[ci],
            lo = Math.log10(s.lo),
            hi = Math.log10(s.hi);
          $('#budgetout').textContent = c.budget
            ? `${usd(c.budget)} ${C.unitCost(T.boards[R.metrics[ci].board])}`
            : 'no limit';
          $('#budget').value = c.budget ? ((Math.log10(c.budget) - lo) / (hi - lo)) * 1000 : 1000;
        } else $('#budgetout').textContent = 'needs a cost axis';
        $('#color').value = c.color;
        $('#dot').value = c.size;
        $$('[data-lab]').forEach((b) => b.setAttribute('aria-pressed', c.labs.includes(b.dataset.lab)));
        const cm = c.color !== 'lab' && S.metric(c.color);
        $('#legend').innerHTML =
          (cm ? `<span class="grad"></span><span>${esc(cm.label)}, low to high</span>` : '') +
          Object.keys(LABS)
            .filter((v) => R.list.some((r) => r.vendor === v))
            .map((v) => `<span class="${cm ? 'mono' : ''}">${U.mark(v)}${esc(LABS[v])}</span>`)
            .join('') +
          (layers.front && R.front.length > 1 ? '<span><i class="wl"></i>Best for the money</span>' : '');
        side();
        $('#count').textContent =
          `${R.bright} settings${R.missing ? `, ${R.missing} more lack a value on one of these axes` : ''}`;
        if ($('#astable').open) table();
      };
      const table = () => {
        const m = R.metrics,
          l = R.list.filter((r) => !r.dim).sort((a, b) => b.v[1] - a.v[1]);
        $('#table').innerHTML =
          `<table><thead><tr><th>Setting</th>${m.map((x, i) => `<th class="r">${'XYZ'[i]} · ${esc(x.label)}</th>`).join('')}<th></th></tr></thead><tbody>${l.map((r) => `<tr><td>${U.name(r.key, r.effort, 24)}</td>${r.v.map((v, i) => `<td class="r">${esc(m[i].fmt(v))}</td>`).join('')}<td class="r">${r.effort ? U.pinBtn(U.code([r.key, r.effort])) : ''}</td></tr>`).join('')}</tbody></table>`;
      };
      const side = () => {
        const ci = view.costAxis,
          l = R.list.filter((r) => !r.dim),
          my = R.metrics[1];
        let picks = '';
        if (ci >= 0 && my.up && l.length) {
          const cost = (r) => r.v[ci],
            top = l.reduce((a, b) => (b.v[1] > a.v[1] ? b : a)),
            near = l.filter((r) => r.v[1] >= top.v[1] * 0.9).sort((a, b) => cost(a) - cost(b))[0],
            val = l.reduce((a, b) => (b.v[1] / cost(b) > a.v[1] / cost(a) ? b : a)),
            f = R.metrics[ci].fmt;
          picks = `<div class="card picks3"><h2>${c.budget ? 'Inside your budget' : 'Start here'}</h2>${[
            ['Highest score', top],
            ['Cheapest within 10% of it', near],
            ['Most points per dollar', val],
          ]
            .map(
              ([t, r]) =>
                `<button type="button" data-sel="${esc(r.id)}" aria-pressed="${c.sel === r.id}">${U.icon(r.key, 28)}<span><small>${t}</small><b>${esc(r.name)}</b></span><span class="r"><b>${esc(my.fmt(r.v[1]))}</b><small>${esc(f(cost(r)))}</small></span></button>`,
            )
            .join('')}</div>`;
        }
        const s = c.sel && R.list.find((r) => r.id === c.sel),
          M = s && T.models[s.key];
        let d = '<div class="card empty">Choose a dot to see its numbers.</div>';
        if (s) {
          const alt =
            ci >= 0 && my.up
              ? l.filter((r) => r.v[1] >= s.v[1] && r.v[ci] < s.v[ci]).sort((a, b) => a.v[ci] - b.v[ci])[0]
              : null;
          d = `<div class="card" id="detail">${U.name(s.key, s.effort || 'all settings', 40)}<dl class="kv">${s.v.map((v, i) => `<dt><span class="tag ${'xyz'[i]}">${'XYZ'[i]}</span>${esc(R.metrics[i].label)}</dt><dd>${esc(R.metrics[i].fmt(v))}</dd>`).join('')}<dt>List price in / out</dt><dd>${M.inp == null ? 'no price' : usd(M.inp) + ' / ' + usd(M.out)}</dd><dt>Released</dt><dd>${C.day(M.rel)}</dd></dl><p class="lab">Rank by kind of work</p><div class="skills wide">${U.skills(s.key, true)}</div>${alt ? `<p class="hintp"><b>${esc(alt.name)}</b> scores ${esc(my.fmt(alt.v[1]))} for ${esc(R.metrics[ci].fmt(alt.v[ci]))}. <button type="button" class="linkb" data-sel="${esc(alt.id)}">Show it</button></p>` : ci >= 0 && my.up ? '<p class="hintp">Nothing here scores as high for less money.</p>' : ''}<div class="btns">${s.effort ? U.pinBtn(U.code([s.key, s.effort]), true) : ''}<a class="btn" href="#model?id=${encodeURIComponent(M.id)}">Open model</a></div></div>`;
        }
        $('#side').innerHTML = picks + d;
      };
      $('#side').onclick = (e) => {
        const b = e.target.closest('[data-sel]');
        if (b) {
          c.sel = b.dataset.sel;
          draw();
        }
      };
      for (const a of ['x', 'y', 'z']) {
        $('#ax-' + a).onchange = (e) => {
          const v = e.target.value,
            o = ['x', 'y', 'z'].find((k) => k !== a && c[k] === v);
          if (o) c[o] = c[a];
          c[a] = v;
          c.range = { x: [0, 1], y: [0, 1], z: [0, 1] };
          c.budget = null;
          view.hand();
          draw();
        };
        const n = $$(`.dual[data-a=${a}] input`);
        n.forEach(
          (el, i) =>
            (el.oninput = () => {
              let [l, h] = n.map((x) => +x.value);
              if (h - l < 5) {
                if (i) ((h = Math.min(100, l + 5)), (l = h - 5));
                else ((l = Math.max(0, h - 5)), (h = l + 5));
              }
              c.range[a] = [l / 100, h / 100];
              view.hand();
              draw();
            }),
        );
      }
      $('#cycle').onclick = () => {
        [c.x, c.y, c.z] = [c.z, c.x, c.y];
        [c.range.x, c.range.y, c.range.z] = [c.range.z, c.range.x, c.range.y];
        view.hand();
        draw();
      };
      $('#questions').onclick = (e) => {
        const b = e.target.closest('[data-ask]');
        if (b) {
          Object.assign(c, QUESTIONS[b.dataset.ask].p, {
            budget: null,
            sel: null,
            q: '',
            range: { x: [0, 1], y: [0, 1], z: [0, 1] },
          });
          $('#find').value = '';
          view.hand();
          view.look('free');
          draw();
        }
      };
      $('#views').onclick = (e) => {
        const v = e.target.dataset.view;
        if (v) view.look(v);
      };
      $$('[data-zoom]').forEach(
        (b) =>
          (b.onclick = () => {
            view.hand();
            view.zoom = Math.max(0.6, Math.min(4, view.zoom * (b.dataset.zoom > 0 ? 1.25 : 0.8)));
            view.dirty();
          }),
      );
      $('#full').onclick = () => {
        const s = $('#stage'),
          on = s.classList.toggle('full');
        $('#full').textContent = on ? 'Close' : 'Full screen';
        document.body.classList.toggle('noscroll', on);
        view.size();
      };
      $('#stage').onkeydown = (e) => {
        if (e.key === 'Escape' && $('#stage').classList.contains('full')) $('#full').click();
      };
      $('#budget').oninput = (e) => {
        const s = R.scale[view.costAxis],
          lo = Math.log10(s.lo),
          hi = Math.log10(s.hi),
          v = +e.target.value;
        c.budget = v >= 1000 ? null : 10 ** (lo + ((hi - lo) * v) / 1000);
        view.hand();
        draw();
      };
      $('#find').oninput = (e) => {
        c.q = e.target.value.trim();
        draw();
      };
      $('#color').onchange = (e) => {
        c.color = e.target.value;
        draw();
      };
      $('#dot').onchange = (e) => {
        c.size = e.target.value;
        draw();
      };
      $('#dials').onclick = (e) => {
        const b = e.target.closest('.chip');
        if (!b) return;
        const { lab, layer } = b.dataset;
        if (lab) c.labs = c.labs.includes(lab) ? c.labs.filter((x) => x !== lab) : [...c.labs, lab];
        else if (layer) {
          layers[layer] = !layers[layer];
          b.setAttribute('aria-pressed', layers[layer]);
        } else {
          c.restricted = !c.restricted;
          b.setAttribute('aria-pressed', c.restricted);
        }
        draw();
      };
      $('#astable').ontoggle = () => $('#astable').open && table();
      $('#insights').onclick = (e) => {
        const b = e.target.closest('[data-ins]');
        if (!b) return;
        const i = T.insights[b.dataset.ins],
          priced = C.rows(i.b).length > 1,
          k =
            i.m &&
            (i.e
              ? C.scores(i.b).find((r) => r.key === i.m && r.effort === i.e)
              : C.scores(i.b)
                  .filter((r) => r.key === i.m)
                  .sort((a, z) => z.score - a.score)[0]);
        Object.assign(c, {
          x: priced ? 'c:' + i.b : 'rel',
          y: 's:' + i.b,
          z: priced ? 'eff' : 'out',
          color: 'lab',
          size: 'same',
          budget: null,
          q: '',
          labs: [],
          restricted: !!(k && T.models[k.key].restricted) || c.restricted,
          range: { x: [0, 1], y: [0, 1], z: [0, 1] },
          sel: k ? k.key + ':' + k.effort : null,
        });
        view.hand();
        draw();
        $('#say').textContent = i.x;
        $('[data-restricted]').setAttribute('aria-pressed', c.restricted);
        $('#stage').scrollIntoView({ block: 'center', behavior: view.still ? 'auto' : 'smooth' });
      };
      draw();
    }
  };
})();
