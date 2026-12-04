"""Expand Hoenn from pinned Emerald maps; retain existing IDs and encounter pools."""
import json
import re
import sqlite3
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from safari_sources import ROOT, source

FEATURE = ROOT / "web/src/features/safari"
PREFIXES = ("MeteorFalls", "GraniteCave", "MtChimney", "JaggedPass", "FieryPath", "MtPyre", "AquaHideout", "SeafloorCavern", "CaveOfOrigin", "VictoryRoad", "ShoalCave", "NewMauville", "AbandonedShip", "IslandCave", "AncientTomb", "DesertRuins", "Underwater", "SealedChamber", "ScorchedSlab", "SkyPillar", "MagmaHideout", "MirageTower", "DesertUnderpass", "MarineCave", "TerraCave")
EXTRAS = ["LittlerootTown_ProfessorBirchsLab", "RustboroCity_DevonCorp_1F", "RustboroCity_DevonCorp_2F", "RustboroCity_DevonCorp_3F", "SlateportCity_OceanicMuseum_1F", "SlateportCity_OceanicMuseum_2F", "SlateportCity_Harbor", "LilycoveCity_Harbor", "MossdeepCity_SpaceCenter_1F", "MossdeepCity_SpaceCenter_2F", "MossdeepCity_StevensHouse", "Route112_CableCarStation", "MtChimney_CableCarStation", "Route119_WeatherInstitute_1F", "Route119_WeatherInstitute_2F", "Route121_SafariZoneEntrance", "Route114_FossilManiacsHouse", "Route114_FossilManiacsTunnel", "BattleFrontier_OutsideWest", "BattleFrontier_OutsideEast", "BattleFrontier_ReceptionGate", "SouthernIsland_Exterior", "SouthernIsland_Interior"]


def slug(native):
    # Region-prefix only new colliding map names; existing Hoenn IDs stay stable.
    value = re.sub(r"(?<=[a-z])(?=\d)", "-", re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "-", native)).replace("_", "-").lower()
    if native.startswith(("VictoryRoad", "SafariZone")): value = "hoenn-" + value
    return value


def requirements(native):
    if native.startswith(("BattleFrontier", "SouthernIsland", "MarineCave", "TerraCave", "Underwater_Marine", "DesertRuins", "IslandCave", "AncientTomb", "SealedChamber", "Underwater_Sealed", "Underwater_Route134")): return ["hoenn-champion"]
    if native.endswith("HallOfFame"): return ["hoenn-champion"]
    for word, task in [("Hall1", "sidney"), ("Phoebes", "sidney"), ("Hall2", "phoebe"), ("Glacias", "phoebe"), ("Hall3", "glacia"), ("Drakes", "glacia"), ("Hall4", "drake"), ("Champions", "drake")]:
        if native.startswith("EverGrandeCity_") and word in native: return ["hoenn-" + task]
    if native.startswith("EverGrandeCity_") and not "PokemonCenter" in native: return ["hoenn-victory"]
    if native.startswith(("EverGrandeCity", "VictoryRoad")): return ["hoenn-juan"]
    if native.startswith("SootopolisCity_Gym"): return ["hoenn-sky"]
    if native.startswith("SkyPillar"): return ["hoenn-origin"]
    if native.startswith(("Underwater", "SeafloorCavern", "SootopolisCity", "CaveOfOrigin")): return ["hoenn-space"]
    if native.startswith("MossdeepCity_Space"): return ["hoenn-tate"]
    if native.startswith(("MossdeepCity", "Route124", "Route125", "Route126", "Route127", "Route128", "Route129", "Route130", "Route131", "Route132", "Route133", "Route134", "PacifidlogTown", "ShoalCave")): return ["hoenn-aqua"]
    if native.startswith("AquaHideout"): return ["hoenn-magma"]
    if native.startswith("MagmaHideout"): return ["hoenn-pyre"]
    if native.startswith(("MtPyre", "LilycoveCity", "Route121", "Route122", "Route123", "SafariZone")): return ["hoenn-winona"]
    if native == "FortreeCity_Gym": return ["hoenn-scope"]
    if native.startswith(("FortreeCity", "Route120")): return ["hoenn-weather"]
    if native.startswith(("Route118", "Route119", "NewMauville")): return ["hoenn-norman"]
    if native == "PetalburgCity_Gym": return ["hoenn-flannery"]
    if native.startswith(("LavaridgeTown", "JaggedPass")): return ["hoenn-chimney"]
    if native.startswith(("MtChimney", "Route112_Cable")): return ["hoenn-meteor"]
    if native.startswith(("Route111", "Route112", "FieryPath", "Route113", "FallarborTown", "Route114", "Route115", "MeteorFalls", "MirageTower", "DesertUnderpass")): return ["hoenn-wattson"]
    if native.startswith(("MauvilleCity", "VerdanturfTown", "Route110", "Route117")): return ["hoenn-slateport"]
    if native.startswith(("SlateportCity", "Route107", "Route108", "Route109", "AbandonedShip")): return ["hoenn-brawly"]
    if native == "DewfordTown_Gym": return ["hoenn-steven"]
    if native.startswith(("DewfordTown", "Route105", "Route106", "GraniteCave")): return ["hoenn-devon"]
    if native.startswith(("RusturfTunnel", "Route116", "RustboroCity_Devon")): return ["hoenn-roxanne"]
    if native.startswith(("RustboroCity", "Route104", "PetalburgWoods")): return ["hoenn-petalburg"]
    if native.startswith(("PetalburgCity", "Route102")): return ["hoenn-rival"]
    if native == "LittlerootTown" or native.endswith("ProfessorBirchsLab"): return []
    return ["hoenn-birch"]


