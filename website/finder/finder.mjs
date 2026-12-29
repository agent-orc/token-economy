import { labIcon } from '../lab-icon.js';
import { resolvePrice } from '../context-cost/model.mjs';
import { monthlyCost, taskPrice, admittingCentLimit } from './cost.mjs';
import { accessLabels, cliExplanation, filterFields as filters, qualityLabels as priorities, scopeQuery } from './scope.mjs';
import { acceptedCost, finderBoards, selectModels } from './selection.mjs';

const el = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const monthlyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 12 });
const exact = new Intl.NumberFormat('en-US', { maximumFractionDigits: 12 });
const usd = value => '$' + number.format(value);
const query = new URLSearchParams(location.search);
const billFields = ['model', 'units', 'preset', 'input', 'output', 'cached', 'prompt'];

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
  if (!el('compare').hidden) {
    const comparison = new URL(el('compare').href);
    for (const id of billFields) comparison.searchParams.set(id, el(id).value);
    el('compare').href = comparison.href;
  }
}

function barDescription(difficulty) {
  return difficulty.fractionOfBest != null ? (100 * difficulty.fractionOfBest) + '% of the best score'
    : 'within ' + difficulty.pointsFromBest + ' points of the best score';
}

const proxies = new Set(['mechanical', 'review-aspect', 'review-decision', 'research', 'summary', 'orchestrator-chat', 'creative', 'writing-language']);
const short = value => value.toLocaleString('en-US', { maximumFractionDigits: 2 });
const money = value => value < 0.1 ? usd(value) : '$' + value.toFixed(2);
const points = (v, board) => short(v) + (board.unit.startsWith('%') ? ' pp' : ' pts');
const score = (v, board) => short(v) + (board.unit.startsWith('%') ? '%' : ' ' + board.unit);

function track(value, max, target) {
  const meter = element('div', null, 'track');
  meter.setAttribute('aria-hidden', 'true');
  const fill = element('span');
  fill.style.width = (max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 0) + '%';
  meter.append(fill);
  if (target != null && max > 0) {
    const marker = element('i');
    marker.style.left = Math.max(0, target / max * 100) + '%';
    meter.append(marker);
  }
  return meter;
}

function source(row, dial) {
  const evidence = dial.evidenceClasses.find(item => item.id === row.evidence);
  const note = element('span', null, 'source');
  note.append(link(row.date ?? 'Source', row.url), ' · ', evidence?.label ?? 'Source type unknown');
  if (row.costSource === 'chartRead' && row.cost != null) note.append(' · Price read from chart');
  if (row.estimate != null) note.append(' · ' + usd(row.estimate) + ' per scene at list price');
  return note;
}

function group(rows, title, ctx) {
  const { board, dial, volume, bar, task, budget } = ctx;
  const section = element('div', null, 'rankings te-card');
  const hasCost = rows[0].cost != null;
  const maxCost = Math.max(...rows.map(r => r.cost));
  const priceLabel = board.cost === 'publishedTask' ? 'Benchmark cost / task' : 'Benchmark cost / solved task';
  if (title) section.append(element('h3', title, 'group-label'));
  for (const [i, row] of rows.entries()) {
    const article = element('article', null, 'pick' + (i ? '' : ' lead'));
    article.dataset.row = row.id;
    const name = element('div', null, 'identity');
    const modelTitle = element('h3', row.name);
    modelTitle.insertAdjacentHTML('afterbegin', labIcon(row.vendor, row.name));
    name.append(modelTitle, element('span', row.effort || 'Unspecified', 'setting'));
    if (row.testOnly) name.append(element('small', 'Test only in routing', 'status'));
    const quality = element('div', null, 'measure');
    quality.append(element('strong', score(row.score, board)), element('small', '+' + points(row.score - bar, board) + ' above target'),
      track(row.score, board.unit.startsWith('%') ? 100 : ctx.best, bar));
    const cost = element('div', null, 'measure expense');
    if (hasCost) {
      cost.append(element('strong', (row.costSource === 'chartRead' ? '≈ ' : '') + taskPrice(row.cost, budget)),
        element('small', priceLabel), track(row.cost, maxCost));
      if (i) cost.append(element('small', '+' + money(row.cost - rows[0].cost) + ' vs first'));
      if (volume != null) cost.append(element('small', money(row.cost * volume) + ' / month · '
        + short(volume) + (board.cost === 'publishedTask' ? ' benchmark tasks' : ' solved benchmark tasks'), 'monthly'));
    } else cost.append(element('span', budget == null ? 'No task price' : 'Budget unverified', 'missing'));
    const detail = element('div', null, 'citation');
    detail.append(source(row, dial));
    const fleet = acceptedCost(dial, task.id, row);
    if (fleet) {
      const context = element('small', null, 'fleet-context');
      context.append('Agent Studio card evidence · ', link(fleet.label + ' ' + usd(fleet.low)
        + (fleet.low === fleet.high ? '' : '–' + usd(fleet.high)), fleet.url));
      detail.append(context);
    }
    article.append(element('span', i + 1, 'rank'), name, quality, cost, detail);
    section.append(article);
  }
  return section;
}

