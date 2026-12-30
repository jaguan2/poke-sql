import { useEffect, useRef } from "react";
import { playEffect, useSounds } from "../../shared/sound";
import type { SafariPhase } from "./types";

export function SafariSounds({ phase }: { phase: SafariPhase }) {
  const { enabled, toggle, output } = useSounds();
  const previous = useRef(phase);
  const stop = useRef<() => void>();
  useEffect(() => () => stop.current?.(), []);
  useEffect(() => {
    const changed = previous.current !== phase;
    previous.current = phase;
    if (!output) stop.current?.();
    if (!changed || (phase !== "entering" && phase !== "caught")) return;
    stop.current?.();
    stop.current = playEffect(phase === "entering" ? "encounter" : "caught", output);
  }, [output, phase]);

  return <button type="button" className="btn" aria-pressed={enabled} onClick={() => toggle(!enabled)}>Sound effects</button>;
}
