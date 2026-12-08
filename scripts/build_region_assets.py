"""Vendor Kanto, Hoenn and Johto journeys from pinned game maps.

Full native maps, edge offsets and staircase/forest-gate warps are preserved.
Only included destinations are connected; water and unopened interiors stay
blocked. Run from the repository root with Python + Pillow; no ROM is required.
"""
import hashlib
import json
import re
import struct
import argparse
from functools import cache
from collections import deque

from PIL import Image
from build_safari_assets import Tileset
from safari_sources import ROOT, ARCHIVES, source

FEATURE = ROOT / "web/src/features/safari"


def read(path, archive):
    return json.loads(source(path, archive).read_text())


def snake(name):
    words = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1_\2", name.removeprefix("gTileset_"))
    words = re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", words)
    return re.sub(r"(?<=[a-z])(?=\d)", "_", words).lower()


@cache
def tileset(primary, secondary, archive):
    return Tileset(snake(secondary), archive, snake(primary))


def build_map(recipe, layout, data, archive):
    width, height = layout["width"], layout["height"]
    tiles = tileset(layout["primary_tileset"], layout["secondary_tileset"], archive)
    blocks = struct.unpack(f"<{width * height}H", source(layout["blockdata_filepath"], archive).read_bytes())
    opened = {(t["x"], t["y"]): t["metatile"] for t in recipe.get("scriptedOpenTiles", [])}
    image = Image.new("RGBA", (width * 16, height * 16), tiles.palettes[0][0] + (255,))
    cells = []
    # Native one-way ledges become direction tiles; the movement model jumps
    # over them only in their original direction. No surf/cut/story flags.
    blocked = set(range(0x10, 0x16)) | {0x19, 0x1A, 0x1B} | set(range(0x30, 0x38)) | set(range(0x40, 0x60))
    for y in range(height):
        row = []
        for x in range(width):
            block = blocks[y * width + x]
            if (x, y) in opened:
                block = (block & 0xF000) | opened[x, y]
            number = block & 0x3FF
            bank, index = (1, number - tiles.split) if number >= tiles.split else (0, number)
            size, fmt = (4, "<I") if archive == "firered" else (2, "<H")
            behavior = struct.unpack_from(fmt, tiles.attributes[bank], index * size)[0] & (0x1FF if archive == "firered" else 0xFF)
            image.alpha_composite(tiles.metatile(f"{'S' if bank else 'G'}:{index}"), (x * 16, y * 16))
            tile = "#"
            if archive == "emerald" and (recipe["native"].startswith("Underwater") or "_Underwater" in recipe["native"]) and not block & 0xC00 and behavior in {0x19, 0x22, 0x2A}:
                tile = "g" if behavior in {0x22, 0x2A} else "."
            elif recipe.get("walkingConveyors") and not block & 0xC00 and 0x40 <= behavior < 0x60:
                tile = "."
            elif not block & 0xC00 and (archive == "firered" and behavior in {0x10, 0x12, 0x15, 0x1A} or recipe.get("classicWater") and behavior in {0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x18, 0x19, 0x1A, 0x50, 0x51, 0x52, 0x53}):
                tile = "~"
            elif behavior in range(0x38, 0x3C):
                tile = "><^v"[behavior - 0x38]
            elif not block & 0xC00 and behavior not in blocked:
                encounters = (2, 8, 11) if archive == "firered" else (2, 3, 8, 9, 11)
                tile = "g" if behavior in encounters and recipe["kind"] not in ("town", "gate") else "."
            row.append(tile)
        cells.append(row)
    # Only native warps to included locations are walkable. Town buildings
    # remain solid; their PC service is available from the town panel.
    included = recipe["included"]
    for warp in data["warp_events"]:
        if not (0 <= warp["x"] < width and 0 <= warp["y"] < height): continue
        cells[warp["y"]][warp["x"]] = "." if warp["dest_map"] in included or archive == "emerald" and warp["dest_map"] == "MAP_DYNAMIC" else "#"
        # The League scripts walk the player across a closed threshold. The SQL
        # room gate replaces that script; use its interior floor at the approach.
        if recipe.get("scriptedDoorways") and warp["dest_map"] in included:
            x, y = warp["x"], warp["y"]
            dy = -1 if y >= height / 2 else 1
            inner_y, floor_y = y + dy, y + 2 * dy
            if 0 <= inner_y < height and 0 <= floor_y < height and cells[inner_y][x] == "#" and cells[floor_y][x] == ".":
                cells[inner_y][x] = "."
                image.paste(image.crop((x * 16, floor_y * 16, (x + 1) * 16, (floor_y + 1) * 16)), (x * 16, inner_y * 16))
    anchor = recipe["entrance"]
    safe = [(x, y) for y, row in enumerate(cells) for x, tile in enumerate(row) if tile == "."]
    if not safe:
        safe = [(x, y) for y, row in enumerate(cells) for x, tile in enumerate(row) if tile == "~"]
    start = min(safe, key=lambda p: (abs(p[0] - anchor[0]) + abs(p[1] - anchor[1]), p))
    grass = [(x, y) for y, row in enumerate(cells) for x, tile in enumerate(row) if tile == "g"]
    rustle = min(grass, key=lambda p: (abs(p[0] - start[0]) + abs(p[1] - start[1]), p)) if grass else None
    return image, {"rows": ["".join(row) for row in cells], "music": data["music"], "start": dict(zip(("x", "y"), start)),
                   "rustle": dict(zip(("x", "y"), rustle)) if rustle else None, "portals": []}


