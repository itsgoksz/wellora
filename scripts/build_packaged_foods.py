#!/usr/bin/env python3
"""
Turns backend/data/sources/off_india_raw.jsonl (Open Food Facts, ODbL) into
backend/data/sources/packaged_foods_india.json, which scripts/upload_foods_to_supabase.py loads into the
Supabase food_items table (server-side search; NOT shipped inside the app).

Quality filters (OFF is crowd-sourced, so we are strict):
  * needs a readable name, kcal/protein/carbs/fat per 100 g
  * sane ranges (0-900 kcal, each macro 0-100 g, P+C+F <= 105 g)
  * calories must agree with macros (Atwater 4P+4C+9F, +/-30%)
  * de-duplicated by normalised brand+name+serving (most-scanned product wins)
Attribution: data (c) Open Food Facts contributors, licensed ODbL.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "backend" / "data" / "sources" / "off_india_raw.jsonl"
OUT = ROOT / "backend" / "data" / "sources" / "packaged_foods_india.json"

LATIN = re.compile(r"[A-Za-z]")
# The OFF export lists every country a product is *sold* in, so "India" also matches foreign goods.
# Imported brands sold in India are kept on purpose (people in India buy them too). GS1 barcode prefix 890
# = registered in India; pass --indian-only to keep just those.
BASE = OUT.with_name("packaged_foods_uploaded.json")  # what is already on the server
NEW = OUT.with_name("packaged_foods_new.json")
INDIA_PREFIX = "890"
INDIAN_ONLY = "--indian-only" in sys.argv

ZERO = re.compile(r"\b(water|club soda|soda water|zero|diet|salt|stevia)\b(?!.*(melon|chestnut))", re.I)
JUNK = re.compile(r"^(test|unknown|n/?a|none|product|\d+)$", re.I)


def num(d, k):
    v = d.get(k)
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def clean(s):
    return re.sub(r"\s+", " ", (s or "").replace("|", " ")).strip()


def main():
    seen, codes, out, stats = set(), set(), [], dict(total=0, no_name=0, no_nutr=0, insane=0, inconsistent=0, dupe=0, not_indian_barcode=0, from_kj=0)
    rows = [json.loads(line) for line in RAW.read_text(encoding="utf-8").splitlines()]
    # the same product is often entered several times: look at the most-scanned entry first, so that one is kept
    rows.sort(key=lambda p: -(num(p, "scans") or 0))
    for p in rows:
        stats["total"] += 1
        if INDIAN_ONLY and not str(p.get("code") or "").startswith(INDIA_PREFIX):
            stats["not_indian_barcode"] += 1
            continue
        name = clean(p.get("product_name_en") or p.get("product_name"))
        brand = clean((p.get("brands") or "").split(",")[0])
        if not (3 <= len(name) <= 80) or JUNK.match(name) or len(LATIN.findall(name)) < max(3, len(name) * 0.6):
            stats["no_name"] += 1
            continue
        n = p.get("nutriments") or {}
        kcal, pr, ca, fa = (num(n, k) for k in ("energy-kcal_100g", "proteins_100g", "carbohydrates_100g", "fat_100g"))
        if kcal is None and None not in (pr, ca, fa):
            # labels that give energy in kJ only
            kj = num(n, "energy-kj_100g") or num(n, "energy_100g")
            if kj:
                kcal = round(kj / 4.184, 1)
                stats["from_kj"] += 1
        # nothing filled in but zeros is an empty form, not a zero-calorie food
        if None in (kcal, pr, ca, fa) or (kcal < 2 and not ZERO.search(name)):
            stats["no_nutr"] += 1
            continue
        # chicken or paneer with no protein is a mistyped row (spice mixes and flavoured snacks are fine)
        if pr < 2 and re.search(r"\b(chicken|mutton|fish|prawns?|eggs?|paneer|tofu|whey|soya chunks)\b", name, re.I) \
                and not re.search(r"masala|spice|season|flavou?r|sauce|chips|soup|stock|cube|oil|gravy|marinade|mix|eggless|noodle|pickle|curry|paste|rice", name, re.I):
            stats["insane"] += 1
            continue
        fib = num(n, "fiber_100g") or 0.0
        # Fibre is normally part of total carbs, so fibre > carbs is suspicious. But some labels list
        # carbs *excluding* fibre (net carbs), which is legitimate for high-fibre foods. Tell them apart
        # with the calories: if kcal only adds up when fibre is counted on top (~2 kcal/g), keep it.
        if fib > ca:
            with_fibre = abs(kcal - (4 * pr + 4 * ca + 9 * fa + 2 * fib))
            without_fibre = abs(kcal - (4 * pr + 4 * ca + 9 * fa))
            if with_fibre >= without_fibre:
                fib = 0.0  # fibre value contradicts the label's own calories: treat as a typo
        if not (0 <= kcal <= 900 and all(0 <= x <= 100 for x in (pr, ca, fa, fib)) and pr + ca + fa <= 105):
            stats["insane"] += 1
            continue
        atwater = 4 * pr + 4 * ca + 9 * fa
        if atwater >= 30 and not (0.7 <= kcal / atwater <= 1.3):
            stats["inconsistent"] += 1
            continue
        if atwater < 30 and abs(kcal - atwater) > 25:
            stats["inconsistent"] += 1
            continue

        full = name if (not brand or brand.lower() in name.lower()) else f"{brand} {name}"
        try:
            q = float(p.get("serving_quantity") or 0)
        except (TypeError, ValueError):
            q = 0
        if 5 <= q <= 1000:
            mult, unit = q / 100.0, f"1 serving ({q:g}g)"
        else:
            mult, unit = 1.0, "100 g"
        code = str(p.get("code") or "")
        key = re.sub(r"[^a-z0-9]", "", full.lower())
        if key in seen:
            # another size of the same product has its own barcode: keep it, named by its pack size
            size = clean(p.get("quantity"))
            if not re.fullmatch(r"\d+(?:\.\d+)?\s*(?:g|gm|kg|ml|l)", size, re.I) or code in codes:
                stats["dupe"] += 1
                continue
            full = f"{full} ({size})"
            key = re.sub(r"[^a-z0-9]", "", full.lower())
            if key in seen:
                stats["dupe"] += 1
                continue
        seen.add(key)
        codes.add(code)
        r1 = lambda x: round(x * mult, 1)
        out.append({"n": full, "u": unit, "cal": round(kcal * mult), "p": r1(pr), "c": r1(ca), "f": r1(fa),
                    "fb": r1(fib), "bc": p.get("code", ""), "br": brand})

    # What the last build had is what was uploaded: list only what is new, so an upload adds just that
    before = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else []
    if BASE.exists():
        before = json.loads(BASE.read_text(encoding="utf-8"))
    elif before:
        BASE.write_text(json.dumps(before, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    old_names, old_codes = {x["n"].lower() for x in before}, {x["bc"] for x in before if x["bc"]}
    new = [x for x in out if x["n"].lower() not in old_names and x["bc"] not in old_codes]
    NEW.write_text(json.dumps(new, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(new)} products are not in the uploaded catalogue yet -> {NEW.name}")
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"kept {len(out)} of {stats['total']} | dropped: {', '.join(f'{k}={v}' for k, v in stats.items() if k != 'total')}")
    print(f"file size: {OUT.stat().st_size/1024:.0f} KB")


if __name__ == "__main__":
    main()
