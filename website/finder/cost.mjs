// ComputeCost for the calculator's workload: fresh input, cache reads and billed output.
// Keep the decimal catalogue rates as integers until the final USD string.
export function monthlyCost(price, { tasks, input, output, cached, prompt }) {
  // The form accepts percentages to two decimal places. Round cache hits to whole tokens.
  const basisPoints = Math.round(cached * 100);
  const hits = Number((BigInt(input) * BigInt(basisPoints) + 5000n) / 10000n);
  const tier = (price.promptSizeTiers ?? [])
    .filter(row => row.minPromptTokens <= (prompt ?? input))
    .sort((a, b) => b.minPromptTokens - a.minPromptTokens)[0];
  const freshRate = tier?.inputPerMTok ?? price.inputPerMTok;
  const rates = [freshRate, tier?.cacheReadPerMTok ?? price.cacheReadPerMTok ?? freshRate,
    tier?.outputPerMTok ?? price.outputPerMTok];
  const counts = [input - hits, hits, output];
  const decimals = rates.map(rate => String(rate).split('.'));
  const places = Math.max(...decimals.map(([, fraction = '']) => fraction.length));
  const perTask = decimals.reduce((sum, [whole, fraction = ''], i) =>
    sum + BigInt(whole + fraction.padEnd(places, '0')) * BigInt(counts[i]), 0n);
  const scale = places + 6; // Rates are per million tokens.
  const digits = (BigInt(tasks) * perTask).toString().padStart(scale + 1, '0');
  const fraction = digits.slice(-scale).replace(/0+$/, '');
  const monthly = digits.slice(0, -scale) + (fraction ? '.' + fraction : '');
  return { counts, rates, monthly, tier };
}

// Preserve the raw price if rounding understates it or would make an admitted price look over budget.
export function taskPrice(value, budget = null) {
  const rounded = value < .1 ? value.toFixed(4) : value.toFixed(2);
  return '$' + (Number(rounded) < value || (budget != null && value <= budget && Number(rounded) > budget) ? String(value)
    : value < .1 ? Number(rounded).toString() : rounded);
}

export function admittingCentLimit(value) {
  const cents = Math.floor(value * 100);
  return (cents / 100 >= value ? cents : cents + 1) / 100;
}
