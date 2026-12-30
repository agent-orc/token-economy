/* Routing rules. No DOM and no network. */
(() => {
  'use strict';
  const C = window.CORE,
    { T } = C;
  // Asked of the small model. Points add up to 100.
  const CRITERIA = [
    { id: 'risk', name: 'Risk', ask: 'What happens if the result is wrong?', points: [0, 12, 24, 35], steps: ['Text or display only', 'Local behaviour, easy to undo', 'Stored data, public contract, unclear bug', 'Security, concurrency, data loss'] },
    { id: 'scope', name: 'Scope', ask: 'How large is the change?', points: [0, 8, 14, 20], steps: ['Up to 50 lines in one place', 'Up to 200 lines or two components', 'Up to 500 lines or three subsystems', 'More, or the whole repository'] },
    { id: 'context', name: 'Context', ask: 'What must be read first?', points: [0, 8, 14, 20], steps: ['File and behaviour are named', 'A neighbouring component', 'Several layers or the history', 'A broad codebase or several repositories'] },
    { id: 'uncertainty', name: 'Uncertainty', ask: 'What is still open?', points: [0, 3, 6, 10], steps: ['Mechanical', 'Clear task', 'Specified, with design decisions', 'Unknown cause or open research'] },
    { id: 'checking', name: 'Checking', ask: 'How hard is a wrong result to notice?', points: [0, 5, 10, 15], steps: ['A test shows it at once', 'Tests exist and need extending', 'A person must look', 'It may stay unnoticed'] },
  ];
  const BANDS = [
    { id: 'simple', name: 'Simple', upTo: 20, fraction: 0.6, rule: '60% of the best score' },
    { id: 'standard', name: 'Standard', upTo: 50, fraction: 0.8, rule: '80% of the best score' },
    { id: 'demanding', name: 'Demanding', upTo: 69, fraction: 0.9, rule: '90% of the best score' },
    { id: 'critical', name: 'Critical', upTo: 100, below: 3, rule: 'at most 3 points below the best score' },
  ];
  // A signal sets the lowest allowed band. The model and the text rules can both raise it, neither can lower it.
  const SIGNALS = [
    { id: 'security', name: 'Security', min: 3, find: /\b(security|password|credential|login|permission|access right|encrypt)/i },
    { id: 'concurrency', name: 'Concurrency', min: 3, find: /\b(lease|race condition|concurren|deadlock|at the same time)/i },
    { id: 'data-loss', name: 'Data loss', min: 3, find: /\b(data loss|may be lost|overwrite|destructive)/i },
    { id: 'public-protocol', name: 'Public contract', min: 2, find: /\b(public api|protocol|wire format)/i },
    { id: 'stored-data-migration', name: 'Data migration', min: 2, find: /\bmigrat/i },
    { id: 'unclear-bug', name: 'Cause unknown', min: 1, find: /(do not know why|don't know why|unknown cause|not every time|intermittent|flaky)/i },
  ];
  // Coding work uses the board that measures every effort level. All other work follows the finder.
  const BOARD = { mechanical: 'aacode21', 'feature-logic': 'aacode21', hard: 'aacode21' };
  const work = (id) => T.tasks.find((t) => t.id === id) || T.tasks.find((t) => t.id === 'feature-logic');
  const boardOf = (id) => BOARD[id] || work(id).board;

  const scan = (text) => SIGNALS.filter((s) => s.find.test(text)).map((s) => s.id);

  // Accepts only complete answers: known work, steps 0 to 3, known signals. Marks quotes that are not in the task.
  function parse(raw, text) {
    let a;
    try {
      a = typeof raw === 'string' ? JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) : raw;
    } catch {
      return { error: 'This is not JSON. Paste the whole answer of the model.' };
    }
    if (!T.tasks.some((t) => t.id === a?.work)) return { error: `"${a?.work ?? ''}" is not a known kind of work.` };
    const plain = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(),
      src = plain(text),
      out = { work: a.work, triggers: [], confidence: Math.min(1, Math.max(0, +a.confidence || 0)) };
    for (const c of CRITERIA) {
      const v = a[c.id],
        step = Number(v?.step);
      if (!v || !Number.isInteger(step) || step < 0 || step > 3) return { error: `"${c.name}" needs a step from 0 to 3.` };
      const quote = String(v.quote || 'not stated'),
        stated = quote !== 'not stated';
      out[c.id] = { step, quote, found: stated && src.includes(plain(quote)), stated };
    }
    out.triggers = (Array.isArray(a.triggers) ? a.triggers : []).filter((t) => SIGNALS.some((s) => s.id === t));
    return { value: out };
  }

  function judge(a, text, failed) {
    const parts = CRITERIA.map((c) => ({ id: c.id, name: c.name, step: a[c.id].step, points: c.points[a[c.id].step] })),
      total = parts.reduce((n, p) => n + p.points, 0),
      scored = BANDS.findIndex((b) => total <= b.upTo),
      byRule = scan(text),
      signals = SIGNALS.filter((s) => a.triggers.includes(s.id) || byRule.includes(s.id)).map((s) => ({
        ...s,
        from: a.triggers.includes(s.id) ? (byRule.includes(s.id) ? 'model and text rule' : 'model') : 'text rule',
      }));
    const raised = [];
    let band = scored;
    const floor = Math.max(-1, ...signals.map((s) => s.min));
    if (floor > band) {
      band = floor;
      raised.push(signals.filter((s) => s.min === floor).map((s) => s.name).join(' and ') + ' requires ' + BANDS[floor].name);
    }
    if (a.confidence < 0.5 && band < 3) {
      band++;
      raised.push('The assessment is unsure, one band up');
    }
    if (failed && band < 3) {
      band++;
      raised.push('An earlier attempt failed, one band up');
    }
    return { parts, total, scored, band, signals, raised };
  }

  const LAB_STATE = { ok: 'Free', low: 'Nearly used up', out: 'Used up' };
  // Everything about models is read here, from the catalogue of the given day.
  function pick(workId, band, o) {
    const id = boardOf(workId),
      b = T.boards[id],
      day = o.day || T.asOf,
      all = C.scores(id).filter((r) => r.model.rel && r.model.rel <= day),
      priced = all.some((r) => r.cost != null),
      cost = (r) => (priced ? r.cost : (r.model.out ?? null)),
      usable = all.filter((r) => !r.model.restricted && !r.model.test);
    if (!usable.length) return { id, b, day, priced, list: [], winner: null, bar: null };
    const best = Math.max(...usable.map((r) => r.score)),
      B = BANDS[band],
      bar = B.fraction ? best * B.fraction : best - B.below;
    const list = all.map((r) => {
      const lab = o.labs[r.model.vendor] || 'off',
        c = cost(r);
      const why = r.model.restricted
        ? 'Restricted access'
        : r.model.test
          ? 'Test only'
          : lab === 'off'
            ? 'Lab not allowed'
            : lab === 'out'
              ? 'Quota used up'
              : r.score < bar
                ? (bar - r.score).toFixed(1) + ' below the target'
                : c == null
                  ? 'No cost measured'
                  : null;
      // Nearly used quota counts double, so an equal alternative from another lab wins.
      return { ...r, shown: c, weighed: c == null ? null : c * (lab === 'low' ? 2 : 1), low: lab === 'low', why };
    });
    const ok = list.filter((r) => !r.why).sort((a, z) => a.weighed - z.weighed || z.score - a.score),
      no = list.filter((r) => r.why).sort((a, z) => z.score - a.score);
    return { id, b, day, priced, best, bar, ok, no, list, winner: ok[0] || null };
  }
  function route(a, text, o) {
    const j = judge(a, text, o.failed);
    return { ...j, ...pick(a.work, j.band, o), work: work(a.work) };
  }
  // The same task on every day a model was released. Scores and prices are those of today.
  function history(workId, band, o) {
    const id = boardOf(workId),
      days = [...new Set(C.scores(id).map((r) => r.model.rel).filter(Boolean))].sort(),
      out = [];
    for (const day of days) {
      const w = pick(workId, band, { ...o, day }).winner,
        key = w ? w.key + ':' + w.effort : '';
      if (!w && !out.length) continue;
      if (out.length && out[out.length - 1].key === key) continue;
      out.push({ day, key, w });
    }
    return out;
  }
  window.ROUTE = { CRITERIA, BANDS, SIGNALS, LAB_STATE, boardOf, work, scan, parse, judge, pick, route, history };
})();
