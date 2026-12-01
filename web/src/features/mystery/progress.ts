import { utcDayNumber } from "./daily";

export const STREAK_MILESTONES = [3, 7, 14, 30] as const;
export interface DailyProgress { current: number; best: number; total: number; completedToday: boolean }

/** Puzzle dates, not attempts or capture timestamps, determine daily credit. */
export function dailyProgressForDates(dates: readonly string[], today: string): DailyProgress {
  const now = utcDayNumber(today);
  const days = [...new Set(dates.flatMap(date => {
    try { const day = utcDayNumber(date); return day <= now ? [day] : []; }
    catch { return []; }
  }))].sort((a, b) => a - b);
  let run = 0, best = 0, previous = -Infinity;
  for (const day of days) {
    run = day === previous + 1 ? run + 1 : 1;
    best = Math.max(best, run); previous = day;
  }
  return { current: previous >= now - 1 ? run : 0, best, total: days.length, completedToday: previous === now };
}
