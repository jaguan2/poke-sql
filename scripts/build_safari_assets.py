"""Build local Safari maps from pinned Emerald tiles, palettes and metatiles.

Requires Pillow. Raw inputs are cached under web/.cache; committed output PNGs
are sufficient to run the app. No game ROM, account or runtime download is used.
"""
import hashlib
import json
import re
import struct
from collections import deque
from functools import cache
from pathlib import Path

from PIL import Image
from safari_sources import ROOT, EMERALD_REVISION as REVISION, source

OUTPUT = ROOT / "web/public/safari"
FEATURE = ROOT / "web/src/features/safari"
ICE_BEHAVIOR = 0x20
DIRECTIONS = [(-1, 0), (1, 0), (0, -1), (0, 1)]


def slide_stop(cells, start, dx, dy):
    x, y = start
    while (x + dx, y + dy) in cells:
        x, y = x + dx, y + dy
        if cells[x, y] not in {"i", "I"}:
            break
    return x, y


def collision_layout(recipe, cells):
    _, _, width, height = recipe["crop"]
    # Preserve the full connected floor, including ice crossed during a slide.
    start = tuple(recipe["entrance"])
    if start not in cells:
        raise ValueError(f"Blocked route entrance for {recipe['layout']}: {start}")
    cells[start] = "."
    distances = {start: 0}
    queue = deque([start])
    while queue:
        x, y = queue.popleft()
        for dx, dy in DIRECTIONS:
            point = (x + dx, y + dy)
            if point in cells and point not in distances:
                distances[point] = distances[x, y] + 1
                queue.append(point)
    reachable = distances.keys()
    patches = [point for point in reachable if cells[point] == "g" and cells.get((point[0] + 1, point[1])) == "g"]
    if any(tile == "I" for tile in cells.values()):
        stops = {start}
        queue = deque([start])
        while queue:
            position = queue.popleft()
            for dx, dy in DIRECTIONS:
                stop = slide_stop(cells, position, dx, dy)
                if stop not in stops:
                    stops.add(stop)
                    queue.append(stop)
        patches.extend(point for point in stops if cells[point] == "I")
    if not patches:
        raise ValueError(f"No reachable encounter area in {recipe['layout']}")
    rustle = min(patches, key=lambda point: (distances[point], point))
    rows = ["".join(cells[x, y] if (x, y) in reachable else "#" for x in range(width)) for y in range(height)]
    return {"rows": rows, "start": dict(zip(("x", "y"), start)),
            "rustle": dict(zip(("x", "y"), rustle)), "name": recipe["name"]}


