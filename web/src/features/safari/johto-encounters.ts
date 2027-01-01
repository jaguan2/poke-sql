import type { SilverStage } from "../../shared/pokemon/johto-battles";
import type { ZoneId } from "./zones";

// Silver blocks the next study, not the route itself. Players can still train.
export const silverStops = {
  "johto-sprout": ["cherrygrove-city","Return to Cherrygrove City with the Mystery Egg. Silver is waiting there."],
  "johto-ilex": ["azalea-town","Leave Azalea Gym and battle Silver in town before helping in Ilex Forest."],
  "johto-burned": ["burned-tower-1-f","Find Silver on the first floor of the Burned Tower in Ecruteak City."],
  "johto-director": ["goldenrod-underground","Enter the Goldenrod Underground. Silver has a lead on the missing Director."],
  "johto-victory": ["victory-road","Meet Silver on Victory Road for your final battle before the League."],
} as const satisfies Record<SilverStage,readonly [ZoneId,string]>;

// Ranges cover land, cave and water encounters, independent of later badges.
const ranges = new Map<string,readonly [number,number]>();
function levels(low:number,high:number,...zones:string[]) {
  for (const zone of zones) ranges.set(zone,[low,high]);
}
levels(5,7,"route-29","route-30","route-46","new-bark-town","cherrygrove-city");
levels(6,9,"route-31","sprout-tower-2-f","sprout-tower-3-f","dark-cave-violet-entrance","violet-city");
levels(8,12,"route-32","ruins-of-alph-outside","ruins-of-alph-inner-chamber","union-cave-1f");
levels(10,14,"union-cave-b1-f","route-33","slowpoke-well-b1f","azalea-town");
levels(13,17,"ilex-forest","route-34","goldenrod-city");
levels(16,20,"route-35","national-park","route-36");
levels(19,23,"route-37","burned-tower-1-f","burned-tower-b1-f","ecruteak-city");
levels(22,26,"route-38","route-39","olivine-city","slowpoke-well-b2-f","union-cave-b2-f");
levels(25,30,"route-40","route-41","cianwood-city","mount-mortar-1-foutside","mount-mortar-1-finside");
levels(28,33,"route-42","route-43","lake-of-rage","mount-mortar-2-finside","mount-mortar-b1-f");
levels(32,36,"route-44","ice-path-1-f","ice-path-b1-f","ice-path-b2-fmahogany-side","ice-path-b2-fblackthorn-side","ice-path-b3-f");
levels(35,40,"route-45","dark-cave-blackthorn-entrance","blackthorn-city","dragons-den-b1-f");
levels(38,43,"tohjo-falls","route-27","route-26");
levels(41,46,"victory-road");
levels(48,54,"route-28","silver-cave-outside");
for (let floor=2;floor<=9;floor++) levels(18+floor,22+floor,`tin-tower-${floor}-f`);

export function johtoWildRange(zone:string):readonly [number,number] | undefined {
  if (zone.startsWith("silver-cave-") && zone !== "silver-cave-outside") return [52,60];
  if (zone.startsWith("whirl-island-")) return [30,36];
  return ranges.get(zone);
}
