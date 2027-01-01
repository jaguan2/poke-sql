import { useEffect, useRef, useState, type ReactNode } from "react";
import { pokemonSprite } from "../../shared/pokemon/sprites";
import { TypeBadge } from "../../shared/pokemon/TypeBadge";
import { QueryResults } from "../../shared/ui/QueryResults";
import { QueryAction } from "../../shared/ui/QueryAction";
import type { QueryResult } from "../../shared/sql/types";
import { johtoBattleAdvice, isSilverStage, rematch, silverDialogue } from "../../shared/pokemon/johto-battles";
import { roster } from "../../shared/pokemon/trainer-rosters";
import type { TrainerStage } from "../../shared/pokemon/trainer-victory";
import type { PlayStyle } from "../safari/types";
import { moves, moveHint } from "../../shared/pokemon/moves";
import { opponentPlan, stat, battleActions, bestMoveSql, fighterName, maxHp, trainerName, type Fighter, type TrainerBattle } from "./model";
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
  const text = isSilverStage(stage) || stage === rematch ? silverDialogue[stage] : stage === "rival"
    ? ["Oak chose you for this journey too? Let’s see how our partners work together!", "We’ll use our own Pokémon. Choose a move or guard against a heavy hit. After our battle, follow Route 1 north to the researcher in Viridian City."]
    : stage === "brock" ? ["I’m Brock, Pewter’s Gym Leader. You made it through Viridian Forest. Now your party faces my Geodude and Onix.", "Look at your moves and their type effectiveness. Defeat my team to earn the Boulder Badge. My Pokémon stay with me."]
    : [`${trainerName(stage)} challenges you with ${roster(stage,1)!.length - 2} Pokémon. Their strongest is Lv. ${roster(stage,1)![1] + 1}.`,
      johtoBattleAdvice(stage) ?? "Win the battle, then complete the research here to claim your reward. You can check your party first."];
  return <div ref={root} className={`adventure-gameplay${open ? " is-open" : ""}`} data-gameplay-overlay={open ? "true" : undefined}
    onKeyDown={event => { if (open && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); } }}>
    {open ? <section className="adventure-dialogue game-window" aria-label={`${trainerName(stage)} story`}>
      <h3 ref={heading} tabIndex={-1}>{stage === "brock" ? "Pewter Gym · Brock" : stage === "rival" ? "Your rival" : trainerName(stage)}</h3><p>{text[page]}</p>
      {(isSilverStage(stage) || stage === rematch) && <p>{roster(stage)!.length - 2} Pokémon · Highest level {roster(stage)![1] + 1}</p>}
      {page === 1 && johtoBattleAdvice(stage) && <p>Win, then finish the SQL study here to advance.</p>}
      {done && stage === rematch && <p>Practice match · no additional XP.</p>}
      {done && stage !== rematch && <p>Your badge is already saved. A rematch will not award it or its experience again.</p>}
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
    <div className="trainer-combatant-status"><strong>{fighter.shiny && <span aria-label="Shiny" role="img">✦ </span>}{fighterName(fighter)}</strong><span>Lv. {fighter.level}</span><progress aria-label={`${player?"Your":"Opponent"} ${fighterName(fighter)} HP`} max={maxHp(fighter)} value={fighter.hp}/><small>{fighter.hp} / {maxHp(fighter)} HP{fighter.hp===0?" · Fainted":""}
        {fighter.status && " · " + fighter.status}{fighter.focused && " · Focused"}
        {Object.entries(fighter.stages ?? {}).filter(([,n]) => n).map(([key,n]) => <span key={key}> · {key} {n > 0 ? "+" : ""}{n}</span>)}</small></div>
    <img key={fighter.id + ":" + fighter.hp} src={pokemonSprite(fighter.pokemonId,fighter.shiny)} alt={`${player?"Your":"Opponent"} ${fighterName(fighter)}`} width={112} height={112}/>
  </div>;
}
export function TrainerBattleWindow({battle,style,busy,saved,error,saveError,onAction,onClose,onRetry,onPlayStyle}:{battle:TrainerBattle;style:PlayStyle;busy:boolean;saved:boolean;error:string;saveError:boolean;onAction:(id:string)=>void;onClose:()=>void;onRetry:()=>void;onPlayStyle:(style:PlayStyle)=>void}){
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest(".safari-zone")?.scrollIntoView({ block: "start" });
  }, [battle.id]);
  const actions=battleActions(battle),player=battle.party[battle.active];
  const assisted = style !== "sql";
  const plan = opponentPlan(battle);
  return <section className="trainer-battle-window" aria-label="Trainer battle">
    <header><h3 ref={heading} tabIndex={-1}>{trainerName(battle.stage)} · {battle.phase==="active"?`Turn ${battle.turn+1}`:battle.phase==="won"?"Victory":"Party defeated"}</h3>{battle.opponents.length > 1 && <span>Opponent {battle.opponent + 1} / {battle.opponents.length}</span>}
    <label>Play style <select aria-label="Play style" value={style} disabled={busy} onChange={e=>onPlayStyle(e.target.value as PlayStyle)}><option value="hybrid">Hybrid</option><option value="sql">Write SQL</option><option value="assisted">Assisted</option></select></label></header>
    {battle.levelCap && battle.levelCap < 100 && <small>Level sync · Lv. {battle.levelCap} max · Change in PC Boxes → Active party</small>}
    <div className="trainer-battle-field"><Combatant fighter={battle.opponents[battle.opponent]}/><Combatant fighter={player} player/></div>
    <div className="trainer-battle-log game-window" role="log" aria-label="Battle messages" aria-live="polite">{battle.log.slice(-3).map((line,i)=><p key={`${battle.turn}:${i}`}>{line}</p>)}</div>
    {battle.phase==="active"?<>
      {player.hp === 0 ? <p>Choose a healthy party member. Your opponent waits.</p> :
        <div className="trainer-intent" data-heavy={plan.heavy}>
          <strong>{plan.heavy ? "Heavy hit" : "Next move"} · {plan.move.name}</strong>
          <span>{plan.hit ? plan.hit + " HP on hit" + (plan.heavy && !player.focused ? " · Guard blocks it" : "") : moveHint(plan.move)}</span>
        </div>}
      {!assisted && <p>Pick a command to fill its SQL, then run it beside the game.</p>}
      <div className="trainer-move-buttons" role="group" aria-label="Battle moves">{actions.filter(a=>a.kind==="move").map(a=><button className="btn" key={a.action} disabled={busy} onClick={()=>onAction(a.action)}><strong>{a.name}</strong>{a.type&&<TypeBadge type={a.type}/>}<small>{a.moveId ? a.pp + " PP" : "Fallback"}</small>
        <small className="move-preview">{a.power ? a.expectedDamage + " damage" : moveHint(moves[a.moveId!])}
          {a.effectiveness !== null && a.effectiveness !== 1 && " · ×" + a.effectiveness}
          {" · "}{a.accuracy}% hit{a.priority! > 0 && " · Priority"}
          {!!a.power && a.effect && " · " + moveHint(moves[a.moveId!])}</small></button>)}</div>
      <div className="trainer-battle-tools">
        <button className="btn" disabled={busy || !actions.some(a => a.kind === "guard")} onClick={() => onAction("guard")} title="Block heavy hits or 75% of normal damage, then power up your next hit">Guard</button>
        <button className="btn" disabled={busy||!actions.some(a=>a.kind==="potion")} onClick={()=>onAction("potion")}>Potion · {battle.potions} left</button><button className="btn" disabled={busy} onClick={onClose}>Forfeit battle</button></div>
      {battle.party.length > 1 && <div className="trainer-party-buttons" role="group" aria-label="Battle party">{battle.party.map((p,i)=><button className="btn" key={p.id} aria-pressed={i===battle.active} disabled={busy||i===battle.active||p.hp===0} onClick={()=>onAction(`switch:${p.id}`)}>{fighterName(p)} · {p.hp}/{maxHp(p)}</button>)}</div>}
    </>:<div className="trainer-battle-outcome">
      {battle.phase==="won"?<><p>{battle.stage==="rival"?"Your rival: Good battle! Oak will be proud. Head north to Viridian City, then follow the forest trail to Pewter.":battle.stage==="brock"?"Brock: You earned the Boulder Badge. Follow Route 3 east toward Mt. Moon. Keep training your own party!"
        :isSilverStage(battle.stage) || battle.stage === rematch ? silverDialogue[battle.stage][2]
        :battle.stage.startsWith("wild:")?"Return to the encounter to catch this Pokémon. The first win against each species in this region earns 50 party XP."
        :battle.stage.startsWith("local:")?"Local trainer defeated. Your party earned 40 XP."
        :`${trainerName(battle.stage)} defeated. Complete the research here to claim your reward.`}</p><p>{saved?"Experience and progress saved. No opponent Pokémon were caught.":"Saving your victory…"}</p>{!saved&&<button className="btn" disabled={busy} onClick={onRetry}>Retry reward save</button>}</>:<p>Your party will be healed for the next attempt. No Pokémon or progress were lost.</p>}
      <button className="btn btn-primary" disabled={busy||battle.phase==="won"&&!saved} onClick={onClose}>{battle.stage.startsWith("wild:")?"Return to encounter":battle.phase==="won"?"Continue journey":"Heal and return"}</button>
    </div>}
    {error&&<p role="alert" className="error-panel">{error}</p>}{saveError&&<p role="status">Battle changes apply this session; this device could not save the battle.</p>}
  </section>;
}
export function BattleSqlPanel({battle,active,assisted,busy,lastAssistedSql,error,notice,results,editor,onEdit,onSubmit,onStop}:{battle:TrainerBattle;active:boolean;assisted:boolean;busy:boolean;lastAssistedSql?:string;error:string;notice:string;results:QueryResult[];editor:(controls:ReactNode)=>ReactNode;onEdit:(sql:string)=>void;onSubmit:()=>void;onStop:()=>void}){
  const player = battle.party[battle.active], foe = battle.opponents[battle.opponent];
  const sqlControls = <>
    <p>Return one action from <code>battle_actions</code> to take a turn. Research and errors cost no turn.</p>
    <p>Check <code>battle_moves</code> for damage, PP and accuracy. Compare <code>battle_party</code> with <code>battle_opponent</code> for speed and incoming damage.</p>
    <div className="trainer-sql-examples">
      <button className="btn" disabled={busy||!active} onClick={()=>onEdit(bestMoveSql)}>Load strongest attack</button>
      <button className="btn" disabled={busy||!active} onClick={()=>onEdit("SELECT action,name,type,pp,accuracy,effect,expected_damage FROM battle_moves ORDER BY expected_damage DESC;")}>Inspect moves</button>
    </div>
    {editor(<QueryAction busy={busy} disabled={!active} runAriaLabel="Run battle SQL" stopLabel="Stop battle query" onRun={onSubmit} onStop={onStop}/>)}
    {notice && <p role="status">{notice}</p>}
    {results.length > 0 && <QueryResults results={results}/>}
  </>;
  return <aside className="safari-assignment battle-sql-panel">
    {assisted && <><h3>{active ? "Battle tactics" : "Battle recap"}</h3>
      {active && <>
        <p>{player.hp === 0 ? "A free replacement keeps the turn." :
          opponentPlan(battle).heavy && !player.focused ? "A heavy attack is coming. Guard can stop it completely." :
          opponentPlan(battle).hit >= player.hp ? "This hit could knock you out. Heal, guard or finish the battle first." :
          "Tap a command to battle. SQL runs automatically."}</p>
        <div className="trainer-speeds"><strong>Speed</strong>
          <span>{fighterName(player)} · {stat(player,"speed")}</span><span>{fighterName(foe)} · {stat(foe,"speed")}</span>
        </div>
        <p>{player.focused ? "Focused! Your next damaging hit gets a 50% boost." :
          "Guard blocks heavy hits completely, cuts other damage by 75% and boosts your next hit by 50%."}</p>
        <p>Priority moves go first, then Speed breaks ties. Switching clears stat changes and focus. Potions cure status and restore 20 HP.</p>
      </>}
      <details className="battle-recap"><summary>Recent turns</summary>{battle.log.map((line,i) => <p key={i}>{line}</p>)}</details>
    </>}
    {!assisted && <h3>Choose your battle action</h3>}
    {lastAssistedSql && <details className="battle-assisted-sql"><summary>Last assisted SQL</summary><pre><code>{lastAssistedSql}</code></pre></details>}
    {error && <p className="error-panel" role="alert">{error}</p>}
    {assisted ? <details className="optional-battle-sql"><summary>Battle SQL · optional</summary>{sqlControls}</details> : sqlControls}
    <details><summary>Battle rules</summary><p>Burn reduces physical Attack and damages each turn. Poison damages each turn. Paralysis halves Speed. PP and HP refill for each new battle. Choose moves in PC Boxes. Abilities and critical hits are outside these rules.</p></details>
  </aside>;
}
