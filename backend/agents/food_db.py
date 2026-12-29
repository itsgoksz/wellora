# Wellora Food Database — CSV-backed with fuzzy matching
import csv
import os
import re
from difflib import get_close_matches
from pathlib import Path

CSV_PATH = Path(__file__).resolve().parent.parent / "data" / "food-calorie-data.csv"

# ── Load CSV into memory once at import ────────────────────────────────
_FOOD_DB: list[dict] = []
_FOOD_NAMES: list[str] = []
_NAME_INDEX: dict[str, int] = {}   # lowercase name → index
_CANDY_ALIASES: dict[str, int] = {}  # "kitkat", "ferrero" → index (chocolates and candies)

def _load_csv():
    global _FOOD_DB, _FOOD_NAMES, _NAME_INDEX
    if _FOOD_DB:
        return
    
    # Rows already removed from the live food table as unreliable (unknown serving size, recipe totals, bad numbers)
    removed_path = CSV_PATH.parent / "removed_foods.json"
    removed = set()
    if removed_path.exists():
        import json as _json
        removed = {n.lower() for n in _json.loads(removed_path.read_text(encoding="utf-8"))}

    # 1. Load the primary food-calorie-data.csv first
    if os.path.exists(CSV_PATH):
        with open(CSV_PATH, newline="", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            for row in reader:
                clean = {k.strip(): (v.strip() if v else "") for k, v in row.items() if k}
                name = clean.get("food_name", "").strip()
                if name.lower() in removed:
                    continue
                _FOOD_DB.append(clean)
                _FOOD_NAMES.append(name)
                idx = len(_FOOD_DB) - 1
                _NAME_INDEX[name.lower()] = idx
                if "(" in name:
                    short = name[:name.index("(")].strip()
                    _NAME_INDEX[short.lower()] = idx

    # 2. The app's own bundled food data (reference foods with real portion sizes, curated Indian foods).
    # The raw USDA group CSVs are no longer loaded: every row there was an "N kcal per serving" of unknown size.
    import json
    data_dir = Path(__file__).resolve().parent.parent.parent / "frontend" / "src" / "data"
    for file_name in ("extraFoods.json", "offlineFoodDb.json"):
        path = data_dir / file_name
        if not path.exists():
            continue
        for it in json.loads(path.read_text(encoding="utf-8")):
            food_name = (it.get("n") or "").strip()
            if not food_name or food_name.lower() in _NAME_INDEX:
                continue
            mapped_row = {
                "food_name": food_name,
                "energy_kcal": str(it["cal"]), "protein_g": str(it["p"]), "carb_g": str(it["c"]),
                "fat_g": str(it["f"]), "fibre_g": str(it.get("fb", 0)),
                "servings_unit": it.get("u") or "serving",
                "unit_serving_energy_kcal": str(it["cal"]), "unit_serving_protein_g": str(it["p"]),
                "unit_serving_carb_g": str(it["c"]), "unit_serving_fat_g": str(it["f"]),
                "unit_serving_fibre_g": str(it.get("fb", 0)),
                "source_tag": "wellora_estimated" if it.get("est") else "",
            }
            _FOOD_DB.append(mapped_row)
            idx = len(_FOOD_DB) - 1
            _NAME_INDEX[food_name.lower()] = idx
            _FOOD_NAMES.append(food_name)
            if "(" in food_name:
                short = food_name[:food_name.index("(")].strip().lower()
                _NAME_INDEX.setdefault(short, idx)
            if it.get("cat") == "candy":
                for alias in it.get("aliases") or []:
                    _CANDY_ALIASES[alias.lower()] = idx


def _load_wellora_foods():
    """Curated Indian home/restaurant foods (built by scripts/build_food_db.py). Per-serving values."""
    path = CSV_PATH.parent / "sources" / "wellora_indian_foods.csv"
    if not path.exists():
        return
    with open(path, newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            name = (row.get("food_name") or "").strip()
            if not name or name.lower() in _NAME_INDEX:
                continue
            serving = (row.get("serving_unit") or "serving").strip()
            kcal, p, c, fat, fib = (row.get(k) or "0" for k in ("calories", "protein", "carbs", "fats", "fibre"))
            mapped = {
                "food_name": name,
                "energy_kcal": kcal, "protein_g": p, "carb_g": c, "fat_g": fat, "fibre_g": fib,
                "servings_unit": serving,
                "unit_serving_energy_kcal": kcal, "unit_serving_protein_g": p, "unit_serving_carb_g": c,
                "unit_serving_fat_g": fat, "unit_serving_fibre_g": fib,
                "source_tag": row.get("source", "wellora_estimated"),
            }
            _FOOD_DB.append(mapped)
            idx = len(_FOOD_DB) - 1
            _NAME_INDEX[name.lower()] = idx
            _FOOD_NAMES.append(name)
            if "(" in name:
                short = name[:name.index("(")].strip().lower()
                _NAME_INDEX.setdefault(short, idx)

_load_csv()
_load_wellora_foods()
# Same default bar as the app for the two most common phrases
for _said, _name in (("dairy milk", "cadbury dairy milk chocolate (50g)"), ("chocolate", "milk chocolate")):
    if _name in _NAME_INDEX:
        _CANDY_ALIASES[_said] = _NAME_INDEX[_name]


def _safe_float(val: str, default: float = 0.0) -> float:
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


# ── Lookup a single food by name (fuzzy) ───────────────────────────────
def lookup_food(query: str) -> dict | None:
    """
    Look up a food item by name. Returns per-serving nutrition or None.
    Uses exact match first, then smart substring, then fuzzy, then token overlap.
    """
    q_orig = query.lower()
    has_scoop = "scoop" in q_orig or "scoops" in q_orig
    has_cup = "cup" in q_orig or "cups" in q_orig or has_scoop
    q = query.lower().strip()

    # Chocolates and candies first: the clean-up below drops digits ("5 star") and can drift to desserts
    said = re.sub(r"\b(?:5|five)[\s-]*star\b", "fivestar", q)
    said = re.sub(r"^(?:\d+(?:\.\d+)?|a|an|one|two|three|four|five|six)\s+", "", said)
    for key in (said, said[:-1] if said.endswith("s") else said):
        if key in _CANDY_ALIASES:
            return _row_to_nutrition(_FOOD_DB[_CANDY_ALIASES[key]])

    # Strip plural suffixes to map terms (e.g. chapatis -> chapati, dosas -> dosa)
    words = q.split()
    clean_words = []
    
    # Common auxiliary terms and quantity keywords to filter out for clean matching
    AUXILIARY_TERMS = {
        "serving", "servings", "portion", "portions", "quantity", "piece", "pieces",
        "cup", "cups", "bowl", "bowls", "plate", "plates", "glass", "glasses", "spoon",
        "spoons", "tablespoon", "tablespoons", "teaspoon", "teaspoons", "tbsp", "tsp",
        "scoop", "scoops", "of", "a", "an", "the", "some", "with", "and", "or", "for", "one",
        "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "about",
        "roughly", "servingsof"
    }
    
    for w in words:
        # Strip digits
        w = "".join([c for c in w if not c.isdigit()]).strip()
        if not w:
            continue
            
        if w in AUXILIARY_TERMS:
            continue
            
        if w.endswith("s") and len(w) > 3:
            if w.endswith("ies"):
                w = w[:-3] + "y"
            elif w.endswith("es") and w[:-2] in ["glass", "dish"]:
                w = w[:-2]
            elif w.endswith("s") and not w.endswith("ss"):
                w = w[:-1]
                
        if w not in AUXILIARY_TERMS:
            clean_words.append(w)
            
    q = " ".join(clean_words).strip()

    # Normalize spelling variations / spelling variants for popular Indian items
    NORMALIZATIONS = {
        "rajma": "rajmah",
        "paratha": "parantha",
        "biryani": "biriyani",
        "chicken biriyani": "chicken pulao",
        "chicken biryani": "chicken pulao",
        "sambar": "sambhar",
        "chana": "channa",
        "puri": "poori",
        "dal": "dhal",
        "kadhi": "kadi",
        "omelette": "omlet",
        "dosai": "dosa",
        "gravy": "curry",
        "subzi": "sabzi",
        "sabji": "sabzi",
    }
    
    for word, norm in NORMALIZATIONS.items():
        if word in q:
            q = q.replace(word, norm)

    # Default standard hot coffee/tea mapping if no cold/iced is specified to prevent hallucinations
    if "coffee" in q and not any(x in q for x in ["cold", "iced", "biscuit", "ice cream", "drops", "espreso", "espresso"]):
        q = "steeped hot coffee"
    elif "tea" in q and not any(x in q for x in ["iced", "cold", "green", "herbal", "black"]):
        q = "hot tea (garam chai)"

    # Default generic chutney to coconut chutney (standard South Indian side)
    if "chutney" in q or "chatni" in q:
        # If no specific chutney type is mentioned, treat as generic and map to coconut chutney
        if not any(t in q for t in ["coconut", "tomato", "mint", "pudina", "ginger", "garlic", "onion", "peanut", "plum", "kara", "red", "green", "saunth", "sonth", "tamarind", "imli", "mango", "hare", "dhaniye", "gooseberry", "amla", "walnut", "akhrot", "dates", "khajoor", "schezwan"]):
            q = "coconut chutney"

    # 1. Exact match
    if q in _NAME_INDEX:
        row = _FOOD_DB[_NAME_INDEX[q]]
        return _row_to_nutrition(row, has_cup=has_cup, has_scoop=has_scoop)

    # 2. Smart Substring Match
    potential_matches = []
    for name_lower, idx in _NAME_INDEX.items():
        # Strip trailing modifiers in DB lookup to handle paren variants
        name_clean = name_lower
        if "(" in name_clean:
            name_clean = name_clean[:name_clean.index("(")].strip()
            
        if q == name_clean or q == name_lower:
             return _row_to_nutrition(_FOOD_DB[idx], has_cup=has_cup, has_scoop=has_scoop)
        if q in name_lower or q in name_clean:
            potential_matches.append((name_lower, idx))
    
    if potential_matches:
        def calculate_score(item):
            name_lower, idx = item
            name_clean = name_lower
            if "(" in name_clean:
                name_clean = name_clean[:name_clean.index("(")].strip()
                
            components = [c.strip() for c in name_clean.split("/")]
            normalized_components = []
            for c in components:
                nc = c.lower()
                for word, norm in NORMALIZATIONS.items():
                    if word in nc:
                        nc = nc.replace(word, norm)
                normalized_components.append(nc)
                
            # 1. Exact match of one of the slash-split components
            if q in normalized_components:
                if "plain" in name_lower or "plain" in name_clean:
                    return (4, -len(name_lower))
                return (3, -len(name_lower))
                
            # 2. Match with "plain" modifier
            for nc in normalized_components:
                if nc == f"plain {q}" or nc == f"{q} plain" or (nc.startswith("plain ") and nc.endswith(q)):
                    return (4, -len(name_lower))
                    
            # 3. Starts with query
            starts_with_q = False
            for nc in normalized_components:
                if nc.startswith(q):
                    starts_with_q = True
                    break
            if starts_with_q:
                if "plain" in name_lower or "plain" in name_clean:
                    return (2, -len(name_lower))
                return (1, -len(name_lower))
                
            # 4. Fallback substring match
            if "plain" in name_lower or "plain" in name_clean:
                return (0, -len(name_lower))
            return (-1, -len(name_lower))

        scored_matches = [(m, calculate_score(m)) for m in potential_matches]
        scored_matches.sort(key=lambda x: x[1], reverse=True)
        best_match = scored_matches[0][0]
        return _row_to_nutrition(_FOOD_DB[best_match[1]], has_cup=has_cup, has_scoop=has_scoop)

    # 3. Smart multi-word token matching (e.g. "coconut rajma gravy" -> "rajmah curry")
    # Break query into tokens
    q_tokens = [w for w in q.split() if w not in ["with", "and", "or", "for", "gravy", "curry", "sauce", "masala"]]
    if q_tokens:
        best_token_match = None
        best_overlap_score = 0
        best_name_len = 999
        
        # Smart prioritization: if query contains a high priority dish keyword, prioritize matching that keyword
        HIGH_PRIORITY_KEYWORDS = [
            "rajmah", "dosa", "biriyani", "chapati", "roti", "paneer", "chicken",
            "mutton", "fish", "egg", "dal", "dhal", "idli", "sambhar", "chutney",
            "poha", "upma", "vada", "coffee", "tea", "burger", "pizza", "fries"
        ]
        q_prio = [kw for kw in HIGH_PRIORITY_KEYWORDS if kw in q]
        
        for name_lower, idx in _NAME_INDEX.items():
            # If query has high priority keywords, DB name must contain at least one of them
            if q_prio and not any(kw in name_lower for kw in q_prio):
                continue
                
            name_tokens = name_lower.split()
            clean_name_tokens = [w.strip("(),").lower() for w in name_tokens if w.strip("(),")]
            
            overlap = 0
            for qt in q_tokens:
                if len(qt) < 3:
                    continue
                if any((qt in nt or nt in qt) and len(nt) >= 3 for nt in clean_name_tokens):
                    overlap += 1
            
            if overlap > 0:
                if overlap > best_overlap_score:
                    best_overlap_score = overlap
                    best_token_match = idx
                    best_name_len = len(name_lower)
                elif overlap == best_overlap_score:
                    if len(name_lower) < best_name_len:
                        best_token_match = idx
                        best_name_len = len(name_lower)
                        
        if best_token_match is not None and (best_overlap_score / len(q_tokens)) >= 0.3:
            return _row_to_nutrition(_FOOD_DB[best_token_match], has_cup=has_cup, has_scoop=has_scoop)

    # 4. Fuzzy match fallback
    matches = get_close_matches(q, list(_NAME_INDEX.keys()), n=1, cutoff=0.75)
    if matches:
        return _row_to_nutrition(_FOOD_DB[_NAME_INDEX[matches[0]]], has_cup=has_cup, has_scoop=has_scoop)

    return None


def _row_to_nutrition(row: dict, has_cup: bool = False, has_scoop: bool = False) -> dict:
    result = _row_to_nutrition_raw(row, has_cup, has_scoop)
    # Curated Wellora entries are recipe-based estimates; everything else is a published table/brand label.
    result["is_verified"] = row.get("source_tag") != "wellora_estimated"
    return result


def _row_to_nutrition_raw(row: dict, has_cup: bool = False, has_scoop: bool = False) -> dict:
    """Extract per-serving nutrition from a CSV row."""
    food_name_lower = row.get("food_name", "").lower()
    if food_name_lower == "white rice raw":
        return {
            "food_name": row.get("food_name", ""),
            "serving_unit": "serving",
            "calories": 361,
            "protein": 7.4,
            "carbs": 78.2,
            "fats": 0.9,
            "fibre": 1.8,
            "source": "white_rice_raw_override",
        }

    is_ice_cream = "ice cream" in row.get("food_name", "").lower() or "ice-cream" in row.get("servings_unit", "").lower()

    if is_ice_cream:
        serving_unit = "cup" if (has_cup and not has_scoop) else "scoop"
        return {
            "food_name": row.get("food_name", ""),
            "serving_unit": serving_unit,
            "calories": round(_safe_float(row.get("energy_kcal"))),
            "protein": round(_safe_float(row.get("protein_g")), 1),
            "carbs": round(_safe_float(row.get("carb_g")), 1),
            "fats": round(_safe_float(row.get("fat_g")), 1),
            "fibre": round(_safe_float(row.get("fibre_g")), 1),
            "source": "csv_per_100g_ice_cream",
        }

    # Prefer unit_serving values (per piece/cup/plate); fall back to per-100g
    has_serving = bool(row.get("unit_serving_energy_kcal", "").strip())

    if has_serving:
        return {
            "food_name": row.get("food_name", ""),
            "serving_unit": row.get("servings_unit", "serving"),
            "calories": round(_safe_float(row.get("unit_serving_energy_kcal"))),
            "protein": round(_safe_float(row.get("unit_serving_protein_g")), 1),
            "carbs": round(_safe_float(row.get("unit_serving_carb_g")), 1),
            "fats": round(_safe_float(row.get("unit_serving_fat_g")), 1),
            "fibre": round(_safe_float(row.get("unit_serving_fibre_g")), 1),
            "source": "csv_per_serving",
        }
    else:
        return {
            "food_name": row.get("food_name", ""),
            "serving_unit": "100g",
            "calories": round(_safe_float(row.get("energy_kcal"))),
            "protein": round(_safe_float(row.get("protein_g")), 1),
            "carbs": round(_safe_float(row.get("carb_g")), 1),
            "fats": round(_safe_float(row.get("fat_g")), 1),
            "fibre": round(_safe_float(row.get("fibre_g")), 1),
            "source": "csv_per_100g",
        }


# ── Multi-food lookup for the extractor ────────────────────────────────
def lookup_foods(food_names: list[str]) -> list[dict]:
    """Look up multiple foods. Returns list of nutrition dicts."""
    results = []
    for name in food_names:
        result = lookup_food(name)
        if result:
            results.append(result)
    return results


def search_food_database(query: str = "", limit: int = 20) -> list[dict]:
    """
    Search the local food database for manual logging.
    Returns ranked food items with complete per-serving macronutrients.
    Zero external dependencies, 100% offline.
    """
    q = (query or "").strip().lower()
    results = []
    seen_names = set()

    if not q:
        # Return popular curated starter items
        starter_names = [
            "Plain Dosa", "Steamed Idli", "Coconut Chutney", "Sambar (South Indian Vegetable)",
            "Masala Dosa", "Medu Vada", "Chapati/Roti", "Boiled Egg",
            "Steeped hot coffee", "Hot Tea", "Paneer butter masala",
            "Chicken curry", "Yellow Dal Tadka", "Curd rice", "Poha", "Upma"
        ]
        for name in starter_names:
            info = lookup_food(name)
            if info and info["food_name"] not in seen_names:
                seen_names.add(info["food_name"])
                results.append(info)
                if len(results) >= limit:
                    break
        return results

    # 1. Exact match or starts-with
    for name, idx in _NAME_INDEX.items():
        if name.startswith(q):
            row = _FOOD_DB[idx]
            info = _row_to_nutrition(row)
            if info["food_name"] not in seen_names:
                seen_names.add(info["food_name"])
                results.append(info)
                if len(results) >= limit:
                    return results

    # 2. Substring match
    for name, idx in _NAME_INDEX.items():
        if q in name and name not in seen_names:
            row = _FOOD_DB[idx]
            info = _row_to_nutrition(row)
            if info["food_name"] not in seen_names:
                seen_names.add(info["food_name"])
                results.append(info)
                if len(results) >= limit:
                    return results

    # 3. Token overlap match (e.g. user typed "chicken rice")
    tokens = set(q.split())
    if len(tokens) > 1:
        for name, idx in _NAME_INDEX.items():
            name_tokens = set(name.split())
            if tokens.issubset(name_tokens):
                row = _FOOD_DB[idx]
                info = _row_to_nutrition(row)
                if info["food_name"] not in seen_names:
                    seen_names.add(info["food_name"])
                    results.append(info)
                    if len(results) >= limit:
                        return results

    # 4. Fuzzy fallback if less than limit
    if len(results) < limit:
        matches = get_close_matches(q, _FOOD_NAMES, n=limit - len(results), cutoff=0.55)
        for name in matches:
            info = lookup_food(name)
            if info and info["food_name"] not in seen_names:
                seen_names.add(info["food_name"])
                results.append(info)
                if len(results) >= limit:
                    break

    return results


# ── Reference string for LLM context (top ~40 common items) ───────────
_COMMON_FOODS = [
    "Plain dosa", "Masala dosa", "Idli", "Sambar",
    "Coconut chutney", "Chapati/Roti", "Parotta",
    "Mutton biryani/biriyani", "Vegetable biryani/biriyani",
    "Paneer butter masala", "Chicken curry", "Dal/Dhal",
    "Poha", "Upma", "Curd rice",
    "Naan", "Puri", "Vada",
    "Filter coffee", "Hot tea",
    "Chocolate ice cream", "Vanilla ice cream without egg", "Mango ice cream",
    "Burger", "French fries", "Pizza",
    "Egg fried rice", "Chicken fried rice",
    "Masala dosa mixed vegetable fillings", "Masala dosa paneer fillings",
    "Mint and coriander chutney",
]

def get_food_reference_string() -> str:
    """Returns a compact nutrition reference for the LLM prompt."""
    lines = ["NUTRITION DATABASE (per serving):"]
    for name in _COMMON_FOODS:
        info = lookup_food(name)
        if info:
            lines.append(
                f"- {info['food_name']} (1 {info['serving_unit']}): "
                f"{info['calories']} kcal, {info['protein']}g protein, "
                f"{info['carbs']}g carbs, {info['fats']}g fat"
            )
    lines.append(f"\n(Full database: {len(_FOOD_DB)} foods available)")
    return "\n".join(lines)