function evidenceList(ctx) {
  const { board, remaining, bar, budget, dial } = ctx;
  const box = element('details', null, 'te-card detail');
  box.append(element('summary', 'Other settings and exclusions (' + remaining.length + ')'));
  for (const row of remaining) {
    const line = element('div', null, 'other');
    const why = row.restricted ? 'Restricted access' : row.score < bar ? points(bar - row.score, board) + ' below target'
      : row.cost == null ? 'No task price' : budget != null && row.cost > budget ? 'Over limit' : 'Also qualifies';
    const title = element('strong', row.name + ' · ' + row.effort);
    title.insertAdjacentHTML('afterbegin', labIcon(row.vendor, row.name));
    line.append(title, element('span', score(row.score, board)
      + (row.cost == null ? '' : ' · ' + taskPrice(row.cost, budget))), element('span', why), source(row, dial));
    box.append(line);
  }
  return box;
}

function results(ctx) {
  const { task, board, top, scoreOnly, priced, best, bar, budget, reason, closest, unpriced, difficulty } = ctx;
  const main = el('cards');
  const coverage = el('coverage-link');
  coverage.hidden = false;
  coverage.href = '../research/?' + scopeQuery(Object.fromEntries(filters.map(id => [id, el(id).value])));
  const label = board.unit.startsWith('%') ? board.unit.slice(1).trim() : '';
  const costUnit = board.cost === 'publishedTask' ? 'per task' : 'per solved task';
  el('budget-label').textContent = board.cost === 'unavailable' ? 'Price limit · USD (no cost data)' : 'USD limit ' + costUnit;
  el('heading').textContent = top.length ? 'Cheapest sufficient' : scoreOnly.length ? 'Highest scores · price unknown' : 'No qualifying price';
  el('threshold').replaceChildren(board.name + (label ? ' · ' + label : '') + (bar == null ? '' : ' · Target ' + score(bar, board) + ' · Best ' + score(best, board)));
  if (proxies.has(task.id)) el('threshold').append(' · Proxy for ' + task.label.toLowerCase());
  if (task.id === 'research') main.append(element('p', 'This benchmark rates professional deliverables. It does not check web searches or citation accuracy.', 'near'));
  if (task.id === 'review-aspect') main.append(link('See direct code review studies →', '../code-review/#studies'));
  const summary = element('p', null, 'insight');
  if (top.length) {
    const first = top[0], next = top[1];
    if (next && first.cost > 0 && next.score > first.score)
      summary.textContent = next.name + ' costs ' + short(next.cost / first.cost) + '× as much for ' + points(next.score - first.score, board) + ' more.';
    else summary.textContent = priced.length === 1 ? 'Only one model has a qualifying price for these settings.'
      : first.name + ' has the lowest qualifying price among ' + priced.length + ' models.';
    main.append(group(top, null, ctx), summary);
  } else {
    summary.textContent = scoreOnly.length ? unpriced.length + (unpriced.length === 1 ? ' model meets' : ' models meet')
      + ' the quality target without a known task price. ' + (budget == null ? 'Ranked by score.' : 'The price limit cannot be confirmed.') : reason;
    if (scoreOnly.length) main.append(group(scoreOnly, null, ctx));
    main.append(summary);
  }
  if (top.length && scoreOnly.length) main.append(group(scoreOnly, 'Also above target · unpriced', ctx));
  if (closest && priced.length < 3) main.append(element('p', 'Closest priced result below target: ' + closest.name + ' · '
    + score(closest.score, board) + ' · ' + (closest.costSource === 'chartRead' ? '≈ ' : '') + taskPrice(closest.cost, budget) + ' ' + costUnit + '.', 'near'));
  if (budget != null && !top.length) {
    const cheapest = selectModels(board, difficulty, el('access').value, null).winner;
    if (cheapest) {
      const limit = admittingCentLimit(cheapest.cost).toFixed(2);
      const note = element('p', 'Your limit $' + el('budget').value + ' excludes the cheapest quality-qualified setting, '
        + cheapest.name + ' · ' + cheapest.effort + ' at $' + cheapest.cost + ' ' + costUnit
        + ' (gap $' + exact.format(cheapest.cost - budget) + '). Smallest cent limit: $' + limit + '.', 'near');
      const adjust = element('button', 'Set limit to $' + limit, 'te-button');
      adjust.type = 'button';
      adjust.id = 'admit-price';
      adjust.onclick = () => {
        el('budget').value = limit;
        el('budget').dispatchEvent(new Event('input', { bubbles: true }));
        el('constraints').open = true;
        el('budget').focus();
      };
      main.append(note, adjust);
    }
  }
  if (!top.length && !scoreOnly.length) main.append(element('p', 'Try a different quality target or clear your filters.', 'near'));
  if (ctx.remaining.length) main.append(evidenceList(ctx));
  if (board.unmeasured.length)
    main.append(element('p', 'Not measured on this benchmark: ' + board.unmeasured.join(', ') + '.', 'near'));
  const choices = [...top, ...scoreOnly];
  const comparison = new URLSearchParams({ board: task.board });
  for (const id of [...filters, ...billFields]) comparison.set(id, el(id).value);
  for (const row of choices) comparison.append('observation', row.id);
  el('compare').href = '../models/?' + comparison;
  el('compare').textContent = choices.length === 1 ? 'View model evidence →' : 'Compare models →';
  el('compare').hidden = !choices.length;
  el('atlas').href = ctx.inAtlas ? '../cost-frontier/?board=' + task.board : '../cost-frontier/#mix';
  el('atlas').textContent = ctx.inAtlas ? 'Open benchmark ↗' : 'Open quality dial ↗';
}

