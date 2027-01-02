#!/usr/bin/env python3
"""
Everyday dishes people search for that the database did not have (or had wrong), worked out from their ingredients.

  python3 scripts/add_recipe_dishes.py            # writes into frontend/src/data
  python3 scripts/add_recipe_dishes.py --show     # prints the calculated values only

Why recipes and not typed-in numbers: every value below can be checked. A dish = grams of each ingredient, divided by
the cooked weight. Ingredient values are per 100 g (USDA FoodData Central / IFCT 2017, rounded). For deep-fried food
only the oil the food absorbs is counted, never the oil in the pan. Every dish is still an estimate (est), because
nobody cooks to exactly this recipe. Safe to run more than once.
"""
import json
import sys
from pathlib import Path

import bakery_snacks
import burgers_and_puris
import juices
import keema_and_drinks
import paris_panini_menu
import snacks_starters
import social_menu
import wedding_regional

D = Path(__file__).resolve().parent.parent / "frontend" / "src" / "data"

# per 100 g: kcal, protein, carbs, fat, fibre
ING = {k: tuple(map(float, v.split(","))) for k, v in {
    # cooked staples
    "rice": "130,2.7,28.2,0.3,0.4", "pasta": "158,5.8,30.9,0.9,1.8", "noodles": "138,4.5,25.2,2.1,1.2", "chickpea": "164,8.9,27.4,2.6,7.6",
    "rajma": "127,8.7,22.8,0.5,6.4", "dalcooked": "116,9,20.1,0.4,7.9", "potato": "87,1.9,20.1,0.1,1.8", "egg": "143,12.6,0.7,9.5,0",
    # flours and grains (dry)
    "atta": "340,13.2,72,2.5,10.7", "maida": "364,10.3,76.3,1,2.7", "besan": "387,22.4,57.8,6.7,10.8", "ragi": "328,7.3,72,1.3,11.5",
    "bajra": "361,11.6,67.5,5,8.5", "rava": "360,12.7,72.8,1.1,3.9", "riceflour": "366,6,80,1.4,2.4", "cornflour": "381,0.3,91.3,0.1,0.9",
    "oats": "379,13.2,67.7,6.5,10.1", "dalia": "342,12.3,75.9,1.3,12.5", "drymoong": "347,23.9,62.6,1.2,16.3", "drychana": "364,20.5,63,6,12.2",
    "drymasoor": "352,24.6,63.4,1.1,10.7", "dryurad": "341,25.2,59,1.6,18.3", "drytoor": "343,21.7,62.8,1.5,15", "idlibatter": "150,4.8,31,0.5,1.5",
    "amaranthflour": "371,13.6,65.3,7,6.7", "kuttu": "335,12.6,70.6,3.1,10", "samarice": "329,8.6,68,3.6,7", "murmura": "402,6,89,0.5,1.7",
    "bread": "265,9,49,3.2,2.7", "pav": "290,8.5,53,4.5,2.4", "breadcrumb": "395,13,72,5,4.5", "chocos": "380,8,84,2,4",
    # vegetables (raw)
    "onion": "40,1.1,9.3,0.1,1.7", "tomato": "18,0.9,3.9,0.2,1.2", "capsicum": "24,0.9,5.2,0.2,1.7", "carrot": "41,0.9,9.6,0.2,2.8",
    "beans": "31,1.8,7,0.2,2.7", "peas": "81,5.4,14.5,0.4,5.7", "corn": "86,3.3,18.7,1.4,2", "babycorn": "26,2.2,4.5,0.2,1.7", "cabbage": "25,1.3,5.8,0.1,2.5",
    "cauliflower": "25,1.9,5,0.3,2", "spinach": "23,2.9,3.6,0.4,2.2", "methi": "49,4.4,6,0.9,3", "mushroom": "22,3.1,3.3,0.3,1", "beetroot": "43,1.6,9.6,0.2,2.8",
    "pumpkin": "26,1,6.5,0.1,0.5", "lauki": "15,0.6,3.4,0.1,0.5", "tori": "20,1.2,4.4,0.2,1.1", "tinda": "21,1.4,3.4,0.2,1", "karela": "17,1,3.7,0.2,2.8",
    "brinjal": "25,1,5.9,0.2,3", "bhindi": "33,1.9,7.5,0.2,3.2", "rawpotato": "77,2,17.5,0.1,2.1", "sprouts": "30,3,5.9,0.2,1.8", "mint": "44,3.3,8.4,0.7,6.8",
    "lettuce": "15,1.4,2.9,0.2,1.3", "cucumber": "15,0.7,3.6,0.1,0.5", "tamarind": "239,2.8,62.5,0.6,5.1", "coconut": "354,3.3,15.2,33.5,9", "olive": "115,0.8,6.3,10.7,3.2",
    # dairy
    "milk": "61,3.2,4.8,3.3,0", "curd": "61,3.5,4.7,3.3,0", "paneer": "265,18.3,1.2,20.8,0", "cheese": "402,25,1.3,33,0", "cream": "240,2.5,4,24,0",
    "butter": "717,0.9,0.1,81,0", "ghee": "900,0,0,100,0", "oil": "884,0,0,100,0", "parmesan": "392,35.8,3.2,25.8,0", "icecream": "207,3.5,23.6,11,0.7", "condensed": "321,7.9,54.4,8.7,0",
    # nuts, sugar, extras
    "cashew": "553,18.2,30.2,43.9,3.3", "peanut": "567,25.8,16.1,49.2,8.5", "raisin": "299,3.1,79.2,0.5,3.7", "pinenut": "673,13.7,13.1,68.4,3.7", "sesame": "573,17.7,23.5,49.7,11.8",
    "sugar": "387,0,100,0,0", "jaggery": "383,0.4,98,0.1,0", "honey": "304,0.3,82.4,0,0.2", "dates": "282,2.5,75,0.4,8", "jam": "278,0.4,69,0.1,1.1",
    "banana": "89,1.1,22.8,0.3,2.6", "mango": "60,0.8,15,0.4,1.6", "strawberry": "32,0.7,7.7,0.3,2", "malt": "380,9,82,2,4", "cocoamix": "385,7,85,2,5",
    "tomatosauce": "35,1.5,7,0.3,1.5", "schezwan": "180,2,16,12,2", "mayo": "680,1,1,75,0", "sev": "540,12,46,34,5", "soyachunks": "345,52,33,0.5,13", "chaap": "165,16,14,5,4",
    "noodlecake": "450,9.5,62,18,3", "salsa": "36,1.5,7,0.2,1.8",
    # meat and fish: raw unless it says cooked
    "chicken": "143,20,0,7,0", "chickenbreast": "120,22.5,0,2.6,0", "chickencooked": "190,28,0,8,0", "mutton": "190,19,0,12.5,0", "muttonmince": "210,18.5,0,15,0", "beef": "200,20,0,13,0",
    "liver": "119,16.9,0.7,4.8,0", "muttonliver": "139,20.4,1.8,5,0", "gizzard": "94,17.7,0,2.1,0", "prawn": "85,20,0.2,0.5,0", "fish": "105,20,0,2.7,0", "squid": "92,15.6,3.1,1.4,0", "tuna": "116,25.5,0,0.8,0",
}.items()}

