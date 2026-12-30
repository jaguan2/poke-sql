import { forwardRef, useRef } from "react";
import { EncounterScene } from "../../shared/ui/EncounterScene";
import { legacyEncounterLevel } from "../../shared/pokemon/encounter-level";
import type { SafariEncounter, SafariPhase } from "./types";
import type { SafariSpecies, SafariZoneDefinition } from "./zones";
import type { TrainerId } from "../../shared/trainer/profile";
import "./SafariBattleScene.css";
import { visibleSafariPokemonId } from "./model";
import { SafariCommands } from "./SafariCommands";

export const SafariBattleScene = forwardRef<HTMLDivElement, {
  species: SafariSpecies; zone: SafariZoneDefinition; phase: SafariPhase; encounter: SafariEncounter; registered: boolean; ballTheme: string; trainer: TrainerId;
  assisted?: boolean;
  commands: { onFight?: () => void; assisted?: boolean; busy: boolean; queryOpen: boolean; onCatch: () => void; onLeave: () => void };
}>(function SafariBattleScene({ species, zone, phase, encounter, registered, ballTheme, trainer, commands, assisted }, ref) {
  const catching = phase === "catching";
  const caught = phase === "caught";
  // The journal records success immediately; keep the old marker until the reveal.
  const previouslyRegistered = useRef(registered).current;
  const fled = phase === "fled";
  const hidden = visibleSafariPokemonId(encounter, phase) === undefined;
  const professor = encounter.assignmentId === "adventure-oak" ? "Professor Oak" : encounter.assignmentId === "adventure-hoenn-birch" ? "Professor Birch" : encounter.assignmentId === "adventure-johto-elm" ? "Professor Elm" : undefined;
  const name = hidden ? "The wild Pokémon" : species.name;
  const remaining = encounter.fleeAfter === null ? null : encounter.fleeAfter - encounter.attempts;
  const warning = encounter.attempts === 0 || remaining === null ? null : remaining === 1 ? "looks ready to flee!"
    : remaining <= Math.ceil(encounter.fleeAfter! / 2) ? "seems wary…" : "is watching carefully.";
  return <EncounterScene ref={ref} className={`safari-battle-scene safari-battle-${zone.encounterTerrain}`}
    label={hidden ? "Wild Pokémon encounter" : `Wild ${species.name} encounter`} titleId="safari-wild-name" terrain={encounter.source === "overworld-water" ? "water" : zone.battleTerrain}
    identity={{ name: hidden ? "???" : species.name, level: encounter.level ?? legacyEncounterLevel(encounter.id), badge: caught ? "CAUGHT" : fled ? "FLED" : null, registered: !hidden && (caught || previouslyRegistered) }}
    pokemon={hidden ? null : { id: species.id, label: `Wild ${species.name}`, shiny: encounter.shiny }}
    trainer={trainer} capture={catching || caught ? { phase: catching ? "catching" : "caught", ball: ballTheme } : undefined}
    dialogue={phase === "battle" ? <SafariCommands {...commands} ballTheme={ballTheme} prompt={warning ? <><span>{name}</span> {warning}</> : undefined} /> : undefined}
    caption={catching ? assisted ? "Making the catch…" : "Nice query! Making the catch…" : caught
      ? <>Gotcha! <span>{name}</span> was caught!</> : fled ? <>Oh no! <span>{name}</span> fled!</>
        : warning ? <><span>{name}</span> {warning}</> : hidden ? "Follow the clues to identify the Pokémon." : professor ? <>{professor} offers you <span>{name}</span>.</> : <>A wild <span>{name}</span> appeared!</>}>
    {phase === "entering" && <div className="safari-battle-wipe" aria-hidden="true"><span /><span /></div>}
    {encounter.shiny && <span className="safari-shiny-badge"><span aria-hidden="true">✦</span> Shiny</span>}
  </EncounterScene>;
});
