import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { chmod, cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '../..');
const prefix = '/token-economy/';
const name = 'te-site-test-' + process.pid;
const binary = process.env.CADDY_BIN;
const temp = await mkdtemp(join(tmpdir(), 'te-site-'));

async function start() {
  if (!binary) {
    return spawn('docker', ['run', '--rm', '--name', name, '--read-only', '--memory=64m',
      '-p', '127.0.0.1:8080:8080', '-p', '127.0.0.1:9180:9180', 'te-site:test']);
  }
  assert.match(execFileSync(binary, ['version'], { encoding: 'utf8' }), /^v2\.11\.4\b/);
  await cp(join(root, 'website'), join(temp, 'token-economy'), {
    recursive: true,
    filter: path => !['README.md', 'DEPLOY.md', '_includes'].includes(basename(path)),
  });
  await chmod(temp, 0o555);
  return spawn(resolve(binary), ['run', '--config', join(import.meta.dirname, 'Caddyfile')], {
    cwd: temp,
    env: { ...process.env, GOMEMLIMIT: '40MiB', XDG_CONFIG_HOME: temp, XDG_DATA_HOME: temp },
  });
}

function numbers(input) {
  const output = execFileSync(process.execPath, [join(import.meta.dirname, 'numbers.mjs')], {
    input, encoding: 'utf8',
  });
  return output.trim().split('\n').map(line => JSON.parse(line));
}

async function exercise() {
  const base = 'http://127.0.0.1:8080';
  const health = await fetch(base + '/health');
  assert.equal(health.status, 200);
  assert.equal(await health.text(), 'OK');
  const missing = await readFile(join(root, 'website/404.html'), 'utf8');
  const home = await readFile(join(root, 'website/index.html'), 'utf8');
  const error = '{"error":"not_found","status":404}';
  const cases = [
    ['', 200, 'text/html', home],
    ['models/', 200, 'text/html'],
    ['library.html', 200, 'text/html'],
    ['', 200, 'text/html', home, 'bot'],
    ['navigation.css', 200, 'text/css'],
    ['data/site-status.json', 200, 'application/json'],
    ['data/does-not-exist.json', 404, 'application/json', error],
    ['api/v1/models.json', 404, 'application/json', error],
    ['missing/page', 404, 'text/html', missing],
    ['/metrics', 404, 'text/html', missing],
  ];
  for (let round = 0; round < 300; round++) {
    await Promise.all(cases.map(async ([suffix, status, type, body, client], index) => {
      const path = suffix.startsWith('/') ? suffix : prefix + suffix;
      const headers = {
        'User-Agent': client === 'bot' ? 'Googlebot/SecretAgent' : 'Mozilla/5.0 SecretAgent',
        Cookie: 'tracking=SecretCookie',
        'X-Forwarded-For': '192.0.2.123',
      };
      if (index % 2 === 0) headers.Referer = 'https://news.example:8443/private-path?ref=SecretRef';
      if (index === 1) headers.Referer = 'https://192.0.2.123/private-path';
      const response = await fetch(base + path + '?key=SecretQuery', { headers, redirect: 'manual' });
      assert.equal(response.status, status, path);
      assert.equal(response.headers.get('content-type')?.split(';')[0], type, path);
      if (suffix.startsWith('data/')) {
        assert.equal(response.headers.get('access-control-allow-origin'), '*');
        assert.equal(response.headers.get('cache-control'), 'public, max-age=300');
      }
      const text = await response.text();
      if (body) assert.equal(text, body, path);
      else if (type === 'application/json') JSON.parse(text);
      else assert.ok(text.length > 0);
    }));
  }
  const metrics = await fetch('http://127.0.0.1:9180/metrics');
  assert.equal(metrics.status, 200);
  const scrape = await metrics.text();
  assert.match(scrape, /^caddy_http_requests_total\{/m);
  const rss = Number(scrape.match(/^process_resident_memory_bytes (\S+)/m)[1]);
  console.log('Linux Caddy RSS after load (bytes)', rss);
}

function checkLogs(stdout, stderr) {
  assert.doesNotMatch(stdout + stderr, /127\.0\.0\.1|192\.0\.2\.123|Secret|Mozilla|Googlebot|private-path|:8443|\?key=|\/health/);
  const rows = stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(rows.length, 3000);
  for (const row of rows) {
    assert.match(row.logger, /^http\.log\.access\./);
    for (const field of ['request', 'resp_headers', 'user_id']) assert.ok(!(field in row));
    assert.ok(!row.path.includes('?'));
    assert.equal(row.method, 'GET');
    assert.ok(['browser', 'bot'].includes(row.client));
    assert.ok(['news.example', 'direct'].includes(row.source));
  }
  // Only shift timestamps if the test happened to cross UTC midnight.
  const date = new Date(rows[0].ts * 1000).toISOString().slice(0, 10);
  const input = rows.every(row => new Date(row.ts * 1000).toISOString().startsWith(date))
    ? stdout
    : rows.map(row => JSON.stringify({ ...row, ts: rows[0].ts })).join('\n');
  const durations = rows.map(row => row.duration).sort((a, b) => a - b);
  assert.deepEqual(numbers(input), [{
    date, requests: 3000, pageViews: 900, bots: 300, '4xx': 1200, '5xx': 0,
    byPage: { [prefix]: 300, [prefix + 'models/']: 300, [prefix + 'library.html']: 300 },
    bySource: { 'news.example': 600, direct: 300 },
    p50Ms: durations[1499] * 1000, p95Ms: durations[2849] * 1000,
  }]);
  const failure = { ...rows[0], ts: 0, status: 503, duration: 0.125 };
  const head = { ...failure, ts: 86400, status: 200, method: 'HEAD', path: prefix };
  const empty = { requests: 1, pageViews: 0, bots: 0, '4xx': 0, byPage: {}, bySource: {}, p50Ms: 125, p95Ms: 125 };
  assert.deepEqual(numbers([head, failure].map(row => JSON.stringify(row)).join('\n')), [
    { ...empty, date: '1970-01-01', '5xx': 1 },
    { ...empty, date: '1970-01-02', '5xx': 0 },
  ]);
  console.log('Passed 3000 requests, 900 page views, 300 bots, 1200 client errors, privacy and daily totals');
}

let stdout = '';
let stderr = '';
try {
  const server = await start();
  server.stdout.on('data', data => { stdout += data; });
  server.stderr.on('data', data => { stderr += data; });
  const closed = once(server, 'close');
  try {
    for (let retry = 0; !stderr.includes('serving initial configuration'); retry++) {
      if (server.exitCode !== null || retry >= 200) throw new Error(stderr || 'Startup timed out');
      await delay(50);
    }
    await exercise();
  } finally {
    if (server.exitCode === null) {
      if (binary) server.kill();
      else execFileSync('docker', ['stop', name]);
    }
    await closed;
  }
  checkLogs(stdout, stderr);
} finally {
  await chmod(temp, 0o700);
  await rm(temp, { recursive: true, force: true });
}
