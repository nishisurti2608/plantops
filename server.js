import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './lib/store.js';
import { ValidationError } from './lib/domain.js';

const root = dirname(fileURLToPath(import.meta.url));
const contentTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.avif': 'image/avif' };

export function createApp({ database = resolve(root, 'data/plantops.sqlite') } = {}) {
  if (database !== ':memory:') mkdirSync(dirname(database), { recursive: true });
  const store = createStore(database);
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const json = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(payload));
    };
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        if (req.method === 'GET' && url.pathname === '/api/state') return json(200, store.state());
        if (req.method !== 'POST' && req.method !== 'PATCH') return json(405, { error: 'Method not allowed.' });
        if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) throw new ValidationError('Cross-origin changes are not allowed.', 403);
        if (!(req.headers['content-type'] ?? '').startsWith('application/json')) throw new ValidationError('Send JSON content.', 415);
        const chunks = [];
        let bytes = 0;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > 65536) throw new ValidationError('Request is too large.', 413);
          chunks.push(chunk);
        }
        let body;
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new ValidationError('Invalid JSON.'); }
        if (!body || Array.isArray(body) || typeof body !== 'object') throw new ValidationError('Send a JSON object.');
        let match;
        if (req.method === 'POST' && url.pathname === '/api/leads') return json(201, store.addLead(body));
        if (req.method === 'PATCH' && (match = url.pathname.match(/^\/api\/leads\/([^/]+)$/))) return json(200, store.updateLead(match[1], body));
        if (req.method === 'POST' && url.pathname === '/api/quotes') return json(201, store.addQuote(body));
        if (req.method === 'POST' && (match = url.pathname.match(/^\/api\/quotes\/([^/]+)\/accept$/))) return json(200, store.acceptQuote(match[1]));
        if (req.method === 'POST' && url.pathname === '/api/visits') return json(201, store.addVisit(body));
        if (req.method === 'POST' && (match = url.pathname.match(/^\/api\/visits\/([^/]+)\/complete$/))) return json(200, store.completeVisit(match[1], body));
        if (req.method === 'POST' && url.pathname === '/api/demo/reset') { store.reset(); return json(200, store.state()); }
        return json(404, { error: 'Route not found.' });
      }
      if (req.method !== 'GET') return json(405, { error: 'Method not allowed.' });
      const files = { '/': 'index.html', '/index.html': 'index.html', '/app.js': 'app.js', '/styles.css': 'styles.css', '/favicon.svg': 'favicon.svg', '/benjis-logo.avif': 'benjis-logo.avif' };
      const file = files[url.pathname];
      if (!file) return json(404, { error: 'Page not found.' });
      const data = await readFile(resolve(root, 'public', file));
      res.writeHead(200, { 'Content-Type': contentTypes[extname(file)], 'Cache-Control': 'no-cache' });
      res.end(data);
    } catch (error) {
      if (!(error instanceof ValidationError)) console.error(error);
      json(error instanceof ValidationError ? error.status : 500, { error: error instanceof ValidationError ? error.message : 'Something went wrong. Please try again.' });
    }
  });
  server.on('close', () => store.close());
  return { server, store };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server } = createApp({ database: process.env.DATABASE_PATH || resolve(root, 'data/plantops.sqlite') });
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '127.0.0.1';
  server.listen(port, host, () => console.log(`PlantOps is ready at http://${host}:${server.address().port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
}
