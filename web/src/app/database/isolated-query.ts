import type { SqlJsStatic } from "sql.js";
import { pickMysteryTarget, runMysteryQuery } from "../../features/mystery/model";
import { CHALLENGES } from "../../features/practice/challenges";
import { matchesResults } from "../../shared/sql/compare-results";
import { runStatements } from "../../shared/sql/engine";
import type { DbReply, DbRequest } from "./protocol";

type IsolatedRequest = Exclude<DbRequest, { action: "init" | "reset" | "run" }>;

/** Each game/research request owns a fresh original database, never a workspace
 * snapshot. Temporary projections must be built before enabling query_only. */
export async function runIsolatedQuery(SQL: SqlJsStatic, original: Uint8Array, request: IsolatedRequest): Promise<Omit<DbReply, "schema">> {
  const db = new SQL.Database(original);
  try {
    if (request.action === "collection-query") {
      const { addCollectionTable } = await import("../../features/pc/collection-sql");
      addCollectionTable(db, request.rows);
    }
    if (request.action === "battle-query") {
      const { queryBattleAction } = await import("../../features/battle/sql");
      return queryBattleAction(db, request.sql, request.battle);
    }
    if (request.action === "encounter-research" && request.expedition) {
      const { addParkSightings } = await import("../../features/safari/park-sightings");
      addParkSightings(db, request.expedition, request.date ?? "");
    }
    db.run("PRAGMA query_only = ON");
    switch (request.action) {
      case "collection-query":
      case "encounter-research": return { results: runStatements(db, request.sql, true) };
      case "safari-check": {
        if (request.mode === "preview") return { results: runStatements(db, request.sql, true) };
        const { checkSafariQuery } = await import("../../features/safari/assignments");
        return checkSafariQuery(db, request.sql, request.pokemonId, request.assignmentId);
      }
      case "mystery-start": return { mysteryTargetId: pickMysteryTarget(db, request.previousId) };
      case "mystery-query": return runMysteryQuery(db, request.sql, request.targetId);
      case "check": {
        const challenge = CHALLENGES.find(c => c.id === request.challengeId);
        if (!challenge) throw new Error("Unknown challenge.");
        const results = runStatements(db, request.sql, true);
        // Keep the reference independent of the submitted query's connection.
        const reference = new SQL.Database(original);
        try {
          const expected = runStatements(reference, challenge.solution);
          return { results, passed: matchesResults(results, expected, challenge.ordered) };
        } finally { reference.close(); }
      }
    }
  } finally { db.close(); }
}
