import { errorMessage } from "../shared/error-message";
import { MAX_SQL_LENGTH } from "../shared/sql/types";
import { useEffect, useRef, useState } from "react";
import { readLocal, writeLocal } from "../shared/storage/local";
import { trainerVictoryId, type TrainerStage, type TrainerVictory } from "../shared/pokemon/trainer-victory";
import { actionSql, createTrainerBattle, isTrainerBattle, maxHp, resolveBattleTurn, type BattlePartyMember, type TrainerBattle } from "../features/battle/model";
import { localStages } from "../shared/pokemon/kanto-battles";
import { legacyEncounterLevel } from "../shared/pokemon/encounter-level";
import { adventureTaskFor, openingStory, pendingStoryBattle, canStartOpeningBattle } from "../features/safari/adventure";
import type { SafariSession } from "../features/safari/types";
import type { DbReply } from "./database/protocol";
import type { QueryResult } from "../shared/sql/types";
/** Presentation saves are independent of practice/Safari databases. Victory and
* XP commit atomically in PC metadata; a saved won battle is its retry outbox. */
export function useTrainerBattle({ session, party, ownedIds, victories, run, award }: {
  session: SafariSession;
  party: BattlePartyMember[];
  ownedIds: string[] | undefined;
  victories: TrainerVictory[];
  run: (sql: string, battle: TrainerBattle) => Promise<DbReply>;
  award: (win: TrainerVictory) => Promise<boolean>;
}) {
  const [battle, setBattle] = useState<TrainerBattle | null>(() => readLocal("trainer-battle", null, (v): v is TrainerBattle | null => v === null || isTrainerBattle(v)));
  const latest = useRef(battle), working = useRef(false);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [results, setResults] = useState<QueryResult[]>([]), [busy, setBusy] = useState(false), [saveError, setSaveError] = useState(false);
  const trainers = openingStory(session) && session.adventure?.rivalWon && !session.encounter ? localStages(session.zoneId) : [];
  const beaten = new Set(victories.map(win => win.stage));
  const local = trainers.find(stage => !beaten.has(stage));
  const encounter = session.encounter;
  const wild: TrainerStage | undefined = openingStory(session) && session.adventure?.starterId && encounter?.outcome === "active"
    && !adventureTaskFor(encounter.assignmentId) && encounter.assignmentId !== "tracking" ? `wild:${encounter.pokemonId}` : undefined;
  const saved = !!battle && victories.some(win => win.id === trainerVictoryId(battle.stage));
  const put = (next: TrainerBattle | null) => {
    latest.current = next;
    setBattle(next);
    if (!writeLocal("trainer-battle", next))
      setSaveError(true);
  };
  useEffect(() => {
    const b = latest.current;
    if (!b || !ownedIds || working.current)
      return;
    if (b.party.some(p => !ownedIds.includes(p.id))) {
      writeLocal("trainer-battle-backup", b);
      put(null);
      setError("The saved battle's party could not be restored. Your owned Pokémon are unchanged.");
      return;
    }
    const win = victories.find(v => v.battleId === b.id);
    if (win && b.phase !== "won")
      put({ ...b, phase: "won", party: b.party.map(p => ({ ...p, hp: maxHp(p) })), opponents: b.opponents.map(p => ({ ...p, hp: 0 })), log: [...b.log, "Victory restored from its saved reward. Your party is healed."].slice(-16) });
  }, [ownedIds, victories]);
  const commit = async (b: TrainerBattle) => {
    const win: TrainerVictory = { id: trainerVictoryId(b.stage), battleId: b.id, stage: b.stage, partyIds: b.party.map(p => p.id), wonAt: new Date().toISOString() };
    if (!await award(win))
      setError("Your victory is waiting for a save. Retry reward save; your battle and SQL do not need to run again.");
  };
  const query = async (sql: string, assisted = false) => {
    const previous = latest.current;
    if (!previous || previous.phase !== "active" || working.current)
      return;
    working.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    if (assisted) {
      put({ ...previous, lastAssistedSql: sql });
    }
    try {
      const reply = await run(sql, previous);
      if (latest.current?.id !== previous.id || latest.current.turn !== previous.turn)
        return;
      setResults(reply.results ?? []);
      if (reply.error) {
        setError(reply.error);
        return;
      }
      if (!reply.battleAction) {
        setNotice("Research results. Return one action value to take your turn.");
        return;
      }
      const next = resolveBattleTurn({ ...previous, draft: latest.current.draft, ...(assisted ? { lastAssistedSql: sql } : {}) }, reply.battleAction);
      put(next); // Persist the won state before attempting its durable XP/badge commit.
      if (next.phase === "won")
        await commit(next);
    }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : "The battle query could not run. Your turn is unchanged.");
    }
    finally {
      working.current = false;
      setBusy(false);
    }
  };
  return { battle, local, wild, trainers, beaten, busy, error, notice, results, saveError, saved,
    actions: {
      start: (stage: TrainerStage) => {
        if (working.current || latest.current || (!trainers.some(t => t === stage && !beaten.has(t)) && stage !== wild && stage !== pendingStoryBattle(session) && !canStartOpeningBattle(session, stage)))
          return;
        try {
          put(createTrainerBattle(stage, session.adventure!.starterId!, party, crypto.randomUUID(),
            stage === wild && encounter ? { level: encounter.level ?? legacyEncounterLevel(encounter.id), shiny: encounter.shiny } : undefined));
          setError("");
          setNotice("");
          setResults([]);
        }
        catch (cause) {
          setError(errorMessage(cause, "The battle could not start. Try again."));
        }
      },
      edit: (draft: string) => {
        if (latest.current?.phase === "active" && !working.current && draft.length <= MAX_SQL_LENGTH)
          put({ ...latest.current, draft });
      },
      submit: () => {
        if (latest.current) void query(latest.current.draft);
      },
      action: (id: string, assisted: boolean) => {
        const sql = actionSql(id);
        if (assisted) void query(sql, true);
        else if (latest.current?.phase === "active" && !working.current)
          put({ ...latest.current, draft: sql });
      },
      close: () => {
        if (working.current || latest.current?.phase === "won" && !saved) return;
        put(null);
        setError("");
        setResults([]);
        setNotice("");
      },
      retry: async () => {
        if (!latest.current || latest.current.phase !== "won" || working.current) return;
        working.current = true;
        setBusy(true);
        setError("");
        try { await commit(latest.current); }
        catch (cause) { setError(cause instanceof Error ? cause.message : "The reward could not be saved. Retry reward save."); }
        finally { working.current = false; setBusy(false); }
      },
    },
  };
}
