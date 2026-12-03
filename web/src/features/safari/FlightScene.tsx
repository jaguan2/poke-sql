import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { TrainerSprite } from "../../shared/trainer/TrainerSprite";
import type { TrainerId } from "../../shared/trainer/profile";
import { isFlyDestination, type FlightPlan } from "./fly-travel";
import type { FlightStage } from "./use-fly-travel";
import { zoneById } from "./zones";
import "./FlightScene.css";
import { readLocal } from "../../shared/storage/local";

const messages: Record<FlightStage, string> = { preparing: "Preparing flight…", call: "The Eon Flute rings out.", pickup: "Climb aboard!",
  depart: "Taking off…", arrive: "Coming in to land…", drop: "Back on the ground.", leave: "Enjoy exploring!" };

export function FlightScene({ plan, stage, reduced, trainer, onCancel, onSkip }: {
  plan: FlightPlan; stage: FlightStage; reduced: boolean; trainer: TrainerId; onCancel: () => void; onSkip: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [anchor, setAnchor] = useState({ x: innerWidth / 2, y: innerHeight / 2, scale: 2 });
  useEffect(() => {
    if (stage !== "call" || !readLocal("safari-sounds", false, (value): value is boolean => typeof value === "boolean")) return;
    const sound = new Audio(`${import.meta.env.BASE_URL}safari/travel/flute.wav`);
    void sound.play().catch(() => {});
    return () => sound.pause();
  }, [stage]);
  useLayoutEffect(() => {
    const node = dialog.current!; node.showModal();
    return () => { if (node.open) node.close(); document.querySelector<HTMLElement>(".smooth-overworld,.safari-map")?.focus({ preventScroll: true }); };
  }, []);
  useLayoutEffect(() => {
    const measure = () => {
      const smooth = document.querySelector<HTMLElement>(".smooth-overworld"), canvas = smooth?.querySelector("canvas");
      if (canvas) {
        const rect = canvas.getBoundingClientRect(), scale = rect.width / 384;
        setAnchor({ x: rect.left + Number(smooth!.dataset.screenX ?? 192) * scale, y: rect.top + Number(smooth!.dataset.screenY ?? 128) * scale, scale });
      } else {
        const player = document.querySelector(".safari-player .trainer-sprite");
        if (player) { const rect = player.getBoundingClientRect(); setAnchor({ x: rect.left + rect.width / 2, y: rect.bottom - rect.height * .15, scale: rect.width / 16 }); }
      }
    };
    const frame = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", measure); };
  }, [stage]);
  const canCancel = stage === "preparing" || stage === "call";
  return <dialog className="flight-scene" ref={dialog} aria-label="Eon Flute flight" data-stage={stage} data-reduced={reduced}
    data-origin-outdoor={isFlyDestination(plan.from)} onCancel={event => { event.preventDefault(); if (canCancel) onCancel(); }}>
    <div className="flight-fade" aria-hidden="true" />
    <div className="flight-anchor" aria-hidden="true" style={{ left: anchor.x, top: anchor.y, "--flight-scale": anchor.scale } as CSSProperties}>
      <img className="flight-flute" src={`${import.meta.env.BASE_URL}sprites/items/eon-flute.png`} alt="" />
      <div className="flight-carrier"><span className="flight-bird" style={{ backgroundImage: `url('${import.meta.env.BASE_URL}safari/travel/${plan.mount}.png')` }} />
        <div className="flight-rider"><TrainerSprite trainer={trainer} pose="walking" frame={2} /></div>
      </div>
    </div>
    <div className="flight-status" role="status"><strong>{plan.mount === "latios" ? "Latios" : "Latias"} · {zoneById(plan.to).name}</strong><p>{messages[stage]}</p>
      {canCancel ? <button type="button" className="btn" onClick={onCancel}>Cancel flight</button>
        : <button type="button" className="btn" onClick={onSkip}>Skip animation</button>}
    </div>
  </dialog>;
}