def advance_maps(recipes, output, archive):
    layouts = {entry["id"]: entry for entry in read("data/layouts/layouts.json", archive)["layouts"] if "id" in entry}
    data = {id: read(f"data/maps/{recipe['native']}/map.json", archive) for id, recipe in recipes.items()}
    native_ids = {entry["id"]: id for id, entry in data.items()}
    maps = {}
    for id, recipe in recipes.items():
        print(f"Rendering {id}", flush=True)
        image, maps[id] = build_map({**recipe, "included": native_ids}, layouts[recipe.get("layout", data[id]["layout"])], data[id], archive)
        image.save(output / f"{id}.png")

    def walkable(id, x, y):
        rows = maps[id]["rows"]
        return 0 <= y < len(rows) and 0 <= x < len(rows[0]) and rows[y][x] in ".g~U01234567"

    for id, entry in data.items():
        width, height = len(maps[id]["rows"][0]), len(maps[id]["rows"])
        portals = maps[id]["portals"]
        for connection in entry["connections"] or []:
            target = native_ids.get(connection["map"])
            if not target:
                continue
            tw, th = len(maps[target]["rows"][0]), len(maps[target]["rows"])
            offset, direction = connection["offset"], connection["direction"]
            if direction not in {"up", "down", "left", "right"}: continue
            for n in range(width if direction in ("up", "down") else height):
                if direction == "up": x, y, tx, ty = n, -1, n - offset, th - 1
                elif direction == "down": x, y, tx, ty = n, height, n - offset, 0
                elif direction == "left": x, y, tx, ty = -1, n, tw - 1, n - offset
                else: x, y, tx, ty = width, n, 0, n - offset
                if walkable(id, max(0, min(x, width - 1)), max(0, min(y, height - 1))) and walkable(target, tx, ty):
                    portals.append({"x": x, "y": y, "to": target, "arrival": {"x": tx, "y": ty}})
        for warp in entry["warp_events"]:
            if not (0 <= warp["x"] < width and 0 <= warp["y"] < height): continue
            target = native_ids.get(warp["dest_map"])
            if target:
                arrival = data[target]["warp_events"][int(warp["dest_warp_id"])]
                if not walkable(target, arrival["x"], arrival["y"]):
                    raise ValueError(f"Blocked arrival from {id} to {target}")
                portals.append({"x": warp["x"], "y": warp["y"], "to": target, "arrival": {"x": arrival["x"], "y": arrival["y"]}})
    if archive == "emerald":
        add_hoenn_passages(maps, data, native_ids, {recipe["native"]: id for id, recipe in recipes.items()})
    return maps


