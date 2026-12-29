#!/usr/bin/env python3
"""
Builds frontend/src/data/referenceFoods.json: whole foods defined PER 100 g with real portion weights.

Every nutrient value is per 100 g (USDA FoodData Central standard-reference values, rounded). Every portion is a
weight in grams (USDA household measures where one exists; otherwise a typical size, marked approx=True).
The app multiplies per-100 g values by the portion's grams, so 'apple slice' and 'whole apple' always agree.

  python3 scripts/build_reference_foods.py
"""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "frontend" / "src" / "data" / "referenceFoods.json"

# portion helper: key, singular noun/label, grams, approx
def P(key, label, grams, approx=False):
    return {"key": key, "label": label, "grams": grams, **({"approx": True} if approx else {})}

G100 = P("g100", "100 g", 100)
FOODS = []

def F(name, cat, per100, portions, count, aliases=(), replaces=(), diet="veg", est=False):
    cal, p, c, f, fb = per100
    FOODS.append({"n": name, "cat": cat, "per100": {"cal": cal, "p": p, "c": c, "f": f, "fb": fb},
                  "portions": portions + [G100], "count": count, "aliases": list(aliases), "replaces": list(replaces), "diet": diet, **({"est": True} if est else {})})

# ───────── Fruits ─────────
F("Apple", "fruit", (52, 0.3, 13.8, 0.2, 2.4),
  [P("whole", "1 medium apple (182 g)", 182), P("slice", "1 slice (1/8 apple)", 23, True), P("cup", "1 cup sliced (109 g)", 109)],
  "whole", ["apples", "seb", "fresh apple", "golden delicious apple", "pink lady apple", "granny smith apple", "green apple", "red apple"], ["Fresh Apple", "apple raw", "apples raw", "apple", "Apple (Medium)"])
F("Banana", "fruit", (89, 1.1, 22.8, 0.3, 2.6),
  [P("whole", "1 medium banana (118 g)", 118), P("slice", "1 slice (about 1 cm)", 10, True), P("cup", "1 cup sliced (150 g)", 150)],
  "whole", ["bananas", "kela", "fresh banana"], ["Fresh Banana", "banana", "bananas raw", "banana raw", "Banana (Medium)"])
F("Orange", "fruit", (47, 0.9, 11.8, 0.1, 2.4),
  [P("whole", "1 medium orange (131 g)", 131), P("slice", "1 segment", 13, True), P("cup", "1 cup sections (180 g)", 180)],
  "whole", ["oranges", "santra", "orange raw", "oranges raw"], ["orange", "orange raw", "oranges raw"])
F("Mango", "fruit", (60, 0.8, 15, 0.4, 1.6),
  [P("whole", "1 medium mango, flesh only (about 200 g)", 200, True), P("cup", "1 cup diced (165 g)", 165), P("piece", "1 cube (about 2 cm)", 10, True)],
  "whole", ["mangoes", "mangos", "aam", "mango raw"], ["mango", "mangos raw", "mango raw", "mangoes raw"])
F("Grapes", "fruit", (69, 0.7, 18.1, 0.2, 0.9),
  [P("piece", "1 grape", 5), P("cup", "1 cup (151 g)", 151)],
  "piece", ["grape", "angoor", "grapes raw"], ["grapes", "grapes raw", "grape raw"])
F("Papaya", "fruit", (43, 0.5, 10.8, 0.3, 1.7),
  [P("cup", "1 cup cubes (140 g)", 140), P("piece", "1 cube (about 2 cm)", 10, True)],
  "cup", ["papita", "papaya raw"], ["papaya", "papaya raw"])
F("Guava", "fruit", (68, 2.6, 14.3, 1, 5.4),
  [P("whole", "1 guava (55 g)", 55), P("cup", "1 cup pieces (165 g)", 165)],
  "whole", ["guavas", "amrood", "peru", "guava raw"], ["guava", "guava raw", "guavas raw"])
F("Pineapple", "fruit", (50, 0.5, 13.1, 0.1, 1.4),
  [P("slice", "1 slice (84 g)", 84), P("cup", "1 cup chunks (165 g)", 165), P("piece", "1 chunk (about 2 cm)", 12, True)],
  "slice", ["anannas", "pineapple raw"], ["pineapple", "pineapple raw"])
F("Watermelon", "fruit", (30, 0.6, 7.6, 0.2, 0.4),
  [P("cup", "1 cup diced (152 g)", 152), P("wedge", "1 wedge (286 g)", 286), P("piece", "1 cube (about 2 cm)", 10, True)],
  "cup", ["tarbooz", "watermelon raw"], ["watermelon", "watermelon raw"])
F("Muskmelon (Cantaloupe)", "fruit", (34, 0.8, 8.2, 0.2, 0.9),
  [P("cup", "1 cup cubes (177 g)", 177), P("wedge", "1 wedge (1/8 melon, 69 g)", 69)],
  "cup", ["muskmelon", "cantaloupe", "kharbuja", "melon", "cantaloupe melon"], ["cantaloupe raw", "muskmelon raw", "melons cantaloupe raw"])
F("Pomegranate", "fruit", (83, 1.7, 18.7, 1.2, 4),
  [P("cup", "1 cup seeds (174 g)", 174), P("half_cup", "1/2 cup seeds (87 g)", 87)],
  "cup", ["anaar", "pomegranate seeds", "pomegranate raw"], ["pomegranate", "pomegranate raw"])
F("Strawberries", "fruit", (32, 0.7, 7.7, 0.3, 2),
  [P("piece", "1 medium strawberry (12 g)", 12), P("cup", "1 cup halves (152 g)", 152)],
  "piece", ["strawberry", "strawberries raw", "strawberry raw"], ["strawberries", "strawberries raw", "strawberry"])
F("Blueberries", "fruit", (57, 0.7, 14.5, 0.3, 2.4),
  [P("cup", "1 cup (148 g)", 148)], "cup", ["blueberry", "blueberries raw"], ["blueberries", "blueberries raw"])
F("Kiwi", "fruit", (61, 1.1, 14.7, 0.5, 3),
  [P("whole", "1 kiwi (69 g)", 69)], "whole", ["kiwi fruit", "kiwis", "kiwifruit", "green kiwi", "gold kiwi", "golden kiwi", "kiwifruit gold", "kiwifruit green"], ["kiwi", "kiwi fruit raw", "kiwifruit raw"])
F("Pear", "fruit", (57, 0.4, 15.2, 0.1, 3.1),
  [P("whole", "1 medium pear (178 g)", 178), P("slice", "1 slice (1/8 pear)", 22, True)],
  "whole", ["pears", "nashpati", "pear raw"], ["pear", "pears raw", "bartlett pear"])
F("Peach", "fruit", (39, 0.9, 9.5, 0.3, 1.5),
  [P("whole", "1 medium peach (150 g)", 150)], "whole", ["peaches", "aadu"], ["peach", "peaches raw", "peach raw"])
F("Plum", "fruit", (46, 0.7, 11.4, 0.3, 1.4),
  [P("whole", "1 plum (66 g)", 66)], "whole", ["plums", "aloo bukhara"], ["plum", "plums raw", "plum raw"])
