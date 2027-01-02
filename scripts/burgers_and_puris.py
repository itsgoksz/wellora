"""Burgers and dry puris for add_recipe_dishes.py. Same format: name | cooked weight | ingredient:grams | portions | aliases | replaces | diet

Patties are cooked weights. Fried ones include the oil they absorb. A burger's weight is the sum of what is in it.
"""
# per 100 g: kcal, protein, carbs, fat, fibre (USDA FoodData Central, rounded; plantpatty is a typical pack label)
ING = {
    "burgerbun": (275, 8.8, 49.5, 4.5, 2.3), "grilledbreast": (165, 31, 0, 3.6, 0), "friedpatty": (250, 17, 14, 14, 0.8), "vegpatty": (210, 4.5, 27, 9.5, 3),
    "beefpatty": (254, 26, 0, 17, 0), "muttonpatty": (283, 24.8, 0, 19.7, 0), "porkpatty": (297, 25.7, 0, 20.8, 0), "turkeypatty": (200, 27, 0, 10, 0),
    "fishfried": (230, 14.5, 17, 11.5, 1), "beanpatty": (170, 11, 20, 5, 6), "falafel": (333, 13.3, 31.8, 17.8, 4.9), "plantpatty": (204, 17.7, 6.2, 12.4, 1.8),
    "bbqsauce": (172, 0.8, 40.8, 0.6, 0.9), "purishell": (494, 7.5, 62, 24, 3),
}

SALAD = "lettuce:12 tomato:20 onion:10"
# name | what is inside besides bun and salad | aliases | diet
_BURGERS = """
Grilled Chicken Burger|grilledbreast:80 mayo:12 oil:3|grilled chicken burger,chicken grilled burger,grill chicken burger,grilled chicken breast burger,chicken breast burger|non_veg
Grilled Chicken Cheese Burger|grilledbreast:80 cheese:20 mayo:12 oil:3|grilled chicken cheese burger,grilled chicken burger with cheese|non_veg
Crispy Chicken Burger|friedpatty:95 mayo:15|crispy chicken burger,fried chicken burger,chicken crispy burger,crunchy chicken burger,spicy chicken burger|non_veg
Chicken Cheese Burger|friedpatty:85 cheese:20 mayo:12|chicken cheese burger,chicken burger with cheese,cheese chicken burger,cheesy chicken burger|non_veg
Double Chicken Burger|friedpatty:170 cheese:20 mayo:18|double chicken burger,double patty chicken burger,double decker chicken burger|non_veg
Tandoori Chicken Burger|chickencooked:80 curd:10 mayo:12 oil:3|tandoori chicken burger,chicken tikka burger,tandoori burger|non_veg
Peri Peri Chicken Burger|grilledbreast:80 mayo:15 oil:5|peri peri chicken burger,peri peri burger,piri piri chicken burger|non_veg
BBQ Chicken Burger|grilledbreast:80 bbqsauce:20 mayo:8 oil:3|bbq chicken burger,barbecue chicken burger,barbeque chicken burger,bbq burger|non_veg
Egg Burger|egg:55 oil:6 cheese:10 mayo:10|egg burger,egg cheese burger,anda burger,omelette burger,fried egg burger|egg
Fish Burger|fishfried:90 mayo:15|fish burger,crispy fish burger,fish fillet burger|non_veg
Prawn Burger|prawn:75 breadcrumb:15 oil:9 mayo:15|prawn burger,shrimp burger|non_veg
Mutton Burger|muttonpatty:90 mayo:10|mutton burger,lamb burger,mutton patty burger|non_veg
Beef Burger|beefpatty:90 mayo:10|beef burger,beef patty burger|non_veg
Smash Burger (Double Beef)|beefpatty:120 cheese:40 mayo:12|smash burger,beef smash burger,double smash burger,beef cheese burger|non_veg
Chicken Smash Burger|chickencooked:110 cheese:30 mayo:12 oil:4|chicken smash burger,smashed chicken burger|non_veg
Pork Burger|porkpatty:90 mayo:10|pork burger|non_veg
Turkey Burger|turkeypatty:90 mayo:10|turkey burger|non_veg
Grilled Paneer Burger|paneer:75 mayo:10 oil:3|grilled paneer burger,paneer tikka burger,tandoori paneer burger|veg
Crispy Paneer Burger|paneer:70 breadcrumb:15 maida:5 oil:10 mayo:12|crispy paneer burger,fried paneer burger,crunchy paneer burger|veg
Mushroom Burger|mushroom:90 cheese:20 butter:6 mayo:10|mushroom burger,mushroom cheese burger|veg
Corn and Spinach Burger|corn:35 spinach:20 potato:30 breadcrumb:12 cheese:10 oil:8 mayo:10|corn spinach burger,spinach corn burger,spinach and corn burger,corn burger,corn cheese burger|veg
Double Veg Burger|vegpatty:160 cheese:20 mayo:15|double veg burger,double patty veg burger,double patty burger,double decker veg burger|veg
Soya Burger|soyachunks:18 potato:35 breadcrumb:10 oil:8 mayo:10|soya burger,soya patty burger,soy burger|veg
Black Bean Burger|beanpatty:90 mayo:10|black bean burger,bean burger,rajma burger|veg
Falafel Burger|falafel:80 mayo:10|falafel burger|veg
Plant-Based Burger|plantpatty:110 mayo:10|plant based burger,beyond burger,impossible burger,vegan burger,mock meat burger|veg
"""


