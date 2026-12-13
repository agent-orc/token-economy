import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { monthlyCost } from '../website/calculator/cost.mjs';
import { resolvePrice } from '../website/context-cost/model.mjs';
import { launchBrowser } from './headless-browser.mjs';

const root = resolve(import.meta.dirname, '..');
const site = join(root, 'website');
const results = process.env.JOB_RESULTS_DIR;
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
  browserFixture = fixtures.find(f => f.workload.prompt !== null && f.workload.cached > 0);
  assert.ok(browserFixture, 'A tiered catalogue fixture exercises explicit prompt size');
  parity = { asOf: at, models: models.size, fixtures: fixtures.length };
  console.log('Exact ComputeCost parity', parity);
} finally { await rm(tmp, { recursive: true, force: true }); }

const prefix = '/token-economy/';
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = resolve(site, path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(prefix) || !file.startsWith(site + sep)) throw new Error('Unknown resource');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
});

const usage = JSON.parse(await readFile(join(site, 'data/token-usage.json')));
const matrix = JSON.parse(await readFile(join(site, 'data/model-efficiency-matrix.json')));
const session = await launchBrowser({ name: 'workload cost calculator' });
const { client, evaluate } = session;
const errors = [];
client.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text));
const set = (id, value) => evaluate(`{
  const field = document.getElementById(${JSON.stringify(id)});
  field.value = ${JSON.stringify(String(value))};
  field.dispatchEvent(new Event('input', { bubbles: true }));
}`);
try {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  if (results) await mkdir(results, { recursive: true });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const url = origin + prefix + 'calculator/';
  await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.metrics = { lcpMs: 0, cls: 0 };
    new PerformanceObserver(list => { metrics.lcpMs = list.getEntries().at(-1).startTime; })
      .observe({type:'largest-contentful-paint', buffered:true});
    new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) metrics.cls += e.value; })
      .observe({type:'layout-shift', buffered:true});` });
  const metrics = [];
  for (const [width, height, theme] of [[1280, 900, 'light'], [1280, 900, 'dark'], [390, 844, 'light']]) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    await session.navigate(url);
    await session.waitUntil('rankings and paint', "!document.querySelector('#calculator').hidden && metrics.lcpMs");
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    const info = await evaluate(`(() => {
      const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
      const bytes = entries.filter(e => !e.name.endsWith('.json')).reduce((n, e) => n + e.transferSize, 0);
      return { ...metrics, bytes, pageWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
        external: entries.filter(e => !e.name.startsWith(location.origin + '/')).map(e => e.name) };
    })()`);
    assert.equal(info.pageWidth, info.clientWidth);
    assert.deepEqual(info.external, []);
    assert.ok(info.bytes > 0 && info.bytes <= 200000 && info.cls < .05, JSON.stringify(info));
    if (width === 1280) assert.ok(info.lcpMs < 1500, JSON.stringify(info));
    metrics.push({ width, theme, ...info });
    if (results) {
      const pageHeight = await evaluate('document.documentElement.scrollHeight');
      const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true,
        clip: { x: 0, y: 0, width, height: pageHeight, scale: 1 } });
      await writeFile(join(results, 'calculator-' + width + '-' + theme + '.png'), Buffer.from(shot.data, 'base64'));
    }
  }

  for (const [id, value] of Object.entries(browserFixture.workload)) await set(id, value);
  await evaluate(`model.value = ${JSON.stringify(browserFixture.model)}; model.dispatchEvent(new Event('change'))`);
  assert.ok((await evaluate('formula.textContent')).endsWith('= $'
    + new Intl.NumberFormat('en-US', { maximumFractionDigits: 12 }).format(browserFixture.expected) + ' / month'));
  const listed = await evaluate("Array.from(document.querySelectorAll('#chart .amount'), e => e.textContent)");
  const amounts = listed.map(label => Number(label.replace(/[$,]/g, '')));
  assert.deepEqual(amounts, [...amounts].sort((a, b) => a - b));
  for (const p of usage.byCard.taskTypes) {
    await set('preset', p.taskType);
    assert.equal(await evaluate('input.valueAsNumber + output.valueAsNumber'), p.medianTokens);
    assert.ok((await evaluate("document.querySelector('#preset-source a').href")).endsWith(usage.byCard.source.evidencePath));
  }
  await set('preset', 'bug');
  const board = 'terminal-bench-v4.1-official-native-agents';
  await set('benchmark', board);
  await set('effort', 'xHigh');
  await set('score', 61);
  const neonQualifies = () => evaluate(
    "Array.from(document.querySelectorAll('#chart li:not(.excluded) .row-head a')).some(a => a.textContent === 'Gemini 4 Neon')");
  assert.ok(await neonQualifies());
  await set('score', 62);
  assert.ok(!(await neonQualifies()));
  assert.ok(await evaluate("!Array.from(document.querySelector('#benchmark').options).some(o => o.value === 'terminal-bench-v4.1-google-neon-report')"));
  await set('score', 65);
  await set('effort', 'max');
  const expected = matrix.rows.filter(row => row.effortLevels.includes('max')
    && row.evidence.external.some(c => c.benchmarkId === board && c.effort === 'max' && c.score >= 65)
    && resolvePrice(prices.models.find(m => m.modelId === row.modelId), Date.now()));
  assert.ok(expected.length > 0);
  assert.deepEqual(new Set(await evaluate("Array.from(document.querySelectorAll('#chart li:not(.excluded) .row-head a'), a => a.textContent)")),
    new Set(expected.map(row => row.displayName)));
  assert.match(await evaluate("document.querySelector('#chart').innerText"), /below 65/);
  assert.match(await evaluate("document.querySelector('#chart').innerText"), /No measured score/);
  assert.match(await evaluate("document.querySelector('#chart').innerText"), /Effort unavailable/);
  await evaluate("document.querySelector('#table-button').focus()");
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 });
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.ok(await evaluate("document.querySelector('#chart-view').hidden"));
  assert.equal(await evaluate('rows.children.length'), parity.models);
  assert.ok(await evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'));
  await evaluate("document.querySelector('#rows tr:last-child th a').click()");
  const snapshot = () => evaluate(`({
    inputs: [...document.querySelectorAll('input, select')].map(e => [e.id, e.value]),
    formula: formula.innerText, table: !document.querySelector('#table-view').hidden,
    ranking: rows.innerText
  })`);
  const before = await snapshot();
  await client.send('Browser.grantPermissions', { origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
  await evaluate("document.querySelector('#copy').click()");
  await session.waitUntil('clipboard confirmation', "document.querySelector('#copy-status').textContent === 'Link copied.'");
  const shared = await evaluate('navigator.clipboard.readText()');
  assert.equal(shared, await evaluate('location.href'));
  await session.navigate('about:blank');
  await session.navigate(shared);
  await session.waitUntil('shared calculation restored', "!document.querySelector('#calculator').hidden");
  assert.deepEqual(await snapshot(), before);
  await set('cached', 101);
  assert.ok(await evaluate("!document.querySelector('#error').hidden && document.querySelector('#copy').disabled && document.querySelector('.comparison').hidden"));
  await set('cached', 100);
  await set('input', 10);
  assert.equal(await evaluate('preset.value'), 'custom');
  await set('tasks', 0);
  assert.ok(await evaluate("formula.textContent.endsWith('= $0 / month')"));
  assert.deepEqual(errors, []);
  if (results) await writeFile(join(results, 'calculator-metrics.json'), JSON.stringify({ parity, metrics }, null, 2));
  console.log('Calculator interactions, copy/reopen and budgets passed.', metrics);
} catch (error) {
  throw new Error(await session.diagnostics(error));
} finally { await session.close(); server.close(); }