def build():
    old = json.loads((FEATURE / "hoenn-routes.json").read_text(encoding="utf-8"))
    old_by_native = {v["native"]: (k, v) for k, v in old.items()}
    groups = json.loads(source("data/maps/map_groups.json").read_text())
    natives = list(groups["gMapGroup_TownsAndRoutes"]) + EXTRAS
    natives += [n for group, names in groups.items() if group.startswith("gMapGroup_Indoor") for n in names if "_Gym" in n]
    natives += [n for n in groups["gMapGroup_IndoorEverGrande"] if not n.endswith(("_2F", "Elevator"))]
    natives += [n for n in groups["gMapGroup_Dungeons"] if n.startswith(PREFIXES) and "Unused" not in n]
    natives += [n for n in groups["gMapGroup_SpecialArea"] if n.startswith("SafariZone")]
    natives += ["RusturfTunnel", "PetalburgWoods"]
    natives = list(dict.fromkeys(natives))
    with ThreadPoolExecutor(max_workers=8) as pool:
        metadata = dict(zip(natives, pool.map(lambda n: json.loads(source(f"data/maps/{n}/map.json").read_text()), natives)))
    layouts = {l["id"]: l for l in json.loads(source("data/layouts/layouts.json").read_text())["layouts"] if "id" in l}
    wild = json.loads(source("src/data/wild_encounters.json").read_text())["wild_encounter_groups"][0]
    encounters = {e["map"]: e for e in wild["encounters"]}
    rates = {f["type"]: f["encounter_rates"] for f in wild["fields"]}
    with sqlite3.connect(ROOT / "web/public/pokemon.sqlite") as db:
        species = db.execute("SELECT id,name FROM pokemon WHERE id<=386 AND is_legendary=0 AND is_mythical=0").fetchall()
    names = {re.sub(r"[^A-Z0-9]", "", name.upper()): (id, name) for id, name in species}
    names.update({"NIDORANF": (29, "Nidoran♀"), "NIDORANM": (32, "Nidoran♂")})
    def pool_for(data, kind):
        counts = Counter()
        for weight, mon in zip(rates[kind], data.get(kind, {}).get("mons", [])):
            entry = names.get(mon["species"].removeprefix("SPECIES_").replace("_", ""))
            if entry: counts[entry] += weight
        return [[id, name, weight] for (id, name), weight in counts.items()]
    recipes = {}
    for native in natives:
        data = metadata[native]; layout = layouts[data["layout"]]
        previous_id, previous = old_by_native.get(native, (slug(native), {}))
        name = re.sub(r"(?<=[a-z])(?=\d)", " ", re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", native.replace("_", " · ")))
        name = re.sub(r"\b(B?\d+) F\b", r"\1F", name).replace("Pokemon", "Pokémon").replace("Hall Of Fame", "Hall of Fame")
        kind = "town" if native in groups["gMapGroup_TownsAndRoutes"] and not native.startswith(("Route", "Underwater")) else "route" if re.fullmatch(r"Route\d+", native) else "forest" if native.startswith("SafariZone") and "House" not in native else "cave" if native.startswith(PREFIXES) and not native.startswith(("MtChimney", "JaggedPass")) else "gate"
        if native in ("MtChimney", "JaggedPass", "BattleFrontier_OutsideWest", "BattleFrontier_OutsideEast", "SouthernIsland_Exterior"): kind = "route"
        first = data["warp_events"][0] if data["warp_events"] else {"x": layout["width"] // 2, "y": layout["height"] - 2}
        encounter = encounters.get(data["id"], {})
        recipe = {"native": native, "name": name, "kind": kind, "entrance": [first["x"], first["y"]], "description": f"Explore {name}. Follow marked exits and the current quest.", "pool": pool_for(encounter, "land_mons"), **previous,
                  "waterPool": pool_for(encounter, "water_mons"), "requires": requirements(native), "classicWater": True,
                  "overview": kind in ("town", "route", "forest")}
        if "_Gym" in native or native.startswith(("EverGrandeCity_", "SkyPillar")): recipe["scriptedDoorways"] = True
        if native in ("FortreeCity_Gym", "MossdeepCity_Gym", "PetalburgCity_Gym") or native.startswith(("SkyPillar", "LavaridgeTown_Gym", "SootopolisCity_Gym")): recipe["walkingConveyors"] = True
        clean = "LAYOUT_" + re.sub(r"(?<=[a-z])(?=[A-Z])", "_", native).upper() + "_CLEAN"
        if native.startswith("SkyPillar") and clean in layouts: recipe["layout"] = clean
        if native == "Route131": recipe["layout"] = "LAYOUT_ROUTE131_SKY_PILLAR"
        if native.startswith(("MarineCave", "Underwater_Marine")): recipe["landmark"] = "route-129"
        if native.startswith("TerraCave"): recipe["landmark"] = "route-114"
        recipes[previous_id] = recipe
    (FEATURE / "hoenn-routes.json").write_text(json.dumps(recipes, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Hoenn catalog: {len(recipes)} native locations.", flush=True)


if __name__ == "__main__": build()
