import { useLayoutEffect, useRef } from "react";
import type { SafariSession } from "./types";
import { tutorialActive, TUTORIAL_WALK_STEPS } from "./tutorial";
import "./Tutorial.css";

export function TutorialWorld({ session, disabled, onAction }: {
  session: SafariSession; disabled: boolean; onAction: (action: "start" | "skip") => void;
}) {
  const root = useRef<HTMLDivElement>(null), dialogue = useRef<HTMLElement>(null);
  const step = tutorialActive(session) ? session.tutorial?.step : undefined;
  useLayoutEffect(() => {
    if (step === "welcome") dialogue.current?.focus({ preventScroll: true });
    if (step === "movement") root.current?.closest<HTMLElement>('[role="group"]')?.focus({ preventScroll: true });
  }, [step]);
  if (step !== "welcome" && step !== "movement") return null;
  const walked = Math.min(TUTORIAL_WALK_STEPS, session.steps - session.tutorial!.walkStart);
  return <div ref={root} className={step === "welcome" ? "adventure-gameplay is-open" : "tutorial-walking"} data-gameplay-overlay={step === "welcome" ? "true" : undefined}
    onKeyDown={event => { if (step === "welcome" && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onAction("skip"); } }}>
    {step === "welcome" ? <section ref={dialogue} className="adventure-dialogue game-window" aria-label="Welcome to PokéSQL" tabIndex={-1}>
      <h3>Professor Oak</h3><p>Welcome! Your Pokémon adventure starts here in Pallet Town.</p>
      <p>Explore in this game window. When you find a Pokémon, you’ll use SQL beside the game to catch it.</p>
      <p>First, let’s practise walking. Then you can choose your first partner.</p>
      <button className="btn btn-primary" disabled={disabled} onClick={() => onAction("start")}>Start tutorial</button>
      <button className="btn adventure-dialogue-close" disabled={disabled} onClick={() => onAction("skip")}>Skip tutorial</button>
    </section> : <section className="tutorial-walk-card game-window" aria-label="Walking tutorial">
      <strong>Walk around Pallet Town</strong><p>Use WASD or the arrow keys. {session.exploration?.enabled ? "On a touchscreen, use the movement buttons below." : "On a touchscreen, swipe the map and hold to walk."}</p>
      <p role="status">{walked} / {TUTORIAL_WALK_STEPS} steps</p><progress aria-label="Walking practice" max={TUTORIAL_WALK_STEPS} value={walked}/>
      <button className="btn" disabled={disabled} onClick={() => onAction("skip")}>Skip tutorial</button>
    </section>}
  </div>;
}

export function TutorialSqlGuide({ name, busy, onUseExample, onSkip }: {
  name: string; busy: boolean; onUseExample: (sql: string) => void; onSkip: () => void;
}) {
  const sql = `SELECT id, name, type1\nFROM pokedex\nWHERE name = '${name.replace(/'/g, "''")}';`;
  return <section className="tutorial-sql-guide" aria-label="First SQL catch tutorial">
    <h4>Your first SQL catch</h4><p><code>SELECT</code> chooses columns, <code>FROM</code> chooses the table, and <code>WHERE</code> finds your Pokémon.</p>
    <pre><code>{sql}</code></pre><p>Type the query, or load this example. Choose Run query to check it. Correct results earn your partner; you can retry as often as you need.</p>
    <div><button className="btn" disabled={busy} onClick={() => onUseExample(sql)}>Load example into editor</button><button className="btn" disabled={busy} onClick={onSkip}>Hide tutorial tips</button></div>
  </section>;
}
