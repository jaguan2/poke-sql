import { useEffect, useState, type FormEvent } from "react";
import { ivLabels, appraisal } from "../shared/pokemon/ivs";
import type { Delivery } from "../shared/gift-catalog";
import { pokemonSprite } from "../shared/pokemon/sprites";

interface Report {
  species: { id: number; name: string; shiny: boolean }[];
  gifts: { id: string; revision: number; reward: Delivery; targets: string[] | null; coded: boolean; starts: string;
    expires: string | null; status: string; claims: number; capacity: number | null }[];
}
const local = (date: string) => new Date(date).toLocaleString();
const endpoint = "/api/admin/gifts";

type Gift = Report["gifts"][number];
function inputTime(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function ClaimHistory({ id, refresh }: { id: string; refresh: string }) {
  const [open, toggle] = useState(false);
  const [page, go] = useState(0);
  const [data, setData] = useState<{ claims: { username: string; claimed: string }[]; more: boolean }>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setData(undefined);
    fail(false);
    fetch(endpoint + "/" + id + "/claims?page=" + page, { signal: controller.signal })
      .then(response => { if (!response.ok) throw Error(); return response.json(); })
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(() => { if (!controller.signal.aborted) fail(true); });
    return () => controller.abort();
  }, [open, id, page, refresh]);
  return <details className="gift-claims" onToggle={e => { toggle(e.currentTarget.open); go(0); }}>
    <summary>Claim history</summary>
    {failed ? <p role="alert">Couldn’t load claims. Refresh to retry.</p> : !data ? <p>Loading claims…</p> :
      !data.claims.length ? <p>No claims yet.</p> : <ul>{data.claims.map(c => <li key={c.username}>
        <strong>{c.username}</strong> <time dateTime={c.claimed}>{local(c.claimed)}</time>
      </li>)}</ul>}
    {page > 0 && <button onClick={() => go(page - 1)}>Newer</button>}
    {data?.more && <button onClick={() => go(page + 1)}>Older</button>}
  </details>;
}

