type Roster = [name: string, level: number, ...species: number[]];

// Keys follow Adventure tasks. Levels reflect the 100 XP training curve.
export const storyTeams = {
  cerulean: ["Misty", 12, 120, 121],
  surge: ["Lt. Surge", 16, 100, 25, 26],
  celadon: ["Erika", 23, 71, 114, 45],
  hideout: ["Giovanni", 24, 95, 111, 115],
  tower: ["Rocket Grunt", 26, 42, 110],
  fuchsia: ["Koga", 28, 109, 89, 110],
  silph: ["Giovanni", 32, 33, 115, 31, 111],
  saffron: ["Sabrina", 34, 64, 122, 49, 65],
  cinnabar: ["Blaine", 40, 58, 77, 78, 59],
  earth: ["Giovanni", 44, 111, 51, 31, 34, 112],
  victory: ["Ace Trainer", 45, 38, 134, 103, 68],
  lorelei: ["Lorelei", 48, 87, 91, 80, 124, 131],
  bruno: ["Bruno", 54, 95, 107, 106, 62, 68],
  agatha: ["Agatha", 54, 94, 42, 93, 24, 94],
  lance: ["Lance", 56, 130, 148, 148, 142, 149],
  champion: ["Champion Rival", 61, 18, 65, 112, 103, 130, 6],
} satisfies Record<string, Roster>;
export type StoryStage = keyof typeof storyTeams;
export const isStoryStage = (key: string): key is StoryStage => Object.prototype.hasOwnProperty.call(storyTeams, key);

// Stable zone and slot IDs keep individual trainer rewards separate on revisits.
const locals: Record<string, Roster[]> = {};
function area(zone: string, level: number, ...teams: [string, ...number[]][]) {
  locals[zone] = teams.map(([name, ...team]) => [name, level, ...team]);
}
const y = "Youngster", b = "Bug Catcher", l = "Lass", h = "Hiker";
area("viridian-city", 6, [y,19]);
area("viridian-forest", 6, [y,16], [b,10,13], [b,14], [b,11,10], [b,13,14], [b,12]);
area("forest-north-gate", 8, [y,21,19]);
area("pewter-city", 8, [l,35], [b,15]);
area("route-2", 7, [b,10,13]);
area("route-3", 10, [y,19], [l,16,16], [b,10,13], [l,19,32], [b,14,15], [y,23], [l,39], [b,11,12], [y,19,21]);
area("route-4", 11, [l,35,39]);
area("mt-moon-1f", 11, [l,43,69], [b,12], [l,35], [b,13,14,15], [y,19,41], [h,74,95]);
area("cerulean-city", 12, [l,54], [y,27,21]);
area("route-24", 14, [l,43,69], [y,19,23], [l,29,32], [b,12,15], ["Rocket Recruiter",23,41]);
area("route-25", 15, [h,66,74], [y,21], [h,95], [y,27,19], [h,74,74], [y,23,41], [l,43,16]);
area("route-5", 15, ["Camper",56,17]);
area("route-6", 16, [b,12], [b,15,12]);
area("ssanne-deck", 16, [y,60,90]);
area("ssanne-1-f-room-2", 16, [l,30], [y,33]);
area("ssanne-2-f-room-4", 16, [l,25,25]);
area("digletts-cave-north-entrance", 17, [h,50,74]);
area("route-11", 17, [y,23], [y,27,19], [y,66], [y,21,20]);
area("route-9", 18, [h,74,66], [h,95], [b,12], [b,15], [h,74,74,66]);
area("route-10", 19, [h,66,95], [h,74,75]);
area("rock-tunnel-1-f", 19, [h,74,95], [h,66,74], [h,75]);
area("rock-tunnel-b1-f", 20, [h,95], [h,74,66], [h,75,95], [y,41,79]);
area("route-8", 20, [l,35], [l,29,32], [l,52,52], [l,39,30]);
area("route-7", 21, ["Gambler",58,37]);
area("celadon-gym", 21, [l,43,44], [l,69,70]);
area("route-12", 25, ["Angler",60,118,119]);
area("route-13", 26, ["Bird Keeper",17,22]);
area("route-14", 27, ["Bird Keeper",84,85]);
area("route-15", 27, ["Picnicker",30,40]);
area("route-16", 25, ["Biker",88,109]);
area("route-17", 26, ["Biker",56,57]);
area("route-18", 27, ["Bird Keeper",22,85]);
area("fuchsia-city", 28, [y,33], [b,49,15], [l,30,36]);
area("saffron-city", 32, [y,96,97], [l,63,64]);
area("route-19", 34, ["Swimmer",72,73]);
area("route-20", 35, ["Swimmer",86,87]);
area("route-21-north", 36, ["Angler",99,117]);
area("route-21-south", 37, ["Swimmer",91,62]);
area("pokemon-mansion-1-f", 38, [y,77,126]);
area("route-22", 7, ["Camper",29,32]);
area("route-23", 44, ["Ace Trainer",59,103,130]);

export type LocalStage = `local:${string}:${number}`;
export const localTeams = new Map<LocalStage, Roster>();
export function localStages(zone: string): LocalStage[] {
  return (locals[zone] ?? []).map((_, i): LocalStage => `local:${zone}:${i}`);
}
for (const zone of Object.keys(locals))
  localStages(zone).forEach((key,i) => localTeams.set(key, locals[zone][i]));

export function roster(stage: string, starter: number): Roster | undefined {
  if (stage === "champion" && starter !== 1)
    return ["Champion Rival", 61, 18, 65, 112, ...(starter === 4 ? [59,103,9] : [130,59,3])];
  return isStoryStage(stage) ? storyTeams[stage] : localTeams.get(stage as LocalStage);
}
