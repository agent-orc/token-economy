// The Atlas owns its current lineup, display settings, score-only strip and cost units.
// Compare configurations on a single board, preserving the provenance of each row.
import { solvedCost } from '../outcome.js';

export function finderBoards(policy, atlas, dial, prices, routing) {
  const current = new Map(atlas.current.map(key => [atlas.modelIds[key], key]));
  const listings = new Map(prices.models.map(model => [model.modelId, model]));
  const cliByModel = new Map(routing.models.filter(model => model.routingStatus === 'selectable')
    .map(model => [model.canonicalId, model.cliId]));
  const boards = new Map();
  for (const [id, rule] of Object.entries(policy.boards)) {
    const board = atlas.benchmarks[id];
    const creative = dial.creativeBoards.find(entry => entry.bench === id);
    const rows = [];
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
      rows.push({ model, name, vendor, cli: cliByModel.get(model), effort, score, cost,
        restricted: Boolean(atlas.restricted[key] || listings.get(model)?.selectionStatus === 'restricted'),
        ...fact });
    }
    function atlasRow(model, effort, score, price, fact) {
      // Older observations predate row-level evidence classes. Only label known publishers.
      const source = new URL(fact.sourceUrl);
      const path = source.host + source.pathname + '/';
      const legacy = Object.entries(policy.legacySourceClasses).find(([publisher]) => path.startsWith(publisher + '/'));
      add(model, effort, score, price, {
        id: fact.id, url: fact.sourceUrl, date: fact.publishedAt, costSource: fact.costSource,
        evidence: fact.evidenceClass ?? legacy?.[1]
      });
    }
    if (board) {
      board.rows.forEach(([key, effort, score, price], i) =>
        atlasRow(atlas.modelIds[key], effort, score, price, board.evidence[i]));
      board.noCost.forEach(([, score], i) => {
        const fact = board.scoreOnlyEvidence[i];
        atlasRow(fact.modelId, fact.setting, score, null, fact);
      });
    } else {
      for (const rowId of creative?.rows ?? []) {
        const row = dial.rows[rowId];
        add(row.model, row.effort, row.score, null, { id: rowId, url: row.url, date: row.published,
          evidence: row.cls, estimate: row.costKind === 'derived' ? row.cost : null });
      }
    }
    boards.set(id, { ...rule, name: board?.name ?? dial.benchmarks[id]?.name ?? id,
      unit: rule.unit ?? board?.unit, rows });
  }
  return boards;
}

export function selectModels(board, difficulty, access, budget) {
  const best = Math.max(...board.rows.map(row => row.score));
  const bar = !board.rows.length ? null : difficulty.fractionOfBest != null
    ? best * difficulty.fractionOfBest : best - difficulty.pointsFromBest;
  const available = board.rows.filter(row => (access === 'any' || row.vendor === access || row.cli === access)
    && (budget === null || (row.cost !== null && row.cost <= budget)));
  const byPrice = (a, b) => a.cost - b.cost || b.score - a.score || a.id.localeCompare(b.id);
  const priced = available.filter(row => row.cost !== null).sort(byPrice);
  const strongest = available.sort((a, b) => b.score - a.score
    || (a.cost ?? Infinity) - (b.cost ?? Infinity) || a.id.localeCompare(b.id))[0];
  const winner = priced.find(row => !row.restricted && row.score >= bar);
  let reason;
  if (!board.rows.length) reason = 'No current model has a row on this board.';
  else if (!available.length) reason = 'No current model has a qualifying row for these access and budget filters.';
  else if (!priced.length) reason = 'These rows have scores, but no comparable task cost.';
  else if (!winner) reason = 'No generally available priced configuration reaches the quality bar with these filters.';
  return { bar, winner, strongest, cheapest: priced[0], reason };
}

export function acceptedCost(dial, task, row) {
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
