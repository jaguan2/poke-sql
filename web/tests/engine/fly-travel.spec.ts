import { test, expect } from '@playwright/test';
import { isFlyDestination, planFlight } from '../../src/features/safari/fly-travel';
import { createSafariSession, changeSafariZone } from '../../src/features/safari/model';
import { createBag, itemQuantity, useBagItem } from '../../src/features/safari/bag-model';
import { zoneById } from '../../src/features/safari/zones';
import type { SafariSession } from '../../src/features/safari/types';

test('the Eon Flute is reusable from the start and never changes active Bag effects', () => {
  const bag = { ...createBag(), repelSteps: 95, charmEnabled: true };
  expect(itemQuantity(0, 'eon-flute')).toBe(1);
  expect(useBagItem(bag, 0, 'eon-flute')).toBe(bag);
});

test('flight selection previews unvisited outdoor arrivals without mutating the origin save', () => {
  const session = createSafariSession('pallet-town'), before = structuredClone(session);
  const plan = planFlight(session, { zone: 'viridian-city' }, 'latias');
  expect(plan).toMatchObject({ from: 'pallet-town', to: 'viridian-city', mount: 'latias', position: zoneById('viridian-city').start });
  expect(session).toEqual(before);
  expect(planFlight(session, { zone: session.zoneId }, 'latios')).toBeNull();
});

test('region flight preserves the existing saved bookmark arrival and includes authored regions', () => {
  const session = { ...createSafariSession('pallet-town'), regionPositions: { hoenn: { zoneId: 'littleroot-town' as const,
    position: { x: 9, y: 8 }, direction: 'left' as const, layoutRevision: zoneById('littleroot-town').layoutRevision } } };
  expect(planFlight(session, { region: 'hoenn' }, 'latios')).toMatchObject({ region: 'hoenn', to: 'littleroot-town', position: { x: 9, y: 8 } });
  expect(isFlyDestination('twinleaf-town')).toBe(true);
  expect(isFlyDestination('forest')).toBe(true);
  expect(isFlyDestination('cave')).toBe(false);
});

test('flight cannot start during an encounter; arriving advances generation without spending steps or Bag effects', () => {
  const session = { ...createSafariSession('pallet-town'), bag: { ...createBag(), repelSteps: 95 }, steps: 20,
    exploration: { enabled: true, mapId: 'pallet-town' as const, x: 6, y: 8, direction: 'up' as const, mode: 'walking' as const, autoSurf: false, generation: 7 } };
  const blocked: SafariSession = { ...session, encounter: { id: 'active', pokemonId: 16, assignmentId: 'tracking', attempts: 0, fleeAfter: null, outcome: 'active' } };
  expect(planFlight(blocked, { zone: 'viridian-city' }, 'latios')).toBeNull();
  const arrival = changeSafariZone(session, 'viridian-city');
  expect(arrival.exploration).toMatchObject({ generation: 8, mode: 'walking' });
  expect(arrival.bag).toEqual(session.bag); expect(arrival.steps).toBe(20);
  expect(arrival.draft).toBe(session.draft);
});
