"""Bundle level-up moves and battle stats from the local Pokédex.

Raw PokeAPI CSVs are cached only at build time. The application loads a small
JSON artifact, not the full move/learnset database or a network API.
"""
import csv
import hashlib
import json
import sqlite3
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = ("moves.csv", "move_names.csv", "pokemon_moves.csv")


def build():
    sources = {}
    def rows(name):
        path = ROOT / "data/raw" / name
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            partial = path.with_suffix(".download")
            try:
                with urllib.request.urlopen(f"https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/{name}", timeout=60) as response, partial.open("wb") as output:
                    while chunk := response.read(1024 * 1024): output.write(chunk)
                partial.replace(path)
            finally:
                partial.unlink(missing_ok=True)
        sources[name] = hashlib.sha256(path.read_bytes()).hexdigest()
        with path.open(encoding="utf-8", newline="") as stream:
            yield from csv.DictReader(stream)
    names = {int(r["move_id"]): r["name"] for r in rows("move_names.csv") if r["local_language_id"] == "9"}
    with sqlite3.connect(ROOT / "web/public/pokemon.sqlite") as con:
        types = dict(con.execute("SELECT id,name FROM types"))
        # Small explicit effect vocabulary. Attacks without a supported effect
        # use their direct power only. Keep existing FireRed levels for Kanto.
        effects = {
            "lower-attack": [45, 204, 297], "lower-defense": [39, 43, 103],
            "raise-attack": [14, 74, 96, 336], "raise-defense": [106, 110, 111, 151],
            "poison": [40, 77, 92, 123, 124, 139, 188, 398],
            "burn": [52, 53, 126, 172, 261, 436, 503],
            "paralysis": [34, 78, 84, 85, 86, 87, 137, 209, 422],
            "slow": [61, 81, 145, 196, 317], "heal": [105, 135, 208, 234, 235, 236, 355],
            "drain": [71, 72, 141, 202, 409, 577],
        }
        effect = {mid: kind for kind, ids in effects.items() for mid in ids}
        moves = {}
        for r in rows("moves.csv"):
            mid, power = int(r["id"]), int(r["power"] or 0)
            if int(r["type_id"]) not in types or mid not in names or not r["pp"]:
                continue
            if not power and mid not in effect:
                continue
            moves[mid] = {
                "name": names[mid], "type": types[int(r["type_id"])], "power": power,
                "category": {"1": "status", "2": "physical", "3": "special"}[r["damage_class_id"]],
                "pp": int(r["pp"]), "accuracy": int(r["accuracy"] or 0) or 100,
                "priority": int(r["priority"]), "effect": effect.get(mid, ""),
                "chance": int(r["effect_chance"] or 100) if mid in effect else 0,
            }
        learnsets = {id: {} for id in range(1, 1026)}
        for r in rows("pokemon_moves.csv"):
            id, move, group = int(r["pokemon_id"]), int(r["move_id"]), int(r["version_group_id"])
            if id not in learnsets or r["pokemon_move_method_id"] != "1" or move not in moves:
                continue
            if group == 7 and id <= 151 or group == 10 and 151 < id <= 493 or id > 493 and group <= 27:
                learnsets[id].setdefault(group, set()).add((int(r["level"]), move))
        pokemon = {}
        for id, name, hp, attack, defense, spa, spd, speed, parent in con.execute("SELECT id,name,hp,attack,defense,special_attack,special_defense,speed,evolves_from_id FROM pokemon WHERE id<=1025 ORDER BY id"):
            groups = learnsets[id]
            levels = groups[max(groups)] if groups else set()
            pokemon[id] = {"name": name, "hp": hp, "attack": attack, "defense": defense, "special_attack": spa, "special_defense": spd, "speed": speed,
                           "parent": parent, "types": [types[t[0]] for t in con.execute("SELECT type_id FROM pokemon_types WHERE pokemon_id=? ORDER BY slot", (id,))],
                           "learnset": [{"level": level, "move": move} for level, move in sorted(levels)]}
        used = {r["move"] for p in pokemon.values() for r in p["learnset"]}
        factors = {f"{types[a]}:{types[d]}": factor for a, d, factor in con.execute("SELECT attacking_type_id,defending_type_id,damage_factor FROM type_matchups")}
    output = ROOT / "web/src/shared/pokemon/battle-data.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"version": 1, "sources": sources, "pokemon": pokemon, "moves": {id: moves[id] for id in sorted(used)}, "factors": factors}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Bundled {len(pokemon)} species and {len(used)} level-up moves.")


if __name__ == "__main__":
    build()
