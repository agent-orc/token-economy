// Test the shipped files under the deployment prefix, including the shared finder policy.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { launchBrowser } from './headless-browser.mjs';
import { readJson, serveFinder } from './finder-test-site.mjs';
import { finderBoards, selectModels } from '../website/finder/selection.mjs';
import { solvedCost } from '../website/outcome.js';

const [policy, atlas, dial, routing, prices] = await Promise.all(
  [
    'finder/policy.json',
    'data/cost-frontier.json',
    'data/effort-dial.json',
    'data/routing-policy.json',
    'data/price-history.json',
  ].map(readJson),
);
const reference = finderBoards(policy, atlas, dial, prices, routing);
// The finder rules for every Atlas board. Explore, Compare and the model pages also keep
// predecessors and the boards without a finder task.
const allCosts = finderBoards(
  {
    ...policy,
    boards: {
      ...Object.fromEntries(Object.keys(atlas.benchmarks).map((id) => [id, { cost: 'publishedTask' }])),
      ...policy.boards,
    },
  },
  { ...atlas, boardSuccessors: {} },
  dial,
  prices,
  routing,
);
const sharedLinks = [
  '#finder', '#explore', '#models', '#prices', '#how', 'api/',
  '#compare', '#cost', '#coverage', '#routes', '#guides'
];
const results = process.env.JOB_RESULTS_DIR;
const downloads = await mkdtemp(join(tmpdir(), 'te-home-'));
const session = await launchBrowser({ name: 'homepage' });
const { server, base } = await serveFinder();
const { client, evaluate } = session;
const errors = [];
client.on('Runtime.exceptionThrown', ({ exceptionDetails: e }) =>
  errors.push(e.exception?.description ?? e.text),
);
client.on('Runtime.consoleAPICalled', (e) => {
  if (e.type === 'error') errors.push(e.args.map((a) => a.value ?? a.description).join(' '));
});

const click = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const wait = (step, condition) =>
  session.waitUntil(step, condition, {
    failure: "document.readyState === 'complete' && !window.U && 'Homepage scripts failed to start'",
  });
const frame = () =>
  evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
async function view(route) {
  const name = route.split('?')[0];
  await evaluate(`location.hash = ${JSON.stringify(route)}`);
  await wait(name, `document.body.dataset.view === '${name}' && !!document.querySelector('main h1')`);
  await frame();
}
// `measured` views show the cost of measured settings only, so a bare $0 is always an error there.
async function inspect(label, measured = false) {
  const issues = await evaluate(`(() => {
    const issues = [];
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth) issues.push('horizontal overflow');
    const text = document.body.innerText;
    // The markup also holds bar widths, chart paths and links. usd() prints Infinity as ∞.
    return issues.concat(
      text.match(/.{0,30}\\bundefined\\b.{0,30}/gi) || [],
      document.body.innerHTML.match(/.{0,30}(?:NaN|Infinity|∞).{0,30}/g) || [],
      ${measured} && text.match(/.{0,30}\\$0(?![.\\d]).{0,30}/g) || [],
    );
  })()`);
  assert.deepEqual([...errors, ...issues], [], label);
}
async function capture(name, width, theme) {
  if (!results) return;
  const dir = join(results, name);
  await mkdir(dir, { recursive: true });
  const image = await client.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(dir, `after-${width}-${theme}.png`), Buffer.from(image.data, 'base64'));
}

