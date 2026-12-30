import type { PlayStyle } from "../features/safari/types";
import type { useSafari } from "./use-safari";
import type { useTrainerBattle } from "./use-trainer-battle";
import type { DbReply } from "./database/protocol";

export type GameQueryRunner = <T extends DbReply>(sql: string, work: () => Promise<T>) => Promise<T>;

export type ExpeditionController = ReturnType<typeof useSafari> & { areaMusic?: string; regionName?: string };
export interface GameRuntime {
  adventure: ExpeditionController;
  park: ExpeditionController;
  trainerBattle: ReturnType<typeof useTrainerBattle>;
  battleStage: import("../shared/pokemon/trainer-victory").TrainerStage | undefined;
  setPlayStyle: (style: PlayStyle) => void;
}

/** One channel per mounted application. SQL edits do not rerender game hooks. */
export function createGameChannel() {
  let snapshot: GameRuntime | null = null;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    publish: (next: GameRuntime) => { snapshot = next; for (const listener of listeners) listener(); },
  };
}
export type GameChannel = ReturnType<typeof createGameChannel>;
