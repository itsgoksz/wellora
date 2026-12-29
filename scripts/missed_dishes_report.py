#!/usr/bin/env python3
"""
Ranks the most-missed dishes and shows which ones the app still lacks.

1. In Supabase, run:  select * from public.most_missed_dishes;   and download the result as CSV.
2. python3 scripts/missed_dishes_report.py path/to/that.csv

Dishes that have been added since are listed separately, so they can be marked done.
Add the missing ones as a recipe line in scripts/add_recipe_dishes.py and run that script.
"""
import csv
import json
import re
import sys
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "frontend" / "src" / "data"


def words(t):
    return {re.sub(r"(es|s)$", "", w) for w in re.split(r"[^a-z0-9]+", t.lower()) if len(w) > 2 and w not in ("with", "and", "the")}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    foods = [x for f in ("offlineFoodDb.json", "extraFoods.json") for x in json.loads((D / f).read_text(encoding="utf-8"))]
    aliases = {a.lower() for x in foods for a in [x["n"], *(x.get("aliases") or [])]}
    names = [words(x["n"]) for x in foods]
    todo, done = [], []
    with open(sys.argv[1], encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            n = row["name"].strip().lower()
            have = n in aliases or any(words(n) and words(n) <= k for k in names)
            (done if have else todo).append((int(float(row.get("score") or row.get("searches") or 1)), n))
    print(f"{len(todo)} dishes to add, most wanted first")
    for score, n in sorted(todo, reverse=True)[:100]:
        print(f"{score:6}  {n}")
    if done:
        quoted = ", ".join("'" + n.replace("'", "''") + "'" for _, n in done)
        print(f"\n{len(done)} already in the app. To clear them:\nupdate public.missed_foods set done = true where name in ({quoted});")


if __name__ == "__main__":
    main()
