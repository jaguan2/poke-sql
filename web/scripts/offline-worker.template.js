// Generated manifest; all URLs and cache cleanup stay within this deployment.
const PREFIX = 'pokesql-offline:' + self.registration.scope + ':';
const CACHE = PREFIX + '__BUILD_VERSION__';
const PACKS = __PACKS__;
const parseByteRange = __BYTE_RANGE__;
const META = new URL('__pokesql_pack__', self.registration.scope).href;
const names = new Map(PACKS.map(pack => [pack.id, pack.id === 'core' ? CACHE : PREFIX + 'pack:' + pack.id + ':' + pack.version]));
const byPath = new Map(PACKS.flatMap(pack => pack.entries.map(entry => [new URL(entry.path, self.registration.scope).href, pack])));
const jobs = new Map();
const descriptions = new Map();

async function description(name) {
  if (!name || !await caches.has(name)) { descriptions.delete(name); return; }
  if (descriptions.has(name)) return descriptions.get(name);
  const cache = await caches.open(name);
  try {
    const meta = await (await cache.match(META))?.json();
    if (!meta || typeof meta.id !== 'string' || !Array.isArray(meta.entries)
      || !meta.entries.every(entry => entry && typeof entry.path === 'string' && typeof entry.hash === 'string')) return;
    descriptions.set(name, meta); return meta;
  } catch { /* A damaged marker is incomplete; verified responses can be reused. */ }
}
async function sources() {
  return Promise.all((await caches.keys()).filter(name => name.startsWith(PREFIX)).map(async name => {
    const cache = await caches.open(name), meta = await description(name);
    return { name, cache, meta, hashes: new Map(meta?.entries.map(entry => [entry.path, entry.hash])) };
  }));
}
async function hashMatches(response, hash) {
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('') === hash;
}
async function install(pack, onProgress = () => {}) {
  const name = names.get(pack.id);
  if (await description(name)) return;
  if (jobs.has(pack.id)) return jobs.get(pack.id);
  const job = (async () => {
    const previous = (await sources()).filter(source => source.name !== name);
    const cache = await caches.open(name);
    let done = 0;
    try {
      for (let i = 0; i < pack.entries.length; i += 8) {
        const batch = await Promise.allSettled(pack.entries.slice(i, i + 8).map(async entry => {
          const url = new URL(entry.path, self.registration.scope);
          let response;
          for (const source of previous) {
            if (source.meta && source.hashes.get(entry.path) !== entry.hash) continue;
            const cached = await source.cache.match(url, { ignoreVary: true });
            // Pre-pack installations have no manifest; verify bytes before reuse.
            if (cached && (source.meta || await hashMatches(cached, entry.hash))) { response = cached; break; }
          }
          if (!response) {
            response = await fetch(new Request(url, { cache: 'reload' }));
            if (!response.ok || response.status !== 200 || !await hashMatches(response, entry.hash)) throw new Error('A download failed verification. Retry when online.');
          }
          await cache.put(url, response);
          onProgress(++done, pack.entries.length);
        }));
        const failure = batch.find(result => result.status === 'rejected');
        if (failure) throw failure.reason;
      }
      // Only complete packs are visible to fetch/status. A failed replacement
      // never deletes a previous version or any trainer IndexedDB/localStorage.
      await cache.put(META, new Response(JSON.stringify(pack), { headers: { 'Content-Type': 'application/json' } }));
      descriptions.set(name, pack);
    } catch (error) { await caches.delete(name); throw error; }
  })();
  jobs.set(pack.id, job);
  try { await job; } finally { jobs.delete(pack.id); }
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const previous = await sources();
  const selected = new Set(previous.map(source => source.meta?.id).filter(Boolean));
  // Keep the full offline capability of legacy complete-tree installations.
  for (const source of previous.filter(source => !source.meta)) {
    const urls = new Set((await source.cache.keys()).map(request => request.url));
    for (const pack of PACKS) if (pack.entries.every(entry => urls.has(new URL(entry.path, self.registration.scope).href))) selected.add(pack.id);
  }
  const created = [];
  try {
    for (const pack of PACKS.filter(pack => pack.id === 'core' || selected.has(pack.id))) {
      const name = names.get(pack.id), existed = !!await description(name);
      await install(pack);
      if (!existed) created.push(name);
    }
  } catch (error) {
    for (const name of created) { descriptions.delete(name); await caches.delete(name); }
    throw error;
  }
})()));

async function cleanup() {
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX) || [...names.values()].includes(name)) continue;
    const old = await description(name);
    if (!old || await description(names.get(old.id))) { descriptions.delete(name); await caches.delete(name); }
  }
}
self.addEventListener('activate', event => event.waitUntil((async () => { await cleanup(); await self.clients.claim(); })()));
self.addEventListener('message', event => {
  const port = event.ports[0];
  if (!port || !['packs', 'download-pack'].includes(event.data?.action)) return;
  event.waitUntil((async () => {
    try {
      if (event.data.action === 'download-pack') {
        const pack = PACKS.find(pack => pack.id === event.data.id);
        if (!pack || pack.id === 'core') throw new Error('Unknown optional pack.');
        await install(pack, (done, total) => port.postMessage({ progress: { done, total } }));
      }
      const packs = await Promise.all(PACKS.map(async ({ entries, ...pack }) => ({ ...pack, installed: !!await description(names.get(pack.id)) })));
      port.postMessage({ packs });
    } catch (error) { port.postMessage({ error: error instanceof Error ? error.message : 'Offline download failed.' }); }
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const pack = event.request.mode === 'navigate' ? PACKS[0] : byPath.get(url.href);
    const name = pack && names.get(pack.id);
    const cache = name && await description(name) ? await caches.open(name) : null;
    const key = event.request.mode === 'navigate' ? new URL('index.html', self.registration.scope) : event.request;
    const cached = cache && await cache.match(key, { ignoreVary: true });
    const rangeHeader = event.request.headers.get('Range');
    if (cached && rangeHeader && /\.(mp3|wav)$/.test(url.pathname)) {
      // Blob slicing avoids a full JS ArrayBuffer allocation for every seek.
      const content = await cached.blob(), range = parseByteRange(rangeHeader, content.size);
      const headers = new Headers(cached.headers);
      headers.delete('Content-Encoding'); headers.delete('Content-Length'); headers.set('Accept-Ranges', 'bytes');
      if (!range) { headers.set('Content-Range', 'bytes */' + content.size); return new Response(null, { status: 416, headers }); }
      headers.set('Content-Range', 'bytes ' + range.start + '-' + range.end + '/' + content.size);
      headers.set('Content-Length', String(range.end - range.start + 1));
      return new Response(content.slice(range.start, range.end + 1), { status: 206, headers });
    }
    return cached || fetch(event.request);
  })());
});
