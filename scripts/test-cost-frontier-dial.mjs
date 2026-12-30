// The quality dial now lives in Finder. Explore uses the same published boards.
import assert from 'node:assert/strict';
import { launchBrowser } from './headless-browser.mjs';
import { readJson, serveFinder } from './finder-test-site.mjs';

const atlas = await readJson('data/cost-frontier.json');
const browser = await launchBrowser({ name: 'quality target and successors' });
const { server, base } = await serveFinder();
const { evaluate } = browser;
try {
  await browser.navigate(base + '#how');
  await browser.waitUntil('feature target', "document.querySelector('#tsay b')");
  assert.equal(await evaluate("document.querySelector('#target .small').textContent"), atlas.benchmarks.aacode21.name);
  const example = await evaluate("document.querySelector('#tsay b:last-child').textContent");
  await evaluate("document.querySelector('#tgo').click()");
  await browser.waitUntil('finder results', "document.querySelector('#fbody tr[data-row]')");
  assert.equal(await evaluate("document.querySelector('#fhead h2').textContent.split(':')[0]"), example);
  const rows = () => evaluate("Array.from(document.querySelectorAll('#fbody tr[data-row]:not(.below)'), tr => tr.dataset.row)");
  const setTarget = percent => evaluate(`(() => {
    const target = document.querySelector('#target');
    target.value = ${percent};
    target.dispatchEvent(new Event('input'));
  })()`);
  // Check the actual rows, independently of the resolver imported in the homepage parity test.
  const best = Math.max(...atlas.benchmarks.aacode21.rows.map(row => row[2]));
  await setTarget(80);
  const easy = await rows();
  for (const family of ['opus', 'sonnet']) {
    assert.ok(easy.some(id => id.startsWith('claude-' + family + '-5-6:')));
    assert.ok(!easy.some(id => id.startsWith('claude-' + family + '-5-5:')));
  }
  await setTarget(95);
  assert.ok((await rows()).length < easy.length);
  assert.match(await evaluate("document.querySelector('#tout').textContent"), /95%/);
  assert.equal(await evaluate("parseFloat(document.querySelector('#tout').textContent)"), +(best * .95).toFixed(1));
  await evaluate("location.hash = 'finder?task=research&quality=hard'");
  await browser.waitUntil('stronger predecessor', "document.querySelector('[data-task=research][aria-pressed=true]')");
  assert.deepEqual(await rows(), ['claude-opus-5-5:max']);
  await evaluate("location.hash = 'explore'");
  await browser.waitUntil('interactive space', "document.querySelector('#space')?.view?.list?.length");
  assert.ok(await evaluate("document.querySelector('#space canvas').width > 0"));
  console.log('Quality share, successor exceptions and interactive Explore passed.');
} finally {
  await browser.close();
  server.close();
}
