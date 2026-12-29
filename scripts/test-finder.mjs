import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { launchBrowser } from './headless-browser.mjs';
import { readJson, serveFinder } from './finder-test-site.mjs';
import { admittingCentLimit, taskPrice } from '../website/finder/cost.mjs';
import { acceptedCost, finderBoards, selectModels } from '../website/finder/selection.mjs';

const [policy, atlas, dial, routing, prices] = await Promise.all(['finder/policy.json', 'data/cost-frontier.json',
  'data/effort-dial.json', 'data/routing-policy.json', 'data/price-history.json'].map(readJson));
const results = process.env.JOB_RESULTS_DIR;
if (results) {
  assert.ok(isAbsolute(results), 'JOB_RESULTS_DIR must be absolute');
  await mkdir(results, { recursive: true });
}
assert.deepEqual(new Set(policy.tasks.map(t => t.id)), new Set([...dial.classes.map(c => c.id), 'reasoning',
  'writing-language', 'classification-extraction', 'knowledge-work', 'vision', 'computer-use', 'security']));
assert.deepEqual(policy.difficulties.map(d => d.id), ['easy', 'normal', 'hard']);
// The finder lists every Atlas model. A predecessor's priced rows leave a board only where its
// successor's best row scores at least as high; score-only rows stay as context.
const current = new Set(Object.keys(atlas.models).map(key => atlas.modelIds[key]));
const lineup = new Map(Object.keys(atlas.models).map(key => [atlas.modelIds[key], atlas.models[key]]));
const successorOf = new Map(Object.entries(atlas.boardSuccessors ?? {})
  .map(([old, next]) => [atlas.modelIds[old], atlas.modelIds[next]]));
const bestOf = (rows, model) => Math.max(...rows.filter(row => row.model === model).map(row => row.score));
const keepPredecessors = rows => rows.filter(row => row.scoreOnly || !successorOf.has(row.model)
  || !rows.some(other => other.model === successorOf.get(row.model))
  || bestOf(rows, successorOf.get(row.model)) < bestOf(rows, row.model));
const routes = new Map(routing.models.filter(m => m.routingStatus === 'selectable').map(m => [m.canonicalId, m.cliId]));
const pctBoards = new Set(['tb41', 'arc2', 'deepswe', 'chart', 'xpro']);
function evidenceRows(id) {
  const b = atlas.benchmarks[id];
  if (!b) return keepPredecessors(dial.creativeBoards.find(c => c.bench === id).rows.map(key => {
    const row = dial.rows[key];
    return { key, model: row.model, score: row.score, cost: null, url: row.url };
  }).filter(row => current.has(row.model)));
  return keepPredecessors([
    ...b.rows.map(([key, , score, price], i) => {
      const attempt = price * (id === 'xpro' ? 2622 / 100 : 1);
      const cost = price == null ? null : pctBoards.has(id) ? (score > 0 ? attempt / (score / 100) : null) : price;
      return { key: b.evidence[i].id, model: atlas.modelIds[key], score, cost, url: b.evidence[i].sourceUrl };
    }),
    ...b.noCost.map(([, score], i) => ({ key: b.scoreOnlyEvidence[i].id, model: b.scoreOnlyEvidence[i].modelId,
      score, cost: null, url: b.scoreOnlyEvidence[i].sourceUrl, scoreOnly: true }))
  ].filter(row => current.has(row.model)));
}

for (const [raw, limit] of [[0, 0], [.14, .14], [.29, .29], [1.950968115, 1.96], [.13141025641025642, .14]]) {
  assert.equal(admittingCentLimit(raw), limit);
  assert.ok(limit >= raw);
}
// Retain the December 16 rounding regression even after a board refresh
// replaces the observation that originally exposed it.
const historicalVision = { model: 'historical-vision', id: 'historical-vision', score: 100, cost: .13141025641025642 };
const historicalBoard = { rows: [historicalVision] };
assert.equal(taskPrice(historicalVision.cost), '$0.13141025641025642');
assert.equal(selectModels(historicalBoard, policy.difficulties[0], 'any', .13).winner, undefined);
assert.equal(selectModels(historicalBoard, policy.difficulties[0], 'any', .14).winner, historicalVision);

