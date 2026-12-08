import { SIGHTINGS_SQL } from "./park-sightings";
import { validParkTarget, sessionZone, zoneById } from "./zones";
import type { ParkExpedition } from "./safari-rotation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { readLocal, writeLocal } from "../../shared/storage/local";
import { QueryResults } from "../../shared/ui/QueryResults";
import type { QueryResult } from "../../shared/sql/types";
import { ENCOUNTER_LOCATIONS, researchTargets, researchSql, type MapTarget } from "./encounter-catalog";

export interface ResearchEditorProps { value: string; onChange: (value: string) => void; onRun: () => void; controls: ReactNode }
export function EncounterResearch({ request, onRequestLoaded, busy, onQuery, onStop, onPin, editor, park }: {
  park?: ParkExpedition; request?: { name: string }; busy: boolean; onQuery: (sql: string) => Promise<{ results?: QueryResult[]; error?: string }>;
  onRequestLoaded: () => void;
  onStop: () => void; onPin: (target: MapTarget) => void; editor: (props: ResearchEditorProps) => ReactNode;
}) {
  const [sql, setSql] = useState(() => readLocal(park ? "park-research" : "encounter-research", park ? SIGHTINGS_SQL : researchSql("Pikachu"), (v): v is string => typeof v === "string" && v.length <= 100_000));
  const [results, setResults] = useState<QueryResult[]>([]), [error, setError] = useState("");
  const [saveError, setSaveError] = useState(false);
  const panel = useRef<HTMLElement>(null), running = useRef(false);
  useEffect(() => { setResults([]); setError(""); }, [park]);
  const edit = (value: string) => { if (!busy && value.length <= 100_000) { setSql(value); setError(""); setSaveError(!writeLocal(park ? "park-research" : "encounter-research", value)); } };
  useEffect(() => {
    if (!request) return;
    const value = researchSql(request.name); setSql(value); setResults([]); setError("");
    setSaveError(!writeLocal(park ? "park-research" : "encounter-research", value));
    panel.current?.scrollIntoView({ block: "nearest" });
    onRequestLoaded();
  }, [request, onRequestLoaded]);
  const run = async () => {
    if (busy || running.current || !sql.trim()) return;
    running.current = true; setError(""); setResults([]);
    try { const reply = await onQuery(sql); setResults(reply.results ?? []); setError(reply.error ?? ""); }
    catch (e) { setError((e as Error).message); }
    finally { running.current = false; }
  };
  return <section ref={panel} className="encounter-research" aria-label="Encounter research">
    <h3>{park ? "Safari sightings board" : "Find a Pokémon"}</h3><p>Query <code>{park ? "safari_sightings" : "encounter_locations"}</code> to plan your next trip. Include <code>location_id</code> and <code>pokemon_id</code> to pin a result.</p>
    <details><summary>Research guide</summary><p>{park ? "Filter by pokemon_name, generation_id, habitat or rarity. This board shows your saved expedition, including active special visitors." : "Filter by pokemon_name, region or method."} base_chance is the ordinary pool share before weather and last-catch effects.{!park && " Gifts and research rewards have NULL chances and a task_id."}</p><p>These queries use the original read-only Pokédex. They reveal locations without awarding catches or completing SQL exercises.</p></details>
    {editor({ value: sql, onChange: edit, onRun: () => void run(), controls: <div className="safari-query-actions"><button className="btn btn-primary" disabled={busy || !sql.trim()} onClick={() => void run()}>Research locations</button>{busy && <button className="btn" onClick={onStop}>Stop query</button>}</div> })}
    {saveError && <p role="status">The research draft could not be saved.</p>}
    {error && <p className="error-panel" role="alert">{error}</p>}
    {results.length > 0 && <><QueryResults results={results} />{researchTargets(results, park ? (value): value is MapTarget => validParkTarget({ park }, value) : undefined).map(target => {
      const entry = park ? { pokemon_name: sessionZone({ zoneId: target.zoneId, park }).species.find(p => p.id === target.pokemonId)!.name, location: zoneById(target.zoneId).name } : ENCOUNTER_LOCATIONS.find(e => e.location_id === target.zoneId && e.pokemon_id === target.pokemonId)!;
      return <button className="btn" key={`${target.zoneId}:${target.pokemonId}`} disabled={busy} onClick={() => onPin(target)}>Pin {entry.pokemon_name} · {entry.location}</button>;
    })}</>}
  </section>;
}
