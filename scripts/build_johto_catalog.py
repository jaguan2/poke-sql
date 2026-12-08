"""Expand Johto using pinned Crystal maps and daytime encounter tables.

Existing location IDs and curated grass pools are retained. Native map scripts
are adapted into SQL milestones; this does not emulate Crystal's battle engine.
"""
import json
import re
import sqlite3
from collections import Counter
from safari_sources import ROOT, source

FEATURE = ROOT / "web/src/features/safari"
PREFIXES = ("SproutTower", "UnionCave", "SlowpokeWell", "RuinsOfAlph", "BurnedTower", "TinTower", "OlivineLighthouse", "MountMortar", "DarkCave", "TeamRocketBase", "RadioTower", "GoldenrodUnderground", "IcePath", "DragonsDen", "WhirlIsland", "SilverCaveRoom", "SilverCaveItem")
EXTRAS = {"ElmsLab", "MrPokemonsHouse", "DanceTheater", "CianwoodPharmacy", "EcruteakTinTowerEntrance", "WiseTriosRoom", "DragonShrine", "TohjoFalls", "VictoryRoad", "VictoryRoadGate", "Route23", "IndigoPlateauPokecenter1F", "WillsRoom", "KogasRoom", "BrunosRoom", "KarensRoom", "LancesRoom", "HallOfFame", "MahoganyMart1F"}
GYMS = {"VioletGym", "AzaleaGym", "GoldenrodGym", "EcruteakGym", "CianwoodGym", "OlivineGym", "MahoganyGym", "BlackthornGym1F", "BlackthornGym2F"}


def text(path):
    return source(path, "crystal").read_text(encoding="utf-8")


def slug(name):
    return re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[a-z])(?=\d)", "-", name).lower()


def requirements(native):
    if native == "DarkCaveBlackthornEntrance": return ["johto-ice"]
    if native == "DarkCaveVioletEntrance": return ["johto-mr-pokemon"]
    if native == "HallOfFame" or native.startswith("SilverCave") or native == "Route28": return ["johto-champion"]
    league = ["WillsRoom", "KogasRoom", "BrunosRoom", "KarensRoom", "LancesRoom"]
    if native in league: return ["johto-" + ["victory", "will", "koga", "bruno", "karen"][league.index(native)]]
    if native.startswith(("Route23", "Route26", "Route27", "Tohjo", "VictoryRoad", "Indigo")): return ["johto-dragon"]
    if native.startswith(("Blackthorn", "DragonsDen", "DragonShrine", "Route45")): return ["johto-ice"]
    if native.startswith(("IcePath", "Route44")): return ["johto-radio"]
    if native.startswith("RadioTower") or native.startswith("GoldenrodUnderground"): return ["johto-pryce"]
    if native.startswith(("Mahogany", "Route43", "LakeOfRage", "TeamRocket")): return ["johto-jasmine"]
    if native.startswith(("Route42", "MountMortar")): return ["johto-morty"]
    if native.startswith(("Cianwood", "Route40", "Route41", "WhirlIsland")): return ["johto-lighthouse"]
    if native.startswith(("Olivine", "Route38", "Route39")): return ["johto-morty"]
    if native.startswith(("Ecruteak", "BurnedTower", "TinTower", "DanceTheater", "Route37")): return ["johto-sudowoodo"]
    if native.startswith(("Route35", "Route36", "NationalPark")): return ["johto-whitney"]
    if native.startswith(("Goldenrod", "Route34")): return ["johto-ilex"]
    if native.startswith("Ilex"): return ["johto-bugsy"]
    if native.startswith(("Azalea", "Slowpoke", "UnionCave", "Route32", "Route33", "RuinsOfAlph")): return ["johto-falkner"]
    if native.startswith(("Violet", "SproutTower", "Route31")): return ["johto-mr-pokemon"]
    return []