const boards = finderBoards(policy, atlas, dial, prices, routing);
const boardModels = id => new Set(boards.get(id).rows.map(row => row.model));
assert.ok(successorOf.size, 'the Atlas exports its board successors');
for (const [old, next] of successorOf)
  for (const id of boards.keys())
    if (boardModels(id).has(next) && boards.get(id).rows.some(row => row.model === old && row.cost != null))
      assert.ok(bestOf(boards.get(id).rows, old) > bestOf(boards.get(id).rows, next),
        `${old} keeps priced rows on ${id} although ${next} scores at least as high`);
for (const family of ['opus', 'sonnet']) {
  assert.ok(boardModels('tb41').has('claude-' + family + '-5-6'));
  assert.ok(!boardModels('tb41').has('claude-' + family + '-5-5'));
}
const featureBoard = policy.tasks.find(task => task.id === 'feature-logic').board;
assert.equal(featureBoard, 'tb41');
const terminal = selectModels(boards.get(featureBoard), policy.difficulties.find(d => d.id === 'normal'), 'any', null);
assert.equal(terminal.best, 70.3);
assert.equal(terminal.bar.toFixed(2), '63.27');
assert.deepEqual(terminal.priced.map(row => [row.name, row.effort, row.cost.toFixed(2)]), [
  ['Claude Sonnet 5.6', 'max', '7.30'], ['GPT-6.3 Astra', 'max', '7.35'], ['Claude Opus 5.6', 'max', '16.03']
]);
assert.ok(terminal.remaining.some(r => r.model === 'gpt-6.2-sol' && r.score === 61.52 && r.score < terminal.bar));
assert.ok(boards.get('tb41').rows.some(r => r.model === 'deepseek-v4.1-flash' && r.effort === '1214 max' && r.score === 56.97));
assert.deepEqual(boards.get('arena').rows.filter(r => ['claude-opus-5-6', 'claude-sonnet-5-6'].includes(r.model))
  .map(r => [r.name, r.effort, r.score]), [['Claude Opus 5.6', 'medium', 1495], ['Claude Sonnet 5.6', 'medium', 1493]]);
assert.ok(boardModels('arena').has('claude-opus-5-5') && boardModels('arena').has('claude-opus-5-6'));
assert.ok(!boardModels('arena').has('claude-sonnet-5-5') && boardModels('arena').has('claude-sonnet-5-6'));
assert.ok(boardModels('arc2').has('claude-opus-5-6') && !boardModels('arc2').has('claude-opus-5-5'));
// On GDPval-AA, Opus 5.5 max (1866.27) leads Opus 5.6 max (1765.79), so it stays the hard research pick.
assert.ok(boardModels('gdpval').has('claude-opus-5-5') && boardModels('gdpval').has('claude-opus-5-6'));
for (const task of ['research', 'knowledge-work'])
  for (const access of ['any', 'claude-code']) {
    const hard = selectModels(boards.get(policy.tasks.find(t => t.id === task).board),
      policy.difficulties.find(d => d.id === 'hard'), access, null);
    assert.deepEqual([hard.winner?.model, hard.winner?.effort, hard.priced.length], ['claude-opus-5-5', 'max', 1],
      `${task}/hard/${access}`);
  }

const withoutObservations = finderBoards(policy, { ...atlas, benchmarks: {} }, { ...dial, creativeBoards: [] }, prices, routing);
for (const board of withoutObservations.values())
  assert.match(selectModels(board, policy.difficulties[0], 'any', null).reason, /No current model has a row/);
const dialRung = dial.classes.find(c => c.id === 'feature-logic').ladders.codex.rungs.find(r => r.cost.low != null);
assert.equal(acceptedCost(dial, 'feature-logic', dialRung).low, dialRung.cost.low);

