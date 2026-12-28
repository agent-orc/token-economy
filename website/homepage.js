import { labIcon } from './lab-icon.js';
import { loadOutcomePolicy, outcomeBasis, resultPoints } from './outcome.js';

(() => {
  // Retain bookmarks to sections that now live in the detailed library guide.
  const moved = new Set(['human-friendly-language', 'why', 'cost-api', 'pricing-history',
    'suggest', 'matrix-results', 'model-recommendation', 'code-review', 'usage',
    'worked-cost-example', 'benchmarks', 'benchmark-teaser', 'family']);
  function followMovedSection() {
    if (!moved.has(location.hash.slice(1))) return false;
    location.replace('library.html' + location.hash);
    return true;
  }
  if (followMovedSection()) return;
  window.addEventListener('hashchange', followMovedSection);

  const get = id => document.getElementById(id);
  const date = pageDates.format;

  async function load(name) {
    const response = await fetch('data/' + name + '.json');
    if (!response.ok) throw new Error(name + ' unavailable');
    return response.json();
  }

  function showBenchmarks([data, policy]) {
    // Expand the shared source URLs into the Atlas chart's per-row format.
    for (const board of Object.values(data.benchmarks)) {
      board.evidence = board.evidence.map(index => ({ sourceUrl: board.sources[index] }));
    }
    const { benchmarkPoints, compare, drawChart, glyph, esc, money } = window.createFrontierChart(data);
    const work = { tb41: 'Terminal work', arc2: 'Abstract reasoning', xpro: 'Document extraction' };
    const boards = Object.entries(work).map(([id, label]) => {
      const benchmark = data.benchmarks[id];
      // The landing page compares measurements with a published cost.
      const basis = outcomeBasis(benchmark, policy.boards[id]);
      const rows = benchmarkPoints(id).filter(p => !p.restricted);
      const points = resultPoints(rows, basis);
      const unsolved = rows.filter(p => p.score === 0);
      const comparison = compare(points, benchmark.elo);
      return { id, label, benchmark, basis, points, unsolved, pick: comparison?.cheap, best: comparison?.best };
    }).filter(board => board.pick);
    if (!boards.length) throw new Error('No comparable benchmarks');

    const selector = get('board');
    const plot = get('plot');
    const tip = get('tip');
    const amount = point => money(point.cost) + ' / solved task';
    const source = (p, label) => '<a href="' + esc(p.source) + '">' + esc(label) + '</a>';
    let board = boards[0];
    let tableVisible = false;

    selector.replaceChildren(...boards.map(b => new Option(b.benchmark.short, b.id)));
    selector.disabled = false;
    get('picks').innerHTML = boards.map(b => {
      const p = b.pick;
      return '<a class="pick" href="' + esc(p.source) + '"><span>' + esc(b.label) + '</span><strong>'
        + labIcon(p.v, p.name) + esc(p.name) + '</strong><small>' + esc(p.effort) + ' · ' + esc(amount(p)) + ' · ' + p.score + ' ' + esc(b.benchmark.unit) + '</small></a>';
    }).join('');

    function detail(point) {
      tip.hidden = !point;
      if (point) tip.textContent = point.name + ' · ' + point.effort + ' · ' + point.score + ' '
        + board.benchmark.unit + ' · ' + amount(point);
    }
    function draw() {
      if (tableVisible) return;
      drawChart(plot, board.points, {
        interactive: true, pointRole: 'link', height: 263, maxLabels: 4, labelFirst: [board.pick, board.best], ring: board.pick,
        xLabel: 'USD per solved task', yLabel: board.benchmark.yLabel,
        aria: board.benchmark.name + ', measured cost against score. Activate a point for its source.',
        onHover: p => { if (p) detail(p); }, onPick: p => location.assign(p.source)
      });
    }
    function selectBoard() {
      board = boards.find(b => b.id === selector.value);
      const b = board.benchmark;
      const task = { tb41: 'feature-logic', arc2: 'reasoning', xpro: 'classification-extraction' }[board.id];
      get('finder-link').href = 'finder/?' + new URLSearchParams({ task });
      detail(null);
      plot.replaceChildren();
      const vendors = Object.keys(data.vendors).filter(v => board.points.some(p => p.v === v));
      get('legend').innerHTML = vendors.map(v => '<span>' + glyph(v) + esc(data.vendors[v][0]) + '</span>').join('')
        + '<span><i class="line-key"></i>Frontier</span><span><i class="ring-key"></i>Cheapest sufficient</span>';
      const best = board.pick;
      get('mobile-pick').innerHTML = 'Cheapest at the <a href="#method">90% cutoff</a> · '
        + labIcon(best.v, best.name) + source(best, best.name + ' · ' + best.effort + ' · ' + amount(best));
      get('benchmark-source').href = b.url;
      get('benchmark-source').textContent = b.short + ' · ' + date(b.date);
      get('method').querySelector('.basis').textContent = board.basis.note;
      const rows = [...board.points].sort((a, b) => a.cost - b.cost || b.score - a.score);
      get('table-view').innerHTML = '<table class="te-table"><caption>' + esc(b.short)
        + ' · measured costs</caption><thead><tr><th>Model / setting</th><th>' + esc(b.yLabel)
        + '</th><th>USD / solved task</th></tr></thead><tbody>'
        + rows.map(p => '<tr><th scope="row">' + labIcon(p.v, p.name) + source(p, p.name + ' · ' + p.effort)
          + '</th><td>' + source(p, p.score) + '</td><td>' + source(p, money(p.cost)) + '</td></tr>').join('')
        + board.unsolved.map(p => '<tr><th scope="row">' + labIcon(p.v, p.name) + source(p, p.name + ' · ' + p.effort)
          + '</th><td>0%</td><td>No solved tasks</td></tr>').join('') + '</tbody></table>';
      draw();
    }
    function view(table) {
      tableVisible = table;
      detail(null);
      get('chart-view').hidden = table;
      get('table-view').hidden = !table;
      get('show-chart').setAttribute('aria-pressed', String(!table));
      get('show-table').setAttribute('aria-pressed', String(table));
      draw();
    }
    selector.addEventListener('change', selectBoard);
    get('show-chart').addEventListener('click', () => view(false));
    get('show-table').addEventListener('click', () => view(true));
    get('chart-view').addEventListener('pointerleave', () => detail(null));
    plot.addEventListener('focusout', () => detail(null));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') detail(null); });
    selectBoard();
    new ResizeObserver(draw).observe(plot);
  }

  function priceEvents(data) {
    const events = [{ day: data.asOfUtc.slice(0, 10), title: 'Model catalogue prices verified', url: 'price-history/' }];
    pageDates.showFreshness(data.asOfUtc);
    const rateFields = ['inputPerMTok', 'outputPerMTok', 'cacheReadPerMTok', 'cacheWritePerMTok',
      'cacheWriteSupported', 'cacheWriteOneHourPerMTok', 'cacheWriteTwelveHourPerMTok', 'promptSizeTiers'];
    const days = new Map();
    for (const model of data.models) {
      model.history.slice(1).forEach((period, i) => {
        if (!rateFields.some(k => JSON.stringify(period[k]) !== JSON.stringify(model.history[i][k]))) return;
        const day = period.validFrom.slice(0, 10);
        if (!days.has(day)) days.set(day, []);
        days.get(day).push(model);
      });
    }
    for (const [day, models] of days) {
      const single = models.length === 1;
      events.push({ day, model: single ? models[0] : null, title: single ? models[0].displayName + ' price schedule changed'
        : 'Price schedules changed for ' + models.length + ' models',
        url: 'price-history/' + (single ? '#price-' + models[0].modelId : '') });
    }
    return events;
  }

  // One generated projection of price-history, routing-policy and effort-dial keeps the homepage JSON small.
  const updates = load('homepage-updates');

  async function showChanges() {
    const results = await Promise.allSettled([
      updates.then(u => priceEvents(u.priceHistory)),
      updates.then(({ routingPolicy: p }) => [{ day: p.evidenceAsOfDate, title: 'Routing policy revised', url: 'routing-policy/' }])
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const events = results.flatMap(r => r.status === 'fulfilled' ? r.value : [])
      .filter(event => event.day <= today).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 5);
    const items = events.map(event => {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = event.url;
      const time = document.createElement('time');
      time.dateTime = event.day;
      time.textContent = date(event.day);
      const title = document.createElement('strong');
      title.textContent = event.title;
      if (event.model) title.insertAdjacentHTML('afterbegin', labIcon(event.model.vendor, event.model.displayName));
      const arrow = document.createElement('span');
      arrow.textContent = '→';
      arrow.setAttribute('aria-hidden', 'true');
      link.append(time, title, arrow);
      li.append(link);
      return li;
    });
    get('changes').replaceChildren(...items);
    if (results.some(r => r.status === 'rejected')) {
      const message = document.createElement('li');
      message.textContent = 'Some change records could not be loaded.';
      get('changes').append(message);
    }
  }

  function revealMethod() {
    if (location.hash === '#method') get('method').open = true;
  }
  revealMethod();
  window.addEventListener('hashchange', revealMethod);
  const chart = Promise.all([load('homepage-benchmarks'), loadOutcomePolicy()]).then(showBenchmarks).catch(() => {
    get('plot').textContent = 'Benchmark data could not be loaded.';
    get('picks').textContent = 'Benchmark picks unavailable.';
    get('show-chart').disabled = get('show-table').disabled = true;
  });
  const fleet = updates.then(({ effortDial: dial }) => {
    const ladder = dial.classes.find(c => c.id === 'feature-logic').ladders.claude;
    const position = dial.positions.default;
    const pick = ladder.picks.find(p => p.from <= position && position <= p.to);
    const rung = ladder.rungs.find(r => r.id === pick.rung);
    const { low, high, unit } = rung.cost;
    const range = unit === 'acceptedCard' && low != null && high != null
      ? '$' + low.toFixed(2) + (low === high ? '' : '–$' + high.toFixed(2)) : 'Unknown';
    const a = document.createElement('a');
    a.href = 'cost-frontier/#mix';
    const model = dial.models[rung.model];
    a.textContent = range + ' / accepted task · ' + model.name + ' ' + rung.effort;
    a.insertAdjacentHTML('afterbegin', labIcon(model.lab, model.name));
    get('fleet-pick').append('Fleet estimate · standard feature work (F) ', a);
  }).catch(() => { get('fleet-pick').textContent = 'Fleet estimate unavailable.'; });
  Promise.allSettled([chart, fleet, showChanges()]).then(() => {
    document.querySelector('.workbench').removeAttribute('data-pending-content');
    document.dispatchEvent(new CustomEvent('site:content-ready'));
  });
})();
