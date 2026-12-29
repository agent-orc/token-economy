/* Compare, models, one model, prices, run cost, coverage, task routes, guides */
(() => {
  'use strict';
  const { C, T, usd, $, $$, esc, LABS } = U,
    V = U.VIEWS;
  const COL = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)'];
  let comparisonSpace = null;
  const labChips = (on) =>
    `<div class="chips" id="labs">${Object.keys(T.vendors)
      .map((v) => U.chip('data-lab', v, U.mark(v) + esc(LABS[v]), on.includes(v)))
      .join('')}</div>`;
  const flip = (l, v) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]),
    list = (s) => (s || '').split(',').filter(Boolean);

  /* ---------- Compare: two to four settings ---------- */
  V.compare = (p) => {
    const id = Object.hasOwn(T.boards, p.board) && C.rows(p.board).length ? p.board : 'aacode21',
      b = T.boards[id],
      first = U.pins.length > 1 && !p.a ? U.pins.map((s) => U.setting(s)) : [],
      sides = ['a', 'b', 'c', 'd']
        .map((k, i) =>
          U.setting(
            p[k],
            first[i] ||
              (i < 2 && !first.length
                ? [
                    ['sol-6.2', 'high'],
                    ['astra-6.3', 'ultra'],
                  ][i]
                : null),
          ),
        )
        .filter(Boolean),
      [a, z] = sides,
      c = C.compare(id, a, z);
    const put = (l, x = {}) =>
      U.go(
        'compare',
        { board: id, ...Object.fromEntries(l.map((s, i) => ['abcd'[i], U.code(s)])), ...x },
        true,
      );
    const picker = ([k, e], i) =>
      `<div class="pick" style="--c:${COL[i]}">${U.icon(k, 40)}<div><label for="m${i}">Setting ${i + 1}</label><select id="m${i}">${Object.entries(
        T.vendors,
      )
        .map(
          ([v, n]) =>
            `<optgroup label="${esc(n[0])}">${Object.entries(T.models)
              .filter(([, m]) => m.vendor === v && m.scored)
              .map(([x, m]) => U.opt(x, m.name, k))
              .join('')}</optgroup>`,
        )
        .join('')}</select></div><div><label for="e${i}">Effort</label><select id="e${i}">${U.efforts(k)
        .map((x) => U.opt(x, x + ((C.UNMEASURED[k] || []).includes(x) ? ' · not measured' : ''), e))
        .join(
          '',
        )}</select></div>${sides.length > 2 ? `<button type="button" class="btn x" data-del="${i}" aria-label="Remove setting ${i + 1}">×</button>` : ''}</div>`;
    let say = '',
      out = '';
    if (c.status === 'not_measured')
      say = `${[!c.a && T.models[a[0]].name, !c.b && T.models[z[0]].name].filter(Boolean).join(' and ')} ${!c.a && !c.b ? 'have' : 'has'} no result with a price on this benchmark.`;
    else {
      const same = c.a.key === c.b.key && c.a.effort === c.b.effort,
        x = c.ratio < 1.95 ? `${Math.round((c.ratio - 1) * 100)}% more` : `${c.ratio.toFixed(2)}× as much`,
        pts = C.isPct(b) ? 'percentage points' : 'points';
      say = same
        ? 'Both sides are the same measured setting.'
        : c.gain <= 0
          ? `${U.label(c.cheap)} is cheaper and scores ${c.gain === 0 ? 'the same' : 'higher'}.`
          : `${U.label(c.dear)} costs ${x} and scores ${c.gain.toFixed(1)} ${pts} higher.`;
      out =
        [c.a, c.b]
          .filter((r) => !r.exact)
          .map(
            (r) =>
              `<div class="note"><span><b>${esc(r.model.name)} ${esc(r.asked)} is not measured on this benchmark.</b> The numbers are for ${esc(r.effort)}, the nearest measured effort.</span></div>`,
          )
          .join('') +
        (c.alternative
          ? `<p><b>${esc(U.label(c.alternative))}</b> reaches ${C.score(b, c.alternative.score)} for ${usd(c.alternative.cost)}, at least the higher score for less money. <button type="button" class="linkb" id="alt">Use it instead</button></p>`
          : '<p>Nothing else reaches the higher score for less money.</p>') +
        `<div class="nums"><div class="num"><b>${c.ratio.toFixed(2)}×</b><span>cost ratio</span></div><div class="num"><b>${(c.gain > 0 ? '+' : '') + c.gain.toFixed(1)}</b><span>${pts} for the extra money</span></div><div class="num"><b>${c.perPoint ? usd(c.perPoint) : '–'}</b><span>per extra point</span></div></div>`;
    }
    const bl = Object.entries(T.boards)
        .filter(([k]) => C.scores(k).length > 1)
        .map(([k, x]) => ({
          k,
          x,
          r: sides.map(
            ([m, e]) =>
              C.resolve(k, m, e) ||
              (() => {
                const s = C.scores(k)
                  .filter((r) => r.key === m)
                  .sort((q, w) => w.score - q.score)[0];
                return s && { ...s, asked: e, exact: s.effort === e };
              })(),
          ),
        }))
        .filter((l) => l.r.filter(Boolean).length > 1),
      head = sides
        .map(
          ([k, e], i) =>
            `<th class="r">${U.mark(T.models[k].vendor)} ${esc(T.models[k].name)}<br><span class="small">${esc(e)}</span></th>`,
        )
        .join('');
    return {
      title: 'Compare',
      html: `<h1>Compare</h1><p class="lead">Two to four settings side by side. Pin settings on any page to bring them here.</p><section class="card" id="choose"><div class="picks">${sides.map(picker).join('')}</div><div class="btns"><label class="inline">Benchmark <select id="board">${Object.entries(
        T.boards,
      )
        .filter(([k]) => C.rows(k).length)
        .map(([k, x]) => U.opt(k, x.name, id))
        .join(
          '',
        )}</select></label>${sides.length < 4 ? '<button type="button" class="btn" id="add">Add a setting</button>' : ''}<button type="button" class="btn" id="link">Copy link</button></div></section>
  <div class="cgrid"><section class="card" id="verdict"><p class="say">${esc(say)}</p>${out}<p class="small"><a href="#how">How this is calculated</a></p></section><section class="night" id="cspace"><div id="space"></div></section></div>
  <section class="card" id="boards"><h2>On every benchmark</h2><p class="small">≈ marks the nearest measured effort. A cell without a price has a score only.</p><div class="scroll"><table class="wide"><thead><tr><th>Benchmark</th>${head}</tr></thead><tbody>${bl
    .map(({ k, x, r }) => {
      const top = Math.max(...r.map((q) => (q ? q.score : -Infinity)));
      return `<tr class="${k === id ? 'on' : ''}"><th scope="row">${C.rows(k).length ? `<button type="button" class="linkb" data-board="${k}">${esc(x.name)}</button>` : esc(x.name)}</th>${r.map((q) => `<td class="r">${q ? `${q.exact ? '' : '≈ '}<b class="${q.score === top ? 'best' : ''}">${C.score(x, q.score)}</b><br><span class="small">${[q.cost == null ? '' : usd(q.cost), q.exact ? '' : esc(q.effort)].filter(Boolean).join(' · ')}</span>` : '–'}</td>`).join('')}</tr>`;
    })
    .join('')}
  ${[
    ['List price in / out', (m) => (m.inp == null ? '–' : usd(m.inp) + ' / ' + usd(m.out))],
    ['Released', (m) => C.day(m.rel)],
    ['Access', (m) => (m.restricted ? 'restricted' : 'open')],
  ]
    .map(
      ([t, f]) =>
        `<tr><th scope="row">${t}</th>${sides.map(([k]) => `<td class="r">${f(T.models[k])}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table></div></section>`,
      leave() {
        comparisonSpace?.destroy();
        comparisonSpace = null;
      },
      wire() {
        sides.forEach((s, i) => {
          $('#m' + i).onchange = (e) => {
            const k = e.target.value,
              l = U.efforts(k);
            put(
              sides.map((x, j) =>
                j === i ? [k, l.includes(s[1]) ? s[1] : l.includes('high') ? 'high' : l[0]] : x,
              ),
            );
          };
          $('#e' + i).onchange = (e) => put(sides.map((x, j) => (j === i ? [s[0], e.target.value] : x)));
        });
        $$('[data-del]').forEach(
          (n) => (n.onclick = () => put(sides.filter((_, i) => i !== +n.dataset.del))),
        );
        $('#board').onchange = (e) => put(sides, { board: e.target.value });
        $$('[data-board]').forEach((n) => (n.onclick = () => put(sides, { board: n.dataset.board })));
        if ($('#add'))
          $('#add').onclick = () => {
            const have = sides.map((s) => s.join(':')),
              n =
                U.pins.map((s) => U.setting(s)).find((s) => !have.includes(s.join(':'))) ||
                C.frontier(C.rows(id).filter((r) => !r.model.restricted))
                  .reverse()
                  .map((r) => [r.key, r.effort])
                  .find((s) => !have.includes(s.join(':')));
            if (n) put([...sides, n]);
            else U.toast('No other measured setting on this benchmark.');
          };
        $('#link').onclick = () => {
          put(sides);
          U.copy(location.href, 'Link');
        };
        if ($('#alt'))
          $('#alt').onclick = () =>
            put(
              sides.map((x, i) =>
                i === (c.dear === c.a ? 0 : 1) ? [c.alternative.key, c.alternative.effort] : x,
              ),
            );
        comparisonSpace?.destroy();
        comparisonSpace = new SPACE.View($('#space'), {
          onSelect: (r) => put(sides.map((x, i) => (i === 1 ? [r.key, r.effort] : x))),
        });
        comparisonSpace.set({
          x: 'c:' + id,
          y: 's:' + id,
          z: 'eff',
          color: 'lab',
          size: 'same',
          layers: { lines: true, curtain: true, front: true, labels: true },
          marks: sides
            .map(([k, e]) => {
              const r = C.resolve(id, k, e);
              return r && r.key + ':' + r.effort;
            })
            .filter(Boolean),
          restricted: sides.some((s) => T.models[s[0]].restricted),
        });
      },
    };
  };

  /* ---------- Models ---------- */
  const STATE = (m) =>
    m.restricted
      ? ['wait', 'restricted']
      : m.life === 'current'
        ? ['ok', 'current']
        : m.life === 'superseded'
          ? ['', 'has a successor']
          : ['', m.life || 'listed'];
  const boardsOf = (k) => Object.keys(T.boards).filter((b) => C.places(b).of[k]);
  V.models = (p) => {
    const s = {
      q: p.q || '',
      labs: list(p.labs),
      sort: ['rel', 'name', 'out', 'n'].includes(p.sort) ? p.sort : 'rel',
      cur: p.cur !== '0',
    };
    return {
      title: 'Models',
      html: `<div class="exhead"><div><h1>Models</h1><p class="lead">All ${Object.keys(T.models).length} models with price, release and benchmarks.</p></div>${U.fresh}</div><section class="card dials"><div><label for="mq">Find</label><input id="mq" type="search" value="${esc(s.q)}" placeholder="Name or ID"></div><div><span class="lab">Labs</span>${labChips(s.labs)}</div><div><label for="ms">Sort by</label><select id="ms">${[
        ['rel', 'Newest first'],
        ['name', 'Name'],
        ['out', 'Lowest list price'],
        ['n', 'Most benchmarks'],
      ]
        .map(([k, t]) => U.opt(k, t, s.sort))
        .join(
          '',
        )}</select></div><div><span class="lab">Show</span><div class="chips">${U.chip('data-cur', 1, 'Current models only', s.cur)}</div></div></section>
  <section class="card" id="list"></section>`,
      wire() {
        const draw = () => {
          U.put('models', { q: s.q, labs: s.labs.join(','), sort: s.sort, cur: s.cur ? null : 0 });
          const l = Object.entries(T.models)
            .filter(
              ([, m]) =>
                (!s.cur || m.life === 'current') &&
                (!s.labs.length || s.labs.includes(m.vendor)) &&
                (m.name + ' ' + m.id).toLowerCase().includes(s.q.toLowerCase()),
            )
            .map(([k, m]) => ({ k, m, n: boardsOf(k).length }))
            .sort((a, b) =>
              ({
                rel: () => (b.m.rel || '').localeCompare(a.m.rel || ''),
                name: () => a.m.name.localeCompare(b.m.name),
                out: () => (a.m.out ?? 1e9) - (b.m.out ?? 1e9),
                n: () => b.n - a.n,
              })[s.sort](),
            );
          $('#list').innerHTML =
            `<div class="cardhead"><h2>${l.length} models</h2><button type="button" class="btn" id="csv">CSV</button></div><table class="stack"><thead><tr><th>Model</th><th>Status</th><th class="r">Released</th><th class="r">Input / output per 1M</th><th class="r">Price changes</th><th class="r">Benchmarks</th><th>Rank by kind of work</th></tr></thead><tbody>${l
              .map(({ k, m, n }) => {
                const st = STATE(m);
                return `<tr><td><a class="plainl" href="#model?id=${encodeURIComponent(m.id)}">${U.name(k, m.id)}</a></td><td data-l="Status"><span class="pill ${st[0]}">${esc(st[1])}</span></td><td class="r" data-l="Released">${C.day(m.rel)}</td><td class="r" data-l="Per 1M tokens">${m.inp == null ? '–' : usd(m.inp) + ' / ' + usd(m.out)}</td><td class="r" data-l="Price changes">${changes(m).length || '–'}</td><td class="r" data-l="Benchmarks">${n || '–'}</td><td class="skc"><div class="skills">${U.skills(k)}</div></td></tr>`;
              })
              .join('')}</tbody></table>`;
          $('#csv').onclick = () =>
            U.save(
              'models.csv',
              U.csv([
                ['model', 'lab', 'released', 'status', 'input_usd_per_m', 'output_usd_per_m'],
                ...l.map(({ m }) => [m.id, m.vendor, m.rel, STATE(m)[1], m.inp, m.out]),
              ]),
              'text/csv',
            );
        };
        $('#mq').oninput = (e) => {
          s.q = e.target.value;
          draw();
        };
        $('#ms').onchange = (e) => {
          s.sort = e.target.value;
          draw();
        };
        $('#labs').onclick = (e) => {
          const v = e.target.closest('[data-lab]')?.dataset.lab;
          if (v) {
            s.labs = flip(s.labs, v);
            $$('[data-lab]').forEach((n) => n.setAttribute('aria-pressed', s.labs.includes(n.dataset.lab)));
            draw();
          }
        };
        $('[data-cur]').onclick = (e) => {
          s.cur = !s.cur;
          e.target.setAttribute('aria-pressed', s.cur);
          draw();
        };
        draw();
      },
    };
  };
  // Real changes only: the history also holds periods with the same input and output price
  const changes = (m) =>
    m.hist
      .slice(1)
      .map((h, i) => ({ d: h[0], a: m.hist[i], b: h }))
      .filter((x) => x.a[1] !== x.b[1] || x.a[2] !== x.b[2]);

  V.model = (p) => {
    const k = Object.hasOwn(C.byId, p.id) ? C.byId[p.id] : 'sol-6.2',
      m = T.models[k],
      st = STATE(m),
      bs = boardsOf(k),
      r = T.releases.find((x) => x.m.includes(k)),
      next = T.insights.filter((i) => i.m === k),
      h = m.hist.filter((x) => x[0] <= T.asOf).at(-1),
      ch = changes(m);
    const lad = (b) => {
      const l = C.scores(b)
          .filter((x) => x.key === k)
          .sort((x, y) => C.effortPos(x.effort) - C.effortPos(y.effort)),
        hi = Math.max(...C.scores(b).map((x) => x.score)),
        P = C.places(b);
      return `<article class="card bd"><div class="cardhead"><h3>${esc(T.boards[b].name)}</h3><span class="pill">rank ${P.of[k].place} of ${P.n}</span></div>${l.map((x) => `<div class="lr"><span>${esc(x.effort)}</span><span class="mbar"><i style="width:${Math.max(2, (x.score / hi) * 100)}%"></i></span><b>${C.score(T.boards[b], x.score)}</b><span class="r">${x.cost == null ? 'no cost' : usd(x.cost)}</span></div>`).join('')}<div class="btns">${C.rows(b).length > 1 ? `<a href="#explore?${U.q({ x: 'c:' + b, y: 's:' + b, z: 'eff', sel: k + ':' + P.of[k].row.effort, restricted: m.restricted ? 1 : null })}">See in 3D</a>` : ''}<a href="${esc(T.boards[b].url)}" target="_blank" rel="noopener">Source ↗</a></div></article>`;
    };
    const lb = bs.length && C.places(bs[0]).of[k].row;
    return {
      title: m.name,
      html: `<p class="crumb"><a href="#models">Models</a></p><div class="exhead"><div class="mh">${U.icon(k, 56)}<div><h1>${esc(m.name)}</h1><p class="lead"><code>${esc(m.id)}</code> <span class="pill ${st[0]}">${esc(st[1])}</span></p></div></div>${U.fresh}</div>${m.why ? `<div class="note"><span>${esc(m.why)}</span></div>` : ''}
  <div class="tiles">${[
    ['Input per 1M', m.inp == null ? '–' : usd(m.inp), 'list price'],
    ['Output per 1M', m.out == null ? '–' : usd(m.out), 'list price'],
    [
      'Cached input per 1M',
      h?.[3] == null ? '–' : usd(h[3]),
      h?.[3] == null ? 'not listed' : `${Math.round((h[3] / h[1]) * 100)}% of input`,
    ],
    ['Released', C.day(m.rel), r ? '' : ''],
  ]
    .map(
      ([a, b, c]) =>
        `<div class="tile"><span class="small">${a}</span><b>${b}</b><span class="small">${c}</span></div>`,
    )
    .join('')}</div>
  ${r ? `<section class="card"><p>${esc(r.c)} <a href="${esc(r.u)}" target="_blank" rel="noopener">Announcement ↗</a></p></section>` : ''}
  ${bs.length ? `<div class="cardhead"><h2>${bs.length} benchmarks</h2>${lb ? U.pinBtn(U.code([k, C.efforts(k).includes('high') ? 'high' : lb.effort]), true) : ''}</div><div class="bds">${bs.map(lad).join('')}</div>` : '<p class="empty">No benchmark in this data set has measured the model.</p>'}
  ${next.length ? `<section class="card"><h2>Worth knowing</h2>${next.map((i) => `<h3 style="margin-top:12px">${esc(i.t)}</h3><p>${esc(i.x)}</p>`).join('')}</section>` : ''}
  <section class="card"><div class="cardhead"><h2>Price history</h2>${m.hist.length ? `<a href="#prices?m=${encodeURIComponent(m.id)}">Show in the chart</a>` : ''}</div>${m.hist.length ? `<table><thead><tr><th>Valid from</th><th class="r">Input</th><th class="r">Output</th><th></th></tr></thead><tbody>${m.hist.map((x, i) => `<tr><td>${C.day(x[0])}${x[0] > T.pricesAsOf ? ' <span class="pill wait">announced</span>' : ''}</td><td class="r">${usd(x[1])}</td><td class="r">${usd(x[2])}</td><td class="r">${x[5] ? `<a href="${esc(x[5])}" target="_blank" rel="noopener">Source ↗</a>` : ''}</td></tr>`).join('')}</tbody></table>${ch.length ? '' : '<p class="small">Input and output price never changed.</p>'}` : '<p class="small">No price published.</p>'}</section>`,
    };
  };

  /* ---------- Prices over time ---------- */
  V.prices = (p) => {
    const M = Object.entries(T.models).filter(([, m]) => m.hist.length),
      first = '2025-08-01',
      last = '2027-01-31',
      t = (d) => Date.parse(d + 'T00:00:00Z'),
      iso = (x) => new Date(x).toISOString().slice(0, 10);
    const s = {
      kind: p.kind === 'in' ? 'in' : 'out',
      labs: list(p.labs),
      all: p.changed !== '1',
      m: Object.hasOwn(C.byId, p.m) ? C.byId[p.m] : null,
      day: /^\d{4}-\d\d-\d\d$/.test(p.day || '') ? p.day : T.pricesAsOf,
    };
    const log = M.flatMap(([k, m]) => changes(m).map((c) => ({ k, m, ...c }))).sort((a, b) =>
      a.d < b.d ? 1 : -1,
    );
    return {
      title: 'Prices',
      html: `<div class="exhead"><div><h1>Prices over time</h1><p class="lead">List prices per million tokens. Move the day to see what applied then.</p></div>${U.fresh}</div>
  <section class="card dials"><div><span class="lab">Price</span>${U.seg('kind', { in: 'Input', out: 'Output' }, s.kind, 'Price')}</div><div><span class="lab">Labs</span>${labChips(s.labs)}</div><div><span class="lab">Models</span><div class="chips">${U.chip('data-all', 1, 'Only with price changes', !s.all)}</div></div><div><label for="day">Day <output id="dout"></output></label><input type="range" id="day" min="0" max="1000"></div></section>
  <section class="night pc" id="pchart"></section><div class="two"><section class="card" id="ptable"></section><section class="card" id="plog"><h2>${log.length} price changes</h2><ol class="news">${log.map((c) => `<li><time>${C.day(c.d)}</time><div><a href="#model?id=${encodeURIComponent(c.m.id)}">${U.icon(c.k, 22)}${esc(c.m.name)}</a>${c.d > T.pricesAsOf ? ' <span class="pill wait">announced</span>' : ''}<p>Input ${usd(c.a[1])} → <b>${usd(c.b[1])}</b>, output ${usd(c.a[2])} → <b>${usd(c.b[2])}</b> ${c.b[5] ? `<a href="${esc(c.b[5])}" target="_blank" rel="noopener">Source ↗</a>` : ''}</p></div></li>`).join('')}</ol></section></div>`,
      wire() {
        const draw = () => {
          U.put('prices', {
            kind: s.kind,
            labs: s.labs.join(','),
            changed: s.all ? null : 1,
            m: s.m && T.models[s.m].id,
            day: s.day === T.pricesAsOf ? null : s.day,
          });
          const i = s.kind === 'in' ? 1 : 2,
            l = M.filter(
              ([k, m]) =>
                (!s.labs.length || s.labs.includes(m.vendor)) && (s.all || changes(m).length || k === s.m),
            ),
            schmal = innerWidth < 640,
            W = schmal ? 460 : 1100,
            H = 400,
            L = 52,
            R = schmal ? 20 : 170,
            O = 18,
            B = 34,
            lo = Math.log10(0.05),
            hi = Math.log10(l.reduce((a, [, m]) => Math.max(a, ...m.hist.map((h) => h[i])), 1) * 1.3),
            a = Math.max(t(first), Math.min(...l.map(([, m]) => t(m.hist[0][0])), t('2026-08-01'))),
            z = t(last),
            X = (d) => L + ((Math.max(a, typeof d === 'string' ? t(d) : d) - a) / (z - a)) * (W - L - R),
            Y = (v) => O + ((hi - Math.log10(v)) / (hi - lo)) * (H - O - B),
            used = [];
          const months = [];
          for (let d = new Date(a); d < z; d.setUTCMonth(d.getUTCMonth() + 1))
            months.push(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
          const st = Math.ceil(months.length / (schmal ? 4 : 9));
          const lines = l.map(([k, m]) => {
            let d = '';
            m.hist.forEach((h, j) => {
              const e = m.hist[j + 1]?.[0] || last;
              d += `${j ? 'V' + Y(h[i]) : 'M' + X(h[0]) + ' ' + Y(h[i])}H${X(e)}`;
            });
            const y = Y(m.hist.at(-1)[i]),
              on = s.m === k,
              free = !schmal && (on || !used.some((u) => Math.abs(u - y) < 15));
            if (free) used.push(y);
            return `<g class="pl${on ? ' on' : s.m ? ' off' : ''}" data-k="${esc(k)}"><path d="${d}" fill="none" stroke="transparent" stroke-width="14"/><path class="v" d="${d}" fill="none" stroke="${SPACE.LAB[m.vendor]}"/><title>${esc(m.name)}</title>${free ? `<text x="${W - R + 8}" y="${y + 4}">${esc(m.name)}</text>` : ''}</g>`;
          });
          $('#pchart').innerHTML =
            `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Price lines of ${l.length} models">${[
              0.05, 0.1, 0.3, 1, 3, 10, 30, 100,
            ]
              .filter((v) => Math.log10(v) <= hi)
              .map(
                (v) =>
                  `<path d="M${L} ${Y(v)}H${W - R}" class="g"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">$${v}</text>`,
              )
              .join('')}${months
              .filter((d, j) => j % st === 0 && (j || X(months[1]) - X(d) > 70))
              .map(
                (d) =>
                  `<text x="${X(d)}" y="${H - 10}">${new Date(d).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' })}</text>`,
              )
              .join(
                '',
              )}<rect x="${X(T.pricesAsOf)}" y="${O}" width="${W - R - X(T.pricesAsOf)}" height="${H - O - B}" fill="#ffffff0d"/>${lines.join('')}<path d="M${X(s.day)} ${O}V${H - B}" stroke="#fff" stroke-width="1.5"/><text class="big" x="${X(s.day) - 6}" y="${O - 5}" text-anchor="middle">${C.day(s.day)}</text></svg><p class="small nl">${s.m ? `${esc(T.models[s.m].name)} is highlighted. <button type="button" class="linkb" id="clr">Show all</button>` : 'Choose a line to highlight it. The light area shows announced prices.'}</p>`;
          const svg = $('#pchart svg');
          svg.onpointermove = (e) => {
            if (e.buttons) set(e);
          };
          const set = (e) => {
            const r = svg.getBoundingClientRect(),
              x = ((e.clientX - r.left) / r.width) * W;
            s.day = iso(Math.min(z, Math.max(a, a + ((x - L) / (W - L - R)) * (z - a))));
            draw();
          };
          svg.onclick = (e) => {
            const g = e.target.closest('.pl');
            if (g) {
              s.m = s.m === g.dataset.k ? null : g.dataset.k;
              draw();
            } else set(e);
          };
          if ($('#clr'))
            $('#clr').onclick = () => {
              s.m = null;
              draw();
            };
          $('#dout').textContent = C.day(s.day);
          $('#day').value = ((t(s.day) - a) / (z - a)) * 1000;
          $('#day').oninput = (e) => {
            s.day = iso(a + ((z - a) * e.target.value) / 1000);
            draw();
          };
          const now = M.filter(([, m]) => !s.labs.length || s.labs.includes(m.vendor))
            .map(([k, m]) => ({ k, m, q: C.priceAt(k, s.day) }))
            .filter((x) => x.q)
            .sort((x, y) => x.q.out - y.q.out);
          $('#ptable').innerHTML =
            `<h2>${now.length} models on ${C.day(s.day)}</h2><div class="tall"><table><thead><tr><th>Model</th><th class="r">Input</th><th class="r">Cached</th><th class="r">Output</th></tr></thead><tbody>${now.map(({ k, m, q }) => `<tr class="${s.m === k ? 'on' : ''}"><td><a class="plainl" href="#model?id=${encodeURIComponent(m.id)}">${U.name(k, '', 24)}</a></td><td class="r">${usd(q.inp)}</td><td class="r">${q.read == null ? '–' : usd(q.read)}</td><td class="r">${usd(q.out)}</td></tr>`).join('')}</tbody></table></div>`;
        };
        $('[data-seg=kind]').onclick = (e) => {
          const v = e.target.dataset.v;
          if (v) {
            s.kind = v;
            $$('[data-seg=kind] button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v));
            draw();
          }
        };
        $('#labs').onclick = (e) => {
          const v = e.target.closest('[data-lab]')?.dataset.lab;
          if (v) {
            s.labs = flip(s.labs, v);
            $$('[data-lab]').forEach((n) => n.setAttribute('aria-pressed', s.labs.includes(n.dataset.lab)));
            draw();
          }
        };
        $('[data-all]').onclick = (e) => {
          s.all = !s.all;
          e.target.setAttribute('aria-pressed', !s.all);
          draw();
        };
        draw();
      },
    };
  };

  /* ---------- Run cost and long sessions ---------- */
  V.cost = (p) => {
    const num = (v, d, a, b) => (+v >= a && +v <= b ? +v : d),
      s = {
        i: num(p.i, 100000, 1000, 2e6),
        o: num(p.o, 10000, 100, 4e5),
        c: num(p.c, 0, 0, 95),
        n: num(p.n, 1000, 1, 1e6),
        labs: list(p.labs),
      },
      pol = Object.keys(T.session.policies).filter((k) => C.byId[k]),
      z = {
        pre: T.session.presets.some((x) => x.id === p.s) ? p.s : 'coding',
        m: pol.includes(p.sm) ? p.sm : 'gpt-6.2-sol',
        at: num(p.at, 60000, 20000, 200000),
      };
    const R = { i: [1000, 2e6], o: [100, 4e5], n: [1, 1e6] },
      pos = (k, v) =>
        ((Math.log10(v) - Math.log10(R[k][0])) / (Math.log10(R[k][1]) - Math.log10(R[k][0]))) * 1000,
      val = (k, x) => {
        const v = 10 ** (Math.log10(R[k][0]) + ((Math.log10(R[k][1]) - Math.log10(R[k][0])) * x) / 1000),
          q = 10 ** (Math.floor(Math.log10(v)) - 1);
        return Math.max(R[k][0], Math.round(v / q) * q);
      },
      nf = (v) => v.toLocaleString('en-US');
    return {
      title: 'Run cost',
      html: `<h1>What a run costs</h1><p class="lead">Set your tokens. All models are priced at once, at today’s list prices.</p><section class="card dials"><div><label for="ri">Input tokens <output id="xi"></output></label><input type="range" id="ri" min="0" max="1000"></div><div><label for="ro">Output tokens <output id="xo"></output></label><input type="range" id="ro" min="0" max="1000"></div><div><label for="rc">Input from the cache <output id="xc"></output></label><input type="range" id="rc" min="0" max="95" step="5"></div><div><label for="rn">Runs per month <output id="xn"></output></label><input type="range" id="rn" min="0" max="1000"></div><div class="wide"><span class="lab">Labs</span>${labChips(s.labs)}</div></section>
  <section class="card" id="bars"></section>
  <section class="card" id="session"><div class="cardhead"><h2>Keep the session, or start fresh?</h2></div><p>Every new request reads the whole history again. The lines add up the cost of a long session.</p><div class="dials bare"><div><span class="lab">Work</span><div class="chips">${T.session.presets.map((x) => U.chip('data-pre', x.id, esc(x.title), x.id === z.pre)).join('')}</div></div><div><label for="sm">Model</label><select id="sm">${pol.map((k) => U.opt(k, T.models[C.byId[k]].name, z.m)).join('')}</select></div><div><label for="cat">Summarise from <output id="xat"></output></label><input type="range" id="cat" min="20000" max="200000" step="5000"></div></div><div id="sess"></div></section>`,
      wire() {
        const draw = () => {
          U.put('cost', {
            i: s.i,
            o: s.o,
            c: s.c || null,
            n: s.n,
            labs: s.labs.join(','),
            s: z.pre,
            sm: z.m,
            at: z.at,
          });
          for (const k of ['i', 'o', 'n']) {
            $('#r' + k).value = pos(k, s[k]);
            $('#x' + k).textContent = nf(s[k]);
          }
          $('#rc').value = s.c;
          $('#xc').textContent = s.c + '%';
          const l = Object.entries(T.models)
              .filter(
                ([, m]) =>
                  m.life === 'current' &&
                  !m.restricted &&
                  m.hist.length &&
                  (!s.labs.length || s.labs.includes(m.vendor)),
              )
              .map(([k, m]) => ({ k, m, v: C.runCost(C.priceAt(k, T.pricesAsOf), s.i, s.o, s.c / 100) })),
            ok = l.filter((x) => x.v != null).sort((a, b) => a.v - b.v),
            top = ok.at(-1)?.v || 1;
          $('#bars').innerHTML =
            `<div class="cardhead"><h2>${ok.length ? `From ${usd(ok[0].v)} to ${usd(top)} per run` : 'No price for this choice'}</h2><span class="small">Per run and for ${nf(s.n)} runs a month</span></div>${ok.map(({ k, m, v }) => `<div class="cr"><a class="plainl" href="#model?id=${encodeURIComponent(m.id)}">${U.name(k, '', 26)}</a><span class="mbar"><i style="width:${Math.max(0.6, (v / top) * 100)}%;background:${SPACE.LAB[m.vendor] === '#ffe27a' ? '#d9a900' : SPACE.LAB[m.vendor]}"></i></span><b>${usd(v)}</b><span class="r">${usd(v * s.n)}</span></div>`).join('')}${
              l.length > ok.length
                ? `<p class="small">Without a cache price: ${esc(
                    l
                      .filter((x) => x.v == null)
                      .map((x) => x.m.name)
                      .join(', '),
                  )}.</p>`
                : ''
            }<p class="small">Tokens cost the same here for every model. Models also differ in how many tokens they need. <a href="#explore?x=out&y=c:aa502&z=s:aa502&color=s:aa502">See the difference in 3D</a>. Some labs charge more for very long prompts, for example OpenAI above 272,000 tokens. That is not included.</p>`;
        };
        const sess = () => {
          U.put('cost', {
            i: s.i,
            o: s.o,
            c: s.c || null,
            n: s.n,
            labs: s.labs.join(','),
            s: z.pre,
            sm: z.m,
            at: z.at,
          });
          $('#xat').textContent = nf(z.at) + ' tokens';
          $('#cat').value = z.at;
          $$('[data-pre]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pre === z.pre));
          const o = T.session.presets.find((x) => x.id === z.pre),
            q = C.priceAt(C.byId[z.m], T.pricesAsOf),
            pl = T.session.policies[z.m],
            L = [
              ['Keep everything', {}, 'var(--c1)'],
              ['Fresh start per task', { restart: true }, 'var(--c3)'],
              ['Summarise the history', { compactAt: z.at }, 'var(--c2)'],
            ].map(([t, x, c]) => ({ t, c, v: C.session({ ...o.parameters, ...x }, q, pl) })),
            n = L[0].v.length,
            top = Math.max(...L.map((l) => l.v.at(-1))),
            W = 1000,
            H = 260,
            X = (i) => 56 + (i / (n - 1)) * (W - 250),
            Y = (v) => 14 + (1 - v / top) * (H - 44),
            win = [...L].sort((a, b) => a.v.at(-1) - b.v.at(-1))[0],
            ends = [...L].sort((a, b) => b.v.at(-1) - a.v.at(-1));
          let ly = -99;
          $('#sess').innerHTML =
            `<p class="hintp"><b>${win.t}</b> is cheapest here: ${usd(win.v.at(-1))} for ${o.parameters.tasks} tasks. The dearest way costs ${usd(top)}.</p><svg class="ls" viewBox="0 0 ${W} ${H}" role="img" aria-label="Total cost of the session for three ways of working">${[0, 0.5, 1].map((f) => `<path class="g" d="M56 ${Y(top * f)}H${W - 194}"/><text x="48" y="${Y(top * f) + 4}" text-anchor="end">${usd(top * f)}</text>`).join('')}<text x="56" y="${H - 8}">request 1</text><text x="${W - 194}" y="${H - 8}" text-anchor="end">request ${n}</text>${L.map((l) => `<polyline points="${l.v.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}" fill="none" stroke="${l.c}" stroke-width="2.5"/>`).join('')}${ends
              .map((l) => {
                ly = Math.max(Y(l.v.at(-1)), ly + 32);
                return `<circle cx="${W - 180}" cy="${ly}" r="5" fill="${l.c}"/><text class="big" x="${W - 168}" y="${ly + 1}">${l.t}</text><text x="${W - 168}" y="${ly + 16}">${usd(l.v.at(-1))}</text>`;
              })
              .join(
                '',
              )}</svg><p class="small">${esc(o.question)} The token counts are examples from few measured sessions. A fresh start assumes that a short brief is enough.</p>`;
        };
        for (const k of ['i', 'o', 'n'])
          $('#r' + k).oninput = (e) => {
            s[k] = val(k, +e.target.value);
            draw();
          };
        $('#rc').oninput = (e) => {
          s.c = +e.target.value;
          draw();
        };
        $('#labs').onclick = (e) => {
          const v = e.target.closest('[data-lab]')?.dataset.lab;
          if (v) {
            s.labs = flip(s.labs, v);
            $$('[data-lab]').forEach((n) => n.setAttribute('aria-pressed', s.labs.includes(n.dataset.lab)));
            draw();
          }
        };
        $$('[data-pre]').forEach(
          (b) =>
            (b.onclick = () => {
              z.pre = b.dataset.pre;
              sess();
            }),
        );
        $('#sm').onchange = (e) => {
          z.m = e.target.value;
          sess();
        };
        $('#cat').oninput = (e) => {
          z.at = +e.target.value;
          sess();
        };
        draw();
        sess();
      },
    };
  };

  /* ---------- Coverage ---------- */
  V.coverage = () => {
    const cats = T.categories.map(([k, t]) => [
        t,
        Object.keys(T.boards).filter((b) => T.boards[b].cat === k),
      ]),
      bs = cats.flatMap((c) => c[1]),
      ms = Object.entries(T.models)
        .filter(([, m]) => m.scored)
        .map(([k, m]) => ({ k, m, n: boardsOf(k).length }))
        .sort((a, b) => b.n - a.n);
    return {
      title: 'Coverage',
      html: `<h1>Which model is measured where</h1><p class="lead">${ms.length} models on ${bs.length} benchmarks. The number is the rank, a dark cell is near the top.</p><section class="card"><div class="scroll"><table class="heat"><thead><tr><th></th>${cats.map(([t, l]) => `<th colspan="${l.length}">${esc(t)}</th>`).join('')}</tr><tr><th>Model</th>${bs.map((b) => `<th class="v"><a href="#explore?${U.q({ x: C.rows(b).length > 1 ? 'c:' + b : 'rel', y: 's:' + b, z: C.rows(b).length > 1 ? 'eff' : 'out' })}" title="${esc(T.boards[b].what)}">${esc(T.boards[b].short)}</a></th>`).join('')}</tr></thead><tbody>${ms
        .map(
          ({ k, m }) =>
            `<tr><td><a class="plainl" href="#model?id=${encodeURIComponent(m.id)}">${U.name(k, '', 22)}</a></td>${bs
              .map((b) => {
                const P = C.places(b),
                  x = P.of[k];
                return x
                  ? `<td class="h" style="--a:${(1 - (x.place - 1) / Math.max(1, P.n - 1)).toFixed(2)}" title="${esc(m.name)}, ${esc(T.boards[b].name)}: rank ${x.place} of ${P.n}, ${C.score(T.boards[b], x.row.score)}${x.row.cost == null ? ', no cost' : ', ' + usd(x.row.cost)}">${x.place}${C.scores(b).some((r) => r.key === k && r.cost != null) ? '' : '<sup>s</sup>'}</td>`
                  : '<td class="h no"></td>';
              })
              .join('')}</tr>`,
        )
        .join(
          '',
        )}</tbody></table></div><p class="small"><b>s</b> means score without a cost. An empty cell means not measured. Never read ranks across columns as one overall score.</p></section>`,
    };
  };

  /* ---------- Task routes ---------- */
  V.routes = (p) => ({
    title: 'Task routes',
    html: `<h1>Which model for which task</h1><p class="lead">The recommendations we use for our own coding agents, with the limits that cost must never lower.</p><section class="card dials"><div><label for="rq">Find</label><input id="rq" type="search" value="${esc(p.q || '')}" placeholder="review, docs …"></div></section><div class="rts" id="rts">${T.routes
      .map((r) => {
        const k = C.byId[r.model];
        return `<article class="card"><h2>${esc(r.label)}</h2><p>${esc(r.what)}</p>${k ? U.name(k, r.level + ' effort') : `<b>${esc(r.model)}</b> ${esc(r.level)}`}${r.never.length ? `<p class="lab">Never go lower when</p><ul class="plain">${r.never.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<details><summary>Why</summary><p>${esc(r.why)}</p></details>${k ? `<div class="btns"><a class="btn" href="#model?id=${encodeURIComponent(r.model)}">Open model</a></div>` : ''}</article>`;
      })
      .join('')}</div>`,
    wire() {
      const f = () => {
        const q = $('#rq').value.toLowerCase();
        $$('#rts article').forEach((a) => (a.hidden = !a.textContent.toLowerCase().includes(q)));
        U.put('routes', { q });
      };
      $('#rq').oninput = f;
      f();
    },
  });

  /* ---------- Guides ---------- */
  V.guides = () => {
    const G = [
        [
          'Use the library',
          [
            ['library.html', 'Library guide', 'Install, price a run, choose a route in C#.'],
            ['api/', 'C# reference', 'All public types with examples.'],
            ['task-complexity/', 'Estimate a task', 'Score risk and scope before a run.'],
            ['provider-quota-dashboard/', 'Read a quota', 'A worked example with fictional accounts.'],
          ],
        ],
        [
          'Research',
          [
            ['code-review/', 'How well models review code', 'Found bugs, false alarms and cost.'],
            ['human-friendly-language/', 'Writing samples', 'Models write the same text in two languages.'],
            ['cap-forecast/', 'Will another task fit?', 'A plan to forecast the five-hour quota.'],
            ['evidence/agent-studio-usage/', 'Usage in Agent Studio', 'What our own agents consumed.'],
          ],
        ],
        [
          'Rules',
          [
            ['routing-policy/', 'Routing policy', 'Score bands and limits for coding agents.'],
            ['benchmarks/', 'Our own test runs', 'Controlled comparisons with all raw values.'],
          ],
        ],
      ],
      cmd = 'dotnet add package TokenEconomy --version 0.6.0';
    return {
      title: 'Guides',
      html: `<h1>Guides</h1><p class="lead">Long texts open on their own page.</p><section class="card"><div class="cardhead"><h2>Install the .NET library</h2><button type="button" class="btn" id="ci">Copy</button></div><pre tabindex="0">${cmd}</pre></section>${G.map(([t, l]) => `<h2 class="gh">${t}</h2><div class="tilesx">${l.map(([h, a, d]) => `<a class="ins" href="${h}"><b>${a}</b><span>${d}</span></a>`).join('')}</div>`).join('')}`,
      wire() {
        $('#ci').onclick = () => U.copy(cmd, 'Command');
      },
    };
  };
})();
