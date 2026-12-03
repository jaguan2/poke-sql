"""Bundle unconditional level-up evolution rules from the cached PokeAPI CSV.

Capture history stays immutable; these profiles describe an owned Pokémon's
current species. Complex/item/trade evolutions deliberately have no rule here.
"""
import csv
import hashlib
import json
import sqlite3
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "data/raw/pokemon_evolution.csv"
SOURCE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_evolution.csv"


def build():
    if not CACHE.exists():
        urllib.request.urlretrieve(SOURCE, CACHE)
    with sqlite3.connect((ROOT / "web/public/pokemon.sqlite").as_uri() + "?mode=ro", uri=True) as db:
        profiles = {row[0]: dict(zip(("id", "name", "type1", "type2", "generationId", "heightM", "weightKg"), row))
                    for row in db.execute("SELECT id, name, type1, type2, generation_id, height_m, weight_kg FROM pokedex")}
        parents = dict(db.execute("SELECT id, evolves_from_id FROM pokemon WHERE evolves_from_id IS NOT NULL"))
    rules = []
    with CACHE.open(encoding="utf-8", newline="") as source:
        for row in csv.DictReader(source):
            target = int(row["evolved_species_id"])
            # A rule is supported only when level is its sole requirement.
            allowed = {"id", "evolved_species_id", "evolution_trigger_id", "minimum_level", "version_group_id", "is_default"}
            booleans = {"needs_overworld_rain", "turn_upside_down", "needs_multiplayer", "near_special_rock"}
            additional = any(value != "" and not (key in booleans and value == "0") for key, value in row.items() if key not in allowed)
            if row.get("is_default", "1") != "1" or row["evolution_trigger_id"] != "1" or not row["minimum_level"] or additional or target not in profiles:
                continue
            rules.append({"from": parents[target], "level": int(row["minimum_level"]), "pokemon": profiles[target]})
    # Branches require a choice/condition, never silently choose one.
    rules = list({(rule["from"], rule["pokemon"]["id"], rule["level"]): rule for rule in rules}.values())
    counts = {rule["from"]: sum(other["from"] == rule["from"] for other in rules) for rule in rules}
    rules = [rule for rule in rules if counts[rule["from"]] == 1]
    destination = ROOT / "web/src/features/pc/level-evolutions.json"
    destination.write_text(json.dumps({"source": SOURCE, "sourceSha256": hashlib.sha256(CACHE.read_bytes()).hexdigest(), "rules": rules}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Bundled {len(rules)} unconditional level evolutions")


if __name__ == "__main__":
    build()
