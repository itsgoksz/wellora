#!/usr/bin/env python3
"""
Streams Open Food Facts' official CSV export (~1.5 GB gz, all countries), keeps only Indian products,
and writes them to backend/data/sources/off_india_raw.jsonl (same shape the build step expects).
Nothing but the India rows is stored on disk. Data (c) Open Food Facts contributors, ODbL.

  python3 scripts/import_off_csv_india.py
"""
import csv, gzip, io, json, sys, urllib.request
import re
from pathlib import Path

URL = "https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz"
OUT = Path(__file__).resolve().parent.parent / "backend" / "data" / "sources" / "off_india_raw.jsonl"
UA = "food-db-importer/1.0"
NUTR = {"energy-kcal_100g": "energy-kcal_100g", "proteins_100g": "proteins_100g",
        "carbohydrates_100g": "carbohydrates_100g", "fat_100g": "fat_100g",
        "fiber_100g": "fiber_100g", "sugars_100g": "sugars_100g", "sodium_100g": "sodium_100g",
        # many labels carry energy in kJ only: the build step converts it
        "energy-kj_100g": "energy-kj_100g", "energy_100g": "energy_100g"}
# a dropped connection must never leave half a file where the good one was
PART = OUT.with_suffix(".part")


def main():
    csv.field_size_limit(sys.maxsize)
    req = urllib.request.Request(URL, headers={"User-Agent": UA})
    kept = seen = 0
    with urllib.request.urlopen(req, timeout=120) as resp, PART.open("w", encoding="utf-8") as out:
        text = io.TextIOWrapper(gzip.GzipFile(fileobj=resp), encoding="utf-8", errors="replace", newline="")
        reader = csv.DictReader(text, delimiter="\t", quoting=csv.QUOTE_NONE)
        for row in reader:
            seen += 1
            if seen % 200000 == 0:
                print(f"scanned {seen:,} rows, kept {kept:,}", flush=True)
            # sold in India, or registered in India (GS1 prefix 890) even when nobody filled in the country
            if "en:india" not in (row.get("countries_tags") or "") and not re.fullmatch(r"890\d{10}", row.get("code") or ""):
                continue
            n = {}
            for k in NUTR:
                v = row.get(k)
                if v not in (None, ""):
                    try:
                        n[k] = float(v)
                    except ValueError:
                        pass
            out.write(json.dumps({
                "code": row.get("code"),
                "product_name": row.get("product_name"),
                "brands": row.get("brands"),
                "quantity": row.get("quantity"),
                "serving_size": row.get("serving_size"),
                "serving_quantity": row.get("serving_quantity"),
                "nutriments": n,
                "scans": row.get("unique_scans_n") or None,
                "label_photo": bool(row.get("image_nutrition_url")),
            }, ensure_ascii=False) + "\n")
            kept += 1
    old = sum(1 for _ in OUT.open(encoding="utf-8")) if OUT.exists() else 0
    if kept < old * 0.9:
        sys.exit(f"only {kept:,} Indian products against {old:,} last time: kept the old file, see {PART}")
    PART.replace(OUT)
    print(f"DONE scanned {seen:,} rows, kept {kept:,} Indian products", flush=True)


if __name__ == "__main__":
    main()
