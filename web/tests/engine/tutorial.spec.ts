import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { createAdventureSession, recordSafariReply, restoreSafariSession, saveExploration, startAdventureTask, walkSafari } from '../../src/features/safari/model';
import { skipTutorial, startTutorialWalk } from '../../src/features/safari/tutorial';
import { canStartTask, adventureAssignment, adventureObjective } from '../../src/features/safari/adventure';
import { checkSafariQuery } from '../../src/features/safari/assignments';
import { routePath } from '../fixtures/safari';

test('the default adventure tutorial advances through real movement without granting a reward', () => {
  let session = createAdventureSession();
  expect(session.adventure?.active).toBe(true);
  expect(canStartTask(session, 'oak')).toBe(false);
  expect(startAdventureTask(session, 'oak', 1)).toBe(session);
  session = startTutorialWalk(session);
  expect(session.tutorial?.step).toBe('movement');
  const path = routePath('pallet-town', session.position, { x: 12, y: 0 });
  for (const [index, direction] of path.slice(0, 3).entries()) {
    session = walkSafari(session, direction, 1, 0, `walk-${index}`);
    expect(session.steps).toBe(index + 1);
  }
  expect(session.tutorial?.step).toBe('partner');
  expect(session.catches).toBe(0); expect(session.lastCatch).toBeNull();
  expect(canStartTask(session, 'oak')).toBe(true);
  expect(restoreSafariSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
});

test('Smooth walking can complete practice, and skipping only dismisses tips', () => {
  const initial = startTutorialWalk(createAdventureSession());
  const snapshot = { enabled: true, mapId: 'pallet-town', x: initial.position.x, y: initial.position.y, mode: 'walking' as const, direction: 'up' as const, autoSurf: false };
  const moved = saveExploration(initial, snapshot, 3);
  expect(moved.tutorial?.step).toBe('partner');
  const skipped = skipTutorial(createAdventureSession());
  expect(skipped.tutorial?.step).toBe('complete');
  expect(skipped.adventure?.completed).toEqual([]);
  expect(skipped.catches).toBe(0);
  expect(startAdventureTask(skipped, 'oak', 7).encounter?.outcome).toBe('active');
});

test('the guided starter preserves its draft, errors do not finish the tutorial, and only correct SQL finishes it', async () => {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  try {
    let session = { ...createAdventureSession(), tutorial: { version: 1 as const, step: 'partner' as const, walkStart: 0 } };
    let encounter = startAdventureTask(session, 'oak', 1);
    expect(encounter.tutorial?.step).toBe('sql');
    expect(adventureObjective({ ...encounter, encounter: null })).toContain('Choose Bulbasaur');
    encounter = { ...encounter, draft: '-- unfinished first query' };
    expect(restoreSafariSession(JSON.parse(JSON.stringify(encounter)))).toEqual(encounter);
    const wrong = checkSafariQuery(db, 'SELECT 1', 1, 'adventure-oak');
    encounter = recordSafariReply(encounter, encounter.encounter!.id, wrong, '2026-12-03T12:00:00.000Z');
    expect(encounter.tutorial?.step).toBe('sql'); expect(encounter.catches).toBe(0);
    const correct = checkSafariQuery(db, adventureAssignment('adventure-oak', { id: 1, name: 'Bulbasaur' }).sql, 1, 'adventure-oak');
    encounter = recordSafariReply(encounter, encounter.encounter!.id, correct, '2026-12-03T12:00:00.000Z');
    expect(encounter.tutorial?.step).toBe('complete'); expect(encounter.catches).toBe(1);
    expect(restoreSafariSession(JSON.parse(JSON.stringify(encounter)))).toEqual(encounter);
    expect(recordSafariReply(encounter, encounter.encounter!.id, correct, '2026-12-03T12:00:00.000Z')).toBe(encounter);
  } finally { db.close(); }
});

test('damaged tutorial metadata is backed up without discarding the expedition or draft', () => {
  const saved = { ...createAdventureSession(), draft: '-- keep me', tutorial: { version: 50, step: 'future' } };
  expect(restoreSafariSession(saved)).toMatchObject({ draft: '-- keep me', tutorialBackup: saved.tutorial, adventure: { active: true } });
});
