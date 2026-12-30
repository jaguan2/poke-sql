import { useEffect, useRef, useState } from "react";
import { CHALLENGES } from "../features/practice/challenges";
import { SQL_BADGES } from "../features/profiles/sql-badges";
import { appraisal, type IVs } from "../shared/pokemon/ivs";
import { trainedLevel } from "../features/pc/progression";
import { regionFor } from "../features/safari/regions";
import { isZoneId, zoneById } from "../features/safari/zones";
import { taskDetails } from "../features/safari/adventure";
import { GYM_TASKS, HOENN_GYM_TASKS, JOHTO_GYM_TASKS } from "../shared/pokemon/activity";
import { pokemonSprite } from "../shared/pokemon/sprites";
import { TrainerSprite } from "../shared/trainer/TrainerSprite";
import { isTrainerId } from "../shared/trainer/profile";
import type { Delivery } from "../shared/gift-catalog";
import { AdminGifts } from "./AdminGifts";
import "./Admin.css";

type Place = { zone: string; x: number; y: number } | null;
interface Trainer {
  username: string; name: string; trainer: string; role: string;
  saved: string | null; last_login: string | null; created_at: string;
  adventure: Place; park: Place; inPark: boolean;
  owned: number; milestones: string[]; challenges: string[];
}
interface Owned {
  name: string; nickname: string; species: number; shiny: boolean;
  ivs: IVs | null; party: number; level: number | null; xp: number | null; box: number; slot: number;
}
const gyms = { Kanto: GYM_TASKS, Johto: JOHTO_GYM_TASKS, Hoenn: HOENN_GYM_TASKS };
const badges = Object.values(gyms).flat();
const solved = (t: Trainer) => CHALLENGES.filter(c => t.challenges.includes(c.id)).length;
const earned = (t: Trainer) => badges.filter(id => t.milestones.includes(id)).length;
const model = (t: Trainer) => isTrainerId(t.trainer) ? t.trainer : "red";
const time = (value: string | null) => value ? new Date(value).toLocaleString() : "Never";
const position = (t: Trainer) => t.inPark ? t.park ?? t.adventure : t.adventure ?? t.park;
const area = (place: Place) => place && isZoneId(place.zone) ? zoneById(place.zone).name : "No location";

function useReport<T>(path: string, refresh: number) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setData(undefined);
    setError("");
    fetch("/api/admin/" + path, { signal: controller.signal, cache: "no-store" }).then(response => {
      if (response.status === 401 || response.status === 403) { location.replace("/account"); return; }
      if (!response.ok) throw Error();
      return response.json();
    }).then(value => { if (!controller.signal.aborted) setData(value); })
      .catch(() => { if (!controller.signal.aborted) setError("Couldn’t load trainer data. Check your connection and refresh."); });
    return () => controller.abort();
  }, [path, refresh]);
  return { data, error };
}

function MapView({ trainer }: { trainer: Trainer }) {
  const [park, setPark] = useState(position(trainer) === trainer.park);
  const place = park ? trainer.park : trainer.adventure;
  if (!place || !isZoneId(place.zone)) return <p>No saved map position yet.</p>;
  const zone = zoneById(place.zone);
  const region = regionFor(zone.id);
  const width = zone.map[0].length, height = zone.map.length;
  const { x, y } = place;
  const valid = x >= 0 && y >= 0 && x < width && y < height;
  // Use the same tile centres as SafariMap. Crop long routes around the trainer.
  const cols = Math.min(24, width), rows = Math.min(16, height);
  const left = Math.max(0, Math.min(width - cols, x + .5 - cols / 2));
  const top = Math.max(0, Math.min(height - rows, y + .5 - rows / 2));
  return <>
    {trainer.adventure && trainer.park && <div className="map-choice">
      <button aria-pressed={!park} onClick={() => setPark(false)}>Adventure</button>
      <button aria-pressed={park} onClick={() => setPark(true)}>Safari Zone</button>
    </div>}
    <h3>{zone.name}</h3>
    <p>{region?.name ?? "Safari Zone"} · {valid ? `Tile (${x}, ${y})` : "Position unavailable"}</p>
    {valid && <div className="map-crop" role="img" aria-label={`${trainer.username} at ${zone.name}, tile ${x}, ${y}`}
      style={{ aspectRatio: cols + "/" + rows, maxWidth: Math.min(520, 360 * cols / rows) }}>
      <img alt="" src={`/safari/${region?.id ?? "maps"}/${zone.id}.png`}
        style={{ width: width / cols * 100 + "%", height: height / rows * 100 + "%", left: -left / cols * 100 + "%", top: -top / rows * 100 + "%" }} />
      <div className="map-pin" style={{ left: (x + .5 - left) / cols * 100 + "%", top: (y + .5 - top) / rows * 100 + "%" }}>
        <TrainerSprite trainer={model(trainer)} pose="walking" />
      </div>
    </div>}
    <p>Last synced {time(trainer.saved)}</p>
  </>;
}

