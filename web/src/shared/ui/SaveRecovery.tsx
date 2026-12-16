import { useState } from "react";
import type { SaveProblem } from "../storage/save-recovery";

export function SaveRecovery({ problem, name, onStartNew }: { problem: SaveProblem; name: string; onStartNew: () => boolean }) {
  const [failed, setFailed] = useState(false);
  const download = () => {
    if (problem.raw === null) return;
    const url = URL.createObjectURL(new Blob([problem.raw], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url; link.download = `pokesql-${name.toLowerCase().replace(/ /g, "-")}-recovery.json`;
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <section className="notice" aria-label={`${name} recovery`}>
    <h2>{name} save needs attention</h2>
    <p>{problem.status === "unsupported" ? "This save was made by a newer version. Open it with that version to continue."
      : problem.status === "unavailable" ? "Device storage is unavailable. Restore access and retry to load your progress."
      : "This save could not be read. Your original data has been kept."}</p>
    <button className="btn" onClick={() => location.reload()}>Retry saved data</button>{" "}
    {problem.raw !== null && <><button className="btn" onClick={download}>Download original save</button>{" "}
      <button className="btn" onClick={() => setFailed(!onStartNew())}>Back up and start new expedition</button></>}
    {failed && <p role="alert">The save could not be replaced safely. Your original is unchanged. Download it and retry after checking device storage.</p>}
  </section>;
}