F("Cherries", "fruit", (63, 1, 16, 0.2, 2.1),
  [P("cup", "1 cup pitted (138 g)", 138)], "cup", ["cherry"], ["cherries", "cherries raw", "cherry"])
F("Lemon", "fruit", (29, 1.1, 9.3, 0.3, 2.8),
  [P("whole", "1 lemon (58 g)", 58)], "whole", ["lemons", "nimbu"], ["lemon", "lemon raw", "lemons"])
F("Coconut (Fresh)", "fruit", (354, 3.3, 15.2, 33.5, 9),
  [P("piece", "1 piece (45 g)", 45), P("cup", "1 cup shredded (80 g)", 80)],
  "piece", ["fresh coconut", "nariyal", "coconut meat", "coconut raw"], ["coconut meat", "coconut whole coconut", "coconut meat raw"])
F("Dates (Medjool)", "fruit", (277, 1.8, 75, 0.2, 6.7),
  [P("piece", "1 date (24 g)", 24)], "piece", ["medjool dates", "medjool", "medjool date"], [])
F("Dates (Dried, Khajoor)", "fruit", (282, 2.5, 75, 0.4, 8),
  [P("piece", "1 date (7 g)", 7, True)], "piece", ["khajoor", "khajur", "dried dates", "dried date", "khajoor dates"], ["dates", "date fruit", "dates deglet noor"])
F("Fig (Fresh)", "fruit", (74, 0.8, 19.2, 0.3, 2.9),
  [P("whole", "1 medium fig (50 g)", 50)], "whole", ["figs", "fresh figs", "fresh fig"], ["figs raw", "fig raw", "figs"])
F("Fig (Dried, Anjeer)", "fruit", (249, 3.3, 63.9, 0.9, 9.8),
  [P("piece", "1 dried fig (8 g)", 8)], "piece", ["anjeer", "dried figs", "dried fig"], ["figs dried"])
F("Raisins", "fruit", (299, 3.1, 79.2, 0.5, 3.7),
  [P("piece", "1 raisin", 0.5, True), P("handful", "1 handful (28 g)", 28)], "piece", ["raisin", "kishmish"], ["raisins", "raisins seedless"])
F("Chikoo (Sapota)", "fruit", (83, 0.4, 20, 1.1, 5.3),
  [P("whole", "1 fruit (170 g)", 170)], "whole", ["chiku", "chikoo", "sapota", "sapodilla"], ["sapodilla raw", "sapodilla"])
F("Jackfruit", "fruit", (95, 1.7, 23.3, 0.6, 1.5),
  [P("cup", "1 cup sliced (165 g)", 165)], "cup", ["kathal", "jackfruit raw"], ["jackfruit raw", "jackfruit canned"])
F("Lychee", "fruit", (66, 0.8, 16.5, 0.4, 1.3),
  [P("piece", "1 lychee (10 g)", 10)], "piece", ["litchi", "lychees", "litchis"], ["lychees raw", "litchi raw"])
F("Avocado", "fruit", (160, 2, 8.5, 14.7, 6.7),
  [P("half", "1/2 avocado (68 g)", 68), P("whole", "1 avocado (136 g)", 136)], "half", ["avocados"], ["avocados raw", "avocado raw"])

# ───────── Nuts and seeds ─────────
F("Almonds", "nut", (579, 21.2, 21.6, 49.9, 12.5),
  [P("piece", "1 almond (1.2 g)", 1.2), P("handful", "1 handful (28 g)", 28)], "piece",
  ["almond", "badam", "almonds raw", "raw almonds"], ["almonds raw", "almond", "almonds dried", "Almonds (10 pcs)"])
F("Cashews", "nut", (553, 18.2, 30.2, 43.9, 3.3),
  [P("piece", "1 cashew (1.6 g)", 1.6), P("handful", "1 handful (28 g)", 28)], "piece",
  ["cashew", "cashew nuts", "cashew nut", "kaju"], ["cashew nuts raw", "cashew nuts", "cashews dry roasted"])
F("Walnuts", "nut", (654, 15.2, 13.7, 65.2, 6.7),
  [P("whole", "1 walnut (2 halves, 4 g)", 4), P("half", "1 half (2 g)", 2), P("handful", "1 handful (28 g)", 28)], "whole",
  ["walnut", "akhrot", "walnuts raw"], ["walnuts", "walnuts raw", "english walnuts", "walnut"])
F("Pistachios", "nut", (562, 20.2, 27.2, 45.3, 10.3),
  [P("piece", "1 pistachio (0.6 g)", 0.6), P("handful", "1 handful (28 g)", 28)], "piece",
  ["pistachio", "pista"], ["pistachio nuts raw", "pistachio nuts"])
F("Peanuts", "nut", (567, 25.8, 16.1, 49.2, 8.5),
  [P("piece", "1 peanut (1 g)", 1), P("handful", "1 handful (28 g)", 28)], "piece",
  ["peanut", "moongphali", "groundnut", "groundnuts", "peanuts raw"], ["peanuts raw", "peanuts", "spanish peanuts", "valencia peanuts raw", "virginia peanuts raw", "spanish peanuts roasted"])
F("Hazelnuts", "nut", (628, 15, 16.7, 60.8, 9.7),
  [P("piece", "1 hazelnut (1.3 g)", 1.3), P("handful", "1 handful (28 g)", 28)], "piece", ["hazelnut"], ["hazelnuts raw"])
F("Pecans", "nut", (691, 9.2, 13.9, 72, 9.6),
  [P("piece", "1 pecan half (1.5 g)", 1.5), P("handful", "1 handful (28 g)", 28)], "piece", ["pecan"], ["pecans raw"])
F("Macadamia Nuts", "nut", (718, 7.9, 13.8, 75.8, 8.6),
  [P("piece", "1 nut (2.8 g)", 2.8)], "piece", ["macadamia", "macadamias"], [])
F("Brazil Nuts", "nut", (659, 14.3, 12.3, 67.1, 7.5),
  [P("piece", "1 nut (4.7 g)", 4.7)], "piece", ["brazil nut"], [])
F("Pine Nuts", "nut", (673, 13.7, 13.1, 68.4, 3.7),
  [P("handful", "1 handful (28 g)", 28)], "handful", ["pine nut", "chilgoza"], ["pine nuts dried"])
F("Sunflower Seeds", "nut", (584, 20.8, 20, 51.5, 8.6),
  [P("tbsp", "1 tbsp (9 g)", 9), P("handful", "1 handful (28 g)", 28)], "tbsp", ["sunflower seed", "surajmukhi seeds"], ["sunflower seeds toasted"])
F("Pumpkin Seeds", "nut", (559, 30.2, 10.7, 49, 6),
  [P("tbsp", "1 tbsp (9 g)", 9), P("handful", "1 handful (28 g)", 28)], "tbsp", ["pumpkin seed"], ["pumpkin squash seeds dried"])
