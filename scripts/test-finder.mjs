import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { launchBrowser } from './headless-browser.mjs';
import { readJson, serveFinder } from './finder-test-site.mjs';
import { acceptedCost, finderBoards, selectModels } from '../website/finder/selection.mjs';

const [policy, atlas, dial, routing, prices] = await Promise.all(['finder/policy.json', 'data/cost-frontier.json',
  'data/effort-dial.json', 'data/routing-policy.json', 'data/price-history.json'].map(readJson));
const results = process.env.JOB_RESULTS_DIR;
if (results) {
  assert.ok(isAbsolute(results), 'JOB_RESULTS_DIR must be absolute');
  await mkdir(results, { recursive: true });
}
assert.deepEqual(new Set(policy.tasks.map(t => t.id)), new Set([...dial.classes.map(c => c.id), 'reasoning',
  'writing-language', 'classification-extraction', 'knowledge-work', 'vision', 'computer-use', 'security']));
assert.deepEqual(policy.difficulties.map(d => d.id), ['easy', 'normal', 'hard']);
const current = new Set(atlas.current.map(id => atlas.modelIds[id]));
const lineup = new Map(atlas.current.map(key => [atlas.modelIds[key], atlas.models[key]]));
const routes = new Map(routing.models.filter(m => m.routingStatus === 'selectable').map(m => [m.canonicalId, m.cliId]));
const pctBoards = new Set(['tb41', 'arc2', 'deepswe', 'chart', 'xpro']);
function evidenceRows(id) {
  const b = atlas.benchmarks[id];
  if (!b) return dial.creativeBoards.find(c => c.bench === id).rows.map(key => {
    const row = dial.rows[key];
    return { key, model: row.model, score: row.score, cost: null, url: row.url };
  }).filter(row => current.has(row.model));
  return [
    ...b.rows.map(([key, , score, price], i) => {
      const attempt = price * (id === 'xpro' ? 2622 / 100 : 1);
      const cost = price == null ? null : pctBoards.has(id) ? (score > 0 ? attempt / (score / 100) : null) : price;
      return { key: b.evidence[i].id, model: atlas.modelIds[key], score, cost, url: b.evidence[i].sourceUrl };
    }),
    ...b.noCost.map(([, score], i) => ({ key: b.scoreOnlyEvidence[i].id, model: b.scoreOnlyEvidence[i].modelId,
      score, cost: null, url: b.scoreOnlyEvidence[i].sourceUrl }))
  ].filter(row => current.has(row.model));
}

const withoutObservations = finderBoards(policy, { ...atlas, benchmarks: {} }, { ...dial, creativeBoards: [] }, prices, routing);
for (const board of withoutObservations.values())
  assert.match(selectModels(board, policy.difficulties[0], 'any', null).reason, /No current model has a row/);
const dialRung = dial.classes.find(c => c.id === 'feature-logic').ladders.codex.rungs.find(r => r.cost.low != null);
assert.equal(acceptedCost(dial, 'feature-logic', dialRung).low, dialRung.cost.low);

const session = await launchBrowser({ name: 'model finder' });
const { server, base } = await serveFinder();
const { client, evaluate } = session;
const errors = [];
client.on('Runtime.exceptionThrown', event => errors.push(event.exceptionDetails.text));
const ready = () => session.waitUntil('findings', "document.querySelector('#finder:not([hidden]) .pick')");
const set = (id, value) => evaluate(`{
  const field = document.getElementById(${JSON.stringify(id)});
  field.value = ${JSON.stringify(String(value))};
  field.dispatchEvent(new Event('input', { bubbles: true }));
}`);
const readCards = () => evaluate(`Array.from(document.querySelectorAll('.pick'), p => ({
  restricted: Boolean(p.querySelector('.restriction')), key: p.dataset.row, title: p.querySelector('h3').innerText, why: p.querySelector('.why').innerText,
  url: p.querySelector('.source a')?.href, source: p.querySelector('.source')?.innerText,
  metrics: Object.fromEntries([...p.querySelectorAll('dt')].map(dt => [dt.innerText, dt.nextElementSibling.innerText]))
}))`);
const display = value => '$' + value.toLocaleString('en-US', { maximumFractionDigits: 4 });
async function checkPicks(task, level, access = 'any', budget = null, volume = 100) {
  const cards = await readCards();
  assert.equal(cards.length, 3);
  const rows = evidenceRows(task.board);
  const best = Math.max(...rows.map(row => row.score));
  const bar = level === 'hard' ? best - 3 : best * (level === 'easy' ? .8 : .9);
  const allowed = rows.filter(row => (access === 'any' || lineup.get(row.model)[1] === access || routes.get(row.model) === access)
    && (budget === null || (row.cost != null && row.cost <= budget)));
  const priced = allowed.filter(row => row.cost != null);
  const eligible = priced.filter(row => row.score >= bar &&
    !prices.models.some(m => m.modelId === row.model && m.selectionStatus === 'restricted') &&
    !Object.keys(atlas.restricted).some(key => atlas.modelIds[key] === row.model));
  for (const [i, candidates] of [eligible, allowed, priced].entries()) {
    const card = cards[i], context = [task.id, level, access, budget, i].join('/');
    if (!candidates.length) {
      assert.equal(card.title, 'No data', context);
      assert.match(card.why, /no |without|but no/i, context);
      continue;
    }
    const row = candidates.find(row => row.key === card.key);
    assert.ok(row, context + ': eligible evidence row ' + card.key);
    assert.equal(card.title, lineup.get(row.model)[0]);
    const restricted = Object.keys(atlas.restricted).some(key => atlas.modelIds[key] === row.model)
      || prices.models.some(m => m.modelId === row.model && m.selectionStatus === 'restricted');
    assert.equal(card.restricted, restricted, context);
    assert.ok(card.metrics['Effort / setting']);
    assert.ok(card.metrics.Score.startsWith(row.score.toLocaleString('en-US', { maximumFractionDigits: 4 }) + ' '));
    assert.equal(card.url, row.url);
    assert.match(card.source, /\d{4} · [MVLPF] ·/);
    const costKey = Object.keys(card.metrics).find(key => /cost \/ .*task/i.test(key));
    assert.equal(card.metrics[costKey], row.cost == null ? 'Unavailable' : display(row.cost));
    assert.equal(card.metrics['Monthly cost'], row.cost == null ? 'Unavailable' : display(volume * row.cost));
    if (i === 1) assert.equal(row.score, Math.max(...candidates.map(r => r.score)), context);
    else assert.equal(row.cost, Math.min(...candidates.map(r => r.cost)), context);
  }
}

