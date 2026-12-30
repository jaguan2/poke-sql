import { useEffect, useRef } from "react";
import type { useGifts } from "./gifts";
import type { useDeliveries } from "./deliveries";
import type { Delivery } from "../../shared/gift-catalog";
import { pokemonSprite } from "../../shared/pokemon/sprites";
import { accountId } from "../../shared/storage/account";
import type { useServerGifts } from "./server-gifts";
import "./GiftBox.css";

export function GiftBox({ server, box, onProfile, feed, claims, claim, disabled, error, onPc, onBag }: {
  server: ReturnType<typeof useServerGifts>;
  box: ReturnType<typeof useGifts>; onProfile: () => void;
  feed: ReturnType<typeof useDeliveries>; claims: { id: string; title: string; at: string }[];
  claim: (gift: Delivery) => void; disabled: boolean; error: string;
  onPc: () => void; onBag: () => void;
}) {
  const { pending } = server;
  const gifts = [...pending, ...feed.gifts.map(reward => ({ reward, expires: null, received: false }))];
  const count = box.pending.length + gifts.length;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return <section className="gift-box" aria-labelledby="gift-heading">
    <h2 id="gift-heading" ref={heading} tabIndex={-1}>Gift Box</h2>
    <p>Pokémon go to PC Boxes and training items go to your Bag. {accountId ? "Server gifts can be claimed once per trainer." : "Claim once per local save."}</p>
    {accountId && <form className="gift-items" onSubmit={async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const reward = await server.receive({ code: String(new FormData(form).get("code")) });
      if (reward) { form.reset(); claim(reward); }
    }}>
      <label>Redemption code <input name="code" required maxLength={48} autoComplete="off" spellCheck={false} /></label>
      <button className="btn btn-primary" disabled={disabled || server.loading || server.busy}>Redeem</button>
    </form>}
    {server.error && <p role="alert">{server.error}</p>}
    {server.status && <p role="status">{server.status}</p>}
    {box.error && <p role="alert" className="error-panel">{box.error}</p>}
    <div className="gift-sync">
      <button className="btn" disabled={server.busy || server.loading || (!accountId && feed.loading)} onClick={() => { server.refresh(); if (!feed.loading) feed.refresh(); }}>Check for gifts</button>
      <span role="status">{accountId && "Public catalog · "}{feed.status}</span>
    </div>
    {error && <p role="alert">{error}</p>}
    <p role="status">{server.loading ? "Checking server gifts…" : count ? `${count} available` : "No new gifts right now."}</p>
    {gifts.map(({ reward: g, expires, received }) => <article className="gift-letter" key={g.id}>
      {g.pokemon ? <img width="80" height="80" alt="" src={pokemonSprite(g.pokemon.profile.id, g.pokemon.shiny)} />
        : <div className="gift-ribbon" aria-hidden="true">★</div>}
      <div>
        <small>Mystery Gift</small><h3>{g.title}</h3><p>{g.message}</p>
        <strong>{[g.pokemon && `${g.pokemon.shiny ? "★ Shiny " : ""}${g.pokemon.profile.name} · Lv. ${g.pokemon.level}`,
          g.items.rare && "Rare Candy × " + g.items.rare, g.items.small && "Exp. Candy S × " + g.items.small].filter(Boolean).join(" · ")}</strong>
        {g.pokemon?.ivs && <p>IVs · {g.pokemon.ivs.join(" / ")}</p>}
        {expires && !received && <p>Claim before {new Date(expires).toLocaleString()}.</p>}
        {g.ends && <p>Claim before {g.ends} at 00:00 UTC.</p>}
        <div><button className="btn btn-primary" disabled={disabled || server.busy || server.loading} onClick={async () => {
          const gift = !received && pending.some(e => e.reward === g) ? await server.receive({ id: g.id }) : g;
          if (gift) claim(gift);
        }}>{received ? "Finish delivery of" : "Claim"} {g.title}</button></div>
      </div>
    </article>)}
    {claims.length > 0 && <div className="gift-history">
      <h3>Received gifts</h3>
      <p role="status">Claimed {claims[claims.length - 1].title}</p>
      <button className="btn" onClick={onPc}>Open PC Boxes</button>{" "}
      <button className="btn" onClick={onBag}>Open Bag</button>
      {claims.length > 1 && <details><summary>Earlier deliveries</summary>
        {claims.slice(0, -1).reverse().map(c => <p key={c.id}>{c.title} · {c.at.slice(0, 10)}</p>)}
      </details>}
    </div>}
    {[...box.pending, ...box.claimed].map(gift => {
      const claimed = box.claimed.includes(gift), equipped = box.equipped === gift;
      return <article key={gift.id} className="gift-letter">
        <div className="gift-ribbon" aria-hidden="true">★</div>
        <div>
          <small>{equipped ? "On your Trainer ID" : claimed ? "Claimed" : "Trainer title"}</small>
          <h3>{gift.title}</h3>
          <p>{gift.message}</p>
          {!claimed && gift.ends && <p>Claim before {gift.ends} at 00:00 UTC.</p>}
          <button className="btn btn-primary" onClick={() => claimed ? box.equip(gift) : box.claim(gift)}>
            {equipped ? "Remove title" : claimed ? "Use title" : "Claim gift"}
          </button>
          {equipped && <button className="btn" onClick={onProfile}>View Trainer ID</button>}
        </div>
      </article>;
    })}
  </section>;
}
