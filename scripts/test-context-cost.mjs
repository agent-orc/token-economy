import assert from 'node:assert/strict';
import { launchBrowser } from './headless-browser.mjs';
import { readJson, serveFinder } from './finder-test-site.mjs';

const evidence = await readJson('data/context-cost.json');
const browser = await launchBrowser({ name: 'run and session costs' });
const { server, base } = await serveFinder();
const { evaluate } = browser;
try {
  await browser.navigate(base + '#cost?i=50000&o=5000&n=25');
  await browser.waitUntil('session curves', "document.querySelector('#sess svg')");
  assert.equal(await evaluate("document.querySelector('#xi').textContent"), '50,000');
  assert.match(await evaluate("document.querySelector('#bars').innerText"), /25 runs a month/);
  const initial = await evaluate("document.querySelector('#bars').innerText");
  await evaluate("document.querySelector('#rc').value = 75; document.querySelector('#rc').dispatchEvent(new Event('input'))");
  assert.equal(await evaluate("document.querySelector('#xc').textContent"), '75%');
  assert.notEqual(await evaluate("document.querySelector('#bars').innerText"), initial);
  assert.equal(await evaluate("new URLSearchParams(location.hash.split('?')[1]).get('c')"), '75');

  // Check the three rendered totals per preset. The initial turn has no cache hits.
  for (const preset of evidence.presets) {
    const id = JSON.stringify(preset.id);
    const run = await evaluate(`(() => {
      const o = TE.session.presets.find(x => x.id === ${id}).parameters;
      const model = document.querySelector('#sm').value;
      const rate = CORE.priceAt(CORE.byId[model], TE.pricesAsOf);
      const policy = TE.session.policies[model];
      Array.from(document.querySelectorAll('[data-pre]')).find(el => el.dataset.pre === ${id}).click();
      const options = [{}, { restart: true }, { compactAt: +document.querySelector('#cat').value }];
      const totals = options.map(setting => CORE.session({ ...o, ...setting }, rate, policy));
      const labels = Array.from(document.querySelectorAll('#sess svg text.big'), el => el.nextElementSibling.textContent);
      const expected = totals.map(points => points.at(-1)).sort((a, b) => b - a).map(CORE.usd);
      return { totals, expected, labels, rate, preset: document.querySelector('[data-pre][aria-pressed=true]').dataset.pre };
    })()`);
    assert.equal(run.preset, preset.id);
    const o = preset.parameters;
    const first = (o.initialContext * run.rate.write + o.outputTokensPerTurn * run.rate.out) / 1e6;
    assert.equal(run.labels.length, 3);
    assert.deepEqual(run.labels, run.expected);
    for (const points of run.totals) {
      assert.equal(points.length, o.tasks * o.turnsPerTask);
      assert.ok(Math.abs(points[0] - first) < 1e-8, preset.id + ' first uncached turn');
      assert.ok(points.every((v, i) => Number.isFinite(v) && (!i || v >= points[i - 1])));
    }
  }
  console.log('Run cost, cached input share and all session presets passed.');
} finally {
  await browser.close();
  server.close();
}
