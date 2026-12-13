import { resolvePrice } from '../context-cost/model.mjs';
import { monthlyCost } from './cost.mjs';

const el = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 12 });
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const money = monthly => Number(monthly) > 0 && Number(monthly) < 0.01 ? '< $0.01' : usd.format(monthly);
const capitalize = text => text[0].toUpperCase() + text.slice(1);
const fields = ['tasks', 'input', 'output', 'cached', 'prompt', 'benchmark', 'score', 'effort'];

function link(label, href) {
  const a = document.createElement('a');
  a.textContent = label;
  a.href = href;
  return a;
}

async function feed(name) {
  const response = await fetch('../data/' + name + '.json');
  if (!response.ok) throw new Error(name);
  return response.json();
}

function measuredBenchmarks(profile) {
  return (profile?.evidence.external ?? []).filter(({ evidenceClass }) =>
    evidenceClass === undefined || evidenceClass === 'M' || evidenceClass === 'F');
}

function qualify(profile, effort, benchmark, floor) {
  const levels = profile?.effortLevels ?? [];
  if (effort && levels.length && !levels.includes(effort))
    return { passes: false, reason: 'Effort unavailable at ' + effort.toLowerCase() };
  if (!benchmark) return { passes: true, reason: 'No score floor' };

  const cells = measuredBenchmarks(profile).filter(cell => cell.benchmarkId === benchmark);
  const score = cells.filter(cell => !effort || cell.effort === (levels.length ? effort : 'unspecified'))
    .sort((a, b) => b.score - a.score)[0];
  if (!score) return { passes: false, reason: 'No measured score' + (effort ? ' at this effort' : '') };

  const passes = score.score >= floor;
  const setting = score.effort === 'unspecified' ? 'effort unspecified' : score.effort.toLowerCase() + ' effort';
  return { passes, source: score.sourceUrl, reason: numbers.format(score.score)
    + (passes ? ' meets ' : ' below ') + numbers.format(floor) + ' · ' + setting };
}

