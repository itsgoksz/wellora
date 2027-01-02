"""Snacks and bar or restaurant starters for add_recipe_dishes.py.

name | ingredients of ONE plate | pieces in a plate (blank = not counted) | aliases | diet
Patties, fries and tortilla chips are cooked weights. Only the oil the food absorbs is counted.
"""
# per 100 g: kcal, protein, carbs, fat, fibre (USDA FoodData Central or a typical pack label, rounded)
ING = {
    "nachochips": (490, 7, 62, 24, 5), "sourcream": (198, 2.4, 4.6, 19, 0), "tofufirm": (144, 15.5, 2.8, 8.7, 2.3), "creamcheese": (342, 6, 4, 34, 0), "momodough": (225, 7, 46, 1, 1.6),
}

_ROWS = """
## nachos
Chicken Nachos|nachochips:80 chickencooked:80 cheesesauce:60 salsa:40 sourcream:20 onion:15||chicken nachos,chicken nacho,nachos with chicken,loaded chicken nachos,chicken loaded nachos,cheesy chicken nachos,nachos chicken,chicken cheese nachos|non_veg
Loaded Veg Nachos|nachochips:80 cheesesauce:60 salsa:40 sourcream:20 onion:15 tomato:20 corn:20 rajma:30||veg nachos,loaded veg nachos,veg loaded nachos,bean nachos|veg
Keema Nachos|nachochips:80 lambcooked:70 cheesesauce:50 salsa:40 sourcream:20 onion:15||keema nachos,mutton nachos,lamb nachos|non_veg
Nacho Chips (Plain)|nachochips:40||nacho chips,nachos chips,plain nachos,nachos plain|veg
Nachos with Cheese Dip|nachochips:60 cheesesauce:50||nachos with cheese,nachos with cheese dip,nachos and cheese dip,cheese nachos,nachos cheese|veg
Guacamole|avocado:80 onion:8 tomato:10 oil:1||guacamole,guac,guacamole dip|veg
Nachos with Guacamole|nachochips:60 avocado:55 onion:6 tomato:8||nachos with guacamole,guacamole nachos,chips and guac|veg
Chicken Loaded Fries|fries:150 chickencooked:70 cheesesauce:50 mayo:12||chicken loaded fries,loaded chicken fries,chicken cheese fries,fries with chicken|non_veg
Loaded Potato Skins|potato:160 cheese:35 oil:10 sourcream:20|4|loaded potato skins,potato skins,cheesy potato skins|veg
Chicken Quesadilla|tortilla:70 chickencooked:80 cheese:40 onion:15 capsicum:15 oil:5|4|chicken quesadilla,quesadilla chicken,chicken tikka quesadilla,chicken cheese quesadilla|non_veg
Paneer Quesadilla|tortilla:70 paneer:70 cheese:35 onion:15 capsicum:15 oil:5|4|paneer quesadilla,paneer tikka quesadilla|veg
## kebabs and tikka
Hara Bhara Kabab|potato:90 spinach:80 peas:60 besan:15 breadcrumb:12 oil:18|6|hara bhara kabab,hara bhara kebab,hara bara kabab,hara bara kebab,harabhara kebab,harabhara kabab,spinach kebab,palak kebab|veg
Dahi ke Kabab|curd:120 paneer:60 besan:18 breadcrumb:20 oil:18 onion:15|6|dahi ke kabab,dahi kabab,dahi kebab,dahi ke kebab,curd kebab|veg
Corn Kabab|corn:110 potato:70 breadcrumb:15 cornflour:8 oil:16|6|corn kebab,corn kabab,corn tikki,bhutte ke kebab|veg
Achari Paneer Tikka|paneer:150 curd:30 oil:8 capsicum:30 onion:30|6|achari paneer tikka,pickle paneer tikka,achaari paneer tikka|veg
Malai Paneer Tikka|paneer:150 cream:30 cashew:8 curd:20 butter:5 capsicum:30 onion:30|6|malai paneer tikka,paneer malai tikka|veg
Hariyali Paneer Tikka|paneer:150 curd:30 mint:12 oil:8 capsicum:30 onion:30|6|hariyali paneer tikka,pudina paneer tikka|veg
Chicken Reshmi Kebab|chickencooked:170 cream:25 cashew:8 curd:20 butter:5|6|chicken reshmi kebab,reshmi kebab,reshmi kabab,chicken reshmi kabab|non_veg
Tangdi Kebab (Chicken Leg)|chickencooked:200 curd:35 oil:8|4|tangdi kebab,tangdi kabab,tangri kebab,tangri kabab,kalmi kebab,kalmi kabab,tandoori drumstick,tandoori leg|non_veg
Chapli Kebab|lambcooked:160 onion:25 tomato:20 egg:10 oil:14 besan:8|3|chapli kebab,chapli kabab,mutton chapli kebab|non_veg
Chicken Gilafi Seekh|chickencooked:160 capsicum:25 onion:20 oil:8 cream:10|4|gilafi seekh,gilafi kebab,chicken gilafi seekh,gilafi seekh kebab|non_veg
Chicken Shashlik (Dry Skewer)|chickencooked:160 capsicum:45 onion:45 oil:8|4|chicken shashlik stick,chicken shashlik skewer,shashlik sticks|non_veg
## fried and tossed starters
Chicken Majestic|chickencooked:160 cornflour:15 curd:25 oil:20 cashew:5||chicken majestic,majestic chicken,andhra chicken majestic|non_veg
Apollo Fish|fish:160 cornflour:15 curd:20 oil:20 egg:10||apollo fish,andhra apollo fish|non_veg
Fish Koliwada|fish:170 besan:25 riceflour:10 oil:20|6|fish koliwada,koliwada fish|non_veg
Fish Manchurian|fish:150 cornflour:15 maida:10 oil:20 onion:30 capsicum:25 sugar:4||fish manchurian,fish manchurian dry|non_veg
Chilli Prawns (Dry)|prawn:170 cornflour:15 maida:10 oil:20 onion:30 capsicum:30 sugar:4||chilli prawns,chilli prawn,chili prawns,prawn chilli,prawns chilli|non_veg
Dynamite Prawns|prawn:150 cornflour:25 maida:15 oil:18 mayo:30 sugar:4||dynamite prawns,dynamite shrimp,bang bang prawns,bang bang shrimp|non_veg
Dynamite Chicken|friedchicken:170 mayo:30 sugar:4||dynamite chicken,bang bang chicken|non_veg
Prawn Toast|bread:60 prawn:80 egg:10 sesame:6 oil:18|4|prawn toast,sesame prawn toast,shrimp toast|non_veg
Chicken Sesame Toast|bread:60 chickenbreast:80 egg:10 sesame:6 oil:18|4|chicken sesame toast,sesame chicken toast,chicken toast|non_veg
Thai Fish Cakes|fish:160 egg:15 cornflour:10 oil:14 beans:20 sugar:4|4|thai fish cakes,thai fish cake,fish cakes,fish cake|non_veg
Mushroom Manchurian (Dry)|mushroom:150 cornflour:20 maida:18 oil:20 onion:25 capsicum:20 sugar:4||mushroom manchurian,mushroom manchurian dry|veg
Paneer Manchurian (Dry)|paneer:130 cornflour:18 maida:12 oil:18 onion:30 capsicum:25 sugar:4||paneer manchurian,paneer manchurian dry|veg
Salt and Pepper Tofu|tofufirm:160 cornflour:20 oil:16 onion:20 capsicum:15||salt and pepper tofu,salt pepper tofu,crispy tofu,chilli tofu|veg
Butter Garlic Mushrooms|mushroom:200 butter:18 oil:3||butter garlic mushroom,butter garlic mushrooms,garlic mushroom,garlic mushrooms|veg
Potato Cheese Shots|potato:110 cheese:30 breadcrumb:22 cornflour:8 oil:18|6|potato cheese shots,cheese shots,potato cheese balls,aloo cheese balls,potato bites,cheesy potato bites|veg
Garlic Chicken Wings|wing:170 butter:8 cornflour:10 oil:8|6|garlic chicken wings,chicken wings garlic,garlic wings,butter garlic wings|non_veg
Honey Chicken (Crispy)|friedchicken:170 honey:22 oil:4 sesame:2||crispy honey chicken,honey chilli chicken,honey chicken crispy|non_veg
Kurkure Chicken Momos|momodough:110 chickencooked:75 onion:25 breadcrumb:25 oil:20|6|kurkure momos,kurkure chicken momos,crispy chicken momos|non_veg
Kurkure Veg Momos|momodough:110 cabbage:60 carrot:25 onion:20 breadcrumb:25 oil:20|6|kurkure veg momos,veg kurkure momos,crispy veg momos|veg
Tandoori Chicken Momos|momodough:110 chickencooked:75 onion:25 curd:20 oil:8|6|tandoori momos,tandoori chicken momos,chicken tandoori momos|non_veg
Tandoori Veg Momos|momodough:110 cabbage:60 carrot:25 onion:20 curd:20 oil:8|6|tandoori veg momos,veg tandoori momos|veg
"""

