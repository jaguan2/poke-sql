import { errorMessage } from "../../shared/error-message";
import { MAX_SQL_LENGTH } from "../../shared/sql/types";
import { SIGHTINGS_SQL } from "./park-sightings";
import { validParkTarget, sessionZone, zoneById, type ZoneId } from "./zones";
import type { ParkExpedition } from "./safari-rotation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { readLocal, writeLocal } from "../../shared/storage/local";
import { QueryResults } from "../../shared/ui/QueryResults";
import type { QueryResult } from "../../shared/sql/types";
import { areaResearchSql, ENCOUNTER_LOCATIONS, researchTargets, researchSql, type MapTarget } from "./encounter-catalog";

export interface ResearchEditorProps { value: string; onChange: (value: string) => void; onRun: () => void; controls: ReactNode }
export function EncounterResearch({ area, target, request, onRequestLoaded, busy, onQuery, onStop, onPin, editor, park }: {
  park?: ParkExpedition; area?: ZoneId; target?: MapTarget; request?: { sql: string }; busy: boolean; onQuery: (sql: string) => Promise<{ results?: QueryResult[]; error?: string }>;
  onRequestLoaded: () => void;
  onStop: () => void; onPin: (target: MapTarget) => void; editor: (props: ResearchEditorProps) => ReactNode;
}) {
  const key = park ? "park-research" : "encounter-research";
  const [draft, setDraft] = useState(() => readLocal(key, park ? SIGHTINGS_SQL : researchSql("Pikachu"), (v): v is string => typeof v === "string" && v.length <= MAX_SQL_LENGTH));
  const [preview, setPreview] = useState<string>();
  const sql = preview ?? draft;
  const [results, setResults] = useState<QueryResult[]>([]), [error, setError] = useState("");
  const [saveError, setSaveError] = useState(false);
  const panel = useRef<HTMLElement>(null), running = useRef(false);
  useEffect(() => { setResults([]); setError(""); }, [park]);
  const edit = (value: string) => {
    if (busy || value.length > MAX_SQL_LENGTH || value === sql) return;
    setPreview(undefined);
    setDraft(value);
    setError("");
    setSaveError(!writeLocal(key, value));
  };
  const load = (value?: string) => {
    setPreview(value === draft ? undefined : value);
    setResults([]);
    setError("");
    panel.current?.querySelector<HTMLElement>(".cm-content")?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  };
  useEffect(() => {
    if (!request) return;
    load(request.sql);
    onRequestLoaded();
  }, [request, onRequestLoaded]);
  const pins = useMemo(() => {
    const targets = researchTargets(results, park ? (value): value is MapTarget => validParkTarget({ park }, value) : undefined);
    return targets.map(pin => {
      const name = park
        ? sessionZone({ zoneId: pin.zoneId, park }).species.find(p => p.id === pin.pokemonId)?.name
        : ENCOUNTER_LOCATIONS.find(e => e.location_id === pin.zoneId && e.pokemon_id === pin.pokemonId)?.pokemon_name;
      return { pin, label: `${name} · ${zoneById(pin.zoneId).name}` };
    });
  }, [results, park]);
  const run = async () => {
    if (busy || running.current || !sql.trim()) return;
    running.current = true; setError(""); setResults([]);
    try { const reply = await onQuery(sql); setResults(reply.results ?? []); setError(reply.error ?? ""); }
    catch (e) { setError(errorMessage(e, "The research query could not run. Try again.")); }
    finally { running.current = false; }
  };
  return <section ref={panel} className="encounter-research" aria-label="Encounter research">
    <h3>{park ? "Safari sightings board" : "Find a Pokémon"}</h3><p>Query <code>{park ? "safari_sightings" : "encounter_locations"}</code> to plan your next trip. Include <code>location_id</code> and <code>pokemon_id</code> to pin a result.</p>
    <details><summary>Research guide</summary><p>{park ? "Filter by pokemon_name, generation_id, habitat or rarity. This board shows your saved expedition, including active special visitors." : "Filter by pokemon_name, region or method."} base_chance is the ordinary pool share before weather and last-catch effects.{!park && " Gifts and research rewards have NULL chances and a task_id."}</p><p>These queries use the original read-only Pokédex. They reveal locations without awarding catches or completing SQL exercises.</p></details>
    <div className="research-shortcuts">
      {area && <button className="btn" disabled={busy} onClick={() => load(areaResearchSql(area, !!park))}>Query here · {zoneById(area).name}</button>}
      {park && <button className="btn" disabled={busy} onClick={() => load(SIGHTINGS_SQL)}>All habitats</button>}
      {preview !== undefined && <button className="btn" disabled={busy} onClick={() => load()}>Back to my draft</button>}
    </div>
    {preview !== undefined && <p role="status">Preview only. Editing this query replaces your saved draft.</p>}
    {editor({ value: sql, onChange: edit, onRun: () => void run(), controls: <div className="safari-query-actions"><button className="btn btn-primary" disabled={busy || !sql.trim()} onClick={() => void run()}>Research locations</button>{busy && <button className="btn" onClick={onStop}>Stop query</button>}</div> })}
    {saveError && <p role="status">The research draft could not be saved.</p>}
    {error && <p className="error-panel" role="alert">{error}</p>}
    {results.length > 0 && <><QueryResults results={results} />
      {!pins.length && !error && <p role="status">{results.some(r => r.values.length) ? "Include valid location_id and pokemon_id columns to pin a Pokémon." : "No sightings matched. Try a different area or filter."}</p>}
      {!!pins.length && <MapPins pins={pins} target={target} busy={busy} onPin={onPin} />}</>}
  </section>;
}

function MapPins({ pins, target, busy, onPin }: {
  pins: { pin: MapTarget; label: string }[]; target?: MapTarget; busy: boolean; onPin: (pin: MapTarget) => void;
}) {
  const [filter, setFilter] = useState("");
  const needle = filter.trim().toLowerCase();
  const matches = needle ? pins.filter(item => item.label.toLowerCase().includes(needle)) : pins;
  return <div className="research-targets" role="group" aria-label="Map pins">
    <strong>Map pins · {matches.length}</strong>
    {pins.length > 8 && <input type="search" aria-label="Filter map pins" placeholder="Pokémon or location"
      value={filter} onChange={event => setFilter(event.target.value)} />}
    {!matches.length && <p role="status">No matching pins. Try another name or location.</p>}
    <div className="research-pins">{matches.map(({ pin, label }) => {
      const selected = target?.zoneId === pin.zoneId && target.pokemonId === pin.pokemonId;
      return <button className="btn" key={`${pin.zoneId}:${pin.pokemonId}`} aria-pressed={selected}
        disabled={busy} onClick={() => onPin(pin)}>{selected ? "Tracking" : "Pin"} {label}</button>;
    })}</div>
  </div>;
}
