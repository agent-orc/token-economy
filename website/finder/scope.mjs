import { selectModels } from './selection.mjs';

export const filterFields = ['task', 'difficulty', 'access', 'budget', 'tasks'];
export const accessLabels = {
  any: 'Any API', 'claude-code': 'Claude Code', codex: 'Codex',
  antigravity: 'Antigravity CLI (agy)', anthropic: 'Anthropic', openai: 'OpenAI', google: 'Google'
};
export const qualityLabels = { easy: 'Economical', normal: 'Balanced', hard: 'Near best' };

export function cliExplanation(board, difficulty, provider, budget, routing) {
  const result = selectModels(board, difficulty, provider.cliId, budget);
  if (result.priced.length) return { short: '', detail: '' };
  const routes = new Map(routing.models.map(model => [model.canonicalId, model]));
  const related = board.rows.filter(row => row.vendor === provider.id || routes.get(row.model)?.cliId === provider.cliId);
  const reasons = [];
  if (related.some(row => row.testOnly)) reasons.push('test-only models are excluded from CLI access');
  if (related.some(row => row.restricted)) reasons.push('restricted models cannot qualify');
  if (related.some(row => !row.testOnly && !row.restricted && row.cli !== provider.cliId))
    reasons.push('other models lack selectable CLI access');
  if (!related.length) reasons.push('no comparable board observations for this provider');
  if (result.scoped.length) reasons.push(result.reason);
  const short = result.scoped.length
    ? result.scoped.every(row => row.restricted) ? 'restricted'
      : result.reason.includes('limit') ? 'over limit'
        : result.unpriced.length ? 'no price' : 'below target'
    : related.some(row => row.testOnly) ? 'test only'
      : related.length ? 'access excluded' : 'no evidence';
  return { short, detail: reasons.join('. ') || 'No qualifying evidence for this CLI.' };
}

export function scopeQuery(fields) {
  const query = new URLSearchParams();
  for (const id of filterFields) {
    if (fields[id] != null && fields[id] !== '') query.set(id, fields[id]);
  }
  return query;
}

export function readScope(query, policy) {
  const task = policy.tasks.find(item => item.id === query.get('task'));
  const difficulty = policy.difficulties.find(item => item.id === query.get('difficulty'))
    ?? policy.difficulties.find(item => item.id === 'normal');
  const requestedAccess = query.get('access');
  const access = Object.hasOwn(accessLabels, requestedAccess) ? requestedAccess : 'any';
  const rawBudget = query.get('budget');
  const budget = rawBudget !== null && rawBudget.trim() !== '' && Number.isFinite(Number(rawBudget))
    && Number(rawBudget) >= 0 ? Number(rawBudget) : null;
  return { task, difficulty, access, budget, budgetText: budget == null ? null : rawBudget, tasks: query.get('tasks') };
}
