import { test, expect } from '@playwright/test';
import { rustlingPatch } from '../../src/features/safari/map-navigation';
import { zoneById } from '../../src/features/safari/zones';

test('hotspots respect one-way ledges, replaced layouts and caller-owned result coordinates', () => {
  const zone = { ...zoneById('route-1'), map: ['#####','#g#.#','#.>.#','#####'], start: { x: 1, y: 2 }, rustle: { x: 1, y: 1 } };
  expect(rustlingPatch(zone, 0, { x: 1, y: 2 })).toEqual({ x: 1, y: 1 });
  expect(rustlingPatch(zone, 0, { x: 3, y: 2 })).toBeNull();
  const patch = rustlingPatch(zone, 0, { x: 1, y: 2 })!;
  patch.x = 99;
  expect(rustlingPatch(zone, 0, { x: 1, y: 2 })).toEqual({ x: 1, y: 1 });
  zone.map = ['#####','#g#g#','#.>.#','#####'];
  expect(rustlingPatch(zone, 0, { x: 3, y: 2 })).toEqual({ x: 3, y: 1 });
});
