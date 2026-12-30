import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useSafari } from "./use-safari";
import { useTrainerBattle } from "./use-trainer-battle";
import { collectionAdventureProgress, safariCaptureReceipt } from "./safari-rewards";
import { pendingStoryBattle, canStartOpeningBattle, isAdventureAssignment } from "../features/safari/adventure";
import { currentLevel, currentPokemon } from "../features/pc/progression";
import type { useCollection } from "../features/pc/use-collection";
import type { SafariFleeLimit } from "../features/safari/types";
import type { GameChannel, ExpeditionController, GameQueryRunner } from "./game-channel";
import { checkSafari, queryTrainerBattle } from "./database/client";
import { areaMusicAt } from "../features/music/catalog";
import { regionFor } from "../features/safari/regions";
import { zoneById } from "../features/safari/zones";

export interface GameControllerProps {
  channel: GameChannel;
  collection: ReturnType<typeof useCollection>["collection"];
  award: ReturnType<typeof useCollection>["award"];
  command: ReturnType<typeof useCollection>["command"];
  committedCapture: ReturnType<typeof useCollection>["committedCapture"];
  runQuery: GameQueryRunner;
  fleeAfter: SafariFleeLimit; issuedAt: string; today: string; busy: boolean; collectionReady: boolean;
  skipIntroductions: boolean; skipCaptures: boolean; ballTheme: string;
}

function GameControllers({ channel, collection, award, command, committedCapture, runQuery, fleeAfter, issuedAt, today, busy, collectionReady, skipIntroductions, skipCaptures, ballTheme }: GameControllerProps) {
  const [initialized, setInitialized] = useState(false);
  const check = useCallback<Parameters<typeof useSafari>[0]>((sql, pokemonId, assignmentId, context, mode) => runQuery(sql, async () => {
    const reply = await checkSafari(sql, pokemonId, assignmentId, mode);
    if (mode !== "catch" || reply.error || !reply.passed || reply.safariPokemon?.id !== pokemonId) return reply;
    const at = new Date().toISOString();
    const awarded = await award(safariCaptureReceipt(reply.safariPokemon, context, ballTheme, sql, at, collection));
    if (!awarded && context.assignmentId && isAdventureAssignment(context.assignmentId)) throw new Error("Your catch is waiting for a PC save. Use Retry PC save; your SQL does not need to run again.");
    if (awarded && committedCapture(`safari:${context.id}`)?.pokemon.id !== pokemonId) throw new Error("This adventure reward was already claimed in another tab. Return to the route to continue with your saved partner.");
    return { ...reply, caughtAt: at, assisted: committedCapture(`safari:${context.id}`)?.assisted === true };
  }), [runQuery, award, committedCapture, collection, ballTheme]);
  const runBattle = useCallback<Parameters<typeof useTrainerBattle>[0]["run"]>((sql, battle) => runQuery(sql, () => queryTrainerBattle(sql, battle)), [runQuery]);
  const adventure = useSafari(check, fleeAfter, issuedAt, { skipIntroductions, skipCaptures });
  const park = useSafari(check, null, issuedAt, { storageKey: "park", parkDay: today, parkPaused: busy, skipIntroductions, skipCaptures });
  const party = useMemo(() => (collection?.partyIds ?? []).flatMap(id => {
    const p = collection!.captures.find(c => c.id === id);
    return p ? [{ id, pokemonId: currentPokemon(p).id, level: currentLevel(p) ?? 5, shiny: p.shiny === true, ivs: p.ivs, moves: p.battleMoves }] : [];
  }), [collection]);
  const ownedIds = useMemo(() => collection?.captures.map(p => p.id), [collection]);
  const awardVictory = useCallback<Parameters<typeof useTrainerBattle>[0]["award"]>(victory => command({ type: "trainer-victory", victory }), [command]);
  const trainerBattle = useTrainerBattle({ session: adventure.session, party, ownedIds,
    victories: collection?.trainerVictories ?? [], run: runBattle, award: awardVictory });
  const battleStage = canStartOpeningBattle(adventure.session, "rival") && !adventure.session.adventure?.rivalWon ? "rival"
    : canStartOpeningBattle(adventure.session, "brock") ? "brock" : pendingStoryBattle(adventure.session);
  useEffect(() => {
    if (adventure.recovery || park.recovery) return;
    if ((park.session.playStyle ?? "hybrid") !== (adventure.session.playStyle ?? "hybrid")) park.actions.setPlayStyle(adventure.session.playStyle ?? "hybrid");
  }, [adventure.recovery, park.recovery, adventure.session.playStyle, park.session.playStyle]);
  const syncProgress = adventure.actions.syncProgress;
  useEffect(() => { if (collection) syncProgress(collectionAdventureProgress(collection)); }, [collection, adventure.session.adventure?.active, syncProgress]);
  useEffect(() => {
    if (!collection || busy) return;
    for (const game of [adventure, park]) {
      const encounter = game.session.encounter;
      const capture = encounter?.outcome === "active" ? collection.captures.find(item => item.id === `safari:${encounter.id}` && item.source === "safari") : undefined;
      if (capture?.caughtAt && encounter && (encounter.fleeAfter === null || capture.attempts <= encounter.fleeAfter)) game.actions.restoreCatch({
        encounterId: encounter.id, pokemon: capture.pokemon, attempts: capture.attempts, caughtAt: capture.caughtAt, assisted: capture.assisted,
      }, capture.shiny === true);
    }
  }, [collection, busy, adventure.session.encounter, park.session.encounter]);
  // Reconciliation effects above run before exposing the first playable view.
  // A PC error still allows exploration and its existing pending-save recovery.
  useEffect(() => { if (collectionReady) setInitialized(true); }, [collectionReady]);
  const withMusic = (controller: ReturnType<typeof useSafari>): ExpeditionController => ({ ...controller,
    areaMusic: areaMusicAt(zoneById(controller.session.zoneId).music, controller.session.exploration?.enabled ? controller.session.exploration.x : controller.session.position.x),
    regionName: regionFor(controller.session.zoneId)?.name,
  });
  useLayoutEffect(() => {
    if (!initialized) return;
    channel.publish({ adventure: withMusic(adventure), park: withMusic(park), trainerBattle, battleStage,
      setPlayStyle: style => { adventure.actions.setPlayStyle(style); park.actions.setPlayStyle(style); } });
  });
  return null;
}

export default memo(GameControllers);
