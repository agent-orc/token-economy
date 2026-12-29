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

// Old address, new address, then the same with query values: old query and new address.
// The new addresses are complete, so a wrong fragment fails even when the view is right.
const bookmarks = [
  ['finder/', '#finder', 'task=reasoning&difficulty=hard&budget=12&access=openai',
    '#finder?task=reasoning&quality=hard&max=12&lab=openai'],
  ['finder/#bill', '#cost', 'input=42000&cached=25', '#cost?i=42000&c=25'],
  ['finder/#library', 'library.html', 'task=reasoning', 'library.html'],
  ['calculator/', '#cost', 'input=31000&output=3000&tasks=120', '#cost?i=31000&o=3000&n=120'],
  ['cost-frontier/', '#explore', 'board=chart&q=Sonnet&budget=12',
    '#explore?q=Sonnet&budget=12&x=c%3Achart&y=s%3Achart'],
  ['models/', '#models', 'q=Claude+Sonnet&provider=Anthropic', '#models?q=Claude+Sonnet&labs=anthropic'],
  ['model-benchmarks/', '#models', 'q=Astra&benchmark=old', '#models?q=Astra'],
  ['price-history/', '#prices', 'model=gpt-6.2-sol&date=2026-12-01', '#prices?m=gpt-6.2-sol&day=2026-12-01'],
  ['price-history/#price-gpt-6.2-sol', '#prices?m=gpt-6.2-sol', 'date=2026-12-01',
    '#prices?day=2026-12-01&m=gpt-6.2-sol'],
  ['context-cost/', '#cost', 'input=11000&output=1500', '#cost?i=11000&o=1500'],
  ['research/', '#coverage', 'task=security', '#coverage'],
  ['task-class-routing/', '#routes', 'q=security', '#routes?q=security'],
];
// The finder reads the old single lab as "lab" and writes it back as "labs".
const renamed = { lab: 'labs' };
const browser = await launchBrowser({ name: 'legacy bookmarks' });
const { server, base } = await serveFinder();
const { client, evaluate } = browser;
const errors = [];
client.on('Runtime.exceptionThrown', ({ exceptionDetails: e }) => errors.push(e.exception?.description ?? e.text));
client.on('Runtime.consoleAPICalled', e => {
  if (e.type === 'error') errors.push(e.args.map(a => a.value ?? a.description).join(' '));
});
let redirects = [];
client.on('Page.frameRequestedNavigation', e => redirects.push(e.url));
try {
  await client.send('Page.enable');
  for (const [path, plain, query, withQuery] of bookmarks) {
    const [page, fragment] = path.split('#');
    const html = await readFile(join(site, page, 'index.html'), 'utf8');
    assert.ok(html.includes('<link rel="canonical" href="https://agent-orchestrator.dev/token-economy/">'));
    assert.ok(html.includes('href="../' + plain.split('?')[0] + '"'), path + ' visible link');
    if (!fragment) {
      assert.ok(html.includes('<a id="destination" href="../' + plain + '"'), path + ' main link');
      assert.ok(html.includes('<noscript><meta http-equiv="refresh" content="0; url=../' + plain + '"></noscript>'),
        path + ' script-free fallback');
    }
    for (const [search, target] of [['', plain], ['?' + query + '&unknown=discard', withQuery]]) {
      const url = base + page + search + (fragment ? '#' + fragment : '');
      await browser.navigate('about:blank');
      redirects = [];
      await client.send('Page.navigate', { url });
      const expected = new URL(target, base);
      const [hash, params] = expected.hash.split('?');
      await browser.waitUntil(url, hash
        ? `document.body?.dataset.view === '${hash.slice(1)}' && !!document.querySelector('main h1')`
        : "location.pathname.endsWith('/library.html') && !!document.querySelector('main h1, .page-hero h1')");
      assert.deepEqual(redirects, [expected.href], url + ' redirect target');
      // The view may add its defaults to the query. Everything else stays as forwarded.
      const result = new URL(await evaluate('location.href'));
      const [finalHash, finalParams] = result.hash.split('?');
      assert.equal(result.origin + result.pathname + result.search + finalHash,
        expected.origin + expected.pathname + hash, url);
      const state = new URLSearchParams(finalParams);
      assert.equal(state.has('unknown'), false, url);
      for (const [key, value] of new URLSearchParams(params)) {
        assert.equal(state.get(renamed[key] ?? key), value, url + ' ' + key);
      }
      assert.deepEqual(errors, [], url);
    }
  }
  console.log(bookmarks.length + ' legacy bookmarks reached their full address with and without parameters.');
} finally {
  await browser.close();
  server.close();
}
