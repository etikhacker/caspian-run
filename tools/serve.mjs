import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname } from 'node:path';
const root = fileURLToPath(new URL('..', import.meta.url));
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.gz': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
};
const port = Number(process.env.PORT || 5173);
const files =
  /^\/(index\.html|Unity\/Models\/night\.mesh\.gz|src\/(?:[a-z]+\/)*[a-z]+\.(?:js|css)|assets\/(?:coupe\.js|nitro\.mp3))$/;
createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    let path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/') path = '/index.html';
    if (!files.test(path)) return res.writeHead(404).end();
    const body = await readFile(root + path);
    res.writeHead(200, {
      'Content-Type': types[extname(path)],
      'Content-Length': body.length,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
      'Content-Security-Policy':
        "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    });
    res.end(req.method === 'GET' ? body : undefined);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log('Caspian Run • http://127.0.0.1:' + port));
