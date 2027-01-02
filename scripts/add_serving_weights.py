"""Adds "g", what one serving weighs, to foods whose unit is only "1 bowl" or "1 plate", so they can be logged in grams.

  python3 scripts/add_serving_weights.py

1. Foods from the Indian Nutrient Databank and the general food files take the weight from the source itself.
2. Of the rest (mostly restaurant food), a weight is worked out from the nutrients: the share of a food that is not water
   is steady for some kinds (biryani, burgers, bread). The share comes from our own foods with a known weight, and a kind
   is used only when it gets most of those right. These carry "ge": 1. 
3. What is left gets the typical share for that exact sort of dish (100 minus its water, from USDA and IFCT tables), listed
   in TYPICAL below, or a fixed weight in FIXED for spices and sachets. These carry "ge": 1 too.
"""
import csv, json, re, sys
from collections import defaultdict
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "frontend" / "src" / "data"
SRC = ROOT / "backend" / "data"
norm = lambda s: re.sub(r"\s+", " ", s.strip().lower())
num = lambda v: float(v) if v not in (None, "") else 0.0
WEIGHED = re.compile(r"\d+(?:\.\d+)?\s*(?:g|ml)\b")

# everyday staples, each checked against its usual value per 100 g (rice 130 kcal, boiled egg 155, roti about 260, dosa about 180)
STAPLES = {
    "Cooked White Rice": 130, "Steamed Basmati Rice": 130, "Boiled Egg": 44, "Chapati/Roti": 28, "Tawa Roti / Phulka (No Ghee)": 30,
    "Plain Dosa": 75, "Steamed Idli": 40, "Medu Vada": 50, "Coconut Chutney": 30, "Samosa (Potato & peas, 1 pc)": 100,
    "Pongal (Rameshwaram Cafe style)": 250, "fried rice": 137,
}

# first match wins
KINDS = [(k, re.compile(rf"\b(?:{p})\b")) for k, p in [
    ("shake", r"shakes?|milkshakes?|smoothie|lassi|krusher|frappe|falooda"),
    ("icecream", r"ice cream|sundae|gelato|kulfi|mcflurry|soft serve|float"),
    ("drink", r"tea|coffee|juice|latte|cappuccino|mocha|soda|cola|fanta|thums up|minute maid|lemonade|cooler|drink"),
    ("soup", r"soup|shorba|jjigae|pho|ramen|ramyun|thukpa|rasam|tang|stew"),
    ("salad", r"salad|raita|slaw"),
    ("meal", r"meals?|thali|platter|combo"),
    ("sushi", r"sushi|nigiri|maki|gimbap|kimbap|hosomaki|uramaki|gunkan|onigiri"),
    ("crisps", r"chips|nachos|namkeen|mixture|murukku|chakli|chikki|popcorn|papad|khakhra|sev|mathri|papdi|biscuits?|cookies?"),
    ("handheld", r"burgers?|sandwich|sub|wraps?|rolls?|frankie|burrito|tacos?|pizza|puff|quesadilla|hot dog|maharaja mac|mcaloo tikki|mcchicken|mcveggie|filet o fish|zinger"),
    ("rice", r"biryani|biriyani|pulao|fried rice|rice|khichdi|bath|nasi goreng|bibimbap"),
    ("noodles", r"noodles?|chow ?mein|hakka|pasta|penne|spaghetti|macaroni|lasagn[ae]|maggi|phad thai|pad thai|japchae|jjajangmyeon"),
    ("cake", r"cakes?|cheesecake|pastry|brownies?|muffins?|donuts?|doughnut|tarts?|pie|cupcakes?"),
    ("fried", r"samosa|kachori|vada|vadai|pakora|bonda|bajji|bhajji|cutlet|tikki|nuggets|mcnuggets|fries|strips|wings"),
    ("bread", r"roti|rotti|chapati|paratha|naan|kulcha|parotta|phulka|thepla|bhatura|pav|bun|toast|bread|bagel|croissants?|focaccia"),
    ("pancake", r"dosa|uttapam|cheela|chilla|adai|pesarattu|appam|pancakes?"),
    ("idli", r"idlis?|dhokla|puttu|momos?|gyoza|dim sum"),
    ("grill", r"tikka|kebab|kabab|tandoori|grilled|yakitori|karaage"),
    ("gravy", r"curry|masala|korma|kurma|gassi|makhani|butter chicken|handi|kadai|kadhai|pulusu|kofta|gravy"),
    ("upma", r"upma|poha|pongal|daliya"),
]]


