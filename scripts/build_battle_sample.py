"""Bundle Kanto battle stats and FireRed level-up attacks for the opening sample.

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
        moves = {int(r["id"]): {"name": names[int(r["id"])], "type": types[int(r["type_id"])], "power": int(r["power"]), "category": "physical" if r["damage_class_id"] == "2" else "special"}
                 for r in rows("moves.csv") if r["power"] and int(r["power"]) > 0 and r["damage_class_id"] in ("2", "3") and int(r["type_id"]) in types}
        learnsets = {id: set() for id in range(1, 152)}
        for r in rows("pokemon_moves.csv"):
            id, move = int(r["pokemon_id"]), int(r["move_id"])
            if id in learnsets and r["version_group_id"] == "7" and r["pokemon_move_method_id"] == "1" and move in moves:
                learnsets[id].add((int(r["level"]), move))
        pokemon = {}
        for id, name, hp, attack, defense, spa, spd, speed, parent in con.execute("SELECT id,name,hp,attack,defense,special_attack,special_defense,speed,evolves_from_id FROM pokemon WHERE id<=151"):
            pokemon[id] = {"name": name, "hp": hp, "attack": attack, "defense": defense, "special_attack": spa, "special_defense": spd, "speed": speed,
                           "parent": parent, "types": [types[t[0]] for t in con.execute("SELECT type_id FROM pokemon_types WHERE pokemon_id=? ORDER BY slot", (id,))],
                           "learnset": [{"level": level, "move": move} for level, move in sorted(learnsets[id])]}
        used = {r["move"] for p in pokemon.values() for r in p["learnset"]}
        factors = {f"{types[a]}:{types[d]}": factor for a, d, factor in con.execute("SELECT attacking_type_id,defending_type_id,damage_factor FROM type_matchups")}
    output = ROOT / "web/src/features/battle/battle-data.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"version": 1, "sources": sources, "pokemon": pokemon, "moves": {id: moves[id] for id in sorted(used)}, "factors": factors}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Bundled {len(pokemon)} Kanto species and {len(used)} level-up attacks.")


if __name__ == "__main__":
    build()
