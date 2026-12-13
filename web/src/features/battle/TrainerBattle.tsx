import { useEffect, useRef, useState, type ReactNode } from "react";
import { pokemonSprite } from "../../shared/pokemon/sprites";
import { TypeBadge } from "../../shared/pokemon/TypeBadge";
import { QueryResults } from "../../shared/ui/QueryResults";
import { QueryAction } from "../../shared/ui/QueryAction";
import type { QueryResult } from "../../shared/sql/types";
import type { TrainerStage } from "../../shared/pokemon/trainer-victory";
import { battleActions, bestMoveSql, fighterName, maxHp, trainerName, type Fighter, type TrainerBattle } from "./model";
import "./TrainerBattle.css";

export function StoryBattlePrompt({ stage, done, busy, error, onStart, onPc }: {
  stage: TrainerStage; done: boolean; busy: boolean; error: string; onStart: () => void; onPc: () => void;
}) {
  const [open, setOpen] = useState(!done), [page, setPage] = useState(0);
  const root = useRef<HTMLDivElement>(null), heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) heading.current?.focus({ preventScroll: true });
    else root.current?.closest<HTMLElement>('[role="group"]')?.focus({ preventScroll: true });
  }, [open, page]);
  const text = stage === "rival"
    ? ["Oak chose you for this journey too? Let’s see how our partners work together!", "We’ll use our own Pokémon. Try choosing a move with SQL. After our battle, follow Route 1 north to the researcher in Viridian City."]
    : ["I’m Brock, Pewter’s Gym Leader. You made it through Viridian Forest. Now your party faces my Geodude and Onix.", "This sample uses your Kanto party members. Look at your moves and their type effectiveness. Defeat my team to earn the Boulder Badge. My Pokémon stay with me."];
  return <div ref={root} className={`adventure-gameplay${open ? " is-open" : ""}`} data-gameplay-overlay={open ? "true" : undefined}
    onKeyDown={event => { if (open && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); } }}>
    {open ? <section className="adventure-dialogue game-window" aria-label={`${trainerName(stage)} story`}>
      <h3 ref={heading} tabIndex={-1}>{stage === "brock" ? "Pewter Gym · Brock" : "Your rival"}</h3><p>{text[page]}</p>
      {done && <p>Your badge is already saved. A rematch will not award it or its experience again.</p>}
      {error && <p role="alert">{error}</p>}
      {page === 0 ? <button className="btn btn-primary" onClick={() => setPage(1)}>Continue</button>
        : <button className="btn btn-primary" disabled={busy} onClick={onStart}>Battle {trainerName(stage)}</button>}
      <button className="btn" disabled={busy} onClick={onPc}>Check party</button>
      <button className="btn adventure-dialogue-close" onClick={() => setOpen(false)}>Keep exploring</button>
    </section> : <button className="btn adventure-talk" disabled={busy} onClick={() => setOpen(true)}>Talk to {trainerName(stage)}</button>}
  </div>;
}