# name | cooked weight g | ingredient:grams ... | portions key:label:grams (first is the default) | aliases | replaces | diet
DISHES = """
## pasta
White Sauce Pasta|335|pasta:170 milk:150 maida:8 butter:12 cheese:15 corn:15 capsicum:20 oil:3|plate:1 plate (about 250 g):250;bowl:1 small bowl (about 150 g):150;large:1 large plate (about 350 g):350|white pasta,white souce pasta,white sause pasta,pasta in white sauce,creamy pasta,bechamel pasta,veg white sauce pasta,cheese pasta||veg
Chicken White Sauce Pasta|360|pasta:170 milk:150 maida:8 butter:12 cheese:15 chickencooked:50 capsicum:15 oil:3|@pasta|chicken pasta white sauce,white sauce chicken pasta,creamy chicken pasta||non_veg
Red Sauce Pasta|300|pasta:170 tomatosauce:120 oil:10 onion:20 capsicum:20 cheese:8|@pasta|red pasta,red souce pasta,tomato pasta,pasta in red sauce,veg red sauce pasta,arrabiata pasta,arrabbiata pasta,penne arrabiata,penne pasta,veg pasta||veg
Chicken Red Sauce Pasta|330|pasta:170 tomatosauce:120 oil:10 onion:20 chickencooked:50 cheese:8|@pasta|chicken pasta,chicken pasta red sauce,red sauce chicken pasta,chicken arrabiata||non_veg
Pink Sauce Pasta|330|pasta:170 tomatosauce:80 cream:30 milk:40 butter:6 oil:4 cheese:12 capsicum:20|@pasta|rose sauce pasta,mixed sauce pasta,pink pasta,rosa pasta||veg
Alfredo Pasta|320|pasta:180 cream:50 milk:50 butter:14 parmesan:20|@pasta|fettuccine alfredo,alfredo,veg alfredo pasta,pasta alfredo||veg
Chicken Alfredo Pasta|360|pasta:180 cream:50 milk:45 butter:14 parmesan:20 chickencooked:55|@pasta|chicken alfredo,pasta chicken alfredo||non_veg
Pesto Pasta|250|pasta:190 oil:16 pinenut:8 parmesan:12 spinach:15 olive:5|plate:1 plate (about 250 g):250;bowl:1 small bowl (about 150 g):150|green pasta,basil pesto pasta,pasta pesto||veg
Spaghetti Aglio e Olio|235|pasta:210 oil:18 parmesan:6|plate:1 plate (about 250 g):250;bowl:1 small bowl (about 150 g):150|aglio olio,aglio e olio,garlic pasta,spaghetti aglio olio||veg
Mac and Cheese|300|pasta:160 milk:110 maida:8 butter:12 cheese:40|bowl:1 bowl (about 200 g):200;large:1 large bowl (about 300 g):300|macaroni and cheese,mac n cheese,macaroni cheese,cheese macaroni||veg
Masala Macaroni (Indian Style)|290|pasta:190 onion:35 tomato:45 capsicum:20 peas:15 oil:10|bowl:1 bowl (about 200 g):200;plate:1 plate (about 250 g):250|masala pasta,indian style pasta,desi pasta,macaroni,masala macaroni,macaroni pasta,veg macaroni||veg
## rice
Ghee Rice|205|rice:185 ghee:8 onion:12 cashew:3|plate:1 plate (about 200 g):200;katori:1 katori (about 150 g):150;large:1 large plate (about 300 g):300|neychoru,nei choru,ghee bhath,ghee rice home,nei soru|Ghee Rice|veg
Ghee Rice (Restaurant)|205|rice:175 ghee:15 onion:15 cashew:6 raisin:4|plate:1 plate (about 250 g):250;katori:1 katori (about 150 g):150;large:1 large plate (about 350 g):350|hotel ghee rice,restaurant ghee rice||veg
Pudina Rice (Mint Rice)|215|rice:180 mint:15 onion:15 oil:8 peas:10|@rice|mint rice,pudina rice,pudina pulao,mint pulao||veg
Carrot Rice|215|rice:170 carrot:40 onion:12 oil:7 peanut:4|@rice|carrot rice,gajar rice||veg
Capsicum Rice|215|rice:170 capsicum:40 onion:12 oil:7 peanut:4|@rice|capsicum rice,capsicum bath||veg
Mushroom Rice|220|rice:170 mushroom:60 onion:15 oil:8|@rice|mushroom rice,mushroom pulav||veg
Mushroom Biryani|350|rice:245 mushroom:80 onion:35 curd:25 oil:13 tomato:20|@biryani|mushroom biriyani,mushroom dum biryani,kalan biryani||veg
Biryani Rice (Kuska, No Pieces)|300|rice:255 onion:30 tomato:20 curd:20 oil:13|@biryani|kuska,plain biryani,biryani rice,empty biryani,biriyani rice,khuska,kushka||veg
Soya Chunks Biryani|350|rice:245 soyachunks:18 onion:35 curd:25 oil:13 tomato:20|@biryani|soya biryani,soya chunks biryani,meal maker biryani,soyabean biryani||veg
Keema Biryani|350|rice:230 muttonmince:85 onion:35 curd:20 oil:9 tomato:20|@biryani|kheema biryani,mutton keema biryani,keema biriyani||non_veg
Fish Biryani|350|rice:230 fish:100 onion:35 curd:20 oil:14 tomato:20|@biryani|fish biriyani,meen biryani,fish dum biryani||non_veg
Beef Biryani|350|rice:225 beef:105 onion:35 curd:20 oil:9 tomato:20|@biryani|beef biriyani,buff biryani||non_veg
Paneer Fried Rice|300|rice:210 paneer:45 onion:15 capsicum:20 carrot:15 oil:10|@frice|paneer rice,paneer fried rice||veg
Mushroom Fried Rice|300|rice:215 mushroom:55 onion:15 capsicum:15 carrot:15 oil:12|@frice|mushroom fried rice||veg
Burnt Garlic Fried Rice|300|rice:245 onion:15 capsicum:15 carrot:20 oil:14|@frice|burnt garlic rice,garlic fried rice,garlic rice,burnt garlic fried rice||veg
Prawn Fried Rice|300|rice:210 prawn:55 egg:25 onion:12 carrot:12 oil:12|@frice|shrimp fried rice,prawns fried rice||non_veg
Triple Schezwan Rice (Veg)|400|rice:180 noodles:80 schezwan:35 cabbage:35 carrot:20 capsicum:20 cornflour:8 oil:16|plate:1 plate (about 400 g):400;half:1 half plate (about 250 g):250|triple schezwan rice,triple rice,triple schezwan fried rice,triple sezwan rice||veg
Corn Pulao|235|rice:185 corn:40 onion:12 ghee:7|@rice|corn pulao,sweet corn rice,corn rice,corn pulav||veg
Matar Pulao (Peas Pulao)|235|rice:185 peas:40 onion:12 ghee:7|@rice|matar pulao,peas pulao,mutter pulao,peas rice,matar rice,green peas pulao,matar pulav||veg
Kashmiri Pulao|235|rice:185 cashew:7 raisin:8 milk:15 ghee:8 sugar:3 mango:10|@rice|kashmiri pulao,kashmiri rice,kashmiri pulav,sweet pulao||veg
Tawa Pulao (Mumbai)|285|rice:195 onion:20 tomato:35 capsicum:15 potato:20 peas:12 butter:10 oil:3|@rice|tawa pulao,tava pulao,tawa pulav,tawa rice||veg
## rice with dal and curry
Dal Chawal (Dal Rice)|350|rice:200 dalcooked:80 oil:5 onion:8 tomato:10|plate:1 plate (about 350 g):350;bowl:1 small bowl (about 200 g):200;large:1 large plate (about 450 g):450|dal rice,dal chawal,dal bhat,daal chawal,dal and rice,rice and dal,pappu annam||veg
Chole Chawal|350|rice:200 chickpea:90 onion:20 tomato:25 oil:8|@combo|chole rice,chole chawal,chana chawal,chana rice,chole and rice||veg
Kadhi Chawal|350|rice:200 curd:60 besan:12 oil:9 onion:8|@combo|kadhi rice,kadhi chawal,curry chawal||veg
Rasam Rice|350|rice:200 drytoor:6 tomato:20 tamarind:4 ghee:4|@combo|rasam rice,rasam sadam,charu annam,rasam and rice||veg
Masala Khichdi|300|rice:125 drymoong:22 potato:20 peas:15 carrot:15 onion:15 tomato:15 ghee:8|bowl:1 bowl (about 250 g):250;katori:1 katori (about 150 g):150;large:1 large bowl (about 350 g):350|masala khichdi,veg khichdi,vegetable khichdi,khichdi with vegetables||veg
Bajra Khichdi|300|bajra:38 drymoong:20 ghee:8|bowl:1 bowl (about 250 g):250;katori:1 katori (about 150 g):150|bajra khichdi,bajre ki khichdi,millet khichdi,kambu sadam||veg
## breakfast
Oats with Milk (Cooked)|270|oats:40 milk:200|bowl:1 bowl (about 250 g):250;small:1 small bowl (about 150 g):150|milk oats,oats with milk,oats porridge,oatmeal with milk,doodh oats,plain oats cooked||veg
Oats with Water (Cooked)|280|oats:40|bowl:1 bowl (about 250 g):250;small:1 small bowl (about 150 g):150|oats with water,cooked oats,boiled oats||veg
Muesli with Milk|230|oats:35 raisin:8 cashew:4 milk:180 honey:3|bowl:1 bowl (about 230 g):230;small:1 small bowl (about 150 g):150|muesli with milk,muesli milk,museli with milk||veg
Chocolate Cereal with Milk (Chocos Type)|180|chocos:30 milk:150|bowl:1 bowl, 30 g cereal with milk (about 180 g):180|chocos,chocos with milk,kelloggs chocos,chocolate cereal||veg
Sweet Dalia (with Milk)|280|dalia:35 milk:180 sugar:12|bowl:1 bowl (about 200 g):200;katori:1 katori (about 150 g):150|sweet dalia,milk dalia,meetha dalia,dalia kheer,doodh dalia||veg
Namkeen Dalia (Vegetable)|300|dalia:42 onion:20 tomato:20 carrot:15 peas:15 oil:7|bowl:1 bowl (about 200 g):200;katori:1 katori (about 150 g):150|dalia,namkeen dalia,vegetable dalia,dalia khichdi,dalia upma,broken wheat upma,godhuma rava upma|Vegetable Daliya|veg
Ragi Idli|100|ragi:16 idlibatter:38 oil:1|two:2 idlis (about 80 g):80;piece:1 idli (about 40 g):40;three:3 idlis (about 120 g):120|ragi idli,finger millet idli,millet idli||veg
Mini Idli (Plain)|100|idlibatter:85|plate:1 plate, 12 mini idlis (about 120 g):120;piece:1 mini idli (about 10 g):10|mini idli,button idli,cocktail idli||veg
Fried Idli (Masala)|100|idlibatter:75 oil:8 onion:15|plate:1 plate (about 150 g):150;katori:1 katori (about 100 g):100|fried idli,idli fry,masala idli,idli upma||veg
Rasam Vada|250|dryurad:26 oil:8 drytoor:7 tomato:25 tamarind:4 onion:5|plate:1 plate, 2 vada in rasam (about 250 g):250;one:1 vada in rasam (about 125 g):125|rasam vada,rasam vadai||veg
Bread Butter|68|bread:58 butter:10|two:2 slices with butter (about 60 g):60;one:1 slice with butter (about 30 g):30|bread butter,butter bread,bread and butter,butter toast,toast with butter,bread toast butter||veg
Bread Jam|78|bread:58 jam:20|two:2 slices with jam (about 78 g):78;one:1 slice with jam (about 39 g):39|bread jam,jam bread,bread and jam,jam sandwich,jam toast||veg
Bread Butter Jam|84|bread:58 butter:8 jam:18|two:2 slices (about 84 g):84;one:1 slice (about 42 g):42|bread butter jam,butter jam toast,butter jam sandwich||veg
Aloo Toast Sandwich|140|bread:58 potato:65 onion:8 butter:7 oil:2|sandwich:1 sandwich (about 140 g):140;half:1/2 sandwich (about 70 g):70|aloo sandwich,potato sandwich,aloo toast,aloo masala sandwich||veg
Corn Cheese Sandwich|140|bread:58 corn:35 cheese:22 butter:6 mayo:6 capsicum:12|sandwich:1 sandwich (about 140 g):140;half:1/2 sandwich (about 70 g):70|corn sandwich,corn cheese sandwich,sweet corn sandwich,cheese corn sandwich,spinach corn sandwich||veg
Tuna Sandwich|150|bread:58 tuna:55 mayo:14 onion:10 lettuce:12|sandwich:1 sandwich (about 150 g):150;half:1/2 sandwich (about 75 g):75|tuna sandwich,tuna mayo sandwich||non_veg
## breads
Multigrain Roti|40|atta:20 ragi:4 besan:3 oats:2|piece:1 roti (about 40 g):40;two:2 rotis (about 80 g):80|multigrain roti,multigrain chapati,multi grain roti,mixed flour roti||veg
Bajra Roti|50|bajra:33|piece:1 roti (about 50 g):50;two:2 rotis (about 100 g):100|bajra roti,bajre ki roti,kambu roti||veg
Wheat Parotta|80|atta:48 oil:11|piece:1 parotta (about 80 g):80;two:2 parottas (about 160 g):160|wheat parotta,godhumai parotta,atta parotta,wheat parota,whole wheat parotta||veg
Chilli Parotta|250|maida:92 oil:26 onion:35 capsicum:25 tomatosauce:20 sugar:3|plate:1 plate (about 250 g):250;half:1/2 plate (about 125 g):125|chilli parotta,chilly parotta,chilli parota,chilli porotta||veg
Besan Poori|35|besan:9 atta:12 oil:5|piece:1 poori (about 35 g):35;three:3 pooris (about 105 g):105|besan poori,gram flour puri|Gram flour poori|veg
Beetroot Poori|35|atta:20 beetroot:8 oil:5|piece:1 poori (about 35 g):35;three:3 pooris (about 105 g):105|beetroot puri|Beetroot poori|veg
Peas Poori|40|atta:19 peas:10 oil:5|piece:1 poori (about 40 g):40;three:3 pooris (about 120 g):120|matar poori,matar puri,peas puri|Peas poori|veg
Kuttu Ki Poori|40|kuttu:22 potato:8 oil:6|piece:1 poori (about 40 g):40;three:3 pooris (about 120 g):120|kuttu puri,kuttu ki puri,kuttu poori,buckwheat poori,vrat ki poori||veg
Rajgira Paratha|70|amaranthflour:40 potato:15 ghee:6|piece:1 paratha (about 70 g):70;two:2 parathas (about 140 g):140|rajgira paratha,rajgira roti,rajgira thepla,amaranth roti||veg
Samak Rice (Vrat Ke Chawal)|250|samarice:60 potato:30 ghee:8 peanut:6|bowl:1 bowl (about 200 g):200;katori:1 katori (about 150 g):150|sama rice,samak rice,singhara rice,vrat ke chawal,barnyard millet rice,samo rice,sama pulao,varai||veg
Sesame Toast|45|bread:28 potato:10 sesame:4 oil:6|piece:1 triangle (about 45 g):45;three:3 triangles (about 135 g):135|til toast|Sesame toast|veg
Keema Pav|300|pav:80 muttonmince:130 onion:45 tomato:45 oil:12|plate:1 plate, 2 pav with keema (about 300 g):300;half:1 pav with keema (about 150 g):150|keema pav,kheema pav,keema pao,mutton keema pav|Kheema Pav|non_veg
Masala Pav|130|pav:80 butter:12 onion:20 tomato:25|piece:1 masala pav (about 130 g):130;half:1/2 masala pav (about 65 g):65|masala pav,masala pao||veg
## South Indian gravies and poriyal
Vegetable Kurma|300|potato:50 carrot:40 beans:35 peas:25 coconut:22 onion:40 tomato:35 cashew:4 oil:10|@curry|veg kurma,vegetable kurma,veg korma home,parotta kurma,mixed veg kurma,chapati kurma||veg
Salna (Plain, Parotta Gravy)|300|onion:50 tomato:60 coconut:18 oil:12 peanut:4|@curry|salna,empty salna,parotta salna,plain salna,chalna||veg
Chicken Salna|300|chicken:85 onion:45 tomato:50 coconut:16 oil:9|@curry|chicken salna,chicken chalna||non_veg
Carrot Poriyal|100|carrot:95 coconut:7 oil:4 onion:8|@dry|carrot poriyal,carrot fry,gajar sabzi,gajar ki sabzi,carrot thoran||veg
Beetroot Poriyal|100|beetroot:95 coconut:7 oil:4 onion:8|@dry|beetroot poriyal,beetroot sabzi,beetroot fry,beetroot thoran,beetroot palya,chukandar sabzi||veg
Carrot Beans Poriyal|100|carrot:50 beans:50 coconut:6 oil:4 onion:8|@dry|carrot beans poriyal,carrot beans sabzi,carrot beans fry,beans carrot,gajar beans||veg
Beans Poriyal|100|beans:100 coconut:7 oil:4 onion:8|@dry|beans poriyal,beans sabzi,beans fry,beans thoran,french beans sabzi||veg
Cabbage Poriyal|100|cabbage:115 coconut:7 oil:4 onion:8|@dry|cabbage poriyal,cabbage thoran||veg
## North Indian sabzi
Cabbage Sabzi (Patta Gobhi)|100|cabbage:110 peas:8 onion:10 tomato:10 oil:5|@dry|cabbage sabzi,patta gobhi sabzi,patta gobhi,cabbage sabji,bandh gobi,cabbage fry,cabbage subzi||veg
Aloo Methi|120|rawpotato:85 methi:45 oil:8|@dry|aloo methi,methi aloo,aloo methi sabzi||veg
Aloo Palak|130|rawpotato:70 spinach:75 onion:15 tomato:15 oil:7|@katori|aloo palak,palak aloo,aloo palak sabzi||veg
Aloo Baingan|130|rawpotato:60 brinjal:70 onion:15 tomato:20 oil:9|@katori|aloo baingan,baingan aloo,aloo brinjal,aloo baingan sabzi||veg
Aloo Beans|120|rawpotato:60 beans:55 onion:12 tomato:12 oil:7|@katori|aloo beans,beans aloo,aloo beans sabzi||veg
Potato Fry (South Indian Roast)|100|rawpotato:118 oil:10|@dry|potato fry,potato roast,urulai roast,urulaikizhangu varuval,urulai kilangu fry,bangaladumpa vepudu,alu bhaja||veg
Gobi Fry (Pan Fried)|100|cauliflower:115 onion:12 oil:9|@dry|gobi fry,cauliflower fry,gobi sabzi,gobhi sabzi,cauliflower sabzi,phool gobi sabzi||veg
Gobi Matar|130|cauliflower:85 peas:30 onion:15 tomato:20 oil:7|@katori|gobi matar,gobhi matar,matar gobi,cauliflower peas||veg
Gobi Masala (Gravy)|150|cauliflower:85 onion:30 tomato:35 cashew:4 curd:12 oil:9|@katori|gobi masala,gobhi masala,cauliflower masala,cauliflower curry,cauliflower gravy||veg
Bhindi Fry (Crisp)|100|bhindi:120 onion:15 oil:11|@dry|bhindi fry,vendakkai fry,vendakkai varuval,kurkuri bhindi home,ladies finger fry,ladyfinger fry||veg
Lauki Sabzi (Bottle Gourd)|150|lauki:140 onion:15 tomato:20 oil:6|@katori|lauki sabzi,lauki ki sabzi,ghiya sabzi,dudhi sabzi,bottle gourd curry,lauki||veg
Lauki Chana Dal|150|lauki:75 drychana:20 onion:12 tomato:15 oil:5|@katori|lauki chana dal,ghiya chana dal,dudhi chana,chana dal lauki||veg
Tinda Sabzi|150|tinda:130 onion:18 tomato:22 oil:7|@katori|tinda sabzi,tinda masala,tinde ki sabzi,apple gourd||veg
Tori Sabzi (Ridge Gourd)|150|tori:155 onion:18 tomato:18 oil:6|@katori|tori sabzi,turai sabzi,torai ki sabzi,ridge gourd sabzi,peerkangai,beerakaya curry,tori||veg
Karela Sabzi (Bitter Gourd)|110|karela:115 onion:35 oil:10|@dry|karela sabzi,karela fry,bitter gourd fry,pavakkai fry,kakarakaya fry,karele ki sabzi,bitter gourd curry,karela||veg
Pumpkin Sabzi (Kaddu)|130|pumpkin:140 oil:6 sugar:3|@katori|pumpkin sabzi,kaddu sabzi,kaddu ki sabzi,petha sabzi,pumpkin curry,sitaphal sabzi||veg
Capsicum Besan Sabzi|110|capsicum:105 besan:10 onion:10 oil:8|@dry|capsicum sabzi,shimla mirch sabzi,capsicum besan,shimla mirch besan||veg
Methi Sabzi|100|methi:110 onion:20 oil:7 besan:4|@dry|methi sabzi,methi ki sabzi,methi bhaji,fenugreek sabzi||veg
Palak Sabzi (Spinach)|120|spinach:150 onion:20 tomato:15 oil:6|@katori|palak sabzi,palak ki sabzi,spinach sabzi,palak bhaji,palak curry||veg
Gajar Matar|120|carrot:85 peas:35 onion:10 oil:6|@katori|gajar matar,carrot peas,gajar matar sabzi,matar gajar||veg
Corn Palak|150|spinach:100 corn:45 onion:20 tomato:15 cream:8 oil:6|@katori|corn palak,palak corn,corn spinach,makai palak||veg
Baby Corn Masala|150|babycorn:80 onion:30 tomato:35 cashew:5 cream:6 oil:8|@katori|baby corn masala,babycorn masala,baby corn curry||veg
Mushroom Curry (Home Style)|150|mushroom:95 onion:35 tomato:40 oil:7|@katori|mushroom curry,mushroom gravy,mushroom sabzi,mushroom ki sabzi,kumbh sabzi||veg
Mixed Sprouts Sabzi|120|sprouts:85 onion:20 tomato:20 oil:5|@katori|sprouts sabzi,sprouts curry,moong sprouts sabzi||veg
Soya Chunks Curry|150|soyachunks:20 onion:30 tomato:40 oil:8 curd:8|@katori|soya chunks curry,soya curry,soya chunk curry,nutrela sabzi,soyabean sabzi,meal maker curry,soya sabzi,soya chunks sabzi,nutri sabzi||veg
Soya Chaap Masala|200|chaap:105 onion:35 tomato:45 cream:12 oil:11 cashew:5|bowl:1 bowl, 3 to 4 pieces (about 200 g):200;katori:1 katori (about 150 g):150|soya chaap masala,chaap masala,soya chaap gravy,soya chaap curry,malai chaap gravy,soya chaap||veg
Paneer Kolhapuri|250|paneer:75 onion:45 tomato:55 coconut:10 cashew:6 oil:16|@curry|paneer kolhapuri||veg
Paneer Fry (Tawa / Shallow Fried)|100|paneer:100 oil:7 onion:8|@dry|paneer fry,fried paneer,tawa paneer,pan fried paneer||veg
## dal
Masoor Dal (Cooked with Tadka)|150|drymasoor:23 onion:10 tomato:12 oil:4|@katori|masoor dal,masur dal,red lentil dal,masoor dal tadka,pink dal,lal masoor dal||veg
Chana Dal (Cooked with Tadka)|150|drychana:25 onion:10 tomato:12 oil:4|@katori|chana dal,chana dal tadka,channa dal,bengal gram dal,cholar dal,chana dal fry||veg
Urad Dal (Cooked with Tadka)|150|dryurad:24 onion:10 tomato:10 oil:4|@katori|urad dal,white urad dal,dhuli urad dal,urad dal tadka,maah ki dal||veg
Panchmel Dal|150|drymoong:6 drychana:6 drymasoor:5 drytoor:5 dryurad:4 ghee:6 onion:8 tomato:12|@katori|panchmel dal,panchratna dal,mix dal,panchkuti dal|Panchmel dal|veg
## chicken, mutton, fish
Chicken Varuval (Dry Roast)|150|chicken:165 onion:30 oil:10|@meat|chicken varuval,chicken roast dry,chicken dry fry,kozhi varuval,chicken roast||non_veg
Chicken Liver Fry|120|liver:140 onion:30 oil:9|@meat2|chicken liver fry,chicken liver masala,liver fry,liver masala,kaleji,chicken kaleji||non_veg
Chicken Gizzard Fry|120|gizzard:150 onion:30 oil:9|@meat2|chicken gizzard fry,gizzard fry,kandanakaya vepudu,chicken pota,gizzard masala,pota fry||non_veg
Mutton Liver Fry|120|muttonliver:145 onion:30 oil:9|@meat2|mutton liver fry,mutton liver,mutton kaleji,mutton liver masala,eeral fry,liver roast||non_veg
Mutton Soup|250|mutton:45 onion:10 tomato:10 oil:2|bowl:1 bowl (about 250 g):250;cup:1 cup (about 150 g):150|mutton soup,aatu soup,mutton broth||non_veg
Prawn Fry (Masala)|120|prawn:150 onion:15 oil:9 riceflour:4|@meat2|prawn fry,prawns fry,shrimp fry,eral fry,chemmeen fry,eral varuval,prawn roast||non_veg
Squid Fry (Calamari)|120|squid:130 maida:12 oil:11|@meat2|squid fry,calamari,kanava fry,squid roast,koonthal fry,fried calamari||non_veg
Dry Fish Curry (Karuvadu)|150|fish:45 onion:25 tomato:35 tamarind:5 oil:8|@katori|dried fish curry,karuvadu kuzhambu,dry fish curry,sukat,endu chepala pulusu||non_veg
Homestyle Chicken Rice (Plain Rice with Chicken Curry)|350|rice:210 chicken:95 onion:20 tomato:20 oil:7|@combo|chicken rice,chicken curry rice,rice with chicken curry,chicken chawal,chicken curry chawal||non_veg
## noodles and quick meals
Vegetable Maggi|310|noodlecake:70 onion:20 carrot:15 peas:15 capsicum:10 oil:4|bowl:1 bowl, one packet (about 310 g):310;half:1/2 bowl (about 155 g):155|veg maggi,vegetable maggi,masala maggi,maggi with vegetables,veggie maggi||veg
Cheese Maggi|300|noodlecake:70 cheese:22 butter:4|bowl:1 bowl, one packet (about 300 g):300;half:1/2 bowl (about 150 g):150|cheese maggi,maggi with cheese,cheesy maggi,cheese noodles||veg
Schezwan Maggi|310|noodlecake:70 schezwan:20 onion:15 capsicum:12 oil:3|bowl:1 bowl, one packet (about 310 g):310;half:1/2 bowl (about 155 g):155|schezwan maggi,spicy maggi||veg
Instant Cup Noodles (Prepared)|330|noodlecake:70|cup:1 cup, 70 g dry (about 330 g):330;half:1/2 cup (about 165 g):165|cup noodles,cup o noodles,cuppa noodles,cup maggi,instant ramen cup||veg
Instant Noodles (Plain, One Packet)|300|noodlecake:70|bowl:1 bowl, one 70 g packet (about 300 g):300;half:1/2 bowl (about 150 g):150|instant noodles,yippee noodles,yippee,top ramen,wai wai noodles||veg
Burrito Bowl (Veg)|400|rice:160 rajma:80 salsa:50 corn:30 cheese:20 cream:15 lettuce:30 oil:6 capsicum:20|bowl:1 bowl (about 400 g):400;half:1/2 bowl (about 200 g):200|burrito bowl,veg burrito bowl,mexican bowl,rajma burrito bowl||veg
Burrito Bowl (Chicken)|420|rice:160 rajma:55 chickencooked:80 salsa:50 corn:20 cheese:18 cream:12 lettuce:30 oil:5|bowl:1 bowl (about 420 g):420;half:1/2 bowl (about 210 g):210|chicken burrito bowl,chicken mexican bowl||non_veg
Potato Wedges|100|rawpotato:140 oil:9 cornflour:4|serving:1 serving (about 120 g):120;large:1 large serving (about 180 g):180|potato wedges,baked wedges,fried potato wedges||veg
Butter Sweet Corn (Cup)|130|corn:125 butter:6|cup:1 cup (about 130 g):130;small:1 small cup (about 90 g):90|butter corn,butter sweet corn,masala corn,sweet corn cup,corn cup,steamed corn butter||veg
Caramel Popcorn|100|murmura:42 sugar:44 butter:14|tub:1 small tub (about 40 g):40;large:1 large tub (about 90 g):90|caramel popcorn,sweet popcorn||veg
Cheese Omelette|130|egg:100 cheese:20 oil:5|omelette:1 omelette, 2 eggs (about 130 g):130;half:1/2 omelette (about 65 g):65|cheese omelette,cheese omlet,cheese omelet||non_veg
## fried snacks (their old rows counted all the oil in the pan: one onion pakora was 389 kcal)
Onion Pakora (Per Piece)|100|besan:32 onion:62 oil:15|piece:1 pakora (about 20 g):20;plate:1 plate, 5 pakoras (about 100 g):100|onion pakora,onion pakoda,onion bhajiya,kanda bhaji,kanda bhajji,vengaya pakoda,pyaz pakora|Masala onion pakora/pakoda|veg
Mirchi Pakora (Green Chilli)|100|besan:30 capsicum:58 potato:10 oil:14|piece:1 pakora (about 35 g):35;two:2 pakoras (about 70 g):70|mirchi pakora,mirchi pakoda,mirchi bhajiya|Masala green chilli pakora/pakoda|veg
Chicken Pakora|100|chicken:85 besan:16 oil:9|piece:1 pakora (about 25 g):25;plate:1 plate, 6 pieces (about 150 g):150|chicken pakora,chicken pakoda,chicken bhajiya,kozhi pakoda|Chicken pakora/pakoda|non_veg
Fish Pakora|100|fish:85 besan:16 oil:10|piece:1 pakora (about 25 g):25;plate:1 plate, 6 pieces (about 150 g):150|fish pakora,fish pakoda,amritsari fish pakora,machli pakora|Fish pakora/pakoda|non_veg
Bread Roll (Potato Stuffed, Fried)|100|bread:42 potato:50 onion:5 oil:14|piece:1 bread roll (about 70 g):70;two:2 bread rolls (about 140 g):140|bread roll,aloo bread roll,potato bread roll|Bread roll|veg
Murukku (Rice)|100|riceflour:58 dryurad:10 sesame:2 oil:27|piece:1 murukku (about 15 g):15;handful:1 handful (about 30 g):30|murukku,rice murukku,muruku,murukulu,jantikalu|Rice murukku|veg
Stuffed Karela (Bharwa Karela)|100|karela:105 onion:40 besan:5 oil:13|piece:1 karela (about 60 g):60;two:2 karela (about 120 g):120|bharwa karela,stuffed karela,stuffed bitter gourd|Stuffed bittergourd (dry) (Bharwa karela),Stuffed bittergourd (wet) (Bharwa karele)|veg
## drinks
Masala Buttermilk (Chaas, Home)|250|curd:75|glass:1 glass (about 250 ml):250;small:1 small glass (about 150 ml):150|buttermilk,plain buttermilk,mattha,majjiga,mor,majjige||veg
Nimbu Pani (Sweet)|250|sugar:16|glass:1 glass (about 250 ml):250;large:1 large glass (about 350 ml):350|nimbu pani,lemon water with sugar,shikanji,lime juice,lemon juice sweet,sweet lime water,limbu sharbat||veg
Ginger Tea (Adrak Chai)|150|milk:75 sugar:6|cup:1 cup (about 150 ml):150;small:1 small cup (about 100 ml):100;large:1 mug (about 250 ml):250|ginger tea,adrak chai,adrak wali chai,elaichi chai,cardamom tea||veg
Dates Milkshake|270|milk:200 dates:40 cashew:5 icecream:15|glass:1 glass (about 270 ml):270;small:1 small glass (about 180 ml):180|dates shake,date shake,khajoor shake,dates milkshake,dates milk||veg
Mosambi Juice (Sweet Lime)|250|sugar:5 orangejuice:245|glass:1 glass (about 250 ml):250;small:1 small glass (about 150 ml):150|mosambi juice,sweet lime juice,mausambi juice,musambi juice||veg
Banana Smoothie|300|banana:120 curd:100 milk:75 honey:7|glass:1 glass (about 300 ml):300;small:1 small glass (about 200 ml):200|banana smoothie,banana oats smoothie,smoothie||veg
Strawberry Smoothie|300|strawberry:120 curd:100 milk:70 honey:10|glass:1 glass (about 300 ml):300;small:1 small glass (about 200 ml):200|strawberry smoothie,berry smoothie||veg
Mango Smoothie|300|mango:130 curd:100 milk:65 honey:7|glass:1 glass (about 300 ml):300;small:1 small glass (about 200 ml):200|mango smoothie||veg
## sweets and snacks
Coconut Ladoo|100|coconut:62 condensed:58|piece:1 ladoo (about 30 g):30;two:2 ladoos (about 60 g):60|coconut ladoo,coconut laddu,nariyal ladoo,nariyal laddu,kobbari laddu||veg
Rava Ladoo|100|rava:36 sugar:33 ghee:13 coconut:14 cashew:4 milk:8|piece:1 ladoo (about 35 g):35;two:2 ladoos (about 70 g):70|rava ladoo,rava laddu,suji ladoo,suji laddu,sooji ladoo,rava urundai||veg
Boondi (Plain, Fried)|100|besan:68 oil:30|handful:1 handful (about 25 g):25;katori:1 katori (about 50 g):50|boondi,kara boondi,khara boondi,salted boondi||veg
"""
ING["orangejuice"] = (45, 0.7, 10.4, 0.2, 0.2)
SETS = {
    "@pasta": "plate:1 plate (about 250 g):250;bowl:1 small bowl (about 150 g):150;large:1 large plate (about 350 g):350",
    "@rice": "plate:1 plate (about 220 g):220;katori:1 katori (about 150 g):150;large:1 large plate (about 320 g):320",
    "@biryani": "plate:1 plate (about 350 g):350;half:1/2 plate (about 200 g):200;katori:1 katori (about 150 g):150",
    "@frice": "plate:1 plate (about 300 g):300;half:1/2 plate (about 150 g):150;katori:1 katori (about 150 g):150",
    "@combo": "plate:1 plate (about 350 g):350;bowl:1 small bowl (about 200 g):200;large:1 large plate (about 450 g):450",
    "@curry": "katori:1 katori (about 150 g):150;bowl:1 bowl (about 250 g):250",
    "@katori": "katori:1 katori (about 150 g):150;small:1 small katori (about 100 g):100;bowl:1 bowl (about 220 g):220",
    "@dry": "katori:1 katori (about 100 g):100;small:1 small serving (about 60 g):60;bowl:1 bowl (about 180 g):180",
    "@meat": "serving:1 serving (about 150 g):150;katori:1 katori (about 100 g):100",
    "@meat2": "serving:1 serving (about 120 g):120;katori:1 katori (about 100 g):100",
}
# Sweets whose old rows were on a dry-sugar basis (88 g sugar per 100 g). name | cal,p,c,f,fb per 100 g | portions | aliases | replaces
DIRECT = """
Singhara Roti|245,3.5,50,3.5,4|piece:1 roti (about 50 g):50;two:2 rotis (about 100 g):100|singhara roti,singhare ki roti,water chestnut roti||veg
Chivda (Poha Mixture)|480,9,55,25,4|handful:1 handful (about 25 g):25;katori:1 katori (about 40 g):40|chivda,poha chivda,chiwda,chevda,poha mixture||veg
Cham Cham|296,8,48,8,0|piece:1 piece (about 50 g):50|cham cham,chum chum,chomchom,dil bahar|Cham Cham,Chum chum,Dil bahar|veg
Rajbhog|292,7,49,7.5,0.3|piece:1 piece (about 60 g):60|rajbhog,raj bhog,rajbogh|Rajbogh|veg
Rasbhari (Sweet)|280,6,49,6.5,0|piece:1 piece (about 60 g):60|rasbhari,ras bhari|Rasbhari|veg
Chocolate Ice Cream|216,3.8,28.2,11,1.2|scoop:1 scoop (about 65 g):65;two:2 scoops (about 130 g):130;cup:1 cup (about 100 g):100|chocolate ice cream,chocolate icecream,choco ice cream|Chocolate ice cream,Chocochip ice cream|veg
Strawberry Ice Cream|192,3.2,27.6,8.4,0.9|scoop:1 scoop (about 65 g):65;two:2 scoops (about 130 g):130;cup:1 cup (about 100 g):100|strawberry ice cream,strawberry icecream|Strawberry ice cream|veg
Mango Ice Cream|195,3.2,27,8.5,0.4|scoop:1 scoop (about 65 g):65;two:2 scoops (about 130 g):130;cup:1 cup (about 100 g):100|mango ice cream,mango icecream|Mango ice cream|veg
Butterscotch Ice Cream|215,3.3,27,10.5,0.2|scoop:1 scoop (about 65 g):65;two:2 scoops (about 130 g):130;cup:1 cup (about 100 g):100|butterscotch ice cream,butterscotch icecream,butter scotch ice cream,caramel ice cream|Caramel ice cream|veg
Nannari Sharbat|42,0,10.5,0,0|glass:1 glass (about 250 ml):250;small:1 small glass (about 150 ml):150|nannari sharbat,nannari sarbath,nannari|Nannari sharbat|veg
Garlic Pickle|250,3,14,20,3|tbsp:1 tbsp (about 15 g):15;tsp:1 tsp (about 5 g):5|garlic pickle,lahsun ka achar,poondu oorugai|Garlic pickle|veg
"""
# Old copies of a dish that contradict the entry the app already recommends (plate of unknown size, or oil counted twice)
DROP = {"lemon rice (pulihora, elumichai sadam, chitranna)", "vegetable biryani/biriyani", "coconut rice", "peas pulao",
        # frying oil counted whole, or a whole pie/jar stored as one serving
        "vegetable samosa", "jackfruit fritters", "potato aigrettes", "cream horns", "cottage cheese pie", "minced meat pie", "apple banana pie", "date and nut pie", "vegetable and cheese pie",
        "peach blueberry preserves", "pear preserves", "starfruit preserves", "lotus stem pickle", "date pickle", "sweet peach pickle", "green tomato pickle", "coconut pickle", "potato pickle",
        "gooseberry pickle", "fermented bamboo shoot pickle (mesu pickle)", "pickled mustard greens", "pickled cabbage", "baked potato soup", "garlic soup", "minced meat pancake (with chicken)", "fruit ice cream",
        "vanilla ice cream with egg", "vanilla ice cream without egg", "choconut ice cream", "coffee ice cream", "pavlova", "whole moth", "murmura (puffed rice)"}


