import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { readJson, serveFinder } from './finder-test-site.mjs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { monthlyCost } from '../website/finder/cost.mjs';
import { resolvePrice } from '../website/context-cost/model.mjs';
import { launchBrowser } from './headless-browser.mjs';

const root = resolve(import.meta.dirname, '..');
const site = join(root, 'website');
const atlas = await readJson('data/cost-frontier.json');
const current = new Set(atlas.current.map(id => atlas.modelIds[id]));
const tmp = await mkdtemp(join(tmpdir(), 'calculator-parity-'));
const prices = JSON.parse(await readFile(join(site, 'data/price-history.json')));
let parity, browserFixture;
try {
  const path = join(tmp, 'expected.json');
  execFileSync('dotnet', ['run', '--file', 'scripts/calculator-fixtures.cs', '-c', 'Release', '--', path], { cwd: root, stdio: 'inherit' });
  const { at, fixtures } = JSON.parse(await readFile(path));
  const models = new Map(prices.models.map(model => [model.modelId, resolvePrice(model, Date.parse(at))]).filter(([, p]) => p));
  assert.deepEqual(new Set(fixtures.map(f => f.model)), new Set(models.keys()));
  for (const { model, workload, expected } of fixtures)
    assert.equal(monthlyCost(models.get(model), workload).monthly, expected, model + ' ' + JSON.stringify(workload));
  browserFixture = fixtures.find(f => current.has(f.model) && f.workload.prompt !== null && f.workload.cached > 0);
  assert.ok(browserFixture, 'A tiered catalogue fixture exercises explicit prompt size');
  parity = { asOf: at, models: models.size, fixtures: fixtures.length };
  console.log('Exact ComputeCost parity', parity);
} finally { await rm(tmp, { recursive: true, force: true }); }

const session = await launchBrowser({ name: 'calculator forward and monthly bill' });
const { server, base } = await serveFinder();
const { evaluate } = session;
const ready = () => session.waitUntil('finder ready', "location.pathname.endsWith('/finder/') && document.querySelector('#finder:not([hidden])')");
try {
  await session.navigate(base + 'calculator/');
  await ready();
  assert.equal(await evaluate('location.href'), base + 'finder/');
  const { workload, model, expected } = browserFixture;
  const query = new URLSearchParams({ preset: 'custom', model, ...workload, view: 'table' });
  await session.navigate(base + 'calculator/?' + query + '#method');
  await ready();
  assert.ok(await evaluate("location.hash === '#bill' && document.getElementById('bill').open"));
  for (const [id, value] of Object.entries({ model, ...workload }))
    assert.equal(await evaluate('document.getElementById(' + JSON.stringify(id) + ').value'), String(value));
  assert.ok((await evaluate('formula.textContent')).endsWith('= $'
    + new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 12 }).format(expected) + ' / month'));
  // The same whole-token workload entered as monthly totals keeps the per-request tier.
  await evaluate(`{ units.value='monthly'; input.value=${workload.input * workload.tasks}; output.value=${workload.output * workload.tasks};
    units.dispatchEvent(new Event('input',{bubbles:true})); }`);
  const monthlyUrl = await evaluate('location.href');
  await session.navigate('about:blank');
  await session.navigate(monthlyUrl);
  await ready();
  assert.ok((await evaluate('formula.textContent')).endsWith('= $'
    + new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 12 }).format(expected) + ' / month'));
  await evaluate("document.getElementById('prompt').value=''; units.dispatchEvent(new Event('input',{bubbles:true}))");
  assert.doesNotMatch(await evaluate('formula.textContent'), /= \$/);
  await evaluate("units.value='task'; units.dispatchEvent(new Event('input',{bubbles:true}))");
  const usage = await readJson('data/token-usage.json');
  for (const preset of usage.byCard.taskTypes) {
    await evaluate(`{ const p = document.getElementById('preset'); p.value = ${JSON.stringify(preset.taskType)};
      p.dispatchEvent(new Event('input', { bubbles: true })); }`);
    assert.equal(await evaluate('input.valueAsNumber + output.valueAsNumber'), preset.medianTokens);
    assert.ok((await evaluate("document.querySelector('#preset-source a').href")).endsWith(usage.byCard.source.evidencePath));
  }
  await evaluate("cached.value = '101'; cached.dispatchEvent(new Event('input', { bubbles: true }))");
  assert.doesNotMatch(await evaluate('formula.textContent'), /\$.*month/);
  await evaluate("cached.value = '100'; tasks.value = '0'; tasks.dispatchEvent(new Event('input', { bubbles: true }))");
  assert.match(await evaluate('formula.textContent'), /= \$0\.00 \/ month$/);
  const outsideBoard = prices.models.find(m => m.lifecycleStatus === 'current' && !current.has(m.modelId) && m.history.length);
  assert.ok(outsideBoard, 'A saved bill can use current inventory outside the Atlas lineup');
  const savedBill = base + 'calculator/?model=' + outsideBoard.modelId;
  await session.navigate(savedBill);
  await ready();
  assert.equal(await evaluate('model.value'), outsideBoard.modelId);
  assert.equal(await evaluate('tasks.value'), '');
  assert.match(await evaluate('formula.textContent'), /Enter tasks per month/);
  // The finder requires an explicit volume for per-task workloads.
  await session.navigate(savedBill + '&tasks=100');
  await ready();
  assert.equal(await evaluate('model.value'), outsideBoard.modelId);
  assert.equal(await evaluate('tasks.value'), '100');
  assert.ok((await evaluate('formula.textContent')).startsWith(outsideBoard.displayName + ' · '));
  await session.navigate(base + 'calculator/?model=retired-model&tasks=100');
  await ready();
  assert.match(await evaluate('formula.textContent'), /No current list price/);
  console.log('Legacy URLs, workload presets and tiered monthly bill passed.', parity);
} catch (error) {
  throw new Error(await session.diagnostics(error));
} finally { await session.close(); server.close(); }
