"""Builds scripts/subway_india_rows.txt from Subway India's own Nutritional & Allergen chart (August 2026).

Source: the 'Nutrition Information' link on https://subway.in (a 3-page PDF). Its text is kept in
subway_india_aug2026.txt. Values there are per serving; fibre is not published (stored as 0).
Run: python3 scripts/subway_india.py && python3 scripts/fix_indian_foods.py
"""
import json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent
txt = (ROOT / "subway_india_aug2026.txt").read_text()
rows = []
for line in txt.splitlines():
    if line.startswith(("Contribution", "=====")):
        continue
    m = re.match(r"^(.+?) ((?:\d+ ){10}\d+)(?: [^\d]*)?$", line)
    if not m or m.group(1).startswith("Recommended"):
        continue
    v = [int(x) for x in m.group(2).split()]
    # serving g, kcal, fat, sat, trans, carbs, sugars, added sugar, protein, cholesterol, sodium
    rows.append({"raw": m.group(1), "g": v[0], "kcal": v[1], "fat": v[2], "carb": v[5], "protein": v[8]})

def clean(n):
    n = re.sub(r"^57 Grain", "7 Grain", n)
    return re.sub(r"^\d(?=[A-Z])", "", n).strip()

SECTIONS = [("hot", 8), ("breakfast", 9), ("craver", 5), ("sub6", 18), ("cheesepull", 17), ("wrap", 17),
            ("salad", 17), ("newsalad", 17), ("bowl", 14)]
at = 0
for sec, n in SECTIONS:
    for r in rows[at:at + n]:
        r["sec"] = sec
    at += n
assert clean(rows[0]["raw"]) == "Potato Chilli Cheese" and clean(rows[at - 1]["raw"]) == "Tandoori Chicken" and rows[at]["raw"].startswith("Dark Chunk"), (rows[at]["raw"])
rest = rows[at:]
extras = list(rest)  # sides, cookies and drinks are picked out by name below (breads, sauces and fillings are components, not dishes)

NONVEG = re.compile(r"chicken|tuna|lamb|meatball|keema|seekh|pepperoni|bmt|65|kofta|teriyaki|tikka(?!.*paneer)|peri peri|roast|tandoori chicken|slice", re.I)
def diet(name):
    n = name.lower()
    if "american bbq" in n or "veggie delight" in n or "classic veggie" in n: return "nonveg" if "bbq" in n else "veg"
    if "paneer" in n or "veg" in n or "aloo" in n or "corn" in n or "bean" in n or "potato" in n or "toastie" in n or "cookie" in n or "mexican rice" in n or "crispers" in n:
        if not re.search(r"chicken|tuna|lamb|egg|meat", n): return "veg"
    if re.search(r"omelette|\begg\b", n) and not re.search(r"chicken|lamb", n): return "egg"
    if re.search(r"chicken|tuna|lamb|meatball|keema|seekh|pepperoni|bmt|kofta|teriyaki|peri peri|roast|tandoori|pepper chicken|slice|65", n): return "nonveg"
    return "veg"

# Subway India does not publish fibre. These are ESTIMATES built from the components (grams of fibre per serving):
# bread / wrap + vegetables + the filling. Everything else on each row is exactly what Subway printed.
FILLING = [("chilli bean", 3), ("corn & peas", 2), ("veg shammi", 2.5), ("shami", 2.5), ("aloo", 1.5), ("potato", 1.5), ("mexican", 1.5),
           ("american bbq", 1), ("paneer", 0.5), ("veggie delight", 0), ("classic veggie", 1.5)]
BASE = {"hot": 5, "breakfast6": 4.5, "breakfast4": 3, "craver": 3, "sub6": 5, "cheesepull": 5, "wrap": 5.5, "salad": 2.5, "newsalad": 2.5, "bowl": 5.5}
def est_fibre(key, n):
    low = n.lower()
    fill = next((v for k, v in FILLING if k in low), 0)
    if "omelette" in low or "egg" in low:
        fill = 0
    return round(BASE[key] + fill, 1)

PRETTY = {"Italian BMT (Chicken)": "Italian BMT (Chicken)"}
out = []
all_new = []
def add(name, r, ports, default, aliases, d, fibre=0.0):
    g = r["g"]
    per = lambda x: round(x / g * 100, 2)
    out.append((name, f"{per(r['kcal'])},{per(r['protein'])},{per(r['carb'])},{per(r['fat'])},{per(fibre)}", ports, default, ",".join(aliases), d))
    all_new.append(name)

