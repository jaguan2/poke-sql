import { useState } from "react";
import { availableMoves, learnset, legalMoves, moveHint, moves } from "../../shared/pokemon/moves";
import { TypeBadge } from "../../shared/pokemon/TypeBadge";
import type { CapturedPokemon, CollectionCommand } from "./types";
import { currentLevel, currentPokemon } from "./progression";

export function MovePicker({ capture, busy, onCommand }: {
  capture: CapturedPokemon; busy: boolean; onCommand: (command: CollectionCommand) => Promise<boolean>;
}) {
  const species = currentPokemon(capture).id;
  const level = currentLevel(capture) ?? 5;
  const all = learnset(species);
  const unlocked = all.filter(row => row.level <= level);
  const next = [...all].reverse().find(row => row.level > level);
  const custom = capture.battleMoves && legalMoves(species, level, capture.battleMoves) ? capture.battleMoves : null;
  const equipped = custom ?? availableMoves(species, level);
  const [draft, setDraft] = useState<number[] | null>(null);
  const chosen = draft ?? equipped;
  async function save(ids: number[] | null) {
    if (await onCommand({type:"battle-moves", id:capture.id, moves:ids})) setDraft(null);
  }
  return <details className="pc-appraisal pc-moves">
    <summary>Battle moves <strong>{custom ? "Custom" : "Auto"} · {equipped.length}/4</strong></summary>
    <p>{custom ? "Your selection stays equipped as you level up." : "Auto equips moves as you level up."} Changes apply next battle.</p>
    {unlocked.length === 0 && <p>Struggle is available until an attack is learned.</p>}
    {unlocked.map(({ move: id }) => {
      const move = moves[id], checked = chosen.includes(id);
      return <label key={id}>
        <input type="checkbox" checked={checked} disabled={busy || !checked && chosen.length >= 4}
          onChange={() => setDraft(checked ? chosen.filter(mid => mid !== id) : [...chosen, id])} />
        <span><strong>{move.name}</strong> <TypeBadge type={move.type} />
          <small>{move.power ? move.category + " · " + move.power + " power · " : ""}{move.pp} PP · {move.accuracy}% hit
            {move.effect && " · " + moveHint(move)}{move.priority > 0 && " · Priority"}</small>
        </span>
      </label>;
    })}
    {next && <p>Next · {moves[next.move].name} at Lv. {next.level}</p>}
    {draft && !legalMoves(species,level,draft) && <p role="status">Keep at least one attack when available.</p>}
    {draft && <button className="btn btn-primary" disabled={busy || !legalMoves(species,level,draft)} onClick={() => void save(draft)}>Save moves</button>}
    {draft && <button className="btn" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>}
    {custom && <button className="btn" disabled={busy} onClick={() => void save(null)}>Use automatic moves</button>}
  </details>;
}