def _burger(line):
    name, inside, aliases, diet = line.split("|")
    parts = f"burgerbun:60 {SALAD} {inside}"
    w = round(sum(float(x.split(":")[1]) for x in parts.split()))
    large, half = round(w * 1.35), round(w / 2)
    return f"{name}|{w}|{parts}|burger:1 burger (about {w} g):{w};half:Half burger (about {half} g):{half};large:1 large burger (about {large} g):{large}|{aliases}||{diet}"


# Sukha puri is the dry one eaten at the end of a pani puri plate: a crisp shell with masala potato and sev, no water.
DISHES = "\n## burgers\n" + "\n".join(_burger(x) for x in _BURGERS.strip().splitlines()) + """
Chicken Patty (Fried)|100|friedpatty:100|piece:1 patty (about 85 g):85;two:2 patties (about 170 g):170|chicken patty,fried chicken patty||non_veg
Veg Patty (Fried)|100|vegpatty:100|piece:1 patty (about 80 g):80;two:2 patties (about 160 g):160|veg patty,burger patty,aloo patty||veg
Burger Bun|100|burgerbun:100|piece:1 bun (about 60 g):60;half:Half bun (about 30 g):30|burger bun,burger buns,hamburger bun||veg
## dry puris
Sukha Puri|16|purishell:5 potato:10 sev:1|piece:1 puri (about 16 g):16;two:2 puris (about 32 g):32;plate:1 plate, 6 puris (about 96 g):96|sukha puri,sukha poori,sukhi puri,sukhi poori,sukka puri,sukka poori,suka puri,suka poori,dry puri,dry poori,dry pani puri,pani puri without pani,masala sukha puri||veg
Pani Puri Shell (Plain, Crisp)|5|purishell:5|piece:1 shell (about 5 g):5;six:6 shells (about 30 g):30|pani puri shell,golgappa shell,golgappa puri,empty puri,empty pani puri,plain pani puri shell,puchka shell||veg
Sev Batata Puri|32|purishell:5 potato:15 sev:4 onion:4 sugar:2 tamarind:2|piece:1 puri (about 32 g):32;plate:1 plate, 6 puris (about 192 g):192|sev batata puri,batata puri,sev batata poori,sev potato puri||veg
Ragda Puri|38|purishell:5 chickpea:20 onion:5 sev:2 sugar:1 tamarind:1 water:4|piece:1 puri (about 38 g):38;plate:1 plate, 6 puris (about 228 g):228|ragda puri,ragda poori,ragda pani puri||veg
Luchi|30|maida:19 oil:5 water:6|piece:1 luchi (about 30 g):30;three:3 luchis (about 90 g):90|luchi,luchis,bengali luchi,maida puri,maida poori||veg
"""
