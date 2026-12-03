"""Bundle pinned flight art and a compact animated Lapras riding atlas."""
import hashlib
import json
import math
import struct
import wave
from pathlib import Path
from PIL import Image
from safari_sources import ROOT, ARCHIVES, source

OUTPUT = ROOT / "web/public/safari/travel"
MANIFEST = ROOT / "web/src/features/safari/travel-assets.json"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def build():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    inputs = {}

    def image(path):
        original = source(path)
        inputs[path] = sha(original.read_bytes())
        indexed = Image.open(original)
        rgba = indexed.convert("RGBA")
        if indexed.mode == "P" and "transparency" not in indexed.info:
            rgba.putalpha(Image.frombytes("L", indexed.size, bytes(0 if i == 0 else 255 for i in indexed.tobytes())))
        return rgba

    for name in ("latios", "latias"):
        sheet = image(f"graphics/intro/scene_2/{name}.png")
        if sheet.size != (64, 128):
            raise ValueError(f"Unexpected {name} flight frames")
        sheet.save(OUTPUT / f"{name}.png")

    front = image("graphics/pokemon/lapras/anim_front.png")
    back = image("graphics/pokemon/lapras/back.png")
    icon = image("graphics/pokemon/lapras/icon.png")
    # Directions: down/front, up/back, left/icon, right/mirrored icon.
    # This is a derived riding atlas, not an original overworld Lapras sheet.
    atlas = Image.new("RGBA", (64, 128))
    for row, sheet in enumerate((front, back, icon, icon)):
        size = sheet.width
        for frame in range(2):
            index = frame % (sheet.height // size)
            pose = sheet.crop((0, index * size, size, (index + 1) * size))
            bounds = pose.getbbox()
            if not bounds:
                raise ValueError("Empty Lapras frame")
            pose = pose.crop(bounds)
            pose.thumbnail((30, 28), Image.Resampling.NEAREST)
            if row == 3:
                pose = pose.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            atlas.paste(pose, (frame * 32 + (32 - pose.width) // 2, row * 32 + 30 - pose.height))
    atlas.save(OUTPUT / "lapras.png")
    # An original short cue, rather than a recording of a game's melody.
    rate = 22050
    with wave.open(str(OUTPUT / "flute.wav"), "wb") as sound:
        sound.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        frames = []
        for frequency in (587.33, 739.99, 880.0):
            for i in range(int(rate * .14)):
                t = i / rate
                envelope = min(1, t / .015, (.14 - t) / .035)
                value = math.sin(2 * math.pi * frequency * t) + .12 * math.sin(4 * math.pi * frequency * t)
                frames.append(struct.pack("<h", int(value * envelope * 4500)))
        sound.writeframes(b"".join(frames))
    (OUTPUT / "CREDITS.txt").write_text(
        "TRAVEL ARTWORK\nPokémon Emerald: Game Freak / Nintendo / The Pokémon Company.\n"
        f"Source: https://github.com/pret/pokeemerald/tree/{ARCHIVES['emerald'][1]}/graphics\n"
        "Latios/Latias: native scene_2 intro flight frames, transparent palette entry zero.\n"
        "Lapras: derived compact atlas from native animated front, back and icon art.\n"
        "Down uses front poses; up uses the back pose; left/right use mirrored icon poses.\n"
        "This is an adaptation, not an original directional overworld riding sheet.\n"
        "Riders reuse the selected trainer's existing walking art.\n"
        "Flute sound: original three-note synthesized cue created for PokéSQL.\n"
        "Eon Flute icon: PokéAPI sprites, vendored by scripts/vendor_sprites.mjs.\n"
        "Rebuild: python scripts/build_travel_assets.py. Source/output hashes: travel-assets.json.\n",
        encoding="utf-8", newline="\n")
    assets = [{"file": f"travel/{name}.png", "sha256": sha((OUTPUT / f"{name}.png").read_bytes()),
               "width": width, "height": height}
              for name, width, height in (("latios", 64, 128), ("latias", 64, 128), ("lapras", 64, 128))]
    assets.append({"file": "travel/CREDITS.txt", "sha256": sha((OUTPUT / "CREDITS.txt").read_bytes())})
    assets.append({"file": "travel/flute.wav", "sha256": sha((OUTPUT / "flute.wav").read_bytes())})
    MANIFEST.write_text(json.dumps({"repository": "https://github.com/pret/pokeemerald", "revision": ARCHIVES["emerald"][1],
        "sources": inputs, "generatorSha256": sha(Path(__file__).read_text(encoding="utf-8").encode()), "assets": assets}, indent=2) + "\n", encoding="utf-8", newline="\n")
    print("Bundled two native Eon flight sheets and an animated Lapras riding atlas.")


if __name__ == "__main__":
    build()