async function rankings() {
  assert.deepEqual(
    await evaluate('TE.tasks.map(t => t.id)'),
    policy.tasks.map((t) => t.id),
  );
  const controls = await evaluate(
    "Array.from(document.querySelectorAll('[data-task]'), n => n.dataset.task)",
  );
  assert.deepEqual(
    controls,
    policy.tasks.map((t) => t.id),
  );
  for (const task of policy.tasks) {
    await click(`[data-task="${task.id}"]`);
    for (const level of policy.difficulties) {
      await click(`[data-q="${level.id}"]`);
      const expected = selectModels(reference.get(task.board), level, 'any', null);
      const caption = task.id + '/' + level.id;
      const actual =
        await evaluate(`Array.from(document.querySelectorAll('#fbody tr[data-row]:not(.below)'), tr =>
        [tr.dataset.row, tr.cells[2].querySelector('b').textContent])`);
      const rows = [...expected.priced, ...expected.unpriced];
      // Compute the share independently of the selection module, including the native-point hard target.
      const best = Math.max(...reference.get(task.board).rows.map(row => row.score));
      const threshold = level.fractionOfBest == null ? best - level.pointsFromBest : best * level.fractionOfBest;
      const percent = Math.round((threshold * 100) / best);
      assert.equal(await evaluate("document.querySelector('#target').value"), String(percent), caption);
      const target = await evaluate("document.querySelector('#tout').textContent");
      assert.equal(
        Number.parseFloat(target),
        Number(threshold.toFixed(threshold >= 100 ? 0 : 1)),
        caption,
      );
      assert.deepEqual(
        actual,
        rows.map((r) => [
          r.model + ':' + r.effort,
          r.cost == null
            ? '–'
            : r.cost < 0.1
              ? '$' + r.cost.toFixed(4).replace(/0+$/, '').replace(/\\.$/, '')
              : '$' + (r.cost >= 1000 ? Math.round(r.cost).toLocaleString('en-US') : r.cost.toFixed(2)),
        ]),
        caption,
      );
      await inspect(caption);
    }
  }
}

// Every priced setting on every board costs the same here as in the finder rules.
async function costParity() {
  const actual = await evaluate(`Object.fromEntries(Object.keys(TE.boards).map(id =>
    [id, CORE.rows(id).map(r => [r.model.id + ':' + r.effort, r.cost]).sort()]))`);
  let priced = 0;
  for (const [id, board] of allCosts) {
    const expected = board.rows
      .filter((r) => r.cost != null)
      .map((r) => [r.model + ':' + r.effort, r.cost])
      .sort();
    assert.deepEqual(actual[id], expected, id + ' costs');
    for (const [setting, cost] of expected)
      assert.ok(Number.isFinite(cost) && cost > 0, `${id} ${setting} costs ${cost}`);
    priced += expected.length;
  }
  assert.deepEqual(Object.keys(actual).sort(), [...allCosts.keys()].sort());
  assert.ok(priced > 0);
  for (const pages of [undefined, null, 1]) {
    assert.equal(solvedCost(3, 50, pages), 6, 'one page when the count is ' + pages);
    assert.equal(solvedCost(3, 0, pages), null, 'nothing solved, page count ' + pages);
  }
  // A setting that solved nothing has a published price per attempt but no cost per solved task.
  const unsolved = await evaluate(`Object.keys(TE.boards).filter(id => TE.boards[id].cost === 'perAttempt')
    .flatMap(id => CORE.scores(id).filter(r => r.score === 0 && r.price > 0))
    .map(r => [r.board, r.model.id, r.effort, r.cost])`);
  for (const [board, model, effort, cost] of unsolved) {
    assert.equal(cost, null, `${board} ${model} ${effort}`);
    await view('model?id=' + model);
    const shown = await evaluate(`Array.from(document.querySelectorAll('.bd'))
      .find(card => card.querySelector('h3').textContent === TE.boards[${JSON.stringify(board)}].name)
      .querySelectorAll('.lr').values().find(row => row.firstElementChild.textContent === ${JSON.stringify(effort)})
      .lastElementChild.textContent`);
    assert.equal(shown, 'no cost', `${board} ${model} ${effort}`);
    const task = policy.tasks.find((t) => t.board === board)?.id;
    // The finder drops predecessors and has no list for a board without a task.
    if (!task || !reference.get(board).rows.some((r) => r.model === model && r.effort === effort)) continue;
    await view('finder?all=1&task=' + task);
    await wait(task, `document.querySelector('[data-task="${task}"]')?.ariaPressed === 'true'`);
    assert.equal(
      await evaluate(`document.querySelector('[data-row="${model}:${effort}"] [data-l=Cost]').innerText.replace(/\\s+/g, ' ')`),
      '– not available',
    );
  }
  return priced;
}