let downloadUrl;
function library(ctx, asOf) {
  const snapshot = { asOf, task: ctx.task.id, board: ctx.board.name, target: ctx.bar, budget: ctx.budget,
    access: el('access').value, unit: ctx.board.cost === 'publishedTask' ? 'USD/task' : 'USD/solve', rows: ctx.scoped };
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' }));
  el('export').href = downloadUrl;
  el('snippet').textContent = `using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using TokenEconomy;

var data = JsonSerializer.Deserialize<Snapshot>(
    File.ReadAllText("finder.json"))!;
Console.WriteLine(FormattableString.Invariant($"Limit: {data.budget?.ToString("R", System.Globalization.CultureInfo.InvariantCulture) ?? "none"}"));
var priced = data.rows
    .Where(r => !r.restricted && r.score >= data.target &&
        r.cost.HasValue && (data.budget == null || r.cost <= data.budget))
    .OrderBy(r => r.cost).ThenByDescending(r => r.score)
    .ThenBy(r => r.id, StringComparer.Ordinal)
    .DistinctBy(r => r.model).ToArray();
var picks = priced.Take(3).ToArray();

foreach (var r in picks)
    Console.WriteLine(FormattableString.Invariant($"{r.id} · {r.model} · {r.effort} · {r.cost:R} {data.unit}"));
var scores = data.rows
    .Where(r => !r.restricted && r.score >= data.target &&
        r.cost == null && !priced.Any(p => p.model == r.model))
    .OrderByDescending(r => r.score).ThenBy(r => r.id, StringComparer.Ordinal)
    .DistinctBy(r => r.model).Take(3);
foreach (var r in scores)
    Console.WriteLine(FormattableString.Invariant($"{r.id} · {r.model} · {r.effort} · {r.score:R} · no task price{(data.budget == null ? "" : " (budget unverified)")}"));
if (picks.Length == 0) {
    Console.WriteLine("No qualifying price for this selection.");
    return;
}

var at = DateTime.SpecifyKind(data.asOf, DateTimeKind.Utc);
var bill = ModelPriceCatalog.Default.ComputeCost(picks[0].model,
    new TokenUsage(Input: 1000, Output: 200, PromptTokens: 1000), at);
Console.WriteLine(bill.Total is { } usd ? $"Example request: {usd} USD" : "Rate unknown");

record Snapshot(DateTime asOf, double? target, double? budget, string unit, Row[] rows);
record Row(string id, string model, string? effort, double score, double? cost, bool restricted);`;
}

