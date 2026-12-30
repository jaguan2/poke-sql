import { MovePicker } from "./MovePicker";
import { appraisal, ivLabels } from "../../shared/pokemon/ivs";
import { individualValues } from "./individual-values";
import { currentPokemon, currentLevel } from "./progression";
import { availableEvolution } from "./progression";
import { TypeBadge } from "../../shared/pokemon/TypeBadge";
import { pokemonSprite } from "../../shared/pokemon/sprites";
import type { CapturedPokemon, Collection, CollectionCommand } from "./types";

export function CaptureDetails({ capture, collection, busy, moving, onCommand, onMove, onProfile }: {
  capture: CapturedPokemon; collection: Collection; busy: boolean; moving: boolean;
  onCommand: (command: CollectionCommand) => Promise<boolean>; onMove: () => void; onProfile: () => void;
}) {
  const pokemon = currentPokemon(capture), level = currentLevel(capture);
  const featured = collection.featuredIds.includes(capture.id);
  const inParty = collection.partyIds.includes(capture.id);
  const evolution = availableEvolution(capture);
  const ivs = individualValues(capture);
  const rating = appraisal(ivs);
  const toggleFeatured = () => onCommand({ type: "featured", ids: featured ? collection.featuredIds.filter(id => id !== capture.id) : [...collection.featuredIds, capture.id] });
  return <section className="pc-summary" aria-label="Selected Pokémon">
    <div className="pc-portrait"><img src={pokemonSprite(pokemon.id, capture.shiny)} alt={capture.shiny ? `Shiny ${pokemon.name}` : pokemon.name} width={144} height={144} /></div>
    <h3>{capture.nickname || pokemon.name}</h3>
    {capture.nickname && <p>{pokemon.name}</p>}
    <p>{level === null ? "Level unknown" : `Lv. ${level}`}{capture.shiny && " · ✦ Shiny"}{capture.favorite && " · ★ Favorite"}</p>
    <div className="pc-types"><TypeBadge type={pokemon.type1} />{pokemon.type2 && <TypeBadge type={pokemon.type2} />}</div>
    <details className="pc-appraisal">
      <summary>Appraise <span aria-label={rating.stars + " out of 3 stars"}>{"★".repeat(rating.stars)}{"☆".repeat(3 - rating.stars)}</span>
        <strong>{rating.perfect ? "Perfect!" : rating.percentage + "%"}</strong></summary>
      <p>Individual values · {rating.total} / 186</p>
      {ivLabels.map((name, i) => <div key={name} data-perfect={ivs[i] === 31}>
        <span>{name}</span><meter aria-label={name + " IV"} min={0} max={31} value={ivs[i]} /><b>{ivs[i]}/31</b>
      </div>)}
      <p>These values stay with your Pokémon through training and evolution. They contribute to your battle stats alongside species and level.</p>
    </details>
    <MovePicker key={capture.id + ":" + pokemon.id + ":" + level} capture={capture} busy={busy} onCommand={onCommand} />
    {capture.training && <div className="pc-training" aria-label="Training progress"><p>{capture.training.xp} XP earned · {level === 100 ? "Maximum level" : `${100 - capture.training.xp % 100} XP to next level`}</p>
      <progress aria-label="XP to next level" max={100} value={level === 100 ? 100 : capture.training.xp % 100}/>
      {evolution && <button className="btn btn-primary" disabled={busy} onClick={() => void onCommand({ type: "evolve", id: capture.id, at: new Date().toISOString() })}>Evolve into {evolution.pokemon.name}</button>}
      {capture.training.evolutions.length > 0 && <p>Evolution history: {capture.pokemon.name} → {capture.training.evolutions.map(e => `${e.pokemon.name} (Lv. ${e.level})`).join(" → ")}</p>}
      <p className="pc-note">Active party members earn XP from adventure catches and research. Level evolutions are optional; item, friendship and trade evolutions are not available yet.</p>
    </div>}
    <dl className="pc-capture-facts">
      {capture.training && <div><dt>{capture.source === "gift" ? "Originally received" : "Originally caught"}</dt><dd>{capture.pokemon.name} · Lv. {capture.level ?? "unknown"}</dd></div>}
      <div><dt>Box</dt><dd>{collection.boxes.find(box => box.id === capture.boxId)?.name} · slot {capture.slot + 1}</dd></div>
      <div><dt>{capture.source === "gift" ? "Received" : capture.caughtAt ? "Caught" : "First recorded"}</dt><dd>{new Date(capture.caughtAt ?? capture.firstRecordedAt).toLocaleDateString()}</dd></div>
      <div><dt>Source</dt><dd>{{ safari: "Safari Zone", daily: "Daily mystery", random: "Random mystery", gift: "Mystery Gift", legacy: "Imported progress" }[capture.source]}{capture.location && ` · ${capture.location}`}</dd></div>
      {capture.ball && <div><dt>Ball</dt><dd><img src={`${import.meta.env.BASE_URL}sprites/items/${capture.ball}.png`} width={24} height={24} alt={capture.ball.replace(/-/g, " ")} /></dd></div>}
      {capture.source !== "gift" && <div><dt>{capture.source === "legacy" ? "Best recorded attempts" : "Attempts"}</dt><dd>{capture.attempts}</dd></div>}
    </dl>
    <form key={`${capture.id}:${capture.nickname}`} className="pc-name-form" onSubmit={event => {
      event.preventDefault(); void onCommand({ type: "nickname", id: capture.id, name: String(new FormData(event.currentTarget).get("nickname") ?? "") });
    }}><label>Nickname<input name="nickname" maxLength={24} defaultValue={capture.nickname} placeholder={pokemon.name} disabled={busy} /></label><button className="btn" disabled={busy}>Save nickname</button></form>
    <div className="pc-summary-actions">
      <button className="btn" disabled={busy || !inParty && collection.partyIds.length >= 6} aria-pressed={inParty}
        onClick={() => void onCommand({ type: inParty ? "party-remove" : "party-add", id: capture.id })}>{inParty ? "Remove from party" : "Add to party"}</button>
      <button className="btn" disabled={busy} aria-pressed={capture.favorite} onClick={() => void onCommand({ type: "favorite", id: capture.id, favorite: !capture.favorite })}>Favorite</button>
      <button className="btn" disabled={busy} onClick={onMove}>{moving ? "Cancel move" : "Move Pokémon"}</button>
      <button className="btn" disabled={busy || (!featured && collection.featuredIds.length >= 6)} aria-pressed={featured} onClick={() => void toggleFeatured()}>{featured ? "Remove from profile" : "Feature on profile"}</button>
      <button className="btn" onClick={onProfile}>View Trainer ID</button>
    </div>
    <p className="pc-note">{collection.featuredIds.length}/6 Pokémon featured on your profile.</p>
    {capture.source === "legacy" && <p className="pc-note">Older saves contain one record per species. Original level, ball and duplicate catches are unavailable.</p>}
    {capture.sql && <details className="pc-catch-query"><summary>Catch query{capture.assisted ? " · Assisted" : ""}</summary><pre><code>{capture.sql}</code></pre></details>}
  </section>;
}
