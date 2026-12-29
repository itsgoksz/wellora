#!/usr/bin/env python3
"""
Writes supabase/food_items_update.sql: brings the live food_items table in line with the app's corrected food data.

  python3 scripts/build_food_update_sql.py <folder with the old offlineFoodDb.json and extraFoods.json>

Add a second argument to name the output file (default food_items_update.sql).
Rows the app dropped are removed, corrected and new dishes are written over the old ones. Safe to run again.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIELDS = ("u", "cal", "p", "c", "f", "fb", "est", "cat")


def load(d):
    return {x["n"]: x for f in ("extraFoods.json", "offlineFoodDb.json") for x in json.loads((Path(d) / f).read_text(encoding="utf-8"))}


def q(s):
    return "'" + str(s).replace("'", "''") + "'"


def main():
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    old, new = load(sys.argv[1]), load(ROOT / "frontend/src/data")
    gone = sorted(old.keys() - new.keys())
    # names an edited dish took over: the app already hides these, the server list should not offer them either
    gone += sorted({r for x in new.values() for r in x.get("replaces") or [] if x.get("recipe") and r not in new} - set(gone))
    rows = sorted(n for n, x in new.items() if n not in old or any(x.get(k) != old[n].get(k) for k in FIELDS))

    def row(n):
        x = new[n]
        diet = x.get("diet") if x.get("diet") in ("non_veg", "egg") else "veg"
        src = "official_chain" if x.get("off") else "wellora_estimated" if x.get("est") else "wellora_reference"
        return (f"  ({q(n)}, {q(x.get('cat') or 'general')}, {q(x['u'])}, {q(x['u'])}, {round(x['cal'])}, {x['p']}, {x['c']}, {x['f']}, "
                f"{x.get('fb') or 0}, ARRAY[{q(diet)}], false, {q(src)})")

    sql = [
        "-- Run once in the Supabase SQL editor. Corrects the food values the server search returns.",
        f"-- Removes {len(gone)} wrong or duplicate rows, writes {len(rows)} corrected or new dishes. All or nothing.",
        "begin;",
        "delete from public.food_items where source is distinct from 'openfoodfacts' and food_name in (",
        ",\n".join("  " + q(n) for n in gone), ");",
        "insert into public.food_items (food_name, category, serving_unit, default_unit, calories, protein, carbs, fats, fibre, diet_tags, is_verified, source) values",
        ",\n".join(row(n) for n in rows),
        "on conflict (food_name) do update set " + ", ".join(f"{c} = excluded.{c}" for c in (
            "category", "serving_unit", "default_unit", "calories", "protein", "carbs", "fats", "fibre", "diet_tags", "source")) + ";",
        "commit;", "",
    ]
    name = sys.argv[2] if len(sys.argv) == 3 else "food_items_update.sql"
    if not gone:  # nothing to remove: an empty list is not valid SQL
        sql = [x for i, x in enumerate(sql) if i not in (3, 4, 5)]
    (ROOT / "supabase" / name).write_text("\n".join(sql), encoding="utf-8")
    print(f"remove {len(gone)}, write {len(rows)} -> supabase/{name}")


if __name__ == "__main__":
    main()
