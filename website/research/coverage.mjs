import { finderBoards, selectModels } from '../finder/selection.mjs';

const el = id => document.getElementById(id);
async function load(path) {
  const response = await fetch('../' + path + '.json');
  if (!response.ok) throw Error(path);
  return response.json();
}

try {
  const inputs = await Promise.all(['finder/policy', 'data/cost-frontier', 'data/effort-dial',
    'data/price-history', 'data/routing-policy'].map(load));
  const [policy, atlas] = inputs;
  const boards = finderBoards(...inputs);
  const target = policy.difficulties.find(d => d.id === 'normal');
  const tasks = policy.tasks.map(task => {
    const board = boards.get(task.board);
    const { priced, unpriced } = selectModels(board, target, 'any', null);
    return { task, board, prices: priced.length, scores: unpriced.length };
  }).sort((a,b) => b.prices - a.prices || b.scores - a.scores);
  const n = tasks.filter(row => row.prices >= 3).length;
  el('result').textContent = n + ' of ' + tasks.length + ' tasks have at least three qualifying models with prices.';
  const max = Math.max(1, ...tasks.map(row => row.prices));
  function draw() {
    el('counts').replaceChildren();
    for (const { task, board, prices, scores } of tasks) {
      if (el('thin').checked && prices >= 3) continue;
      const row = el('counts').insertRow();
      const heading = document.createElement('th');
      heading.scope = 'row';
      const link = document.createElement('a');
      link.href = '../finder/?task=' + task.id;
      link.textContent = task.label;
      const label = document.createElement('small');
      label.textContent = board.name;
      heading.append(link, label);
      row.append(heading);
      const cell = row.insertCell();
      const bar = document.createElement('span');
      bar.style.width = 75 * prices / max + '%';
      cell.append(String(prices), bar);
      row.insertCell().textContent = scores;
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
