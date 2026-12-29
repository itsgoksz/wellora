#!/usr/bin/env python3
"""
Restaurant-chain estimates: replaces copy-paste macros with a split that fits the dish.

About 280 chain rows were ESTIMATES whose protein/carbs/fat came from one fixed split per chain (the same 14/58/28 for
biryani, ghee rice, bagels and dal), so ghee rice showed 14.7 g protein and chicken wings showed 36 g carbs.
Calories stay as they were. Protein, carbs and fat are recalculated from a split for that kind of dish.
Every row stays marked as an estimate: these chains publish no nutrition data.
Published (official) rows are never touched. Safe to run more than once.
  python3 scripts/fix_chain_estimates.py [--show]
"""
import collections
import json
import re
import sys
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "frontend" / "src" / "data"
# the fixed splits, as protein / carbs / fat share of calories in %
TEMPLATES = {(6, 55, 38), (14, 58, 28), (30, 8, 62), (16, 45, 39), (15, 42, 43), (18, 40, 42), (8, 66, 26), (10, 60, 30), (12, 38, 50), (5, 52, 43),
             (14, 48, 38), (18, 50, 32)}
# first match wins: words in the name -> protein %, carbs % (fat is the rest)
KINDS = [
    (r"sorbet", 1, 97), (r"cafe idli", 12, 82), (r"muffin|jar cake", 6, 50),
    (r"meal \(with fries", 13, 47), (r"meals", 11, 62), (r"filter coffee", 11, 52), (r"hot chocolate", 10, 52), (r"phirni|falooda", 9, 57),
    (r"death by chocolate|dbc|brownie|fudge|lava|tiramisu(?!.*ice)|pastry", 6, 50), (r"fruit (zest|salad)|lychee sundae|banana split", 5, 60),
    (r"thick shake|milkshake|shake|krusher", 8, 53), (r"cookie|cupcake", 5, 53), (r"sundae|ice cream|gadbad", 6, 51),
    (r"onion rings", 5, 47), (r"nachos", 10, 38), (r"chicken fries|nuggets|popcorn|strips", 26, 27), (r"\bfries", 4, 50),
    (r"wings", 31, 12), (r"garlic bread|bread sticks", 12, 47),
    (r"thukpa", 19, 55), (r"momo burger", 15, 46), (r"chicken.*momos", 24, 42), (r"paneer.*momos", 17, 45), (r"momos", 11, 56),
    (r"lasagna|alfredo|pasta", 14, 45), (r"calzone|korean bun", 14, 46), (r"pizza", 17, 45),
    (r"rice bowl", 13, 50), (r"biryani bowl", 14, 50), (r"dal behrouz", 17, 45),
    (r"(veg|vegetable).*biryani(?!.*chicken)", 9, 60), (r"paneer biryani", 13, 50), (r"egg biryani", 14, 52), (r"prawns? biryani", 17, 53), (r"mutton.*biryani", 17, 43), (r"biryani$|biryani \(", 17, 48), (r"^behrouz biryani murgh", 17, 45),
    (r"ghee rice", 6, 59), (r"lemon rice", 7, 63), (r"curd rice", 12, 56), (r"pongal", 10, 52), (r"bisi bele", 11, 58),
    (r"podi idli", 9, 55), (r"medu vada", 14, 40), (r"rasam vada", 15, 46), (r"set dosa", 11, 68), (r"uttapam", 11, 62), (r"ragi dosa", 11, 62), (r"rava dosa", 9, 57),
    (r"(ghee|benne|podi).*dosa", 8, 49), (r"dosa", 9, 58),
    (r"chapati|roti", 13, 72), (r"parotta", 9, 53), (r"butter naan", 11, 58),
    (r"bagel", 16, 55), (r"egg wrap", 16, 45), (r"(chicken|zinger).*(wrap|roll)|twister", 20, 42), (r"(paneer|lasagne).*wrap", 14, 43),
    (r"(veg|vegetable|mcveggie).*(burger|zinger)|mcveggie", 10, 48), (r"paneer.*burger", 14, 41), (r"burger|whopper|maharaja", 19, 37),
    (r"shakshuka", 17, 34), (r"guac", 9, 40), (r"hummus", 13, 48), (r"toast", 15, 38), (r"(ham|chicken).*(brioche|sandwich|melt)", 22, 38), (r"paneer.*sandwich|tomato.*sourdough|mushroom melt", 15, 40), (r"sandwich|sourdough", 12, 47),
    (r"apollo fish", 26, 24), (r"fish fry", 34, 16), (r"butter chicken", 21, 10), (r"chilli chicken|chicken 65", 28, 18),
    (r"chicken tikka", 48, 9), (r"kebab|kabab", 38, 14), (r"mutton fry", 32, 7), (r"curry|gongura|natu kodi", 30, 11), (r"chicken", 34, 9),
]
# shown twice with different numbers: old name -> the row that stays (published by the chain, or with a known weight)
DUPLICATES = {
    "McDonald's Maharaja Mac Chicken": "McDonald's Chicken Maharaja Mac", "McDonald's McVeggie Burger": "McDonald's McVeggie",
    "McDonald's French Fries (Small)": "McDonald's Regular French Fries", "McDonald's French Fries (Medium)": "McDonald's Medium French Fries",
    "McDonald's French Fries (Large)": "McDonald's Large French Fries", "McDonald's Filet-O-Fish Burger": "McDonald's Filet-O-Fish",
    "McDonald's McSpicy Chicken Burger": "McDonald's McSpicy Chicken", "McDonald's McSpicy Paneer Burger": "McDonald's McSpicy Paneer",
    "McDonald's McChicken Burger": "McDonald's McChicken", "Burger King Whopper (Chicken)": "Burger King Chicken Whopper", "Burger King Whopper": "Burger King Chicken Whopper",
    "Domino's Peppy Paneer Pizza (Regular Slice, 1 pc)": "Domino's Peppy Paneer Pizza (1 Regular Slice)", "Dominos Farmhouse Pizza (Regular Slice, 1 pc)": "Domino's Farmhouse Pizza (1 Regular Slice)",
    "Domino's Choco Lava Cake": "Domino's Choco Lava Cake (1 pc)", "Domino's Garlic Breadsticks": "Domino's Classic Garlic Breadsticks",
}


