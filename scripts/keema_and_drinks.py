"""Keema dishes (recipes) and drinks made at home. Used by add_recipe_dishes.py.

Drinks come from frontend/src/data/drinkMixes.json, which the app reads too, so the listed calories of
"Hot Chocolate (with Milk)" are always the same sum the powder, milk and sugar controls start from.
Whittard: values, 3 heaped tsp = 20 g and 200 ml milk are from its own label and product page. Bournvita: 2 heaped tsp = 20 g (pack).
Other brands' powder values are typical label figures, so those drinks are marked as estimates.
"""
import json
from pathlib import Path

MIX = json.loads((Path(__file__).resolve().parent.parent / "frontend/src/data/drinkMixes.json").read_text(encoding="utf-8"))

ING = {"soyagranules": (345, 52, 33, 0.5, 13), "naandough": (290, 8.5, 52, 5, 2.2)}

PARATHA = "piece:1 medium paratha (about 105 g):105;small:1 small paratha (about 80 g):80;large:1 large paratha (about 130 g):130"
DISHES = f"""
## keema: raw mince weights, cooked down in the filling
Chicken Keema Paratha|105|atta:42 chicken:45 onion:10 oil:6|{PARATHA}|chicken keema paratha,chicken kheema paratha,chicken qeema paratha,chicken paratha,chicken stuffed paratha,murgh keema paratha,chicken keema parantha||non_veg
Mutton Keema Paratha|105|atta:42 muttonmince:45 onion:10 oil:6|{PARATHA}|mutton keema paratha,mutton kheema paratha,mutton qeema paratha,mutton paratha,lamb keema paratha,mutton keema parantha||non_veg
Soya Keema Paratha|105|atta:42 soyagranules:12 onion:15 oil:6|{PARATHA}|soya keema paratha,soya paratha,soya chunks paratha,soya kheema paratha||veg
Egg Keema Paratha|125|atta:42 egg:50 onion:12 oil:7|piece:1 medium paratha (about 125 g):125;small:1 small paratha (about 95 g):95;large:1 large paratha (about 155 g):155|egg keema paratha,anda keema paratha,egg bhurji paratha||egg
Chicken Cheese Paratha|110|atta:42 chicken:38 cheese:15 onion:6 oil:5|piece:1 medium paratha (about 110 g):110;small:1 small paratha (about 85 g):85;large:1 large paratha (about 135 g):135|chicken cheese paratha,chicken and cheese paratha||non_veg
Mughlai Paratha (Egg and Keema)|190|maida:60 egg:50 muttonmince:40 onion:20 oil:20|piece:1 paratha (about 190 g):190;half:Half paratha (about 95 g):95|mughlai paratha,moghlai paratha,mughlai porota,moglai paratha,baida roti||non_veg
Aloo Pyaz Paratha|120|atta:42 potato:45 onion:20 oil:5|piece:1 medium paratha (about 120 g):120;small:1 small paratha (about 90 g):90;large:1 large paratha (about 150 g):150|aloo pyaz paratha,aloo onion paratha,potato onion paratha||veg
Aloo Gobi Paratha|120|atta:42 potato:30 cauliflower:35 oil:5|piece:1 medium paratha (about 120 g):120;small:1 small paratha (about 90 g):90;large:1 large paratha (about 150 g):150|aloo gobi paratha,aloo gobhi paratha||veg
Paneer Onion Paratha|105|atta:42 paneer:30 onion:20 oil:5|{PARATHA}|paneer onion paratha,paneer pyaz paratha||veg
Ajwain Paratha|65|atta:42 oil:6|piece:1 medium paratha (about 65 g):65;small:1 small paratha (about 50 g):50;large:1 large paratha (about 80 g):80|ajwain paratha,ajwain ka paratha,namak ajwain paratha,jeera paratha||veg
Keema Naan|140|naandough:95 muttonmince:45 onion:8 butter:4|piece:1 naan (about 140 g):140;half:Half naan (about 70 g):70|keema naan,kheema naan,mutton keema naan,chicken keema naan||non_veg
Keema Kulcha|130|naandough:85 muttonmince:42 onion:10 butter:5|piece:1 kulcha (about 130 g):130;half:Half kulcha (about 65 g):65|keema kulcha,kheema kulcha||non_veg
Keema Parotta|150|maida:58 muttonmince:50 onion:25 oil:14|piece:1 parotta (about 150 g):150;half:Half parotta (about 75 g):75|keema parotta,kheema parotta,keema porotta,stuffed parotta||non_veg
Chicken Keema Masala|100|chicken:75 onion:30 tomato:30 oil:6|katori:1 katori (about 150 g):150;small:1 small katori (about 100 g):100;bowl:1 bowl (about 220 g):220|chicken keema,chicken keema masala,chicken kheema masala,chicken keema curry,chicken keema gravy,keema masala chicken||non_veg
Chicken Keema Matar|100|chicken:65 peas:25 onion:25 tomato:25 oil:5|katori:1 katori (about 150 g):150;small:1 small katori (about 100 g):100;bowl:1 bowl (about 220 g):220|chicken keema matar,chicken keema mutter,chicken keema peas||non_veg
Mutton Keema Masala|100|muttonmince:72 onion:30 tomato:30 oil:4|katori:1 katori (about 150 g):150;small:1 small katori (about 100 g):100;bowl:1 bowl (about 220 g):220|mutton keema,mutton keema masala,mutton kheema,keema masala,keema,kheema,keema curry,lamb keema|Mutton Keema|non_veg
Soya Keema Masala|100|soyagranules:22 onion:30 tomato:35 oil:6|katori:1 katori (about 150 g):150;small:1 small katori (about 100 g):100;bowl:1 bowl (about 220 g):220|soya keema,soya keema masala,soya kheema,soya granules sabzi,soya keema curry||veg
Egg Keema|100|egg:75 onion:30 tomato:25 oil:6|katori:1 katori (about 150 g):150;small:1 small katori (about 100 g):100;bowl:1 bowl (about 220 g):220|egg keema,anda keema,egg kheema||egg
Keema Samosa|50|maida:18 muttonmince:25 onion:8 oil:5|piece:1 samosa (about 50 g):50;two:2 samosas (about 100 g):100|keema samosa,kheema samosa,mutton samosa,chicken samosa,meat samosa||non_veg
Keema Roll|190|maida:55 muttonmince:75 onion:25 oil:14|piece:1 roll (about 190 g):190;half:Half roll (about 95 g):95|keema roll,kheema roll,keema kathi roll,mutton keema roll,chicken keema roll||non_veg
Keema Puff|90|maida:35 butter:16 muttonmince:32 onion:12|piece:1 puff (about 90 g):90|keema puff,mutton puff,kheema puff,keema patty||non_veg
Keema Maggi|300|noodlecake:70 muttonmince:50 onion:20 oil:4|bowl:1 bowl (about 300 g):300;half:Half bowl (about 150 g):150|keema maggi,keema noodles,chicken keema maggi||non_veg
Chicken Kebab|100|chicken:115 curd:12 onion:8 oil:4|piece:1 kebab (about 35 g):35;plate:1 plate, 6 kebabs (about 210 g):210|chicken kebab,chicken kabab,chicken kebabs,chicken kabob,murgh kebab|Chicken kebab|non_veg
"""

