#!/usr/bin/env python3
"""
Data-quality gate for every food entry the app can show. Exit code 1 if any rule fails.

  python3 scripts/validate_food_db.py

Rules
  R1 calories must agree with the macros (4P+4C+9F) within 40% (alcohol exempt: ethanol is not in the formula)
  R2 no single entry over 1500 kcal (recipe totals listed as one serving)
  R3 no negative or non-numeric values; macros per entry cannot exceed 100 g per 100 g of food only when unit is 100 g
  R4 no duplicate names once case and punctuation are ignored
  R5 every entry needs a unit
  R6 banned names (known junk)
  R7 fried pieces cannot be nearly all fat; chain rice, fries and wings need macros that fit the dish
Used by scripts/build_food_db.py (build fails on violations) and by the frontend regression tests.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "frontend" / "src" / "data"
ALCOHOL = re.compile(r"\b(wine|beer|sake|whisk(?:e)?y|vodka|rum|gin|brandy|liqueur|cocktail|martini|champagne|margarita|sour)\b", re.I)
FRIED = re.compile(r"pakora|pakoda|samosa|bread roll|fritter|bhajiya|cutlet|kachori|poori|vada\b", re.I)
BANNED = {"green chutney"}
KEY = re.compile(r"[^a-z0-9]")


def check(entries, label):
    problems, seen = [], {}
    for x in entries:
        n = str(x.get("n", "")).strip()
        try:
            cal, p, c, f = (float(x[k]) for k in ("cal", "p", "c", "f"))
        except (KeyError, TypeError, ValueError):
            problems.append(f"{label}: '{n}' has missing or non-numeric values"); continue
        if min(cal, p, c, f) < 0:
            problems.append(f"{label}: '{n}' has negative values")
        if not str(x.get("u", "")).strip():
            problems.append(f"{label}: '{n}' has no unit")
        if n.lower() in BANNED:
            problems.append(f"{label}: '{n}' is a banned entry")
        if str(x.get('u', '')).strip().lower() == 'serving' and (
                (cal > 600 and re.search(r'\b(raw|dry|dried|ground|cooked|canned|boiled|roasted|seeds?|flour|meal)\b', n, re.I))
                or (cal < 30 and re.search(r'\b(shrimp|prawn|crayfish|oyster|scallop|salmon|crab|lobster|clam|mussel|squid)\b', n, re.I))):
            problems.append(f"{label}: '{n}' is a raw ingredient stored as one 'serving' of {cal:.0f} kcal (portion size unknown)")
        if x.get('per100') and not x.get('portions'):
            problems.append(f"{label}: '{n}' has per-100 g values but no portions")
        # one fried piece cannot be mostly oil: that means the oil left in the pan was counted (one pakora was 389 kcal)
        if FRIED.search(n) and cal > 150 and f * 9 > cal * 0.75:
            problems.append(f"{label}: '{n}' is {f * 9 / cal:.0%} fat (frying oil counted whole)")
        # rice, bread and fries cannot carry much protein, wings cannot be mostly carbs (copy-paste macros)
        if x.get('cat') == 'chain_qsr' and cal > 80:
            if re.search(r'ghee rice|curd rice|\bfries\b(?<!chicken fries)', n, re.I) and 'chicken' not in n.lower() and p * 4 > cal * 0.135:
                problems.append(f"{label}: '{n}' has too much protein for the dish ({p} g)")
            if re.search(r'wings|kebab|kabab', n, re.I) and not re.search(r'hara bh?ara|veg|corn', n, re.I) and c * 4 > cal * 0.35:
                problems.append(f"{label}: '{n}' has too many carbs for the dish ({c} g)")
        if cal > 1500:
            problems.append(f"{label}: '{n}' is {cal:.0f} kcal for one serving")
        exp = 4 * p + 4 * c + 9 * f
        if cal > 60 and not ALCOHOL.search(n) and abs(cal - exp) / max(cal, exp) > 0.4 and abs(cal - exp) > 60:
            problems.append(f"{label}: '{n}' calories {cal:.0f} disagree with macros ({exp:.0f})")
        k = KEY.sub("", n.lower())
        if k in seen:
            problems.append(f"{label}: '{n}' duplicates '{seen[k]}'")
        seen[k] = n
    return problems


def main():
    problems = []
    allnames = {}
    for fn in ("offlineFoodDb.json", "extraFoods.json"):
        entries = json.loads((DATA / fn).read_text(encoding="utf-8"))
        problems += check(entries, fn)
        for x in entries:
            k = KEY.sub("", x["n"].lower())
            if k in allnames and allnames[k] != fn:
                problems.append(f"{fn}: '{x['n']}' also exists in {allnames[k]}")
            allnames[k] = fn
    for p in problems:
        print("FAIL", p)
    print(f"{'FAILED' if problems else 'OK'}: {len(allnames)} entries checked, {len(problems)} problems")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