# grams in a level teaspoon, tablespoon, sachet or piece (USDA measures)
FIXED = {
    "parsley dried": 0.5, "epazote": 0.8, "chives dried": 0.2, "thyme fresh": 0.8, "bay leaf": 0.6, "tarragon dried": 0.6, "peppermint": 0.5, "salt": 6,
    "coriander leaves dried": 0.6, "sage ground": 0.7, "saffron": 0.7, "parsley fresh": 1.3, "rosemary fresh": 0.7, "cayenne pepper": 1.8, "spearmint dried": 0.5,
    "basil dried": 0.7, "baking soda": 4.6, "tomato ketchup mp": 17, "pepper hot sauce": 15, "tabasco sauce": 15, "McDonald's Peri Peri Mix (1 sachet)": 5,
    "French Dressing (2 tbsp)": 31, "Tomato Onion Chutney": 30, "Mint Coriander Chutney": 30, "Curd / Plain Dahi": 150, "Boondi Raita": 150, "Rasam (South Indian)": 150,
    "McDonald's Plain Tea": 150, "McDonald's Filter Coffee": 150, "The Rameshwaram Cafe Filter Coffee": 150,
}

# share of the dish that is not water; first match wins
TYPICAL = [(re.compile(p, re.I), v) for p, v in [
    # japanese and korean
    (r"sashimi", .30), (r"katsu \(4", .50), (r"chashu plate", .42), (r"yakitori", .35), (r"tsukune", .38),
    (r"inari", .38), (r"nigiri|gunkan", .36), (r"sushi roll \(fried|crispy|tempura.*(maki|roll)|katsu sushi", .42), (r"gimbap|kimbap|onigiri", .38), (r"sushi|maki\b", .36),
    (r"corn dog", .52), (r"korean fried chicken|ebi tempura", .50), (r"mandu.*fried", .50), (r"mandu|shumai|dimsum", .38), (r"jeon", .40), (r"hotteok|taiyaki", .62), (r"dorayaki", .74), (r"mochi", .65),
    (r"takoyaki", .35), (r"\bbao\b", .52), (r"\bsando$", .52), (r"bingsu", .25),
    (r"eomuk", .12), (r"jjigae", .15), (r"pho\b", .15), (r"jjamppong|thukpa", .17), (r"ramen|ramyun", .20), (r"khowsuey", .27),
    (r"yaki ?udon|yaki soba|omurice|katsudon|gyudon|poke bowl|dak galbi|make your bowl", .34),
    # satay, asian stir fries and curries with rice
    (r"satay", .40), (r"thai (green|red) curry", .30), (r"stir fry|stuffed mushroom", .21), (r"kung pao|schezwan \(|chilli basil", .28), (r"auntie fung", .34),
    # meals
    (r"rajasthani thali", .40), (r"dal baati", .42), (r"litti", .38), (r"chole bhature with lassi", .33), (r"chole (bhature|kulche)", .44), (r"chole aloo", .30), (r"mac meal", .35), (r"thali|meals", .33),
    # chaat and sides
    (r"sweet chutney\)", .36), (r"pani puri", .28), (r"dahi puri", .35), (r"bhel puri", .42), (r"papdi", .95), (r"bhalla|corn chaat", .30), (r"rasam vada", .22),
    (r"potato cauliflower", .20), (r"potato fenugreek", .27), (r"canjee", .04),
    # fizzy and milky drinks, then ice cream
    (r"coke float", .17), (r"minute maid|fanta\b|thums up", .115), (r"iced tea", .09), (r"mcdonald's cold coffee", .17), (r"falooda", .28), (r"mcshake|mcdonald's.*milkshake", .27), (r"shake|krusher", .30),
    (r"sorbet", .30), (r"cornetto", .60), (r"\bfeast\b", .58), (r"soft serve", .35), (r"mcflurry", .40), (r"naturals", .39), (r"fruit salad", .30), (r"brownie with ice cream", .58), (r"(pie|fudge).*corner house", .48),
    (r"fruit zest|lychee|banana split|gadbad|gudbud", .42), (r"sundae", .47),
    # cafe and bakery
    (r"coated (almond|hazelnut)|chocolate bar", .98), (r"kaju katli", .92), (r"choco fills", .97), (r"cream cheese bagel", .58), (r"bagel", .50), (r"(hummus|egg & cheese|mushroom and cheese|charcoal chicken).*croissant", .55), (r"croissant", .77),
    (r"cheese ?cake", .52), (r"brownie$", .83), (r"cookie( \(eggless\))?$", .91), (r"tea cake", .74), (r"cake \(slice\)|pastry", .65), (r"tiramisu|mousse", .49), (r"tres leches|pudding", .42), (r"hazelnut jar", .55),
    (r"breakfast pancakes", .52), (r"pancakes", .58), (r"shakshuka", .25), (r"toast|sourdough$", .50), (r"hummus and pita", .50), (r"baked.*fries", .55), (r"fries|onion rings", .60),
    (r"pizza", .54), (r"pasta", .34), (r"lasagna", .38), (r"calzone", .52), (r"korean bun", .55), (r"salad", .24), (r"burger|mcspicy|mcdouble|mcgrill|sandwich|brioche|wrap|melt", .48),
    # indian mains
    (r"holige", .72), (r"hot & crispy", .50), (r"scotch egg|nargisi|mutton chops", .40), (r"chicken 65|chilli chicken|apollo fish|fish fry|fry \(|fry$", .43), (r"sukka|pepper|ghee roast", .38), (r"pollichathu|gongura mutton", .32),
    (r"butter chicken", .30), (r"curry|gassi|gongura|pulusu", .27),
]]


