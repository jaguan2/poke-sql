"""Add missing Hoenn recordings, matching native song IDs to original GSF metadata.

Existing recordings are retained. Source and output hashes are committed in the
manifest; runtime playback always uses the bundled MP3. Requires --ffmpeg.
"""
import argparse
import hashlib
import json
import re
import struct
import subprocess
import urllib.parse
import urllib.request
import zipfile
import zlib
from safari_sources import ROOT, source


def fetch(url, path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(url, timeout=45) as response: path.write_bytes(response.read())
    return path


def build(ffmpeg):
    cache = ROOT / "web/.cache/region-music"
    songs = {}
    for game in ("sapphire", "emerald"):
        base = f"https://fi.zophar.net/soundfiles/gameboy-advance-gsf/pokemon-{game}/"
        name = f"Pokemon {game.title()} (EMU).zophar.zip"
        archive = fetch(base + urllib.parse.quote(name), cache / name)
        with zipfile.ZipFile(archive) as files:
            for filename in files.namelist():
                if not filename.endswith(".minigsf"): continue
                data = files.read(filename)
                reserved, length = struct.unpack_from("<II", data, 4)
                program = zlib.decompress(data[16 + reserved:16 + reserved + length])
                if len(program) != 14: raise ValueError(f"Unexpected song selector: {filename}")
                song = struct.unpack_from("<H", program, 12)[0]
                songs.setdefault(song, (base + urllib.parse.quote(filename.replace(".minigsf", ".mp3")), filename.removesuffix(".minigsf"), {"nativeSongId": song, "selectorSource": base + urllib.parse.quote(name), "selectorSha256": hashlib.sha256(data).hexdigest()}))
    definitions = {name: int(value, 0) for name,value in re.findall(r"#define\s+(MUS_\w+)\s+(0x[\da-fA-F]+|\d+)", source("include/constants/songs.h").read_text())}
    recipes = json.loads((ROOT / "web/src/features/safari/hoenn-routes.json").read_text(encoding="utf-8"))
    needed = {json.loads(source(f"data/maps/{r['native']}/map.json").read_text())["music"] for r in recipes.values()}
    manifest = ROOT / "web/src/features/music/hoenn-tracks.json"
    tracks = json.loads(manifest.read_text(encoding="utf-8"))
    for track in tracks:
        selector = songs.get(definitions[track["nativeMusic"]])
        if selector and selector[0] == track["source"]: track.update(selector[2])
    existing = {t["nativeMusic"] for t in tracks}
    encoder = subprocess.run([ffmpeg,"-version"],capture_output=True,text=True,check=True).stdout.splitlines()[0]
    for native in sorted(needed - existing - {"MUS_NONE", "MUS_ROUTE118"}):
        url,title,selector = songs[definitions[native]]
        original = fetch(url, cache / (native + ".source.mp3"))
        slug = native.removeprefix("MUS_").lower().replace("_", "-")
        file = f"hoenn/{slug}.mp3"; target = ROOT / "web/public/music" / file
        subprocess.run([ffmpeg,"-nostdin","-v","error","-y","-i",str(original),"-map_metadata","-1","-codec:a","libmp3lame","-b:a","128k","-ar","44100","-ac","2",str(target)],check=True)
        tracks.append({"id":"hoenn-"+slug,"title":re.sub(r"^\d+\s+", "",title),"theme":"Pokémon Ruby, Sapphire & Emerald","artist":"Game Freak","nativeMusic":native,"file":file,"source":url,"sourceSha256":hashlib.sha256(original.read_bytes()).hexdigest(),"sha256":hashlib.sha256(target.read_bytes()).hexdigest(),"encoder":encoder,**selector})
        print(f"Bundled {native}: {title}",flush=True)
    manifest.write_text(json.dumps(tracks,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--ffmpeg",required=True)
    build(parser.parse_args().ffmpeg)