async function start() {
  const [prices, usage, matrix] = await Promise.all(['price-history', 'token-usage', 'model-efficiency-matrix'].map(feed));
  const now = Date.now();
  const profiles = new Map(matrix.rows.map(row => [row.modelId, row]));
  const models = prices.models.map(model => ({ ...model, price: resolvePrice(model, now) })).filter(model => model.price);
  const presets = usage.byCard.taskTypes;
  const benchmarks = new Map(matrix.rows.flatMap(measuredBenchmarks).map(cell => [cell.benchmarkId, cell]));
  const controls = el('workload');
  for (const p of presets) el('preset').add(new Option(capitalize(p.taskType) + ' card', p.taskType));
  for (const [id, b] of [...benchmarks].sort((a, b) => a[0].localeCompare(b[0])))
    el('benchmark').add(new Option(b.name + ' · ' + b.version, id));
  const levels = new Set(matrix.rows.flatMap(row => row.effortLevels));
  for (const level of ['minimal', 'low', 'medium', 'high', 'xHigh', 'max', 'ultra'].filter(level => levels.has(level)))
    el('effort').add(new Option(capitalize(level.toLowerCase()), level));
  for (const m of models) el('model').add(new Option(m.displayName, m.modelId));

  function presetTokens(p) {
    const output = Math.round(p.medianTokens * 0.1);
    return { input: p.medianTokens - output, output };
  }
  function applyPreset() {
    const p = presets.find(p => p.taskType === el('preset').value);
    if (!p) return;
    const { input, output } = presetTokens(p);
    el('input').value = input;
    el('output').value = output;
    el('prompt').value = 16000;
  }
  function presetNote() {
    const p = presets.find(p => p.taskType === el('preset').value);
    const note = el('preset-source');
    if (!p) {
      note.textContent = 'Include cached tokens in input and billed reasoning tokens in output.';
      return;
    }
    note.replaceChildren(link(numbers.format(p.medianTokens) + ' median tokens across ' + p.cards + (p.cards === 1 ? ' card' : ' cards'),
      'https://github.com/agent-orc/token-economy/blob/main/' + usage.byCard.source.evidencePath),
      '. Preset assumes 90% input, 10% output and 16,000 tokens per request.');
  }
  function restore(id, value) {
    const field = el(id);
    if (value !== null && (field.tagName !== 'SELECT' || [...field.options].some(o => o.value === value)))
      field.value = value;
  }
  restore('preset', query.get('preset') ?? (query.has('input') || query.has('output') ? 'custom' : presets[0]?.taskType));
  applyPreset();
  for (const id of fields) restore(id, query.get(id));
  // A modified URL must not attribute custom token counts to a measured preset.
  const preset = presets.find(p => p.taskType === el('preset').value);
  if (preset && Object.entries(presetTokens(preset)).some(([id, count]) => el(id).valueAsNumber !== count))
    el('preset').value = 'custom';
  pageDates.showFreshness(prices.asOfUtc);
  let ranking = [];
  let table = query.get('view') === 'table';
  function shareUrl() {
    const url = new URL(location.href);
    for (const id of ['preset', ...fields, 'model']) url.searchParams.set(id, el(id).value);
    url.searchParams.set('view', table ? 'table' : 'chart');
    if (url.href !== location.href) {
      history.replaceState(null, '', url);
      el('copy-status').textContent = '';
    }
  }

  function showFormula() {
    const row = ranking.find(row => row.modelId === el('model').value);
    if (!row) return;
    const { counts, rates, tier, monthly } = row.cost;
    const product = counts.map((count, i) => numbers.format(count) + ' × ' + rates[i]);
    el('formula').textContent = numbers.format(el('tasks').valueAsNumber) + ' × (' + product.join(' + ')
      + ') ÷ 1,000,000 = $' + numbers.format(monthly) + ' / month';
    const period = row.price;
    const tierText = tier ? 'Prompt tier from ' + numbers.format(tier.minPromptTokens) + ' tokens' : 'Base prompt tier';
    const access = row.selectionStatus === 'restricted' ? 'Restricted access. ' : row.deprecated ? 'Deprecated model. ' : '';
    el('tariff').replaceChildren(access + tierText + '. ' + (period.unconfirmed ? 'Unconfirmed rate' : 'List price')
      + ' verified ' + period.verifiedOn + '. ', link('Tariff source', period.sourceUrls[0]));
  }

  function selectModel(row) {
    const a = link(row.displayName, '#method');
    a.addEventListener('click', () => {
      el('model').value = row.modelId;
      showFormula();
      shareUrl();
    });
    return a;
  }

  function draw() {
    const max = Math.max(0, ...ranking.map(row => Number(row.cost.monthly)));
    el('scale').textContent = 'Monthly USD · $0 to $' + numbers.format(max);
    const chart = document.createDocumentFragment(), rows = document.createDocumentFragment();
    for (const row of ranking) {
      const qualification = row.source ? link(row.reason, row.source) : row.reason;
      const tr = document.createElement('tr');
      const name = document.createElement('th');
      name.scope = 'row';
      name.append(selectModel(row));
      tr.append(name);
      tr.insertCell().textContent = money(row.cost.monthly);
      tr.insertCell().append(qualification);
      const li = document.createElement('li');
      if (!row.passes) li.className = tr.className = 'excluded';
      const head = document.createElement('div');
      head.className = 'row-head';
      const amount = document.createElement('span');
      amount.className = 'amount';
      amount.textContent = money(row.cost.monthly);
      head.append(selectModel(row), amount);
      li.append(head);
      if (el('benchmark').value || !row.passes) {
        const note = document.createElement('small');
        note.append(row.source ? link(row.reason, row.source) : row.reason);
        li.append(note);
      }
      const track = document.createElement('span'), bar = document.createElement('span');
      track.className = 'track';
      bar.className = 'bar';
      bar.hidden = Number(row.cost.monthly) === 0;
      bar.style.width = (max ? Number(row.cost.monthly) / max * 100 : 0) + '%';
      track.append(bar);
      li.append(track);
      li.title = row.displayName + ' · $' + numbers.format(row.cost.monthly) + ' per month · ' + row.reason;
      chart.append(li);
      rows.append(tr);
    }
    el('chart').replaceChildren(chart);
    el('rows').replaceChildren(rows);
  }

  function render(preferredModel) {
    presetNote();
    const b = benchmarks.get(el('benchmark').value);
    el('score').disabled = !b;
    if (b?.maximumScore != null) el('score').max = b.maximumScore;
    else el('score').removeAttribute('max');
    el('floor-note').textContent = b ? 'Score in ' + b.unit + '. Any measured effort uses the best published score.'
      : 'Effort limits eligible settings. Enter the output tokens you expect at that effort.';
    el('copy-status').textContent = '';
    const invalid = controls.querySelector(':invalid');
    el('copy').disabled = Boolean(invalid);
    el('error').hidden = !invalid;
    el('error').textContent = invalid ? invalid.labels[0].textContent + ' — ' + invalid.validationMessage : '';
    document.querySelector('.comparison').hidden = el('method').hidden = Boolean(invalid);
    if (invalid) {
      if (invalid.id === 'prompt') el('tier-settings').open = true;
      return;
    }
    const workload = Object.fromEntries(['tasks', 'input', 'output', 'cached'].map(id => [id, el(id).valueAsNumber]));
    workload.prompt = el('prompt').value === '' ? null : el('prompt').valueAsNumber;
    ranking = models.map(m => ({ ...m, cost: monthlyCost(m.price, workload),
      ...qualify(profiles.get(m.modelId), el('effort').value, el('benchmark').value, el('score').valueAsNumber) }))
      .sort((a, b) => b.passes - a.passes || Number(a.cost.monthly) - Number(b.cost.monthly) || a.displayName.localeCompare(b.displayName));
    el('coverage').textContent = ranking.filter(r => r.passes).length + ' of ' + ranking.length + ' priced models qualify';
    draw();
    el('model').value = ranking.some(r => r.modelId === preferredModel) ? preferredModel : ranking[0]?.modelId ?? '';
    el('method').hidden = !ranking.length;
    showFormula();
    shareUrl();
  }

  function setView(showTable) {
    table = showTable;
    el('chart-view').hidden = table;
    el('table-view').hidden = !table;
    el('chart-button').setAttribute('aria-pressed', String(!table));
    el('table-button').setAttribute('aria-pressed', String(table));
  }
  controls.addEventListener('submit', event => event.preventDefault());
  controls.addEventListener('input', ({ target }) => {
    if (target.id === 'preset') applyPreset();
    if (['input', 'output'].includes(target.id)) el('preset').value = 'custom';
    render(['benchmark', 'effort', 'score'].includes(target.id) ? null : el('model').value);
  });
  el('model').addEventListener('change', () => { showFormula(); shareUrl(); });
  for (const mode of ['chart', 'table']) el(mode + '-button').addEventListener('click', () => { setView(mode === 'table'); shareUrl(); });
  el('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      el('copy-status').textContent = 'Link copied.';
    } catch { el('copy-status').textContent = 'Copy the URL from your address bar.'; }
  });
  setView(table);
  render(query.get('model'));
  el('loading').hidden = true;
  el('calculator').hidden = false;
  el('calculator').removeAttribute('data-pending-content');
  document.dispatchEvent(new Event('site:content-ready'));
}

start().catch(() => { el('loading').textContent = 'Calculator data could not be loaded. Reload to try again.'; });