const session = await launchBrowser({ name: 'model finder' });
const { server, base } = await serveFinder();
const { client, evaluate } = session;
console.log('Loopback finder:', base);
const errors = [];
client.on('Runtime.exceptionThrown', event => errors.push(event.exceptionDetails.text));
const ready = () => session.waitUntil('findings', "document.querySelector('#finder:not([hidden])')");
const set = (id, value) => evaluate(`{
  const field = document.getElementById(${JSON.stringify(id)});
  field.value = ${JSON.stringify(String(value))};
  field.dispatchEvent(new Event('input', { bubbles: true }));
}`);
const readCards = () => evaluate(`Array.from(document.querySelectorAll('.pick'), p => ({
  key: p.dataset.row, title: p.querySelector('h3').innerText,
  url: p.querySelector('.source a')?.href, source: p.querySelector('.source')?.innerText,
  price: p.querySelector('.expense strong')?.innerText,
  missing: p.querySelector('.expense .missing')?.textContent, score: p.querySelector('.measure strong').innerText,
  monthly: p.querySelector('.expense .monthly')?.textContent,
  setting: p.querySelector('.setting').textContent, detail: p.querySelector('.citation').innerText
}))`);
const display = value => '$' + value.toLocaleString('en-US', { maximumFractionDigits: 4 });
const money = v => v < .1 ? display(v) : '$' + v.toFixed(2);
async function checkPicks(task, level, access = 'any', budget = null, volume = null) {
  const cards = await readCards();
  assert.ok(await evaluate(`Array.from(document.querySelectorAll('.pick, .other')).every(row =>
    row.querySelectorAll('.lab-icon[role="img"][aria-label]').length === 1)`), 'one lab icon per finder row');
  const rows = evidenceRows(task.board);
  const best = Math.max(...rows.map(row => row.score));
  const bar = level === 'hard' ? best - 3 : best * (level === 'easy' ? .8 : .9);
  const eligible = rows.filter(row => {
    const listing = prices.models.find(m => m.modelId === row.model);
    return row.score >= bar && listing?.selectionStatus !== 'restricted'
      && !Object.keys(atlas.restricted).some(key => atlas.modelIds[key] === row.model)
      && (access === 'any' || lineup.get(row.model)[1] === access || (!listing?.testOnly && routes.get(row.model) === access));
  });
  const distinct = rows => rows.filter((r,i) => rows.findIndex(t => t.model === r.model) === i);
  const order = (a,b) => b.score - a.score || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const priced = distinct(eligible.filter(r => r.cost != null && (budget == null || r.cost <= budget))
    .sort((a,b) => a.cost - b.cost || order(a,b)));
  const scores = distinct(eligible.filter(r => r.cost == null && !priced.some(p => p.model === r.model)).sort(order));
  const expected = [...priced.slice(0,3), ...scores.slice(0,3)];
  assert.deepEqual(cards.map(c => c.key), expected.map(r => r.key), [task.id,level,access,budget].join('/'));
  if (!cards.length) assert.ok(await evaluate("document.querySelector('.insight').innerText.length > 0"));
  for (const [i,row] of expected.entries()) {
    const card = cards[i];
    assert.equal(card.title, lineup.get(row.model)[0]);
    assert.ok(card.setting);
    assert.ok(card.score.startsWith(row.score.toLocaleString('en-US',{maximumFractionDigits:2})));
    assert.equal(card.url, row.url);
    assert.match(card.source, /\d{4} · /);
    if (row.cost == null) {
      assert.equal(card.price, undefined);
      assert.equal(card.missing, budget == null ? 'No task price' : 'Budget unverified');
    } else {
      const rounded = money(row.cost);
      const roundedValue = Number(rounded.slice(1));
      const expectedPrice = roundedValue < row.cost || (budget != null && roundedValue > budget) ? '$' + row.cost : rounded;
      assert.ok(card.price.endsWith(expectedPrice));
      assert.equal(card.missing, undefined);
    }
    if (volume != null && row.cost != null) assert.equal(card.monthly, money(row.cost * volume) + ' / month · ' + volume.toLocaleString('en-US') + (policy.boards[task.board].cost === 'publishedTask' ? ' benchmark tasks' : ' solved benchmark tasks'));
    else assert.equal(card.monthly,undefined);
  }
  return { priced: priced.length, scores: scores.length };
}