F("Chia Seeds", "nut", (486, 16.5, 42.1, 30.7, 34.4),
  [P("tbsp", "1 tbsp (12 g)", 12)], "tbsp", ["chia", "chia seed"], [])
F("Flax Seeds", "nut", (534, 18.3, 28.9, 42.2, 27.3),
  [P("tbsp", "1 tbsp (10 g)", 10, True)], "tbsp", ["flaxseed", "flaxseeds", "flax seed", "alsi", "linseed"], ["flaxseeds"])
F("Sesame Seeds", "nut", (573, 17.7, 23.5, 49.7, 11.8),
  [P("tbsp", "1 tbsp (9 g)", 9)], "tbsp", ["sesame", "til", "sesame seed"], [])

# ───────── Vegetables ─────────
F("Broccoli (raw)", "vegetable", (34, 2.8, 6.6, 0.4, 2.6),
  [P("slice", "1 medium floret (about 15 g)", 15, True), P("cup", "1 cup chopped (91 g)", 91)], "slice",
  ["broccoli", "raw broccoli"], ["broccoli raw", "Broccoli (raw)"])
F("Broccoli (boiled)", "vegetable", (35, 2.4, 7.2, 0.4, 3.3),
  [P("slice", "1 medium floret (about 15 g)", 15, True), P("cup", "1 cup chopped (156 g)", 156)], "slice",
  ["boiled broccoli", "cooked broccoli", "steamed broccoli"], ["broccoli cooked", "Broccoli (boiled)", "Broccoli (boiled, 100 g)"])
F("Cauliflower (raw)", "vegetable", (25, 1.9, 5, 0.3, 2),
  [P("slice", "1 medium floret (about 13 g)", 13, True), P("cup", "1 cup chopped (107 g)", 107)], "slice",
  ["cauliflower", "gobi", "phool gobi", "raw cauliflower"], ["cauliflower raw"])
F("Cauliflower (boiled)", "vegetable", (23, 1.8, 4.1, 0.5, 2.3),
  [P("slice", "1 medium floret (about 13 g)", 13, True), P("cup", "1 cup pieces (124 g)", 124)], "slice",
  ["boiled cauliflower", "cooked cauliflower", "steamed cauliflower"], ["cauliflower cooked"])
F("Carrot", "vegetable", (41, 0.9, 9.6, 0.2, 2.8),
  [P("whole", "1 medium carrot (61 g)", 61), P("baby", "1 baby carrot (10 g)", 10), P("cup", "1 cup chopped (128 g)", 128)], "whole",
  ["carrots", "gajar", "carrot raw", "carrots raw"], ["carrots raw", "carrot raw", "carrot"])
F("Cucumber", "vegetable", (15, 0.7, 3.6, 0.1, 0.5),
  [P("slice", "1 slice (about 7 g)", 7, True), P("cup", "1 cup sliced (104 g)", 104), P("whole", "1 medium cucumber (about 200 g)", 200, True)], "whole",
  ["cucumbers", "kheera", "kakdi", "cucumber raw", "cucumber peeled"], ["cucumber raw", "cucumber with peel raw", "cucumber peeled raw"])
F("Tomato", "vegetable", (18, 0.9, 3.9, 0.2, 1.2),
  [P("whole", "1 medium tomato (123 g)", 123), P("slice", "1 slice (about 20 g)", 20, True), P("cherry", "1 cherry tomato (17 g)", 17), P("cup", "1 cup chopped (180 g)", 180)], "whole",
  ["tomatoes", "tamatar", "tomato raw", "tomatoes raw"], ["tomatoes raw", "tomato raw", "tomato red ripe raw"])
F("Onion", "vegetable", (40, 1.1, 9.3, 0.1, 1.7),
  [P("whole", "1 medium onion (110 g)", 110), P("cup", "1 cup chopped (160 g)", 160)], "whole",
  ["onions", "pyaz", "pyaaz", "onion raw", "sweet onion", "red onion", "white onion"], ["onions raw", "onion raw"])
F("Potato (Boiled)", "vegetable", (87, 1.9, 20.1, 0.1, 1.8),
  [P("whole", "1 medium potato (173 g)", 173), P("cup", "1 cup cubes (156 g)", 156)], "whole",
  ["boiled potato", "boiled potatoes", "potato boiled", "aloo boiled"], ["potato boiled", "potatoes boiled"])
F("Sweet Potato (Boiled)", "vegetable", (76, 1.4, 17.7, 0.1, 2.5),
  [P("whole", "1 medium (130 g)", 130, True), P("cup", "1 cup cubes (133 g)", 133)], "whole",
  ["sweet potato", "shakarkandi", "boiled sweet potato"], ["sweet potato boiled", "sweet potato cooked"])
F("Spinach (Raw)", "vegetable", (23, 2.9, 3.6, 0.4, 2.2),
  [P("cup", "1 cup (30 g)", 30)], "cup", ["spinach", "palak", "palak raw", "spinach raw"], ["spinach raw"])
F("Spinach (Boiled)", "vegetable", (23, 3, 3.8, 0.3, 2.4),
  [P("cup", "1 cup (180 g)", 180)], "cup", ["boiled spinach", "cooked spinach"], ["spinach cooked"])
F("Cabbage", "vegetable", (25, 1.3, 5.8, 0.1, 2.5),
  [P("cup", "1 cup shredded (70 g)", 70)], "cup", ["patta gobi", "cabbage raw"], ["cabbage raw"])
F("Capsicum (Green)", "vegetable", (20, 0.9, 4.6, 0.2, 1.7),
  [P("whole", "1 medium capsicum (119 g)", 119), P("cup", "1 cup chopped (149 g)", 149)], "whole",
  ["green capsicum", "shimla mirch", "green pepper", "green bell pepper", "capsicum"], ["peppers sweet green raw", "green bell pepper raw"])
F("Capsicum (Red)", "vegetable", (31, 1, 6, 0.3, 2.1),
  [P("whole", "1 medium capsicum (119 g)", 119), P("cup", "1 cup chopped (149 g)", 149)], "whole",
  ["red capsicum", "red bell pepper", "red pepper"], ["peppers sweet red raw"])
F("French Beans (Raw)", "vegetable", (31, 1.8, 7, 0.1, 3.4),
  [P("cup", "1 cup pieces (110 g)", 110)], "cup", ["french beans", "green beans"], ["green beans raw", "snap beans raw", "french beans raw"])
F("French Beans (Boiled)", "vegetable", (35, 1.9, 7.9, 0.3, 3.2),
  [P("cup", "1 cup pieces (125 g)", 125)], "cup", ["boiled french beans", "boiled beans", "cooked french beans", "cooked green beans"], ["french beans cooked", "green beans cooked"])
F("Green Peas", "vegetable", (81, 5.4, 14.5, 0.4, 5.7),
  [P("cup", "1 cup (145 g)", 145)], "cup", ["peas", "matar", "green peas raw"], ["peas green raw", "green peas raw"])
F("Sweet Corn (Kernels)", "vegetable", (86, 3.3, 19, 1.4, 2),
  [P("cup", "1 cup kernels (154 g)", 154)], "cup", ["sweet corn", "corn kernels"], ["corn sweet raw", "sweet corn raw"])
