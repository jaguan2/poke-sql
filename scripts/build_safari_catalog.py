"""Build ordinary Safari visitors from the bundled Pokédex; no network requests."""
import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def habitat(types, recorded):
    if "ice" in types: return "tundra"
    if "water" in types: return "coast" if recorded == "sea" else "wetlands"
    if "fire" in types: return "volcano"
    if "ghost" in types or "dark" in types: return "cave"
    if "ground" in types: return "desert"
    if "rock" in types or "steel" in types or recorded == "mountain": return "ridge"
    if "grass" in types or "bug" in types or recorded == "forest": return "forest"
    return "meadow"


def build():
    with sqlite3.connect(ROOT / "web/public/pokemon.sqlite") as con:
        rows = con.execute("""SELECT p.id,p.name,p.generation_id,p.habitat,d.type1,d.type2,p.total_stats,
            NOT EXISTS(SELECT 1 FROM encounters e WHERE e.pokemon_id=p.id)
            FROM pokemon p JOIN pokedex d ON d.id=p.id
            WHERE p.is_legendary=0 AND p.is_mythical=0 ORDER BY p.id""").fetchall()
    catalog = [{"id": id, "name": name, "generation": generation, "habitat": habitat((type1,type2), recorded),
                "weight": 1 if stats >= 500 else 3, "missing": bool(missing)}
               for id,name,generation,recorded,type1,type2,stats,missing in rows]
    target = ROOT / "web/src/features/safari/safari-visitors.json"
    target.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Built {len(catalog)} ordinary Safari visitors across all nine generations.")


if __name__ == "__main__":
    build()