async function everyModel() {
  const ids = await evaluate('Object.values(TE.models).map(m => m.id)');
  for (const id of ids) {
    await view('model?id=' + encodeURIComponent(id));
    assert.equal(await evaluate("document.querySelector('.lead code').textContent"), id);
    await inspect('model ' + id, true);
  }
  return ids.length;
}

async function everyComparison() {
  const boards = await evaluate('Object.keys(TE.boards).filter(id => CORE.rows(id).length)');
  for (const id of boards) {
    // Any two settings can be chosen, so check each pair, then open the widest cost range.
    const broken = await evaluate(`(() => {
      const rows = CORE.rows(${JSON.stringify(id)}), broken = [];
      rows.forEach((a, i) => rows.slice(i).forEach(b => {
        const c = CORE.compare(a.board, [a.key, a.effort], [b.key, b.effort]);
        const point = c.perPoint ? CORE.usd(c.perPoint) : '';
        if (c.status !== 'measured' || !(Number.isFinite(c.ratio) && c.ratio >= 1) || point === '$0')
          broken.push([U.label(a), U.label(b), c.status, String(c.ratio), point].join(' | '));
      }));
      return broken.slice(0, 5);
    })()`);
    assert.deepEqual(broken, [], 'comparisons on ' + id);
    const sorted = allCosts.get(id).rows.filter((r) => r.cost != null).sort((a, b) => a.cost - b.cost);
    const [a, b] = [sorted[0], sorted.at(-1)].map((r) => encodeURIComponent(r.model + ':' + r.effort));
    await view(`compare?board=${id}&a=${a}&b=${b}`);
    assert.equal(await evaluate("document.querySelector('#board').value"), id);
    await inspect('compare ' + id, true);
  }
  await view('compare?board=tb41&a=gpt-6.2-sol:max&b=claude-opus-5-6:max');
  await inspect('compare Terminal-Bench 4.1', true);
  assert.match(await evaluate("document.querySelector('#verdict').innerText"), /9\.32×/);
  assert.deepEqual(
    await evaluate("Array.from(document.querySelectorAll('#boards tr.on td .small'), n => n.textContent)"),
    ['$1.72', '$16.03'],
  );
  return boards.length;
}

// Explore puts costs on a logarithmic axis, which silently drops a setting that costs zero.
async function exploreCosts() {
  const counts = await evaluate(`Object.keys(TE.boards).filter(id => CORE.rows(id).length > 1).map(id =>
    [id, SPACE.records(['c:' + id, 's:' + id, 'rel']).ok.length, CORE.rows(id).filter(r => r.model.rel).length])`);
  for (const [id, dots, priced] of counts) assert.equal(dots, priced, 'Explore dots on ' + id);
}

async function costBars() {
  for (const task of policy.tasks.filter((t) => reference.get(t.board).rows.some((r) => r.cost != null))) {
    await view('finder?all=1&restricted=1&task=' + task.id);
    await wait(task.id, `document.querySelector('[data-task="${task.id}"]')?.ariaPressed === 'true'`);
    await inspect('cost bars ' + task.id, true);
    const bars = await evaluate(`Object.fromEntries(Array.from(document.querySelectorAll('#fbody .mbar.c i'), bar =>
      [bar.closest('tr').dataset.row, bar.getBoundingClientRect().width]))`);
    const byCost = reference.get(task.board).rows
      .filter((r) => r.cost != null)
      .sort((a, b) => a.cost - b.cost)
      .map((r) => bars[r.model + ':' + r.effort]);
    assert.ok(byCost.every((width, i) => width > 0 && (!i || width >= byCost[i - 1] - 0.1)), task.id + ' bars follow the cost');
    assert.ok(byCost.at(-1) > byCost[0], task.id + ' bars differ');
    if (task.id === 'feature-logic')
      assert.ok(bars['claude-opus-5-6:max'] > bars['claude-opus-5-6:low'], 'Claude Opus 5.6 max has the longer bar');
  }
}