const parityProject = await mkdtemp(join(tmpdir(), 'finder-parity-'));
const projectFile = join(parityProject, 'FinderParity.csproj');
const libraryProject = resolve(import.meta.dirname, '../src/TokenEconomy/TokenEconomy.csproj');
await writeFile(projectFile, `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework><Nullable>enable</Nullable></PropertyGroup>
  <ItemGroup><ProjectReference Include="${libraryProject}" /></ItemGroup>
</Project>`);
let compiledSnippet;
async function checkExport(task, level, budget, volume = null, access = 'any') {
  await checkPicks(task, level, access, budget, volume);
  const { snapshot, snippet } = await evaluate(`(async () => ({
    snapshot: await (await fetch(document.querySelector('#export').href)).json(),
    snippet: document.querySelector('#snippet').textContent
  }))()`);
  const cards = await readCards();
  assert.equal(snapshot.task, task.id);
  assert.equal(snapshot.budget, budget);
  assert.equal(snapshot.access, access);
  assert.equal(snapshot.asOf, atlas.asOf);
  const rows = evidenceRows(task.board);
  const scoped = rows.filter(row => access === 'any' || lineup.get(row.model)[1] === access
    || (!prices.models.find(m => m.modelId === row.model)?.testOnly && routes.get(row.model) === access));
  assert.deepEqual(snapshot.rows.map(r => [r.id, r.model, r.score, r.cost]), scoped.map(r => [r.key, r.model, r.score, r.cost]));
  const best = Math.max(...rows.map(r => r.score));
  assert.equal(snapshot.target, level === 'hard' ? best - 3 : best * (level === 'easy' ? .8 : .9));
  assert.equal(snapshot.unit, policy.boards[task.board].cost === 'publishedTask' ? 'USD/task' : 'USD/solve');
  await writeFile(join(parityProject, 'finder.json'), JSON.stringify(snapshot, null, 2));
  if (compiledSnippet == null) await writeFile(join(parityProject, 'Program.cs'), snippet);
  else assert.equal(snippet, compiledSnippet);
  const args = ['run', '--project', projectFile, ...(compiledSnippet == null ? [] : ['--no-build'])];
  console.log('$ cd ' + parityProject + ' && dotnet ' + args.join(' '));
  const output = execFileSync('dotnet', args, { cwd: parityProject, encoding: 'utf8', timeout: 180000 });
  compiledSnippet = snippet;
  const lines = output.trim().split(/\r?\n/);
  const limitIndex = lines.findIndex(line => line.startsWith('Limit: '));
  assert.ok(limitIndex >= 0, output);
  assert.equal(lines[limitIndex], 'Limit: ' + (budget ?? 'none'));
  const actual = lines.slice(limitIndex + 1, -1).map(line => line.split(' · '));
  assert.equal(lines.at(-1) === 'No qualifying price for this selection.', !cards.some(c => c.price));
  const expected = cards.map(card => {
    const row = snapshot.rows.find(r => r.id === card.key);
    assert.equal(card.setting, row.effort || 'Unspecified');
    return [card.key, row.model, row.effort ?? '', row.cost == null ? row.score : row.cost, row.cost == null
      ? 'no task price' + (budget == null ? '' : ' (budget unverified)') : snapshot.unit];
  });
  assert.deepEqual(actual.map(([id, model, effort, value, missing]) => missing
    ? [id, model, effort, Number(value), missing]
    : [id, model, effort, Number(value.split(' ')[0]), value.split(' ')[1]]), expected);
  console.log(task.id + '/' + level + ' budget=' + budget + ' — ' + lines.slice(limitIndex).join(' | '));
}

// Check text against its containing box, including controls whose native text can clip
// without making the document wider.
function layoutIssues() {
  const issues = [];
  if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow');
  if ((document.querySelector('.pick h3') || document.querySelector('.insight')).getBoundingClientRect().bottom > innerHeight) issues.push('result below fold');
  const ctx = document.createElement('canvas').getContext('2d');
  for (const select of document.querySelectorAll('select')) {
    if (!select.checkVisibility()) continue;
    const style = getComputedStyle(select);
    ctx.font = style.font;
    if (ctx.measureText(select.selectedOptions[0].textContent).width > select.clientWidth
      - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 16) issues.push(select.id);
  }
  for (const el of document.querySelectorAll('main h3, main dt, main dd, main p, main label, main summary')) {
    if (el.checkVisibility() && el.scrollWidth > el.clientWidth + 1) issues.push(el.textContent);
  }
  return issues;
}

