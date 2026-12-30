/* Router: assess a task, apply the rules, pick the cheapest setting that is good enough */
(() => {
  'use strict';
  const { C, T, $, $$, esc, usd, LABS } = U,
    R = window.ROUTE,
    EX = window.EXAMPLES;
  const TABS = { try: 'Try it', criteria: 'Criteria', architecture: 'Architecture', evidence: 'Evidence' };
  const own = { text: '', a: null, info: null }; // your own task stays in this page
  let opt = { labs: { openai: 'ok', anthropic: 'ok', google: 'ok', other: 'off' }, failed: false },
    every = false;

  const before = (d) => new Date(Date.parse(d + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  const LEVEL = /\b(low|medium|high|xhigh|max|ultra|none)$/;
  const levels = (e) => (LEVEL.exec(e)?.[0] === e ? e + ' effort' : LEVEL.test(e) ? e : e + ', default effort');
  const each = (b) => (b.cost === 'perAttempt' ? 'per solved benchmark task' : 'per benchmark task');
  const tabs = (on) =>
    `<div class="seg rtabs" role="group" aria-label="Router pages">${Object.entries(TABS)
      .map(([k, t]) => `<button type="button" data-tab="${k}" aria-pressed="${k === on}">${t}</button>`)
      .join('')}</div>`;
  const head = (tab, lead) =>
    `<div class="exhead"><div><h1>Router</h1><p class="lead">${lead}</p></div>${U.fresh}</div>${tabs(tab)}`;

  /* ---------- Try it ---------- */
  function tryIt(p) {
    const mine = p.ex === 'own',
      ex = EX.find((e) => e.id === p.ex) || EX[1];
    const text = () => (mine ? own.text : ex.text);
    let a = null,
      changed = false;
    const load = () => {
      if (mine) a = own.a;
      else a = R.parse(ex.a, ex.title + ' ' + ex.text).value;
      changed = false;
      const s = (p.steps || '').split(',');
      if (a && s.length === 5 && s.every((x) => /^[0-3]$/.test(x))) {
        a = structuredClone(a);
        R.CRITERIA.forEach((c, i) => {
          if (a[c.id].step !== +s[i]) changed = true;
          a[c.id].step = +s[i];
        });
      }
    };
    load();

    const assess = () => {
      if (!a)
        return `<div class="cardhead"><h2>Assessment</h2></div><p>${own.text.trim() ? 'Copy the prompt, run it with a small model of your choice and paste the answer here.' : 'Write your task first.'}</p>
        <div class="btns"><button type="button" class="btn main" id="rcopy"${own.text.trim() ? '' : ' disabled'}>Copy prompt</button><button type="button" class="btn" id="rself">Set the steps yourself</button></div>
        <label for="ranswer" class="gaplab">Answer of the model</label><textarea id="ranswer" rows="5" placeholder='{"work":"feature-logic","risk":{"step":2,"quote":"…"}, …}'></textarea><p class="err" id="rerr" role="alert"></p>
        <div class="btns"><button type="button" class="btn" id="rread">Read answer</button></div>`;
      const g = R.judge(a, text(), opt.failed),
        info = mine ? own.info : `Claude Haiku 5.5, low effort · ${(ex.in + ex.out).toLocaleString('en-US')} tokens · ${usd(C.runCost(C.priceAt('haiku-5.5', T.asOf), ex.in, ex.out, 0))} · ${ex.sec.toFixed(0)} s`;
      return `<div class="cardhead"><h2>Assessment</h2><span class="small">${changed ? 'Steps changed by you' : esc(info || 'Steps set by you')}</span></div>
      <div class="inrow"><label for="rwork">Kind of work</label><select id="rwork">${T.tasks.map((t) => U.opt(t.id, t.label, a.work)).join('')}</select></div>
      <ul class="crit">${R.CRITERIA.map((c, i) => {
        const v = a[c.id];
        return `<li><div class="ch"><b>${c.name}</b><span>${c.steps[v.step]}</span><em>${c.points[v.step]} of ${c.points[3]}</em></div>
        <div class="stepb" role="group" aria-label="${c.name}">${c.steps.map((t, n) => `<button type="button" data-c="${i}" data-n="${n}" aria-pressed="${n === v.step}" class="${n <= v.step ? 'f' : ''}" aria-label="${c.name}, step ${n}: ${esc(t)}" title="${esc(t)}"></button>`).join('')}</div>
        ${v.stated && v.quote ? `<q class="${v.found ? '' : 'miss'}">${esc(v.quote.replace(/^"|"$/g, ''))}</q>` : v.quote ? '<span class="nq">Not stated in the task</span>' : ''}${v.stated && !v.found && v.quote ? '<span class="pill wait">Quote not found in the task</span>' : ''}</li>`;
      }).join('')}</ul>
      <div class="sigs"><span class="lab">Signals</span>${g.signals.length ? g.signals.map((s) => `<span class="pill bad">${s.name}</span><span class="small">found by ${s.from}</span>`).join('') : '<span class="small">None. Security, concurrency, data loss, migration, public contract or an unknown cause would raise the target.</span>'}</div>
      ${changed || mine ? `<div class="btns"><button type="button" class="btn" id="rreset">${mine ? 'Start over' : 'Restore the assessment'}</button></div>` : ''}`;
    };

    const labs = () =>
      `<div class="cardhead"><h2>Your limits</h2><span class="small">Supplied by your app with each call</span></div><div class="limits">${Object.keys(T.vendors)
        .map(
          (v) =>
            `<div><span class="lb">${U.mark(v)}<b>${esc(LABS[v])}</b></span>${U.seg('lab-' + v, { ok: 'Free', low: 'Low', out: 'Used up', off: 'Off' }, opt.labs[v], LABS[v] + ' quota')}</div>`,
        )
        .join('')}</div><div class="chips limx">${U.chip('data-failed', '1', 'An earlier attempt failed', opt.failed)}</div>`;

    const answer = () => {
      if (!a) return `<div class="cardhead"><h2>Route</h2></div><p class="small">The route appears after the assessment.</p>`;
      const r = R.route(a, text(), opt),
        B = R.BANDS[r.band],
        w = r.winner;
      const bar = `<div class="sum" role="img" aria-label="${r.total} of 100 points"><div class="sbar">${r.parts.map((x, i) => (x.points ? `<i class="p${i}" style="width:${x.points}%" title="${x.name}: ${x.points} points"></i>` : '')).join('')}</div><div class="marks">${R.BANDS.map((b, i) => `<span class="${i === r.band ? 'on' : ''}" style="width:${b.upTo - (i ? R.BANDS[i - 1].upTo : 0)}%">${b.name}</span>`).join('')}</div></div>`;
      const why = w
        ? `${C.score(r.b, w.score)} on ${esc(r.b.name)}, the target is ${C.score(r.b, r.bar)}. ${r.ok.length > 1 ? `Cheapest of ${r.ok.length} settings that reach it.` : 'No other setting reaches it.'}${w.low ? ' Its quota is low, and no free alternative costs less than twice as much.' : ''}`
        : r.bar == null
          ? 'No model with free access is measured for this work.'
          : `No setting with free quota reaches ${C.score(r.b, r.bar)} on ${esc(r.b.name)}. Wait for quota or allow another lab. The router does not lower the target.`;
      return `<div class="cardhead"><h2>Route</h2><span class="pill ${w ? 'ok' : 'wait'}">${w ? 'Selected' : 'Wait'}</span></div>
      ${w ? `<div class="win">${U.icon(w.key, 48)}<div><strong>${esc(w.model.name)}</strong><span>${esc(levels(w.effort))}</span></div><div class="wc"><strong>${w.shown == null ? '–' : usd(w.shown)}</strong><span>${r.priced ? each(r.b) : 'per 1M output tokens'}</span></div></div>` : ''}
      <p class="why">${why}</p>
      <div class="pts"><b>${r.total} points</b><span>${B.name}: ${B.rule}</span></div>${bar}
      ${r.raised.length ? `<ul class="plain small">${r.raised.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <h3 class="ifh">What would change it</h3><ul class="ifs">${flips(r)}</ul>`;
    };
    function flips(r) {
      const base = r.winner,
        key = (x) => (x ? x.key + ':' + x.effort : ''),
        v = [];
      const add = (t, w) => v.push([t, w]);
      const lab = (state) => ({ ...opt, labs: { ...opt.labs, [base.model.vendor]: state } });
      if (r.band < 3) add(`Target ${R.BANDS[r.band + 1].name}`, R.pick(a.work, r.band + 1, opt).winner);
      if (r.band > 0) add(`Target ${R.BANDS[r.band - 1].name}`, R.pick(a.work, r.band - 1, opt).winner);
      if (base) {
        add(`${LABS[base.model.vendor]} quota used up`, R.pick(a.work, r.band, lab('out')).winner);
        if (!base.low) add(`${LABS[base.model.vendor]} quota low`, R.pick(a.work, r.band, lab('low')).winner);
      }
      return v
        .map(
          ([t, w]) =>
            `<li><span>${esc(t)}</span><b>${w ? (key(w) === key(base) ? 'No change' : `${esc(w.model.name)}, ${esc(w.effort)}`) : 'Wait'}</b><em>${w && key(w) !== key(base) && w.shown != null ? usd(w.shown) : ''}</em></li>`,
        )
        .join('');
    }

    const table = () => {
      if (!a) return '';
      const r = R.route(a, text(), opt),
        l = [...(r.ok || []), ...(r.no || [])];
      if (!l.length) return '<h2>Settings</h2><p class="empty">Nothing is measured for this work.</p>';
      const hi = Math.max(...l.map((x) => x.score)),
        shown = every ? l : l.slice(0, 8);
      return `<div class="cardhead"><h2>Settings compared</h2><span class="small">${esc(r.b.name)}, ${C.day(r.b.date)} · ${r.ok.length} of ${l.length} qualify</span></div>
      <table class="stack rtable"><thead><tr><th>Setting</th><th>Score</th><th class="r">${r.priced ? 'Cost ' + each(r.b) : 'List price, 1M output'}</th><th>Result</th></tr></thead><tbody>${shown
        .map(
          (x) =>
            `<tr class="${x === r.winner ? 'on' : x.why ? 'dim' : ''}"><td>${U.name(x.key, levels(x.effort), 28)}</td><td data-l="Score"><div class="cell"><b>${C.score(r.b, x.score)}</b><span class="mbar"><i style="width:${(x.score / hi) * 100}%"></i><u style="left:${(r.bar / hi) * 100}%"></u></span></div></td><td class="r" data-l="Cost">${x.shown == null ? '–' : usd(x.shown)}</td><td data-l="Result"><span class="pill ${x === r.winner ? 'ok' : ''}">${x === r.winner ? 'Selected' : x.why || (x.low ? 'Qualifies, quota low' : 'Qualifies, $' + (x.shown - r.ok[0].shown).toFixed(2) + ' more')}</span></td></tr>`,
        )
        .join(
          '',
        )}</tbody></table>${l.length > 8 ? `<div class="btns"><button type="button" class="btn" id="revery">${every ? 'Show fewer' : `Show all ${l.length}`}</button></div>` : ''}${r.priced ? '' : '<p class="small gap">This board publishes no cost. The router compares list prices, which say nothing about how many tokens a model needs.</p>'}`;
    };

    const time = () => {
      if (!a) return '';
      const r = R.route(a, text(), opt),
        h = R.history(a.work, r.band, opt);
      if (!h.length) return '<h2>The same task over time</h2><p class="empty">No setting has qualified so far.</p>';
      return `<div class="cardhead"><h2>The same task over time</h2><span class="small">New models change the route. No setting is stored.</span></div><ol class="hist">${h
        .map((s, i) => {
          const to = h[i + 1]?.day;
          return `<li class="${to ? '' : 'on'}"><time>${to ? C.day(s.day) + ' to ' + C.day(before(to)) : 'Since ' + C.day(s.day)}</time>${s.w ? `${U.name(s.w.key, levels(s.w.effort), 28)}<b>${s.w.shown == null ? '–' : usd(s.w.shown)}</b>` : '<span class="small">Wait: no setting qualifies</span>'}</li>`;
        })
        .join('')}</ol><p class="small gap">Counts models released by that day, with the scores and costs known today.</p>`;
    };

    const receipt = () => {
      if (!a) return null;
      const r = R.route(a, text(), opt),
        w = r.winner;
      return {
        disposition: w ? 'selected' : 'wait',
        model: w?.model.id ?? null,
        effort: LEVEL.exec(w?.effort || '')?.[0] ?? null,
        work: a.work,
        points: r.total,
        band: r.band === r.scored ? R.BANDS[r.band].id : { scored: R.BANDS[r.scored].id, raisedTo: R.BANDS[r.band].id, because: r.raised },
        target: r.bar == null ? null : { board: r.id, score: +r.bar.toFixed(1) },
        costUsd: w && r.priced && w.shown != null ? +w.shown.toFixed(4) : null,
        qualifying: r.ok?.length ?? 0,
        catalogue: { benchmarks: T.asOf, prices: T.pricesAsOf },
      };
    };

    return {
      html: `${head('try', 'Describe a task. A small model scores how demanding it is, and the library picks the cheapest setting that is good enough today.')}
      <div class="rgrid"><div class="rleft"><section class="card" id="rtask"><div class="cardhead"><h2>Task</h2></div><div class="chips scrollx">${EX.map((e) => U.chip('data-ex', e.id, esc(e.title), !mine && e.id === ex.id)).join('')}${U.chip('data-ex', 'own', 'Your own task', mine)}</div>
      ${mine ? `<label class="sr" for="rtext">Your task</label><textarea id="rtext" rows="5" placeholder="What should be done, where, and how will you check it?">${esc(own.text)}</textarea>` : `<p class="ttext">${esc(ex.text)}</p>`}</section>
      <section class="card" id="rassess"></section><section class="card" id="rlimits"></section></div>
      <aside class="card rroute" id="rroute" aria-live="polite"></aside></div>
      <section class="card" id="rtable"></section><section class="card" id="rtime"></section>
      <section class="card" id="rjson"></section>`,
      wire() {
        const put = () =>
          U.put('router', { ex: mine ? 'own' : ex.id, steps: changed && a ? R.CRITERIA.map((c) => a[c.id].step).join(',') : null });
        const draw = (all) => {
          const f = document.activeElement?.dataset;
          const back = f?.c != null ? `[data-c="${f.c}"][data-n="${f.n}"]` : null;
          if (all !== false) $('#rassess').innerHTML = assess();
          $('#rlimits').innerHTML = labs();
          $('#rroute').innerHTML = answer();
          for (const [id, h] of [['rtable', table()], ['rtime', time()]]) {
            $('#' + id).hidden = !h;
            $('#' + id).innerHTML = h;
          }
          const j = receipt();
          $('#rjson').hidden = !j;
          if (j) $('#rjson').innerHTML = `<div class="cardhead"><h2>What your code gets back</h2><button type="button" class="btn" id="rjc">Copy</button></div><pre tabindex="0">${esc(JSON.stringify(j, null, 2))}</pre>`;
          if (back) $(back)?.focus();
        };
        draw();
        $('#rtext')?.addEventListener('input', (e) => {
          own.text = e.target.value;
          if (own.a) draw(false);
          else if ($('#rcopy')) $('#rcopy').disabled = !own.text.trim();
        });
        const page = $('main');
        page.onclick = (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          const d = b.dataset;
          if (d.tab) return (location.hash = d.tab === 'try' ? '#router' : '#router?tab=' + d.tab);
          if (d.ex) {
            every = false;
            return (location.hash = '#router?ex=' + d.ex);
          }
          if (d.n != null) {
            a = structuredClone(a);
            a[R.CRITERIA[d.c].id].step = +d.n;
            if (mine) own.a = a;
            else changed = true;
            put();
            draw();
          } else if (d.failed) {
            opt = { ...opt, failed: !opt.failed };
            draw();
          } else if (d.v && b.parentElement.dataset.seg?.startsWith('lab-')) {
            opt = { ...opt, labs: { ...opt.labs, [b.parentElement.dataset.seg.slice(4)]: d.v } };
            draw(false);
          } else if (b.id === 'revery') {
            every = !every;
            $('#rtable').innerHTML = table();
          } else if (b.id === 'rjc') U.copy(JSON.stringify(receipt(), null, 2), 'Result');
          else if (b.id === 'rcopy') U.copy(prompt(own.text), 'Prompt');
          else if (b.id === 'rself') {
            own.a = Object.fromEntries(R.CRITERIA.map((c) => [c.id, { step: 1, quote: '', stated: true, found: true }]));
            Object.assign(own.a, { work: 'feature-logic', triggers: [], confidence: 1 });
            own.info = 'Steps set by you';
            a = own.a;
            draw();
          } else if (b.id === 'rread') {
            const v = R.parse($('#ranswer').value, own.text);
            if (v.error) return ($('#rerr').textContent = v.error);
            own.a = a = v.value;
            own.info = 'Answer of your model';
            draw();
          } else if (b.id === 'rreset') {
            if (mine) own.a = own.info = null;
            p.steps = null;
            load();
            put();
            draw();
          }
        };
        page.onchange = (e) => {
          if (e.target.id !== 'rwork') return;
          a = { ...a, work: e.target.value };
          if (mine) own.a = a;
          else changed = true;
          draw();
        };
      },
    };
  }
  const prompt = (text) =>
    window.RUBRIC.replace('WORKLIST', T.tasks.map((t) => `  ${t.id}: ${t.label}`).join('\n')) + '\nTask:\n' + text;

  /* ---------- Criteria ---------- */
  function criteria() {
    return {
      html: `${head('criteria', 'Three sources feed a decision. Each fact has exactly one source, so nothing is guessed that can be looked up.')}
      <section class="card"><div class="cardhead"><h2>Asked of the small model</h2><span class="small">Only facts about the task, each with a quote</span></div>
      <table class="stack ctable"><thead><tr><th>Criterion</th><th>Step 0</th><th>Step 1</th><th>Step 2</th><th>Step 3</th></tr></thead><tbody>${R.CRITERIA.map((c) => `<tr><td><b>${c.name}</b><span class="small">${c.ask}</span></td>${c.steps.map((s, i) => `<td data-l="Step ${i}"><span>${s}</span><b class="pt">${c.points[i]}</b></td>`).join('')}</tr>`).join('')}</tbody></table>
      <p class="small gap">It also names the kind of work, which selects the benchmark, and how sure it is. It never sees a model name, a price or your quota.</p></section>
      <div class="two"><section class="card"><div class="cardhead"><h2>Looked up in the catalogue</h2></div><dl class="facts"><div><dt>Benchmark score per model and effort</dt><dd>${Object.keys(T.boards).length} boards, checked ${C.day(T.asOf)}</dd></div><div><dt>Cost per task</dt><dd>Measured on the same board</dd></div><div><dt>List price on the day of the run</dt><dd>Checked ${C.day(T.pricesAsOf)}</dd></div><div><dt>Release date and access</dt><dd>Restricted and test models are left out</dd></div></dl></section>
      <section class="card"><div class="cardhead"><h2>Supplied by your app</h2></div><dl class="facts"><div><dt>Allowed labs</dt><dd>What your team may use</dd></div><div><dt>Quota per lab</dt><dd>Low counts as twice the cost, used up is left out</dd></div><div><dt>Earlier attempts</dt><dd>A failed attempt raises the target by one band</dd></div><div><dt>Fixed choice</dt><dd>A pinned model wins and is marked if it misses the target</dd></div></dl></section></div>
      <div class="two"><section class="card"><div class="cardhead"><h2>Points to target</h2></div><table><thead><tr><th>Points</th><th>Band</th><th>Target on the board</th></tr></thead><tbody>${R.BANDS.map((b, i) => `<tr><td>${i ? R.BANDS[i - 1].upTo + 1 : 0} to ${b.upTo}</td><td><b>${b.name}</b></td><td>${b.rule}</td></tr>`).join('')}</tbody></table></section>
      <section class="card"><div class="cardhead"><h2>Signals that set a minimum</h2></div><table><thead><tr><th>Signal</th><th>At least</th></tr></thead><tbody>${R.SIGNALS.map((s) => `<tr><td>${s.name}</td><td><b>${R.BANDS[s.min].name}</b></td></tr>`).join('')}</tbody></table><p class="small gap">The model and a text rule look for them independently. Either one is enough. Price and quota never lower a minimum.</p></section></div>`,
    };
  }

  /* ---------- Architecture ---------- */
  const NODES = {
    task: { x: 30, y: 96, t: 'Task', s: 'text, no model name', d: 'The text a person or an agent wrote before the work starts. Results of a run never enter the assessment.' },
    prompt: { x: 330, y: 96, t: 'Prompt', s: 'questions and format', d: 'The library builds the prompt: five questions with four steps each, the known kinds of work and the answer format. The prompt has a version, so results stay comparable.', c: 'var prompt = RoutingAssessment.Prompt(task);' },
    model: { x: 30, y: 246, t: 'Small model', s: 'your key, one call', d: 'Your app makes the call with any model you like. The library stays free of network access and keys. One call with Claude Haiku 5.5 took about 3,150 tokens and 6 seconds and cost $0.0006.', c: 'string answer = await yourModel(prompt);' },
    check: { x: 330, y: 246, t: 'Check', s: 'steps, quotes, format', d: 'The answer must be complete, every step between 0 and 3, and every quote must appear in the task. A broken answer is dropped and the text rules decide alone.', c: 'var assessment = RoutingAssessment.Parse(answer, task);' },
    rules: { x: 580, y: 96, t: 'Text rules', s: 'signals, no model', d: 'Fixed patterns find signals such as concurrency or data loss. They run every time, also when the model call fails. They can raise the target and never lower it.' },
    score: { x: 580, y: 246, t: 'Points and band', s: 'sum, then minimums', d: 'Adds the points, finds the band and applies the minimums from the signals. The same input always gives the same band.' },
    pick: { x: 830, y: 246, t: 'Choose', s: 'cheapest that qualifies', d: 'Reads every measured setting on the board for this work, removes what misses the target or has no quota, and takes the cheapest. If nothing is left the answer is Wait.', c: 'var route = ModelRouter.Default.Route(assessment, capacity, DateTime.UtcNow);' },
    data: { x: 830, y: 396, t: 'Catalogue', s: 'scores, costs, dates', d: `Dated prices and benchmark results that ship with the library. Benchmarks of ${C.day(T.asOf)}, prices of ${C.day(T.pricesAsOf)}. A new release changes routes without a change in your code.` },
    limits: { x: 1090, y: 96, t: 'Your limits', s: 'labs, quota, attempts', d: 'Your app passes the current quota per lab, the allowed labs and earlier attempts with every call.' },
    run: { x: 1090, y: 246, t: 'Run', s: 'your agent CLI', d: 'Your app starts the selected setting. The library starts nothing.' },
    log: { x: 1090, y: 396, t: 'Outcome', s: 'passed, tokens, retries', d: 'After the run your app stores whether the result was accepted, what it cost and the decision that led to it.', c: 'ledger.Record(route, outcome);' },
    tune: { x: 580, y: 396, t: 'Compare', s: 'forecast and outcome', d: 'Compares decisions with outcomes and reports how often a cheaper setting would have been enough. It proposes new points and bands. A person accepts them, and the version number goes up.' },
  };
  function architecture(p) {
    const W = 200,
      H = 84;
    let on = Object.hasOwn(NODES, p.part) ? p.part : 'model';
    const arrows = [
      'M230 138H322', 'M430 180V212H130V238', 'M230 288H322', 'M530 288H572', 'M130 96V74H680V88', 'M680 180V238', 'M780 288H822', 'M930 396V338', 'M1090 138H930V238', 'M1030 288H1082', 'M1190 330V388', 'M1190 480V510H680V488', 'M680 396V338',
    ];
    const node = ([k, n]) =>
      `<g class="nd${k === on ? ' on' : ''}${k === 'model' ? ' ext' : ''}" data-node="${k}" role="button" tabindex="0" aria-pressed="${k === on}" aria-label="${n.t}: ${n.s}"><rect x="${n.x}" y="${n.y}" width="${W}" height="${H}" rx="12"/><text class="nt" x="${n.x + 16}" y="${n.y + 36}">${n.t}</text><text class="ns" x="${n.x + 16}" y="${n.y + 60}">${n.s}</text></g>`;
    const detail = () => {
      const n = NODES[on];
      return `<div class="cardhead"><h2>${n.t}</h2><span class="small">${n.x < 300 || n.x > 1050 ? 'In your app' : 'In the library'}</span></div><p>${n.d}</p>${n.c ? `<pre tabindex="0">${esc(n.c)}</pre>` : ''}`;
    };
    return {
      html: `${head('architecture', 'One small model call describes the task. Everything after it is fixed rules and dated data.')}
      <section class="card arch"><svg viewBox="0 0 1320 540" aria-label="Data flow from the task to the outcome"><defs><marker id="ah" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z"/></marker></defs>
      <rect class="zone" x="10" y="10" width="240" height="520" rx="16"/><rect class="zone lib" x="310" y="10" width="740" height="520" rx="16"/><rect class="zone" x="1070" y="10" width="240" height="520" rx="16"/>
      <text class="zt" x="30" y="44">Your app</text><text class="zt" x="330" y="44">Token Economy library, no network</text><text class="zt" x="1090" y="44">Your app</text>
      ${arrows.map((d) => `<path class="ar" d="${d}" marker-end="url(#ah)"/>`).join('')}${Object.entries(NODES).map(node).join('')}</svg>
      <ol class="archl">${['task', 'prompt', 'model', 'check', 'rules', 'score', 'data', 'limits', 'pick', 'run', 'log', 'tune'].map((k) => `<li><button type="button" data-node="${k}" aria-pressed="${k === on}"><b>${NODES[k].t}</b><span>${NODES[k].s}</span></button></li>`).join('')}</ol></section>
      <section class="card" id="adet" aria-live="polite">${detail()}</section>
      <section class="card"><div class="cardhead"><h2>The whole call</h2><button type="button" class="btn" id="acopy">Copy</button></div><pre tabindex="0" id="acode">${U.cs(CALL)}</pre></section>
      <div class="three"><section class="card"><h2>If the call fails</h2><p>The text rules decide alone, as they do today. The result says so.</p></section><section class="card"><h2>If the same task returns</h2><p>The stored assessment is used again. Only prices, scores and quota are read fresh.</p></section><section class="card"><h2>If a call is not worth it</h2><p>When every band leads to the same setting, the library skips the call and says why.</p></section></div>`,
      wire() {
        $('#acopy').onclick = () => U.copy(CALL, 'Code');
        const choose = (k) => {
          on = k;
          U.put('router', { tab: 'architecture', part: k });
          $$('[data-node]').forEach((n) => {
            n.classList.toggle('on', n.dataset.node === k);
            n.setAttribute('aria-pressed', n.dataset.node === k);
          });
          $('#adet').innerHTML = detail();
        };
        $$('[data-node]').forEach((n) => {
          n.onclick = () => choose(n.dataset.node);
          n.onkeydown = (e) => {
            if (n.tagName === 'g' && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              choose(n.dataset.node);
            }
          };
        });
      },
    };
  }
  const CALL = `using TokenEconomy;

// 1. The library writes the prompt, your app makes the call
string prompt = RoutingAssessment.Prompt(task);
string answer = await yourModel(prompt);

// 2. Check steps, format and quotes
RoutingAssessment assessment = RoutingAssessment.Parse(answer, task);

// 3. Rules and dated data choose the setting
ModelRoutingResult route = ModelRouter.Default.Route(
    assessment,
    capacity,          // quota per lab, allowed labs
    DateTime.UtcNow);

if (route.SelectedRoute is { } setting)
    await run(setting.ModelId, setting.ThinkingLevel);
else
    Console.WriteLine(route.FallbackOrWaitReason);`;

  /* ---------- Evidence ---------- */
  function evidence() {
    // Spearman rank correlation with the tokens a card really used, 30 cards, 95% bootstrap interval
    const L = [
      ['Text rules and history, today', 0.52, 0.2, 0.75],
      ['Small model, first run', 0.31, -0.09, 0.62],
      ['Small model, second run', 0.39, -0.02, 0.68],
      ['Both combined', 0.58, 0.24, 0.79],
    ];
    const x = (v) => 260 + (v + 0.2) * 640;
    return {
      html: `${head('evidence', 'Measured on 30 finished tasks. The small model alone does not beat the text rules. Whether both together do is still open.')}
      <section class="card"><div class="cardhead"><h2>Does the score match the effort a task took?</h2><span class="small">30 tasks from July 2026, assessed on 30 Dec 2026</span></div>
      <svg class="ev" viewBox="0 0 960 250" role="img" aria-label="Rank correlation with used tokens: text rules 0.52, small model 0.31 and 0.39, combined 0.58"><g>${[-0.2, 0, 0.2, 0.4, 0.6, 0.8].map((v) => `<path class="gl${v ? '' : ' z'}" d="M${x(v)} 16V206"/><text x="${x(v)}" y="230" text-anchor="middle">${v}</text>`).join('')}</g>${L.map(([t, v, a, b], i) => `<g><text class="big" x="0" y="${44 + i * 48}">${t}</text><path class="iv" d="M${x(a)} ${40 + i * 48}H${x(b)}"/><circle cx="${x(v)}" cy="${40 + i * 48}" r="8"/><text class="big" x="${x(v)}" y="${28 + i * 48}" text-anchor="middle">${v.toFixed(2)}</text></g>`).join('')}</svg>
      <ul class="evl">${L.map(([t, v, a, b]) => `<li><span>${t}</span><b>${v.toFixed(2)}</b><em>${a.toFixed(2)} to ${b.toFixed(2)}</em></li>`).join('')}</ul>
      <p class="small gap">Rank correlation with used tokens: 1 is the same order, 0 is no relation. The ranges cover 95% and all overlap, so 30 tasks do not settle the order.</p></section>
      <div class="two"><section class="card"><div class="cardhead"><h2>What the call delivers</h2><span class="small">Claude Haiku 5.5, low effort</span></div><dl class="facts"><div><dt>Cost per task</dt><dd>$0.0006</dd></div><div><dt>Time per task</dt><dd>6 seconds</dd></div><div><dt>Usable answers</dt><dd>60 of 60</dd></div><div><dt>Same step in both runs</dt><dd>130 of 150</dd></div><div><dt>Quotes found word for word</dt><dd>273 of 300</dd></div></dl></section>
      <section class="card"><div class="cardhead"><h2>What this does not show</h2></div><p>Used tokens are a stand-in. The question that counts is which cheapest setting would have passed, and that needs the same task run with several settings.</p><p class="pgap">Until that is measured, the call runs in the background: it is recorded and compared, and the text rules decide. The page “Try it” already shows the route with the call.</p></section></div>
      <section class="card"><div class="cardhead"><h2>When the call may decide</h2></div><table class="stack"><thead><tr><th>Condition</th><th>Now</th><th>Needed</th></tr></thead><tbody>${[
        ['Tasks with a known outcome', '30', '200'],
        ['Tasks run with two or more settings', '0', '40'],
        ['Better than the text rules', 'Not shown', '95% range above zero'],
        ['Critical tasks placed too low', 'Not measured', '0 of 40'],
      ]
        .map(([t, a, b]) => `<tr><td>${t}</td><td data-l="Now"><span>${a}</span></td><td data-l="Needed"><b>${b}</b></td></tr>`)
        .join('')}</tbody></table></section>`,
    };
  }

  // Small C# colouring for the code samples
  U.cs = (s) =>
    esc(s).replace(/(\/\/[^\n]*)|(&quot;.*?&quot;)|\b(using|var|new|await|string|if|else|is|null|foreach|in)\b/g, (m, c, q) =>
      c ? `<i class="cc">${c}</i>` : q ? `<i class="cq">${q}</i>` : `<i class="ck">${m}</i>`,
    );

  U.VIEWS.router = (p) => {
    const tab = Object.hasOwn(TABS, p.tab) ? p.tab : 'try';
    const v = { try: tryIt, criteria, architecture, evidence }[tab](p);
    return {
      title: tab === 'try' ? 'Router' : 'Router: ' + TABS[tab],
      html: v.html,
      wire() {
        const page = $('main');
        page.onclick = page.onchange = null;
        if (v.wire) v.wire();
        if (!page.onclick)
          page.onclick = (e) => {
            const t = e.target.closest('[data-tab]')?.dataset.tab;
            if (t) location.hash = t === 'try' ? '#router' : '#router?tab=' + t;
          };
      },
      leave() {
        $('main').onclick = $('main').onchange = null;
      },
    };
  };
})();