ING.update(bakery_snacks.ING)
ING.update(paris_panini_menu.ING)
ING.update(keema_and_drinks.ING)
for _m in (burgers_and_puris, juices, snacks_starters, social_menu, wedding_regional):
    assert not ING.keys() & _m.ING.keys(), "ingredient name already used"
    ING.update(_m.ING)
ING["water"] = (0, 0, 0, 0, 0)


def portions(spec):
    spec = SETS.get(spec, spec)
    out = []
    for part in spec.split(";"):
        key, label, grams = part.split(":")
        out.append({"key": key, "label": label, "grams": float(grams), "approx": True})
    return out + [{"key": "g100", "label": "100 g", "grams": 100}]


def entry(name, per, ports, aliases, replaces, diet):
    b = ports[0]
    k = b["grams"] / 100
    cal, p, c, f, fb = per
    return {"n": name, "cal": round(cal * k), "p": round(p * k, 1), "c": round(c * k, 1), "f": round(f * k, 1), "fb": round(fb * k, 1),
            "u": b["label"], "cat": "reference", "diet": diet, "per100": {"cal": cal, "p": p, "c": c, "f": f, "fb": fb}, "portions": ports,
            "baseKey": b["key"], "baseGrams": b["grams"], "aliases": [a for a in aliases.split(",") if a], "est": True,
            "replaces": [r for r in replaces.split(",") if r], "recipe": True}


