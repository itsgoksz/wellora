#!/usr/bin/env python3
"""
Bulk-loads packaged foods into Supabase public.food_items (read-only for app users, so this needs the
service-role key). Run it yourself, locally. The key is read from the environment and never stored:

  export SUPABASE_URL="https://<project>.supabase.co"
  export SUPABASE_SERVICE_ROLE_KEY="<service role key>"     # Supabase -> Project Settings -> API
  python3 scripts/upload_foods_to_supabase.py --dry-run      # preview
  python3 scripts/upload_foods_to_supabase.py                # upload everything
  python3 scripts/upload_foods_to_supabase.py --new-only     # upload only what the last build added (add --dry-run to preview)

Safe to re-run: existing food_name rows are left untouched (ON CONFLICT DO NOTHING).
Run supabase/food_items_search.sql first (adds the barcode column + search function).
"""
import json, os, sys, urllib.request, urllib.error
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / "backend" / "data" / "sources" / "packaged_foods_india.json"
NEW = SRC.with_name("packaged_foods_new.json")
BATCH = 500


def main():
    dry = "--dry-run" in sys.argv
    rows, seen = [], set()
    for it in json.loads((NEW if "--new-only" in sys.argv else SRC).read_text(encoding="utf-8")):
        key = it["n"].lower()
        if key in seen:
            continue
        seen.add(key)
        rows.append({
            "food_name": it["n"], "brand": it.get("br") or None, "category": "packaged",
            "serving_unit": it["u"], "default_unit": it["u"],
            "calories": it["cal"], "protein": it["p"], "carbs": it["c"], "fats": it["f"], "fibre": it["fb"],
            "diet_tags": [], "is_verified": False, "source": "openfoodfacts", "barcode": it.get("bc") or None,
        })
    print(f"{len(rows)} unique products ready")
    if dry:
        print("dry run — sample:", json.dumps(rows[:2], indent=1)); return

    url, key = os.environ.get("SUPABASE_URL"), os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        sys.exit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first (see the docstring).")
    endpoint = f"{url.rstrip('/')}/rest/v1/food_items?on_conflict=food_name"
    for i in range(0, len(rows), BATCH):
        body = json.dumps(rows[i:i + BATCH]).encode()
        req = urllib.request.Request(endpoint, data=body, method="POST", headers={
            "apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json",
            "Prefer": "resolution=ignore-duplicates,return=minimal"})
        try:
            urllib.request.urlopen(req, timeout=60).read()
        except urllib.error.HTTPError as e:
            sys.exit(f"batch {i//BATCH} failed: {e.code} {e.read()[:300]!r}")
        print(f"uploaded {min(i + BATCH, len(rows))}/{len(rows)}", flush=True)
    print("DONE")


if __name__ == "__main__":
    main()
