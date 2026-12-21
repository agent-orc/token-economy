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
// The finder lists every Atlas model; a predecessor leaves a board only where its successor has a row.
const current = new Set(Object.keys(atlas.models).map(key => atlas.modelIds[key]));
const lineup = new Map(Object.keys(atlas.models).map(key => [atlas.modelIds[key], atlas.models[key]]));
const successorOf = new Map(Object.entries(atlas.boardSuccessors ?? {})
  .map(([old, next]) => [atlas.modelIds[old], atlas.modelIds[next]]));
const keepPredecessors = rows => rows.filter(row => !rows.some(other => other.model === successorOf.get(row.model)));
const routes = new Map(routing.models.filter(m => m.routingStatus === 'selectable').map(m => [m.canonicalId, m.cliId]));
const pctBoards = new Set(['tb41', 'arc2', 'deepswe', 'chart', 'xpro']);
function evidenceRows(id) {
  const b = atlas.benchmarks[id];
  if (!b) return keepPredecessors(dial.creativeBoards.find(c => c.bench === id).rows.map(key => {
    const row = dial.rows[key];
    return { key, model: row.model, score: row.score, cost: null, url: row.url };
  }).filter(row => current.has(row.model)));
  return keepPredecessors([
    ...b.rows.map(([key, , score, price], i) => {
      const attempt = price * (id === 'xpro' ? 2622 / 100 : 1);
      const cost = price == null ? null : pctBoards.has(id) ? (score > 0 ? attempt / (score / 100) : null) : price;
      return { key: b.evidence[i].id, model: atlas.modelIds[key], score, cost, url: b.evidence[i].sourceUrl };
    }),
    ...b.noCost.map(([, score], i) => ({ key: b.scoreOnlyEvidence[i].id, model: b.scoreOnlyEvidence[i].modelId,
      score, cost: null, url: b.scoreOnlyEvidence[i].sourceUrl }))
  ].filter(row => current.has(row.model)));
}

const boards = finderBoards(policy, atlas, dial, prices, routing);
const boardModels = id => new Set(boards.get(id).rows.map(row => row.model));
assert.ok(successorOf.size, 'the Atlas exports its board successors');
for (const [old, next] of successorOf)
  for (const id of boards.keys())
    assert.ok(!(boardModels(id).has(old) && boardModels(id).has(next)), `${old} and ${next} both on ${id}`);
// Opus 5.6 has no Terminal-Bench 4.1 owner row yet, so Opus 5.5 stays; on ARC-AGI-2 the successor replaces it.
assert.ok(boardModels('tb41').has('claude-opus-5-5') && !boardModels('tb41').has('claude-opus-5-6'));
assert.ok(boardModels('arc2').has('claude-opus-5-6') && !boardModels('arc2').has('claude-opus-5-5'));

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
  key: p.dataset.row, title: p.querySelector('h3').innerText,
  url: p.querySelector('.source a')?.href, source: p.querySelector('.source')?.innerText,
  price: p.querySelector('.expense strong')?.innerText, score: p.querySelector('.measure strong').innerText,
  monthly: p.querySelector('.expense small:last-child')?.textContent,
  setting: p.querySelector('.setting').textContent, detail: p.querySelector('.citation').innerText
}))`);
const display = value => '$' + value.toLocaleString('en-US', { maximumFractionDigits: 4 });
const money = v => v < .1 ? display(v) : '$' + v.toFixed(2);
async function checkPicks(task, level, access = 'any', budget = null, volume = null) {
  const cards = await readCards();
  const rows = evidenceRows(task.board);
  const best = Math.max(...rows.map(row => row.score));
  const bar = level === 'hard' ? best - 3 : best * (level === 'easy' ? .8 : .9);
  const eligible = rows.filter(row => {
    const listing = prices.models.find(m => m.modelId === row.model);
    return row.score >= bar && listing?.selectionStatus !== 'restricted'
      && !Object.keys(atlas.restricted).some(key => atlas.modelIds[key] === row.model)
      && (access === 'any' || lineup.get(row.model)[1] === access || (!listing?.testOnly && routes.get(row.model) === access));
  });
  const distinct = rows => rows.filter((r,i) => rows.findIndex(t => t.model === r.model) === i);
  const order = (a,b) => b.score - a.score || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const priced = distinct(eligible.filter(r => r.cost != null && (budget == null || r.cost <= budget))
    .sort((a,b) => a.cost - b.cost || order(a,b)));
  const scores = distinct(eligible.filter(r => r.cost == null && !priced.some(p => p.model === r.model)).sort(order));
  const expected = [...priced.slice(0,3), ...scores.slice(0,3)];
  assert.deepEqual(cards.map(c => c.key), expected.map(r => r.key), [task.id,level,access,budget].join('/'));
  if (!cards.length) assert.ok(await evaluate("document.querySelector('.insight').innerText.length > 0"));
  for (const [i,row] of expected.entries()) {
    const card = cards[i];
    assert.equal(card.title, lineup.get(row.model)[0]);
    assert.ok(card.setting);
    assert.ok(card.score.startsWith(row.score.toLocaleString('en-US',{maximumFractionDigits:2})));
    assert.equal(card.url, row.url);
    assert.match(card.source, /\d{4} · /);
    if (row.cost == null) assert.equal(card.price, undefined);
    else assert.ok(card.price.endsWith(money(row.cost)));
    if (volume && row.cost != null) assert.equal(card.monthly, money(row.cost * volume) + ' / month');
    else assert.equal(card.monthly,undefined);
  }
}

// Check text against its containing box, including controls whose native text can clip
// without making the document wider.
function layoutIssues() {
  const issues = [];
  if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow');
  if ((document.querySelector('.pick h3') || document.querySelector('.insight')).getBoundingClientRect().bottom > innerHeight) issues.push('result below fold');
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
  for (const [width, height] of [[1280, 900], [390, 844]]) {
    await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    for (const expanded of [false, true]) {
      await session.navigate(base + 'finder/' + (expanded ? '?tasks=100' : ''));
      await ready();
      assert.equal(await evaluate("document.querySelector('#constraints').open"), expanded);
      for (const task of policy.tasks) {
        await set('task', task.id);
        for (const { id } of policy.difficulties) {
          await set('difficulty', id);
          await checkPicks(task, id, 'any', null, expanded ? 100 : null);
          assert.deepEqual(await evaluate('(' + layoutIssues + ')()'), [],
            `${task.id}/${id} at ${width}px, more options ${expanded ? 'open' : 'closed'}`);
        }
      }
    }
  }
  await set('tasks', '');
  await evaluate("document.querySelector('#constraints').open = false");
  await set('task', 'review-decision');
  await set('difficulty', 'easy');
  const dialCard = (await readCards())[0];
  const dialRow = atlas.benchmarks.aa502.rows[atlas.benchmarks.aa502.evidence.findIndex(f => f.id === dialCard.key)];
  const rung = Object.values(dial.classes.find(c => c.id === 'review-decision').ladders)
    .flatMap(l => l.rungs).find(r => r.model === atlas.modelIds[dialRow[0]] && r.effort === dialRow[1]);
  assert.ok(dialCard.detail.includes('Dial estimate / accepted task ' + display(rung.cost.low)));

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
      assert.deepEqual(await evaluate('(' + layoutIssues + ')()'), [], `${task}/${level} at ${width}px`);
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
  console.log('All 51 task/difficulty combinations at both widths with more options open and closed, distinct alternatives, access and budget filters, shared URL and responsive layouts passed.');
} catch (error) {
  throw new Error(await session.diagnostics(error));
} finally { await session.close(); server.close(); }