def per_100(name, ingredients, weight=None):
    tot, grams = [0.0] * 5, 0
    for part in ingredients.split():
        k, g = part.split(":")
        grams += float(g)
        for i, v in enumerate(ING[k]):
            tot[i] += v * float(g) / 100
    w = float(weight or grams)
    per = [round(x / w * 100, 1) for x in tot]
    # calories follow from the macros' own ingredient values; the check only catches typing mistakes
    atw = 4 * per[1] + 4 * per[2] + 9 * per[3]
    assert abs(per[0] - atw) <= max(12, 0.13 * per[0]), (name, per, atw)
    return per, w


def menu(m):
    """A restaurant's own menu: weight is the sum of what is in it, names and searches carry the restaurant's name."""
    out = []
    for name, ingredients, spec, aliases, diet in m.rows():
        per, w = per_100(name, ingredients)
        spec = ";".join(f"{k}:{lab.replace('%', str(round(w * float(x))))}:{round(w * float(x), 1)}" for k, lab, x in (q.split(":") for q in spec.split(";")))
        e = entry(f"{m.BRAND} {name}", per, portions(spec), ",".join(f"{m.BRAND.lower()} {a}" for a in aliases), "", diet)
        three = {"bareKey": "three"} if any(x["key"] == "three" for x in e["portions"]) else {}  # sold by the plate of 3, counted by the piece
        out.append({**e, **three, "cat": "chain_qsr", "b": m.BRAND})
    return out


