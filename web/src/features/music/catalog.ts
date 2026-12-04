import kanto from "./kanto-tracks.json" with { type: "json" };
import hoenn from "./hoenn-tracks.json" with { type: "json" };
import johto from "./johto-tracks.json" with { type: "json" };

interface MusicTrack {
  id: string; title: string; theme: string; artist: string; file: string; source: string;
  provider: string; creditUrl: string; nativeMusic: string; region: string;
}
export const MUSIC_TRACKS: readonly MusicTrack[] = [
  ...kanto.map(track => ({ ...track, region: "Kanto", provider: "FireRed / LeafGreen soundtrack", creditUrl: track.source })),
  ...hoenn.map(track => ({ ...track, region: "Hoenn", provider: "Ruby / Sapphire / Emerald soundtrack", creditUrl: `https://www.zophar.net/music/gameboy-advance-gsf/${track.source.includes("/pokemon-emerald/") ? "pokemon-emerald" : "pokemon-sapphire"}` })),
  ...johto.map(track => ({ ...track, region: "Johto", provider: "Gold / Silver / Crystal soundtrack", creditUrl: "https://www.zophar.net/music/gameboy-gbs/pokemon-gold" })),
];
const soundtrackRegions = new Set(MUSIC_TRACKS.map(track => track.region));
/** Route 118 has a native split at x=24, rather than a song of its own. */
export const areaMusicAt = (nativeMusic: string | undefined, x: number) => nativeMusic === "MUS_ROUTE118" ? x < 24 ? "MUS_ROUTE110" : "MUS_ROUTE119" : nativeMusic;
export const areaTrack = (nativeMusic: string | undefined, region?: string): MusicTrack | undefined =>
  nativeMusic ? MUSIC_TRACKS.find(track => track.nativeMusic === areaMusicAt(nativeMusic, 0) && (!soundtrackRegions.has(region ?? "") || track.region === region)) : undefined;
