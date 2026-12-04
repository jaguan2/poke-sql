import type { SafariSession } from '../../src/features/safari/types';
import { applyObstacleCommand } from '../../src/features/safari/obstacle-model';
import { obstacleMap, placedObstacles, type ObstacleEdit } from '../../src/features/safari/obstacles';
import { regionTravel, type regionPortals } from '../../src/features/safari/regions';
import { movePosition, zoneById, type Direction, type Position } from '../../src/features/safari/zones';
import { isWater, surfSurface } from '../../src/features/safari/classic-surf';

/** Test-only Sokoban search. Every push is validated by the real domain action;
 * execution still clears/pushes each object through that action, never a save edit. */
export function fieldPath(session: SafariSession, exit: ReturnType<typeof regionPortals>[number]): Direction[] {
  const map = obstacleMap(session.zoneId)!, zone = zoneById(session.zoneId), surface = surfSurface(zone);
  const strength = map.obstacles.filter(o => o.kind === 'strength');
  const saved = session.fieldObstacles?.maps[session.zoneId];
  const edit: ObstacleEdit = { revision: map.revision, removed: [...(saved?.removed ?? [])], boulders: { ...saved?.boulders } };
  const token = (at: Position, state: ObstacleEdit) => `${at.x},${at.y}:${strength.map(o => { const p = state.boulders[o.id] ?? o; return `${p.x},${p.y}`; }).join(';')}:${state.removed.slice().sort().join(',')}`;
  const root = token(session.position, edit);
  const queue = [{ at: session.position, edit, key: root }];
  const seen = new Map<string, { from: string; direction: Direction }>(); seen.set(root, { from: '', direction: 'up' });
  for (let i = 0; i < queue.length; i++) {
    if (queue.length > 250000) throw new Error(`Field search exhausted in ${session.zoneId}`);
    const point = queue[i];
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const portal = regionTravel(zone.id, point.at, direction);
      if (portal) {
        if (portal.to !== exit.to || portal.x !== exit.x || portal.y !== exit.y) continue;
        const path: Direction[] = [direction];
        for (let key = point.key; key !== root;) { const parent = seen.get(key)!; path.push(parent.direction); key = parent.from; }
        return path.reverse();
      }
      let nextEdit = point.edit;
      const at = movePosition(surface, point.at, direction);
      if (at.x === point.at.x && at.y === point.at.y) continue;
      const fields = { version: 1 as const, maps: { [zone.id]: point.edit } };
      const object = placedObstacles(zone.id, fields).find(o => !o.removed && o.x === at.x && o.y === at.y);
      if (object) {
        const candidate = { ...session, position: point.at, direction, fieldMode: isWater(zone, point.at) ? 'surfing' as const : undefined, fieldObstacles: fields };
        const reply = applyObstacleCommand(candidate, { type: object.kind === 'strength' ? 'push' : 'clear', mapId: zone.id, id: object.id, at, direction });
        if (reply.session === candidate) continue;
        nextEdit = reply.session.fieldObstacles!.maps[zone.id];
      }
      const key = token(at, nextEdit);
      if (seen.has(key)) continue;
      seen.set(key, { from: point.key, direction }); queue.push({ at, edit: nextEdit, key });
    }
  }
  throw new Error(`No field route to ${exit.to} in ${zone.id}`);
}