async function dotSelection() {
  await click('[data-view="front"]');
  await evaluate("document.querySelector('#space canvas').scrollIntoView({block:'center'})");
  await wait('projected dots', "document.querySelector('#space').view.list?.some(r => r.sx > 0 && r.sy > 0)");
  const { x, y } = await evaluate(`(() => {
    const box = document.querySelector('#space canvas').getBoundingClientRect();
    const dot = document.querySelector('#space').view.list.find(r => !r.dim && r.sx > 15 && r.sy > 15 && r.sx < box.width - 15 && r.sy < box.height - 15);
    return { x: box.x + dot.sx, y: box.y + dot.sy };
  })()`);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await client.send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: type === 'mouseMoved' ? 'none' : 'left',
      clickCount: 1,
    });
  await wait('mouse selection', "!!document.querySelector('#detail dl')");
  const mouse = await evaluate("document.querySelector('#detail').innerText");
  await evaluate("document.querySelector('#space canvas').focus({preventScroll:true})");
  for (const key of ['n', 'n', 'Enter'])
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key });
  assert.notEqual(
    await evaluate("document.querySelector('#detail')?.innerText"),
    mouse,
    'keyboard must select another dot',
  );
  assert.ok(await evaluate("document.querySelector('#detail dl')?.children.length > 4"));
}

async function download() {
  await client.send('Browser.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloads,
    eventsEnabled: true,
  });
  const completed = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      off();
      reject(new Error('Download timeout'));
    }, 10000);
    const off = client.on('Browser.downloadProgress', (event) => {
      if (event.state === 'inProgress') return;
      off();
      clearTimeout(timer);
      if (event.state === 'completed') resolve();
      else reject(new Error(event.state));
    });
  });
  await Promise.all([completed, click('#csv')]);
  const csv = await readFile(join(downloads, 'finder-feature-logic.csv'), 'utf8');
  const [, first] = csv.split(/\r?\n/);
  const winner = selectModels(
    reference.get('aacode21'),
    policy.difficulties.find((d) => d.id === 'normal'),
    'any',
    null,
  ).winner;
  assert.deepEqual(first.split(',').slice(0, 4), [
    winner.model,
    winner.effort,
    String(winner.score),
    String(winner.cost),
  ]);
}