F("Zucchini", "vegetable", (17, 1.2, 3.1, 0.3, 1),
  [P("whole", "1 medium zucchini (196 g)", 196)], "whole", ["courgette"], ["zucchini raw", "squash summer zucchini raw"])
F("Lettuce", "vegetable", (14, 0.9, 3, 0.1, 1.2),
  [P("cup", "1 cup shredded (72 g)", 72)], "cup", ["iceberg lettuce", "lettuce raw"], ["lettuce raw", "iceberg lettuce raw", "iceberg lettuce"])
F("Celery", "vegetable", (14, 0.7, 3, 0.2, 1.6),
  [P("stalk", "1 medium stalk (40 g)", 40)], "stalk", ["celery raw"], ["celery raw"])
F("Beetroot", "vegetable", (43, 1.6, 9.6, 0.2, 2.8),
  [P("whole", "1 beet (82 g)", 82)], "whole", ["beet", "beets", "beetroots", "chukandar"], ["beets raw", "beet raw", "beetroot raw"])
F("Radish", "vegetable", (16, 0.7, 3.4, 0.1, 1.6),
  [P("piece", "1 small radish (4.5 g)", 4.5)], "piece", ["radishes", "mooli"], ["radishes raw", "radish raw"])
F("Brinjal (Eggplant)", "vegetable", (25, 1, 5.9, 0.2, 3),
  [P("cup", "1 cup cubes (82 g)", 82)], "cup", ["brinjal", "eggplant", "baingan", "aubergine"], ["eggplant raw", "brinjal raw"])
F("Okra (Bhindi)", "vegetable", (33, 1.9, 7.5, 0.2, 3.2),
  [P("cup", "1 cup sliced (100 g)", 100)], "cup", ["okra", "bhindi", "ladies finger", "lady finger"], ["okra raw", "okra"])
F("Pumpkin", "vegetable", (26, 1, 6.5, 0.1, 0.5),
  [P("cup", "1 cup cubes (116 g)", 116)], "cup", ["kaddu", "pumpkin raw"], ["pumpkin raw"])
F("Mushrooms (White)", "vegetable", (22, 3.1, 3.3, 0.3, 1),
  [P("piece", "1 medium mushroom (18 g)", 18), P("cup", "1 cup pieces (70 g)", 70)], "piece",
  ["mushroom", "mushrooms raw", "mushroom raw"], ["mushrooms white raw", "mushrooms raw"])
F("Garlic", "vegetable", (149, 6.4, 33, 0.5, 2.1),
  [P("clove", "1 clove (3 g)", 3)], "clove", ["lehsun", "lasun", "garlic cloves", "garlic clove"], ["garlic raw"])


# ───────── Proteins and pulses (raw ingredient rows in the old data had portions of 3 kcal or 900 kcal) ─────────
F("Salmon (Cooked)", "protein", (206, 22.1, 0, 12.4, 0),
  [P("fillet", "1 fillet (about 150 g)", 150, True), P("serving", "1 serving, 3 oz (85 g)", 85)], "fillet",
  ["salmon", "cooked salmon", "grilled salmon", "baked salmon"], ["salmon cooked", "chinook salmon cooked"], diet="non_veg")
F("Salmon (Raw)", "protein", (208, 20.4, 0, 13.4, 0),
  [P("fillet", "1 fillet (about 150 g)", 150, True)], "fillet", ["raw salmon"], ["salmon raw", "chinook salmon raw", "chum salmon raw"], diet="non_veg")
F("Shrimp (Cooked)", "protein", (99, 24, 0.2, 0.3, 0),
  [P("piece", "1 large shrimp (about 6 g)", 6, True), P("serving", "1 serving, 3 oz (85 g)", 85)], "serving",
  ["shrimp", "prawns", "prawn", "cooked shrimp", "boiled shrimp"], ["shrimp cooked", "shrimp raw", "shrimp canned"], diet="non_veg")
F("Lentils (Dry)", "pulse", (352, 24.6, 63.4, 1.1, 10.7),
  [P("cup", "1 cup dry (192 g)", 192), P("tbsp", "1 tbsp dry (12 g)", 12, True)], "cup",
  ["dry lentils", "raw lentils", "masoor dal dry"], ["lentils raw", "pink lentils raw"])
F("Lentils (Cooked)", "pulse", (116, 9, 20.1, 0.4, 7.9),
  [P("cup", "1 cup cooked (198 g)", 198), P("katori", "1 katori (about 150 g)", 150, True)], "katori",
  ["cooked lentils", "boiled lentils", "boiled masoor"], ["lentils cooked", "lentils boiled"])
F("Chickpeas (Dry)", "pulse", (378, 20.5, 62.9, 6, 12.2),
  [P("cup", "1 cup dry (200 g)", 200)], "cup", ["dry chickpeas", "raw chickpeas", "dry chana", "kabuli chana dry"], ["chickpeas raw"])
F("Chickpeas (Boiled)", "pulse", (164, 8.9, 27.4, 2.6, 7.6),
  [P("cup", "1 cup cooked (164 g)", 164), P("katori", "1 katori (about 150 g)", 150, True)], "katori",
  ["boiled chickpeas", "cooked chickpeas", "boiled chana", "boiled kabuli chana", "chana boiled"], ["chickpeas cooked", "chickpeas boiled"])
F("Rajma (Dry Kidney Beans)", "pulse", (333, 23.6, 60, 0.8, 24.9),
  [P("cup", "1 cup dry (184 g)", 184)], "cup", ["dry rajma", "raw kidney beans", "dry kidney beans"], ["kidney beans raw"])
F("Rajma (Boiled Kidney Beans)", "pulse", (127, 8.7, 22.8, 0.5, 6.4),
  [P("cup", "1 cup cooked (177 g)", 177), P("katori", "1 katori (about 150 g)", 150, True)], "katori",
  ["boiled rajma", "boiled kidney beans", "cooked kidney beans"], ["kidney beans cooked", "kidney beans boiled"])
F("Black Beans (Dry)", "pulse", (341, 21.6, 62.4, 1.4, 15.5),
  [P("cup", "1 cup dry (194 g)", 194)], "cup", ["dry black beans", "raw black beans"], ["black beans raw", "black turtle beans raw"])
F("Moong (Dry Mung Beans)", "pulse", (347, 23.9, 62.6, 1.2, 16.3),
  [P("cup", "1 cup dry (207 g)", 207), P("tbsp", "1 tbsp dry (13 g)", 13, True)], "cup", ["dry moong", "raw moong", "whole moong dry", "green gram dry"], ["mung beans raw", "mungo beans raw"])
F("Moong (Boiled)", "pulse", (105, 7, 19.2, 0.4, 7.6),
  [P("cup", "1 cup cooked (202 g)", 202), P("katori", "1 katori (about 150 g)", 150, True)], "katori", ["boiled moong", "cooked moong", "boiled mung beans"], ["mung beans cooked", "mung beans boiled"])