function Combatant({fighter,player}:{fighter:Fighter;player?:boolean}){
  return <div className={`trainer-combatant ${player?"is-player":"is-opponent"}`}>
    <div className="trainer-combatant-status"><strong>{fighterName(fighter)}</strong><span>Lv. {fighter.level}</span><progress aria-label={`${player?"Your":"Opponent"} ${fighterName(fighter)} HP`} max={maxHp(fighter)} value={fighter.hp}/><small>{fighter.hp} / {maxHp(fighter)} HP{fighter.hp===0?" · Fainted":""}</small></div>
    <img src={pokemonSprite(fighter.pokemonId,fighter.shiny)} alt={`${player?"Your":"Opponent"} ${fighterName(fighter)}`} width={112} height={112}/>
  </div>;
}
export function TrainerBattleWindow({battle,assisted,busy,saved,error,saveError,onAction,onClose,onRetry,onPlayStyle}:{battle:TrainerBattle;assisted:boolean;busy:boolean;saved:boolean;error:string;saveError:boolean;onAction:(id:string)=>void;onClose:()=>void;onRetry:()=>void;onPlayStyle:(style:"sql"|"assisted")=>void}){
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus({preventScroll:true});},[battle.id]);
  const actions=battleActions(battle),player=battle.party[battle.active];
  return <section className="trainer-battle-window" aria-label="Trainer battle">
    <header><h3 ref={heading} tabIndex={-1}>{trainerName(battle.stage)} · {battle.phase==="active"?`Turn ${battle.turn+1}`:battle.phase==="won"?"Victory":"Party defeated"}</h3><span>Opening story sample</span></header>
    <label>Play style <select aria-label="Play style" value={assisted?"assisted":"sql"} disabled={busy} onChange={e=>onPlayStyle(e.target.value as "sql"|"assisted")}><option value="sql">Write SQL</option><option value="assisted">Assisted</option></select></label>
    <div className="trainer-battle-field"><Combatant fighter={battle.opponents[battle.opponent]}/><Combatant fighter={player} player/></div>
    <div className="trainer-battle-log game-window" role="log" aria-label="Battle messages" aria-live="polite">{battle.log.slice(-4).map((line,i)=><p key={`${battle.turn}:${i}`}>{line}</p>)}</div>
    {battle.phase==="active"?<>
      <p>{player.hp===0?"Choose a healthy party member.":assisted?"Choose a command. Its SQL runs for you.":"Choose a command to fill its SQL, then run it beside the game."}</p>
      <div className="trainer-move-buttons" role="group" aria-label="Battle moves">{actions.filter(a=>a.kind==="move").map(a=><button className="btn" key={a.action} disabled={busy} onClick={()=>onAction(a.action)}><strong>{a.name}</strong>{a.type&&<TypeBadge type={a.type}/>}<small>Power {a.power}</small></button>)}</div>
      <div className="trainer-party-buttons" role="group" aria-label="Battle party">{battle.party.map((p,i)=><button className="btn" key={p.id} aria-pressed={i===battle.active} disabled={busy||i===battle.active||p.hp===0} onClick={()=>onAction(`switch:${p.id}`)}>{fighterName(p)} · {p.hp}/{maxHp(p)}</button>)}</div>
      <div className="trainer-battle-tools"><button className="btn" disabled={busy||!actions.some(a=>a.kind==="potion")} onClick={()=>onAction("potion")}>Potion · {battle.potions} left</button><button className="btn" disabled={busy} onClick={onClose}>Forfeit battle</button></div>
    </>:<div className="trainer-battle-outcome">
      {battle.phase==="won"?<><p>{battle.stage==="rival"?"Your rival: Good battle! Oak will be proud. Head north to Viridian City, then follow the forest trail to Pewter.":"Brock: You earned the Boulder Badge. Follow Route 3 east toward Mt. Moon. Keep training your own party!"}</p><p>{saved?"Experience and progress saved. No opponent Pokémon were caught.":"Saving your victory…"}</p>{!saved&&<button className="btn" disabled={busy} onClick={onRetry}>Retry reward save</button>}</>:<p>Your party will be healed for the next attempt. No Pokémon or progress were lost.</p>}
      <button className="btn btn-primary" disabled={busy||battle.phase==="won"&&!saved} onClick={onClose}>{battle.phase==="won"?"Continue journey":"Heal and return"}</button>
    </div>}
    {error&&<p role="alert" className="error-panel">{error}</p>}{saveError&&<p role="status">Battle changes apply this session; this device could not save the battle.</p>}
  </section>;
}
export function BattleSqlPanel({active,assisted,busy,lastAssistedSql,error,notice,results,editor,onEdit,onSubmit,onStop}:{active:boolean;assisted:boolean;busy:boolean;lastAssistedSql?:string;error:string;notice:string;results:QueryResult[];editor:(controls:ReactNode)=>ReactNode;onEdit:(sql:string)=>void;onSubmit:()=>void;onStop:()=>void}){
  return <aside className="safari-assignment battle-sql-panel"><h3>{assisted?"Battle SQL":"Choose your battle action"}</h3>
    <p>Return one <code>action</code> value from <code>battle_actions</code>. Any currently legal action works. SQL errors and research queries keep your turn.</p>
    <p><code>battle_moves</code> lists your attacks and expected damage. <code>battle_party</code> shows your party’s current HP.</p>
    {lastAssistedSql && <details className="battle-assisted-sql"><summary>Last assisted SQL</summary><pre><code>{lastAssistedSql}</code></pre></details>}
    {assisted && <p>Commands run SQL for you. Your manual draft is kept below.</p>}
    {!assisted&&<div className="trainer-sql-examples"><button className="btn" disabled={busy||!active} onClick={()=>onEdit(bestMoveSql)}>Load strongest attack</button><button className="btn" disabled={busy||!active} onClick={()=>onEdit("SELECT action,name,type,effectiveness,expected_damage FROM battle_moves ORDER BY expected_damage DESC;")}>Inspect moves</button></div>}
    {editor(<QueryAction busy={busy} disabled={!active} runAriaLabel="Run battle SQL" stopLabel="Stop battle query" onRun={onSubmit} onStop={onStop}/>)}
    {error&&<p className="error-panel" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}{results.length>0&&<QueryResults results={results}/>}
    <details><summary>Battle sample rules</summary><p>Kanto party members with damaging level-up moves take part. Two Potions restore 20 HP each and spend a turn. Switching healthy Pokémon spends a turn; replacing a fainted Pokémon is free. Speed decides attack order. Moves always hit; status moves, PP, abilities and critical hits are outside this sample. The sample uses FireRed damaging level-up moves and inherited evolution moves, with the current Pokédex’s stats and types.</p></details>
  </aside>;
}
