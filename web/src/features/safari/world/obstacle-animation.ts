import { samePoint, type PlacedObstacle } from "../obstacles";
import type { Position } from "../zones";

export interface ObstacleVisual extends PlacedObstacle { frame: number; opacity: number }
/** View-owned animation history; saved edits remain settled positions/removals. */
export class ObstacleAnimation {
  private map = "";
  private previous = new Map<string, PlacedObstacle>();
  private effects = new Map<string, { start: number; from?: Position }>();
  update(map: string, objects: readonly PlacedObstacle[], time: number, reduced: boolean): ObstacleVisual[] {
    if (map !== this.map) { this.map = map; this.previous.clear(); this.effects.clear(); }
    const result: ObstacleVisual[] = [];
    for (const object of objects) {
      const old = this.previous.get(object.id);
      if (old && (!old.removed && object.removed || !samePoint(old, object))) this.effects.set(object.id, { start: time, from: object.removed ? undefined : old });
      this.previous.set(object.id, object);
      const effect = this.effects.get(object.id), progress = reduced || !effect ? 1 : Math.min(1, (time - effect.start) / .32);
      if (progress === 1) this.effects.delete(object.id);
      if (object.removed && progress === 1) continue;
      const position = effect?.from ? { x: effect.from.x + (object.x - effect.from.x) * progress, y: effect.from.y + (object.y - effect.from.y) * progress } : object;
      result.push({ ...object, x: position.x, y: position.y, frame: object.removed ? Math.min(3, Math.floor(progress * 4)) : 0, opacity: object.removed ? 1 - progress : 1 });
    }
    return result;
  }
}