try {
  await session.navigate(base + 'finder/');
  await ready();
  assert.equal(await evaluate('task.value'), 'feature-logic');
  assert.match(await evaluate("document.querySelector('#threshold').textContent"), /Target 63\.27% · Best 70\.3%/);
  assert.deepEqual((await readCards()).map(c => c.title), ['Claude Sonnet 5.6', 'GPT-6.3 Astra', 'Claude Opus 5.6']);
  const coverage = () => evaluate("document.querySelector('#cards').lastElementChild.innerText");
  const gaps = await coverage();
  assert.match(gaps, /^Not measured on this benchmark: .*GPT-6 Cyber/);
  assert.doesNotMatch(gaps, /Claude (Opus|Sonnet) 5\.[56]|GPT-6.2 Sol/);
  await set('access', 'codex');
  await set('budget', 0);
  assert.equal(await coverage(), gaps);
  // No live task has complete coverage. Exercise a fully measured lineup through the real page.
  const fixture = await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    const load = window.fetch;
    window.fetch = async (...args) => {
      const response = await load(...args);
      if (!response.url.endsWith('/cost-frontier.json')) return response;
      const data = await response.json();
      data.current = ['opus-5.6', 'sonnet-5.6', 'astra-6.3', 'sol-6.2'];
      return Response.json(data);
    };` });
  await session.navigate(base + 'finder/');
  await ready();
  assert.doesNotMatch(await evaluate("document.querySelector('#cards').innerText"), /Not measured on this benchmark/);
  await set('task', 'vision');
  assert.match(await coverage(), /Not measured on this benchmark: GPT-6.3 Astra/);
  await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: fixture.identifier });
  for (const [width, height] of [[1280, 900], [390, 844]]) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    for (const expanded of [false, true]) {
      await session.navigate(base + 'finder/' + (expanded ? '?tasks=100' : ''));
      await ready();
      assert.equal(await evaluate("document.querySelector('#constraints').open"), expanded);
      for (const task of policy.tasks) {
        await set('task', task.id);
        for (const { id } of policy.difficulties) {
          await set('difficulty', id);
          await checkPicks(task, id, 'any', null, expanded ? 100 : null);
          assert.deepEqual(await evaluate('(' + layoutIssues + ')()'), [],
            `${task.id}/${id} at ${width}px, more options ${expanded ? 'open' : 'closed'}`);
        }
      }
    }
  }
  // Compare every task and CLI with independent evidence counts, including the global floor.
  const cliAccesses = ['any', ...routing.providers.map(p => p.cliId)];
  const countByScope = new Map();
  for (const access of cliAccesses) {
    await session.navigate(base + 'finder/?access=' + access);
    await ready();
    for (const task of policy.tasks) {
      await set('task', task.id);
      const counts = await checkPicks(task, 'normal', access);
      countByScope.set(task.id + '/' + access, counts);
      if (access === 'any') {
        for (const cli of cliAccesses.slice(1)) {
          const result = selectModels(boards.get(task.board), policy.difficulties[1], cli, null);
          if (!result.priced.length) {
            const option = await evaluate(`Array.from(access.options).find(o => o.value === ${JSON.stringify(cli)}).textContent`);
            assert.match(option, / · (no price|over limit|below target|restricted|test only|access excluded|no evidence)$/);
          }
        }
      }
      if (access !== 'any' && !counts.priced) {
        assert.ok(await evaluate("!document.querySelector('#access-reason').hidden && document.querySelector('#access-reason').textContent.length > 20"));
        assert.ok(await evaluate("access.selectedOptions[0].textContent.includes(' · ')"));
      }
    }
    await session.navigate(await evaluate("document.querySelector('#coverage-link').href"));
    await session.waitUntil('coverage rows', "document.querySelector('#counts tr')");
    const rows = await evaluate("Array.from(document.querySelectorAll('#counts tr'), r => [r.dataset.task, r.cells[1].firstChild.textContent, r.cells[2].textContent])");
    assert.equal(rows.length, 17);
    for (const [id, filtered, baseline] of rows) {
      const expected = countByScope.get(id + '/' + access);
      const defaultCounts = countByScope.get(id + '/any');
      assert.equal(filtered, expected.priced + ' / ' + expected.scores);
      assert.equal(baseline, defaultCounts.priced + ' / ' + defaultCounts.scores);
    }
    const scopedTotal = policy.tasks.filter(t => countByScope.get(t.id + '/' + access).priced >= 3).length;
    const baselineTotal = policy.tasks.filter(t => countByScope.get(t.id + '/any').priced >= 3).length;
    assert.equal(await evaluate("document.querySelector('#result').textContent"),
      'Filtered: ' + scopedTotal + ' of 17 tasks have three priced models. Baseline: ' + baselineTotal + ' of 17.');
  }
  for (const [width, height] of [[1280, 900], [390, 844]]) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await session.navigate(base + 'finder/?task=vision&difficulty=hard&access=antigravity&budget=0&tasks=10');
    await ready();
    assert.match(await evaluate("document.querySelector('#access-reason').textContent"), /test-only/);
    assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
    await evaluate("document.querySelector('#lookup').open = true");
    await set('model-lookup', 'GPT-6.3 Astra');
    assert.match(await evaluate("document.querySelector('#lookup-results').textContent"), /15 Dec(ember)? 2026 Chartography dataset has no comparable observation/);
    await set('model-lookup', 'Claude Fable 5.2');
    assert.match(await evaluate("document.querySelector('#lookup-results').textContent"), /Restricted access.*Excluded by access filter/);
    await set('model-lookup', 'GPT-6.3 Astra');
    if (results) {
      await evaluate("document.querySelector('#lookup').scrollIntoView()");
      const shot = await client.send('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(results, 'finder-lookup-' + width + '.png'), Buffer.from(shot.data, 'base64'));
    }
    await session.navigate(await evaluate("document.querySelector('#coverage-link').href"));
    await session.waitUntil('coverage rows', "document.querySelector('#counts tr')");
    assert.match(await evaluate("document.querySelector('#scope').textContent"), /Near best · Antigravity CLI.*USD limit \$0/);
    assert.match(await evaluate("document.querySelector('#selected-task').textContent"), /Vision · Filtered 0 \/ 0 · Baseline/);
    const baseline = countByScope.get('vision/any');
    assert.equal(await evaluate("document.querySelector('[data-task=vision]').cells[2].textContent"), baseline.priced + ' / ' + baseline.scores);
    assert.equal(await evaluate("document.querySelector('[data-task=vision]').cells[1].textContent"), '0 / 0');
    assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
    assert.ok(await evaluate("document.querySelector('#selected-task').getBoundingClientRect().bottom <= innerHeight"));
    if (results) {
      const shot = await client.send('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(results, 'coverage-scoped-' + width + '.png'), Buffer.from(shot.data, 'base64'));
    }
    await session.navigate(await evaluate("document.querySelector('#return-finder').href"));
    await ready();
    assert.deepEqual(await evaluate("[task.value,difficulty.value,access.value,budget.value,tasks.value]"),
      ['vision', 'hard', 'antigravity', '0', '10']);
  }
  await session.navigate(base + 'finder/?task=feature-logic&difficulty=easy&access=codex&budget=2.00&tasks=275');
  await ready();
  const scopedFeature = await checkPicks(policy.tasks.find(t => t.id === 'feature-logic'), 'easy', 'codex', 2, 275);
  await session.navigate(await evaluate("document.querySelector('#coverage-link').href"));
  await session.waitUntil('coverage rows', "document.querySelector('#counts tr')");
  assert.equal(await evaluate("document.querySelector('[data-task=feature-logic]').cells[1].textContent"),
    scopedFeature.priced + ' / ' + scopedFeature.scores);
  await session.navigate(await evaluate("document.querySelector('[data-task=feature-logic] a').href"));
  await ready();
  assert.deepEqual(await evaluate("[task.value,difficulty.value,access.value,budget.value,tasks.value]"),
    ['feature-logic', 'easy', 'codex', '2.00', '275']);
  // Follow the candidate site's actual links, with all displayed candidates in
  // finder order (including the score-only group and creative benchmark rows).
  for (const task of policy.tasks) {
    await session.navigate(base + 'finder/?task=' + task.id);
    await ready();
    const cards = await readCards();
    const comparison = await evaluate("document.querySelector('#compare').href");
    assert.equal(await evaluate("document.querySelector('#compare').hidden"), !cards.length);
    if (!cards.length) continue;
    const url = new URL(comparison);
    assert.deepEqual(url.searchParams.getAll('observation'), cards.map(card => card.key));
    assert.equal(url.searchParams.get('board'), task.board);
    if (task.id === 'summary') {
      assert.equal(cards.length, 1);
      assert.match(await evaluate("document.querySelector('#compare').textContent"), /evidence/);
    }
    if (task.id === 'research') assert.equal(cards.length, 3);
    if (task.id === 'hard') assert.equal(cards.length, 2);
    if (task.id === 'review-decision') {
      const astra = cards.find(card => card.title === 'GPT-6.3 Astra');
      assert.equal(astra.setting, 'high');
      assert.equal(astra.price, '$1.950968115');
    }
    const compareReady = () => session.waitUntil('saved observations', "document.querySelector('#compare-content [data-observation]')");
    const compared = () => evaluate(`Array.from(document.querySelectorAll('#compare-content [data-observation]'), r => ({
      key: r.dataset.observation, title: r.querySelector('th').firstChild.textContent,
      setting: r.cells[1].textContent, score: r.cells[2].textContent,
      price: r.cells[3].textContent, url: r.cells[4].querySelector('a').href
    }))`);
    const expected = cards.map(c => ({ key: c.key, title: c.title, setting: c.setting, score: c.score,
      price: c.price ?? 'No task price', url: c.url }));
    await session.navigate(comparison);
    await compareReady();
    assert.deepEqual(await compared(), expected, task.id);
    assert.ok(await evaluate("document.querySelector('#compare-basis').textContent.includes('Balanced · Any API')"));
    const unit = { publishedTask: 'USD / task', perAttempt: 'USD / solved task', unavailable: 'Task price unavailable' }[policy.boards[task.board].cost];
    assert.equal(await evaluate("document.querySelector('#compare-content thead th:nth-child(4)').textContent"), unit);
    assert.ok(await evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'), task.id + ' comparison overflow');
    await session.navigate(await evaluate('location.href'));
    await compareReady();
    assert.deepEqual(await compared(), expected, task.id + ' reload');
    const returnUrl = await evaluate("document.querySelector('#selection a').href");
    await session.navigate(returnUrl);
    await ready();
    assert.deepEqual(await readCards(), cards, task.id + ' return');
  }
  await session.navigate(base);
  await session.waitUntil('homepage boards', "!document.querySelector('#board').disabled");
  await set('board', 'arc2');
  await evaluate("document.querySelector('#board').dispatchEvent(new Event('change'))");
  await session.navigate(await evaluate("document.querySelector('#finder-link').href"));
  await ready();
  assert.equal(await evaluate("document.querySelector('#task').value"), 'reasoning');
  await session.navigate(base + 'finder/');
  await ready();

  await set('tasks', '');
  await evaluate("document.querySelector('#constraints').open = false");
  await set('task', 'review-decision');
  await set('difficulty', 'easy');
  const dialCard = (await readCards())[0];
  const dialRow = atlas.benchmarks.aa502.rows[atlas.benchmarks.aa502.evidence.findIndex(f => f.id === dialCard.key)];
  const rung = Object.values(dial.classes.find(c => c.id === 'review-decision').ladders)
    .flatMap(l => l.rungs).find(r => r.model === atlas.modelIds[dialRow[0]] && r.effort === dialRow[1]);
  assert.ok(dialCard.detail.includes('Dial estimate / accepted task ' + display(rung.cost.low)));

  const feature = policy.tasks.find(task => task.id === 'feature-logic');
  await set('task', feature.id);
  await set('difficulty', 'normal');
  for (const access of ['claude-code', 'codex', 'antigravity', 'google', 'openai', 'anthropic']) {
    await set('access', access);
    await checkPicks(feature, 'normal', access);
  }
  await set('access', 'codex');
  await set('tasks', 275);
  await set('budget', 2);
  await checkPicks(feature, 'normal', 'codex', 2, 275);
  const shared = await evaluate('location.href');
  const before = await readCards();
  await session.navigate('about:blank');
  await session.navigate(shared);
  await ready();
  assert.deepEqual(await readCards(), before);
  assert.deepEqual(await evaluate("[task.value,difficulty.value,access.value,budget.value,tasks.value]"),
    ['feature-logic', 'normal', 'codex', '2', '275']);
  // TE-125 refreshed Chartography: the old $0.13 boundary now admits two
  // cheaper models. Keep checking that cap against the current export, then
  // exercise explicit adjustment at the new cheapest setting's boundary.
  const vision = policy.tasks.find(t => t.id === 'vision');
  await session.navigate(base + 'finder/?task=vision&difficulty=easy&budget=0.13');
  await ready();
  await checkExport(vision, 'easy', .13);
  assert.equal(await evaluate('budget.valueAsNumber'), .13);
  assert.equal(await evaluate("document.querySelector('#admit-price')"), null);
  const visionCards = await readCards();
  await session.navigate(await evaluate('location.href'));
  await ready();
  assert.equal(await evaluate('budget.valueAsNumber'), .13);
  assert.deepEqual(await readCards(), visionCards);
  // The actual downloaded snapshot and displayed C# must agree with the web cards.
  for (const [id, level, cap, next] of [
    ['review-decision', 'normal', 1.95, '1.96'],
    ['vision', 'easy', .01, '0.02'],
    ['research', 'normal', .16, '0.17'],
    ['feature-logic', 'normal', 7.29, '7.30']
  ]) {
    const task = policy.tasks.find(t => t.id === id);
    await session.navigate(base + 'finder/?task=' + id + '&difficulty=' + level + '&budget=' + cap);
    await session.waitUntil('finder ready', "document.querySelector('#finder:not([hidden])')");
    await checkExport(task, level, cap);
    if (results) {
      const shot = await client.send('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(results, 'finder-limit-' + id + '.png'), Buffer.from(shot.data, 'base64'));
    }
    assert.equal(await evaluate('budget.valueAsNumber'), cap);
    assert.equal(await evaluate("document.querySelector('#admit-price').textContent"), 'Set limit to $' + next);
    const url = await evaluate('location.href');
    await session.navigate(url);
    await session.waitUntil('finder ready', "document.querySelector('#finder:not([hidden])')");
    assert.equal(await evaluate('budget.valueAsNumber'), cap);
    if (id === 'feature-logic') assert.match(await evaluate("document.querySelector('#cards').innerText"), /gap \$0\.007357/);
    await evaluate("document.querySelector('#admit-price').click()");
    assert.equal(await evaluate('budget.value'), next);
    assert.equal(new URL(await evaluate('location.href')).searchParams.get('budget'), next);
    await checkExport(task, level, Number(next));
    const first = (await readCards())[0];
    const exactCost = evidenceRows(task.board).find(r => r.key === first.key).cost;
    await set('budget', exactCost);
    await checkExport(task, level, exactCost);
    await session.navigate(await evaluate('location.href'));
    await ready();
    assert.equal(await evaluate('budget.valueAsNumber'), exactCost);
    assert.equal((await readCards())[0].key, first.key);
  }
  await session.navigate(base + 'finder/?task=vision&difficulty=normal');
  await ready();
  await checkExport(policy.tasks.find(t => t.id === 'vision'), 'normal', null);
  await session.navigate(shared);
  await ready();
  await checkExport(feature, 'normal', 2, 275, 'codex');
  await session.navigate(base + 'finder/?tasks=100');
  await ready();
  await checkExport(feature, 'normal', null, 100);
  await evaluate("document.querySelector('#bill').open = true");
  if (results) {
    await evaluate("document.querySelector('#bill').scrollIntoView()");
    const shot = await client.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(results, 'finder-custom-monthly.png'), Buffer.from(shot.data, 'base64'));
  }
  assert.match((await readCards())[0].monthly, /\$729\.74 \/ month · 100 solved benchmark tasks/);
  assert.match(await evaluate('formula.textContent'), /100 tasks\/month · 100,000 input and 10,000 output tokens\/task.*\$20\.50 \/ month/);
  await session.navigate(shared);
  await ready();
  await set('budget', 0);
  await checkPicks(feature, 'normal', 'codex', 0, 275);
  await set('budget', -1);
  assert.equal(await evaluate("document.querySelectorAll('.pick').length"), 0);
  await set('budget', '');
  await set('access', 'any');
  await set('tasks', 100);
  await evaluate("document.querySelector('#how').open = true; document.querySelector('#mappings').parentElement.open = true;");
  for (const task of policy.tasks) assert.ok((await evaluate("document.querySelector('#mappings').innerText")).includes(task.reason));
  await evaluate("document.querySelector('#how').open = false; window.scrollTo(0,0)");
  for (const [task, level, theme] of [['feature-logic', 'normal', 'light'], ['ui-visual', 'hard', 'dark'], ['summary', 'easy', 'light']]) {
    await set('task', task);
    await set('difficulty', level);
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    for (const width of [1280, 390]) {
      await client.send('Emulation.setDeviceMetricsOverride', { width, height: width === 390 ? 844 : 900, deviceScaleFactor: 1, mobile: false });
      assert.deepEqual(await evaluate('(' + layoutIssues + ')()'), [], `${task}/${level} at ${width}px`);
      if (results) {
        const shot = await client.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(join(results, 'finder-' + task + '-' + level + '-' + width + '.png'), Buffer.from(shot.data, 'base64'));
      }
    }
  }
  await client.send('Network.enable');
  await client.send('Network.setBlockedURLs', { urls: ['*/data/cost-frontier.json'] });
  await session.navigate(base + 'finder/');
  await session.waitUntil('explicit data failure', "document.querySelector('#loading')?.textContent.includes('Reload')");
  assert.equal(await evaluate("document.querySelector('.pick')"), null);
  await client.send('Network.setBlockedURLs', { urls: [] });
  await session.navigate(base + 'finder/');
  await ready();
  assert.deepEqual(errors, []);
  console.log('All 51 task/difficulty combinations at both widths, 17 finder comparison round trips, homepage reasoning link, access and budget filters, shared URL and responsive layouts passed.');
} catch (error) {
  throw new Error(await session.diagnostics(error));
} finally { await session.close(); server.close(); await rm(parityProject, { recursive: true, force: true }); }
