import { createInterface } from 'node:readline';

const days = new Map();
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (!line.trim()) continue;
  const entry = JSON.parse(line);
  if (!entry.logger?.startsWith('http.log.access.')) continue;

  const { ts, status, duration, method, path, client, source } = entry;
  if (!Number.isFinite(ts) || !Number.isInteger(status) || !Number.isFinite(duration) ||
      typeof path !== 'string' || typeof method !== 'string' || typeof source !== 'string' ||
      !['bot', 'browser'].includes(client)) {
    throw new Error('Expected the filtered access log from deploy/site/Caddyfile');
  }

  const date = new Date(ts * 1000).toISOString().slice(0, 10);
  if (!days.has(date)) {
    days.set(date, {
      requests: 0, pageViews: 0, bots: 0, '4xx': 0, '5xx': 0,
      byPage: Object.create(null), bySource: Object.create(null), durations: [],
    });
  }
  const day = days.get(date);
  day.requests++;
  day.durations.push(duration);
  if (client === 'bot') day.bots++;
  if (status >= 400 && status < 500) day['4xx']++;
  if (status >= 500 && status < 600) day['5xx']++;

  if (client === 'browser' && method === 'GET' && status === 200 &&
      (path.endsWith('/') || path.endsWith('.html'))) {
    const page = path.replace(/\/index\.html$/, '/');
    day.pageViews++;
    day.byPage[page] = (day.byPage[page] ?? 0) + 1;
    day.bySource[source] = (day.bySource[source] ?? 0) + 1;
  }
}

for (const date of [...days.keys()].sort()) {
  const { durations, ...counts } = days.get(date);
  durations.sort((a, b) => a - b);
  const percentileMs = p => durations[Math.ceil(p * durations.length) - 1] * 1000;
  console.log(JSON.stringify({ date, ...counts, p50Ms: percentileMs(0.5), p95Ms: percentileMs(0.95) }));
}