def add_hoenn_passages(maps, data, native_ids, native_names):
    """Adapt native Dive links and script-only transport to explicit marked passages.

    Pick existing open floor/water only, preserving all native collision/art.
    Each end arrives on its marker; next-tile movement lets the player leave
    in either direction without a return marker blocking narrow approaches.
    """
    def open_tile(id, x, y):
        rows = maps[id]["rows"]
        return 0 <= y < len(rows) and 0 <= x < len(rows[0]) and rows[y][x] in ".g~"
    def marker(id, prefer_water=False, preferred=None):
        start = preferred or maps[id]["start"]
        reserved = {(p["x"], p["y"]) for p in maps[id]["portals"]}
        remaining = {(x,y) for y,row in enumerate(maps[id]["rows"]) for x,tile in enumerate(row) if tile in ".g~"}
        largest = set(); anchored = set()
        while remaining:
            seed = min(remaining); group = {seed}; stack = [seed]; remaining.remove(seed)
            while stack:
                x,y = stack.pop()
                for point in [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]:
                    if point in remaining: remaining.remove(point); group.add(point); stack.append(point)
            if (start["x"],start["y"]) in group: anchored = group
            if len(group) > len(largest): largest = group
        if anchored and (preferred or not prefer_water): largest = anchored
        candidates = []
        for y, row in enumerate(maps[id]["rows"]):
            for x, tile in enumerate(row):
                if (x,y) not in largest or (x,y) in reserved or tile not in ("~" if prefer_water else ".g~"): continue
                neighbors = [(x+dx,y+dy) for dx,dy in [(0,1),(0,-1),(1,0),(-1,0)] if open_tile(id,x+dx,y+dy) and (x+dx,y+dy) not in reserved]
                if neighbors: candidates.append((abs(x-start["x"])+abs(y-start["y"]),x,y,neighbors[0]))
        if not candidates: raise ValueError(f"No safe passage in {id}")
        _,x,y,_ = min(candidates)
        return {"x":x,"y":y}
    def connect(a,b,label,water=False,preferred=None):
        if a not in maps or b not in maps: return
        point_a = marker(a,water,preferred)
        point_b = marker(b)
        maps[a]["portals"].append({**point_a,"to":b,"arrival":point_b,"label":label})
        maps[b]["portals"].append({**point_b,"to":a,"arrival":point_a,"label":label})
    # This cracked tile drops into 3F's central chamber; its second stair
    # reaches the otherwise isolated upper passage to 5F. Bike timing is replaced
    # by one explicit drop, preserving the native room/landing coordinates.
    upper,lower = native_names["SkyPillar_4F"],native_names["SkyPillar_3F"]
    if not open_tile(upper,7,4) or not open_tile(lower,7,4): raise ValueError("Sky Pillar drop geometry changed")
    maps[upper]["portals"].append({"x":7,"y":4,"to":lower,"arrival":{"x":7,"y":4},"label":"Drop to 3F"})
    pairs = set()
    for id, entry in data.items():
        for connection in entry["connections"] or []:
            if connection["direction"] == "dive" and connection["map"] in native_ids:
                connect(id,native_ids[connection["map"]],"Dive / Surface",True); pairs.add((id,native_ids[connection["map"]]))
    for native,id in native_ids.items():
        if native.startswith("MAP_UNDERWATER_ROUTE"):
            surface = native_ids.get(native.replace("UNDERWATER_", ""))
            if surface and (surface,id) not in pairs: connect(surface,id,"Dive / Surface",True)
    extras = [
        ("Route112_CableCarStation","MtChimney_CableCarStation","Cable car",False),
        ("ShoalCave_LowTideEntranceRoom","ShoalCave_HighTideEntranceRoom","Tide passage",False),
        ("ShoalCave_HighTideEntranceRoom","ShoalCave_HighTideInnerRoom","Tide passage",False),
        ("AbandonedShip_Underwater2","AbandonedShip_HiddenFloorCorridors","Surface / Dive",False),
        ("SootopolisCity","Underwater_SootopolisCity","Dive / Surface",True),
        ("SeafloorCavern_Entrance","Underwater_SeafloorCavern","Dive / Surface",True),
        ("SealedChamber_OuterRoom","Underwater_SealedChamber","Dive / Surface",True),
        ("MarineCave_Entrance","Underwater_MarineCave","Dive / Surface",True),
        ("Route129","Underwater_MarineCave","Marine Cave research",True),
        ("Route114","TerraCave_Entrance","Terra Cave research",False),
        ("SlateportCity_Harbor","BattleFrontier_OutsideWest","Frontier ferry",False),
        ("LilycoveCity_Harbor","SouthernIsland_Exterior","Southern Island ferry",False),
        ("AbandonedShip_Rooms_B1F","AbandonedShip_Underwater1","Dive / Surface",True),
        ("AbandonedShip_Room_B1F","AbandonedShip_Underwater2","Dive / Surface",False),
    ]
    # Native constant IDs are supplied by the source metadata, not slug guesses.
    lookup = native_names
    for a,b,label,water in extras:
        if lookup.get(a) and lookup.get(b): connect(lookup[a],lookup[b],label,water)