def split_of(x):
    return tuple(round(100 * k * x[m] / x["cal"]) for m, k in (("p", 4), ("c", 4), ("f", 9))) if x["cal"] else None


def close(a, b):
    return all(abs(i - j) <= 1 for i, j in zip(a, b))


def main():
    show = "--show" in sys.argv
    paths = [D / "offlineFoodDb.json", D / "extraFoods.json"]
    base, extra = (json.loads(p.read_text(encoding="utf-8")) for p in paths)
    changed, unmatched = 0, []
    for x in extra:
        if x.get("cat") != "chain_qsr" or x.get("recipe") or not x.get("est") or x.get("off") or x["cal"] < 30 or x.get("b") in ("Bakingo", "Auntie Fung's"):  # these two were filled in dish by dish
            continue
        s = split_of(x)
        small = x["cal"] < 80  # rounding moves the split of small rows, so WOW! Momo pieces go by brand
        if "sorbet" not in x["n"].lower() and not (any(close(s, t) for t in TEMPLATES) or (small and x.get("b") in ("WOW! Momo", "KFC", "Burger King"))):
            continue
        kind = next(((p, c) for rx, p, c in KINDS if re.search(rx, x["n"], re.I)), None)
        if not kind:
            unmatched.append(x["n"]); continue
        p, c = kind
        new = (round(x["cal"] * p / 400, 1), round(x["cal"] * c / 400, 1), round(x["cal"] * (100 - p - c) / 900, 1))
        if show:
            print(f"{x['n']} {x['cal']}: {x['p']}/{x['c']}/{x['f']} -> {new[0]}/{new[1]}/{new[2]}")
        changed += new != (x["p"], x["c"], x["f"])
        x["p"], x["c"], x["f"] = new
    names = {x["n"]: x for x in base + extra}
    gone = {old for old, keep in DUPLICATES.items() if keep in names}
    for old in gone:
        k = names[DUPLICATES[old]]
        k["replaces"] = sorted(set(k.get("replaces", [])) | {old})
    base, extra = ([x for x in rows if x["n"] not in gone] for rows in (base, extra))
    print(f"{changed} estimates corrected, {len(gone & set(names))} duplicate rows removed; no rule for: {unmatched or 'none'}")
    if not show:
        paths[0].write_text(json.dumps(base, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        paths[1].write_text(json.dumps(extra, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
