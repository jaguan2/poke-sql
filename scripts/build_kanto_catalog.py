"""Extend the original Kanto slice with pinned FireRed maps and encounter slots.

Run before build_region_assets.py kanto. Existing opening recipes are retained.
The application never downloads source maps or encounters at runtime.
"""
import json
import re
import sqlite3
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from safari_sources import ROOT, source

FEATURE = ROOT / "web/src/features/safari"
OPENING = {"pallet-town", "route-1", "viridian-city", "route-22", "route-2", "forest-south-gate", "viridian-forest", "forest-north-gate", "pewter-city", "route-3", "route-4", "mt-moon-1f", "mt-moon-b1f", "mt-moon-b2f", "cerulean-city"}
TOWNS = ["LavenderTown", "VermilionCity", "CeladonCity", "FuchsiaCity", "CinnabarIsland", "IndigoPlateau_Exterior", "SaffronCity"]
GATES = ["Route5_SouthEntrance", "Route6_NorthEntrance", "Route7_EastEntrance", "Route8_WestEntrance", "Route11_EastEntrance_1F", "Route12_NorthEntrance_1F", "Route15_WestEntrance_1F", "Route16_NorthEntrance_1F", "Route18_EastEntrance_1F", "Route22_NorthEntrance", "Route25_SeaCottage", "IndigoPlateau_PokemonCenter_1F", "CeladonCity_GameCorner", "FuchsiaCity_SafariZone_Entrance"]
GYMS = [f"{city}_Gym" for city in ["PewterCity", "CeruleanCity", "VermilionCity", "CeladonCity", "FuchsiaCity", "SaffronCity", "CinnabarIsland", "ViridianCity"]]
PREFIXES = ["SSAnne", "UndergroundPath", "DiglettsCave", "VictoryRoad", "RocketHideout", "SilphCo", "PokemonMansion", "SafariZone", "CeruleanCave", "PokemonLeague", "RockTunnel", "SeafoamIslands", "PokemonTower", "PowerPlant"]
ALIASES = {"IndigoPlateau_Exterior": "indigo-plateau", "Route25_SeaCottage": "sea-cottage", "FuchsiaCity_SafariZone_Entrance": "kanto-safari-entrance", "PokemonLeague_HallOfFame": "hall-of-fame", **{native: f"{city}-gym" for native, city in zip(GYMS, ["pewter", "cerulean", "vermilion", "celadon", "fuchsia", "saffron", "cinnabar", "viridian"])}}


def slug(native):
    return ALIASES.get(native, re.sub(r"(?<=[a-z])(?=\d)", "-", re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "-", native)).replace("_", "-").lower())


def requirement(native):
    if native.startswith("CeruleanCave") or native.endswith("HallOfFame"): return ["champion"]
    for room, task in [("Brunos", "lorelei"), ("Agathas", "bruno"), ("Lances", "agatha"), ("Champions", "lance")]:
        if room in native: return [task]
    if native.startswith(("IndigoPlateau", "PokemonLeague")): return ["victory"]
    if native.startswith(("VictoryRoad", "Route23", "Route22_North")): return ["earth"]
    if native == "ViridianCity_Gym": return ["cinnabar"]
    if native == "CinnabarIsland_Gym": return ["mansion"]
    if native.startswith("PokemonMansion"): return ["saffron"]
    if native == "SaffronCity_Gym": return ["silph"]
    if native.startswith(("SilphCo", "CinnabarIsland", "SeafoamIslands", "Route19", "Route20", "Route21", "PowerPlant")): return ["safari"]
    if native.startswith(("SafariZone", "FuchsiaCity_Safari")): return ["fuchsia"]
    if native.startswith(("SaffronCity", "Route5_South", "Route6_North", "Route7_East", "Route8_West")): return ["tower"]
    if native.startswith(("FuchsiaCity", "Route12", "Route13", "Route14", "Route15", "Route16", "Route17", "Route18")): return ["tower"]
    if native.startswith("RocketHideout"): return ["celadon"]
    if native.startswith("PokemonTower") and native not in ["PokemonTower_1F", "PokemonTower_2F"]: return ["hideout"]
    if native.startswith(("CeladonCity", "LavenderTown", "PokemonTower", "Route7", "Route8", "UndergroundPath_West", "UndergroundPath_East")): return ["rock-tunnel"]
    if native.startswith(("RockTunnel", "Route9", "Route10")): return ["surge"]
    if native.startswith("SSAnne"): return ["bill"]
    if native.endswith("_Gym"): return ["cerulean"]
    return ["cerulean"]


