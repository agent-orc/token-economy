// Exercise the shared URL and real file downloads under the Pages deployment prefix.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, extname, sep } from 'node:path';
import { launchBrowser } from './headless-browser.mjs';

const site = resolve(import.meta.dirname, '../website');
const prefix = '/token-economy/';
const results = process.env.JOB_RESULTS_DIR;
const downloads = await mkdtemp(resolve(tmpdir(), 'te-models-'));
const mime = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html' };
let failFeed;
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (!path.startsWith(prefix)) throw new Error('Unknown site');
    if (failFeed && path.endsWith(failFeed)) { res.writeHead(503).end(); return; }
    const file = resolve(site, path.slice(prefix.length), path.endsWith('/') ? 'index.html' : '');
    if (!file.startsWith(site + sep)) throw new Error('Unknown path');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
});
const modelHistory = JSON.parse(await readFile(resolve(site, 'data/price-history.json')));
const session = await launchBrowser({ name: 'models explorer' });
const { client, evaluate } = session;
const errors = [];
client.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text));
const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const change = (id, value) => evaluate(`{ const e = document.getElementById(${JSON.stringify(id)});
  e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event(e.type === 'search' ? 'input' : 'change')); }`);
const ready = () => session.waitUntil('catalogue and final paint', `document.querySelector('.model-row') && metrics.lcpMs &&
  !document.querySelector('[data-pending-content]')`, { failure: "document.querySelector('#count').textContent.includes('unavailable') && 'feed failed'" });