F("Raspberries", "fruit", (52, 1.2, 11.9, 0.7, 6.5),
  [P("cup", "1 cup (123 g)", 123), P("piece", "1 raspberry (about 3 g)", 3, True)], "cup", ["raspberry"], ["raspberries", "raspberries raw"])

# ───────── Staples that were stored as "1 serving" of unknown size, or only per 100 g ─────────
F("Chicken Breast (Cooked)", "protein", (165, 31, 0, 3.6, 0),
  [P("breast", "1 breast, skinless (172 g)", 172), P("piece", "1 piece (about 50 g)", 50, True)], "breast",
  ["cooked chicken breast", "grilled chicken breast", "boiled chicken breast", "chicken breast", "grilled chicken"],
  ["chicken breast cooked", "Chicken Breast (Grilled, 100g)"], diet="non_veg")
F("Chicken Breast (Raw)", "protein", (120, 22.5, 0, 2.6, 0),
  [P("breast", "1 breast, skinless (about 170 g)", 170, True)], "breast", ["raw chicken breast"],
  ["chicken breast raw", "Chicken Breast (raw, 100 g)"], diet="non_veg")
F("Chicken Thigh (Cooked)", "protein", (209, 26, 0, 10.9, 0),
  [P("thigh", "1 thigh, skinless (52 g)", 52), P("piece", "1 piece (about 50 g)", 50, True)], "thigh",
  ["chicken thigh", "cooked chicken thigh", "grilled chicken thigh", "chicken leg piece"], ["chicken thigh cooked"], diet="non_veg")
F("Mutton / Lamb (Cooked)", "protein", (258, 25.6, 0, 16.5, 0),
  [P("serving", "1 serving, 3 oz (85 g)", 85), P("piece", "1 piece (about 30 g)", 30, True)], "serving",
  ["mutton", "lamb", "cooked mutton", "cooked lamb", "boiled mutton"], ["lamb meat cooked", "lamb leg cooked"], diet="non_veg")
F("Tuna (Canned in Water)", "protein", (116, 25.5, 0, 0.8, 0),
  [P("serving", "1 serving, 3 oz drained (85 g)", 85), P("can", "1 can, drained (about 140 g)", 140, True)], "serving",
  ["tuna", "canned tuna", "tuna in water"], ["tuna canned"], diet="non_veg")
F("Tofu (Firm)", "protein", (144, 17.3, 2.8, 8.7, 2.3),
  [P("piece", "1 slice (about 80 g)", 80, True), P("serving", "1 serving (100 g)", 100)], "serving",
  ["tofu", "firm tofu", "raw tofu"], ["tofu raw"])
F("Oats (Dry, Rolled)", "grain", (379, 13.2, 67.7, 6.5, 10.1),
  [P("cup", "1 cup dry (81 g)", 81), P("serving", "1 serving (40 g)", 40, True), P("tbsp", "1 tbsp (5 g)", 5, True)], "serving",
  ["oats", "rolled oats", "dry oats", "oatmeal dry"], ["oats", "oats raw"])
F("Wheat Flour (Atta)", "grain", (340, 13.2, 72, 2.5, 10.7),
  [P("cup", "1 cup (120 g)", 120), P("tbsp", "1 tbsp (8 g)", 8, True)], "cup",
  ["atta", "wheat flour", "whole wheat flour", "gehun atta"], ["wheat flour", "whole wheat flour"])
F("White Sugar", "sweetener", (387, 0, 100, 0, 0),
  [P("tsp", "1 tsp (4.2 g)", 4.2), P("tbsp", "1 tbsp (12.6 g)", 12.6)], "tsp",
  ["sugar", "cheeni", "table sugar", "granulated sugar"], ["sugar granulated", "sugar"])
F("Honey", "sweetener", (304, 0.3, 82.4, 0, 0.2),
  [P("tsp", "1 tsp (7 g)", 7), P("tbsp", "1 tbsp (21 g)", 21)], "tsp", ["shahad"], ["honey"])
F("Milk (Whole)", "dairy", (61, 3.2, 4.8, 3.3, 0),
  [P("cup", "1 cup (244 g)", 244), P("glass", "1 glass, 250 ml (258 g)", 258)], "glass",
  ["milk", "whole milk", "full cream milk", "cow milk", "doodh", "glass of milk"], ["milk whole", "milk", "milk whole fluid"])
F("Curd / Plain Yogurt", "dairy", (61, 3.5, 4.7, 3.3, 0),
  [P("cup", "1 cup (245 g)", 245), P("katori", "1 katori (about 150 g)", 150, True)], "katori",
  ["curd", "dahi", "plain curd", "plain yogurt", "yogurt", "yoghurt", "plain dahi"], ["yogurt plain whole milk", "yogurt", "curd"])
F("Butter", "fat", (717, 0.9, 0.1, 81.1, 0),
  [P("tbsp", "1 tbsp (14 g)", 14), P("tsp", "1 tsp (4.7 g)", 4.7), P("pat", "1 pat (5 g)", 5)], "tbsp",
  ["butter", "salted butter", "makhan", "amul butter"], ["butter", "butter salted", "butter without salt"])
F("Ghee", "fat", (900, 0, 0, 100, 0),
  [P("tbsp", "1 tbsp (13 g)", 13), P("tsp", "1 tsp (4.5 g)", 4.5)], "tbsp", ["ghee", "desi ghee", "clarified butter"], ["ghee", "butter oil"])
F("Cooking Oil", "fat", (884, 0, 0, 100, 0),
  [P("tbsp", "1 tbsp (13.5 g)", 13.5), P("tsp", "1 tsp (4.5 g)", 4.5)], "tbsp",
  ["oil", "cooking oil", "vegetable oil", "sunflower oil", "refined oil", "mustard oil", "groundnut oil", "coconut oil"], ["oil"])
F("Olive Oil", "fat", (884, 0, 0, 100, 0),
  [P("tbsp", "1 tbsp (13.5 g)", 13.5), P("tsp", "1 tsp (4.5 g)", 4.5)], "tbsp", ["olive oil", "extra virgin olive oil"], ["olive oil"])
F("Peanut Butter", "spread", (588, 25, 20, 50, 6),
  [P("tbsp", "1 tbsp (16 g)", 16), P("tsp", "1 tsp (5 g)", 5, True)], "tbsp",
  ["peanut butter", "pb", "creamy peanut butter", "crunchy peanut butter"], ["peanut butter", "Peanut Butter (1 tbsp)", "chunky peanut butter"])
F("White Bread", "grain", (265, 9, 49, 3.2, 2.7),
  [P("slice", "1 slice (25 g)", 25)], "slice", ["bread", "white bread", "bread slice", "slice of bread"], ["bread white", "bread"])
F("Brown Bread (Whole Wheat)", "grain", (252, 12.5, 42.7, 3.5, 6),
  [P("slice", "1 slice (28 g)", 28)], "slice", ["brown bread", "whole wheat bread", "atta bread", "multigrain bread"], ["bread whole wheat", "bread brown"])