class Tileset:
    def __init__(self, secondary, archive="emerald", primary_name="general", loader=None):
        load = loader or (lambda path: source(path, archive))
        self.split = 640 if archive == "firered" else 512
        primary = f"data/tilesets/primary/{primary_name}"
        extra = f"data/tilesets/secondary/{secondary}" if secondary else None
        def shared_directory(directory, field):
            if archive not in {"firered", "emerald"} or not directory:
                return directory
            # Native tilesets can share graphics and palettes while retaining
            # separate metatiles (Silph Co. uses Condominiums' art).
            headers = load("src/data/tilesets/headers.h").read_text()
            def slug(symbol):
                symbol = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1_\2", symbol)
                symbol = re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", symbol)
                return re.sub(r"(?<=[a-z])(?=\d)", "_", symbol).lower()
            for name, body in re.findall(r"const struct Tileset gTileset_(\w+)\s*=\s*\{(.*?)\};", headers, re.S):
                if slug(name) != directory.rsplit("/", 1)[-1]: continue
                target = re.search(r"\." + field + r"\s*=\s*gTileset(?:Tiles|Palettes)_(\w+)", body)
                if target:
                    if archive == "emerald":
                        graphics = load("src/data/tilesets/graphics.h").read_text()
                        symbol = target[0].split("=")[-1].strip()
                        if symbol not in graphics: return directory
                        definition = graphics[graphics.index(symbol):].split(";", 1)[0]
                        path = re.search(r'"(data/tilesets/[^\"]+)"', definition)[1]
                        return path.split("/palettes/")[0] if field == "palettes" else path.rsplit("/", 1)[0]
                    return directory.rsplit("/", 1)[0] + "/" + slug(target[1])
            return directory
        primary_graphics, extra_graphics = shared_directory(primary, "tiles"), shared_directory(extra, "tiles")
        primary_palettes, extra_palettes = shared_directory(primary, "palettes"), shared_directory(extra, "palettes")
        self.sheets = [Image.open(load(primary_graphics + "/tiles.png")),
                       Image.open(load(extra_graphics + "/tiles.png")) if extra else None]
        self.blocks = [load(primary + "/metatiles.bin").read_bytes(),
                       load(extra + "/metatiles.bin").read_bytes() if extra else None]
        self.attributes = [load(primary + "/metatile_attributes.bin").read_bytes(),
                           load(extra + "/metatile_attributes.bin").read_bytes() if extra else None]
        self.palettes = []
        for index in range(16):
            secondary_palette = 7 <= index <= 12 if archive == "firered" else 6 <= index <= 12
            directory = extra_palettes if extra and secondary_palette else primary_palettes
            lines = load(f"{directory}/palettes/{index:02}.pal").read_text().splitlines()
            self.palettes.append([tuple(map(int, line.split())) for line in lines[3:19]])
        # These tiles are loaded into VRAM by the game's animation callbacks,
        # rather than stored in tiles.png. Use the original first frame.
        self.sheets[0] = self.sheets[0].copy()
        animations = [("water", 432), ("sand_water_edge", 464),
                             ("land_water_edge", 480), ("waterfall", 496), ("flower", 508)] if primary_name == "general" else []
        if archive == "firered":
            animations = [("water_current_landwatersedge", 416), ("sandwatersedge", 464), ("flower", 508)] if primary_name == "general" else []
        for name, offset in animations:
            frame = Image.open(load(f"{primary}/anim/{name}/0.png"))
            for index in range(frame.width // 8 * (frame.height // 8)):
                tile = frame.crop((index % (frame.width // 8) * 8, index // (frame.width // 8) * 8,
                                   index % (frame.width // 8) * 8 + 8, index // (frame.width // 8) * 8 + 8))
                self.sheets[0].paste(tile, ((offset + index) % 16 * 8, (offset + index) // 16 * 8))

    @cache
    def metatile(self, reference):
        result = self.metatile_layer(reference, 0).copy()
        result.alpha_composite(self.metatile_layer(reference, 1))
        return result

    @cache
    def metatile_layer(self, reference, layer):
        if layer not in (0, 1):
            raise ValueError(f"Invalid metatile layer: {layer}")
        bank, number = reference.split(":")
        # Both Gen III formats store two groups of four 8x8 tile references.
        result = Image.new("RGBA", (16, 16))
        entries = struct.unpack_from("<8H", self.blocks[1 if bank == "S" else 0], int(number) * 16)
        for cell, entry in enumerate(entries[layer * 4:layer * 4 + 4]):
            tile_id, palette = entry & 0x3FF, entry >> 12
            secondary = tile_id >= self.split
            sheet = self.sheets[1 if secondary else 0]
            if sheet is None:
                raise ValueError(f"Secondary tile required for {reference}")
            if secondary:
                tile_id -= self.split
            x, y = tile_id % 16 * 8, tile_id // 16 * 8
            tile = sheet.crop((x, y, x + 8, y + 8))
            pixels = Image.new("RGBA", (8, 8))
            pixels.putdata([self.palettes[palette][value] + (255 if value else 0,) for value in tile.getdata()])
            if entry & 0x400:
                pixels = pixels.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            if entry & 0x800:
                pixels = pixels.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            result.alpha_composite(pixels, ((cell % 4) % 2 * 8, (cell % 4) // 2 * 8))
        return result


def build_route(recipe, layout):
    secondary = re.sub(r"(?<!^)(?=[A-Z])", "_", layout["secondary_tileset"].removeprefix("gTileset_")).lower()
    tiles = Tileset(secondary)
    blocks = struct.unpack(f"<{layout['width'] * layout['height']}H", source(layout["blockdata_filepath"]).read_bytes())
    left, top, width, height = recipe["crop"]
    if min(left, top) < 0 or left + width > layout["width"] or top + height > layout["height"]:
        raise ValueError(f"Invalid crop for {recipe['layout']}")
    image = Image.new("RGBA", (width * 16, height * 16))
    cells = {}
    # Surfing, ledge jumps and building warps are outside this walking minigame.
    blocked = set(range(0x10, 0x16)) | {0x18, 0x19, 0x1A, 0x22, 0x2A, 0x2B} | set(range(0x30, 0x40)) | set(range(0x50, 0x70))
    for y in range(height):
        for x in range(width):
            block = blocks[(top + y) * layout["width"] + left + x]
            number = block & 0x3FF
            bank, index = (1, number - 512) if number >= 512 else (0, number)
            behavior = struct.unpack_from("<H", tiles.attributes[bank], index * 2)[0] & 0xFF
            image.alpha_composite(tiles.metatile(f"{'S' if bank else 'G'}:{index}"), (x * 16, y * 16))
            if not (block & 0xC00) and behavior not in blocked:
                encounter = behavior in recipe["encounters"]
                if behavior == ICE_BEHAVIOR:
                    cells[x, y] = "I" if encounter else "i"
                else:
                    cells[x, y] = "g" if encounter else "."
    return image, collision_layout(recipe, cells)


def build():
    from build_safari_battle import build_battle_assets
    from build_bag import build_bag

    recipes = json.loads((FEATURE / "routes.json").read_text(encoding="utf-8"))
    layouts = {entry["name"].removesuffix("_Layout"): entry for entry in json.loads(source("data/layouts/layouts.json").read_text())["layouts"]}
    (OUTPUT / "maps").mkdir(parents=True, exist_ok=True)
    generated = []
    maps = {}
    for name, recipe in recipes.items():
        image, maps[name] = build_route(recipe, layouts[recipe["layout"]])
        target = f"maps/{name}.png"
        image.save(OUTPUT / target)
        generated.append(target)
        print(f"{name}: {image.width // 16}x{image.height // 16}, start {maps[name]['start']}, grass {sum(row.count('g') for row in maps[name]['rows'])}")
    (FEATURE / "maps.json").write_text(json.dumps(maps, indent=2) + "\n", encoding="utf-8")

    for name, original in [("grass-effect.png", "tall_grass"), ("dust-effect.png", "ground_impact_dust")]:
        image = Image.open(source(f"graphics/field_effects/pics/{original}.png"))
        image.save(OUTPUT / name, transparency=0)
        generated.append(name)
    battle_files, sprite_bounds, sprite_source_hash = build_battle_assets(OUTPUT)
    generated.extend(battle_files)
    generated.append(build_bag(OUTPUT))
    manifest = []
    for name in generated:
        entry = {"file": name, "sha256": hashlib.sha256((OUTPUT / name).read_bytes()).hexdigest()}
        if name.startswith("maps/"):
            recipe = recipes[Path(name).stem]
            entry["recipeSha256"] = hashlib.sha256(json.dumps(recipe, separators=(",", ":")).encode()).hexdigest()
            entry["layoutSha256"] = hashlib.sha256(json.dumps(maps[Path(name).stem], separators=(",", ":")).encode()).hexdigest()
        manifest.append(entry)
    bounds_file = ROOT / "web/src/shared/pokemon/sprite-bounds.json"
    bounds_file.write_text(json.dumps(sprite_bounds, indent=2) + "\n", encoding="utf-8")
    bounds_hash = hashlib.sha256(json.dumps(sprite_bounds, separators=(",", ":")).encode()).hexdigest()
    metadata = {"spriteSourceSha256": sprite_source_hash, "spriteBoundsSha256": bounds_hash, "assets": manifest}
    (FEATURE / "assets.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(f"Built {len(recipes)} Emerald route maps, FireRed battle art/font/trainers, and {len(sprite_bounds)} sprite bounds.")


if __name__ == "__main__":
    build()