def build():
    path = FEATURE / "johto-routes.json"
    old = json.loads(path.read_text(encoding="utf-8"))
    ids = {recipe["native"]: id for id, recipe in old.items()}
    headers = re.findall(r"^\s*map (\w+), TILESET_\w+, (\w+), LANDMARK_(\w+), (?:RADIO_TOWER_MUSIC \| )?MUSIC_\w+,", text("data/maps/maps.asm"), re.M)
    constants = dict(re.findall(r"map_attributes (\w+), (\w+),", text("data/maps/attributes.asm")))
    landmarks = {name.upper(): name for name in re.findall(r"\tlandmark\s+-?\d+,\s*-?\d+,\s*(\w+)Name", text("data/maps/landmarks.asm"))}
    outdoors = {"NewBarkTown", "CherrygroveCity", "VioletCity", "AzaleaTown", "GoldenrodCity", "EcruteakCity", "OlivineCity", "CianwoodCity", "MahoganyTown", "BlackthornCity", "LakeOfRage", "NationalPark", "SilverCaveOutside"}
    outdoors.update(f"Route{i}" for i in range(26, 47))
    selected = [(name, env, landmark) for name, env, landmark in headers if name in outdoors | EXTRAS | GYMS or name.startswith(PREFIXES) or name.endswith("Gate") and any(name.startswith(f"Route{i}") for i in range(29, 47)) or name in ids]
    # Puzzle preview rooms are reached by Crystal's picture UI, not walking.
    selected = [entry for entry in selected if not entry[0].endswith(("Puzzle", "WordRoom", "ItemRoom")) and "Beta" not in entry[0]]
    occupied = {id for region in ("kanto", "hoenn", "sinnoh") for id in json.loads((FEATURE / f"{region}-routes.json").read_text())}
    for name, *_ in selected:
        if name not in ids:
            candidate = slug(name)
            ids[name] = "johto-" + candidate if candidate in occupied else candidate
    con = sqlite3.connect(ROOT / "web/public/pokemon.sqlite")
    pokemon = {re.sub(r"[^A-Z0-9]", "", name.upper()): (id, name) for id, name in con.execute("SELECT id,name FROM pokemon WHERE id<=251")}
    con.close()
    pokemon["NIDORANF"] = (29, "Nidoran♀")
    pokemon["NIDORANM"] = (32, "Nidoran♂")
    def wild(kind, weights):
        result = {}
        for filename in (f"data/wild/johto_{kind}.asm", f"data/wild/kanto_{kind}.asm"):
            for constant, body in re.findall(rf"def_{kind}_wildmons (\w+)\s+(.*?)end_{kind}_wildmons", text(filename), re.S):
                rows = re.findall(r"\bdb\s+\d+,\s*(\w+)", body)
                rows = rows[7:14] if kind == "grass" else rows
                totals = Counter()
                for species, weight in zip(rows, weights): totals[species] += weight
                result[constant] = [[*pokemon[re.sub(r"[^A-Z0-9]", "", species)], weight] for species, weight in totals.items()]
        return result
    grass, water = wild("grass", [30,30,20,10,5,4,1]), wild("water", [60,30,10])
    recipes = {}
    for name, env, landmark in selected:
        id = ids[name]
        kind = "town" if name in outdoors and env == "TOWN" else "route" if env == "ROUTE" else "forest" if name == "IlexForest" else "cave" if env in ("CAVE", "DUNGEON") else "gate"
        constant = constants[name]
        recipe = {"native": name, "name": re.sub(r"(?<=[a-z])(?=[A-Z0-9])|(?<=[0-9])(?=[A-Z])", " ", name), "kind": kind, "entrance": [4,4], "description": "Explore this Crystal location and follow the regional SQL research quest.", "pool": grass.get(constant, [])}
        recipe.update(old.get(id, {}))
        recipe["requires"] = requirements(name)
        recipe["waterPool"] = water.get(constant, [])
        recipe["overview"] = name in outdoors or name in ("IlexForest", "UnionCave1F", "BurnedTower1F", "TinTower1F", "IcePath1F", "WhirlIslandNW", "RuinsOfAlphOutside", "DarkCaveVioletEntrance")
        # The shared Indigo approach sits on Crystal's Kanto town-map page.
        recipe["mapPoint"] = "NewBarkTown" if name.startswith(("Route23", "Route26", "Route27", "Tohjo", "VictoryRoad", "Indigo")) or name.endswith("sRoom") or name == "HallOfFame" else "SilverCave" if name.startswith("SilverCave") or name == "Route28" else landmarks.get(landmark.replace("_", ""), "NewBarkTown")
        recipes[id] = recipe
    path.write_text(json.dumps(recipes, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
    print(f"Johto: {len(recipes)} native locations; {len(old)} existing IDs retained.")


if __name__ == "__main__":
    build()
