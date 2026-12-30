// Checks the library page header: the CTA row keeps clear of the rule below it,
// "More" lines up with the direct nav links, and the removed "example below" claim stays gone.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { launchBrowser } from './headless-browser.mjs';

const site = resolve(import.meta.dirname, '../website');
const prefix = '/token-economy/';
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = resolve(site, path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(prefix) || !file.startsWith(site + sep)) throw new Error('Unknown resource');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
});

const libraryHtml = await readFile(resolve(site, 'library.html'), 'utf8');
assert.ok(!libraryHtml.includes('example below'), 'library.html still points to "the example below"');

const box = `(() => {
  const rect = el => { const b = el.getBoundingClientRect(); return { top: b.top, height: b.height }; };
  return { heading: rect(document.querySelector('.site-nav-heading')), direct: rect(document.querySelector('.site-nav-direct')) };
})()`;
const assertAligned = (state, label) => {
  assert.ok(Math.abs(state.heading.top - state.direct.top) <= 1, `"More" top misaligned at ${label}: ${JSON.stringify(state)}`);
  assert.ok(Math.abs(state.heading.height - state.direct.height) <= 1, `"More" height mismatched at ${label}: ${JSON.stringify(state)}`);
};

const session = await launchBrowser({ name: 'library header' });
try {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + prefix;

  for (const width of [1440, 390]) {
    await session.client.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await session.navigate(base + 'library.html');
    await session.waitUntil('library page data', "!document.querySelector('[data-pending-content]')");
    const gap = await session.evaluate(`(() => {
      const buttons = document.querySelectorAll('.cta .btn');
      const lastButton = buttons[buttons.length - 1].getBoundingClientRect();
      const nextSection = document.querySelector('main section').getBoundingClientRect();
      return nextSection.top - lastButton.bottom;
    })()`);
    assert.ok(gap >= 24, `Only ${gap}px between the last button and the rule below it at ${width}px`);
  }

  await session.client.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await session.navigate(base + 'library.html');
  await session.waitUntil('library page data', "!document.querySelector('[data-pending-content]')");
  assertAligned(await session.evaluate(box), 'rest');

  await session.evaluate("document.querySelector('.site-nav-heading').click()");
  const openState = await session.evaluate(box);
  assert.equal(await session.evaluate("document.querySelector('.site-nav-group').hasAttribute('data-open')"), true);
  assertAligned(openState, 'open');

  await session.evaluate("document.querySelector('.site-nav-direct').setAttribute('aria-current', 'page')");
  assertAligned(await session.evaluate(box), 'current');

  console.log('Library header spacing and "More" alignment passed at 1440 and 390 px.');
} finally {
  await session.close();
  server.close();
}