def build(region):
    if region == "sinnoh":
        from build_sinnoh_assets import build as build_sinnoh
        build_sinnoh(region)
        return
    archive, origin = {"kanto": ("firered", "pallet-town"), "hoenn": ("emerald", "littleroot-town"),
                       "johto": ("crystal", "new-bark-town")}[region]
    output = ROOT / "web/public/safari" / region
    output.mkdir(parents=True, exist_ok=True)
    recipes = json.loads((FEATURE / f"{region}-routes.json").read_text(encoding="utf-8"))
    if archive == "crystal":
        from crystal_maps import build_maps
        maps = build_maps(recipes, output)
    else:
        maps = advance_maps(recipes, output, archive)
    manifest = []

    def walkable(id, x, y):
        rows = maps[id]["rows"]
        return 0 <= y < len(rows) and 0 <= x < len(rows[0]) and rows[y][x] in ".g~U01234567"
    # Keep the connected journey, including rooms reached through other maps.
    # A per-map flood would incorrectly remove Mt. Moon's separate chambers.
    directions = [(0, -1, "^"), (0, 1, "v"), (-1, 0, "<"), (1, 0, ">")]
    seen, queue = set(), deque([(origin, maps[origin]["start"])])
    while queue:
        id, position = queue.popleft()
        x, y = position["x"], position["y"]
        if (id, x, y) in seen:
            continue
        seen.add((id, x, y))
        rows = maps[id]["rows"]
        for dx, dy, ledge in directions:
            nx, ny = x + dx, y + dy
            # Runtime travel checks the next tile before applying ledge jumps.
            portal = next((p for p in maps[id]["portals"] if p["x"] == nx and p["y"] == ny), None)
            if portal:
                queue.append((portal["to"], portal["arrival"]))
                continue
            if dy == -1 and rows[y][x] == "U" or dy == 1 and 0 <= ny < len(rows) and 0 <= nx < len(rows[0]) and rows[ny][nx] == "U":
                continue
            hops = {"0": ">", "1": "<", "2": "^", "3": "v", "4": ">v", "5": "<v", "6": ">^", "7": "<^"}
            if ledge in hops.get(rows[y][x], ""):
                nx, ny = nx + dx, ny + dy
            if 0 <= ny < len(rows) and 0 <= nx < len(rows[0]) and rows[ny][nx] == ledge:
                nx, ny = nx + dx, ny + dy
            if walkable(id, nx, ny):
                queue.append((id, {"x": nx, "y": ny}))
    raw_maps = json.loads(json.dumps(maps))
    unreachable = []
    for id, metadata in maps.items():
        metadata["rows"] = ["".join(tile if tile in "><^v" or (id, x, y) in seen else "#" for x, tile in enumerate(row)) for y, row in enumerate(metadata["rows"])]
        metadata["portals"] = [p for p in metadata["portals"] if any((id, p["x"] - dx, p["y"] - dy) in seen for dx, dy, _ in directions)]
        safe = [(x, y) for y, row in enumerate(metadata["rows"]) for x, tile in enumerate(row) if tile == "."]
        if not safe:
            safe = [(x, y) for y, row in enumerate(metadata["rows"]) for x, tile in enumerate(row) if tile == "~"]
        if not safe:
            unreachable.append(id)
            continue
        anchor = recipes[id]["entrance"]
        start = min(safe, key=lambda p: (abs(p[0] - anchor[0]) + abs(p[1] - anchor[1]), p))
        metadata["start"] = dict(zip(("x", "y"), start))
        grass = [(x, y) for y, row in enumerate(metadata["rows"]) for x, tile in enumerate(row) if tile == "g"]
        if metadata["rustle"] is None and grass:
            metadata["rustle"] = dict(zip(("x", "y"), min(grass, key=lambda p: abs(p[0] - start[0]) + abs(p[1] - start[1]))))
        digest = lambda value: hashlib.sha256(json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()
        manifest.append({"file": f"{id}.png", "sha256": hashlib.sha256((output / f"{id}.png").read_bytes()).hexdigest(),
                         "recipeSha256": digest(recipes[id]), "layoutSha256": digest(metadata)})
        print(f"{id}: {len(metadata['portals'])} connections, start {metadata['start']}")
    if unreachable:
        evidence = ROOT / f"web/test-results/{region}-import-diagnostics.json"
        evidence.parent.mkdir(parents=True, exist_ok=True)
        evidence.write_text(json.dumps({"unreachable": unreachable, "maps": maps, "rawMaps": raw_maps}), encoding="utf-8")
        raise ValueError(f"Maps without a reachable spawn from {origin}: {', '.join(unreachable)}")
    (FEATURE / f"{region}-maps.json").write_text(json.dumps(maps, indent=2) + "\n", encoding="utf-8")
    (FEATURE / f"{region}-assets.json").write_text(json.dumps({"revision": ARCHIVES[archive][1], "assets": manifest}, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("region", choices=["kanto", "hoenn", "johto", "sinnoh"])
    build(parser.parse_args().region)
