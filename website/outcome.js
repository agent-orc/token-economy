// The finder policy carries the published pages per document for ExtractBench.
export async function loadOutcomePolicy() {
  const response = await fetch(new URL('./finder/policy.json', import.meta.url));
  if (!response.ok) throw new Error('Benchmark cost units unavailable');
  return response.json();
}

export function outcomeBasis(board, rule) {
  if (board.cost === 'estimated')
    return { reason: 'Cost per solved task is unavailable. Token-volume estimates do not measure spend per trial.' };
  if (rule?.cost === 'perAttempt' || /^(%|percent) (resolved|passed|solved|successful attempts|pass@1)$/.test(board.unit))
    return { pages: rule?.pagesPerAttempt ?? 1, note: rule?.basis ?? 'Spend per trial divided by the fraction of tasks solved.' };
  return { reason: 'Cost per solved task is unavailable. This board reports ' + board.unit + ' without a task success rate.' };
}

// A board without a page count bills one attempt as one unit. The generated data states it as null.
export function solvedCost(cost, score, pages) {
  return Number.isFinite(cost) && cost >= 0 && score > 0 && score <= 100 ? cost * (pages ?? 1) / (score / 100) : null;
}

export function resultPoints(points, basis) {
  if (!basis.pages) return points;
  return points.map(p => ({ ...p, trialCost: p.cost, cost: solvedCost(p.cost, p.score, basis.pages) }))
    .filter(p => p.cost != null);
}
