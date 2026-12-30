import { useLayoutEffect, useRef, useState } from "react";
import type { SafariSession } from "./types";
import { isStoryStage } from "../../shared/pokemon/kanto-battles";
import type { AdventureTask } from "../../shared/pokemon/activity";
import { openingStory, adventureObjective, canStartTask, hasMilestone, inAdventure, adventureChapter, starterChoices, taskDetails } from "./adventure";
import { ADVENTURE_TASKS, ALL_OPTIONAL_TASKS } from "../../shared/pokemon/activity";
import "./AdventurePanel.css";

/** The quest stays outside the game surface; it never contains gameplay choices. */
export function AdventureObjective({ session }: { session: SafariSession }) {
  if (!inAdventure(session)) return null;
  const chapter = adventureChapter(session);
  if (!chapter) return <aside className="adventure-objective" aria-label="Exploration mode"><strong>Sinnoh exploration</strong><p role="status">{adventureObjective(session)}</p></aside>;
  return <aside className="adventure-objective" aria-label="Adventure objective">
    <strong>Current quest</strong>
    <p role="status">{adventureObjective(session)}</p>
    {chapter.gyms.some(task => hasMilestone(session, task)) && <p className="adventure-badges">Badges · {chapter.gyms.filter(task => hasMilestone(session, task)).length}/8 · {chapter.gyms.filter(task => hasMilestone(session, task)).map(task => `${taskDetails[task].label} earned`).join(" · ")}</p>}
    <details><summary>{chapter.name} progress · {chapter.main.filter(task => hasMilestone(session, task)).length}/{chapter.main.length}</summary><ul>
      {chapter.main.map(task => <li key={task}>{hasMilestone(session, task) ? "✓" : "○"} {taskDetails[task].label}</li>)}
      {chapter.optional.map(task => <li key={task}>{hasMilestone(session, task) ? "✓" : "○"} {taskDetails[task].label}</li>)}
    </ul></details>
  </aside>;
}

/** Local dialogue state is transient; selecting a partner still uses the catch authority. */
export function AdventurePanel({ session, disabled, onTask }: {
  session: SafariSession; disabled: boolean; onTask: (task: AdventureTask, starterId?: number) => void;
}) {
  const task = ADVENTURE_TASKS.find(task => canStartTask(session, task));
  const [conversation, setConversation] = useState<{ task?: AdventureTask; open: boolean }>({ open: true });
  const open = conversation.task === task ? conversation.open : !task || !ALL_OPTIONAL_TASKS.includes(task);
  const root = useRef<HTMLDivElement>(null), dialogue = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!task) return;
    if (open) dialogue.current?.focus({ preventScroll: true });
    else root.current?.closest<HTMLElement>('[role="group"]')?.focus({ preventScroll: true });
  }, [open, task]);
  if (!task) return null;
  const details = taskDetails[task];
  const won = openingStory(session) && isStoryStage(task) && session.adventure?.battlesWon?.includes(task);
  const storyText: Partial<Record<AdventureTask,string>> = {
    oak: "Choose a partner to travel with you. Your rival is waiting on Route 1. After that, visit the researcher in Viridian City and follow the forest trail to Brock’s Gym.",
    viridian: "You and your rival made a good start. Before you enter Viridian Forest, help me identify the Flying Pokémon on Route 1. Your field notes will help you catch it. Then follow Route 2 north to the forest ranger.",
    forest: "Pewter City is beyond the north gate. Study the forest Pokémon with me, and I’ll help you catch Caterpie and teach you Cut. Then enter Pewter Gym and challenge Brock with your party.",
  };
  const narrative = openingStory(session) ? storyText[task] : undefined;
  return <div ref={root} className={`adventure-gameplay${open ? " is-open" : ""}`} data-gameplay-overlay={open ? "true" : undefined}
    onKeyDown={event => { if (open && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setConversation({ task, open: false }); } }}>
    {open ? <section ref={dialogue} className="adventure-dialogue game-window" aria-label={details.title} tabIndex={-1}>
      <h3>{details.title}</h3>
      {starterChoices(task).length > 0 ? <>{narrative && <p>{narrative}</p>}<p>{task === "oak" ? "Choose your first partner." : `Choose your ${adventureChapter(session)?.name} partner.`}</p><div className="adventure-starters">{starterChoices(task).map(p => <button className="adventure-starter" key={p.id} disabled={disabled} onClick={() => onTask(task, p.id)}>
        <img src={`${import.meta.env.BASE_URL}sprites/${p.id}.png`} alt="" width={96} height={96}/><strong>Choose {p.name}</strong><span>{p.type}</span></button>)}</div></>
        : <><p>{narrative ?? details.dialogue}</p><button className="btn btn-primary" disabled={disabled} onClick={() => onTask(task)}>{won ? "Start research" : details.action}</button></>}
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
