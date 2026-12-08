import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TRAINERS, type TrainerId } from "../../shared/trainer/profile";
import { hasWorldMap, worldAssets } from "./world/assets";
import { canStand, createPlayer } from "./world/physics";
import { isFlyDestination, planFlight, type EonPokemon, type FlightPlan } from "./fly-travel";
import { regionFor, type RegionId } from "./regions";
import type { SafariSession } from "./types";
import type { ZoneId } from "./zones";

export type FlightStage = "preparing" | "call" | "pickup" | "depart" | "arrive" | "drop" | "leave";
const timing: Record<Exclude<FlightStage, "preparing">, number> = { call: 450, pickup: 500, depart: 550, arrive: 550, drop: 400, leave: 400 };
const next: Record<Exclude<FlightStage, "preparing">, FlightStage | null> = { call: "pickup", pickup: "depart", depart: "arrive", arrive: "drop", drop: "leave", leave: null };
interface Props {
  session: SafariSession; disabled: boolean; trainer: TrainerId;
  onZone: (id: ZoneId) => void; onRegion: (id: RegionId) => void; onSmooth: (enabled: boolean) => void;
}

export function useFlyTravel(props: Props) {
  const current = useRef(props);
  useLayoutEffect(() => { current.current = props; });
  const [plan, setPlan] = useState<FlightPlan | null>(null);
  const [stage, setStage] = useState<FlightStage>("preparing");
  const [error, setError] = useState("");
  const [reduced, setReduced] = useState(false);
  const active = useRef(false), committed = useRef(false), smoothArrival = useRef(false);
  const finish = () => { active.current = false; setPlan(null); };
  const commit = () => {
    if (committed.current) return true;
    const p = current.current;
    if (!plan || p.disabled || p.session.zoneId !== plan.from) { setError("Travel was interrupted. Choose your destination again."); finish(); return false; }
    committed.current = true;
    if (p.session.exploration?.enabled && !smoothArrival.current) p.onSmooth(false);
    if (plan.region) p.onRegion(plan.region); else p.onZone(plan.to);
    return true;
  };
  const start = (target: { zone: ZoneId } | { region: RegionId }, mount: EonPokemon = "latios") => {
    const p = current.current;
    if (active.current || p.disabled) return;
    const candidate = planFlight(p.session, target, mount);
    if (!candidate) {
      // Gates and cave floors retain their existing direct travel until landing anchors exist.
      if ("zone" in target && !isFlyDestination(target.zone)) p.onZone(target.zone);
      else if ("region" in target) p.onRegion(target.region);
      return;
    }
    active.current = true; committed.current = false; setError(""); setStage("preparing"); setPlan(candidate);
    setReduced(matchMedia("(prefers-reduced-motion: reduce)").matches);
    const map = document.querySelector<HTMLDetailsElement>(".region-map"); if (map) map.open = false;
    document.querySelector(".safari-field")?.scrollIntoView({ block: "center", behavior: "instant" });
  };
  useEffect(() => {
    if (!plan) return;
    let disposed = false;
    const images: HTMLImageElement[] = [];
    const lease = current.current.session.exploration?.enabled && hasWorldMap(plan.to) ? worldAssets.acquire(plan.to) : null;
    const image = async (path: string) => {
      const picture = new Image(); images.push(picture); picture.src = `${import.meta.env.BASE_URL}${path}`;
      await picture.decode();
    };
    let timeout: ReturnType<typeof setTimeout>;
    const prepare = async () => {
      await Promise.all([
        image(`safari/travel/${plan.mount}.png`), image("sprites/items/eon-flute.png"),
        image(`safari/${TRAINERS[current.current.trainer].walking.file}`),
        image(`safari/${regionFor(plan.to)?.id ?? "maps"}/${plan.to}.png`),
        (async () => {
          const asset = await lease?.promise, map = asset?.terrain;
          const player = map && createPlayer(map, plan.position);
          smoothArrival.current = !!(map && player && canStand(new Map([[map.id, map]]), map.id, plan.position, "walking", player.elevation));
        })(),
      ]);
    };
    void Promise.race([prepare(), new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("timeout")), 8000); })])
      .then(() => { if (!disposed) setStage("call"); })
      .catch(() => { if (!disposed) { setError("Could not prepare this flight. You are still at your departure point. Try again."); active.current = false; setPlan(null); } })
      .finally(() => clearTimeout(timeout));
    return () => { disposed = true; clearTimeout(timeout); lease?.release(); for (const picture of images) picture.removeAttribute("src"); };
  }, [plan]);
  useEffect(() => {
    if (!plan || stage === "preparing") return;
    const timer = setTimeout(() => {
      if (stage === "depart" && !commit()) return;
      const upcoming = next[stage];
      if (upcoming) setStage(upcoming); else finish();
    }, reduced ? stage === "depart" || stage === "arrive" ? 80 : 0 : timing[stage]);
    return () => clearTimeout(timer);
  }, [plan, stage, reduced]);
  return { plan, stage, reduced, error,
    airborne: !!plan && ["pickup", "depart", "arrive", "drop"].includes(stage),
    travel: (id: ZoneId, mount?: EonPokemon) => start({ zone: id }, mount),
    resume: (id: RegionId, mount?: EonPokemon) => start({ region: id }, mount),
    cancel: () => { if (stage === "preparing" || stage === "call") finish(); },
    skip: () => { if (stage !== "preparing" && commit()) finish(); },
  };
}