def build():
    out = []
    for line in (DISHES + bakery_snacks.DISHES + keema_and_drinks.DISHES + burgers_and_puris.DISHES + juices.DISHES).strip().splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        name, weight, ingredients, ports, aliases, replaces, diet = line.split("|")
        per, _ = per_100(name, ingredients, weight)
        out.append(entry(name, per, portions(ports), aliases, replaces, diet))
    for line in (DIRECT.strip() + "\n" + keema_and_drinks.DIRECT).splitlines():
        name, per, ports, aliases, replaces, diet = line.split("|")
        out.append(entry(name, [float(x) for x in per.split(",")], portions(ports), aliases, replaces, diet))
    out += menu(paris_panini_menu) + keema_and_drinks.drinks() + keema_and_drinks.milks()
    out += snacks_starters.build(entry, per_100, portions) + social_menu.build(entry, per_100, portions, "--show" in sys.argv)
    out += wedding_regional.build(entry, per_100, portions)
    names = [e["n"].lower() for e in out]
    assert len(names) == len(set(names)), "duplicate dish"
    return out


# searches that went to a neighbouring dish: (row to change, alias to take off, alias to add)
RETARGET = [("Milk (Whole)", None, "regular milk"), ("Milk (Whole)", None, "normal milk"), ("Keema Paratha", "chicken keema paratha", None), ("Keema Paratha", "mutton keema paratha", None),
            ("Bhindi Masala", "bhindi fry", None), ("Arisi Paruppu Sadam", "dal rice", None), ("Mutton Chukka (Sukka)", None, "mutton fry"),
            ("Bulgur (Dry)", "dalia", None), ("Bulgur (Cooked)", "dalia", None)] + juices.ALIASES + snacks_starters.ALIASES + wedding_regional.ALIASES


