import { regionalCap, regionalRules, type RegionalSettings } from "../../shared/pokemon/battle-regions";
import { rematch } from "../../shared/pokemon/johto-battles";
import { localStages } from "../../shared/pokemon/trainer-rosters";
import { legacyEncounterLevel } from "../../shared/pokemon/encounter-level";
import type { TrainerStage } from "../../shared/pokemon/trainer-victory";
import { adventureTaskFor, canStartOpeningBattle, openingStory, pendingStoryBattle } from "./adventure";
import { regionFor } from "./regions";
import type { SafariSession } from "./types";

// Only this adapter reads map/story state. The combat engine consumes a snapshot.
export function regionalBattles(s: SafariSession, settings: RegionalSettings = {}) {
  const region = regionFor(s.zoneId)?.id;
  const progress = s.adventure;
  const starters = { kanto:progress?.starterId, johto:progress?.johtoStarterId, hoenn:progress?.hoennStarterId, sinnoh:undefined };
  const starterId = region ? starters[region] : undefined;
  const enabled = !!region && !s.park && !!progress?.active && (region !== "kanto" || openingStory(s))
    && (!regionalRules[region].starters.length || starterId !== undefined);
  const encounter = s.encounter;
  const wild: TrainerStage | undefined = enabled && encounter?.outcome === "active" && (!adventureTaskFor(encounter.assignmentId) || region === "johto" && ["adventure-johto-rage","adventure-johto-sudowoodo"].includes(encounter.assignmentId))
    && encounter.assignmentId !== "tracking" ? `wild:${encounter.pokemonId}` : undefined;
  const opponent = wild && encounter ? {level:encounter.level ?? legacyEncounterLevel(encounter.id), shiny:encounter.shiny} : undefined;
  const cap = region && settings.levelSync?.[region] !== false ? regionalCap(region, progress?.completed ?? [], opponent?.level) : undefined;
  const story: TrainerStage | undefined = !enabled ? undefined
    : canStartOpeningBattle(s,"rival") && !progress?.rivalWon ? "rival"
    : canStartOpeningBattle(s,"brock") ? "brock" : pendingStoryBattle(s);
  const trainers = enabled && (region !== "kanto" || progress?.rivalWon) && !encounter ? localStages(s.zoneId) : [];
  const postgame = enabled && !encounter && region === "johto" && s.zoneId === "new-bark-town" && progress?.completed.includes("johto-champion");
  return {region,starterId,cap,story:postgame ? rematch : story,trainers:trainers.filter(id => id !== rematch),wild,opponent};
}
