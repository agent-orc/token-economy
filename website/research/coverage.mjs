import { finderBoards, selectModels } from '../finder/selection.mjs';
import { accessLabels, cliExplanation, qualityLabels, readScope, scopeQuery } from '../finder/scope.mjs';

const el = id => document.getElementById(id);
async function load(path) {
  const response = await fetch('../' + path + '.json');
  if (!response.ok) throw Error(path);
  return response.json();
}

try {
  const inputs = await Promise.all(['finder/policy', 'data/cost-frontier', 'data/effort-dial',
    'data/price-history', 'data/routing-policy'].map(load));
  const [policy, atlas, , , routing] = inputs;
  const boards = finderBoards(...inputs);
  const scope = readScope(new URLSearchParams(location.search), policy);
  const baseline = policy.difficulties.find(d => d.id === 'normal');
  const provider = routing.providers.find(p => p.cliId === scope.access);
  const counts = result => result.priced.length + ' / ' + result.unpriced.length;
  const tasks = policy.tasks.map(task => {
    const board = boards.get(task.board);
    const filtered = selectModels(board, scope.difficulty, scope.access, scope.budget);
    const unfiltered = selectModels(board, baseline, 'any', null);
    const reason = provider ? cliExplanation(board, scope.difficulty, provider, scope.budget, routing).detail : '';
    return { task, board, filtered, unfiltered, reason };
  }).sort((a,b) => b.filtered.priced.length - a.filtered.priced.length || b.filtered.unpriced.length - a.filtered.unpriced.length);
  const n = tasks.filter(row => row.filtered.priced.length >= 3).length;
  const baselineN = tasks.filter(row => row.unfiltered.priced.length >= 3).length;
  el('result').textContent = 'Filtered: ' + n + ' of ' + tasks.length + ' tasks have three priced models. Baseline: '
    + baselineN + ' of ' + tasks.length + '.';
  el('scope').textContent = qualityLabels[scope.difficulty.id] + ' · ' + accessLabels[scope.access]
    + ' · ' + (scope.budget == null ? 'No price limit' : 'USD limit $' + scope.budget)
    + (scope.tasks ? ' · ' + scope.tasks + ' tasks/month' : '');
  function finderLink(task) {
    return '../finder/?' + scopeQuery({ task: task?.id, difficulty: scope.difficulty.id,
      access: scope.access, budget: scope.budgetText, tasks: scope.tasks });
  }
  el('return-finder').href = finderLink(scope.task);
  const selected = tasks.find(row => row.task === scope.task);
  el('selected-task').hidden = !selected;
  if (selected) el('selected-task').textContent = selected.task.label + ' · Filtered ' + counts(selected.filtered)
    + ' · Baseline ' + counts(selected.unfiltered) + (selected.reason ? ' · ' + selected.reason : '');
  function draw() {
    el('counts').replaceChildren();
    for (const { task, board, filtered, unfiltered, reason } of tasks) {
      if (el('thin').checked && filtered.priced.length >= 3) continue;
      const row = el('counts').insertRow();
      row.dataset.task = task.id;
      const heading = document.createElement('th');
      heading.scope = 'row';
      const link = document.createElement('a');
      link.href = finderLink(task);
      link.textContent = task.label;
      const label = document.createElement('small');
      label.textContent = board.name;
      heading.append(link, label);

      if (reason) {
        const note = document.createElement('small');
        note.textContent = reason;
        heading.append(note);
      }
      row.append(heading);
      row.insertCell().textContent = counts(filtered);
      row.insertCell().textContent = counts(unfiltered);
    }
  }
  el('thin').onchange = draw;
  draw();
  pageDates.showFreshness(atlas.asOf);
} catch {
  el('result').textContent = 'Benchmark data could not be loaded. Reload to try again.';
  el('coverage').hidden = true;
} finally {
  el('coverage').removeAttribute('data-pending-content');
  document.dispatchEvent(new Event('site:content-ready'));
}
