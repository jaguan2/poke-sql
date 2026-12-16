import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

/** A real production app under a subdirectory, with controlled worker versions
 * and one network fault. Only the test server changes the generated worker. */
export async function serveOfflineSite() {
  const state = { failSprite: false, failPath: '', claim: true, revision: 1, requests: {} as Record<string, number> };
  const root = path.resolve('dist');
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (!url.pathname.startsWith('/practice/')) { response.writeHead(404).end(); return; }
    const asset = url.pathname.slice('/practice/'.length) || 'index.html';
    state.requests[asset] = (state.requests[asset] ?? 0) + 1;
    if (asset === state.failPath) { response.writeHead(503).end('fixture: failed optional download'); return; }
    if (asset === 'sprites/1.png' && state.failSprite) { response.writeHead(503).end('fixture: unavailable sprite'); return; }
    const filename = path.resolve(root, asset);
    if (path.relative(root, filename).startsWith('..')) { response.writeHead(404).end(); return; }
    try {
      const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png', '.svg': 'image/svg+xml' };
      let content = await readFile(filename);
      if (asset === 'sprites/1.png' && state.revision > 1) content = Buffer.concat([content, Buffer.from(`revision:${state.revision}`)]);
      if (asset === 'sw.js') {
        const source = content.toString();
        let versioned = source.replace(/const CACHE = PREFIX \+ '[^']+';/, `const CACHE = PREFIX + 'offline-test-${state.revision}';`);
        if (versioned === source) throw new Error('Missing generated cache version');
        if (state.revision > 1) {
          const sprite = Buffer.concat([await readFile(path.resolve(root, 'sprites/1.png')), Buffer.from(`revision:${state.revision}`)]);
          const hash = createHash('sha256').update(sprite).digest('hex');
          versioned = versioned.replace(/("path":"sprites\/1.png","hash":")[a-f0-9]+/, `$1${hash}`);
        }
        const worker = state.claim ? versioned : versioned.replace('await self.clients.claim();', '/* Initial claim is explicitly requested by this test. */');
        content = Buffer.from(worker + "\nself.addEventListener('message', event => { if (event.data === 'claim-test') event.waitUntil(self.clients.claim()); });\n");
      }
      response.writeHead(200, { 'Content-Type': types[path.extname(filename)] ?? 'application/octet-stream', 'Cache-Control': 'no-store', Vary: 'Origin' }).end(content);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing test server port');
  let closed = false;
  return { state, url: `http://127.0.0.1:${address.port}/practice/`, close: async () => {
    if (closed) return;
    closed = true;
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  } };
}