# ───────── Fast food (per item or per 100 g) ─────────
F("French Fries (Fast Food)", "fast_food", (312, 3.4, 41, 15, 3.8),
  [P("small", "1 small (71 g)", 71), P("medium", "1 medium (111 g)", 111), P("large", "1 large (154 g)", 154)], "medium",
  ["french fries", "fries", "mcdonalds fries", "mcdonald's fries", "kfc fries", "chips and fries"],
  ["french fries deep fried", "french fries mcdonalds", "french fries burger king", "french fries", "cottage fries", "shoestring french fries"], est=True)
F("Chicken Nuggets (Fast Food)", "fast_food", (296, 15.8, 17.6, 18.6, 1),
  [P("piece", "1 nugget (about 18 g)", 18, True), P("six", "6-piece serving (about 108 g)", 108, True)], "piece",
  ["chicken nuggets", "nuggets", "mcnuggets", "chicken mcnuggets"], ["chicken nuggets", "chicken mcnuggets mcdonalds", "salmon nuggets"], diet="non_veg", est=True)
F("Onion Rings (Fast Food)", "fast_food", (411, 4.7, 40, 26, 3),
  [P("serving", "1 medium serving (about 91 g)", 91, True)], "serving", ["onion rings"], ["onion rings burger king"], est=True)

# ───────── Canned goods (per 100 g, drained unless stated) ─────────
F("Baked Beans (Canned)", "canned", (94, 4.8, 21.1, 0.5, 5.5),
  [P("cup", "1 cup (254 g)", 254), P("tbsp", "1 tbsp (about 20 g)", 20, True)], "cup", ["baked beans", "canned baked beans", "heinz baked beans"], ["baked beans canned"])
F("Chickpeas (Canned)", "canned", (139, 7, 22.5, 2.8, 6.4),
  [P("cup", "1 cup drained (164 g)", 164), P("katori", "1 katori (about 150 g)", 150, True)], "katori", ["canned chickpeas", "canned chana", "tinned chickpeas"], ["chickpeas canned"], est=True)
F("Tuna (Canned in Oil)", "canned", (198, 29.1, 0, 8.2, 0),
  [P("serving", "1 serving, 3 oz drained (85 g)", 85), P("can", "1 can, drained (about 140 g)", 140, True)], "serving", ["tuna in oil", "canned tuna in oil"], ["tuna canned in oil"], diet="non_veg")
F("Sardines (Canned in Oil)", "canned", (208, 24.6, 0, 11.5, 0),
  [P("can", "1 can, drained (92 g)", 92), P("piece", "1 sardine (about 15 g)", 15, True)], "can", ["sardines", "canned sardines", "sardine"], ["sardine canned in oil"], diet="non_veg")
F("Salmon (Canned)", "canned", (138, 19.9, 0, 6, 0),
  [P("serving", "1 serving, 3 oz (85 g)", 85), P("can", "1 can, drained (about 170 g)", 170, True)], "serving", ["canned salmon", "tinned salmon"],
  ["salmon canned", "sockeye salmon canned", "pink salmon canned", "chum salmon canned"], diet="non_veg", est=True)
F("Tomatoes (Canned)", "canned", (21, 1, 4.3, 0.1, 1),
  [P("cup", "1 cup (240 g)", 240), P("can", "1 can (400 g)", 400, True)], "cup", ["canned tomatoes", "tinned tomatoes", "chopped tomatoes"], ["tomatoes canned", "stewed tomatoes canned", "tomato stewed"], est=True)
F("Tomato Paste", "canned", (82, 4.3, 18.9, 0.5, 4.1),
  [P("tbsp", "1 tbsp (16 g)", 16)], "tbsp", ["tomato paste", "tomato puree"], ["tomato paste canned", "tomato puree canned"])
F("Pineapple (Canned in Juice)", "canned", (60, 0.4, 15.6, 0.1, 0.9),
  [P("slice", "1 slice (about 49 g)", 49, True), P("cup", "1 cup chunks (249 g)", 249)], "slice", ["canned pineapple", "pineapple slices canned", "pineapple rings"], ["pineapples canned"], est=True)
F("Applesauce (Unsweetened)", "canned", (42, 0.2, 11.3, 0.1, 1.2),
  [P("cup", "1 cup (244 g)", 244), P("tbsp", "1 tbsp (15 g)", 15, True)], "cup", ["applesauce", "apple sauce"], ["applesauce"])
F("Sauerkraut", "canned", (19, 0.9, 4.3, 0.1, 2.9),
  [P("cup", "1 cup (142 g)", 142)], "cup", ["sauerkraut"], ["sauerkraut canned"])
F("Green Olives", "canned", (145, 1, 3.8, 15.3, 3.3),
  [P("piece", "1 olive (about 4 g)", 4, True)], "piece", ["olives", "green olives", "olive"], ["green olives pickled"])
F("Dill Pickle", "canned", (11, 0.3, 2.3, 0.2, 1),
  [P("whole", "1 medium pickle (about 65 g)", 65, True), P("slice", "1 slice (about 7 g)", 7, True)], "whole", ["pickles", "pickle", "dill pickle", "gherkin", "gherkins"], ["dill pickled cucumber"])
F("Soy Sauce", "condiment", (53, 8.1, 4.9, 0.6, 0.8),
  [P("tbsp", "1 tbsp (16 g)", 16), P("tsp", "1 tsp (5 g)", 5)], "tbsp", ["soy sauce", "soya sauce"], ["soy sauce"])
F("Condensed Milk (Sweetened)", "canned", (321, 7.9, 54.4, 8.7, 0),
  [P("tbsp", "1 tbsp (19 g)", 19), P("cup", "1 cup (306 g)", 306)], "tbsp", ["condensed milk", "milkmaid"], [])
F("Evaporated Milk", "canned", (134, 6.8, 10, 7.6, 0),
  [P("tbsp", "1 tbsp (15.5 g)", 15.5), P("cup", "1 cup (252 g)", 252)], "tbsp", ["evaporated milk"], [])
F("Coconut Milk (Canned)", "canned", (197, 2, 2.8, 21.3, 0),
  [P("cup", "1 cup (226 g)", 226), P("tbsp", "1 tbsp (15 g)", 15)], "cup", ["coconut milk", "canned coconut milk"], ["coconut milk canned"])
F("Sweet Corn (Canned)", "canned", (64, 2.1, 14.1, 0.7, 1.8),
  [P("cup", "1 cup drained (164 g)", 164)], "cup", ["canned corn", "canned sweet corn", "tinned corn"], ["corn canned"], est=True)
F("Green Peas (Canned)", "canned", (69, 4.1, 12.5, 0.4, 3.6),
  [P("cup", "1 cup drained (170 g)", 170)], "cup", ["canned peas", "canned green peas"], ["peas canned"], est=True)

# ───────── Meats and fish (cooked, per 100 g) ─────────
F("Ground Beef (Cooked)", "protein", (250, 26, 0, 15.4, 0),
  [P("serving", "1 serving, 3 oz (85 g)", 85), P("patty", "1 patty (about 85 g)", 85, True)], "serving", ["ground beef", "beef mince", "minced beef", "cooked ground beef", "beef keema"], ["ground beef cooked"], diet="non_veg", est=True)
