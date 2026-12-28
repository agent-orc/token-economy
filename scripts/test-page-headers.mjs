import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { launchBrowser } from './headless-browser.mjs';

const site = resolve(import.meta.dirname, '../website');
const prefix = '/token-economy/';
const prices = ['price-history', 'asOfUtc'];
// The expected date is read independently from each published feed.
const pages = {
  '': prices, 'models/': prices, 'finder/': ['cost-frontier', 'asOf'], 'price-history/': prices,
  'api/': null, 'cost-frontier/': ['cost-frontier', 'asOf'], 'context-cost/': prices,
  'routing-policy/': ['routing-policy', 'evidenceAsOfDate'],
  'task-class-routing/': ['task-class-recommendations', 'evidenceAsOfDate'],
  'code-review/': ['code-review', 'asOfUtc'], 'cap-forecast/': null,
  'provider-quota-dashboard/': null, 'research/': ['cost-frontier', 'asOf'],
  'evidence/agent-studio-usage/': ['token-usage', 'generatedAtUtc'],
  'human-friendly-language/': ['language-capabilities', 'asOfDate'],
  'task-complexity/': null, 'benchmarks/': ['benchmarks', 'generatedAtUtc'],
  'model-benchmarks/': null, 'calculator/': null, 'library.html': prices, '404.html': null,
  'models/benchmark-detail.html': ['model-benchmark-matrix', 'asOfUtc'],
  ...Object.fromEntries(['problem', 'data-plan', 'forecast-v1', 'architecture', 'slices']
    .map(name => ['cap-forecast/' + name + '.html', null])),
};
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = resolve(site, path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(prefix) || !file.startsWith(site + sep)) throw new Error('Unknown resource');
    let body = await readFile(file);
    // Inspect redirect pages themselves, before JavaScript or meta refresh navigates away.
    if (path === prefix + 'model-benchmarks/' || path === prefix + 'calculator/') {
      body = body.toString().replace(/<meta http-equiv="refresh"[^>]*>/i, '').replace(/<script>[^<]*location.replace[^<]*<\/script>/, '');
    }
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
});

function inspect() {
  const issues = [];
  const hero = document.querySelector('.page-hero');
  const box = selector => document.querySelector(selector).getBoundingClientRect();
  if (document.querySelectorAll('.page-hero').length !== 1 || !hero?.querySelector('h1')) return ['Missing or duplicate header'];
  if (Math.abs(box('.page-hero h1').left - box('.site-brand-mark').left) > 2) issues.push('Title and logo misaligned');
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) issues.push('Horizontal overflow');
  if (hero.querySelector('.page-freshness:not([hidden])')) {
    const stamp = box('.page-freshness'), lead = box('.page-hero-lead');
    if (innerWidth < 720 ? stamp.top < lead.bottom : stamp.left < lead.right) issues.push('Freshness placement');
  }

  const formatter = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  for (const time of document.querySelectorAll('time')) {
    if (!time.checkVisibility()) continue;
    if (!/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(time.dateTime) || !Number.isFinite(Date.parse(time.dateTime))
      || time.textContent !== formatter.format(new Date(time.dateTime)).replace('Sept', 'Sep')) issues.push('Invalid time: ' + time.outerHTML);
  }
  // Inspect rendered text independently of <time> so a raw date in a table or paragraph fails too.
  const text = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const date = /(?<![\w/.-])(?:\d{4}-\d\d-\d\d|\d{1,2} [A-Z][a-z]+ \d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4}|\d{1,2}\/\d{1,2}\/\d{4})(?![\w/-])/;
  while (text.nextNode()) {
    const node = text.currentNode, parent = node.parentElement;
    if (parent.closest('time, pre, code, script, style, noscript') || !date.test(node.data)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    // SVG axis labels use <text>, since HTML <time> is invalid inside SVG.
    if (parent.closest('svg') && /^\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}$/.test(node.data)) continue;
    if (range.getBoundingClientRect().width) issues.push('Unformatted date: ' + node.data.trim().slice(0, 120));
  }
  return issues;
}