async function copy(button, value) {
  try {
    await navigator.clipboard.writeText(value);
    const previous = button.textContent;
    button.disabled = true;
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = previous; button.disabled = false; }, 1400);
  } catch { window.prompt('Copy this text', value); }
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
    const button = element('button', priorities[difficulty.id]);
    button.type = 'button';
    button.dataset.level = difficulty.id;
    button.onclick = () => {
      el('difficulty').value = difficulty.id;
      el('difficulty').dispatchEvent(new Event('input', { bubbles: true }));
    };
    el('priority').append(button);
    el('bars').append(element('li', priorities[difficulty.id] + ' requires ' + barDescription(difficulty) + '.'));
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
  if (location.hash === '#library') el('library').open = true;

  el('constraints').open = ['access','budget','tasks'].some(id => query.has(id));
  const lookup = el('model-lookup');
  function showLookup(board, selection, budget) {
    const target = el('lookup-results');
    target.replaceChildren();
    const normalize = name => name.toLowerCase().replace(/[-\s]+/g, ' ').trim();
    const search = normalize(lookup.value);
    if (!search) return;
    const matches = prices.models.filter(model => [model.modelId, model.displayName]
      .some(name => normalize(name).includes(search)));
    if (!matches.length) target.append(element('p', 'No catalogue model matches this name.'));
    for (const model of matches) {
      const rows = board.rows.filter(row => row.model === model.modelId);
      const reasons = [];
      if (model.testOnly) reasons.push('Test only in routing');
      if (model.selectionStatus === 'restricted' || rows.some(row => row.restricted)) reasons.push('Restricted access');
      if (!rows.length) {
        reasons.push('No comparable ' + board.name + ' observation in the current snapshot.');
        if (board === boards.get('chart') && model.modelId === 'gpt-6.3-astra')
          reasons.push('The 15 December 2026 Chartography dataset has no comparable observation for GPT-6.3 Astra.');
      }
      const heading = element('p', null);
      heading.insertAdjacentHTML('afterbegin', labIcon(model.vendor, model.displayName));
      heading.append(element('strong', model.displayName), reasons.length ? ' · ' + reasons.join(' · ') : '');
      target.append(heading);
      for (const row of rows) {
        const why = [];
        if (!selection.scoped.includes(row)) why.push('Excluded by access filter');
        if (row.score < selection.bar) why.push('Below global quality target');
        if (row.cost == null) why.push('Comparable task price missing');
        else if (budget != null && row.cost > budget) why.push('Over price limit');
        if (row.restricted) why.push('Restricted access');
        const line = element('p', row.effort + ' · ' + score(row.score, board) + ' · '
          + (why.join(' · ') || 'Qualifies') + ' · ');
        line.append(source(row, dial));
        target.append(line);
      }
    }
  }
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
        : !el('tasks').value || !el('tasks').validity.valid ? 'Enter tasks per month in More options or choose monthly token totals.'
        : !id ? 'Choose a current model to estimate its monthly bill.' : 'No current list price for this model.';
      return;
    }
    const workload = Object.fromEntries(['tasks', 'input', 'output', 'cached'].map(id => [id, el(id).valueAsNumber]));
    if (monthlyUnits) workload.tasks = 1;
    workload.prompt = el('prompt').value === '' ? (monthlyUnits ? 0 : null) : el('prompt').valueAsNumber;
    const { counts, rates, tier, monthly } = monthlyCost(price, workload);
    const tokenKinds = ['fresh input', 'cached input', 'output'];
    const products = counts.map((count, i) => exact.format(count) + ' ' + tokenKinds[i] + ' × ' + rates[i]);
    el('formula').textContent = listing.displayName + ' · ' + (monthlyUnits
      ? 'Monthly token totals' : short(workload.tasks) + ' tasks/month · ' + short(workload.input)
        + ' input and ' + short(workload.output) + ' output tokens/task')
      + ' · ' + exact.format(workload.tasks) + ' × (' + products.join(' + ')
      + ') ÷ 1,000,000 = $' + monthlyFormat.format(monthly) + ' / month';
    el('tariff').append((tier ? 'Prompt tier from ' + number.format(tier.minPromptTokens) + ' tokens' : 'Base prompt tier')
      + ' · ' + (price.unconfirmed ? 'Unconfirmed rate' : 'List price') + ' verified ' + price.verifiedOn + ' · ',
      link('Tariff source', price.sourceUrls[0]));
  }

  function render() {
    const task = policy.tasks.find(item => item.id === el('task').value);
    const difficulty = policy.difficulties.find(item => item.id === el('difficulty').value);
    const board = boards.get(task.board);
    el('mapping').textContent = task.label + ' uses ' + board.name + '. ' + task.reason + (board.basis ? ' ' + board.basis : '');
    for (const button of el('priority').children) button.setAttribute('aria-pressed', button.dataset.level === difficulty.id);
    const advanced = [el('access').value === 'any' ? '' : accessLabels[el('access').value],
      el('budget').value ? '≤ $' + el('budget').value : '', el('tasks').value ? el('tasks').value + ' / mo' : ''].filter(Boolean);
    el('advanced').textContent = advanced.join(' · ') || 'More options';
    el('cards').replaceChildren();
    const invalid = el('selection').querySelector(':invalid');
    el('library').hidden = Boolean(invalid);
    el('use-library').hidden = Boolean(invalid);
    el('compare').hidden = Boolean(invalid);
    if (invalid) {
      el('constraints').open = true;
      el('heading').textContent = 'Check your settings';
      el('threshold').textContent = invalid.labels[0].textContent.trim() + ' · ' + invalid.validationMessage;
      el('cards').replaceChildren();
      el('coverage-link').hidden = true;
      el('access-reason').hidden = true;
      el('lookup-results').replaceChildren();
      resultModel = null;
    } else {
      const volume = el('tasks').value === '' ? null : el('tasks').valueAsNumber;
      const budget = el('budget').value === '' ? null : el('budget').valueAsNumber;
      const selection = selectModels(board, difficulty, el('access').value, budget);
      const accessReason = el('access-reason');
      accessReason.hidden = true;
      for (const provider of routing.providers) {
        const explanation = cliExplanation(board, difficulty, provider, budget, routing);
        const option = Array.from(el('access').options).find(option => option.value === provider.cliId);
        if (!option) continue;
        const label = explanation.short && provider.cliId === 'antigravity' ? 'Antigravity CLI' : accessLabels[provider.cliId];
        option.textContent = label + (explanation.short ? ' · ' + explanation.short : '');
        option.title = explanation.detail;
        if (provider.cliId === el('access').value && explanation.detail) {
          accessReason.textContent = accessLabels[provider.cliId] + ' — ' + explanation.detail;
          accessReason.hidden = false;
        }
      }
      showLookup(board, selection, budget);
      const ctx = { ...selection, board, task, difficulty, volume, budget, dial, inAtlas: Boolean(atlas.benchmarks[task.board]) };
      results(ctx);
      library(ctx, atlas.asOf);
      resultModel = selection.winner?.model ?? (budget == null ? selection.scoreOnly[0]?.model : undefined);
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
  lookup.addEventListener('input', render);
  el('reset').onclick = () => {
    for (const id of filters) el(id).value = defaults.get(id);
    el('constraints').open = false;
    render();
    share(defaults);
  };
  el('use-library').onclick = () => { el('library').open = true; };
  el('share').onclick = () => copy(el('share'), location.href);
  el('copy-code').onclick = () => copy(el('copy-code'), el('snippet').textContent);
  pageDates.showFreshness(atlas.asOf);
  render();
  el('loading').hidden = true;
  el('finder').hidden = false;
  if (['#library', '#bill'].includes(location.hash)) document.querySelector(location.hash).scrollIntoView();
  el('finder').removeAttribute('data-pending-content');
  document.dispatchEvent(new Event('site:content-ready'));
}

start().catch(error => {
  el('loading').textContent = 'Benchmark data could not be loaded. Reload to try again.';
  console.error(error);
});
