import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import byteRange from '../desktop/byte-range.cjs';
const root = new URL('../dist/', import.meta.url);
async function files(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const result = await Promise.all(entries.map(entry => entry.isDirectory()
    ? files(new URL(`${entry.name}/`, directory), `${prefix}${entry.name}/`)
    : [`${prefix}${entry.name}`]));
  return result.flat().filter(name => name !== 'sw.js' && name !== 'offline-packs.json').sort();
}
const paths = await files(root);
// Region selection and credits remain usable before downloading walking artwork.
const overviews = JSON.parse(await readFile(new URL('../src/features/safari/region-overviews.json', import.meta.url), 'utf8'));
const sinnohOverview = JSON.parse(await readFile(new URL('../src/features/safari/sinnoh-overview.json', import.meta.url), 'utf8'));
const sharedPaths = new Set([...Object.values(overviews), sinnohOverview].map(overview => `safari/${overview.file}`));
const groups = new Map([['core', { title: 'SQL and shared game files', entries: [] }],
  ...['kanto', 'johto', 'hoenn', 'sinnoh'].map(id => [id, { title: id[0].toUpperCase() + id.slice(1), entries: [] }]),
  ['music', { title: 'Game music', entries: [] }]]);
for (const path of paths) {
  const region = /^safari\/(?:worlds\/)?(kanto|johto|hoenn|sinnoh)\//.exec(path)?.[1];
  const shared = sharedPaths.has(path) || /(?:^|\/)(?:CREDITS|README|LICENSE)(?:\.|$)/i.test(path);
  const id = shared ? 'core' : path.startsWith('music/') ? 'music' : region ?? 'core';
  const content = await readFile(new URL(path, root));
  groups.get(id).entries.push({ path, hash: createHash('sha256').update(content).digest('hex'), bytes: content.length });
}
const packs = [...groups].map(([id, { title, entries }]) => ({ id, title, entries,
  bytes: entries.reduce((sum, entry) => sum + entry.bytes, 0),
  version: createHash('sha256').update(JSON.stringify(entries)).digest('hex').slice(0, 16),
}));
const template = await readFile(new URL('./offline-worker.template.js', import.meta.url), 'utf8');
const version = createHash('sha256').update(template).update(JSON.stringify(packs)).update(byteRange.parseByteRange.toString()).digest('hex').slice(0, 16);
const source = template.replace('__BUILD_VERSION__', version).replace('__PACKS__', JSON.stringify(packs)).replace('__BYTE_RANGE__', byteRange.parseByteRange.toString());
await writeFile(new URL('sw.js', root), source);
await writeFile(new URL('offline-packs.json', root), JSON.stringify(packs.map(({ entries, ...pack }) => ({ ...pack, files: entries.length })), null, 2));
console.log(`Offline core: ${packs[0].bytes} bytes; optional packs: ${packs.slice(1).map(p => `${p.id} ${p.bytes}`).join(', ')} (${version}).`);
