import { useState } from "react";
import { battleRegions, regionalCap, regionalRules, type BattleRegion } from "../../shared/pokemon/battle-regions";
import { currentPokemon } from "./progression";
import type { Collection, CollectionCommand } from "./types";

export function RegionalParty({ collection, busy, onCommand, initialRegion }: {
  collection: Collection; busy: boolean; initialRegion?: BattleRegion;
  onCommand: (command: CollectionCommand) => Promise<boolean>;
}) {
  const [region,setRegion] = useState<BattleRegion>(initialRegion ?? "kanto");
  const [message,setMessage] = useState("");
  const [replace,setReplace] = useState(false);
  const saved = collection.partyPresets?.[region];
  const active = collection.partyIds;
  const same = saved?.length === active.length && saved.every((id,i) => id === active[i]);
  const rules = regionalRules[region];
  const sync = collection.levelSync?.[region] ?? true;
  const milestones = collection.captures.flatMap(c => c.activity && c.activity.kind !== "catch" ? [c.activity.kind] : []);
  if (collection.trainerVictories?.some(v => v.stage === "brock")) milestones.push("pewter");
  const cap = regionalCap(region,milestones);
  const apply = async (command: CollectionCommand, success: string) => {
    setReplace(false);
    setMessage(await onCommand(command) ? success : "Changes could not be saved.");
  };
  return <fieldset className="pc-regional" disabled={busy}>
    <legend>Regional parties</legend>
    <div>
      <select aria-label="Party region" value={region} onChange={event => {
        setRegion(event.target.value as BattleRegion); setReplace(false); setMessage("");
      }}>
        {battleRegions.map(key => <option key={key} value={key}>{regionalRules[key].name}</option>)}
      </select>
      <button type="button" className="btn" disabled={!active.length || same}
        onClick={() => saved && !replace ? setReplace(true) : void apply({type:"save-party",region}, `${rules.name} party saved.`)}>
        {replace ? "Confirm replacement" : saved ? "Replace preset" : "Save active party"}
      </button>
      {replace ? <button type="button" className="btn" onClick={() => setReplace(false)}>Cancel</button>
        : <button type="button" className="btn" disabled={!saved || same}
          onClick={() => void apply({type:"load-party",region}, `${rules.name} party is now active.`)}>Load party</button>}
    </div>
    <p className="pc-note">{saved ? saved.map(id => {
      const p = collection.captures.find(c => c.id === id)!;
      return p.nickname || currentPokemon(p).name;
    }).join(" · ") : "No saved party here. Save your current lineup to switch back later."}</p>
    <label><input type="checkbox" checked={sync} onChange={event => void apply({type:"level-sync",region,enabled:event.target.checked},"Level sync updated.")}/>
      Level sync · {sync ? cap === 100 ? "Champion · full levels" : cap ? `Lv. ${cap} max` : "Opponent level + 3" : "Full levels"}</label>
    <p className="pc-note">Travel keeps your active party. {sync ? `New ${rules.name} battles adjust stats and moves temporarily.` : `New ${rules.name} battles use your full stats and moves.`}</p>
    <span role="status">{message}</span>
  </fieldset>;
}
