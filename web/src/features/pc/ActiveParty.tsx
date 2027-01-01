import { currentPokemon, currentLevel } from "./progression";
import { useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { pokemonSprite } from "../../shared/pokemon/sprites";
import { usePartyDrag } from "./use-party-drag";
import type { CapturedPokemon, CollectionCommand } from "./types";

export function ActiveParty({ children, ids, captures, busy, onCommand, onSelect }: {
  children?: ReactNode; ids: readonly string[]; captures: ReadonlyMap<string, CapturedPokemon>; busy: boolean;
  onCommand: (command: CollectionCommand) => Promise<boolean>; onSelect: (capture: CapturedPokemon) => void;
}) {
  const root = useRef<HTMLElement>(null);
  const dragging = usePartyDrag(root, ids, busy, (id, targetId) => { void onCommand({ type: "party-place", id, targetId }); });
  const held = dragging.drag ? captures.get(dragging.drag.id) : undefined;
  return <section className="pc-party" aria-label="Active party" ref={root}><details onToggle={event => { if (!event.currentTarget.open) dragging.cancel(); }}>
    <summary><strong>Active party</strong> <span>{ids.length}/6 · Regional parties &amp; level sync</span></summary>
    {children}
    <p className="pc-note">Select a Pokémon in your PC to add it. Drag a Pokémon onto another party member to reorder, or use the arrow buttons. The first member is your leader. Your Trainer ID showcase is separate.</p>
    {!ids.length && <p className="pc-note">Your party is empty.</p>}
    <ol className="pc-party-list">{ids.map((id, position) => {
      const capture = captures.get(id);
      if (!capture) return null;
      const name = capture.nickname || currentPokemon(capture).name;
      return <li key={id} data-party-id={id} aria-label={`Party member ${position + 1}: ${name}`}
        className={`${dragging.drag?.id === id ? "is-held" : ""}${dragging.drag?.targetId === id && dragging.drag.id !== id ? " is-drop-target" : ""}`}>
        <button className="pc-party-member" disabled={busy}
          onPointerDown={event => dragging.start(event, id)} onPointerMove={dragging.move} onPointerUp={dragging.end}
          onPointerCancel={dragging.lost} onLostPointerCapture={dragging.lost}
          onClick={event => { if (event.detail > 0 && dragging.consumeClick()) return; onSelect(capture); }}>
          <img src={pokemonSprite(currentPokemon(capture).id, capture.shiny)} width={56} height={56} alt="" draggable={false} />
          <span>{name}<small>{position === 0 ? "Leader" : `Member ${position + 1}`}{currentLevel(capture) !== null && ` · Lv. ${currentLevel(capture)}`}{capture.shiny && " · ✦ Shiny"}</small></span>
        </button>
        <div className="pc-party-actions">
          <button className="btn" disabled={busy || position === 0} aria-label={`Move ${name} earlier in party`} onClick={() => void onCommand({ type: "party-reorder", id, direction: "earlier" })}>↑</button>
          <button className="btn" disabled={busy || position === ids.length - 1} aria-label={`Move ${name} later in party`} onClick={() => void onCommand({ type: "party-reorder", id, direction: "later" })}>↓</button>
          {position > 0 && <button className="btn" disabled={busy} onClick={() => void onCommand({ type: "party-leader", id })}>Make leader</button>}
          <button className="btn" disabled={busy} onClick={() => void onCommand({ type: "party-remove", id })}>Remove from party</button>
        </div>
      </li>;
    })}</ol>
  </details>
    {held && dragging.drag && createPortal(<div className="pc-drag-ghost pc-party-drag-ghost" aria-hidden="true" style={{ left: dragging.drag.x, top: dragging.drag.y }}>
      <img src={pokemonSprite(currentPokemon(held).id, held.shiny)} alt="" width={72} height={72} /><span>{held.nickname || currentPokemon(held).name}</span>
    </div>, document.body)}
  </section>;
}
