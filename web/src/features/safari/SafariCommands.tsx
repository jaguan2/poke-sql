import "./SafariCommands.css";
import type { ReactNode } from "react";

export function SafariCommands({ busy, onFight, queryOpen, ballTheme, onCatch, onLeave, prompt, assisted }: {
  onFight?: () => void; assisted?: boolean; busy: boolean; queryOpen: boolean; ballTheme: string; onCatch: () => void; onLeave: () => void; prompt?: ReactNode;
}) {
  return <div className="safari-command-menu" role="group" aria-label="Encounter commands" onKeyDown={event => {
    if (event.ctrlKey || event.metaKey || event.altKey || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) || busy) return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
    const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
    const next = buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + step + buttons.length) % buttons.length];
    if (next) { event.preventDefault(); next.focus(); }
  }}>
    <p>{busy ? assisted ? "Making the catch…" : "Checking your SQL…" : prompt ?? (queryOpen ? "Write your SQL." : "What will you do?")}</p>
    <div className={onFight && !queryOpen ? "with-fight" : undefined}>
      <button type="button" disabled={busy} aria-label={queryOpen ? "Back to encounter menu" : "Catch Pokémon"} onClick={onCatch}>
        <img src={`${import.meta.env.BASE_URL}sprites/items/${ballTheme}.png`} alt="" width={24} height={24} />{queryOpen ? "Back" : "Catch"}
      </button>
      {onFight && !queryOpen && <button type="button" aria-label="Fight" disabled={busy} onClick={onFight}>Fight</button>}
      <button type="button" disabled={busy} aria-label="Run away" onClick={onLeave}>Run</button>
    </div>
  </div>;
}