# name | per 100 g | portions | aliases | replaces | diet
_p = {d["n"].split(" ")[0]: d for d in MIX["drinks"]}
def _row(name, d, aliases):
    v = d["per100"]
    return (f"{name}|{v['cal']},{v['p']},{v['c']},{v['f']},{v['fb']}|tsp:1 heaped tsp (about {d['tsp']:g} g):{d['tsp']};tbsp:1 tbsp (about {d['tbsp']:g} g):{d['tbsp']}|{aliases}||veg")
DIRECT = "\n".join([
    _row("Hot Chocolate Powder", _p["Hot"], "hot chocolate powder,drinking chocolate powder,chocolate powder,cocoa mix"),
    _row("Whittard Luxury Hot Chocolate Powder", _p["Whittard"], "whittard powder,whittard hot chocolate powder"),
    _row("Horlicks Powder", _p["Horlicks"], "horlicks powder"),
    _row("Boost Powder", _p["Boost"], "boost powder"),
    _row("Bournvita Powder", _p["Bournvita"], "bournvita powder"),
    _row("Instant Coffee Powder", _p["Instant"], "instant coffee powder,coffee powder,nescafe powder,bru powder"),
])


# A glass of each brand's milk. The maker's own figures per 100 ml (bamulnandini.coop, aavin.tn.gov.in, akshayakalpa.org); 1 ml weighs 1.032 g.
_SAID = {
    "nandini_toned": "nandini milk,nandini blue milk,nandini toned", "nandini_std": "nandini standard milk,nandini standardized milk", "nandini_shubham": "nandini shubam milk,shubham milk,nandini shubham",
    "nandini_full": "nandini full cream,nandini samrudhi milk", "nandini_double": "nandini double toned", "aavin_toned": "aavin milk,aavin blue milk,aavin nice,aavin toned milk,aavin nice milk",
    "aavin_cow": "aavin cow milk,aavin delite,aavin delite milk", "aavin_green": "aavin green milk,aavin green magic,aavin standardised milk", "aavin_full": "aavin full cream milk,aavin orange milk,aavin premium,aavin premium milk",
    "aavin_double": "aavin diet milk,aavin double toned milk,aavin diet", "akshayakalpa_cow": "akshayakalpa milk,akshayakalpa,akshayakalpa organic milk,akshayakalpa cow milk,akshaya kalpa milk,organic milk,organic cow milk",
    "akshayakalpa_a2": "akshayakalpa a2 milk,amrutha a2 milk,akshayakalpa amrutha milk", "akshayakalpa_slim": "akshayakalpa slim milk,akshayakalpa skimmed milk",
}
def milks():
    out = []
    for key, d in MIX["milks"].items():
        if "brand" not in d:
            continue
        v, k = d["per100"], 2.5
        out.append({"n": d["full"], "cal": round(v["cal"] * k), **{x: round(v[x] * k, 1) for x in ("p", "c", "f", "fb")}, "u": "1 glass, 250 ml (258 g)", "cat": "reference", "diet": "veg",
                    "per100": {x: round(v[x] / 1.032, 1) for x in v}, "baseKey": "glass", "baseGrams": 258,
                    "portions": [{"key": "glass", "label": "1 glass, 250 ml (258 g)", "grams": 258}, {"key": "cup", "label": "1 cup, 150 ml (155 g)", "grams": 155}, {"key": "packet", "label": "Half litre packet, 500 ml (516 g)", "grams": 516}],
                    "aliases": _SAID[key].split(","), "est": False, "replaces": ["Akshayakalpa Organic Cow Milk (250ml)"] if key == "akshayakalpa_cow" else [], "recipe": True})
    return out


def drinks():
    """Listed values = the starting mix: spoons of powder + milk + sugar."""
    out = []
    milk, s = MIX["milks"]["toned"]["per100"], MIX["sugar"]
    for d in MIX["drinks"]:
        v, g = d["per100"] or {}, d.get("spoons", 0) * d.get("tsp", 0)
        t = {k: v.get(k, 0) * g / 100 + milk[k] * d["ml"] / 100 for k in milk}
        t["cal"] += d["sugar"] * s["tsp"] * s["cal"]
        t["c"] += d["sugar"] * s["tsp"]
        parts = ([f"{d['spoons']} tsp powder"] if g else []) + [f"{d['ml']} ml milk"] + ([f"{d['sugar']} tsp sugar"] if d["sugar"] else [])
        out.append({"n": d["n"], "cal": round(t["cal"]), **{k: round(t[k], 1) for k in ("p", "c", "f", "fb")}, "u": f"1 mug ({', '.join(parts)})",
                    "cat": "beverages", "diet": "veg", "aliases": d["aliases"], "est": True, "replaces": d.get("replaces", []), "recipe": True})
    return out