// Check text against its containing box, including controls whose native text can clip
// without making the document wider.
function layoutIssues() {
  const issues = [];
  if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow');
  if (document.querySelector('.pick h3').getBoundingClientRect().bottom > innerHeight) issues.push('result below fold');
  const ctx = document.createElement('canvas').getContext('2d');
  for (const select of document.querySelectorAll('select')) {
    if (!select.checkVisibility()) continue;
    const style = getComputedStyle(select);
    ctx.font = style.font;
    if (ctx.measureText(select.selectedOptions[0].textContent).width > select.clientWidth
      - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 16) issues.push(select.id);
  }
  for (const el of document.querySelectorAll('main h3, main dt, main dd, main p, main label, main summary')) {
    if (el.checkVisibility() && el.scrollWidth > el.clientWidth + 1) issues.push(el.textContent);
  }
  return issues;
}

try {
  await session.navigate(base + 'finder/');
  await ready();
  await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  for (const task of policy.tasks) {
    await set('task', task.id);
    for (const { id } of policy.difficulties) {
      await set('difficulty', id);
      await checkPicks(task, id);
      assert.deepEqual(await evaluate('(' + layoutIssues + ')()'), [], task.id);
    }
  }
  await set('task', 'review-decision');
  await set('difficulty', 'easy');
  const dialCard = (await readCards())[0];
  const dialRow = atlas.benchmarks.aa502.rows[atlas.benchmarks.aa502.evidence.findIndex(f => f.id === dialCard.key)];
  const rung = Object.values(dial.classes.find(c => c.id === 'review-decision').ladders)
    .flatMap(l => l.rungs).find(r => r.model === atlas.modelIds[dialRow[0]] && r.effort === dialRow[1]);
  assert.ok(dialCard.metrics['Dial estimate / accepted task'].startsWith(display(rung.cost.low)));

  const feature = policy.tasks.find(task => task.id === 'feature-logic');
  await set('task', feature.id);
  await set('difficulty', 'normal');
  for (const access of ['claude-code', 'codex', 'antigravity', 'google', 'openai', 'anthropic']) {
    await set('access', access);
    await checkPicks(feature, 'normal', access);
  }
  await set('access', 'codex');
  await set('tasks', 275);
  await set('budget', 2);
  await checkPicks(feature, 'normal', 'codex', 2, 275);
  const shared = await evaluate('location.href');
  const before = await readCards();
  await session.navigate('about:blank');
  await session.navigate(shared);
  await ready();
  assert.deepEqual(await readCards(), before);
  assert.deepEqual(await evaluate("[task.value,difficulty.value,access.value,budget.value,tasks.value]"),
    ['feature-logic', 'normal', 'codex', '2', '275']);
  await set('budget', 0);
  await checkPicks(feature, 'normal', 'codex', 0, 275);
  await set('budget', -1);
  assert.equal(await evaluate("document.querySelectorAll('.pick').length"), 0);
  await set('budget', '');
  await set('access', 'any');
  await set('tasks', 100);
  await evaluate("document.querySelector('#how').open = true; document.querySelector('#mappings').parentElement.open = true;");
  for (const task of policy.tasks) assert.ok((await evaluate("document.querySelector('#mappings').innerText")).includes(task.reason));
  await evaluate("document.querySelector('#how').open = false; window.scrollTo(0,0)");
  for (const [task, level, theme] of [['feature-logic', 'normal', 'light'], ['ui-visual', 'hard', 'dark'], ['summary', 'easy', 'light']]) {
    await set('task', task);
    await set('difficulty', level);
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    for (const width of [1280, 390]) {
      await client.send('Emulation.setDeviceMetricsOverride', { width, height: width === 390 ? 844 : 900, deviceScaleFactor: 1, mobile: false });
      assert.deepEqual(await evaluate('(' + layoutIssues + ')()'), []);
      if (results) {
        const shot = await client.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(join(results, 'finder-' + task + '-' + level + '-' + width + '.png'), Buffer.from(shot.data, 'base64'));
      }
    }
  }
  await client.send('Network.enable');
  await client.send('Network.setBlockedURLs', { urls: ['*/data/cost-frontier.json'] });
  await session.navigate(base + 'finder/');
  await session.waitUntil('explicit data failure', "document.querySelector('#loading')?.textContent.includes('Reload')");
  assert.equal(await evaluate("document.querySelector('.pick')"), null);
  await client.send('Network.setBlockedURLs', { urls: [] });
  await session.navigate(base + 'finder/');
  await ready();
  assert.deepEqual(errors, []);
  console.log('51 task/difficulty combinations, three picks, access and budget filters, shared URL and responsive layouts passed.');
} catch (error) {
  throw new Error(await session.diagnostics(error));
} finally { await session.close(); server.close(); }