function PokemonView({ username, refresh }: { username: string; refresh: number }) {
  const { data, error } = useReport<Owned[]>("users/" + encodeURIComponent(username) + "/pokemon", refresh);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(30);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Loading Pokémon…</p>;
  if (!data.length) return <p>No Pokémon in this save.</p>;
  const matches = data.filter(p => (filter === "party" ? p.party >= 0 : filter !== "shiny" || p.shiny)
    && (p.name + " " + p.nickname).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (a.party < 0 ? 6 : a.party) - (b.party < 0 ? 6 : b.party) || a.box - b.box || a.slot - b.slot);
  return <>
    <div className="filters">
      <input type="search" aria-label="Search Pokémon" placeholder="Species or nickname" value={query} onChange={e => { setQuery(e.target.value); setLimit(30); }} />
      <select aria-label="Collection filter" value={filter} onChange={e => { setFilter(e.target.value); setLimit(30); }}>
        <option value="all">All ({data.length})</option><option value="party">Party</option><option value="shiny">Shiny</option>
      </select>
    </div>
    {!matches.length && <p>No matching Pokémon.</p>}
    {matches.slice(0, limit).map(p => <div className="owned" key={p.box + "-" + p.slot}>
      <img width="56" height="56" src={pokemonSprite(p.species, p.shiny)} alt="" loading="lazy" />
      <div><strong>{p.shiny && "★ Shiny "}{p.nickname || p.name}</strong>
        <small>{p.nickname && p.name + " · "}{p.party >= 0 && "Party " + (p.party + 1) + " · "}Box {p.box}, slot {p.slot}</small>
        {p.ivs && <small>{appraisal(p.ivs).percentage}% IV · {p.ivs.join(" / ")}</small>}</div>
      <b>Lv. {trainedLevel(p.level, p.xp) ?? "?"}</b>
    </div>)}
    {matches.length > limit && <button onClick={() => setLimit(limit + 30)}>Show more Pokémon</button>}
  </>;
}

function BadgeView({ trainer }: { trainer: Trainer }) {
  const count = solved(trainer);
  return <>
    <h3>Gym badges · {earned(trainer)}/{badges.length}</h3>
    {Object.entries(gyms).map(([name, list]) => {
      const wins = list.filter(id => trainer.milestones.includes(id));
      return <div key={name} className="badge-row"><strong>{name} · {wins.length}/{list.length}</strong>
        <p>{wins.map(id => taskDetails[id].label).join(" · ") || "None earned yet"}</p></div>;
    })}
    <h3>SQL badges · {SQL_BADGES.filter(n => count >= n).length}/{SQL_BADGES.length}</h3>
    <div className="badge-grid">{SQL_BADGES.map((n, i) => <div key={n} data-earned={count >= n}>
      <img src={`/game-ui/badge-${i + 1}.png`} width="32" height="32" alt={count >= n ? "Earned" : "Locked"} />
      <small>{n}</small>
    </div>)}</div>
    <p>Numbers show the challenges required for each badge.</p>
  </>;
}

interface GiftRecord {
  id: string; reward: Delivery; starts: string; expires: string | null;
  everyone: boolean; coded: boolean; claimed: string | null; status: string;
}

