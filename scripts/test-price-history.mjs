// Exercise the deployed price history under its production subpath, with cold transfers.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { launchBrowser } from './headless-browser.mjs';

const site = resolve(import.meta.dirname, '../website');
const prefix = '/token-economy/';
const results = process.env.JOB_RESULTS_DIR;
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' };
let fail = false;
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = resolve(site, path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(prefix) || !file.startsWith(site + sep)) throw new Error('Unknown resource');
    if (fail && path.endsWith('price-history.json')) { res.writeHead(503).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
});
const data = JSON.parse(await readFile(resolve(site, 'data/price-history.json')));
const session = await launchBrowser({ name: 'price-history' });
const { client, evaluate } = session;
const errors = [];
client.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.text));
const click = selector => evaluate('document.querySelector(' + JSON.stringify(selector) + ').click()');
const select = (id, value) => evaluate(`{const el = document.getElementById(${JSON.stringify(id)});
  el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('change'));}`);
try {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const page = 'http://127.0.0.1:' + server.address().port + prefix + 'price-history/';
  if (results) await mkdir(results, { recursive: true });
  await client.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.metrics = { lcpMs: 0, cls: 0 };
    new PerformanceObserver(list => { metrics.lcpMs = list.getEntries().at(-1).startTime; })
      .observe({type:'largest-contentful-paint', buffered:true});
    new PerformanceObserver(list => { for (const e of list.getEntries()) if (!e.hadRecentInput) metrics.cls += e.value; })
      .observe({type:'layout-shift', buffered:true});` });
  const report = [];
  for (const [width, height, theme] of [[1280, 900, 'light'], [1280, 900, 'dark'], [390, 844, 'light']]) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    await session.navigate(page);
    await session.waitUntil('tariff chart and comparison table', `document.querySelector('#price-plot svg')
      && document.querySelector('#capability-table:not([hidden]) tbody tr')
      && !document.querySelector('[data-pending-content]') && metrics.lcpMs`);
    const info = await evaluate(`(() => {
      const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
      const bytes = entries.reduce((sum, e) => sum + e.transferSize, 0);
      const jsonBytes = entries.filter(e => e.name.endsWith('.json')).reduce((n, e) => n + e.transferSize, 0);
      return { ...metrics, bytes: bytes - jsonBytes, jsonBytes, height: document.documentElement.scrollHeight,
        scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
        external: entries.filter(e => !e.name.startsWith(location.origin + '/')).map(e => e.name) };
    })()`);
    console.log(width, theme, info);
    assert.ok(info.bytes > 0 && info.bytes <= 200000 && info.jsonBytes > 0);
    if (width === 1280) assert.ok(info.lcpMs < 1500 && info.height <= 4000);
    assert.ok(info.cls < .05 && info.scrollWidth <= info.clientWidth);
    assert.deepEqual(info.external, []);
    assert.equal(await evaluate("document.querySelectorAll('main details[open]').length"), 0);
    report.push({ width, theme, ...info });
    if (results) {
      const shot = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true,
        clip: { x: 0, y: 0, width, height: info.height, scale: 1 } });
      await writeFile(resolve(results, 'price-history-' + width + '-' + theme + '.png'), Buffer.from(shot.data, 'base64'));
    }
  }
  if (results) await writeFile(resolve(results, 'price-history-metrics.json'), JSON.stringify(report, null, 2) + '\n');

  await select('provider', 'google');
  const google = data.models.filter(m => m.vendor === 'google');
  assert.equal(await evaluate("document.querySelectorAll('#price-plot .release').length"), google.length);
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#models option'), el => el.value).filter(v => !['*','changed'].includes(v)).sort()"),
    google.map(m => m.modelId).sort());
  await select('models', 'gemini-4-carbon');
  const periodTips = () => evaluate("Array.from(document.querySelectorAll('#price-plot .period'), a => a.dataset.tip)");
  assert.ok(await evaluate(`[...document.querySelectorAll('#price-plot .series-line')].every(path =>
    path.closest('a').querySelector('.marker') && path.closest('a').getAttribute('href'))`));
  const carbonTips = await periodTips();
  assert.equal(carbonTips.length, 2);
  assert.ok(await evaluate("!!document.querySelector('#price-plot .series-line[d*=\"V\"]')"));
  assert.ok(carbonTips[0].includes('$2 / million input tokens'));
  assert.ok(carbonTips[1].includes('$4 / million input tokens'));
  assert.ok(await evaluate("document.querySelector('#price-plot .release').dataset.tip.includes('No published price')"));
  await select('models', 'gemini-4-neon');
  const neonTips = await periodTips();
  assert.equal(neonTips.length, 1);
  assert.ok(neonTips[0].includes('$3 / million input tokens'));
  assert.equal(await evaluate("document.getElementById('price-reference').value"), 'gpt-6.2-sol');
  await select('provider', 'openai');
  await select('models', 'gpt-6.2-sol');
  const sol = data.models.find(m => m.modelId === 'gpt-6.2-sol');
  assert.ok((await periodTips()).at(-1).includes('$' + sol.history.at(-1).inputPerMTok + ' / million input tokens'));
  await click('[data-rate=output]');
  assert.ok((await periodTips()).at(-1).includes('$' + sol.history.at(-1).outputPerMTok + ' / million output tokens'));
  const marker = await evaluate(`(() => {
    const el = document.querySelector('#price-plot .release');
    el.scrollIntoView({block: 'center'});
    const r = el.getBoundingClientRect();
    return {x: r.x + r.width / 2, y: r.y + r.height / 2};
  })()`);
  await client.send('Input.dispatchMouseEvent', {type: 'mouseMoved', ...marker});
  assert.ok(await evaluate("!document.querySelector('#price-plot .tooltip').hidden"));
  await evaluate("document.querySelector('#price-plot .release').focus()");
  assert.ok(await evaluate("!document.querySelector('#price-plot .tooltip').hidden && document.querySelector('#price-plot .tooltip').textContent.includes('GPT-6.2 Sol')"));
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape' });
  assert.ok(await evaluate("document.querySelector('#price-plot .tooltip').hidden"));
  await click('#catalog [data-view=table]');
  assert.ok(await evaluate("document.querySelector('#price-plot').hidden && !document.querySelector('#price-table').hidden"));
  assert.equal(await evaluate("document.querySelectorAll('#price-table tbody tr').length"), sol.history.length + 1);
  assert.ok(await evaluate("document.querySelector('#price-table').innerText.includes('USD per million output tokens')"));
  const csv = await evaluate("fetch(document.querySelector('#price-csv').href).then(r => r.text())");
  assert.ok(csv.includes('USD / million output tokens') && csv.includes('"gpt-6.2-sol"') && !csv.includes('gemini-'));
  await click('#catalog [data-view=chart]');
  await click('#capability [data-view=chart]');
  assert.ok(await evaluate("!!document.querySelector('#capability-plot:not([hidden]) svg')"));
  await click('#capability [data-view=table]');
  assert.ok(await evaluate("document.querySelector('#capability-plot').hidden && !document.querySelector('#capability-table').hidden"));
  assert.equal(await evaluate("document.querySelectorAll('#capability-table tbody tr').length"), data.capabilityHistory.points.length);
  const benchCsv = await evaluate("fetch(document.querySelector('#capability-csv').href).then(r => r.text())");
  assert.ok(data.capabilityHistory.points.every(p => benchCsv.includes(String(p.usdPerPoint)) && benchCsv.includes(p.sourceUrl)));
  await session.navigate(page + '?bookmark#price-gpt-6.2-sol');
  await session.waitUntil('existing model bookmark opens evidence', "document.querySelector('#history').open && document.getElementById('price-gpt-6.2-sol')");
  fail = true;
  await session.navigate(page);
  await session.waitUntil('failed feed', "!document.querySelector('#load-error').hidden && document.querySelector('[data-rate=input]').disabled");
  fail = false;
  await session.navigate(page + '?retry');
  await session.waitUntil('recovered feed', `document.querySelector('#price-plot:not([hidden]) svg')
    && document.querySelector('#capability-table:not([hidden]) tbody tr')`);
  assert.equal(await evaluate("document.querySelectorAll('#capability-table tbody tr').length"), data.capabilityHistory.points.length);
  await click('#capability [data-view=chart]');
  await session.waitUntil('recovered charts', "document.querySelectorAll('.plot:not([hidden]) svg').length === 2");
  assert.deepEqual(errors, []);
  console.log('Price history interactions, exports, links, fallback and budgets passed.');
} catch (error) {
  throw new Error(await session.diagnostics(error));
} finally {
  await session.close();
  server.close();
}
