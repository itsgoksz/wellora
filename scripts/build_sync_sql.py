#!/usr/bin/env python3
"""Writes supabase/food_items_reference_sync.sql: brings the live public.food_items table in line with the app's
bundled data (rows removed as unreliable, reference foods added, units relabelled). Needs the pre-reference
backups (offlineFoodDb.bak.json / extraFoods.bak.json) to know what was removed."""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
D = ROOT / "frontend/src/data"
S = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/private/tmp/claude-501/s/123855860026/scratchpad")
load = lambda p: json.loads(p.read_text(encoding="utf-8"))
old = {x["n"]: x for x in load(S / "offlineFoodDb.bak.json") + load(S / "extraFoods.bak.json")}
new = {x["n"]: x for x in load(D / "offlineFoodDb.json") + load(D / "extraFoods.json")}
removed = sorted(n for n in old if n not in new)
changed = sorted(n for n in new if n in old and new[n].get("cat") != "reference"
                 and (new[n]["u"] != old[n]["u"] or round(new[n]["cal"]) != round(old[n]["cal"])))
added = sorted(n for n in new if new[n].get("cat") == "reference")
q = lambda s: "'" + s.replace("'", "''") + "'"

def row(n):
    x = new[n]
    ref = x.get("cat") == "reference"
    diet = {"non_veg": "non_veg", "egg": "egg"}.get(x.get("diet"), "veg")
    return "  (%s, %s, %s, %s, %d, %s, %s, %s, %s, ARRAY[%s], false, %s)" % (
        q(n), q("replacement" if ref else (x.get("cat") or "replacement")), q(x["u"]), q(x["u"]), round(x["cal"]),
        x["p"], x["c"], x["f"], x["fb"], q(diet), q("wellora_estimated" if x.get("est") or not ref else "wellora_reference"))

COLS = "(food_name, category, serving_unit, default_unit, calories, protein, carbs, fats, fibre, diet_tags, is_verified, source)"
UP = "on conflict (food_name) do update set calories = excluded.calories, protein = excluded.protein, carbs = excluded.carbs, fats = excluded.fats, fibre = excluded.fibre, serving_unit = excluded.serving_unit, default_unit = excluded.default_unit;"
out = [
    "-- Syncs public.food_items with the app's bundled food data. Run in the Supabase SQL editor, in this order.",
    f"-- A) preview: shows how many of the {len(removed)} unreliable rows exist in your table.",
    "select count(*) as rows_to_delete from public.food_items where food_name in (",
    ",\n".join("  " + q(n) for n in removed), ");",
    "",
    "-- B) delete rows whose serving size is unknown or whose numbers contradict themselves.",
    "delete from public.food_items where food_name in (",
    ",\n".join("  " + q(n) for n in removed), ");",
    "",
    f"-- C) add the {len(added)} reference foods and relabel {len(changed)} rows to a sensible unit (upsert, safe to re-run).",
    "-- Reference foods carry their default portion here; the app itself uses per-100 g values and real portions.",
    f"insert into public.food_items {COLS} values",
    ",\n".join(row(n) for n in added + changed), UP, "",
]
(ROOT / "supabase/food_items_reference_sync.sql").write_text("\n".join(out), encoding="utf-8")
print(f"delete {len(removed)}, add {len(added)}, relabel {len(changed)}")
