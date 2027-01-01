import type { Roster } from "./kanto-battles";

// Slots follow the existing route-trainers.json order. Do not reorder saved IDs.
export const johtoLocals: Record<string,Roster[]> = {};
function area(zone:string, level:number, ...teams:[string,...number[]][]) {
  johtoLocals[zone] = teams.map(([name,...team]) => [name,level,...team]);
}
area("route-29",4,["Youngster Finn",161]);
area("route-29-route-46-gate",5,["Youngster Ari",19,16]);
area("route-46",6,["Youngster Cole",21],["Lass June",39]);
area("cherrygrove-city",5,["Youngster Kit",16]);
area("route-30",6,["Youngster Milo",19],["Youngster Dex",16,161],["Youngster Nico",60],["Bug Catcher Ben",10,13],["Youngster Tess",163]);
area("route-31",7,["Youngster Lia",69,19],["Bug Catcher Noel",13,14,10]);
area("violet-city",8,["Lass Sky",187,16],["Youngster Juno",163]);
area("violet-gym",9,["Youngster Reid",21],["Youngster Cal",16,16]);
area("ruins-of-alph-outside",10,["Youngster Rio",177],["Youngster Cas",194,74],["Youngster Dev",201]);
area("route-32",11,["Youngster Nan",19,23],["Youngster Oli",32],["Youngster Liv",194,60],["Lass Kai",29,187],["Youngster Wren",21,41],["Lass Pia",179]);
area("route-33",12,["Lass Mae",187,188]);
area("azalea-town",13,["Youngster Rob",79,41]);
area("azalea-gym",14,["Bug Catcher Sam",10,11,12],["Bug Catcher Neil",13,14,15]);
area("ilex-forest",15,["Youngster Bea",83],["Lass Leo",43,46],["Youngster Mina",163,48]);
area("ilex-north-gate",16,["Lass Max",54,39]);
area("route-34",17,["Youngster Remy",19,21],["Youngster Nia",96],["Youngster Tobi",209,56],["Lass Hazel",187,39,35]);
area("goldenrod-city",18,["Youngster Lin",63],["Youngster Eli",133,52],["Lass Gus",35,39]);
area("goldenrod-gym",19,["Lass Joy",52,52,52],["Lass Otto",209,35]);
area("radio-tower-1-f",19,["Lass Ace",25],["Youngster Iris",81,100]);
area("route-35",19,["Youngster Dan",58],["Youngster Jay",56,66],["Lass Faye",37,25],["Lass Len",39,35],["Youngster Cam",132],["Bug Catcher Eve",48,193]);
area("route-35-national-park-gate",19,["Youngster Drew",16,17]);
area("national-park",20,["Lass Isla",191,43],["Youngster Wes",29,32],["Youngster Jess",25],["Youngster Ray",123],["Lass Mara",35,209]);
area("route-36-national-park-gate",20,["Youngster Ian",161,162],["Youngster Val",163],["Youngster Kim",19,20],["Lass Ren",179,180],["Youngster Sol",56],["Youngster Amy",69,70],["Youngster Zac",234]);
area("route-36",21,["Youngster Rae",58,16],["Youngster Ty",63,96],["Lass Sasha",37,43],["Youngster Rian",17,163],["Lass Sage",191,188]);
area("route-37",22,["Youngster Luna",17,58],["Bug Catcher Nat",12,15,193]);
area("ecruteak-city",23,["Lass Rosa",92,93],["Lass Alec",196],["Youngster Gail",197]);
area("route-38",25,["Lass Sid",81,241]);
area("route-39",26,["Rancher Frankie",128,241]);
area("olivine-lighthouse-3-f",26,["Youngster Ana",60,61,98]);
area("olivine-lighthouse-4-f",27,["Lass Asa",183,184]);
area("olivine-lighthouse-5-f",28,["Youngster Dean",66,67,61]);
area("route-40",28,["Lass Merrin",72,120],["Lass Toby",90,116,118]);
area("route-41",29,["Swimmer Miko",170,226],["Swimmer Shay",73,117]);
area("cianwood-city",30,["Lass Blair",56,57]);
area("route-42",32,["Hiker Glen",75,95,67]);
area("route-43",33,["Lass Hugh",179,180,203],["Youngster Bret",17,83,164]);
area("route-44",36,["Youngster Nell",108,114],["Youngster Izzy",70,178,85]);
area("blackthorn-city",39,["Youngster Rory",116,117,148]);
area("route-45",38,["Youngster Noel",207,227,232]);
area("route-27",42,["Youngster Ed",84,85,28],["Youngster Pip",77,24,78]);
area("route-26",43,["Youngster Micah",20,85,196,181]);
area("route-28",52,["Ace Trainer Sasha",78,217,229,248]);
area("new-bark-town",57,["Silver",169,94,82,65,215,157]);