for r in rows[:at]:
    n = clean(r["raw"]); sec = r["sec"]; d = diet(n); g = r["g"]
    if "with 7 Grain" in n:
        continue
    foot = f";foot:Footlong, about double ({2*g} g):{2*g}~"
    low = n.lower()
    if sec == "hot":
        add(f"Subway {n} Hot & Cheesy Sub (6 inch)", r, f"six:6-inch sub ({g} g):{g}{foot}", "six", [f"subway {low}"], d, est_fibre("hot", n))
    elif sec == "breakfast":
        size = "4-inch" if "4-inch" in n else "6-inch"
        base = re.sub(r"\s*\((?:4|6)-inch\)", "", n)
        add(f"Subway {base} Breakfast Sub ({size.replace('-', ' ')})", r, f"sub:{size} sub ({g} g):{g}", "sub", [], d, est_fibre("breakfast4" if size == "4-inch" else "breakfast6", base))
    elif sec == "craver":
        add(f"Subway {n} Craver (10 cm)", r, f"sub:10 cm craver, 4-inch ({g} g):{g}", "sub", [f"subway {low} craver"], d, est_fibre("craver", n))
    elif sec == "sub6":
        add(f"Subway {n} Sub (6 inch)", r, f"six:6-inch sub ({g} g):{g};foot:Footlong, about double ({2*g} g):{2*g}~", "six", [f"subway {low} sub", f"subway {low}"], d, est_fibre("sub6", n))
    elif sec == "cheesepull":
        base = n.replace(" Cheese Pull", "")
        add(f"Subway {base} Cheese Pull Sub (6 inch)", r, f"six:6-inch sub ({g} g):{g};foot:Footlong, about double ({2*g} g):{2*g}~", "six", [], d, est_fibre("cheesepull", base))
    elif sec == "wrap":
        add(f"Subway {n} Wrap", r, f"wrap:wrap, 12-inch portion ({g} g):{g}", "wrap", [f"subway {low} wrap"], d, est_fibre("wrap", n))
    elif sec == "salad":
        add(f"Subway {n} Salad", r, f"bowl:salad bowl ({g} g):{g}", "bowl", [f"subway {low} salad"], d, est_fibre("salad", n))
    elif sec == "newsalad":
        add(f"Subway {n} Salad (New)", r, f"bowl:salad bowl ({g} g):{g}", "bowl", [], d, est_fibre("newsalad", n))
    elif sec == "bowl":
        add(f"Subway {n} Rice Bowl", r, f"bowl:rice bowl ({g} g):{g}", "bowl", [f"subway {low} rice bowl"], d, est_fibre("bowl", n))

SIDE = {"Dark Chunk Cookie (eggless)": "cookie", "Double Dark Chunk Cookie (eggless)": "cookie", "Oatmeal & Raisins Cookie (eggless)": "cookie",
        "Veggie Toastie with Dip": "serve", "Veg Kebab with Dip": "serve", "Chicken Meatball with Dip": "serve", "Crispers": "serve",
        "Classic Aloo Tikki/Hashbrown": "piece", "Chicken Chunks": "serve", "Mexican Rice": "bowl",
        "Americano": "cup", "Cappuccino": "cup", "Classic Cold Coffee": "glass", "Mango Smoothie": "glass"}
SIDE_FIBRE = {"Dark Chunk Cookie (eggless)": 1.5, "Double Dark Chunk Cookie (eggless)": 1.5, "Oatmeal & Raisins Cookie (eggless)": 2,
              "Veggie Toastie with Dip": 3, "Veg Kebab with Dip": 3, "Chicken Meatball with Dip": 1.5, "Crispers": 1.5,
              "Classic Aloo Tikki/Hashbrown": 1.5, "Chicken Chunks": 1, "Mexican Rice": 2, "Mango Smoothie": 1}
for r in extras:
    n = clean(r["raw"]); g = r["g"]
    if n not in SIDE: continue
    unit = {"cookie": "cookie", "serve": "serving", "piece": "piece", "bowl": "serving", "cup": "cup", "glass": "glass"}[SIDE[n]]
    nm = "Aloo Tikki / Hashbrown" if n.startswith("Classic Aloo") else n
    nm = re.sub(r" \(eggless\)", " (Eggless)", nm)
    d = "veg" if not re.search(r"chicken", n, re.I) else "nonveg"
    add(f"Subway {nm}", r, f"one:1 {unit} ({g} g):{g}", "one", [], d, SIDE_FIBRE.get(n, 0))

# old Subway rows to retire (everything the app had before the official chart)
old = []
for f in ["src/data/offlineFoodDb.json", "src/data/extraFoods.json"]:
    for x in json.loads((ROOT.parent / "frontend" / f).read_text()):
        if "subway" in x["n"].lower():
            old.append(x["n"])
mine = set(all_new)
old = sorted({o for o in old if o not in mine})
lines = []
for i, (name, per, ports, default, aliases, d) in enumerate(out):
    rep = ";".join(old) if i == 0 else ""
    lines.append(f"{name}|{per}|{ports}|{default}|{aliases}|{rep}|{d}!")
(ROOT / "subway_india_rows.txt").write_text("\n".join(lines) + "\n")
print(len(lines), "rows;", len(old), "old Subway entries retired")
