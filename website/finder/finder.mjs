import { resolvePrice } from '../context-cost/model.mjs';
import { monthlyCost } from './cost.mjs';
import { acceptedCost, finderBoards, selectModels } from './selection.mjs';

const el = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const exact = new Intl.NumberFormat('en-US', { maximumFractionDigits: 12 });
const usd = value => '$' + number.format(value);
const query = new URLSearchParams(location.search);
const billFields = ['model', 'units', 'preset', 'input', 'output', 'cached', 'prompt'];
const filters = ['task', 'difficulty', 'access', 'budget', 'tasks'];

function element(tag, content, cls) {
  const node = document.createElement(tag);
  if (content != null) node.textContent = content;
  if (cls) node.className = cls;
  return node;
}

function link(text, href) {
  const a = element('a', text);
  a.href = href;
  return a;
}

async function load(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path);
  return response.json();
}

function restore(id) {
  const field = el(id);
  const value = query.get(id);
  if (value != null && (!field.options || Array.from(field.options).some(option => option.value === value)))
    field.value = value;
}

function share(defaults) {
  const url = new URL(location.href);
  for (const id of [...filters, ...billFields]) {
    const value = el(id).value;
    const presetOverride = el('preset').value !== 'custom' && ['input', 'output', 'prompt'].includes(id);
    if (value !== defaults.get(id) || presetOverride) url.searchParams.set(id, value);
    else url.searchParams.delete(id);
  }
  for (const old of ['benchmark', 'score', 'effort', 'view']) url.searchParams.delete(old);
  if (url.href !== location.href) history.replaceState(null, '', url);
}

function barDescription(difficulty) {
  return difficulty.fractionOfBest != null ? (100 * difficulty.fractionOfBest) + '% of the best score'
    : 'within ' + difficulty.pointsFromBest + ' points of the best score';
}

function card(role, row, why, board, task, volume, dial) {
  const article = element('article', null, 'te-card pick');
  article.append(element('span', role, 'role'), element('h3', row?.name ?? 'No data'));
  if (!row) {
    article.append(element('p', why, 'why'));
    return article;
  }
  article.dataset.row = row.id;
  if (row.restricted) article.append(element('span', 'Restricted access', 'restriction'));
  const metrics = element('dl');
  function metric(label, value) {
    const dd = element('dd');
    dd.append(value);
    metrics.append(element('dt', label), dd);
  }
  metric('Score', number.format(row.score) + ' ' + board.unit);
  const costLabel = board.cost === 'publishedTask' ? 'Published cost / task' : 'Cost / solved task';
  metric(costLabel, row.cost === null ? 'Unavailable' : usd(row.cost));
  metric('Monthly cost', row.cost === null ? 'Unavailable' : volume === null ? 'Enter volume' : usd(volume * row.cost));
  metric('Effort / setting', row.effort || 'Unspecified');
  const fleet = acceptedCost(dial, task, row);
  if (fleet) metric(fleet.label, link(usd(fleet.low) + (fleet.low === fleet.high ? '' : '–' + usd(fleet.high)), fleet.url));
  if (row.estimate != null) metric('List-price estimate / scene', usd(row.estimate));
  const evidence = dial.evidenceClasses.find(item => item.id === row.evidence);
  const source = element('p', null, 'source');
  source.append(link(board.name, row.url), element('br'), row.date + ' · '
    + (evidence ? evidence.id + ' · ' + evidence.label : 'Evidence class unreported')
    + (row.costSource === 'chartRead' && row.cost !== null ? ' · Cost read from chart' : ''));
  article.append(metrics, element('p', why, 'why'), source);
  return article;
}