F("Beef Steak (Cooked)", "protein", (271, 26, 0, 18, 0),
  [P("serving", "1 serving, 3 oz (85 g)", 85), P("steak", "1 steak (about 225 g)", 225, True)], "serving", ["beef steak", "steak", "sirloin steak", "grilled steak", "cooked beef", "beef"], ["sirloin steak", "beef top sirloin steak cooked", "beef tenderloin steak cooked", "rib eye steak grilled", "porterhouse steak cooked", "beef flank steak cooked"], diet="non_veg", est=True)
F("Pork Chop (Cooked)", "protein", (231, 25.7, 0, 13.9, 0),
  [P("serving", "1 serving, 3 oz (85 g)", 85), P("chop", "1 chop (about 130 g)", 130, True)], "serving", ["pork chop", "pork chops", "pork", "cooked pork", "pork loin"], ["pork loin cooked", "pork top loin chops cooked", "pork centre loin chops cooked"], diet="non_veg", est=True)
F("Bacon (Cooked)", "protein", (541, 37, 1.4, 42, 0),
  [P("slice", "1 slice (8 g)", 8)], "slice", ["bacon", "bacon strips", "bacon slice", "fried bacon"], ["bacon cooked", "bacon baked", "bacon roasted", "bacon", "pork breakfast strips cooked"], diet="non_veg")
F("Ham (Sliced)", "protein", (145, 21, 1.5, 5.5, 0),
  [P("slice", "1 slice (28 g)", 28), P("serving", "1 serving, 3 oz (85 g)", 85)], "slice", ["ham", "sliced ham", "ham slice"], ["ham", "chopped ham", "minced ham", "ham roasted", "ham extra lean", "ham steak"], diet="non_veg", est=True)
F("Pork Sausage (Cooked)", "protein", (339, 19, 1.5, 28, 0),
  [P("piece", "1 link (about 25 g)", 25, True), P("serving", "1 serving, 3 oz (85 g)", 85)], "piece", ["sausage", "sausages", "pork sausage", "sausage link"], [], diet="non_veg", est=True)
F("Chicken Drumstick (Cooked)", "protein", (172, 28.3, 0, 5.7, 0),
  [P("piece", "1 drumstick, meat only (44 g)", 44)], "piece", ["chicken drumstick", "drumstick", "chicken drumsticks"], ["chicken drumstick fried", "chicken drumstick raw"], diet="non_veg")
F("Chicken Liver (Cooked)", "protein", (167, 24.5, 0.9, 6.5, 0),
  [P("serving", "1 serving, 3 oz (85 g)", 85)], "serving", ["chicken liver"], ["chicken liver cooked"], diet="non_veg")
F("Cod (Cooked)", "protein", (105, 22.8, 0, 0.9, 0),
  [P("fillet", "1 fillet (about 180 g)", 180, True), P("serving", "1 serving, 3 oz (85 g)", 85)], "serving", ["cod", "cod fish", "cooked cod"], ["cod cooked", "cod raw"], diet="non_veg")
F("Tilapia (Cooked)", "protein", (128, 26.2, 0, 2.7, 0),
  [P("fillet", "1 fillet (87 g)", 87), P("serving", "1 serving, 3 oz (85 g)", 85)], "fillet", ["tilapia", "tilapia fish", "cooked tilapia"], ["tilapia cooked", "tilapia raw"], diet="non_veg")
F("Mackerel (Cooked)", "protein", (262, 23.8, 0, 17.8, 0),
  [P("fillet", "1 fillet (about 90 g)", 90, True)], "fillet", ["mackerel", "bangda", "cooked mackerel"], ["mackerel cooked", "mackerel raw"], diet="non_veg", est=True)
F("Crab (Cooked)", "protein", (97, 19, 0, 1.5, 0),
  [P("serving", "1 serving, 3 oz (85 g)", 85)], "serving", ["crab", "cooked crab"], ["blue crab cooked", "queen crab cooked", "dungeness crab cooked", "dungeness crab raw"], diet="non_veg", est=True)
F("Turkey Bacon (Cooked)", "protein", (382, 29, 2.2, 28, 0),
  [P("slice", "1 slice (about 8 g)", 8, True)], "slice", ["turkey bacon"], ["turkey bacon cooked"], diet="non_veg", est=True)

import sys as _sys
_sys.path.insert(0, str(Path(__file__).resolve().parent))
import tail_foods
tail_foods.register(F)

# ── Remove rows that cannot be right: raw ingredients stored as one "serving" with an impossible size ──
import re
ING = re.compile(r"\b(raw|dry|dried|ground|cooked|canned|boiled|roasted|seeds?|flour|meal|liver|kidneys?|tongue|brain|pancreas)\b", re.I)
SEAFOOD = re.compile(r"\b(shrimp|prawn|crayfish|oyster|scallop|salmon|anchovy|crab|lobster|clam|mussel|squid|halibut|sablefish)\b", re.I)