const session = await launchBrowser({ name: 'page headers' });
const failures = [];
const shots = new Set(['', 'cost-frontier/', 'models/', 'finder/']);
const results = process.env.JOB_RESULTS_DIR;
try {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  if (results) await mkdir(results, { recursive: true });
  for (const width of [1280, 390]) {
    await session.client.send('Emulation.setDeviceMetricsOverride', { width, height: width === 390 ? 844 : 900, deviceScaleFactor: 1, mobile: false });
    for (const [page, source] of Object.entries(pages)) {
      await session.navigate('http://127.0.0.1:' + server.address().port + prefix + page);
      await session.waitUntil('page data', `!document.querySelector('[data-pending-content]') &&
        ${source ? "document.querySelector('.page-freshness time')?.dateTime" : 'true'}`);
      const issues = page === 'calculator/' ? [] : await session.evaluate('(' + inspect + ')()');
      if (width === 1280) {
        const statuses = await session.evaluate(`Promise.all(Array.from(
          document.querySelectorAll('link[rel="icon"]'), async link => (await fetch(link.href)).status))`);
        assert.deepEqual(statuses, [200, 200], page + ' favicon responses');
        assert.ok(await session.evaluate("document.querySelector('img.site-brand-mark')?.naturalWidth > 0"), page + ' header sign');
      }
      const freshness = await session.evaluate(`(() => {
        const block = document.querySelector('.page-freshness');
        return block && { iso: block.querySelector('time').dateTime, age: block.querySelector('small').innerText,
          stale: block.classList.contains('is-stale') };
      })()`);
      if (source) {
        const expected = Array.isArray(source) ? JSON.parse(await readFile(join(site, 'data', source[0] + '.json')))[source[1]]
          : await session.evaluate("document.getElementById('decision-time').dateTime");
        const days = Math.floor(Date.now() / 86400000) - Math.floor(Date.parse(expected) / 86400000);
        const age = Math.max(0, days) + (days === 1 ? ' day ago' : ' days ago') + (days > 14 ? ' · may be out of date' : '');
        if (freshness.iso.slice(0, 10) !== expected.slice(0, 10) || freshness.age !== age || freshness.stale !== (days > 14)) issues.push('Incorrect freshness');
      } else if (freshness) issues.push('Unexpected freshness block');
      if (issues.length) failures.push(page + ' @ ' + width + ': ' + [...new Set(issues)].slice(0, 5).join(', '));
      if (results && shots.has(page)) {
        const shot = await session.client.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(join(results, 'header-' + (page.replace('/', '') || 'home') + '-' + width + '.png'), Buffer.from(shot.data, 'base64'));
      }
    }
  }
  // Reload the real catalogue across UTC midnights, including the first warning day.
  const catalogue = JSON.parse(await readFile(join(site, 'data/price-history.json')));
  const midnight = Date.parse(catalogue.asOfUtc.slice(0, 10) + 'T00:00:00Z');
  for (const [days, expected] of [[1, '1 day ago'], [14, '14 days ago'], [15, '15 days ago · may be out of date']]) {
    const { identifier } = await session.client.send('Page.addScriptToEvaluateOnNewDocument', {
      source: 'Date.now = () => ' + (midnight + days * 86400000),
    });
    await session.navigate('http://127.0.0.1:' + server.address().port + prefix);
    await session.waitUntil('catalogue verification date', "document.querySelector('.page-freshness time')?.dateTime");
    assert.equal(await session.evaluate("document.querySelector('.page-freshness small').innerText"), expected);
    assert.equal(await session.evaluate("document.querySelector('.page-freshness').classList.contains('is-stale')"), days > 14);
    await session.client.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  }
  assert.deepEqual(failures, []);
  console.log(Object.keys(pages).length + ' page headers passed at 1280 and 390 px.');
} finally {
  await session.close();
  server.close();
}
