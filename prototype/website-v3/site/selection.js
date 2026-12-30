/* finder/selection.mjs and outcome.js as one classic script */
(() => {
'use strict';
function solvedCost(cost, score, pages) {
  return Number.isFinite(cost) && cost >= 0 && score > 0 && score <= 100 ? cost * (pages ?? 1) / (score / 100) : null;
}
// The Atlas owns its current lineup, display settings, score-only strip and cost units.
// Compare configurations on a single board, preserving the provenance of each row.

// A successor replaces a predecessor's priced rows only where its best row on the board scores at
// least as high, as on the Atlas boards (succeeded_on_board in scripts/generate-website-data.py).
// Score-only rows stay as same-version context.
function withoutSucceeded(rows, atlas, scoreOnly) {
  const keys = new Map(Object.entries(atlas.modelIds).map(([key, model]) => [model, key]));
  const best = new Map();
  for (const row of rows) best.set(row.model, Math.max(best.get(row.model) ?? -Infinity, row.score));
  return rows.filter(row => {
    const successor = atlas.modelIds[atlas.boardSuccessors?.[keys.get(row.model)]];
    return !successor || scoreOnly.has(row) || !best.has(successor) || best.get(successor) < best.get(row.model);
  });
}

function finderBoards(policy, atlas, dial, prices, routing) {
  // The Atlas lists every current-catalogue model; `atlas.current` omits predecessors with a successor.
  const current = new Map(Object.keys(atlas.models).map(key => [atlas.modelIds[key], key]));
  const listings = new Map(prices.models.map(model => [model.modelId, model]));
  const cliByModel = new Map(routing.models.filter(model => model.routingStatus === 'selectable')
    .map(model => [model.canonicalId, model.cliId]));
  const boards = new Map();
  for (const [id, rule] of Object.entries(policy.boards)) {
    const board = atlas.benchmarks[id];
    const creative = dial.creativeBoards.find(entry => entry.bench === id);
    const rows = [];
    const scoreOnly = new Set();
    function add(model, effort, score, price, fact) {
      const key = current.get(model);
      if (!key || !Number.isFinite(score)) return;
      const [name, vendor] = atlas.models[key];
      let cost = null;
      if (Number.isFinite(price) && price >= 0) {
        if (rule.cost === 'publishedTask') cost = price;
        if (rule.cost === 'perAttempt' && score > 0)
          cost = solvedCost(price, score, rule.pagesPerAttempt);
      }
      const row = { model, name, vendor, cli: listings.get(model)?.testOnly ? undefined : cliByModel.get(model),
        testOnly: Boolean(listings.get(model)?.testOnly), effort, score, cost,
        restricted: Boolean(atlas.restricted[key] || listings.get(model)?.selectionStatus === 'restricted'),
        ...fact };
      rows.push(row);
      return row;
    }
    function atlasRow(model, effort, score, price, fact) {
      // Older observations predate row-level evidence classes. Only label known publishers.
      const source = new URL(fact.sourceUrl);
      const path = source.host + source.pathname + '/';
      const legacy = Object.entries(policy.legacySourceClasses).find(([publisher]) => path.startsWith(publisher + '/'));
      return add(model, effort, score, price, {
        id: fact.id, url: fact.sourceUrl, date: fact.publishedAt, costSource: fact.costSource,
        evidence: fact.evidenceClass ?? legacy?.[1]
      });
    }
    if (board) {
      board.rows.forEach(([key, effort, score, price], i) =>
        atlasRow(atlas.modelIds[key], effort, score, price, board.evidence[i]));
      board.noCost.forEach(([, score], i) => {
        const fact = board.scoreOnlyEvidence[i];
        const row = atlasRow(fact.modelId, fact.setting, score, null, fact);
        if (row) scoreOnly.add(row);
      });
    } else {
      for (const rowId of creative?.rows ?? []) {
        const row = dial.rows[rowId];
        add(row.model, row.effort, row.score, null, { id: rowId, url: row.url, date: row.published,
          evidence: row.cls, estimate: row.costKind === 'derived' ? row.cost : null });
      }
    }
    // A score without a price still counts as a measurement. Filters only change eligibility.
    const measured = new Set(rows.map(row => row.model));
    const unmeasured = atlas.current.filter(key => !measured.has(atlas.modelIds[key]))
      .map(key => atlas.models[key][0]).sort();
    boards.set(id, { ...rule, unmeasured, name: board?.name ?? dial.benchmarks[id]?.name ?? id,
      unit: rule.unit ?? board?.unit, rows: withoutSucceeded(rows, atlas, scoreOnly) });
  }
  return boards;
}

function selectModels(board, difficulty, access, budget) {
  const best = Math.max(...board.rows.map(row => row.score));
  const bar = !board.rows.length ? null : difficulty.fractionOfBest != null
    ? best * difficulty.fractionOfBest : best - difficulty.pointsFromBest;
  const scoped = board.rows.filter(row => access === 'any' || row.vendor === access || row.cli === access);
  const compareId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  const byPrice = (a, b) => a.cost - b.cost || b.score - a.score || compareId(a, b);
  const byScore = (a, b) => b.score - a.score || (a.cost ?? Infinity) - (b.cost ?? Infinity)
    || compareId(a, b);
  function unique(rows) {
    const seen = new Set();
    return rows.filter(row => !seen.has(row.model) && seen.add(row.model));
  }
  const eligible = scoped.filter(row => !row.restricted && row.score >= bar);
  const priced = unique(eligible.filter(row => row.cost != null && (budget == null || row.cost <= budget)).sort(byPrice));
  const unpriced = unique(eligible.filter(row => row.cost == null && !priced.some(p => p.model === row.model)).sort(byScore));
  const top = priced.slice(0, 3);
  const scoreOnly = unpriced.slice(0, 3);
  const remaining = scoped.filter(row => !top.includes(row) && !scoreOnly.includes(row)).sort(byScore);
  const closest = remaining.find(r => !r.restricted && r.cost != null && r.score < bar && (budget == null || r.cost <= budget));
  let reason;
  if (!board.rows.length) reason = 'No current model has a row on this board.';
  else if (!scoped.length) reason = 'No results for this access filter.';
  else if (!eligible.length) reason = 'No unrestricted model reaches this target.';
  else if (!priced.length) reason = eligible.some(r => r.cost != null)
    ? 'All qualifying prices exceed your limit.' : 'Comparable task costs are missing.';
  return { bar, best, priced, top, scoreOnly, unpriced, remaining, scoped, closest, reason, winner: top[0] };
}

function acceptedCost(dial, task, row) {
  const work = dial.classes.find(item => item.id === task);
  const rung = Object.values(work?.ladders ?? {}).flatMap(ladder => ladder.rungs)
    .find(rung => rung.model === row.model && rung.effort === row.effort
      && rung.cost.unit === 'acceptedCard' && rung.cost.low != null && rung.cost.high != null);
  if (rung) return { low: rung.cost.low, high: rung.cost.high, label: 'Dial estimate / accepted task', url: dial.docs.dial };
  const cohort = dial.fleet.rows.find(item => item.model === row.model && item.effort === row.effort);
  if (cohort) return { low: cohort.usdPerAccepted, high: cohort.usdPerAccepted,
    label: 'Fleet median / accepted coding task', url: dial.fleet.record };
  return null;
}

window.SELECT = { finderBoards, selectModels, solvedCost };
})();
