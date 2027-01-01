import { placedObstacles, obstacleName } from "./obstacles";
import { johtoWildRange } from "./johto-encounters";
import { fieldUnlocked } from "./adventure";
import { useState } from "react";
import { areaResearchSql, researchSql, ENCOUNTER_LOCATIONS, RESEARCH_SPECIES, encounterRequirement, locationConnections, type MapTarget } from "./encounter-catalog";
import type { SafariSession } from "./types";
import { zoneById, type ZoneId } from "./zones";

export function PokemonSearch({ session, busy, registeredIds, seenIds, onSelect, onPin, onResearch, onSpecies }: {
  session: SafariSession; busy: boolean; registeredIds: readonly number[]; seenIds: readonly number[];
  onSpecies: (id?: number) => void; onSelect: (id: ZoneId) => void; onPin: (target?: MapTarget) => void; onResearch: (sql: string) => void;
}) {
  const [name, setName] = useState("");
  const species = RESEARCH_SPECIES.find(p => p.name.toLowerCase() === name.trim().toLowerCase());
  const matches = species ? ENCOUNTER_LOCATIONS.filter(e => e.pokemon_id === species.id) : [];
  return <section className="map-pokemon-search" aria-label="Pokémon location search">
    <label>Find Pokémon <input aria-label="Find Pokémon" list="map-research-species" value={name} onChange={e => { setName(e.target.value); onSpecies(RESEARCH_SPECIES.find(p => p.name.toLowerCase() === e.target.value.trim().toLowerCase())?.id); }} placeholder="e.g. Pikachu" /></label>
    <datalist id="map-research-species">{RESEARCH_SPECIES.map(p => <option key={p.id} value={p.name} />)}</datalist>
    {name.trim() && !species && <p>Choose a species from the list. Only Pokémon available in the included regions are listed.</p>}
    {species && <><p>{registeredIds.includes(species.id) ? "Caught" : seenIds.includes(species.id) ? "Seen" : "Not yet discovered"} · {species.name}</p><button className="btn" disabled={busy} onClick={() => onResearch(researchSql(species.name))}>Research {species.name} with SQL</button>
      <ul className="map-encounter-list">{matches.map(e => <li key={`${e.location_id}:${e.method}:${e.task_id}`}>
        <button className="btn" onClick={() => onSelect(e.location_id)}>{e.region} · {e.location}</button><span>{e.method} · {encounterRequirement(session, e)}</span>
        <button className="btn" disabled={busy} onClick={() => onPin({ zoneId: e.location_id, pokemonId: e.pokemon_id })}>Pin {e.location}</button>
      </li>)}</ul></>}
  </section>;
}

export function MapEncounters({ session, id, busy, registeredIds, seenIds, onSelect, onPin, onResearch }: {
  session: SafariSession; id: ZoneId; busy: boolean; registeredIds: readonly number[]; seenIds: readonly number[];
  onSelect: (id: ZoneId) => void; onPin: (target?: MapTarget) => void; onResearch: (sql: string) => void;
}) {
  const range = session.adventure?.active && johtoWildRange(id);
  const entries = ENCOUNTER_LOCATIONS.filter(e => e.location_id === id);
  return <section aria-label={`${zoneById(id).name} Pokémon`}>
    <h4>Pokémon here</h4>
    {range && entries.some(e => e.base_chance !== null) && <p>Wild Pokémon · Lv. {range[0]}–{range[1]}</p>}
    {!!entries.length && <button className="btn" disabled={busy} onClick={() => onResearch(areaResearchSql(id))}>Research {zoneById(id).name} with SQL</button>}
    <p>Base chances describe ordinary encounters. Weather and your last catch can change the next roll.</p>
    {!entries.length && <p>No catch locations are recorded here.</p>}
    <ul className="map-encounter-list">{entries.map(e => <li key={`${e.pokemon_id}:${e.method}:${e.task_id}`}>
      <strong>{e.pokemon_name}</strong><span>{registeredIds.includes(e.pokemon_id) ? "Caught" : seenIds.includes(e.pokemon_id) ? "Seen" : "Undiscovered"} · {e.method}{e.base_chance === null ? "" : ` · ${Math.round(e.base_chance * 1000) / 10}% base`}</span><span>{encounterRequirement(session, e)}</span>
      <div><button className="btn" disabled={busy} onClick={() => onPin({ zoneId: id, pokemonId: e.pokemon_id })}>Track {e.pokemon_name}</button><button className="btn" disabled={busy} onClick={() => onResearch(researchSql(e.pokemon_name))}>SQL research</button></div>
    </li>)}</ul>
    {[...new Set(placedObstacles(id, session.fieldObstacles).filter(o => !o.removed).map(o => o.kind))].map(kind => <p key={kind}>Field obstacle: {obstacleName[kind]} · {fieldUnlocked(session, kind) ? "Ability available" : "Ability not learned"}</p>)}
    <h4>Connections</h4><div className="map-connections">{locationConnections(id).map(to => <button className="btn" key={to} onClick={() => onSelect(to)}>{zoneById(to).name}</button>)}</div>
  </section>;
}
