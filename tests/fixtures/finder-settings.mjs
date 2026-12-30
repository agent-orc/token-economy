// Use the real finder before its one-row-per-model display limit. The router
// also requires a known release date and excludes restricted and test models from the best score.
import { readJson } from '../../scripts/finder-test-site.mjs';
import { finderBoards, selectModels } from '../../website/finder/selection.mjs';

const [policy, atlas, dial, prices, routing] = await Promise.all(['finder/policy.json', 'data/cost-frontier.json',
  'data/effort-dial.json', 'data/price-history.json', 'data/routing-policy.json'].map(readJson));
const releases = new Map(atlas.releases.flatMap(r => r.ms.map(key => [atlas.modelIds[key], r.d])));
for (const model of prices.models) if (model.releaseDate) releases.set(model.modelId, model.releaseDate);
const boards = finderBoards(policy, atlas, dial, prices, routing);
const settings = {};
for (const task of policy.tasks) {
  const board = boards.get(task.board);
  const rows = board.rows.filter(r => !r.restricted && !r.testOnly && releases.get(r.model) <= '2026-12-30');
  settings[task.id] = [{ fractionOfBest: 0.6 }, ...policy.difficulties].map(difficulty => {
    const { bar, scoped } = selectModels({ ...board, rows }, difficulty, 'any', null);
    return scoped.filter(row => row.score >= bar).map(row => row.id).sort();
  });
}
process.stdout.write(JSON.stringify(settings));
