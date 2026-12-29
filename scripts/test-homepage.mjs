// Exercise the deployed entry point under its production path. Report cold, uncompressed transfers.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { runInNewContext } from 'node:vm';
import { launchBrowser } from './headless-browser.mjs';

const site = resolve(import.meta.dirname, '../website');
const prefix = '/token-economy/';
const results = process.env.JOB_RESULTS_DIR;
if (results) await mkdir(results, { recursive: true });
const mime = { '.html': 'text/html', '.svg': 'image/svg+xml', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' };
let failedFeed;
let dataGate;
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (!path.startsWith(prefix)) throw new Error('Unknown site');
    if (path === prefix + 'data/' + failedFeed) { res.writeHead(503).end(); return; }
    if (path.endsWith('.json')) await dataGate;
    const file = resolve(site, path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(site + sep)) throw new Error('Unknown resource');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
});
const data = JSON.parse(await readFile(resolve(site, 'data/cost-frontier.json')));
// The homepage follows the Atlas and the finder: the price catalogue can restrict a model too.
const catalogueRestricted = new Set(JSON.parse(await readFile(resolve(site, 'data/price-history.json'))).models
  .filter(model => model.selectionStatus === 'restricted').map(model => model.modelId));
const isRestricted = model => Boolean(data.restricted[model]) || catalogueRestricted.has(data.modelIds[model]);
{
  const homepage = JSON.parse(await readFile(resolve(site, 'data/homepage-benchmarks.json')));
  for (const [id, board] of Object.entries(homepage.benchmarks))
    for (const [model] of board.rows)
      assert.equal(Boolean(homepage.restricted[model]), isRestricted(model), id + ': restriction of ' + model);
  // Draw the frontier line with the shipped chart code and the homepage's own filter.
  for (const board of Object.values(homepage.benchmarks))
    board.evidence = board.evidence.map(index => ({ sourceUrl: board.sources[index] }));
  const window = {};
  runInNewContext(await readFile(resolve(site, 'cost-frontier/chart.js'), 'utf8'), { window });
  const chart = window.createFrontierChart(homepage);
  for (const id of Object.keys(homepage.benchmarks)) {
    const line = chart.frontier(chart.benchmarkPoints(id).filter(p => !p.restricted));
    const restricted = line.filter(p => isRestricted(p.model)).map(p => p.key);
    assert.equal(restricted.length, 0, id + ': restricted model on the frontier line: ' + restricted.join(', '));
  }
  const terminal = chart.frontier(chart.benchmarkPoints('tb41').filter(p => !p.restricted)).map(p => p.key);
  for (const point of ['astra-6.2|max', 'sonnet-5.6|max', 'opus-5.6|max'])
    assert.ok(terminal.includes(point), 'Terminal-Bench line: ' + terminal);
  assert.ok(!terminal.includes('carbon|high'));
}
const session = await launchBrowser({ name: 'homepage' });
const { client, evaluate } = session;
const errors = [];
client.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text));
try {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const home = 'http://127.0.0.1:' + server.address().port + prefix;
  await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.metrics = { lcpMs: 0, cls: 0, shifts: [] };
    new PerformanceObserver(list => { metrics.lcpMs = list.getEntries().at(-1).startTime; })
      .observe({type:'largest-contentful-paint', buffered:true});
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        metrics.cls += entry.value;
        metrics.shifts.push({ value: entry.value, startTime: entry.startTime,
          sources: entry.sources.map(({ node, previousRect, currentRect }) => ({
            node: node && [node.nodeName, node.id, node.getAttribute?.('class')].filter(Boolean).join(' '),
            previousRect: previousRect.toJSON(), currentRect: currentRect.toJSON()
          }))
        });
      }
    }).observe({type:'layout-shift', buffered:true});` });
  const { identifier: fallbackStyle } = await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(':root { --te-sans: sans-serif !important }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];` });
  const layout = `({
    innerHeight,
    gutter: getComputedStyle(document.documentElement).scrollbarGutter,
    headerX: document.querySelector('.site-header-main').getBoundingClientRect().x,
    entriesY: document.querySelector('.entries').getBoundingClientRect().y,
    moreY: document.querySelector('.shortlist .more').getBoundingClientRect().y
  })`;
  const report = [];
  const viewports = [[1280, 900], [390, 844]];
  const variants = [true, false].flatMap(fallback => viewports.flatMap(([width, height]) =>
    ['light', 'dark'].map(theme => ({ width, height, theme, fallback }))));
  for (const { width, height, theme, fallback } of variants) {
    if (!fallback && width === 1280 && theme === 'light')
      await client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: fallbackStyle });
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    // Let Chrome paint the empty slots before any feed can populate them.
    let releaseData;
    dataGate = new Promise(resolve => { releaseData = resolve; });
    let before;
    try {
      await session.navigate(home);
      await session.waitUntil('paint before JSON', 'metrics.lcpMs && document.querySelector("#board").disabled');
      before = await evaluate(layout);
    } finally {
      releaseData();
      dataGate = undefined;
    }
    await session.waitUntil('picks, updates and paint', `document.querySelectorAll('.pick').length === 3
      && document.querySelector('#changes time') && !document.querySelector('[data-pending-content]') && metrics.lcpMs`);
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0))))');
    const info = await evaluate(`(() => {
      const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
      const bytes = entries.reduce((sum, e) => sum + e.transferSize, 0);
      const feeds = entries.filter(e => e.name.endsWith('.json'));
      const jsonBytes = feeds.reduce((n, e) => n + e.transferSize, 0);
      return { ...metrics, bytes: bytes - jsonBytes, jsonBytes, feeds: feeds.map(e => new URL(e.name).pathname),
        sans: getComputedStyle(document.documentElement).getPropertyValue('--te-sans').trim(), height: document.documentElement.scrollHeight,
        overflow: document.documentElement.scrollWidth > innerWidth, external: entries.filter(e => !e.name.startsWith(location.origin + '/')).map(e => e.name),
        brand: getComputedStyle(document.querySelector('.site-brand')).backgroundColor };
    })()`);
    const after = await evaluate(layout);
    const variant = width + 'px ' + theme + (fallback ? ' fallback sans' : '');
    console.log(variant, { cls: info.cls, jsonBytes: info.jsonBytes, lcpMs: info.lcpMs });
    assert.match(before.gutter, /\bstable\b/, variant + ': initial scrollbar gutter');
    assert.equal(after.headerX, before.headerX, variant + ': header shifted horizontally');
    if (before.entriesY < before.innerHeight) {
      assert.ok(Math.abs(after.entriesY - before.entriesY) < 1,
        `${variant}: entry links shifted vertically (before ${before.entriesY}, after ${after.entriesY})`);
    }
    if (before.moreY < before.innerHeight) {
      assert.ok(Math.abs(after.moreY - before.moreY) < 1,
        `${variant}: shortlist link shifted vertically (before ${before.moreY}, after ${after.moreY})`);
    }
    assert.ok(info.bytes > 0 && info.bytes <= 200000);
    assert.ok(info.jsonBytes > 0 && info.jsonBytes <= 350000, variant + ': JSON bytes ' + info.jsonBytes);
    assert.ok(info.feeds.includes(prefix + 'data/homepage-benchmarks.json'));
    assert.ok(!info.feeds.includes(prefix + 'data/cost-frontier.json'));
    assert.ok(info.feeds.includes(prefix + 'data/homepage-updates.json'));
    for (const full of ['effort-dial', 'price-history', 'routing-policy'])
      assert.ok(!info.feeds.includes(prefix + 'data/' + full + '.json'), variant + ': loads full ' + full + '.json');
    assert.equal(info.sans === 'sans-serif', fallback);
    if (width === 1280) assert.ok(info.lcpMs < 1500 && info.height <= 5000);
    assert.ok(info.cls < .01, variant + ': CLS ' + info.cls + ' ' + JSON.stringify(info.shifts));
    assert.ok(!info.overflow);
    assert.deepEqual(info.external, []);
    assert.equal(info.brand, 'rgba(0, 0, 0, 0)');
    report.push({ width, theme, fallback, ...info });
    if (results && !fallback) {
      const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true,
        clip: { x: 0, y: 0, width, height: info.height, scale: 1 } });
      await writeFile(resolve(results, 'homepage-' + width + '-' + theme + '.png'), Buffer.from(shot.data, 'base64'));
    }
  }
  if (results) await writeFile(resolve(results, 'homepage-metrics.json'), JSON.stringify(report, null, 2) + '\n');

  const boards = await evaluate("Array.from(document.querySelector('#board').options, option => option.value)");
  assert.deepEqual(boards, ['tb41', 'arc2', 'xpro']);
  const labelName = ([model, effort]) => data.models[model][0] +
    (effort === 'default' ? '' : ' ' + (effort === 'xhigh' ? 'xHigh' : effort));
  // Spacing alone makes the full Terminal-Bench winner too wide at 390px,
  // even when the host browser uses narrower glyphs.
  await evaluate(`{
    const style = document.createElement('style');
    style.id = 'wide-chart-text';
    style.textContent = '#plot text { letter-spacing: .08em } #plot .pt-label { letter-spacing: 20px }';
    document.head.append(style);
  }`);
  const chartCases = [
    ...[...viewports].reverse().map(([width, height]) => ({ width, height, wideText: true })),
    ...viewports.map(([width, height]) => ({ width, height, wideText: false }))
  ];
  for (const { width, height, wideText } of chartCases) {
    if (!wideText && width === 1280) await evaluate("document.getElementById('wide-chart-text').remove()");
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    for (const id of boards) {
      await evaluate(`{ const select = document.getElementById('board'); select.value = ${JSON.stringify(id)}; select.dispatchEvent(new Event('change')); }`);
      const rows = data.benchmarks[id].rows.filter(([model]) => !isRestricted(model));
      const perSolved = row => row[3] * (id === 'xpro' ? 26.22 : 1) / (row[2] / 100);
      const best = [...rows].sort((a, b) => b[2] - a[2] || perSolved(a) - perSolved(b))[0];
      const cutoff = .9 * best[2];
      const pick = rows.filter(row => row[2] >= cutoff).sort((a, b) => perSolved(a) - perSolved(b))[0];
      const geometry = await evaluate(`(() => {
        const boxes = selector => Array.from(document.querySelectorAll('#plot ' + selector),
          el => ({ ...el.getBoundingClientRect().toJSON(), name: el.textContent, fullName: el.getAttribute('aria-label') }));
        return { labels: boxes('.pt-label'), marks: [...boxes('.mark'), ...boxes('.ring')],
          plot: boxes('svg.main')[0] };
      })()`);
      const context = id + ' at ' + width + 'px' + (wideText ? ' with wide chart text' : '');
      const { labels, marks, plot } = geometry;
      const found = labels.map(label => label.name).join(', ') || '(none)';
      for (const row of new Set([best, pick])) {
        assert.ok(labels.some(label => (label.fullName || label.name) === labelName(row)),
          `${context}: missing ${labelName(row)}. Labels found: ${found}`);
      }
      assert.ok(labels.length > 0 && labels.length <= 4, context + ': label count ' + labels.length);
      const eligible = rows.filter(row => row === pick || !rows.some(other =>
        perSolved(other) <= perSolved(row) && other[2] >= row[2] && (perSolved(other) < perSolved(row) || other[2] > row[2])));
      for (const [i, label] of labels.entries()) {
        const message = context + ': ' + label.name;
        assert.ok(eligible.some(row => labelName(row) === (label.fullName || label.name)), message + ' is not eligible');
        assert.ok(label.width > 0 && label.height > 0 && label.left >= plot.left && label.right <= plot.right &&
          label.top >= plot.top && label.bottom <= plot.bottom, message + ' outside plot');
        for (const other of [...marks, ...labels.slice(0, i)]) {
          assert.ok(label.right <= other.left || label.left >= other.right ||
            label.bottom <= other.top || label.top >= other.bottom, message + ' overlaps ' + (other.name || 'a marker'));
        }
      }
      console.log(context, labels.length + ' collision-free labels');
      if (wideText) continue;
      assert.ok((await evaluate("document.querySelector('#mobile-pick').innerText")).includes(data.models[pick[0]][0]));
      assert.equal(await evaluate("document.querySelectorAll('.plot .pt').length"), rows.filter(row => row[2] > 0).length);
      assert.ok(await evaluate("document.querySelector('.plot .frontier').getAttribute('d').includes('L')"));
      await evaluate("document.querySelector('.plot .pt').focus()");
      assert.ok(await evaluate("!document.getElementById('tip').hidden && document.getElementById('tip').textContent.includes(' / ')"));
      await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape' });
      assert.ok(await evaluate("document.getElementById('tip').hidden"));
      await evaluate("document.querySelector('#show-table').click()");
      assert.equal(await evaluate("document.querySelectorAll('#table-view tbody tr').length"), rows.length);
      const firstCost = await evaluate("document.querySelector('#table-view tbody tr td:last-child').textContent");
      assert.ok(Math.abs(Number(firstCost.slice(1)) - Math.min(...rows.map(perSolved))) < .01, context);
      assert.match(await evaluate("document.querySelector('#fleet-pick').innerText"), /4\.57 \/ accepted task/);
      assert.ok(await evaluate("document.querySelector('#chart-view').hidden && !document.querySelector('#table-view').hidden"));
      await evaluate("document.querySelector('#show-chart').click()");
    }
  }
  const days = await evaluate("Array.from(document.querySelectorAll('#changes time'), t => t.dateTime)");
  assert.ok(days.length <= 5 && days.length > 0);
  assert.deepEqual(days, [...days].sort().reverse());
  assert.ok(days.every(day => day <= new Date().toISOString().slice(0, 10)));
  await session.navigate(home + '#matrix-results');
  await session.waitUntil('moved library matrix', "location.pathname.endsWith('/library.html') && location.hash === '#matrix-results' && document.querySelector('#matrix-results table')");
  failedFeed = 'homepage-benchmarks.json';
  await session.navigate(home);
  await session.waitUntil('chart failure isolated', "document.querySelector('#show-chart').disabled && document.querySelector('#changes time')");
  assert.deepEqual(errors, []);
  console.log('Homepage interaction, links, fallback and budget checks passed.');
} catch (error) {
  throw new Error(await session.diagnostics(error));
} finally {
  await session.close();
  server.close();
}
