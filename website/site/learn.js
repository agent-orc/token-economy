/* How it works: one real number from the test run to the page, then the rules of target and comparison, then practice */
(() => {
  'use strict';
  const { C, T, usd, $, $$, esc } = U,
    B = T.boards.tb41;
  const RUNS = C.scores('tb41')
    .filter((r) => B.runs[r.key + ':' + r.effort] && !r.model.restricted)
    .sort((a, b) => b.score - a.score);
  const own = { share: null, price: null };
  let answers = {};

  U.VIEWS.how = (p) => {
    const s = U.setting(p.s),
      r =
        RUNS.find((x) => s && x.key === s[0] && x.effort === s[1]) ||
        RUNS.find((x) => x.key === 'sol-6.2') ||
        RUNS[0],
      [n, total, url, pub] = B.runs[r.key + ':' + r.effort],
      m = +p.m >= 0 && T.missions[+p.m] ? +p.m : 0;
    own.share = r.score;
    own.price = total / n;
    const chain = [
      [
        'The benchmark owner publishes',
        `Terminal-Bench lists ${r.model.name} ${r.effort} with ${C.score(B, r.score)} and the total bill of the run.`,
        `<a href="${esc(url)}" target="_blank" rel="noopener">Open the leaderboard ↗</a>`,
      ],
      [
        'We store the row with its source',
        `The entry of ${C.day(pub)} keeps the link, the date and the published wording.`,
        `<code>${esc(r.model.id)} · ${esc(r.effort)} · ${r.score} · ${r.price}</code>`,
      ],
      [
        'Prices carry dates',
        `${r.model.name} costs ${usd(r.model.inp)} per million input tokens and ${usd(r.model.out)} for output, valid from ${C.day(r.model.hist.at(-1)?.[0])}.`,
        `<a href="#prices?m=${encodeURIComponent(r.model.id)}">Open the price history</a>`,
      ],
      [
        'One calculation for everything',
        'Every page uses the same rules, so they give the same answer.',
        '<a href="api/">Use the prices in C#</a>',
      ],
    ];
    const id = 'aacode21',
      c = C.compare(id, ['sol-6.2', 'high'], ['astra-6.3', 'ultra']),
      b = T.boards[id],
      feature = T.tasks.find((task) => task.id === 'feature-logic'),
      board = T.boards[feature.board],
      best = C.bestOf(feature.board),
      M = T.missions[m];
    return {
      title: 'How it works',
      html: `<h1>How it works</h1><p class="lead">Token Economy turns published test runs and list prices into one number: what a finished task costs.</p>
  <nav class="chips toc" aria-label="On this page">${[
    ['number', '1 · The number'],
    ['source', '2 · Where it comes from'],
    ['target', '3 · Good enough'],
    ['pair', '4 · Comparing two'],
    ['practice', '5 · Practice'],
  ]
    .map(([k, t]) => `<button type="button" class="chip" data-to="${k}">${t}</button>`)
    .join('')}</nav>
  <section class="card" id="number"><div class="cardhead"><h2>1 · From a test run to a price</h2><label class="inline">Example <select id="ex">${RUNS.map((x) => U.opt(U.code([x.key, x.effort]), U.label(x), U.code([r.key, r.effort]))).join('')}</select></label></div>
    <div class="steps4"><div><span>The whole run</span><b>${usd(total)}</b><small>for ${n} attempts</small></div><i>÷ ${n}</i><div><span>One attempt</span><b id="o1"></b><small>solved or not</small></div><i>÷ <u id="o2"></u></i><div class="res"><span>One solved task</span><b id="o3"></b><small>this is the number we show</small></div></div>
    <div class="play"><div class="dots" id="dots" role="img"></div><div><p id="sentence"></p><label for="oshare">Share solved <output id="so"></output></label><input type="range" id="oshare" min="1" max="100" step="0.01" value="${r.score}"><label for="oprice">Price of one attempt <output id="po"></output></label><input type="range" id="oprice" min="0" max="1000" value="0"><button type="button" class="btn" id="oreset">Back to the measured values</button></div></div></section>
  <section class="card" id="source"><h2>2 · Where the number comes from</h2><ol class="chain">${chain.map(([t, d, l], i) => `<li><span class="n">${i + 1}</span><div><h3>${t}</h3><p>${esc(d)}</p><p>${l}</p></div></li>`).join('')}</ol></section>
  <section class="card" id="target"><div class="cardhead"><h2>3 · What “good enough” means</h2><span class="small">${esc(board.name)}</span></div><p id="tsay"></p><div class="line" id="tline"></div><label for="tq">Target as a share of the best score <output id="to"></output></label><input type="range" id="tq" min="40" max="100" value="90"><a class="btn" id="tgo" href="#finder">Use it in the finder</a></section>
  <section class="card" id="pair"><h2>4 · What happens when you compare two settings</h2><ol class="chain">${[
    ['Same benchmark only', `Points of two benchmarks cannot be compared. Here both sides use ${b.name}.`],
    [
      'Missing effort levels are named',
      `GPT-6.3 Astra ultra has no result there. The nearest measured level is ${c.b.effort}, and the page says so.`,
    ],
    [
      'Cost and score side by side',
      `${U.label(c.a)}: ${C.score(b, c.a.score)} for ${usd(c.a.cost)}. ${U.label(c.b)}: ${C.score(b, c.b.score)} for ${usd(c.b.cost)}. That is ${c.ratio.toFixed(2)}× the cost for ${c.gain.toFixed(1)} more points.`,
    ],
    [
      'A third option is checked',
      c.alternative
        ? `${U.label(c.alternative)} reaches ${C.score(b, c.alternative.score)} for ${usd(c.alternative.cost)}.`
        : 'Nothing else scores as high for less money.',
    ],
  ]
    .map(([t, d], i) => `<li><span class="n">${i + 1}</span><div><h3>${t}</h3><p>${esc(d)}</p></div></li>`)
    .join(
      '',
    )}</ol><div class="btns"><a class="btn main" href="#compare?${U.q({ board: id, a: 'gpt-6.2-sol:high', b: 'gpt-6.3-astra:ultra' })}">Open this comparison</a></div></section>
  <section class="card" id="practice"><div class="cardhead"><h2>5 · Practice: ${T.missions.length} real decisions</h2><span class="small" id="pscore"></span></div><div class="chips" id="mchips">${T.missions.map((x, i) => U.chip('data-m', i, `${i + 1}`, i === m, x.t)).join('')}</div><div id="mission"></div></section>
  <section class="card" id="limits"><h2>What the numbers do not say</h2><ul class="plain"><li>Costs are list prices. A subscription counts its own quota.</li><li>A benchmark is a stand-in for your work. Test the two best candidates on your own tasks.</li><li>Two boards stay separate, even if their names sound alike.</li><li>Some boards publish a score and no cost. They appear without a price.</li></ul></section>`,
      wire() {
        $$('[data-to]').forEach(
          (b) =>
            (b.onclick = () =>
              $('#' + b.dataset.to).scrollIntoView({
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
              })),
        );
        $('#ex').onchange = (e) => U.go('how', { s: e.target.value }, true);
        const lo = Math.log10(0.05),
          hi = Math.log10(60),
          num = () => {
            const k = Math.round(own.share);
            $('#o1').textContent = usd(own.price);
            $('#o2').textContent = own.share.toFixed(1) + '%';
            $('#o3').textContent = usd((own.price / own.share) * 100);
            $('#so').textContent = own.share.toFixed(1) + '%';
            $('#po').textContent = usd(own.price);
            $('#oprice').value = ((Math.log10(own.price) - lo) / (hi - lo)) * 1000;
            $('#oshare').value = own.share;
            $('#dots').innerHTML = Array.from(
              { length: 100 },
              (_, i) => `<i class="${i < k ? 'y' : ''}"></i>`,
            ).join('');
            $('#dots').setAttribute('aria-label', `${k} of 100 attempts solve the task`);
            const real =
              Math.abs(own.share - r.score) < 0.02 && Math.abs(own.price - total / n) / own.price < 0.002;
            $('#sentence').innerHTML =
              `Of 100 attempts, <b>${k}</b> solve the task. You pay for all 100. So every solved task also carries the cost of the failed ones.${real ? '' : ' <span class="pill wait">Your own values</span>'}`;
          };
        $('#oshare').oninput = (e) => {
          own.share = +e.target.value;
          num();
        };
        $('#oprice').oninput = (e) => {
          own.price = 10 ** (lo + ((hi - lo) * e.target.value) / 1000);
          num();
        };
        $('#oreset').onclick = () => {
          own.share = r.score;
          own.price = total / n;
          num();
        };
        num();
        const tar = (q) => {
          const bar = C.target(feature.board, q),
            l = C.settings(feature.board).filter((x) => x.cost != null && !x.model.restricted),
            ok = l.filter((x) => x.score >= bar).sort((a, z) => a.cost - z.cost || z.score - a.score),
            lo2 = Math.min(...l.map((x) => x.score)),
            X = (v) => ((v - lo2) / (best - lo2)) * 100;
          $('#to').textContent = `${q}%, that is ${C.score(board, bar)}`;
          $('#tsay').innerHTML =
            `The best model scores ${C.score(board, best)} points. ${q}% of that is ${C.score(board, bar)}. <b>${ok.length} of ${l.length} settings</b> reach it, the cheapest is <b>${esc(U.label(ok[0]))}</b> for ${usd(ok[0].cost)}.`;
          $('#tline').innerHTML =
            `<div class="zone" style="left:${X(bar)}%"></div>${l.map((x) => `<span class="${x === ok[0] ? 'win' : x.score >= bar ? 'ok' : ''}" style="left:${X(x.score)}%" title="${esc(U.label(x))}: ${C.score(board, x.score)}, ${usd(x.cost)}">${U.mark(x.model.vendor)}</span>`).join('')}`;
          $('#tgo').href = '#finder?' + U.q({ task: feature.id, quality: q });
        };
        $('#tq').oninput = (e) => tar(+e.target.value);
        tar(90);
        const stand = () => {
          const l = Object.values(answers);
          $('#pscore').textContent = l.length
            ? `${l.filter(Boolean).length} of ${l.length} right`
            : 'Nothing is stored';
        };
        const mission = (i) => {
          const M = T.missions[i],
            b = T.boards[M.bench],
            opts = M.check
              ? M.choices.map(([t, y]) => ({ t, y }))
              : (() => {
                  const l = M.opts
                      .map(([k, e]) => {
                        const x = C.scores(M.bench).find((r) => r.key === k && r.effort === e);
                        return x && { k, e, x, raw: x.price };
                      })
                      .filter(Boolean),
                    inside = l.filter((o) => o.raw != null && o.raw <= M.budget),
                    w = inside.sort((a, z) => z.x.score - a.x.score)[0];
                  return l.map((o) => ({ ...o, t: T.models[o.k].name + ' ' + o.e, y: o === w }));
                })();
          $$('[data-m]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.m === i));
          $('#mission').innerHTML =
            `<h3>${esc(M.t)}</h3><p>${esc(M.brief)}</p><p class="small">${esc(b.name)}${M.budget ? ` · limit ${usd(M.budget)} per ${esc(b.per)}` : ''}</p><div class="opts">${opts.map((o, j) => `<button type="button" data-o="${j}">${o.k ? U.icon(o.k, 26) : ''}<span>${esc(o.t)}</span></button>`).join('')}</div><div id="lesson" aria-live="polite"></div>`;
          $('#mission').onclick = (e) => {
            const b2 = e.target.closest('[data-o]');
            if (!b2 || b2.disabled) return;
            const ok = opts[b2.dataset.o].y;
            if (!(i in answers)) answers[i] = ok;
            $$('[data-o]').forEach((n, j) => {
              const o = opts[j];
              n.disabled = true;
              n.classList.toggle('right', o.y);
              n.classList.toggle('mine', n === b2);
              n.insertAdjacentHTML(
                'beforeend',
                `${o.x ? `<small>${C.score(b, o.x.score)} · ${usd(o.raw)} per ${esc(b.per)}${o.raw > M.budget ? ' · over the limit' : ''}</small>` : ''}${o.y ? '<span class="pill ok">Right</span>' : n === b2 ? '<span class="pill bad">Your choice</span>' : ''}`,
              );
            });
            $('#lesson').innerHTML =
              `<div class="note calm"><span>${esc(M.lesson)}</span></div><div class="btns">${M.check ? '' : `<a class="btn" href="#explore?${U.q({ x: 'c:' + M.bench, y: 's:' + M.bench, z: 'eff' })}">See all in 3D</a>`}<button type="button" class="btn main" id="mnext">Next question</button></div>`;
            $('#mnext').onclick = () => mission((i + 1) % T.missions.length);
            stand();
          };
          stand();
        };
        $('#mchips').onclick = (e) => {
          const v = e.target.closest('[data-m]')?.dataset.m;
          if (v) mission(+v);
        };
        mission(m);
      },
    };
  };
})();