function TrainerGifts({ username, refresh }: { username: string; refresh: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [compose, setCompose] = useState(false);
  const [page, go] = useState(0);
  const [version, reload] = useState(0);
  const [notice, notify] = useState("");
  const { data, error } = useReport<{ gifts: GiftRecord[]; more: boolean }>(
    "users/" + encodeURIComponent(username) + "/gifts?page=" + page, refresh + version);
  useEffect(() => { if (compose) dialog.current?.showModal(); }, [compose]);
  function sent(scheduled: boolean) {
    dialog.current?.close();
    notify((scheduled ? "Gift scheduled for @" : "Gift sent to @") + username + ".");
    go(0);
    reload(n => n + 1);
  }
  return <div className="trainer-gifts">
    <button className="publish" onClick={() => { notify(""); setCompose(true); }}>Send gift</button>
    {compose && <dialog ref={dialog} aria-labelledby="direct-gift-title" onClose={() => setCompose(false)}>
      <div className="identity"><h2 id="direct-gift-title">Gift Box · @{username}</h2>
        <button onClick={() => dialog.current?.close()}>Cancel</button></div>
      <AdminGifts trainers={[]} refresh={refresh} direct={{ username, sent }} />
    </dialog>}
    {notice && <p role="status">{notice}</p>}
    <h3>Mystery Gift history</h3>
    {error ? <p role="alert">{error}</p> : !data ? <p>Loading gifts…</p> :
      !data.gifts.length ? <p>No server gifts yet.</p> : data.gifts.map(({ id, reward: g, everyone, coded, status, claimed, starts, expires }) =>
        <article key={id}>
          {g.pokemon && <img width="56" alt="" src={pokemonSprite(g.pokemon.profile.id, g.pokemon.shiny)} />}
          <small>{status} · {coded ? "Code" : "Gift Box"} · {everyone ? "Everyone" : "Targeted"}</small>
          <strong>{g.title}</strong>
          <p>{[g.pokemon && (g.pokemon.shiny ? "★ Shiny " : "") + g.pokemon.profile.name + " Lv. " + g.pokemon.level,
            g.items.rare && "Rare Candy × " + g.items.rare, g.items.small && "Exp. Candy S × " + g.items.small].filter(Boolean).join(" · ")}</p>
          {claimed ? <small>Claimed <time dateTime={claimed}>{time(claimed)}</time></small> :
            <small>Start {time(starts)}{expires && " · Expiry " + time(expires)}</small>}
        </article>)}
    {page > 0 && <button onClick={() => go(page - 1)}>Newer</button>}
    {data?.more && <button onClick={() => go(page + 1)}>Older</button>}
  </div>;
}

function Detail({ trainer, refresh }: { trainer: Trainer; refresh: number }) {
  const [tab, setTab] = useState("Map");
  return <section className="trainer-detail" aria-label="Trainer details">
    <div className="identity">
      <TrainerSprite trainer={model(trainer)} pose="portrait" />
      <div><h2>{trainer.name || trainer.username}</h2><small>@{trainer.username} · {trainer.role === "admin" ? "Administrator" : "Trainer"}</small></div>
    </div>
    <div className="report-tabs">{["Map", "Pokémon", "Badges", "SQL", "Gifts"].map(name =>
      <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}</div>
    <div className="report">
      {tab === "Gifts" ? <TrainerGifts key={trainer.username} username={trainer.username} refresh={refresh} />
        : !trainer.saved ? <p>No synced save yet.</p> : tab === "Map" ? <MapView key={trainer.username} trainer={trainer} />
        : tab === "Pokémon" ? <PokemonView key={trainer.username} username={trainer.username} refresh={refresh} />
        : tab === "Badges" ? <BadgeView trainer={trainer} />
        : <>
          <h3>SQL challenges · {solved(trainer)}/{CHALLENGES.length}</h3>
          {CHALLENGES.map(c => <div className="challenge" key={c.id}>
            <div><strong>{c.title}</strong><small>{c.topic}</small></div>
            {trainer.challenges.includes(c.id) ? <b>Completed</b> : <small>Incomplete</small>}
          </div>)}
        </>}
    </div>
    <details><summary>Account dates</summary>Joined {time(trainer.created_at)}<br />Last login {time(trainer.last_login)}</details>
  </section>;
}

export function Admin({ username }: { username: string }) {
  const [gifts, showGifts] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const { data, error } = useReport<Trainer[]>("users", refresh);
  const [selected, select] = useState("");
  const [query, setQuery] = useState("");
  const [order, sort] = useState("recent");
  const [logoutError, setLogoutError] = useState(false);
  const list = (data ?? []).filter(t => [t.username, t.name, area(t.adventure), area(t.park)]
    .some(s => s.toLowerCase().includes(query.trim().toLowerCase())));
  if (order === "name") list.sort((a, b) => a.username.localeCompare(b.username));
  if (order === "sql") list.sort((a, b) => solved(b) - solved(a));
  if (order === "gyms") list.sort((a, b) => earned(b) - earned(a));
  if (order === "owned") list.sort((a, b) => b.owned - a.owned);
  const active = list.find(t => t.username === selected) ?? list[0];
  async function logout() {
    try {
      const response = await fetch("/api/logout", { method: "POST" });
      if (!response.ok) throw Error();
      location.replace("/account");
    } catch { setLogoutError(true); }
  }
  return <main className="admin-page">
    <header><img src="/sprites/items/poke-ball.png" width="36" height="36" alt="" />
      <strong>PokéSQL</strong><span>Administration</span>
      <a href="/">Open PokéSQL</a><button onClick={logout}>Sign out</button>
    </header>
    <div className="admin-body">
      <nav className="map-choice" aria-label="Administration">
        <button aria-pressed={!gifts} onClick={() => showGifts(false)}>Trainers</button>
        <button aria-pressed={gifts} onClick={() => showGifts(true)}>Mystery Gifts</button>
      </nav>
      <div className="admin-heading"><div><h1>{gifts ? "Mystery Gifts" : "Trainers"} {!gifts && data && <span>{data.length}</span>}</h1>
        <p>{gifts ? "One claim per trainer" : "Last synced progress"} · Signed in as {username}</p></div>
        <button onClick={() => setRefresh(n => n + 1)}>Refresh</button>
      </div>
      {(error || logoutError) && <p role="alert">{error || "Couldn’t sign out. Try again."}</p>}
      {!data && !error && <p role="status">Loading trainers…</p>}
      {gifts && <AdminGifts trainers={data ?? []} refresh={refresh} />}
      {!gifts && data && <div className="admin-grid">
        <section className="directory" aria-label="All trainers">
          <div className="filters"><input type="search" aria-label="Search trainers" placeholder="Search name or location" value={query} onChange={e => setQuery(e.target.value)} />
            <select aria-label="Sort trainers" value={order} onChange={e => sort(e.target.value)}>
              <option value="recent">Recent saves</option><option value="name">Username</option>
              <option value="sql">Most challenges</option><option value="gyms">Most Gym badges</option><option value="owned">Most Pokémon</option>
            </select>
          </div>
          <div className="roster-scroll"><table><thead><tr><th>Trainer</th><th>Location</th><th>Pokémon</th><th>Gyms</th><th>SQL</th></tr></thead>
            <tbody>{list.map(t => <tr key={t.username} data-selected={active === t} onClick={() => select(t.username)}>
              <td><button aria-pressed={active === t}>
                <TrainerSprite trainer={model(t)} pose="portrait" />{t.username}</button>
                {t.name && t.name !== t.username && <small>{t.name}</small>}</td>
              <td>{t.saved ? area(position(t)) : "No save"}
                {t.saved && <small title={time(t.saved)}>{new Date(t.saved).toLocaleDateString()}</small>}</td>
              <td>{t.owned}</td><td>{earned(t)}</td>
              <td>{solved(t)}/{CHALLENGES.length}<progress aria-label="SQL progress" max={CHALLENGES.length} value={solved(t)} /></td>
            </tr>)}</tbody>
          </table></div>
          {!list.length && <p role="status">No matching trainers.</p>}
        </section>
        {active && <Detail trainer={active} refresh={refresh} />}
      </div>}
    </div>
  </main>;
}
