import { useState } from "react";
import { candies, type Candy } from "../../shared/gift-catalog";
import { currentLevel, currentPokemon } from "./progression";
import type { useCollection } from "./use-collection";

export function GiftItems({ pc, disabled }: { pc: ReturnType<typeof useCollection>; disabled: boolean }) {
  const [id, select] = useState("");
  const [message, report] = useState("");
  const items = pc.collection?.giftItems;
  const eligible = pc.collection?.captures.filter(p => (currentLevel(p) ?? 100) < 100) ?? [];
  const target = eligible.find(p => p.id === id);
  if (!items || (!items.rare && !items.small && !message)) return null;
  async function useItem(item: Candy) {
    if (!target) return;
    const ok = await pc.command({ type: "use-candy", item, id });
    report(ok ? currentPokemon(target).name + " used " + candies[item].name + "." : "Couldn’t use candy.");
  }
  return <section className="gift-items" aria-label="Training items">
    <strong>Training items</strong>
    {(items.rare > 0 || items.small > 0) && <>
      <select aria-label="Candy recipient" disabled={disabled || pc.busy} value={target?.id ?? ""} onChange={e => select(e.target.value)}>
        <option value="">{eligible.length ? "Choose a Pokémon" : "Requires a Pokémon below Lv. 100"}</option>
        {eligible.map(p => <option key={p.id} value={p.id}>{p.shiny && "★ "}{p.nickname || currentPokemon(p).name} · Lv. {currentLevel(p)} · Box {p.boxId}, slot {p.slot + 1}</option>)}
      </select>
      {(["rare", "small"] as const).map(item => items[item] > 0 && <button className="btn" key={item}
        disabled={disabled || pc.busy || !target} onClick={() => void useItem(item)}>
        {candies[item].name} × {items[item]} (+{candies[item].xp} XP)
      </button>)}
    </>}
    <span role="status">{pc.error || message}</span>
  </section>;
}