const ids = () => evaluate("Array.from(document.querySelectorAll('.model-row'), r => r.dataset.id)");
const shot = async name => {
  if (!results) return;
  const { data } = await client.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(results, name + '.png'), Buffer.from(data, 'base64'));
};
const resize = (width, height) => client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
try {
  if (results) await mkdir(results, { recursive: true });
  await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
  const home = 'http://127.0.0.1:' + server.address().port + prefix + 'models/';
  await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.metrics = { lcpMs: 0, cls: 0 };
    new PerformanceObserver(list => { metrics.lcpMs = list.getEntries().at(-1).startTime; })
      .observe({type:'largest-contentful-paint', buffered:true});
    new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) metrics.cls += e.value; })
      .observe({type:'layout-shift', buffered:true});` });
  const report = [];
  for (const [width, height, theme] of [[1280, 900, 'dark'], [390, 844, 'light'], [1280, 900, 'light']]) {
    await resize(width, height);
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    await session.navigate(home);
    await ready();
    assert.ok(await evaluate(`Array.from(document.querySelectorAll('.model-row')).every(row =>
      row.querySelectorAll('.model-name .lab-icon[role="img"][aria-label]').length === 1)`), 'one lab icon per model');
    // Allow the observers to receive the frame that includes the joined table.
    await evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
    const info = await evaluate(`(() => {
      const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
      const bytes = entries.filter(e => !e.name.endsWith('.json')).reduce((n, e) => n + e.transferSize, 0);
      return { ...metrics, bytes, totalBytes: entries.reduce((sum,e) => sum + e.transferSize,0), models: document.querySelectorAll('.model-row').length, width: document.documentElement.clientWidth, overflowPx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        feeds: entries.filter(e => e.name.endsWith('.json')).length,
        external: entries.filter(e => !e.name.startsWith(location.origin + '/')).map(e => e.name) };
    })()`);
    console.log(width, theme, info);
    assert.deepEqual(new Set(await ids()), new Set(modelHistory.models.map(r => r.modelId)));
    assert.ok(info.lcpMs > 0 && (width !== 1280 || info.lcpMs < 1500));
    assert.ok(info.cls < .05 && info.overflowPx === 0);
    // TE-129 publishes the predecessor rows that still lead or add same-version scores (+24 KB of Atlas data).
    assert.ok(info.bytes > 0 && info.bytes <= 200000 && info.feeds === 3 && info.totalBytes < 720000,
      'models page transfer ' + info.totalBytes);
    assert.deepEqual(info.external, []);
    report.push({ viewport: width, theme, ...info });
    await shot('models-' + width + '-' + theme);
    if (width === 390) {
      assert.equal(await evaluate("getComputedStyle(document.querySelector('.model-row')).display"), 'grid');
      assert.equal(await evaluate("getComputedStyle(document.querySelector('.mobile-sort')).display"), 'flex');
      await evaluate("document.querySelector('.model-row').scrollIntoView({block:'center'})");
      await shot('models-mobile-card');
    }
  }

  assert.ok(await evaluate(`document.querySelector('.model-row [data-label="Cost / solved task"] a') !== null`));
  const atlas = JSON.parse(await readFile(resolve(site,'data/cost-frontier.json')));
  const tb = atlas.benchmarks.tb41.rows.filter(row => atlas.modelIds[row[0]] === 'gpt-6.2-sol')
    .sort((a,b) => b[2]-a[2] || a[3]-b[3])[0];
  const solved = await evaluate(`document.querySelector('[data-id="gpt-6.2-sol"] [data-label="Cost / solved task"] a').textContent`);
  assert.equal(solved, '$' + new Intl.NumberFormat('en-US',{maximumSignificantDigits:5}).format(tb[3]/(tb[2]/100)));
  await click('#frontier');
  await session.waitUntil('current tier', "document.querySelector('#frontier').getAttribute('aria-pressed') === 'true'");
  const matrix = JSON.parse(await readFile(resolve(site,'data/model-efficiency-matrix.json')));
  const currentTier = modelHistory.models.filter(m => m.lifecycleStatus === 'current'
    && matrix.rows.some(r => r.modelId === m.modelId && r.tier === 'frontier'));
  assert.deepEqual(new Set(await ids()), new Set(currentTier.map(m => m.modelId)));
  for (const query of ['Astra 6.3', '  6.3   ASTRA ', 'gpt-6.3-astra']) {
    await change('q', query);
    assert.deepEqual(await ids(), ['gpt-6.3-astra']);
  }
  await change('q', 'Astra Sol');
  assert.deepEqual(await ids(), []);
  await change('q', '');
  await click('#selectable');
  const selectable = currentTier.filter(m => m.selectionStatus === 'selectable' && !m.testOnly);
  assert.deepEqual(new Set(await ids()), new Set(selectable.map(m => m.modelId)));
  await session.navigate(await evaluate('location.href'));
  await ready();
  assert.deepEqual(new Set(await ids()), new Set(selectable.map(m => m.modelId)));
  await click('#reset-quick');
  await click('#columns-toggle');
  await click('#more-filters summary');
  await session.waitUntil('additional boards', "[...document.querySelector('#board').options].some(o => o.value === 'artificial-analysis-intelligence-index-v4.3.2')");
  await change('board','aa5');
  await change('q', 'gpt-6');
  await change('provider', 'OpenAI');
  await change('availability', 'selectable');
  assert.deepEqual(new Set(await ids()), new Set(['gpt-6.2-sol', 'gpt-6.2-astra']));
  await change('availability', 'test only');
  await change('costClass', 'economy');
  await click('#measured');
  await click('[data-sort=input]');
  const wanted = ['gpt-6-luna', 'gpt-6.1-terra'];
  assert.deepEqual(await ids(), wanted);
  await click('[data-sort=input]');
  const ordered = wanted.toReversed();
  assert.deepEqual(await ids(), ordered);
  for (const id of wanted) await click('[data-compare="' + id + '"]');
  await evaluate("document.querySelector('[data-open=\"gpt-6-luna\"]').focus()");
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 });
  await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.ok(await evaluate("document.activeElement.dataset.open === 'gpt-6-luna' && document.activeElement.ariaExpanded === 'true'"));
  await click('#open-compare');
  assert.equal(await evaluate("document.querySelectorAll('.charts figure').length"), 6);
  assert.equal(await evaluate("document.querySelectorAll('figure:first-child .bar-row').length"), 2);
  await evaluate("document.querySelector('[data-tip]').focus()");
  assert.match(await evaluate("getComputedStyle(document.activeElement, '::after').content"), /GPT-6 Luna/);
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape' });
  assert.equal(await evaluate("getComputedStyle(document.activeElement, '::after').content"), 'none');
  await shot('models-comparison');
  await click('#table');
  const copied = await evaluate('location.href');
  await session.navigate('about:blank');
  await session.navigate(copied);
  await ready();
  assert.equal(await evaluate('location.href'), copied);
  assert.deepEqual(await ids(), ordered);
  assert.deepEqual(await evaluate("['q','provider','availability','costClass','board','sort'].map(k => document.getElementById(k).value)"),
    ['gpt-6', 'OpenAI', 'test only', 'economy', 'aa5', 'input']);
  assert.ok(await evaluate("document.querySelector('#measured').checked && document.querySelector('[data-open=\"gpt-6-luna\"]').ariaExpanded === 'true'"));
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.comparison-table thead th'), e => e.textContent.trim())"), ['Metric','GPT-6 Luna','GPT-6.1 Terra']);
  assert.ok(await evaluate("document.querySelector('.detail a[href*=price-gpt-6-luna]') && document.querySelector('.detail a[href*=benchmark-detail]') !== null"));
  const board = 'artificial-analysis-intelligence-index-v4.3.2';
  await change('board', board);
  assert.deepEqual(await ids(), ['gpt-6-luna']);
  assert.equal(await evaluate("document.querySelector('.model-row [data-label=\"Cost / task\"] a').textContent"), '$0.07');
  assert.ok(await evaluate("document.querySelectorAll('.comparison-table thead th').length === 3"));
  await resize(390, 844);
  assert.ok(await evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'));
  await change('board', 'aa5');

  await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, eventsEnabled: true });
  for (const kind of ['json', 'csv']) {
    const complete = new Promise((resolveDownload, reject) => {
      const timer = setTimeout(() => { off(); reject(new Error('Download timeout')); }, 10000);
      const off = client.on('Browser.downloadProgress', e => {
        if (e.state === 'inProgress') return;
        off(); clearTimeout(timer);
        if (e.state === 'completed') resolveDownload(); else reject(new Error(e.state));
      });
    });
    await click('#' + kind);
    await complete;
    const content = await readFile(resolve(downloads, 'models.' + kind), 'utf8');
    if (kind === 'json') {
      const data = JSON.parse(content);
      assert.deepEqual(data.map(r => r['Model ID']), ordered);
      assert.equal(data[0]['Input (USD / million tokens)'], 1);
      assert.ok(data.every(r => r['Benchmark source'].startsWith('https://')));
    } else {
      const [, ...records] = content.split('\r\n');
      assert.deepEqual(records.map(line => line.split(',')[0]), ordered.map(id => '"' + id + '"'));
    }
  }
  await session.navigate(home);
  await ready();
  const first = (await ids()).slice(0, 5);
  for (const id of first.slice(0, 4)) await click('[data-compare="' + id + '"]');
  assert.ok(await evaluate(`document.querySelector('[data-compare="${first[4]}"]').disabled`));
  await click('#open-compare');
  await click('#table');
  assert.ok(await evaluate('document.documentElement.scrollWidth === document.documentElement.clientWidth'));
  await click('[data-remove="' + first[1] + '"]');
  assert.ok(await evaluate(`!document.querySelector('[data-compare="${first[4]}"]').disabled`));
  await change('q', 'gemini-4-carbon');
  assert.deepEqual(await ids(), ['gemini-4-carbon']);
  assert.equal(await evaluate("document.querySelector('[data-label=Input] a').textContent"), '$4');
  assert.equal(await evaluate(`document.querySelector('[data-label="Price checked"] a').textContent`), '10 Dec 2026');
  assert.equal(await evaluate(`document.querySelector('[data-label="Price checked"] a time').dateTime`), '2026-12-10');
  await change('board', 'arena');
  assert.ok(await evaluate("document.querySelector('[data-label=\"Text Arena\"] a') !== null"));
  await click('#measured');
  assert.deepEqual(await ids(), []);
  await click('#clear');
  assert.equal((await ids()).length, modelHistory.models.length);

  const legacy = new URL('../model-benchmarks/', home);
  await session.navigate(legacy.href);
  await session.waitUntil('meta refresh reaches the catalogue', "location.pathname.endsWith('/models/') && document.querySelector('#count')");
  await ready();
  assert.equal(await evaluate('location.pathname'), prefix + 'models/');
  legacy.search = new URLSearchParams({ benchmark: 'artificial-analysis-intelligence-index-v4.3.2',
    reference: 'gpt-6-luna', referenceEffort: 'max', compare: 'gpt-6-sol', compareEffort: 'max' });
  legacy.hash = 'assessment-gpt-6-luna';
  await session.navigate(legacy.href);
  await session.waitUntil('legacy comparison', "document.querySelector('#comparison-model')?.value === 'gpt-6-sol'");
  assert.equal(await evaluate("document.querySelector('#reference-model').value"), 'gpt-6-luna');
  assert.equal(await evaluate("document.querySelector('#reference-effort').value"), 'max');
  assert.equal(await evaluate('location.hash'), legacy.hash);

  const exact = new URL(home);
  const review = atlas.benchmarks.aa502;
  const high = review.rows.findIndex(([key, effort]) => atlas.modelIds[key] === 'gpt-6.3-astra' && effort === 'high');
  const id = review.evidence[high].id;
  exact.search = new URLSearchParams({ board: 'aa502', task: 'review-decision', difficulty: 'normal', access: 'any' });
  exact.searchParams.append('observation', id);
  exact.searchParams.append('observation', 'stale-observation');
  await session.navigate(exact.href);
  await session.waitUntil('exact and stale observations', "document.querySelectorAll('#compare-content [data-observation]').length === 2");
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#compare-content tbody tr'), r => r.dataset.observation)"), [id, 'stale-observation']);
  assert.equal(await evaluate("document.querySelector('#compare-content tbody tr').cells[1].textContent"), 'high');
  assert.equal(await evaluate("document.querySelector('#compare-content tbody tr').cells[3].textContent"), '$1.950968115');
  assert.match(await evaluate("document.querySelector('#compare-content tbody tr:last-child').innerText"), /Saved observation unavailable/);
  assert.equal(await evaluate('location.href'), exact.href);
  await session.navigate(await evaluate("document.querySelector('#selection a:last-child').href"));
  await ready();
  assert.ok((await ids()).includes('gpt-6.3-astra'));

  failFeed = 'model-benchmark-matrix.json';
  await session.navigate(home);
  await ready();
  await click('#more-filters summary');
  await session.waitUntil('optional detail failure', "document.querySelector('#detail-status').textContent.includes('unavailable')");
  await change('q','gpt-6.2-sol');
  assert.deepEqual(await ids(), ['gpt-6.2-sol']);
  failFeed = null;
  await click('#more-filters summary');
  await click('#more-filters summary');
  await session.waitUntil('detail retry', "document.querySelector('#detail-status').textContent === ''");
  assert.deepEqual(await ids(), ['gpt-6.2-sol']);
  failFeed = 'price-history.json';
  await session.navigate(home);
  await session.waitUntil('visible load failure', "document.querySelector('#count').textContent.includes('unavailable')");
  assert.ok(await evaluate("document.querySelector('#csv').disabled"));
  failFeed = false;
  await session.navigate(home);
  await ready();
  const fallback = await evaluate(`import('../lab-icon.js').then(({labIcon}) => {
    const host = document.createElement('div');
    host.innerHTML = labIcon('North Lab', 'Zebra Model');
    document.body.append(host);
    const icon = host.firstElementChild;
    const result = [icon.getAttribute('aria-label'), getComputedStyle(icon, '::before').content, icon.offsetWidth];
    host.remove();
    return result;
  })`);
  assert.equal(fallback[0], 'North Lab');
  assert.equal(fallback[1], '"Z"');
  assert.ok(fallback[2] > 0);
  assert.deepEqual(errors, []);
  if (results) await writeFile(resolve(results, 'models-metrics.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('Models filters, sorting, measured costs, comparison, downloads, shared URL, recovery and budgets passed.');
} catch (error) {
  throw new Error(await session.diagnostics(error));
} finally {
  await session.close();
  server.close();
  await rm(downloads, { recursive: true, force: true });
}