export function AdminGifts({ trainers, refresh, direct }: {
  trainers: { username: string }[]; refresh: number;
  direct?: { username: string; sent: (scheduled: boolean) => void };
}) {
  const [editing, edit] = useState<Gift>();
  const [report, setReport] = useState<Report>();
  const [version, reload] = useState(0);
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [notice, setNotice] = useState("");
  const [code, setCode] = useState("");
  const [coded, setCoded] = useState(false);
  const [everyone, setEveryone] = useState(false);
  const [targets, select] = useState<string[]>(direct ? [direct.username] : []);
  const source = direct ? endpoint + "/species" : endpoint;
  const [ivMode, setIVMode] = useState("auto");
  const [shiny, setShiny] = useState(false);
  const [species, choose] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(source, { signal: controller.signal }).then(r => {
      if (!r.ok) throw Error();
      return r.json();
    }).then(data => { if (!controller.signal.aborted) { setReport(data); fail(""); } })
      .catch(() => { if (!controller.signal.aborted) fail("Couldn’t load gifts. Refresh to try again."); });
    return () => controller.abort();
  }, [version, refresh, source]);

  function populate(gift?: Gift) {
    edit(gift);
    select(gift?.targets ?? []);
    setEveryone(gift?.targets === null);
    choose(gift?.reward.pokemon?.profile.id ?? 0);
    const ivs = gift?.reward.pokemon?.ivs;
    setIVMode(ivs ? appraisal(ivs).perfect ? "perfect" : "custom" : "auto");
    setShiny(gift?.reward.pokemon?.shiny ?? false);
    setCoded(gift?.coded ?? false);
    fail("");
    setNotice("");
    window.scrollTo(0, 0);
  }

  async function submit(path: string, body: object) {
    lock(true);
    fail("");
    try {
      const response = await fetch(endpoint + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) { fail(result.error || "Check your admin session."); return; }
      if (direct) return true;
      if (!path || path.endsWith("/edit")) {
        populate();
        window.scrollTo(0, 0);
        setCode(result.code ?? "");
        setNotice(result.code ? "Save this code now. It won’t be shown again." : editing ? "Scheduled gift updated." : "Gift created.");

      }
      reload(n => n + 1);
      return true;
    } catch { fail("Connection lost. Refresh the list before retrying."); }
    finally { lock(false); }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const date = (name: "starts" | "expires") => {
      const value = String(data.get(name));
      if (editing && value === inputTime(editing[name])) return editing[name];
      return value ? new Date(value).toISOString() : null;
    };
    const rare = Number(data.get("rare")), small = Number(data.get("small"));
    if (!species && !rare && !small) return fail("Choose a Pokémon or add candy.");
    if (!everyone && !targets.length) return fail("Choose at least one trainer.");
    const starts = date("starts"), expires = date("expires");
    if (expires && expires <= (starts || new Date().toISOString())) return fail("Expiration must follow the start time.");
    if (!confirm((editing ? "Update " : "Create ") + (coded ? "a code" : "a Gift Box delivery") + " for " + (everyone ? "everyone, including future trainers" : targets.join(", ")) + "?")) return;
    if (await submit(editing ? "/" + editing.id + "/edit" : "", { revision: editing?.revision, title: data.get("title"), message: data.get("message"), rare, small,
      targets: everyone ? null : targets, starts, expires, coded, capacity: Number(data.get("capacity")) || null,
      pokemon: species ? { id: species, level: Number(data.get("level")), shiny: data.has("shiny"),
        ivs: ivMode === "auto" ? undefined : ivLabels.map((_, i) => ivMode === "perfect" ? 31 : Number(data.get("iv" + i))) } : null })) {
        form.reset();
        direct?.sent(!!starts && Date.parse(starts) > Date.now());
      }
  }

  const selected = report?.species.find(p => p.id === species);
  return <>
    {!report && error && <p role="alert">{error}</p>}
    {!report && !error && <p role="status">Loading gifts…</p>}
    {notice && <div className="gift-notice" role="status">{notice}
      {code && <input aria-label="Generated code" readOnly value={code} onFocus={e => e.target.select()} />}
      <button onClick={() => { setCode(""); setNotice(""); }}>Dismiss</button></div>}
    {report && <div className="admin-grid gift-admin">
      <section>{!direct && <h2>{editing ? "Edit scheduled gift" : "New gift"}</h2>}
        {editing && <p>Keep a future start time. Delivery method{editing.coded && " and code"} will stay the same.</p>}
        <form key={editing?.id ?? "new"} onSubmit={create}>
          <label>Gift title<input name="title" defaultValue={editing?.reward.title} required maxLength={60} /></label>
          <label>Message<textarea name="message" defaultValue={editing?.reward.message} required maxLength={320} rows={2} /></label>
          {!direct && <>
          <div className="gift-pair">
            <label>Delivery<select disabled={!!editing} value={String(coded)} onChange={e => setCoded(e.target.value === "true")}>
              <option value="false">Gift Box</option><option value="true">Redemption code</option>
            </select></label>
            <label>Audience<select value={String(everyone)} onChange={e => setEveryone(e.target.value === "true")}>
              <option value="false">Selected trainers</option><option value="true">Everyone</option>
            </select></label>
          </div>
          {!everyone && <><label>Recipients<select value="" onChange={e => select([...targets, e.target.value])} disabled={targets.length >= 100}>
            <option value="" disabled>Add a trainer…</option>
            {trainers.filter(t => !targets.includes(t.username)).map(t => <option key={t.username}>{t.username}</option>)}
          </select></label>
          <div>{targets.map(t => <button key={t} type="button" aria-label={"Remove " + t} onClick={() => select(targets.filter(n => n !== t))}>{t} ×</button>)}</div></>}
          {coded && <label>Total redemptions<input type="number" name="capacity" defaultValue={editing?.capacity ?? ""} min="1" max="1000000" placeholder="Unlimited · once per trainer" /></label>}
          </>}
          <label>Pokémon<select value={species} onChange={e => { choose(Number(e.target.value)); setShiny(false); setIVMode("auto"); }}>
            <option value="0">Items only</option>
            {report.species.map(p => <option key={p.id} value={p.id}>{p.name} #{p.id}{p.shiny && " ★"}</option>)}
          </select></label>
          {selected && <div className="gift-pair"><label>Level<input name="level" type="number" min="5" max="100" defaultValue={editing?.reward.pokemon?.level ?? 5} required /></label>
            <label className="shiny-choice" key={species}><img src={pokemonSprite(species, shiny)} width="56" alt="" />
              <input type="checkbox" disabled={!selected.shiny} checked={shiny} onChange={e => setShiny(e.target.checked)} name="shiny" /> Shiny{!selected.shiny && " unavailable"}</label></div>}
          {selected && <label>Individual values<select value={ivMode} onChange={e => setIVMode(e.target.value)}>
            <option value="auto">Automatic per Pokémon</option><option value="perfect">Perfect · 31 in all stats</option>
            <option value="custom">Custom · 0 to 31</option>
          </select></label>}
          {selected && ivMode === "custom" && <div className="gift-pair">{ivLabels.map((name, i) =>
            <label key={name}>{name} IV<input type="number" required min="0" max="31" name={"iv" + i}
              defaultValue={editing?.reward.pokemon?.ivs?.[i] ?? 31} /></label>)}</div>}
          <div className="gift-pair">{["rare", "small"].map((key, i) => <label key={key}>{i ? "Exp. Candy S" : "Rare Candy"}
            <input type="number" min="0" max="99" defaultValue={editing?.reward.items[i ? "small" : "rare"] ?? 0} name={key} /></label>)}</div>
          <p>Local time · {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
          <div className="gift-pair"><label>Start{!editing && " · blank for now"}<input type="datetime-local" required={!!editing} defaultValue={inputTime(editing?.starts)} name="starts" /></label>
            <label>Expire · optional<input type="datetime-local" name="expires" defaultValue={inputTime(editing?.expires)} /></label></div>
          <button disabled={busy || !!code} className="publish">{busy ? "Saving…" : direct ? "Send to @" + direct.username : editing ? "Save changes" : coded ? "Generate code" : "Create gift"}</button>
          {editing && <button type="button" disabled={busy} onClick={() => populate()}>Cancel edit</button>}
          {code && <p>Save and dismiss the generated code before creating another gift.</p>}
          {error && <p role="alert">{error}</p>}
        </form>
      </section>
      {!direct && <section><h2>Delivery history</h2>
        {!report.gifts.length && <p>No gifts created yet.</p>}
        {report.gifts.map(gift => {
          const { id, reward: g, status, targets, coded, starts, expires, claims, capacity } = gift;
          return <article key={id}>
          {g.pokemon && <img alt="" width="64" src={pokemonSprite(g.pokemon.profile.id, g.pokemon.shiny)} />}
          <small>{status} · {coded ? "Code" : "Gift Box"} · {claims}{capacity && "/" + capacity} claimed</small>
          <h3>{g.title}</h3><p>{g.message}</p>
          <p>{[g.pokemon && (g.pokemon.shiny ? "★ " : "") + g.pokemon.profile.name + " Lv. " + g.pokemon.level,
            g.items.rare && "Rare Candy × " + g.items.rare, g.items.small && "Exp. Candy S × " + g.items.small].filter(Boolean).join(" · ")}</p>
          {g.pokemon && <p>IVs · {g.pokemon.ivs ? g.pokemon.ivs.join(" / ") : "Automatic"}</p>}
          <p>To {targets ? targets.join(", ") || "deleted trainers" : "everyone"}</p>
          <p>{local(starts)} – {expires ? local(expires) : "No expiry"}</p>
          <ClaimHistory id={id} refresh={refresh + "/" + version} />
          {status === "Scheduled" && <button disabled={busy || !!editing || !!code} onClick={() => populate(gift)}>Edit scheduled gift</button>}{" "}
          {["Active", "Scheduled"].includes(status) && <button disabled={busy || editing?.id === id} onClick={() => {
            if (confirm("Stop new claims for " + g.title + "? Existing claims will be kept.")) void submit("/" + id + "/retire", {});
          }}>Retire</button>}
        </article>; })}
      </section>}
    </div>}
  </>;
}