def main():
    dishes = build()
    if "--show" in sys.argv:
        for e in dishes:
            if "per100" not in e:
                print(f"{e['n']}: {e['cal']} kcal P{e['p']} C{e['c']} F{e['f']} {e['u']}")
                continue
            v = e["per100"]
            print(f"{e['n']}: {v['cal']:.0f}/100g  P{v['p']} C{v['c']} F{v['f']}  -> {e['cal']} kcal {e['u']}")
        return
    base_p, extra_p = D / "offlineFoodDb.json", D / "extraFoods.json"
    base = json.loads(base_p.read_text(encoding="utf-8"))
    extra = json.loads(extra_p.read_text(encoding="utf-8"))
    gone = {e["n"].lower() for e in dishes} | {r.lower() for e in dishes for r in e["replaces"]} | DROP
    keep = lambda x: x["n"].lower().strip() not in gone and not x.get("recipe")
    # dropped names must also stop showing up from the phone's recents and from the server catalogue
    dishes[0]["replaces"] += sorted(DROP)
    for row in extra:
        for name, off, on in RETARGET:
            if row["n"] == name:
                row["aliases"] = [a for a in row.get("aliases", []) if a != off] + ([on] if on and on not in row.get("aliases", []) else [])
    nb, ne = [x for x in base if keep(x)], [x for x in extra if keep(x)]
    base_p.write_text(json.dumps(nb, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    extra_p.write_text(json.dumps(ne + dishes, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(dishes)} recipe dishes; removed {len(base) - len(nb)} base and {len(extra) - len(ne)} extra rows")


if __name__ == "__main__":
    main()