OUT.write_text(json.dumps(FOODS, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"{len(FOODS)} reference foods -> {OUT}")

# What a bare mention ("broccoli", "almonds", no number) logs: a real portion, never a single floret or nut.
BARE = {"Broccoli (raw)": "cup", "Broccoli (boiled)": "cup", "Cauliflower (raw)": "cup", "Cauliflower (boiled)": "cup",
        "Grapes": "cup", "Strawberries": "cup", "Almonds": "handful", "Cashews": "handful", "Walnuts": "handful",
        "Pistachios": "handful", "Peanuts": "handful", "Boiled Peanuts": "handful", "Masala Peanuts": "handful", "Roasted Peanuts": "handful", "Chana Sundal": "katori", "Hazelnuts": "handful", "Pecans": "handful", "Raisins": "handful",
        "Cucumber": "whole", "Radish": "piece", "Lychee": "piece", "Dates (Dried, Khajoor)": "piece"}
for f in FOODS:
    if f["n"] in BARE:
        assert any(p["key"] == BARE[f["n"]] for p in f["portions"]), f["n"]

# ── Merge into the app's data: entries carry per-100 g values + real portion weights ──
D = OUT.parent
base_p, extra_p = D / "offlineFoodDb.json", D / "extraFoods.json"
base = json.loads(base_p.read_text(encoding="utf-8"))
extra = [x for x in json.loads(extra_p.read_text(encoding="utf-8")) if x.get("cat") != "reference"]
drop = {r.lower().strip() for f in FOODS for r in f["replaces"]} | {f["n"].lower() for f in FOODS}
nb, ne = len(base), len(extra)
def impossible(x):
    if x["u"].strip().lower() != "serving":
        return False
    return (ING.search(x["n"]) and x["cal"] > 600) or (SEAFOOD.search(x["n"]) and x["cal"] < 30)

# Fast-food rows from the old data are one item each (a burger, a taco, a slice), so say so instead of "serving".
# A value outside the plausible range for that kind of item is dropped rather than shown.
FAST_RULES = [  # (name regex, unit, min kcal, max kcal)
    (r"\b(burger|hamburger|cheeseburger|whopper|big mac|quarter pounder|big n tasty)\b", "1 burger", 230, 1000),
    (r"\b(sandwich|mcchicken|filet o fish|mcmuffin|mcgriddles)\b", "1 sandwich", 250, 1000),
    (r"\b(burrito)\b", "1 burrito", 200, 700),
    (r"\b(taco)\b(?! salad| meat| shell)", "1 taco", 120, 300),
    (r"\b(tostada|enchirito)\b", "1 piece", 150, 400),
    (r"\bpizza\b", "1 slice", 200, 400),
    (r"\bpot pie\b", "1 pie", 400, 800),
    (r"\b(?:apple|pecan|pumpkin|cherry|blueberry|peach|dutch apple|mince|chocolate cream|vanilla cream) pie\b", "1 slice (1/8 pie)", 250, 550),
    (r"kentucky.*(drumstick|wing|thigh|breast|strips?)|(drumstick|wing|thigh|breast).*kentucky", "1 piece", 70, 400),
    (r"\bchicken strips burger king\b", "1 piece", 90, 200),
    (r"\bhotcakes (?:with syrup|sausage) mcdonalds\b", "1 order (3 hotcakes)", 500, 900),
    (r"\bhotcakes mcdonalds\b", "1 hotcake", 80, 200),
    (r"\bsausage patty mcdonalds\b", "1 patty", 80, 200),
    (r"\bsausage burrito mcdonalds\b", "1 burrito", 200, 500),
    (r"\bbiscuit with\b", "1 biscuit sandwich", 300, 600),
]
DROP_FAST = re.compile(r"corner house|^(?!x)$", re.I)
def relabel(x):
    n = x["n"]
    if x["u"].strip().lower() != "serving" or "corner house" in n.lower():
        return x
    for rx, unit, lo, hi in FAST_RULES:
        if re.search(rx, n, re.I) and not re.search(r"\braw\b|cookie|sauce|shell|veggie|vegetarian|salad", n, re.I):
            return {**x, "u": unit} if lo <= x["cal"] <= hi else None
    return x
# Plain meat, fish, organ, cured-meat and fat rows: portion size unknown and the numbers contradict each other
# (cod 189 vs tilapia 111 kcal, bacon 106 vs 43). Prepared dishes are kept.
PLAIN_MEAT = re.compile(r"\b(beef|pork|lamb|veal|chicken|turkey|duck|goose|ostrich|emu|bison|goat|squab|mutton|bacon|ham|salami|bologna|pastrami|pepperoni|luncheon|jerky|salmon|tuna|cod|tilapia|trout|halibut|herring|mackerel|snapper|bass|catfish|crab|lobster|oyster|squid|shrimp|fish|sausage|liver|kidneys?|heart|tongue|tripe|brain|spleen|lungs?|pancreas|giblets?|gizzard|tallow|grease|chicken fat|turkey fat|duck fat|goose fat|stock|broth|bouillon|steak|ribs?|chops?|loin|roast)\b", re.I)
DISH = re.compile(r"casserole|egg roll|pizza|empanada|quesadilla|enchilada|chimichanga|tamale|hash|sweet sour|kung pao|bagel|muffin|rice bowl|salad|cheese|fajita|rice|meatless|apple|egg\b|cake|roll|nuggets|sticks|sandwich|burger|soup|stew|curry|biryani|kebab|tikka|masala|fry|fried rice|patty|pate|spread|dressing|sauce|gravy", re.I)
def unreliable_meat(x):
    if x["u"].strip().lower() != "serving" or x.get("cat") or x.get("per100"):
        return False
    if PLAIN_MEAT.search(x["n"]) and re.search(r"\braw\b|flavored rice", x["n"], re.I):
        return True
    return bool(PLAIN_MEAT.search(x["n"]) and not DISH.search(x["n"]))
CANNED_PLAIN = re.compile(r"\bcanned\b|in oil$|pickled", re.I)
def unreliable_canned(x):
    return x["u"].strip().lower() == "serving" and CANNED_PLAIN.search(x["n"]) and not x.get("cat")
removed_bad = [x for x in base if impossible(x)]
base = [x for x in base if x["n"].lower().strip() not in drop and not impossible(x)]
relabelled, dropped_fast = 0, []
tmp = []
for x in base:
    y = relabel(x)
    if y is None: dropped_fast.append(x)
    else:
        relabelled += y is not x
        tmp.append(y)
base = tmp
dropped_unsized = []
tail_relabelled, tail_dropped, tail_left = 0, [], []
tmp = []
for x in base:
    if x["u"].strip().lower() != "serving" or x.get("cat") or x.get("per100"):
        tmp.append(x); continue
    y, matched = tail_foods.apply_rule(x)
    if y is None or not matched:
        tail_dropped.append(x)
        if not matched: tail_left.append(x["n"])
    else:
        tail_relabelled += y is not x
        tmp.append(y)
base = tmp
dropped_unsized += tail_dropped
dropped_unsized += [x for x in base if unreliable_meat(x) or unreliable_canned(x)]
base = [x for x in base if not (unreliable_meat(x) or unreliable_canned(x))]
(Path("/private/tmp/claude-501/s/123855860026/scratchpad") / "removed_unsized.json").write_text(json.dumps(dropped_unsized + dropped_fast, indent=0))
print(f"tail rules relabelled {tail_relabelled}, dropped {len(tail_dropped)} (no rule: {len(tail_left)})")
(Path("/private/tmp/claude-501/s/123855860026/scratchpad") / "tail_no_rule.txt").write_text("\n".join(tail_left))
print(f"fast food relabelled {relabelled}, out-of-range dropped {len(dropped_fast)}; unreliable meat/canned dropped {len(dropped_unsized)}")
(Path("/private/tmp/claude-501/s/123855860026/scratchpad") / "removed_impossible.json").write_text(json.dumps(removed_bad, indent=0))
print(f"removed {len(removed_bad)} impossible raw-ingredient servings")
extra = [x for x in extra if x["n"].lower().strip() not in drop]
entries = []
for f in FOODS:
    port = next(p for p in f["portions"] if p["key"] == BARE.get(f["n"], f["count"]))
    k = port["grams"] / 100.0
    v = f["per100"]
    entries.append({"n": f["n"], "cal": round(v["cal"] * k), "p": round(v["p"] * k, 1), "c": round(v["c"] * k, 1),
                    "f": round(v["f"] * k, 1), "fb": round(v["fb"] * k, 1), "u": port["label"], "cat": "reference",
                    "diet": f["diet"], "per100": v, "portions": f["portions"], "baseKey": f["count"],
                    "baseGrams": port["grams"], "aliases": f["aliases"], **({"est": True} if f.get("est") else {}), **({"bareKey": BARE[f["n"]]} if f["n"] in BARE else {})})
base_p.write_text(json.dumps(base, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
extra_p.write_text(json.dumps(extra + entries, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print(f"removed {nb-len(base)} from base, {ne-len(extra)} from extras; added {len(entries)} reference entries")
