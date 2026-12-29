import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { launchBrowser } from './headless-browser.mjs';
import { serveFinder, site } from './finder-test-site.mjs';

// This inventory predates the page migration. Extra feeds are allowed.
const published = [
  'data/benchmarks.json',
  'data/code-review.json',
  'data/context-cost.json',
  'data/cost-frontier.json',
  'data/effort-dial.json',
  'data/homepage-benchmarks.json',
  'data/homepage-updates.json',
  'data/language-capabilities.json',
  'data/model-benchmark-matrix.json',
  'data/model-efficiency-matrix.json',
  'data/price-history.json',
  'data/routing-policy.json',
  'data/site-status.json',
  'data/task-class-recommendations.json',
  'data/token-usage.json',
  'finder/policy.json',
];
for (const path of published) {
  const data = await readFile(join(site, path), 'utf8');
  assert.doesNotThrow(() => JSON.parse(data), path);
}

const bookmarks = [
  ['finder/', 'finder', 'task=reasoning&difficulty=hard&budget=12&access=openai',
    { task: 'reasoning', quality: 'hard', max: '12', labs: 'openai' }],
  ['finder/#bill', 'cost', 'input=42000&cached=25', { i: '42000', c: '25' }],
  ['finder/#library', 'library.html', 'task=reasoning'],
  ['calculator/', 'cost', 'input=31000&output=3000&tasks=120', { i: '31000', o: '3000', n: '120' }],
  ['cost-frontier/', 'explore', 'board=chart&q=Sonnet&budget=12',
    { x: 'c:chart', y: 's:chart', q: 'Sonnet', budget: '12' }],
  ['models/', 'models', 'q=Claude+Sonnet&provider=Anthropic', { q: 'Claude Sonnet', labs: 'anthropic' }],
  ['model-benchmarks/', 'models', 'q=Astra&benchmark=old', { q: 'Astra' }],
  ['price-history/', 'history', 'model=gpt-6.2-sol&date=2026-12-01', { m: 'gpt-6.2-sol', day: '2026-12-01' }],
  ['context-cost/', 'cost', 'input=11000&output=1500', { i: '11000', o: '1500' }],
  ['research/', 'research', 'task=security'],
  ['task-class-routing/', 'routing', 'q=security', { q: 'security' }],
];
const aliases = { history: 'prices', research: 'coverage', routing: 'routes' };
const browser = await launchBrowser({ name: 'legacy bookmarks' });
const { server, base } = await serveFinder();
const { client, evaluate } = browser;
const errors = [];
client.on('Runtime.exceptionThrown', ({ exceptionDetails: e }) => errors.push(e.exception?.description ?? e.text));
client.on('Runtime.consoleAPICalled', e => {
  if (e.type === 'error') errors.push(e.args.map(a => a.value ?? a.description).join(' '));
});
try {
  for (const [path, destination, query, expected] of bookmarks) {
    const [page, fragment] = path.split('#');
    const html = await readFile(join(site, page, 'index.html'), 'utf8');
    assert.ok(html.includes('<link rel="canonical" href="https://agent-orchestrator.dev/token-economy/">'));
    const fallback = destination === 'library.html' ? destination : '#' + destination;
    assert.ok(html.includes('href="../' + fallback + '"'), path + ' fallback link');
    assert.ok(html.includes('<noscript><meta http-equiv="refresh"'), path + ' script-free fallback');
    for (const search of ['', '?' + query + '&unknown=discard']) {
      const url = base + page + search + (fragment ? '#' + fragment : '');
      await browser.navigate('about:blank');
      await client.send('Page.navigate', { url });
      const library = destination === 'library.html';
      const view = aliases[destination] ?? destination;
      await browser.waitUntil(url, library
        ? "location.pathname.endsWith('/library.html') && !!document.querySelector('main h1, .page-hero h1')"
        : `document.body?.dataset.view === '${view}' && !!document.querySelector('main h1')`);
      const result = new URL(await evaluate('location.href'));
      assert.equal(result.origin + result.pathname, base + (library ? destination : ''), url);
      assert.equal(result.search, '', url);
      const [hash, params] = result.hash.split('?');
      assert.equal(hash, library ? '' : '#' + destination, url);
      const state = new URLSearchParams(params);
      assert.equal(state.has('unknown'), false, url);
      if (search && expected) {
        for (const [key, value] of Object.entries(expected)) {
          assert.equal(state.get(key), value, url + ' ' + key);
        }
      }
      assert.deepEqual(errors, [], url);
    }
  }
  console.log(bookmarks.length + ' legacy bookmarks passed with and without parameters.');
} finally {
  await browser.close();
  server.close();
}
