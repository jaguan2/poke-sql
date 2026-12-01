import { STREAK_MILESTONES } from "./progress";
import type { DailyProgress as Progress } from "./progress";

export function DailyProgress({ progress }: { progress: Progress }) {
  const next = STREAK_MILESTONES.find(days => days > progress.best);
  return <section className="daily-progress" aria-label="Daily progress">
    <h3>Daily progress</h3>
    <dl className="daily-progress-stats">
      <div><dt>Current streak</dt><dd>{progress.current} {progress.current === 1 ? "day" : "days"}</dd></div>
      <div><dt>Best streak</dt><dd>{progress.best} {progress.best === 1 ? "day" : "days"}</dd></div>
      <div><dt>Daily wins</dt><dd>{progress.total}</dd></div>
    </dl>
    <ul className="daily-milestones" aria-label="Streak milestones">{STREAK_MILESTONES.map(days => {
      const earned = progress.best >= days;
      return <li key={days} data-earned={earned} aria-label={`${days}-day streak: ${earned ? "earned" : "locked"}`}>
        <img src={`${import.meta.env.BASE_URL}sprites/items/poke-ball.png`} width={20} height={20} alt="" />
        <span>{days} days<small>{earned ? "Earned" : "Locked"}</small></span>
      </li>;
    })}</ul>
    <p role="status">{progress.completedToday ? "Today's challenge complete." : progress.current ? "Complete today's challenge to continue your streak." : "Complete today's challenge to start a streak."}
      {next ? ` Next milestone: ${next} consecutive daily challenges.` : " All streak milestones earned."}</p>
  </section>;
}
