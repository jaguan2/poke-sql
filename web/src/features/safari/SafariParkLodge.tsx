import { SafariSilhouettes } from "./SafariSilhouettes";
import { safariEvents } from "./events";
import { useRef } from "react";
import { zoneById } from "./zones";
import type { ZoneId } from "./zones";
import type { SafariSession } from "./types";
import "./SafariPark.css";

export function SafariParkLodge({ session, disabled, onNext, onHabitat, date, registeredIds }: {
  registeredIds: readonly number[]; date: string; session: SafariSession; disabled: boolean; onNext: () => void; onHabitat: (id: ZoneId) => void;
}) {
  const lodge = useRef<HTMLDetailsElement>(null);
  const close = () => { if (lodge.current) lodge.current.open = false; };
  if (!session.park) return null;
  return <section aria-label="Safari lodge"><details className="safari-park-lodge" ref={lodge}><summary><strong>Safari lodge</strong><span>Park map · {session.park.day ?? date} UTC</span></summary><div className="safari-park-lodge-body">
    <div className="safari-park-ranger">
      <div><h3>Safari Zone · Expedition {session.park.round + 1}</h3><p>Ranger: Six habitats are open. Look for visiting Pokémon from every generation. Your regional adventure is waiting where you left it.</p></div></div>
    <div className="safari-park-map" role="group" aria-label="Safari park map">{session.park.habitats.map(habitat => {
      const zone = zoneById(habitat.id), target = session.target?.zoneId === habitat.id;
      return <button className="safari-park-area" key={habitat.id} disabled={disabled || session.zoneId === habitat.id} aria-pressed={session.zoneId === habitat.id}
        data-target={target} onClick={() => { onHabitat(habitat.id); close(); }}><img src={`${import.meta.env.BASE_URL}safari/maps/${habitat.id}.png`} alt="" width={96} height={64} /><strong>{zone.name}</strong><span>{target ? "★ Hunting target" : session.zoneId === habitat.id ? "You are here" : "Visit habitat"}</span></button>;
    })}</div>
    <div className="safari-park-specials"><strong>Special visitors</strong>{safariEvents(date).filter(event => session.park!.habitats.some(h => h.id === event.visitor.zoneId)).map(event => <p key={event.visitor.id}>{event.visitor.name} · {zoneById(event.visitor.zoneId).name} · {event.active ? `Visiting until ${event.endsOn} UTC` : `Arrives ${event.startsOn} UTC`}</p>)}</div>
    <p>Resident Pokémon stay familiar. The layout and visitors refresh daily. Start a new expedition to rotate again; reloading keeps today’s lineup. Use the sightings board beside the game to research and pin Pokémon.</p>
    <button className="btn" disabled={disabled} onClick={() => { onNext(); close(); }}>Start new expedition</button><small>Finish or leave an encounter before changing expeditions. No entry fee or step limit.</small>
  </div></details><SafariSilhouettes session={session} date={date} registeredIds={registeredIds} /></section>;
}
