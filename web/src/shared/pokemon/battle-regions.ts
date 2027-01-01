import { GYM_TASKS, JOHTO_GYM_TASKS, HOENN_GYM_TASKS, type AdventureTask } from "./activity";

export const battleRegions = ["kanto","johto","hoenn","sinnoh"] as const;
export type BattleRegion = typeof battleRegions[number];
export const isBattleRegion = (id: unknown): id is BattleRegion => battleRegions.some(region => region === id);

interface RegionalRules {
  name: string;
  starters: readonly number[];
  gyms: readonly AdventureTask[];
  caps: readonly number[];
  champion?: AdventureTask;
}

// Index by badges earned. After the League the party can use its full level.
export const regionalRules: Record<BattleRegion, RegionalRules> = {
  kanto: { name:"Kanto", starters:[1,4,7], gyms:GYM_TASKS, caps:[13,16,21,26,33,38,43,48,68], champion:"champion" },
  johto: { name:"Johto", starters:[152,155,158], gyms:JOHTO_GYM_TASKS, caps:[13,18,22,27,32,36,39,44,60], champion:"johto-champion" },
  hoenn: { name:"Hoenn", starters:[252,255,258], gyms:HOENN_GYM_TASKS, caps:[15,19,24,29,33,36,43,48,60], champion:"hoenn-champion" },
  sinnoh: { name:"Sinnoh", starters:[], gyms:[], caps:[] },
};

export function regionalCap(region: BattleRegion, completed: readonly AdventureTask[], opponentLevel?: number) {
  const rules = regionalRules[region];
  if (rules.champion && completed.includes(rules.champion)) return 100;
  const badges = rules.gyms.filter(task => completed.includes(task)).length;
  // Exploration-only regions have no badge progression.
  return rules.caps[badges] ?? (opponentLevel === undefined ? undefined : Math.min(100,opponentLevel + 3));
}

export type RegionalSettings = {
  partyPresets?: Partial<Record<BattleRegion,string[]>>;
  levelSync?: Partial<Record<BattleRegion,boolean>>;
};

export function validRegionalSettings(settings: RegionalSettings, owned: Set<string>) {
  const { partyPresets, levelSync } = settings;
  return (partyPresets === undefined || !!partyPresets && typeof partyPresets === "object" && !Array.isArray(partyPresets)
    && Object.entries(partyPresets).every(([key,ids]) => isBattleRegion(key) && Array.isArray(ids) && ids.length > 0
      && ids.length <= 6 && new Set(ids).size === ids.length && ids.every(id => owned.has(id))))
    && (levelSync === undefined || !!levelSync && typeof levelSync === "object" && !Array.isArray(levelSync)
      && Object.entries(levelSync).every(([key,value]) => isBattleRegion(key) && typeof value === "boolean"));
}