def build():
    old = json.loads((FEATURE / "kanto-routes.json").read_text(encoding="utf-8"))
    recipes = {id: recipe for id, recipe in old.items() if id in OPENING}
    groups = json.loads(source("data/maps/map_groups.json", "firered").read_text())
    natives = TOWNS + GATES + GYMS
    natives += [n for n in groups["gMapGroup_TownsAndRoutes"] if re.fullmatch(r"Route(?:[5-9]|1\d|2[0-5])(?:_(?:North|South))?", n) and n != "Route22"]
    natives += [n for n in groups["gMapGroup_Dungeons"] if any(n.startswith(p) for p in PREFIXES) and not n.endswith("Elevator")]
    natives = list(dict.fromkeys(natives))
    with ThreadPoolExecutor(max_workers=8) as pool:
        metadata = dict(zip(natives, pool.map(lambda n: json.loads(source(f"data/maps/{n}/map.json", "firered").read_text()), natives)))
    layouts = {l["id"]: l for l in json.loads(source("data/layouts/layouts.json", "firered").read_text())["layouts"] if "id" in l}
    wild = json.loads(source("src/data/wild_encounters.json", "firered").read_text())["wild_encounter_groups"][0]
    encounters = {e["map"]: e for e in reversed(wild["encounters"]) if e["base_label"].endswith("_FireRed")}
    rates = {f["type"]: f["encounter_rates"] for f in wild["fields"]}
    with sqlite3.connect(ROOT / "web/public/pokemon.sqlite") as db:
        species = db.execute("SELECT id,name FROM pokemon WHERE id<=151 AND is_legendary=0 AND is_mythical=0").fetchall()
    names = {re.sub(r"[^A-Z0-9]", "", name.upper()): (id, name) for id, name in species}
    names.update({"NIDORANF": (29, "Nidoran♀"), "NIDORANM": (32, "Nidoran♂")})
    mansion_script = source("data/scripts/pokemon_mansion.inc", "firered").read_text()
    labels = {name: int(value, 16) for name, value in re.findall(r"#define\s+(METATILE_\w+)\s+(0x[0-9A-Fa-f]+)", source("include/constants/metatile_labels.h", "firered").read_text())}

    def pool_for(data, kind):
        counts = Counter()
        for weight, mon in zip(rates[kind], data.get(kind, {}).get("mons", [])):
            entry = names.get(mon["species"].removeprefix("SPECIES_").replace("_", ""))
            if entry: counts[entry] += weight
        return [[id, name, weight] for (id, name), weight in counts.items()]

    for native in natives:
        data = metadata[native]
        layout = layouts[data["layout"]]
        id = slug(native)
        name = native.replace("_", " · ")
        name = re.sub(r"(?<=[a-z])(?=\d)", " ", re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", name))
        name = name.replace("SSAnne", "S.S. Anne").replace("Pokemon", "Pokémon").replace("Silph Co", "Silph Co.")
        name = re.sub(r"\b(B?\d+) F\b", r"\1F", name)
        if native in TOWNS and native != "SaffronCity_Connection": kind = "town"
        elif re.fullmatch(r"Route\d+(?:_(?:North|South))?", native) or native == "SaffronCity_Connection": kind = "route"
        elif native.startswith("SafariZone") and "House" not in native: kind = "forest"
        elif native.startswith(("RockTunnel", "DiglettsCave", "VictoryRoad", "SeafoamIslands", "CeruleanCave", "PowerPlant", "PokemonMansion", "PokemonTower")): kind = "cave"
        else: kind = "gate"
        if id in recipes: raise ValueError(f"Duplicate Kanto map ID: {id}")
        first = data["warp_events"][0] if data["warp_events"] else {"x": layout["width"] // 2, "y": layout["height"] - 2}
        encounter = encounters.get(data["id"], {})
        recipes[id] = {"native": native, "name": name, "kind": kind, "entrance": [first["x"], first["y"]],
                       "description": f"Explore {name}. Follow marked exits and the current quest.",
                       "pool": pool_for(encounter, "land_mons"), "waterPool": pool_for(encounter, "water_mons"),
                       "requires": requirement(native), "overview": kind not in ["gate"] and not re.search(r"_[B\d]+F$", native)}
        if native.startswith("RocketHideout"):
            recipes[id]["walkingConveyors"] = True
        if native.startswith("PokemonLeague"):
            recipes[id]["scriptedDoorways"] = True
        if native.startswith("PokemonMansion"):
            floor = native.split("_")[1]
            opened = {}
            for section in re.findall(r"PokemonMansion_EventScript_(?:Press|Reset)Switch_" + floor + r"::(.*?)(?=\n\w+::|\Z)", mansion_script, re.S):
                for x, y, label in re.findall(r"setmetatile\s+(\d+),\s*(\d+),\s*(METATILE_\w*Floor\w*),\s*0", section):
                    opened[int(x), int(y)] = {"x": int(x), "y": int(y), "metatile": labels[label]}
            recipes[id]["scriptedOpenTiles"] = list(opened.values())
    (FEATURE / "kanto-routes.json").write_text(json.dumps(recipes, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Kanto catalog: {len(recipes)} native locations; {len(natives)} beyond the opening slice.", flush=True)


if __name__ == "__main__":
    build()
