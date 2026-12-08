import { test, expect } from '@playwright/test';
import { routeExits } from '../../src/features/safari/route-exits';
import { zoneById } from '../../src/features/safari/zones';

test('native multi-tile crossings become one numbered marker per continuous exit', () => {
  expect(routeExits(zoneById('route-1')).map(exit => [exit.to, exit.side, exit.symbol])).toEqual([
    ['viridian-city', 'north', '↑'], ['pallet-town', 'south', '↓'],
  ]);
  expect(routeExits(zoneById('route-103')).map(exit => [exit.to, exit.side])).toEqual([
    ['oldale-town', 'south'], ['route-110', 'east'],
  ]);
  expect(routeExits(zoneById('route-29')).map(exit => [exit.to, exit.side])).toEqual([
    ['cherrygrove-city', 'west'], ['new-bark-town', 'east'], ['route-29-route-46-gate', 'entrance'],
  ]);
  expect(routeExits(zoneById('forest-south-gate')).map(exit => [exit.to, exit.side])).toEqual([
    ['route-2', 'entrance'], ['viridian-forest', 'entrance'],
  ]);
});
