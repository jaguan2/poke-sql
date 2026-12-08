"""Add the remaining pinned FireRed recordings without changing existing tracks.

Requires an FFmpeg executable supplied with --ffmpeg. Rebuild existing recordings through
vendor_region_music.py; this command only adds missing native theme entries.
"""
import argparse
import hashlib
import json
import re
import subprocess
import urllib.request
from safari_sources import ROOT

THEMES = {
    "MUS_CELADON": ("Celadon City", "celadonnew"), "MUS_CINNABAR": ("Cinnabar Island", "cinnabarnew"),
    "MUS_EVOLUTION": ("Evolution", "evolutionnew"), "MUS_GAME_CORNER": ("Game Corner", "gamecornernew"),
    "MUS_GYM": ("Kanto Gyms", "gymnew"), "MUS_LAVENDER": ("Lavender Town", "lavendernew"),
    "MUS_POKE_MANSION": ("Pokémon Mansion", "cinnabarmansionnew"), "MUS_POKE_TOWER": ("Pokémon Tower", "pokemontowernew"),
    "MUS_ROCKET_HIDEOUT": ("Rocket Hideout", "dungeon2new"), "MUS_ROUTE11": ("Routes 11–15", "routes3new"),
    "MUS_ROUTE24": ("Routes 24–25", "routes4new"), "MUS_SILPH": ("Silph Co.", "silphconew"),
    "MUS_SLOW_PALLET": ("Hall of Fame", "halloffamenew"), "MUS_SS_ANNE": ("S.S. Anne", "ssannenew"),
    "MUS_VERMILLION": ("Vermilion City", "vermilionnew"), "MUS_VICTORY_ROAD": ("Indigo Plateau", "indigoplateaunew"),
}
BASE = "https://raw.githubusercontent.com/AlucardTheFirstHunter/MusicReplacementMod/3eb70b83bcc6eed72eb79c8e2f2620c38e78ce8b/SFXMusicReplacementMod/assets/music/firered/"


def build(ffmpeg):
    manifest = ROOT / "web/src/features/music/kanto-tracks.json"
    tracks = json.loads(manifest.read_text(encoding="utf-8"))
    existing = {t["nativeMusic"] for t in tracks}
    encoder = subprocess.run([ffmpeg, "-version"], capture_output=True, text=True, check=True).stdout.splitlines()[0]
    for native, (title, filename) in THEMES.items():
        if native in existing: continue
        cached = ROOT / f"web/.cache/region-music/kanto-{filename}.ogg"
        cached.parent.mkdir(parents=True, exist_ok=True)
        url = BASE + filename + ".ogg"
        if not cached.exists():
            with urllib.request.urlopen(url, timeout=45) as response: cached.write_bytes(response.read())
        slug = native.removeprefix("MUS_").lower().replace("_", "-")
        file = f"kanto/{slug}.mp3"
        target = ROOT / "web/public/music" / file
        subprocess.run([ffmpeg, "-nostdin", "-v", "error", "-y", "-i", str(cached), "-map_metadata", "-1", "-codec:a", "libmp3lame", "-b:a", "128k", "-ar", "44100", "-ac", "2", str(target)], check=True)
        details = subprocess.run([ffmpeg, "-i", str(target)], capture_output=True, text=True).stderr
        duration = re.search(r"Duration: ([\d:.]+)", details)[1]
        tracks.append({"id": f"kanto-{slug}", "title": title, "theme": "Pokémon FireRed & LeafGreen", "artist": "Game Freak", "nativeMusic": native, "file": file,
                       "source": url, "sourceSha256": hashlib.sha256(cached.read_bytes()).hexdigest(), "sha256": hashlib.sha256(target.read_bytes()).hexdigest(), "duration": duration, "encoder": encoder})
        print(f"Bundled {title}: {duration}", flush=True)
    manifest.write_text(json.dumps(tracks, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", required=True)
    build(parser.parse_args().ffmpeg)
