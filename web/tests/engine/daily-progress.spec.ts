import { test, expect } from '@playwright/test';
import { dailyProgressForDates } from '../../src/features/mystery/progress';
import { completedDailyDates } from '../../src/app/capture-rewards';
import { createCollection, deposit } from '../../src/features/pc/model';
import type { CaptureReceipt } from '../../src/features/pc/types';

for (const scenario of [
  { name: 'new trainer', dates: [], today: '2026-12-01', expected: { current: 0, best: 0, total: 0, completedToday: false } },
  { name: 'deduplicated wins across a month boundary', dates: ['2026-12-01','2026-11-29','2026-11-30','2026-12-01'], today: '2026-12-01', expected: { current: 3, best: 3, total: 3, completedToday: true } },
  { name: 'yesterday keeps the streak active until today is missed', dates: ['2026-11-29','2026-11-30'], today: '2026-12-01', expected: { current: 2, best: 2, total: 2, completedToday: false } },
  { name: 'missing a day keeps best and total', dates: ['2026-11-29','2026-11-30'], today: '2026-12-02', expected: { current: 0, best: 2, total: 2, completedToday: false } },
  { name: 'a new run after a gap', dates: ['2026-11-28','2026-11-30','2026-12-01'], today: '2026-12-01', expected: { current: 2, best: 2, total: 3, completedToday: true } },
  { name: 'leap day is consecutive', dates: ['2024-02-28','2024-02-29','2024-03-01'], today: '2024-03-01', expected: { current: 3, best: 3, total: 3, completedToday: true } },
  { name: 'year rollover is consecutive', dates: ['2026-12-31','2027-01-01'], today: '2027-01-01', expected: { current: 2, best: 2, total: 2, completedToday: true } },
  { name: 'invalid and future dates give no credit', dates: ['bad','2026-02-30','2026-12-02','2026-12-01'], today: '2026-12-01', expected: { current: 1, best: 1, total: 1, completedToday: true } },
  { name: 'late recorded wins fill their original puzzle date', dates: ['2026-11-29','2026-12-01','2026-11-30'], today: '2026-12-01', expected: { current: 3, best: 3, total: 3, completedToday: true } },
]) test(scenario.name, () => expect(dailyProgressForDates(scenario.dates, scenario.today)).toEqual(scenario.expected));

test('committed daily rewards and legacy markers count once; other capture sources do not count', () => {
  const receipt = (id: string, source: CaptureReceipt['source']): CaptureReceipt => ({ id, source, sources: source === 'legacy' ? ['daily'] : [source],
    pokemon: { id: 25, name: 'Pikachu', type1: 'electric', type2: null, generationId: 1, heightM: .4, weightKg: 6 },
    level: 5, ball: 'poke-ball', caughtAt: '2026-12-01T12:00:00.000Z', firstRecordedAt: '2026-12-01T12:00:00.000Z', location: null, attempts: 2, sql: null });
  const collection = deposit(createCollection(), [receipt('daily:1:2026-11-30','daily'),receipt('daily:2:2026-11-30','daily'),receipt('random:round','random'),receipt('safari:walk','safari'),receipt('legacy:25','legacy'),receipt('daily:1:2026-12-01','random')]);
  collection.legacyRewardIds = ['daily:1:2026-11-29','daily:1:2026-11-30','random:old'];
  expect(dailyProgressForDates(completedDailyDates(collection), '2026-12-01')).toEqual({ current: 2, best: 2, total: 2, completedToday: false });
});


test('a thirty-day best survives a gap and a new streak', () => {
  const dates = Array.from({ length: 30 }, (_, index) => `2026-11-${String(index + 1).padStart(2,'0')}`);
  expect(dailyProgressForDates([...dates,'2026-12-03'], '2026-12-03')).toEqual({ current: 1, best: 30, total: 31, completedToday: true });
});
