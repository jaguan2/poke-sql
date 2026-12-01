type Catalog = typeof import("./pokedex-entries.json");
export type PokedexEntry = Readonly<Catalog["entries"]["1"]>;
let pending: Promise<Readonly<Record<string, PokedexEntry>>> | undefined;

/** Load bundled descriptions only when a catch entry needs them. */
export async function loadPokedexEntry(id: number): Promise<PokedexEntry> {
  const entries: Readonly<Record<string, PokedexEntry>> = await (pending ??= import("./pokedex-entries.json")
    .then(module => module.default.entries)
    .catch(error => { pending = undefined; throw error; }));
  const entry = entries[id];
  if (!entry) throw new Error("Missing bundled Pokédex entry.");
  return entry;
}
