/* Calculation core. The finder, the 3D space and all other views use the same rules. */
(() => {
  'use strict';
  const { finderBoards, selectModels, solvedCost } = window.SELECT;
  const T = window.TE,
    RUNGS = ['none', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'persistent'];
  // Offered by Codex, but no board has measured it (checked against the data of 22 Dec 2026).
  const UNMEASURED = { 'sol-6.2': ['ultra'], 'astra-6.2': ['ultra'], 'astra-6.3': ['ultra'] };
  const byId = Object.fromEntries(Object.entries(T.models).map(([k, m]) => [m.id, k]));
  const rank = (e) => {
    const i = RUNGS.indexOf(e);
    return i < 0 ? 0 : i;
  };
  // Position on the effort axis. Boards name effort differently: "rung 3", "Codex medium". Without a level: 0, "not stated".
  const effortPos = (e) => {
    const r = /^rung (\d)$/.exec(e);
    if (r) return +r[1];
    const w = e.split(' ').pop();
    return w === 'minimal' ? 1 : w === 'persistent' ? 6 : rank(w);
  };
  const EFFORT_TICKS = ['not stated', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'];

  // Resolve the shared finder policy before applying vendor filters.
  const benchmarks = Object.fromEntries(Object.entries(T.boards).filter(([, b]) => b.rows));
  const listings = Object.values(T.models).map((model) => ({
    modelId: model.id,
    testOnly: model.test,
    selectionStatus: model.restricted ? 'restricted' : undefined,
  }));
  const models = Object.fromEntries(
    Object.keys(T.atlas.modelIds).map((key) => {
      const { name, vendor } = T.models[key];
      return [key, [name, vendor]];
    }),
  );
  const boards = finderBoards(
    { boards: T.rules, legacySourceClasses: T.legacySourceClasses },
    { ...T.atlas, benchmarks, models },
    { ...T.creative, benchmarks: T.boards },
    { models: listings },
    { models: [] },
  );
  function displaySetting(row) {
    const key = byId[row.model];
    return { ...row, key, model: T.models[key] };
  }
  const configurations = new Map([...boards].map(([id, board]) => [id, board.rows.map(displaySetting)]));
  const settings = (id) => configurations.get(id);

  // Keep historical efforts in Explore and Compare. Only Finder replaces predecessors.
  const ALL = Object.create(null);
  for (const [id, b] of Object.entries(T.boards)) {
    ALL[id] = b.rows
      ? b.rows.map(([key, effort, score, price]) => ({
          board: id,
          key,
          effort,
          score,
          price,
          model: T.models[key],
          cost: b.cost === 'perAttempt' ? solvedCost(price, score, b.pages) : (price ?? null),
        }))
      : settings(id);
  }
  const PRICED = Object.fromEntries(
    Object.entries(ALL).map(([k, l]) => [k, l.filter((r) => r.cost != null)]),
  );
  const scores = (id) => ALL[id],
    rows = (id) => PRICED[id];
  const row = (id, key, effort) => rows(id).find((r) => r.key === key && r.effort === effort) || null;
  const ladder = (id, key) =>
    rows(id)
      .filter((r) => r.key === key)
      .sort((a, b) => effortPos(a.effort) - effortPos(b.effort));
  const LADDER_ALL = {};
  const efforts = (key) =>
    (LADDER_ALL[key] ||= (() => {
      const s = new Set(
        Object.keys(T.boards).flatMap((b) =>
          scores(b)
            .filter((r) => r.key === key)
            .map((r) => r.effort),
        ),
      );
      for (const e of UNMEASURED[key] || []) s.add(e);
      return [...s].sort((a, b) => effortPos(a) - effortPos(b) || a.localeCompare(b));
    })());
  // Exact setting or the nearest measured one, always labelled as such.
  function resolve(id, key, effort) {
    const hit = row(id, key, effort);
    if (hit) return { ...hit, asked: effort, exact: true };
    const l = ladder(id, key);
    if (!l.length) return null;
    const near = l.reduce((a, b) =>
      Math.abs(effortPos(b.effort) - effortPos(effort)) < Math.abs(effortPos(a.effort) - effortPos(effort))
        ? b
        : a,
    );
    return { ...near, asked: effort, exact: false };
  }
  const open = (r) => !r.model.restricted;
  function compare(id, a, b, lab = 'any') {
    const A = resolve(id, ...a),
      B = resolve(id, ...b);
    if (!A || !B) return { status: 'not_measured', a: A, b: B };
    const [cheap, dear] = A.cost <= B.cost ? [A, B] : [B, A],
      gain = dear.score - cheap.score,
      extra = dear.cost - cheap.cost;
    const goal = Math.max(A.score, B.score);
    const alt =
      rows(id)
        .filter((r) => open(r) && r.score >= goal && (lab === 'any' || r.model.vendor === lab))
        .sort((x, y) => x.cost - y.cost)[0] || null;
    return {
      status: A.exact && B.exact ? 'measured' : 'nearest_measured',
      a: A,
      b: B,
      cheap,
      dear,
      ratio: dear.cost / cheap.cost,
      gain,
      extra,
      perPoint: gain > 0 ? extra / gain : null,
      goal,
      alternative: alt && alt.cost < (A.score === goal ? A.cost : B.cost) ? alt : null,
    };
  }
  const difficulty = (q) => T.difficulties.find((d) => d.id === q) ?? { fractionOfBest: Number(q) / 100 };
  function ranking(id, quality, include = () => true) {
    const matches = [];
    // Preserve the full board for the target. Filters change eligibility, never the best score.
    const scoped = boards.get(id).rows.map((row, i) => {
      const setting = settings(id)[i];
      if (!include(setting)) return { ...row, restricted: true };
      matches.push(setting);
      return row;
    });
    const result = selectModels({ rows: scoped }, difficulty(quality), 'any', null);
    return {
      bar: result.bar,
      best: result.best,
      winners: [...result.priced, ...result.unpriced].map(displaySetting),
      matches,
    };
  }
  const bestOf = (id) => ranking(id, 'normal').best;
  const target = (id, q) => ranking(id, q).bar;
  // Settings for which nothing scores at least as high for less money.
  function frontier(l) {
    let top = -Infinity;
    return [...l]
      .filter((r) => r.cost != null)
      .sort((a, b) => a.cost - b.cost || b.score - a.score)
      .filter((r) => r.score > top && ((top = r.score), true));
  }
  // One board per kind of work. The place of a model is its rank among all models on that board.
  const SKILLS = [
    ['code', 'Code', 'aacode21'],
    ['reasoning', 'Reasoning', 'aa51'],
    ['computer', 'Computer use', 'osw21'],
    ['knowledge', 'Knowledge', 'gdpval'],
    ['vision', 'Vision', 'chart'],
    ['extract', 'Extraction', 'xpro'],
    ['language', 'Chat', 'arena'],
  ];
  const PLACE = Object.create(null);
  const places = (id) =>
    (PLACE[id] ||= (() => {
      const best = {};
      for (const r of scores(id)) if (!best[r.key] || r.score > best[r.key].score) best[r.key] = r;
      const l = Object.values(best).sort((a, b) => b.score - a.score);
      return {
        n: l.length,
        of: Object.fromEntries(
          l.map((r) => [r.key, { place: 1 + l.filter((x) => x.score > r.score).length, row: r }]),
        ),
      };
    })());
  // Price that applied on a day. History rows: from, input, output, cache read, cache write, source, verified.
  function priceAt(key, day) {
    const h = T.models[key].hist.filter((p) => p[0] <= day);
    const p = h.sort((a, b) => (a[0] < b[0] ? 1 : -1))[0];
    return p ? { from: p[0], inp: p[1], out: p[2], read: p[3], write: p[4], url: p[5] } : null;
  }
  const runCost = (p, input, output, share) => {
    const c = input * share;
    if (!p || (c && p.read == null)) return null;
    return ((input - c) * p.inp + c * (p.read || 0) + output * p.out) / 1e6;
  };
  /* Cost of a long session. Apply the same price snapshot to every turn. */
  function session(o, p, [ttl, min]) {
    let ctx = o.initialContext,
      cached = 0,
      sum = 0;
    const out = [],
      turns = o.tasks * o.turnsPerTask;
    const use = (c, k, tail) =>
      c < min || !ttl
        ? (c * p.inp + tail * p.out) / 1e6
        : ((k >= min ? Math.min(c, k) : 0) * p.read +
            (c - (k >= min ? Math.min(c, k) : 0)) * p.write +
            tail * p.out) /
          1e6;
    for (let i = 0; i < turns; i++) {
      const gap = i ? (i % o.turnsPerTask ? o.gapMinutes : o.taskGapMinutes) : 0;
      if (i && gap >= ttl) cached = 0;
      if (i && o.restart && i % o.turnsPerTask === 0) {
        ctx = o.restartContext;
        cached = Math.min(cached, o.sharedPrefixTokens);
      }
      if (o.compactAt && ctx >= o.compactAt) {
        sum += use(ctx, cached, o.compactionOutputTokens);
        ctx = o.compactedContext;
        cached = 0;
      }
      sum += use(ctx, cached, o.outputTokensPerTurn);
      out.push(sum);
      cached = ctx >= min ? ctx : 0;
      ctx += o.toolTokensPerTurn + o.outputTokensPerTurn;
    }
    return out;
  }
  // One price format for every page: cents from 10 cents, four digits below.
  // Smaller amounts keep their first digit, so only zero reads $0. Raw numbers never reach the page.
  const usd = (v) =>
    v == null
      ? 'no price'
      : '$' +
        (v < 0.1
          ? v.toFixed(v > 0 && v < 1e-4 ? Math.ceil(-Math.log10(v)) : 4).replace(/0+$/, '').replace(/\.$/, '')
          : v >= 1000
            ? Math.round(v).toLocaleString('en-US')
            : v.toFixed(2));
  const isPct = (b) => b.unit.startsWith('%');
  const score = (b, v) => (isPct(b) ? v.toFixed(1) + '%' : v >= 100 ? v.toFixed(0) : v.toFixed(1));
  const unitCost = (b) => (b.cost === 'perAttempt' ? 'per solved task' : 'per task');
  const day = (d) =>
    d
      ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : 'not stated';
  window.CORE = {
    T,
    RUNGS,
    UNMEASURED,
    EFFORT_TICKS,
    SKILLS,
    byId,
    rank,
    effortPos,
    rows,
    scores,
    row,
    ladder,
    efforts,
    resolve,
    compare,
    target,
    bestOf,
    settings,
    ranking,
    frontier,
    places,
    priceAt,
    runCost,
    session,
    usd,
    score,
    isPct,
    unitCost,
    day,
  };
})();
