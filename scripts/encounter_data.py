"""SQL research data from the same committed recipes used by exploration."""
import json
from pathlib import Path

SOURCE = Path(__file__).resolve().parent.parent / "web/src/features/safari"


def load(name):
    return json.loads((SOURCE / f"{name}.json").read_text(encoding="utf-8"))


def populate_encounters(con):
    water = load("water-pools")
    honey = load("honey-tree-pool")
    con.executescript("""
        CREATE TABLE locations (id TEXT PRIMARY KEY, name TEXT NOT NULL, region TEXT NOT NULL);
        CREATE TABLE encounters (
            id INTEGER PRIMARY KEY, location_id TEXT NOT NULL REFERENCES locations(id),
            pokemon_id INTEGER NOT NULL REFERENCES pokemon(id), method TEXT NOT NULL,
            base_chance REAL, task_id TEXT
        );
        CREATE VIEW encounter_locations AS
        SELECT l.region, l.name AS location, p.name AS pokemon_name, e.method,
               e.base_chance, l.id AS location_id, p.id AS pokemon_id, e.task_id
        FROM encounters e JOIN locations l ON l.id=e.location_id JOIN pokemon p ON p.id=e.pokemon_id;
    """)
    for region in ("kanto", "hoenn", "johto", "sinnoh"):
        recipes, maps = load(f"{region}-routes"), load(f"{region}-maps")
        for id, recipe in recipes.items():
            con.execute("INSERT INTO locations VALUES (?,?,?)", (id, recipe["name"], region.title()))
            native = recipe.get("native", "")
            method = "Underwater" if native.startswith("Underwater") or "_Underwater" in native else "Cave" if recipe["kind"] == "cave" else "Snow" if recipe["kind"] == "snow" else "Sand" if recipe["kind"] == "sand" else "Grass"
            pools = [(method, recipe["pool"])]
            if any("~" in row for row in maps[id]["rows"]):
                pools.append(("Surf", recipe.get("waterPool", water["coast"].get(id, water["inland"][region]))))
            if recipe.get("honeyTree"):
                pools.append(("Honey Tree", honey))
            for method, pool in pools:
                total = sum(float(p[2]) for p in pool if float(p[2]) > 0)
                for pokemon_id, _, weight in pool:
                    if float(weight) > 0:
                        con.execute("INSERT INTO encounters(location_id,pokemon_id,method,base_chance) VALUES (?,?,?,?)", (id, pokemon_id, method, float(weight) / total))
    stories = {**load("kanto-story"), **load("hoenn-story"), **load("johto-story"), **load("opening-encounters")}
    for task, story in stories.items():
        choices = story.get("choices", [[story["pokemon"]["id"], story["pokemon"]["name"]]])
        for pokemon_id, _ in choices:
            con.execute("INSERT INTO encounters(location_id,pokemon_id,method,task_id) VALUES (?,?,?,?)", (story["location"], pokemon_id, "Gift" if "choices" in story else "Research", task))