async function start() {
  const [policy, atlas, dial, prices, routing, usage] = await Promise.all([
    'policy.json', '../data/cost-frontier.json', '../data/effort-dial.json', '../data/price-history.json',
    '../data/routing-policy.json', '../data/token-usage.json'
  ].map(load));
  const boards = finderBoards(policy, atlas, dial, prices, routing);
  for (const task of policy.tasks) {
    el('task').add(new Option(task.label, task.id));
    el('mappings').append(element('dt', task.label + ' · ' + boards.get(task.board).name), element('dd', task.reason));
  }
  for (const difficulty of policy.difficulties) {
    el('difficulty').add(new Option(difficulty.label, difficulty.id));
    el('bars').append(element('li', difficulty.label + ' requires ' + barDescription(difficulty) + '.'));
  }
  const listings = new Map(prices.models.filter(model => model.lifecycleStatus === 'current')
    .map(model => [model.modelId, model]));
  for (const model of listings.values()) {
    const restricted = model.selectionStatus === 'restricted' ? ' (restricted)' : '';
    el('model').add(new Option(model.displayName + restricted, model.modelId));
  }
  // Old shared bills may pin a retired or unknown model. Never substitute a different tariff.
  if (query.get('model') && !listings.has(query.get('model')))
    el('model').add(new Option('Saved model unavailable', 'unavailable'));
  const presets = usage.byCard.taskTypes;
  for (const preset of presets) el('preset').add(new Option(preset.taskType + ' card', preset.taskType));
  const presetFor = () => presets.find(preset => preset.taskType === el('preset').value);
  function presetTokens(preset) {
    const output = Math.round(preset.medianTokens * .1);
    return { input: preset.medianTokens - output, output };
  }
  function applyPreset() {
    const preset = presetFor();
    if (!preset) return;
    for (const [id, count] of Object.entries(presetTokens(preset))) el(id).value = count;
    el('prompt').value = 16000;
  }

  el('task').value = 'feature-logic';
  el('difficulty').value = 'normal';
  const defaults = new Map([...filters, ...billFields].map(id => [id, el(id).value]));
  for (const id of filters) restore(id);
  restore('units');
  if (el('units').value === 'task') { restore('preset'); applyPreset(); }
  for (const id of billFields.filter(id => id !== 'preset' && id !== 'units')) restore(id);
  if (query.get('model') && !listings.has(query.get('model'))) el('model').value = 'unavailable';
  if (presetFor() && Object.entries(presetTokens(presetFor())).some(([id, n]) => el(id).valueAsNumber !== n))
    el('preset').value = 'custom';
  if (location.hash === '#bill') el('bill').open = true;

  el('constraints').open = ['access','budget','tasks'].some(id => query.has(id));
  let resultModel;
  function showBill() {
    const id = el('model').value || resultModel;
    const listing = listings.get(id);
    const price = resolvePrice(listing, Date.now());
    const monthlyUnits = el('units').value === 'monthly';
    for (const id of ['input','output']) el(id + '-unit').textContent =
      (id === 'input' ? 'Input' : 'Output') + (monthlyUnits ? ' tokens / month' : ' tokens / task');
    el('preset').disabled = monthlyUnits;
    el('prompt').required = monthlyUnits && Boolean(price?.promptSizeTiers?.length);
    el('prompt').placeholder = monthlyUnits ? 'Per-request size for tiers' : 'Use input per task';
    const preset = monthlyUnits ? null : presetFor();
    const note = el('preset-source');
    note.replaceChildren();
    if (preset) note.append(link(number.format(preset.medianTokens) + ' median tokens',
      'https://github.com/agent-orc/token-economy/blob/main/' + usage.byCard.source.evidencePath),
      ' across ' + preset.cards + ' cards. The preset assigns 10% to output.');
    const invalid = el('workload').querySelector(':invalid');
    el('tariff').replaceChildren();
    if (!price || invalid || (!monthlyUnits && (!el('tasks').validity.valid || el('tasks').value === ''))) {
      el('formula').textContent = invalid ? invalid.labels[0].firstChild.textContent + ' · ' + invalid.validationMessage
        : !el('tasks').value || !el('tasks').validity.valid ? 'Enter a valid monthly volume above.'
        : !id ? 'Choose a current model to estimate its monthly bill.' : 'No current list price for this model.';
      return;
    }
    const workload = Object.fromEntries(['tasks', 'input', 'output', 'cached'].map(id => [id, el(id).valueAsNumber]));
    if (monthlyUnits) workload.tasks = 1;
    workload.prompt = el('prompt').value === '' ? (monthlyUnits ? 0 : null) : el('prompt').valueAsNumber;
    const { counts, rates, tier, monthly } = monthlyCost(price, workload);
    const products = counts.map((count, i) => exact.format(count) + ' × ' + rates[i]);
    el('formula').textContent = listing.displayName + ' · ' + exact.format(workload.tasks) + ' × (' + products.join(' + ')
      + ') ÷ 1,000,000 = $' + exact.format(monthly) + ' / month';
    el('tariff').append((tier ? 'Prompt tier from ' + number.format(tier.minPromptTokens) + ' tokens' : 'Base prompt tier')
      + ' · ' + (price.unconfirmed ? 'Unconfirmed rate' : 'List price') + ' verified ' + price.verifiedOn + ' · ',
      link('Tariff source', price.sourceUrls[0]));
  }

  function render() {
    const task = policy.tasks.find(item => item.id === el('task').value);
    const difficulty = policy.difficulties.find(item => item.id === el('difficulty').value);
    const board = boards.get(task.board);
    el('mapping').textContent = task.label + ' uses ' + board.name + '. ' + task.reason + (board.basis ? ' ' + board.basis : '');
    const invalid = el('selection').querySelector(':invalid');
    if (invalid) {
      el('threshold').textContent = invalid.labels[0].firstChild.textContent + ' · ' + invalid.validationMessage;
      el('cards').replaceChildren();
      resultModel = null;
    } else {
      const volume = el('tasks').value === '' ? null : el('tasks').valueAsNumber;
      const budget = el('budget').value === '' ? null : el('budget').valueAsNumber;
      const { winner, strongest, cheapest, bar, reason } = selectModels(board, difficulty, el('access').value, budget);
      el('threshold').textContent = board.name + (bar == null ? '' : ' · ' + difficulty.label + ' bar ≥ ' + number.format(bar) + ' ' + board.unit);
      const picks = [
        ['Price-performance winner', winner, winner ? 'Lowest task cost among configurations that meet the quality bar.' : reason],
        ['Strongest', strongest, strongest ? 'Highest score within your access and budget.' : reason],
        ['Cheapest', cheapest, cheapest ? 'Lowest task cost within your filters' + (cheapest.score < bar ? ', below the quality bar.' : '.') : reason]
      ];
      el('cards').replaceChildren(...picks.map(args => card(...args, board, task.id, volume, dial)));
      resultModel = (winner ?? strongest)?.model;
    }
    showBill();
  }

  for (const id of ['selection', 'workload']) el(id).addEventListener('submit', event => event.preventDefault());
  el('selection').addEventListener('input', () => { render(); share(defaults); });
  el('workload').addEventListener('input', ({ target }) => {
    if (target.id === 'preset') applyPreset();
    if (['input','output','units'].includes(target.id)) el('preset').value = 'custom';
    showBill();
    share(defaults);
  });
  pageDates.showFreshness(atlas.asOf);
  render();
  el('loading').hidden = true;
  el('finder').hidden = false;
  el('finder').removeAttribute('data-pending-content');
  document.dispatchEvent(new Event('site:content-ready'));
}

start().catch(error => {
  el('loading').textContent = 'Benchmark data could not be loaded. Reload to try again.';
  console.error(error);
});