def kind_of(name):
    t = re.sub(r"\(.*?\)", " ", name.lower().replace("-", " "))
    t = re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", "", t))
    return next((k for k, r in KINDS if r.search(t)), None)


def sources():
    per100, whole = {}, {}
    for r in csv.DictReader(open(SRC / "food-calorie-data.csv", encoding="utf-8-sig")):
        if r.get("food_code") and num(r["energy_kcal"]) > 0 and num(r.get("unit_serving_energy_kcal")) > 0:
            per100[norm(r["food_name"])] = num(r["energy_kcal"])
    for i in range(1, 6):
        for r in csv.DictReader(open(SRC / f"FOOD-DATA-GROUP{i}.csv", encoding="utf-8-sig")):
            g = num(r["Water"]) + num(r["Protein"]) + num(r["Carbohydrates"]) + num(r["Fat"])
            if g > 0 and num(r["Caloric Value"]) > 0:
                whole[norm(r["food"])] = num(r["Caloric Value"]) / g * 100
    return per100, whole


def main():
    files = {f: json.loads((DATA / f"{f}.json").read_text(encoding="utf-8")) for f in ("offlineFoodDb", "extraFoods")}
    foods = [x for rows in files.values() for x in rows]
    per100, whole = sources()
    solids = lambda x: x["p"] + x["c"] + x["f"]
    tidy = lambda g: round(g) if g < 50 else round(g / 5) * 5

    known, todo = defaultdict(list), []
    for x in foods:
        x.pop("g", None), x.pop("ge", None)
        unit = WEIGHED.search(x["u"])
        if x.get("per100", {}).get("cal") and x["cal"]:
            g = x["cal"] / x["per100"]["cal"] * 100
        elif unit:
            g = float(re.match(r"[\d.]+", unit.group()).group())
        else:
            todo.append(x)
            continue
        if g > 0 and 0 < solids(x) / g < 1.05:
            known[kind_of(x["n"])].append(solids(x) / g)

    exact = 0
    for x in todo:
        if x["n"] in STAPLES:
            x["g"] = STAPLES[x["n"]]
            exact += 1
            continue
        density = per100.get(norm(x["n"])) or whole.get(norm(x["n"]))
        if not density or x["cal"] < 2:
            continue
        g = x["cal"] / density * 100  # scaled to our own calories, in case they were corrected since
        # no food is denser than oil or lighter than its own solids
        if 1 <= g <= 1200 and solids(x) <= g * 1.05:
            x["g"] = tidy(g) if g >= 10 else round(g, 1)
            known[kind_of(x["n"])].append(solids(x) / g)
            exact += 1

    good = {}
    for k, v in known.items():
        if not k or k == "meal" or len(v) < 12:
            continue
        m = median(v)
        hit = sum(abs(s / m - 1) <= 0.3 for s in v) / len(v)
        if hit >= 0.75:
            good[k] = m
        print(f"{k:9} {len(v):4} known, share {m:.2f}, {hit:.0%} within 30%{'' if hit >= 0.75 else '  not used'}")

    # a source weight far from what this kind of food can be (khakhra as heavy as dough) gives way to the worked out one
    for x in todo:
        k = kind_of(x["n"])
        if "g" in x and x["n"] not in STAPLES and norm(x["n"]) in per100 and k in good and solids(x) >= 2 and not 0.6 <= solids(x) / x["g"] / good[k] <= 1.7:
            print(f"  source weight set aside: {x['n']} ({x['u']}) {x['g']} g")
            del x["g"]
            exact -= 1

    est = 0
    for x in todo:
        k = kind_of(x["n"])
        if "g" in x or k not in good or solids(x) < 2:
            continue
        g = solids(x) / good[k]
        if 8 <= g <= 900:
            x["g"], x["ge"] = tidy(g), 1
            est += 1
    typical = 0
    for x in todo:
        if "g" in x:
            continue
        share = next((v for p, v in TYPICAL if p.search(x["n"])), None)
        if x["n"] in FIXED or (share and solids(x) >= 2):
            x["g"], x["ge"] = FIXED.get(x["n"]) or tidy(solids(x) / share), 1
            typical += 1
            if "--show" in sys.argv:
                print(f"  {x['g']:>5} g  {x['cal'] / x['g'] * 100:4.0f}/100g  {x['n']} ({x['u']}) {x['cal']:.0f} kcal")
    left = [x["n"] for x in todo if "g" not in x]
    print(f"{len(todo)} without a weight: {exact} from the source, {est} worked out, {typical} typical for the dish, {len(left)} left")
    print(" | ".join(left[::5]))
    for f, rows in files.items():
        p = DATA / f"{f}.json"
        end = "\n" if p.read_text(encoding="utf-8").endswith("\n") else ""
        style = {"separators": (",", ":")} if f == "offlineFoodDb" else {"indent": 1}
        p.write_text(json.dumps(rows, ensure_ascii=False, **style) + end, encoding="utf-8")


main()
