#!/usr/bin/env python3
"""
READ-ONLY audit: compares every copy of the food data against the master and reports differences.
It never modifies, creates or deletes anything in the project (only writes a report if you pass --out).

  python3 scripts/compare_food_copies.py            # summary
  python3 scripts/compare_food_copies.py --detail 15 # also list up to 15 examples per kind of difference
  python3 scripts/compare_food_copies.py --out /path/report.txt   # full detail to a file

Master: frontend/src/data/offlineFoodDb.json + extraFoods.json + backend/data/sources/*.psv
Copies: backend CSVs, the Supabase seed files, the packaged-foods JSON.
For each copy it reports
  only_in_copy   foods the master does not have (candidates to add to the master, or to drop)
  mismatch       same food, calories differ by more than 5%
  junk           rows that break the data-quality rules (see validate_food_db.py)
  missing        master foods the copy does not have (informational: copies are allowed to be subsets)
"""
import argparse, csv, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "frontend" / "src" / "data"
SRC = ROOT / "backend" / "data" / "sources"
KEY = re.compile(r"[^a-z0-9]")
ALCOHOL = re.compile(r"\b(wine|beer|sake|whisk(?:e)?y|vodka|rum|gin|brandy|liqueur|cocktail|martini|champagne|margarita|sour)\b", re.I)
BANNED = {"green chutney"}
csv.field_size_limit(10**7)


def k(name):
    return KEY.sub("", str(name).lower())


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def junk_reason(n, cal, p, c, f):
    if n.lower().strip() in BANNED:
        return "banned name"
    if cal is None:
        return None
    if cal > 1500:
        return f"{cal:.0f} kcal for one serving"
    if None not in (p, c, f):
        exp = 4 * p + 4 * c + 9 * f
        if cal > 60 and not ALCOHOL.search(n) and abs(cal - exp) / max(cal, exp) > 0.4 and abs(cal - exp) > 60:
            return f"calories {cal:.0f} disagree with macros ({exp:.0f})"
    return None


# ── loaders: each returns a list of (name, cal, p, c, f) ──
def load_master():
    rows = []
    for fn in ("offlineFoodDb.json", "extraFoods.json"):
        for x in json.loads((DATA / fn).read_text(encoding="utf-8")):
            rows.append((x["n"], num(x.get("cal")), num(x.get("p")), num(x.get("c")), num(x.get("f"))))
    for f in sorted(SRC.glob("*.psv")):
        for line in f.read_text(encoding="utf-8").splitlines():
            parts = [p.strip() for p in line.split("|")]
            if line.startswith("#") or len(parts) != 9:
                continue
            rows.append((parts[0], num(parts[2]), num(parts[3]), num(parts[4]), num(parts[5])))
    return rows


def load_calorie_csv(path):
    rows = []
    with open(path, encoding="utf-8-sig", newline="") as fh:
        for r in csv.DictReader(fh):
            n = r.get("food_name")
            if n:
                rows.append((n, num(r.get("energy_kcal")), num(r.get("protein_g")), num(r.get("carb_g")), num(r.get("fat_g"))))
    return rows


def load_wellora_csv(path):
    rows = []
    with open(path, encoding="utf-8-sig", newline="") as fh:
        for r in csv.DictReader(fh):
            rows.append((r["food_name"], num(r.get("calories")), num(r.get("protein")), num(r.get("carbs")), num(r.get("fats"))))
    return rows


SQL_ROW = re.compile(r"^\s*\(\s*'((?:[^']|'')*)'\s*,(.*)\)\s*[,;]?\s*$")


def load_sql(path):
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        m = SQL_ROW.match(line)
        if not m:
            continue
        name = m.group(1).replace("''", "'")
        rest = re.sub(r"'(?:[^']|'')*'", "S", m.group(2))      # strings -> S so only numbers remain
        rest = re.sub(r"ARRAY\[[^\]]*\]", "S", rest)
        nums = [num(t) for t in (x.strip() for x in rest.split(",")) if re.fullmatch(r"-?\d+(\.\d+)?", t)]
        if len(nums) >= 4:
            rows.append((name, nums[0], nums[1], nums[2], nums[3]))
    return rows


def load_packaged_json(path):
    return [(x["n"], num(x.get("cal")), num(x.get("p")), num(x.get("c")), num(x.get("f"))) for x in json.loads(path.read_text(encoding="utf-8"))]


COPIES = [
    ("backend/data/food-calorie-data.csv (loaded by the backend)", lambda: load_calorie_csv(ROOT / "backend/data/food-calorie-data.csv")),
    ("food-calorie-data.csv (root copy)", lambda: load_calorie_csv(ROOT / "food-calorie-data.csv")),
    ("backend/data/sources/wellora_indian_foods.csv (generated)", lambda: load_wellora_csv(SRC / "wellora_indian_foods.csv")),
    ("supabase_seed_foods.sql", lambda: load_sql(ROOT / "supabase_seed_foods.sql")),
    ("supabase/food_items_seed.sql (generated)", lambda: load_sql(ROOT / "supabase/food_items_seed.sql")),
    ("backend/data/sources/packaged_foods_india.json", lambda: load_packaged_json(SRC / "packaged_foods_india.json")),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--detail", type=int, default=0, help="examples to print per category")
    ap.add_argument("--out", help="write the full report here")
    a = ap.parse_args()

    master = load_master()
    mk = {}
    for n, cal, p, c, f in master:
        mk.setdefault(k(n), (n, cal))
    out = [f"MASTER: {len(mk)} distinct foods ({len(master)} rows)", ""]
    junk_in_master = [(n, junk_reason(n, cal, p, c, f)) for n, cal, p, c, f in master if junk_reason(n, cal, p, c, f)]
    out.append(f"master rows breaking data rules: {len(junk_in_master)}")
    out.append("")
    full = []
    for label, loader in COPIES:
        try:
            rows = loader()
        except FileNotFoundError:
            out.append(f"{label}: file not found, skipped\n"); continue
        only, mismatch, junk, seen = [], [], [], set()
        for n, cal, p, c, f in rows:
            key = k(n)
            seen.add(key)
            r = junk_reason(n, cal, p, c, f)
            if r:
                junk.append((n, r))
            if key not in mk:
                only.append(n)
            else:
                mn, mc = mk[key]
                if cal and mc and abs(cal - mc) / max(cal, mc) > 0.05:
                    mismatch.append(f"{n}: copy {cal:g} kcal vs master {mc:g}")
        missing = [v[0] for key2, v in mk.items() if key2 not in seen]
        out.append(f"{label}")
        out.append(f"  rows read: {len(rows)} | only_in_copy: {len(only)} | mismatch: {len(mismatch)} | junk: {len(junk)} | missing (info): {len(missing)}")
        for title, items in (("only_in_copy", only), ("mismatch", mismatch), ("junk", [f"{n}: {r}" for n, r in junk])):
            full.append(f"\n## {label} / {title} ({len(items)})")
            full += [f"  {x}" for x in items]
            if a.detail and items:
                out.append(f"  {title} examples:")
                out += [f"    - {x}" for x in items[:a.detail]]
        out.append("")
    out.append("Nothing was changed. Use --out FILE for the full lists.")
    print("\n".join(out))
    if a.out:
        Path(a.out).write_text("\n".join(out + full) + "\n", encoding="utf-8")
        print(f"full report written to {a.out}")


if __name__ == "__main__":
    sys.exit(main())
