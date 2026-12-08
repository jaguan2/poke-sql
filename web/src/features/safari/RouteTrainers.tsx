import type { CSSProperties } from "react";
import metadata from "./route-trainers.json" with { type: "json" };
import { trainersIn } from "./field-interactions";
import { framePosition } from "../../shared/trainer/profile";

const sprites: Readonly<Record<string, { file: string }>> = metadata.sprites;
const frames: Readonly<Record<string, number>> = { down: 0, up: 1, left: 2, right: 3 };

/** Trainers share their interaction coordinates; talking does not start a battle. */
export function RouteTrainers({ zoneId, position }: { zoneId: string; position: (x: number, y: number) => CSSProperties }) {
  return trainersIn(zoneId).map(npc => <span key={`${npc.x}-${npc.y}`} className="safari-route-trainer" aria-hidden="true"
    data-x={npc.x} data-y={npc.y} data-kind={npc.kind} style={{ ...position(npc.x, npc.y), zIndex: npc.y + 2,
      backgroundImage: `url('${import.meta.env.BASE_URL}safari/${sprites[npc.kind].file}')`,
      backgroundPosition: framePosition(frames[npc.facing], { columns: 4, rows: 1 }) }} />);
}
