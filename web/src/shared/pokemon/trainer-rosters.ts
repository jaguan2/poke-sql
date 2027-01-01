import { johtoLeaders, johtoLocals, silverStory, silverTeam, isSilverStage, rematch } from "./johto-battles";
import { kantoLocals, kantoStoryTeams, type Roster } from "./kanto-battles";
import type { BattleRegion } from "./battle-regions";
import type { AdventureTask } from "./activity";

// Story keys are globally unique Adventure tasks. Local slots follow map NPC order.
interface Catalog {
  story: Partial<Record<AdventureTask, Roster>>;
  locals: Record<string, Roster[]>;
  variants?: Partial<Record<AdventureTask, (starter: number) => Roster>>;
}
const catalogs = {
  kanto: {
    story:kantoStoryTeams, locals:kantoLocals,
    variants: {
      champion: (starter:number): Roster => starter === 1 ? kantoStoryTeams.champion
        : ["Champion Rival",61,18,65,112,...(starter === 4 ? [59,103,9] : [130,59,3])],
    },
  },
  johto: {story:{...silverStory,...johtoLeaders},locals:johtoLocals},
  hoenn: {story:{},locals:{}},
  sinnoh: {story:{},locals:{}},
} satisfies Record<BattleRegion,Catalog>;

type Catalogs = typeof catalogs;
export type StoryStage = { [R in BattleRegion]: keyof Catalogs[R]["story"] }[BattleRegion];
export type LocalStage = `local:${string}:${number}`;
export const storyTeams = {} as Record<StoryStage,Roster>;
export const localTeams = new Map<LocalStage,Roster>();
const locations = new Map<string,LocalStage[]>();
const regions = new Map<string,BattleRegion>();
export const isStoryStage = (key:string): key is StoryStage => Object.prototype.hasOwnProperty.call(storyTeams,key);
export const localStages = (zone:string) => locations.get(zone) ?? [];
export const trainerRegion = (stage:string) => regions.get(stage);

for (const region of Object.keys(catalogs) as BattleRegion[]) {
  const catalog: Catalog = catalogs[region];
  for (const key of Object.keys(catalog.story) as StoryStage[]) {
    if (regions.has(key)) throw new Error(`Duplicate trainer: ${key}`);
    regions.set(key,region);
    storyTeams[key] = catalog.story[key]!;
  }
  for (const [zone,teams] of Object.entries(catalog.locals)) {
    if (locations.has(zone)) throw new Error(`Duplicate trainer area: ${zone}`);
    locations.set(zone,teams.map((team,i) => {
      const key: LocalStage = `local:${zone}:${i}`;
      localTeams.set(key,team);
      regions.set(key,region);
      return key;
    }));
  }
}

export function localTeamSummary(stage: LocalStage) {
  const [,level,...team] = localTeams.get(stage)!;
  return `${team.length} Pokémon · Lv. ${team.length === 1 ? level + 1 : `${level}–${level+1}`}`;
}

export function roster(stage:string, starter?:number): Roster | undefined {
  if (stage === rematch) return silverTeam(localTeams.get(rematch)!,starter ?? 152);
  if (isSilverStage(stage)) return silverTeam(silverStory[stage],starter ?? 152);
  if (!isStoryStage(stage)) return localTeams.get(stage as LocalStage);
  const catalog: Catalog = catalogs[regions.get(stage)!];
  return starter === undefined ? storyTeams[stage] : catalog.variants?.[stage]?.(starter) ?? storyTeams[stage];
}