# names people type that should reach a dish that was already there
ALIASES = [("Cheesy Nachos with Salsa", None, "nachos"), ("Cheesy Nachos with Salsa", None, "nacho"), ("Paneer Fingers (Fried)", None, "crispy paneer")]


def build(entry, per_100, portions):
    out = []
    for line in _ROWS.strip().splitlines():
        if line.startswith("#"):
            continue
        name, parts, n, aliases, diet = line.split("|")
        per, w = per_100(name, parts)
        if n:  # eaten by the piece, ordered by the plate
            n = int(n)
            one = round(w / n, 1)
            w = one * n
            e = entry(name, per, portions(f"piece:1 piece (about {one:.0f} g):{one:.1f};plate:1 plate, {n} pieces (about {w:.0f} g):{w:.1f};half:Half plate (about {w / 2:.0f} g):{w / 2:.1f}"), aliases, "", diet)
            out.append({**e, "bareKey": "plate"})
        else:
            small = name in ("Guacamole", "Nacho Chips (Plain)")
            spec = f"serving:1 serving (about {w:.0f} g):{w:.0f};half:Half serving (about {w / 2:.0f} g):{w / 2:.0f}" if small else f"plate:1 plate (about {w:.0f} g):{w:.0f};half:Half plate (about {w / 2:.0f} g):{w / 2:.0f};quarter:Shared, a quarter (about {w / 4:.0f} g):{w / 4:.0f}"
            out.append(entry(name, per, portions(spec), aliases, "", diet))
    return out
