"""Export designated native field obstacles without changing terrain or map art."""
import hashlib
import json
import re
from pathlib import Path
from PIL import Image
from safari_sources import ROOT, ARCHIVES, source

FEATURE = ROOT / "web/src/features/safari"
OUTPUT = ROOT / "web/public/safari/obstacles"
GRAPHICS = {"OBJ_EVENT_GFX_CUT_TREE": "cut", "OBJ_EVENT_GFX_CUTTABLE_TREE": "cut",
            "OBJ_EVENT_GFX_BREAKABLE_ROCK": "smash", "OBJ_EVENT_GFX_ROCK_SMASH_ROCK": "smash",
            "OBJ_EVENT_GFX_PUSHABLE_BOULDER": "strength", "OBJ_EVENT_GFX_STRENGTH_BOULDER": "strength"}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def digest(value):
    return sha(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode())


def build():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    sources, assets, result = {}, [], {}
    manifest_path = FEATURE / "field-obstacles.json"
    previous = json.loads(manifest_path.read_text(encoding="utf-8"))["maps"] if manifest_path.exists() else {}
    trainers = json.loads((FEATURE / "route-trainers.json").read_text(encoding="utf-8"))["locations"]
    layouts = {region: json.loads((FEATURE / f"{region}-maps.json").read_text(encoding="utf-8")) for region in ("kanto", "hoenn", "johto")}

    def native(path, archive):
        file = source(path, archive)
        sources[f"{archive}:{path}"] = sha(file.read_bytes() if path.endswith(".png") else file.read_text(encoding="utf-8").encode())
        return file

    for kind, name in (("cut", "cuttable_tree"), ("smash", "breakable_rock"), ("strength", "pushable_boulder")):
        image = Image.open(native(f"graphics/object_events/pics/misc/{name}.png", "emerald"))
        rgba = image.convert("RGBA")
        if image.mode == "P" and "transparency" not in image.info:
            rgba.putalpha(Image.frombytes("L", image.size, bytes(0 if p == 0 else 255 for p in image.tobytes())))
        expected = (16 if kind == "strength" else 64, 16)
        if rgba.size != expected:
            raise ValueError(f"Unexpected {kind} sheet")
        file = OUTPUT / f"{kind}.png"
        rgba.save(file)
        assets.append({"file": f"obstacles/{kind}.png", "width": expected[0], "height": 16, "sha256": sha(file.read_bytes())})

    for region, archive in (("kanto", "firered"), ("hoenn", "emerald"), ("johto", "crystal")):
        recipes = json.loads((FEATURE / f"{region}-routes.json").read_text(encoding="utf-8"))
        for id, recipe in recipes.items():
            layout = layouts[region][id]
            rows = layout["rows"]
            width, height = len(rows[0]), len(rows)
            reserved = {(layout["start"]["x"], layout["start"]["y"])}
            reserved.update((p["x"], p["y"]) for p in layout["portals"])
            reserved.update((p["arrival"]["x"], p["arrival"]["y"]) for maps in layouts.values() for m in maps.values()
                            for p in m["portals"] if p["to"] == id)
            reserved.update((p["x"], p["y"]) for p in trainers.get(id, []))
            world_file = ROOT / f"web/public/safari/worlds/{region}/{id}.world.json"
            world = json.loads(world_file.read_text(encoding="utf-8")) if world_file.exists() else None
            events = []
            if archive == "crystal":
                text = native(f"maps/{recipe['native']}.asm", archive).read_text(encoding="utf-8")
                for i, match in enumerate(re.finditer(r"^\s*object_event\s+(\d+),\s*(\d+),\s*(SPRITE_\w+),\s*(\w+)", text, re.M)):
                    if match[3] == "SPRITE_BOULDER" and match[4] == "SPRITEMOVEDATA_STRENGTH_BOULDER":
                        events.append((i, int(match[1]), int(match[2]), "strength"))
            else:
                data = json.loads(native(f"data/maps/{recipe['native']}/map.json", archive).read_text(encoding="utf-8"))
                events = [(i, o["x"], o["y"], GRAPHICS[o["graphics_id"]]) for i, o in enumerate(data.get("object_events", []))
                          if o.get("graphics_id") in GRAPHICS]
            obstacles = []
            for index, x, y, kind in events:
                if not (0 <= x < width and 0 <= y < height) or (x, y) in reserved:
                    continue
                classic = rows[y][x] in ".g"
                smooth = bool(world and world["terrain"]["rows"][y][x] in ".g")
                if not classic and not smooth:
                    continue
                obstacles.append({"id": f"event-{index}", "kind": kind, "x": x, "y": y,
                    "classic": classic, "smooth": smooth,
                    "elevation": world["cells"]["elevation"][y * width + x] if smooth else 0})
            if obstacles:
                old = previous.get(id)
                # Terrain/door additions need not invalidate already-cleared
                # objects when the objects and their coordinates are identical.
                revision = old["revision"] if old and old["width"] == width and old["height"] == height and old["obstacles"] == obstacles else digest({"layout": layout, "obstacles": obstacles})
                result[id] = {"width": width, "height": height, "layoutSha256": digest(layout), "recipeSha256": digest(recipe),
                    "revision": revision, "obstacles": obstacles,
                    "reserved": [{"x": x, "y": y} for x, y in sorted(reserved)]}
    credits = OUTPUT / "CREDITS.txt"
    credits.write_text("Field obstacle artwork: Pokémon Emerald, Game Freak / Nintendo / The Pokémon Company.\n"
        "Native Cut tree, breakable rock and pushable boulder sheets.\n"
        f"https://github.com/pret/pokeemerald/tree/{ARCHIVES['emerald'][1]}/graphics/object_events/pics/misc\n"
        "Object locations: pinned FireRed, Emerald and Crystal sources. Only walkable imported locations are included.\n"
        "Rebuild: python scripts/build_field_obstacles.py. Source and output hashes: field-obstacles.json.\n", encoding="utf-8", newline="\n")
    assets.append({"file": "obstacles/CREDITS.txt", "sha256": sha(credits.read_bytes())})
    manifest = {"version": 1, "revisions": {a: ARCHIVES[a][1] for a in ("firered", "emerald", "crystal")},
                "generatorSha256": sha(Path(__file__).read_text(encoding="utf-8").encode()), "trainerSha256": digest(trainers), "sources": sources, "assets": assets, "maps": result}
    (FEATURE / "field-obstacles.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"Bundled {sum(len(m['obstacles']) for m in result.values())} native obstacles in {len(result)} areas.")


if __name__ == "__main__":
    build()
