import { regionPortals } from "./regions";
import type { SafariZoneDefinition } from "./zones";

/** A native multi-tile doorway or edge crossing gets one readable map marker. */
export function routeExits(zone: SafariZoneDefinition) {
  const remaining = [...regionPortals(zone.id)], groups: typeof remaining[] = [];
  while (remaining.length) {
    const group = [remaining.shift()!];
    for (const portal of group) for (let i = remaining.length - 1; i >= 0; i--) {
      const next = remaining[i];
      if (next.to === portal.to && Math.abs(next.x - portal.x) + Math.abs(next.y - portal.y) <= 1) group.push(...remaining.splice(i, 1));
    }
    groups.push(group);
  }
  return groups.map(group => {
    const portal = group[Math.floor(group.length / 2)];
    const width = zone.map[0].length, height = zone.map.length;
    const side = portal.y < 0 ? "north" : portal.y >= height ? "south" : portal.x < 0 ? "west" : portal.x >= width ? "east" : "entrance";
    const symbol = { north: "↑", south: "↓", west: "←", east: "→", entrance: "◇" }[side];
    return { ...portal, portals: group, side, symbol, x: Math.max(0, Math.min(portal.x, width - 1)), y: Math.max(0, Math.min(portal.y, height - 1)) };
  });
}