// Each encounter unlocks a research task. Its reward is still claimed with SQL.
// The final partner is one level higher. Clair unlocks the Dragon’s Den study.
export const johtoLeaders = {
  "johto-falkner": ["Falkner",9,16,17],
  "johto-bugsy": ["Bugsy",14,11,14,123],
  "johto-whitney": ["Whitney",18,35,241],
  "johto-morty": ["Morty",25,92,93,94],
  "johto-chuck": ["Chuck",28,57,62],
  "johto-jasmine": ["Jasmine",32,81,82,208],
  "johto-pryce": ["Pryce",38,215,87,221],
  "johto-clair": ["Clair",43,130,148,148,230],
  "johto-will": ["Will",46,178,124,103,80,178],
  "johto-koga": ["Koga",48,168,205,89,49,169],
  "johto-bruno": ["Bruno",50,237,208,106,107,68],
  "johto-karen": ["Karen",52,197,45,198,94,229],
  "johto-champion": ["Lance",54,142,148,130,6,148,149],
} satisfies Record<string,Roster>;

export const johtoAdvice: Record<keyof typeof johtoLeaders,string> = {
  "johto-falkner": "Both birds are weak to Rock. Keep Grass partners away from Flying attacks.",
  "johto-bugsy": "Save a Rock attack for Scyther. Both of its types are weak to Rock.",
  "johto-whitney": "Keep a Fighting move ready for Miltank and watch the damage forecast.",
  "johto-morty": "Normal and Fighting attacks miss Ghosts. Try Psychic against their Poison typing.",
  "johto-chuck": "Flying moves work against both partners. Poliwrath also fears Electric attacks.",
  "johto-jasmine": "Ground attacks hit both magnets hard. Save a Water move for Steelix.",
  "johto-pryce": "Fighting attacks work against all three. Electric moves won’t touch Piloswine.",
  "johto-clair": "Electric attacks work well on Gyarados. Switch tactics for Kingdra, then finish the Gym study to reach Dragon’s Den.",
  "johto-will": "Try Dark or Ghost moves. Your team heals between League battles.",
  "johto-koga": "Fire hits Forretress hard. Keep an Electric or Psychic move for Crobat.",
  "johto-bruno": "Bring Flying or Psychic moves for the fighters and Water for Steelix.",
  "johto-karen": "Use Fighting against Umbreon, then switch when Gengar appears.",
  "johto-champion": "Lead with Water against Aerodactyl. Save an Ice attack for Dragonite.",
};

export function johtoBattleAdvice(stage:string) {
  return Object.prototype.hasOwnProperty.call(johtoAdvice,stage)
    ? johtoAdvice[stage as keyof typeof johtoAdvice] : undefined;
}

export const silverStory = {
  "johto-sprout": ["Silver",4,155],
  "johto-ilex": ["Silver",14,92,41,156],
  "johto-burned": ["Silver",21,93,81,41,156],
  "johto-director": ["Silver",33,215,82,42,93,157],
  "johto-victory": ["Silver",43,215,82,42,93,64,157],
} satisfies Record<string,Roster>;
export type SilverStage = keyof typeof silverStory;
export const isSilverStage = (key:string): key is SilverStage => Object.prototype.hasOwnProperty.call(silverStory,key);
export const rematch = "local:new-bark-town:0" as const;
export function silverTeam(base:Roster, starter:number):Roster {
  const [name,level,...ids] = base;
  // The last slot is Cyndaquil's line in the template.
  ids[ids.length-1] += starter === 155 ? 3 : starter === 158 ? -3 : 0;
  return [name,level,...ids];
}
export const silverDialogue: Record<SilverStage | typeof rematch,[string,string,string]> = {
  "johto-sprout": ["You’re the one carrying that Egg for Elm? I saw you leave the lab.", "I took the partner with the type advantage. Let’s see what you can do about it.", "Silver headed east. Follow Routes 30 and 31 to Violet City and climb Sprout Tower."],
  "johto-ilex": ["You beat Bugsy. How much of that was your partner carrying you?", "I brought two more Pokémon. Show me you can switch when the matchup turns.", "Silver stepped aside. Head west into Ilex Forest and help find Farfetch’d."],
  "johto-burned": ["Hear that below us? Something big is moving under the tower.", "I’m going down there first. If you want past me, you’ll have to earn it.", "The floor shook beneath Silver. Descend to the basement to investigate the beasts."],
  "johto-director": ["Team Rocket have the Director locked up under Goldenrod. I know that uniform too well.", "Stay out of my way. I’ll handle them myself.", "Silver left the Underground. Find the Director in the warehouse."],
  "johto-victory": ["I used to blame my team whenever we lost. They kept getting back up for me anyway.", "Six partners, one last fight before the League. Give us everything you’ve got.", "Silver wished you luck. Finish your Victory Road research before entering the League."],
  [rematch]: ["Elm invited me back. I wanted him to see how far we’ve come.", "One more match, Champion?", "Silver thanked his partners. Return to New Bark Town for another match."],
};
