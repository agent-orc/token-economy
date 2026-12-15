import assert from 'node:assert/strict';
import { launchBrowser } from './headless-browser.mjs';
import { readJson, serveFinder } from './finder-test-site.mjs';

const atlas = await readJson('data/cost-frontier.json');
function inspect() {
  const issues = [];
  const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  for (const tile of document.querySelectorAll('.cat')) {
    const bounds = tile.getBoundingClientRect();
    const walker = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT);
    const boxes = [tile.querySelector('svg').getBoundingClientRect()];
    while (walker.nextNode()) {
      if (!walker.currentNode.textContent.trim()) continue;
      const range = new Range();
      range.selectNodeContents(walker.currentNode);
      boxes.push(...range.getClientRects());
    }
    if (boxes.some(r => !r.width || r.left < bounds.left || r.right > bounds.right || r.top < bounds.top || r.bottom > bounds.bottom))
      issues.push(tile.dataset.cat + ' clipped');
  }
  const svg = document.querySelector('#plot svg.main');
  const bounds = svg.getBoundingClientRect();
  const labels = [...svg.querySelectorAll('text')].filter(el => el.textContent.trim());
  const marks = [...svg.querySelectorAll('.pt:not(.hide) .mark,.ring')].map(el => el.getBoundingClientRect());
  const paths = [...svg.querySelectorAll('line,.frontier,.ladder')];
  for (const [i,label] of labels.entries()) {
    const b = label.getBoundingClientRect();
    if (b.left < bounds.left || b.right > bounds.right || b.top < bounds.top || b.bottom > bounds.bottom)
      issues.push(label.textContent + ' clipped');
    if ([...marks, ...labels.slice(0,i).map(el => el.getBoundingClientRect())].some(r => overlaps(b,r)))
      issues.push(label.textContent + ' overlaps a mark or label');
    for (const path of paths) {
      if (!overlaps(b, path.getBoundingClientRect())) continue;
      const length = path.getTotalLength(), transform = path.getScreenCTM();
      for (let d=0; d <= length; d+=0.5) {
        const p = path.getPointAtLength(d).matrixTransform(transform);
        if (p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom) {
          issues.push(label.textContent + ' crosses ' + path.getAttribute('class')); break;
        }
      }
    }
  }
  if (!svg.querySelector('.pt-label')) issues.push('no model labels');
  if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow');
  return issues;
}

const session = await launchBrowser({ name: 'Atlas layout' });
const { server, base } = await serveFinder();
try {
  for (const width of [1440,1280,390]) {
    await session.client.send('Emulation.setDeviceMetricsOverride', { width, height: width === 390 ? 844 : 900, deviceScaleFactor: 1, mobile: false });
    for (const theme of ['light','dark']) {
      await session.client.send('Emulation.setEmulatedMedia', { features: [
        {name:'prefers-color-scheme',value:theme}, {name:'prefers-reduced-motion',value:'reduce'}] });
      await session.navigate(base+'cost-frontier/');
      await session.waitUntil('board results', "document.querySelector('#picks .num')");
      assert.ok(await session.evaluate("document.querySelector('#picks .num').getBoundingClientRect().bottom < innerHeight"));
      await session.evaluate("document.querySelector('.board-switch summary').click()");
      for (const category of atlas.categories) {
        await session.evaluate(`document.querySelector('[data-cat="${category.id}"]').click()`);
        for (const id of category.benches) {
          await session.evaluate(`document.querySelector('[data-b="${id}"]').click()`);
          assert.deepEqual(await session.evaluate('('+inspect+')()'), [], [id,width,theme].join(' '));
          assert.match(await session.evaluate("document.querySelector('#picks').textContent + document.querySelector('#basis').textContent"), /solved task/i);
        }
      }
      console.log(width, theme, 'all boards checked');
    }
  }
} finally { await session.close(); server.close(); }
