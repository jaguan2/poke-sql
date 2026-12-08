import { useEffect, useState } from "react";
import type { PokemonProfile } from "../../shared/pokemon/profile";
import { TypeBadge } from "../../shared/pokemon/TypeBadge";
import { pokemonSprite } from "../../shared/pokemon/sprites";
import { loadPokedexEntry, type PokedexEntry } from "../../shared/pokemon/pokedex-entry";
import "./SafariPokedexEntry.css";

type EntryState = { id: number; status: "ready"; entry: PokedexEntry } | { id: number; status: "error" };

export function SafariPokedexEntry({ pokemon, shiny }: { pokemon: PokemonProfile; shiny?: boolean }) {
  const [details, setDetails] = useState<EntryState | null>(null);
  useEffect(() => {
    let disposed = false;
    loadPokedexEntry(pokemon.id).then(entry => {
      if (!disposed) setDetails({ id: pokemon.id, status: "ready", entry });
    }).catch(() => { if (!disposed) setDetails({ id: pokemon.id, status: "error" }); });
    return () => { disposed = true; };
  }, [pokemon.id]);
  const current = details?.id === pokemon.id ? details : null;
  const entry = current?.status === "ready" ? current.entry : null;
  return <article className="safari-pokedex-entry" aria-label={`${pokemon.name} Pokédex entry`} aria-busy={!current}>
    <header><span className="safari-entry-light" aria-hidden="true" /><span>Pokédex data registered!</span></header>
    <div className="safari-entry-profile">
      <div className="safari-entry-portrait"><img src={pokemonSprite(pokemon.id, shiny)} alt={shiny ? `Shiny ${pokemon.name}` : pokemon.name} width={192} height={192} /></div>
      <div className="safari-entry-identity">
        <h3>{pokemon.name}</h3><p>{shiny && "✦ Shiny · "}{entry?.category ?? "Pokémon"}</p>
        <div className="safari-entry-types"><TypeBadge type={pokemon.type1} />{pokemon.type2 && <TypeBadge type={pokemon.type2} />}</div>
        <dl><div><dt>Height</dt><dd>{pokemon.heightM.toLocaleString()} m</dd></div><div><dt>Weight</dt><dd>{pokemon.weightKg.toLocaleString()} kg</dd></div><div><dt>Generation</dt><dd>{pokemon.generationId}</dd></div></dl>
      </div>
    </div>
    <p className="safari-entry-description" role={entry ? undefined : "status"}>{entry?.description ?? (current?.status === "error" ? "Pokédex entry unavailable. Reload to retry." : "Loading Pokédex entry…")}</p>
    {entry && <footer>Pokédex description · Pokémon {entry.version}</footer>}
  </article>;
}