try {
  await client.send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await session.navigate(base);
  await wait('cost checks', "!!document.querySelector('[data-task]')");
  // Run every cost check, so one failure does not hide the others.
  const failures = [];
  const counts = {};
  for (const check of [costParity, everyModel, everyComparison, exploreCosts, costBars])
    try {
      counts[check.name] = await check();
    } catch (error) {
      failures.push(new Error(check.name + ': ' + error.message));
    }
  if (failures.length) throw new AggregateError(failures, failures.map((f) => f.message).join('\n\n'));
  console.log(
    `${counts.costParity} costs match the finder rules; ${counts.everyModel} model pages and Compare on ${counts.everyComparison} boards show no $0, NaN or Infinity.`,
  );
  for (const [width, height] of [
    [1280, 900],
    [390, 844],
  ]) {
    await client.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    for (const theme of ['light', 'dark']) {
      await client.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-color-scheme', value: theme }],
      });
      await session.navigate(base);
      await wait('Feature work', "!!document.querySelector('[data-task=feature-logic][aria-pressed=true]')");
      // Read what the browser requested, so an import that the generator overlooks also fails here.
      const scripts = await evaluate(
        "performance.getEntriesByType('resource').map(r => r.name).filter(name => /\\.m?js(\\?|$)/.test(name))",
      );
      assert.ok(scripts.some((url) => url.includes('/finder/selection.mjs')), 'finder module requested');
      assert.deepEqual(scripts.filter((url) => !/\?v=[0-9a-f]{16}$/.test(url)), [], 'scripts without a content hash');
      await frame();
      assert.ok(await evaluate("document.querySelector('.brand img').naturalWidth > 0"));
      await inspect('finder ' + width);
      await capture('finder', width, theme);
      assert.deepEqual(
        await evaluate("Array.from(document.querySelectorAll('#nav > a'), a => a.textContent)"),
        ['Finder', 'Explore', 'Models', 'Prices', 'How it works', 'API'],
      );
      assert.equal(await evaluate("document.querySelector('#nav > a:last-of-type').href"), base + 'api/');
      assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#nav a'), a => a.href)"),
        [...sharedLinks.map(link => base + link), 'https://github.com/agent-orc/token-economy']);
      if (theme === 'light') await rankings();
      for (const route of [
        'explore',
        'models',
        'model?id=gpt-6.2-sol',
        'prices',
        'how',
        'compare',
        'cost',
        'coverage',
        'routes',
        'guides',
      ]) {
        await view(route);
        await inspect(route + ' ' + width);
        if (['explore', 'prices', 'how'].includes(route)) await capture(route, width, theme);
        if (route === 'explore' && theme === 'light') await dotSelection();
        if (route === 'compare') {
          const verdict = await evaluate("document.querySelector('#verdict').innerText");
          assert.match(verdict, /8\.11×/);
          assert.match(verdict, /Astra ultra is not measured.*for max/s);
          assert.equal(await evaluate("document.querySelector('#board').value"), 'aacode21');
        }
      }
    }
  }
  await view('finder');
  await download();
  await evaluate(
    "document.querySelectorAll('#fbody [data-pin]')[0].click(); document.querySelectorAll('#fbody [data-pin]')[1].click()",
  );
  const pinned = await evaluate('U.pins');
  assert.equal(pinned.length, 2);
  await click('#tray a');
  await wait('pinned comparison', "!!document.querySelector('#choose')");
  assert.deepEqual(
    await evaluate(
      "Array.from(document.querySelectorAll('.pick'), (_, i) => U.code([document.querySelector('#m'+i).value, document.querySelector('#e'+i).value]))",
    ),
    pinned,
  );
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'k', modifiers: 2 });
  await wait('Ctrl+K', "!!document.querySelector('#quick[open]')");
  await client.send('Input.insertText', { text: 'GPT-6.2 Sol' });
  await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter' });
  await wait('model search result', "document.querySelector('main h1')?.innerText === 'GPT-6.2 Sol'");
  await inspect('model details');
  await view('finder?task=reasoning');
  await wait('reasoning bookmark', "document.querySelector('[data-task=reasoning]')?.ariaPressed === 'true'");
  await view('models');
  await evaluate("location.hash = 'install'");
  await wait('install bookmark', "location.hash === '#guides' && !!document.querySelector('#ci')");
  await session.navigate(base + '#suggest');
  await wait(
    'library bookmark',
    "location.pathname.endsWith('/library.html') && location.hash === '#suggest' && document.getElementById('suggest')",
  );
  await session.navigate(base + 'api/');
  await click('.site-menu-button');
  await click('.site-nav-heading');
  const menu = await evaluate("Array.from(document.querySelectorAll('.site-nav-groups a'), a => a.href)");
  assert.deepEqual(menu.slice(0, -1), sharedLinks.map(link => base + link));
  assert.equal(menu.at(-1), 'https://github.com/agent-orc/token-economy');
  await click('.site-nav-groups a');
  await wait('legacy header opens Finder', "!!document.querySelector('[data-task=feature-logic][aria-pressed=true]')");
  await inspect('return from API');
  await client.send('Emulation.setScriptExecutionDisabled', { value: true });
  await session.navigate(base);
  assert.deepEqual(
    await evaluate("Array.from(document.querySelectorAll('noscript a'), a => a.getAttribute('href'))"),
    ['library.html', 'data/cost-frontier.json'],
  );
  assert.deepEqual(errors, []);
  console.log(
    policy.tasks.length +
      ' tasks at all targets, all views, 3D selection, comparison, quick search, CSV and bookmarks passed.',
  );
} finally {
  await session.close();
  server.close();
  await rm(downloads, { recursive: true, force: true });
}
