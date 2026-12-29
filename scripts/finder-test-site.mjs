import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';

export const site = resolve(import.meta.dirname, '../website');
export const readJson = async path => JSON.parse(await readFile(resolve(site, path)));
export async function serveFinder() {
  const prefix = '/token-economy/';
  const mime = { '.svg': 'image/svg+xml', '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      const file = resolve(site, path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''));
      if (!path.startsWith(prefix) || !file.startsWith(site + sep)) throw new Error('Unknown resource');
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { server, base: 'http://127.0.0.1:' + server.address().port + prefix };
}
