import { outcomeBasis } from '../outcome.js';
import { finderBoards } from '../finder/selection.mjs';

// Resolve saved finder observations in their original board, including models
// that have benchmark evidence but no entry in the tariff catalogue.
export function finderComparison(policy, atlas, dial, prices, routing, boardId, ids) {
  const board = finderBoards(policy, atlas, dial, prices, routing).get(boardId);
  const observations = new Map(board?.rows.map(row => [row.id, row]));
  return {
    board,
    version: dial.benchmarks[boardId]?.version ?? atlas.benchmarks[boardId]?.name,
    date: dial.benchmarks[boardId]?.date ?? atlas.benchmarks[boardId]?.date,
    rows: ids.map(id => ({ id, row: observations.get(id) }))
  };
}

export function joinCatalogue(history, efficiency, matrix, frontier, costPolicy) {
  const policies = new Map(efficiency.rows.map(row => [row.modelId, row]));
  const models = history.models.map(model => {
    const policy = policies.get(model.modelId);
    const rate = model.history.findLast(period => period.validFrom <= history.asOfUtc &&
      (!period.validTo || period.validTo >= history.asOfUtc));
    const status = model.testOnly && model.selectionStatus === 'selectable' ? 'test only' : model.selectionStatus;
    return {
      frontier: model.lifecycleStatus === 'current' && policy?.tier === 'frontier',
      id: model.modelId, name: model.displayName, provider: frontier.vendors[model.vendor]?.[0] ?? model.vendor,
      availability: status === 'fallbackOnly' ? 'fallback only' : status, testOnly: model.testOnly,
      costClass: policy?.costClass === 'unknown' ? null : policy?.costClass,
      effort: policy?.effortLevels.join(', ').toLowerCase() || null,
      input: rate?.inputPerMTok, output: rate?.outputPerMTok, cached: rate?.cacheReadPerMTok ?? rate?.inputPerMTok,
      verified: rate?.verifiedOn, rate, policyDate: policy?.policy?.version,
      pricePage: '../price-history/#price-' + encodeURIComponent(model.modelId), results: new Map()
    };
  });
  const byId = new Map(models.map(row => [row.id, row]));
  const boards = new Map();
  function add(row, board, result) {
    if (!row || result.score == null) return;
    if (!row.results.has(board)) row.results.set(board, []);
    row.results.get(board).push(result);
  }
  for (const [id, board] of Object.entries(frontier.benchmarks)) {
    boards.set(id, { name: board.name, basis: outcomeBasis(board, costPolicy.boards[id]), short: board.short, unit: board.unit, per: board.per, url: board.url });
    board.rows.forEach(([key, setting, score, cost], index) => {
      const evidence = board.evidence[index];
      add(byId.get(frontier.modelIds[key]), id, {
        setting, score, cost: evidence.costSource === 'estimated' ? null : cost, evidence: [evidence]
      });
    });
    board.noCost.forEach(([, score], index) => {
      const evidence = board.scoreOnlyEvidence[index];
      add(byId.get(evidence.modelId), id, { setting: evidence.setting, score, cost: null, evidence: [evidence] });
    });
  }
  for (const board of matrix.benchmarkTypes) {
    // The newer ARC snapshot is outside the benchmark matrix's as-of date.
    // The efficiency projection carries its observed results by canonical ID.
    const arc = board.id.startsWith('arc-agi-2-');
    if (!board.cells.length && !arc) continue;
    const per = board.id.startsWith('terminal-bench-') && board.id.endsWith('official-native-agents') ? 'trial' : 'task';
    boards.set(board.id, { basis: outcomeBasis(board), matrix: board.cells.length > 0, direction: board.direction, name: board.name + ' · ' + board.version, short: board.name, unit: board.unit, per, url: board.methodologyUrl });
    for (const cell of board.cells) {
      add(byId.get(cell.modelId), board.id, {
        setting: cell.effort, score: cell.score, cost: cell.publishedCostPerTaskUsd, evidence: cell.evidence
      });
    }
    if (arc && !board.cells.length) {
      for (const policy of efficiency.rows) {
        for (const item of policy.evidence.external.filter(item => item.benchmarkId === board.id)) {
          add(byId.get(policy.modelId), board.id, {
            setting: item.effort, score: item.score, cost: item.secondaryMetrics?.costPerTaskUsd, evidence: [item]
          });
        }
      }
    }
  }
  for (const model of models) {
    for (const [id, results] of model.results) {
      const direction = boards.get(id).direction === 'lowerIsBetter' ? 1 : -1;
      results.sort((a, b) => direction * (a.score - b.score) || (a.cost ?? Infinity) - (b.cost ?? Infinity));
    }
  }
  return { models, byId, boards, verified: history.asOfUtc.slice(0, 10) };
}
