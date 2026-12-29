/* Finder: one click per task, long list, filters that only redraw the rows */
(() => {
  'use strict';
  const { C, T, usd, $, $$, esc, LABS } = U,
    RUNG = ['low', 'medium', 'high', 'xhigh', 'max'];
  const NAMES = { easy: 'Good enough', normal: 'Strong', hard: 'Near the best' };
  const COLS = { score: 'Score', cost: 'Cost', value: 'Points per $', list: 'List price', rel: 'Released' };
  let expanded = null;

  function read(p) {
    const l = (s) => (s || '').split(',').filter(Boolean);
    return {
      task: T.tasks.some((t) => t.id === p.task) ? p.task : 'feature-logic',
      quality: Object.hasOwn(NAMES, p.quality)
        ? p.quality
        : +p.quality >= 40 && +p.quality <= 100
          ? String(+p.quality)
          : 'normal',
      labs: [...l(p.labs), ...(p.lab && p.lab !== 'any' ? [p.lab] : [])].filter((x) => LABS[x]),
      eff: l(p.eff).filter((x) => RUNG.includes(x)),
      also: l(p.also).filter((x) => C.SKILLS.some((s) => s[0] === x)),
      max: Number.isFinite(+p.max) && +p.max > 0 ? +p.max : null,
      find: p.find || '',
      all: p.all === '1',
      restricted: p.restricted === '1',
      sort: Object.hasOwn(COLS, p.sort) ? p.sort : null,
    };
  }
  const write = (s) =>
    U.put('finder', {
      task: s.task,
      quality: s.quality,
      labs: s.labs.join(','),
      eff: s.eff.join(','),
      also: s.also.join(','),
      max: s.max ? +s.max.toPrecision(3) : null,
      find: s.find,
      all: s.all ? 1 : null,
      restricted: s.restricted ? 1 : null,
      sort: s.sort,
    });

  function select(s) {
    const task = T.tasks.find((t) => t.id === s.task),
      id = task.board;
    const priced = C.settings(id).some((r) => r.cost != null);
    const include = (r) =>
      (s.restricted || !r.restricted) &&
      (!s.labs.length || s.labs.includes(r.vendor)) &&
      (!s.eff.length || s.eff.includes(r.effort)) &&
      (!s.max || (r.cost != null && r.cost <= s.max)) &&
      U.label(r).concat(' ', r.model.id).toLowerCase().includes(s.find.toLowerCase()) &&
      s.also.every((k) => {
        const places = C.places(C.SKILLS.find((x) => x[0] === k)[2]),
          x = places.of[r.key];
        return x && x.place <= Math.ceil(places.n / 3);
      });
    const { bar, best, winners, matches } = C.ranking(id, s.quality, include);
    const picked = new Set(winners.map((r) => r.key));
    const others = matches.filter((r) => !picked.has(r.key)).sort((a, b) => b.score - a.score);
    const fallback = new Map();
    for (const r of others) if (!fallback.has(r.key)) fallback.set(r.key, r);
    const displayed = s.all ? matches : [...winners, ...fallback.values()];
    const settings = matches.length;
    const by = {
      score: (a, b) => b.score - a.score,
      cost: (a, b) => (a.cost ?? 1e9) - (b.cost ?? 1e9),
      value: (a, b) => (b.cost ? b.score / b.cost : 0) - (a.cost ? a.score / a.cost : 0),
      list: (a, b) => (a.model.out ?? 1e9) - (b.model.out ?? 1e9),
      rel: (a, b) => (b.model.rel || '').localeCompare(a.model.rel || ''),
    };
    const reaches = (r) => !r.restricted && r.score >= bar;
    const yes = s.all ? displayed.filter(reaches).sort(priced ? by.cost : by.score) : winners;
    const no = displayed.filter((r) => !reaches(r)).sort(by[s.sort] || by.score);
    if (s.sort) yes.sort(by[s.sort]);
    return { task, id, b: T.boards[id], bar, best, priced, yes, no, settings };
  }

  function rows(R, s) {
    const { b, id } = R,
      all = C.settings(id),
      hi = Math.max(...all.map((r) => r.score)),
      lo = Math.min(0, ...all.map((r) => r.score)),
      costs = C.rows(id)
        .filter((r) => Number.isFinite(r.cost) && r.cost > 0)
        .map((r) => Math.log10(r.cost)),
      c0 = Math.min(...costs),
      c1 = Math.max(...costs);
    const line = (r, i, ok) => {
      const code = U.code([r.key, r.effort]),
        isExpanded = expanded === code;
      return `<tr class="fr${ok ? '' : ' below'}${ok && !i && !s.sort ? ' top1' : ''}" data-row="${esc(code)}"><td class="m"><button type="button" class="rowb" aria-expanded="${isExpanded}">${U.icon(r.key, 30)}<span><b>${esc(r.model.name)}</b><small>${esc(r.effort)}${r.model.restricted ? ' · restricted' : ''}</small></span></button></td>
    <td data-l="Score"><div class="cell"><b>${C.score(b, r.score)}</b><span class="mbar"><i style="width:${((r.score - lo) / (hi - lo || 1)) * 100}%"></i><u style="left:${((R.bar - lo) / (hi - lo || 1)) * 100}%"></u></span></div></td>
    <td data-l="Cost"><div class="cell"><b>${r.cost == null ? '–' : usd(r.cost)}</b>${r.cost == null ? `<span class="small">${b.cost === 'perAttempt' && r.score === 0 ? 'not available' : 'not published'}</span>` : `<span class="mbar c"><i style="width:${Math.max(4, ((Math.log10(r.cost || Number.MIN_VALUE) - c0) / (c1 - c0 || 1)) * 100)}%"></i></span>`}</div></td>
    <td class="r" data-l="Points per $">${r.cost ? (r.score / r.cost).toFixed(r.score / r.cost < 100 ? 1 : 0) : '–'}</td><td class="r" data-l="List in / out">${r.model.inp == null ? '–' : usd(r.model.inp) + ' / ' + usd(r.model.out)}</td><td class="r" data-l="Released">${r.model.rel ? C.day(r.model.rel).replace(/ 20/, " '") : '–'}</td><td class="skc" data-l="Rank by kind of work"><div class="skills">${U.skills(r.key)}</div></td><td class="r pinc">${U.pinBtn(code)}</td></tr>${isExpanded ? more(r, R) : ''}`;
    };
    return (
      R.yes.map((r, i) => line(r, i, true)).join('') +
        (R.no.length
          ? `<tr class="split"><td colspan="8">${R.no.length} outside the target of ${C.score(b, R.bar)}</td></tr>` +
            R.no.map((r, i) => line(r, i, false)).join('')
          : '') ||
      `<tr><td colspan="8"><p class="empty">Nothing matches. Lower the target or remove a filter.</p></td></tr>`
    );
  }
  function more(r, R) {
    const l = C.settings(R.id)
        .filter((x) => x.key === r.key)
        .sort((a, b) => C.effortPos(a.effort) - C.effortPos(b.effort)),
      code = U.code([r.key, r.effort]),
      best = R.yes[0];
    return `<tr class="more"><td colspan="8"><div class="moreb"><div><h3>${esc(r.model.name)} by effort</h3><table class="mini"><tbody>${l.map((x) => `<tr class="${x.effort === r.effort ? 'on' : ''}"><td>${esc(x.effort)}</td><td class="r">${C.score(R.b, x.score)}</td><td class="r">${x.cost == null ? '–' : usd(x.cost)}</td><td><span class="pill ${x.score >= R.bar ? 'ok' : ''}">${x.score >= R.bar ? 'reaches the target' : (R.bar - x.score).toFixed(1) + ' below'}</span></td></tr>`).join('')}</tbody></table></div><div><h3>Rank by kind of work</h3><div class="skills wide">${U.skills(r.key, true)}</div><div class="btns"><a class="btn" href="#model?id=${encodeURIComponent(r.model.id)}">Open model</a><a class="btn" href="#explore?${U.q({ x: R.priced ? 'c:' + R.id : 'rel', y: 's:' + R.id, z: 'eff', sel: r.key + ':' + r.effort })}">See in 3D</a>${best && best !== r && best.cost != null && r.cost != null ? `<a class="btn" href="#compare?${U.q({ board: R.id, a: U.code([best.key, best.effort]), b: code })}">Compare with the cheapest</a>` : ''}</div></div></div></td></tr>`;
  }

  U.VIEWS.finder = (p) => {
    const s = read(p);
    expanded = null;
    return {
      title: 'Finder',
      html: `<div class="exhead"><div><h1>Finder</h1><p class="lead">Choose your work. The list starts with the cheapest model that is good enough.</p></div>${U.fresh}</div>
  <div class="chips" id="tasks" role="group" aria-label="Task">${T.tasks.map((t) => U.chip('data-task', t.id, esc(t.label), t.id === s.task, t.reason)).join('')}</div>
  <button type="button" class="btn ftog" id="ftog" aria-expanded="false" aria-controls="filters">Filters and quality target</button>
  <div class="fgrid"><aside class="card fside" id="filters">
    <div><label for="fq">Find <kbd>/</kbd></label><input id="fq" type="search" value="${esc(s.find)}" placeholder="Model or effort"></div>
    <div><label for="target">Quality target <output id="tout"></output></label><input type="range" id="target" min="40" max="100" step="1"><div class="chips">${Object.entries(
      NAMES,
    )
      .map(([k, t]) => U.chip('data-q', k, t, s.quality === k))
      .join('')}</div></div>
    <div id="maxbox"><label for="max">Highest cost <output id="mout"></output></label><input type="range" id="max" min="0" max="1000"></div>
    <div><span class="lab">Labs</span><div class="chips">${Object.keys(T.vendors)
      .map((v) => U.chip('data-lab', v, U.mark(v) + esc(LABS[v]), s.labs.includes(v)))
      .join('')}</div></div>
    <div><span class="lab">Effort</span><div class="chips">${RUNG.map((e) => U.chip('data-eff', e, e, s.eff.includes(e))).join('')}</div></div>
    <div><span class="lab">Also in the top third for</span><div class="chips">${C.SKILLS.map(([k, t]) => U.chip('data-also', k, t, s.also.includes(k))).join('')}</div></div>
    <div><span class="lab">List</span><div class="chips">${U.chip('data-flag', 'all', 'Every effort level', s.all)}${U.chip('data-flag', 'restricted', 'Restricted models', s.restricted, 'Models you can only use with a special agreement')}</div></div>
    <button type="button" class="btn" id="reset">Reset filters</button></aside>
  <section class="card flist" id="hits"><div id="fhead"></div><table class="stack ftable"><thead><tr><th>Setting</th>${Object.entries(
    COLS,
  )
    .map(
      ([k, t]) =>
        `<th class="${k === 'score' || k === 'cost' ? '' : 'r'}"><button type="button" class="sortb" data-sort="${k}">${t}</button></th>`,
    )
    .join(
      '',
    )}<th>Rank <span class="skh">${C.SKILLS.map((x) => `<i title="${esc(x[1])}">${{ reasoning: 'Logic', computer: 'PC', knowledge: 'Work', vision: 'See', extract: 'Data' }[x[0]] || x[1]}</i>`).join('')}</span></th><th></th></tr></thead><tbody id="fbody"></tbody></table><p class="small gap" id="gap"></p></section></div>`,
      wire() {
        let R;
        const flip = (l, v) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
        const draw = () => {
          R = select(s);
          write(s);
          const { b, bar, best, yes } = R,
            top = yes[0],
            pct = (bar / best) * 100;
          $('#fbody').innerHTML = rows(R, s);
          const measured = new Set(C.settings(R.id).map((r) => r.key)),
            missing = Object.entries(T.models)
              .filter(
                ([k, m]) =>
                  m.life === 'current' &&
                  !m.restricted &&
                  m.scored &&
                  !measured.has(k) &&
                  (!s.labs.length || s.labs.includes(m.vendor)),
              )
              .sort((a, b) => (b[1].rel || '').localeCompare(a[1].rel || ''));
          $('#gap').innerHTML = missing.length
            ? `<b>Not measured on this benchmark:</b> ${missing.map(([, m]) => `<a href="#model?id=${encodeURIComponent(m.id)}">${esc(m.name)}</a>`).join(', ')}`
            : '';
          const c = C.settings(R.id)
              .filter((r) => r.cost > 0)
              .map((r) => Math.log10(r.cost)),
            c0 = Math.min(...c),
            c1 = Math.max(...c);
          $('#fhead').innerHTML =
            `<div class="cardhead"><div><h2>${top ? (top.cost != null ? `${esc(U.label(top))}: ${usd(top.cost)} ${C.unitCost(b)}` : `${esc(U.label(top))} leads`) : 'No model reaches this target'}</h2><p class="small">${esc(b.name)} · ${yes.length} of ${yes.length + R.no.length} ${s.all ? 'settings' : 'models'} reach ${C.score(b, bar)}, the best has ${C.score(b, best)}${R.priced ? '' : ' · this board publishes no cost'}</p></div><div class="btns"><a class="btn" href="#explore?${U.q({ x: R.priced ? 'c:' + R.id : 'rel', y: 's:' + R.id, z: 'eff', labs: s.labs.join(','), sel: top && top.key + ':' + top.effort })}">See in 3D</a><button type="button" class="btn" id="csv">CSV</button></div></div>`;
          $('#target').value = pct;
          $('#tout').textContent = `${C.score(b, bar)}, ${pct.toFixed(0)}% of the best`;
          $('#maxbox').classList.toggle('off', !R.priced);
          $('#max').disabled = !R.priced;
          $('#max').value = s.max ? ((Math.log10(s.max) - c0) / (c1 - c0 || 1)) * 1000 : 1000;
          $('#mout').textContent = !R.priced ? 'no cost published' : s.max ? usd(s.max) : 'no limit';
          const on = (a, f) =>
            $$(`[data-${a}]`, U.main).forEach((n) => n.setAttribute('aria-pressed', f(n.dataset[a])));
          on('task', (v) => v === s.task);
          on('q', (v) => v === s.quality);
          on('lab', (v) => s.labs.includes(v));
          on('eff', (v) => s.eff.includes(v));
          on('also', (v) => s.also.includes(v));
          on('flag', (v) => s[v]);
          $$('[data-sort]').forEach((n) =>
            n.classList.toggle('on', (s.sort || (R.priced ? 'cost' : 'score')) === n.dataset.sort),
          );
          $('#csv').onclick = () =>
            U.save(
              `finder-${s.task}.csv`,
              U.csv([
                [
                  'model',
                  'effort',
                  'score',
                  'cost_usd',
                  'reaches_target',
                  'input_usd_per_m',
                  'output_usd_per_m',
                  'released',
                ],
                ...[...R.yes, ...R.no].map((r) => [
                  r.model.id,
                  r.effort,
                  r.score,
                  r.cost,
                  !r.restricted && r.score >= bar,
                  r.model.inp,
                  r.model.out,
                  r.model.rel,
                ]),
              ]),
              'text/csv',
            );
        };
        $('#ftog').onclick = e => {
          e.currentTarget.setAttribute('aria-expanded', $('#filters').classList.toggle('open'));
        };
        $('#tasks').onclick = (e) => {
          const v = e.target.closest('[data-task]')?.dataset.task;
          if (v) {
            s.task = v;
            s.max = null;
            expanded = null;
            draw();
          }
        };
        $('#fq').oninput = (e) => {
          s.find = e.target.value.trim();
          draw();
        };
        $('#target').oninput = (e) => {
          s.quality = e.target.value;
          draw();
        };
        $('#max').oninput = (e) => {
          const c = C.settings(R.id)
              .filter((r) => r.cost > 0)
              .map((r) => Math.log10(r.cost)),
            c0 = Math.min(...c),
            c1 = Math.max(...c),
            v = +e.target.value;
          s.max = v >= 1000 ? null : 10 ** (c0 + ((c1 - c0) * v) / 1000) * 1.0001;
          draw();
        };
        $('#filters').onclick = (e) => {
          const d = e.target.closest('.chip')?.dataset;
          if (!d) return;
          if (d.q) s.quality = d.q;
          if (d.lab) s.labs = flip(s.labs, d.lab);
          if (d.eff) s.eff = flip(s.eff, d.eff);
          if (d.also) s.also = flip(s.also, d.also);
          if (d.flag) s[d.flag] = !s[d.flag];
          draw();
        };
        $('#reset').onclick = () => {
          Object.assign(s, read({ task: s.task }));
          $('#fq').value = '';
          expanded = null;
          draw();
        };
        $('.ftable').onclick = (e) => {
          const k = e.target.closest('[data-sort]')?.dataset.sort;
          if (k) {
            s.sort = s.sort === k ? null : k;
            return draw();
          }
          if (e.target.closest('a,[data-pin]')) return;
          const r = e.target.closest('[data-row]')?.dataset.row;
          if (r) {
            expanded = expanded === r ? null : r;
            draw();
            $(`[data-row="${CSS.escape(r)}"] .rowb`)?.focus({ preventScroll: true });
          }
        };
        draw();
      },
    };
  };
})();
