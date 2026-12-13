import { test, expect } from '@playwright/test';
import { adventureChapter, adventureObjective, adventureCatchAssignment, canStartTask, fieldUnlocked } from '../../src/features/safari/adventure';
import { adventureRoute } from '../../src/features/safari/adventure-route';
import { createSafariSession, changeSafariRegion, restoreSafariSession, walkSafari } from '../../src/features/safari/model';
import { ADVENTURE_TASKS } from '../../src/shared/pokemon/activity';
import type { AdventureProgress } from '../../src/features/safari/adventure';

const progress: AdventureProgress = { version: 1, active: true, openingStory: 1, rivalWon: true, starterId: 1, completed: ['oak', 'viridian', 'forest', 'pewter', 'moon', 'cerulean'] };
test('Sinnoh exploration has no borrowed chapter and preserves the saved journey on return', () => {
  const kanto = { ...createSafariSession('cerulean-city'), adventure: progress, bag: { repelSteps: 250, charmEnabled: false } };
  const sinnoh = changeSafariRegion(kanto, 'sinnoh');
  expect(sinnoh.zoneId).toBe('twinleaf-town');
  expect(sinnoh.adventure).toEqual(progress);
  expect(adventureChapter(sinnoh)).toBeUndefined();
  expect(adventureObjective(sinnoh)).toContain('Explore Sinnoh');
  expect(adventureObjective(sinnoh)).not.toContain('Bill');
  expect(adventureRoute(sinnoh)).toBeUndefined();
  expect(ADVENTURE_TASKS.some(task => canStartTask(sinnoh, task))).toBe(false);
  expect(adventureCatchAssignment(sinnoh)).toBe('field-notes');
  expect(fieldUnlocked(sinnoh, 'surf')).toBe(true);
  const walked = walkSafari(sinnoh, 'up', 1, 0, 'sinnoh-step');
  const restored = restoreSafariSession(JSON.parse(JSON.stringify(walked)))!;
  const returned = changeSafariRegion(restored, 'kanto');
  expect(returned.zoneId).toBe(kanto.zoneId);
  expect(returned.position).toEqual(kanto.position);
  expect(returned.adventure).toEqual(progress);
  expect(adventureObjective(returned)).toContain('Bill');
  const resumed = changeSafariRegion(returned, 'sinnoh');
  expect(resumed.position).toEqual(walked.position);
  expect(resumed.adventure).toEqual(progress);
});

test('the rival quest acknowledges Route 1 arrival and advances after victory', () => {
  const s = { ...createSafariSession(), adventure: { ...progress, completed: ['oak'] as ['oak'], rivalWon: false } };
  expect(adventureObjective(s)).toContain('Head north from Pallet Town');
  expect(adventureObjective({ ...s, zoneId: 'route-1' })).toContain('Battle your rival on Route 1');
  expect(adventureObjective({ ...s, zoneId: 'route-1', adventure: { ...s.adventure, rivalWon: true } })).toContain('Viridian City');
});
