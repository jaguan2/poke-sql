import { encounterTable, sessionZone } from "./zones";
import type { SafariSession } from "./types";
import { pokemonSprite } from "../../shared/pokemon/sprites";

export function SafariSilhouettes({ session, date, registeredIds }: { session: SafariSession; date: string; registeredIds: readonly number[] }) {
  if (!session.park) return null;
  const habitats = session.park.habitats.map(h => {
    const zone = sessionZone({ zoneId: h.id, park: session.park });
    return { zone, species: encounterTable(zone, "clear", undefined, date).rows.map(row => row.pokemon) };
  });
  const current = habitats.find(h => h.zone.id === session.zoneId)!;
  const known = new Set(registeredIds);
  const group = (habitat: typeof current) => <div className="safari-silhouette-habitat" key={habitat.zone.id}>
    <h4>{habitat.zone.name}</h4><ul>{habitat.species.map(p => <li key={p.id} data-pokemon-id={p.id} data-revealed={known.has(p.id)}>
      <img className={known.has(p.id) ? "" : "is-silhouette"} src={pokemonSprite(p.id)} alt={known.has(p.id) ? p.name : "Unknown Pokémon silhouette"} width={48} height={48} />
      <span>{known.has(p.id) ? p.name : "???"}</span>
    </li>)}</ul>
  </div>;
  return <section className="safari-silhouettes" aria-label="Today's Safari Pokémon">
    <header><h3>Today's sightings</h3><small>{session.park.day ?? date} · UTC</small></header>
    <p>Silhouettes show available Pokémon. Caught species are revealed; use SQL to identify the rest.</p>
    {group(current)}
    <details className="safari-park-all-sightings"><summary>All six habitats · {new Set(habitats.flatMap(h => h.species.map(p => p.id))).size} species</summary>
      {habitats.filter(h => h !== current).map(group)}
    </details>
  </section>;
}
