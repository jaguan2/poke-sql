import { useLayoutEffect, useRef, useState } from "react";
import type { HallOfFameMember } from "../../shared/pokemon/activity";
import { pokemonSprite } from "../../shared/pokemon/sprites";

export function HallOfFame({ party, region = "Kanto" }: { region?: "Kanto" | "Hoenn" | "Johto"; party?: readonly HallOfFameMember[] }) {
  const [open, setOpen] = useState(true);
  const root = useRef<HTMLDivElement>(null), dialogue = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (open) dialogue.current?.focus({ preventScroll: true });
    else root.current?.closest<HTMLElement>('[role="group"]')?.focus({ preventScroll: true });
  }, [open]);
  return <div className={`adventure-gameplay${open ? " is-open" : ""}`} ref={root} data-gameplay-overlay={open ? "true" : undefined}
    onKeyDown={event => { if (open && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); } }}>
    {open ? <section className="adventure-dialogue game-window" ref={dialogue} tabIndex={-1} aria-label="Hall of Fame">
      <h3>Hall of Fame</h3><p>You are the {region} Champion!</p>
      <p>Your winning party is saved with your Champion record.</p>
      {!!party?.length && <ol className="hall-of-fame-party">{party.map(member => <li key={member.captureId}>
        <img src={pokemonSprite(member.pokemon.id, member.shiny)} width={64} height={64} alt="" />
        <strong>{member.pokemon.name}</strong><span>{member.level === null ? "" : `Lv. ${member.level}`}{member.shiny ? " · Shiny" : ""}</span>
      </li>)}</ol>}
      {!party?.length && <p>Your Champion achievement is saved. No party members were recorded for this challenge.</p>}
      <p>{region === "Johto" ? "Optional research: Ruins of Alph, Mt. Mortar, the Legendary beasts, Tin Tower, Whirl Islands and Mt. Silver." : region === "Hoenn" ? "Optional research: Sky Pillar; Regi ruins on Routes 105, 111 and 120; Terra Cave on Route 114; Marine Cave via Route 129." : "Explore Seafoam Islands, the Power Plant, Victory Road and Cerulean Cave for optional Legendary research."}</p>
      {region === "Hoenn" && <p>Ferries: Lilycove Harbor → Southern Island; Slateport Harbor → Battle Frontier.</p>}
      <button className="btn adventure-dialogue-close" onClick={() => setOpen(false)}>Keep exploring</button>
    </section> : <button className="btn adventure-talk" onClick={() => setOpen(true)}>View Hall of Fame</button>}
  </div>;
}
