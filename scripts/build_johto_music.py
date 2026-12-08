"""Add Johto area recordings by Crystal's native song ID, retaining old tracks."""
import argparse
import hashlib
import html
import json
import re
import subprocess
import urllib.parse
import urllib.request
from safari_sources import ROOT, ARCHIVES, source


def build(ffmpeg):
    cache = ROOT / "web/.cache/region-music"
    cache.mkdir(parents=True, exist_ok=True)
    listing = cache / "pokemon-gold-listing.html"
    if not listing.exists():
        with urllib.request.urlopen("https://www.zophar.net/music/gameboy-gbs/pokemon-gold", timeout=45) as response:
            listing.write_bytes(response.read())
    urls = re.findall(r'https://fi\.zophar\.net/[^"\s<>]+\.mp3', html.unescape(listing.read_text(encoding="utf-8")))
    songs = {int(re.match(r"\d+", urllib.parse.unquote(url.rsplit("/",1)[1]))[0]): url for url in urls}
    constants_file = source("constants/music_constants.asm", "crystal")
    definitions = {name: int(value,16) for name,value in re.findall(r"const (MUSIC_\w+)\s*; ([\da-f]+)", constants_file.read_text())}
    manifest = ROOT / "web/src/features/music/johto-tracks.json"
    tracks = json.loads(manifest.read_text(encoding="utf-8"))
    selector = {"selectorSource": f"https://raw.githubusercontent.com/pret/pokecrystal/{ARCHIVES['crystal'][1]}/constants/music_constants.asm", "selectorSha256": hashlib.sha256(constants_file.read_bytes()).hexdigest()}
    for track in tracks:
        track.update(nativeSongId=definitions[track["nativeMusic"]], **selector)
    needed = {m["music"] for m in json.loads((ROOT / "web/src/features/safari/johto-maps.json").read_text()).values()}
    encoder = subprocess.run([ffmpeg,"-version"],capture_output=True,text=True,check=True).stdout.splitlines()[0]
    for native in sorted(needed - {t["nativeMusic"] for t in tracks}):
        song = definitions[native]
        url = songs[song]
        original = cache / f"johto-{song}.source.mp3"
        if not original.exists():
            with urllib.request.urlopen(url, timeout=45) as response: original.write_bytes(response.read())
        slug = native.removeprefix("MUSIC_").lower().replace("_","-")
        file = f"johto/{slug}.mp3"
        target = ROOT / "web/public/music" / file
        subprocess.run([ffmpeg,"-nostdin","-v","error","-y","-i",str(original),"-map_metadata","-1","-codec:a","libmp3lame","-b:a","128k","-ar","44100","-ac","2",str(target)],check=True)
        title = re.sub(r"^\d+\s+", "", urllib.parse.unquote(url.rsplit("/",1)[1])).removesuffix(".mp3")
        tracks.append({"id":"johto-"+slug,"title":title,"theme":"Pokémon Gold, Silver & Crystal","artist":"Game Freak","nativeMusic":native,"nativeSongId":song,"file":file,"source":url,"sourceSha256":hashlib.sha256(original.read_bytes()).hexdigest(),"sha256":hashlib.sha256(target.read_bytes()).hexdigest(),"encoder":encoder,**selector})
        print(f"Bundled {native}: {title}",flush=True)
    manifest.write_text(json.dumps(tracks,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg",required=True)
    build(parser.parse_args().ffmpeg)
