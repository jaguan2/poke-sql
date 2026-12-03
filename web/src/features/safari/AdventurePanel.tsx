import { useLayoutEffect, useRef, useState } from "react";
import type { SafariSession } from "./types";
import type { AdventureTask } from "../../shared/pokemon/activity";
import { adventureObjective, canStartTask, hasMilestone, inAdventure, MAIN_ADVENTURE_TASKS, STARTERS, taskDetails } from "./adventure";
import { ADVENTURE_TASKS } from "../../shared/pokemon/activity";
import "./AdventurePanel.css";

/** The quest stays outside the game surface; it never contains gameplay choices. */
export function AdventureObjective({ session }: { session: SafariSession }) {
  if (!inAdventure(session)) return null;
  return <aside className="adventure-objective" aria-label="Adventure objective">
    <strong>Current quest</strong>
    <p role="status">{adventureObjective(session)}</p>
    {hasMilestone(session, "pewter") && <p className="adventure-badges">Boulder Badge earned{hasMilestone(session, "cerulean") ? " · Cascade Badge earned" : " · Next badge: Cascade"}</p>}
    <details><summary>Kanto progress · {MAIN_ADVENTURE_TASKS.filter(task => hasMilestone(session, task)).length}/{MAIN_ADVENTURE_TASKS.length}</summary><ul>
      {MAIN_ADVENTURE_TASKS.map(task => <li key={task}>{hasMilestone(session, task) ? "✓" : "○"} {taskDetails[task].label}</li>)}
      <li>{hasMilestone(session, "clearing") ? "✓" : "○"} {taskDetails.clearing.label}</li>
    </ul></details>
  </aside>;
}

/** Local dialogue state is transient; selecting a partner still uses the catch authority. */
export function AdventurePanel({ session, disabled, onTask }: {
  session: SafariSession; disabled: boolean; onTask: (task: AdventureTask, starterId?: number) => void;
}) {
  const task = ADVENTURE_TASKS.find(task => canStartTask(session, task));
  const [conversation, setConversation] = useState<{ task?: AdventureTask; open: boolean }>({ open: true });
  const open = conversation.task === task ? conversation.open : task !== "clearing";
  const root = useRef<HTMLDivElement>(null), dialogue = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!task) return;
    if (open) dialogue.current?.focus({ preventScroll: true });
    else root.current?.closest<HTMLElement>('[role="group"]')?.focus({ preventScroll: true });
  }, [open, task]);
  if (!task) return null;
  const details = taskDetails[task];
  return <div ref={root} className={`adventure-gameplay${open ? " is-open" : ""}`} data-gameplay-overlay={open ? "true" : undefined}
    onKeyDown={event => { if (open && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setConversation({ task, open: false }); } }}>
    {open ? <section ref={dialogue} className="adventure-dialogue game-window" aria-label={details.title} tabIndex={-1}>
      <h3>{details.title}</h3>
      {task === "oak" ? <><p>Choose your first partner.</p><div className="adventure-starters">{STARTERS.map(p => <button className="adventure-starter" key={p.id} disabled={disabled} onClick={() => onTask("oak", p.id)}>
        <img src={`${import.meta.env.BASE_URL}sprites/${p.id}.png`} alt="" width={96} height={96}/><strong>Choose {p.name}</strong><span>{p.type}</span></button>)}</div></>
        : <><p>{details.dialogue}</p><button className="btn btn-primary" disabled={disabled} onClick={() => onTask(task)}>{details.action}</button></>}
      <button className="btn adventure-dialogue-close" onClick={() => setConversation({ task, open: false })}>Back to exploring</button>
    </section> : <button className="btn adventure-talk" disabled={disabled} onClick={() => setConversation({ task, open: true })}>{details.talk}</button>}
  </div>;
}

/** Worked help fills a draft only; the player still explicitly runs the catch. */
export function AdventureSqlHelp({ task, sql, disabled, onExample }: { task: AdventureTask; sql: string; disabled: boolean; onExample: (sql: string) => void }) {
  return <details className="adventure-sql-help"><summary>SQL walkthrough</summary>
    <p>{taskDetails[task].lesson}</p><pre><code>{sql}</code></pre>
    <button className="btn" disabled={disabled} onClick={() => onExample(sql)}>Load worked example</button>
    <p>Loading this example only fills the editor. Choose Run query when you’re ready.</p>
  </details>;
}
