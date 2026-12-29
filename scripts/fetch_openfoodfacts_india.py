#!/usr/bin/env python3
"""
Politely downloads Indian products from Open Food Facts (ODbL licence, https://openfoodfacts.org)
into backend/data/sources/off_india_raw.jsonl. Resumable: re-run to continue after an interruption.

Rate limit: OFF asks for <=10 search requests/min, so we sleep ~7s between pages.
"""
import json, sys, time, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "backend" / "data" / "sources" / "off_india_raw.jsonl"
STATE = ROOT / "backend" / "data" / "sources" / ".off_fetch_state.json"
FIELDS = "code,product_name,product_name_en,brands,quantity,serving_size,serving_quantity,nutriments,categories_tags"
PAGE_SIZE = 100
UA = "WelloraFoodImporter/1.0 (open-source food database import)"
KEEP = {"energy-kcal_100g", "proteins_100g", "carbohydrates_100g", "fat_100g", "fiber_100g", "sugars_100g", "sodium_100g"}


def fetch(page):
    url = ("https://world.openfoodfacts.org/api/v2/search?countries_tags_en=india"
           f"&page_size={PAGE_SIZE}&page={page}&fields={FIELDS}")
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def main():
    page = json.loads(STATE.read_text())["next_page"] if STATE.exists() else 1
    total_pages = None
    with OUT.open("a", encoding="utf-8") as out:
        while True:
            for attempt in range(5):
                try:
                    data = fetch(page)
                    break
                except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
                    wait = 15 * (attempt + 1)
                    print(f"page {page} attempt {attempt+1} failed ({e}); retry in {wait}s", flush=True)
                    time.sleep(wait)
            else:
                print("giving up; re-run to resume", flush=True); sys.exit(1)

            products = data.get("products", [])
            if total_pages is None:
                total_pages = -(-int(data.get("count", 0)) // PAGE_SIZE)
            for p in products:
                n = p.get("nutriments") or {}
                p["nutriments"] = {k: n[k] for k in KEEP if k in n}
                out.write(json.dumps(p, ensure_ascii=False) + "\n")
            out.flush()
            page += 1
            STATE.write_text(json.dumps({"next_page": page}))
            print(f"fetched page {page-1}/{total_pages} ({len(products)} products)", flush=True)
            if not products or page > total_pages:
                break
            time.sleep(7)
    print("DONE", flush=True)


if __name__ == "__main__":
    main()
