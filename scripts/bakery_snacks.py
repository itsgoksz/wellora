"""Bakery and snack recipes for add_recipe_dishes.py. Same format: name | cooked weight | ingredient:grams | portions | aliases | replaces | diet"""

ING = {
    "cocoa": (228, 19.6, 57.9, 13.7, 33), "walnut": (654, 15.2, 13.7, 65.2, 6.7), "almond": (579, 21.2, 21.6, 49.9, 12.5),
    "darkchoc": (546, 4.9, 61, 31, 7), "nutella": (539, 6.3, 57.5, 30.9, 3.4), "whipcream": (257, 3.2, 12.5, 22, 0),
    "caramel": (350, 1.5, 50, 16, 0), "biscuit": (480, 6.5, 67, 20.5, 2), "khoa": (410, 17, 25, 27, 0), "candiedfruit": (320, 0.4, 80, 0, 1.5),
    "plantain": (122, 1.3, 31.9, 0.4, 2.3), "poha": (350, 6.6, 77, 1.2, 2), "sausage": (300, 13, 3, 26, 0), "mozzarella": (280, 20, 2.5, 21.5, 0),
    "jackfruit": (95, 1.7, 23, 0.6, 1.5), "tapioca": (160, 1.4, 38, 0.3, 1.8), "eggwhite": (52, 10.9, 0.7, 0.2, 0),
}

SLICE = "slice:1 slice (about 60 g):60;thick:1 thick slice (about 90 g):90;small:1 small slice (about 40 g):40"
PASTRY = "piece:1 pastry (about 90 g):90;half:1/2 pastry (about 45 g):45"
NAMKEEN = "handful:1 handful (about 25 g):25;katori:1 katori (about 40 g):40"
CHIPS = "handful:1 handful (about 25 g):25;bowl:1 bowl (about 50 g):50"

DISHES = f"""
## tea cakes
Carrot Tea Cake|100|maida:28 sugar:24 oil:14 egg:16 carrot:24 walnut:4|{SLICE}|carrot tea cake,carrot loaf cake,carrot walnut cake,carrot loaf,carrot tea time cake,gajar cake||egg
Chocolate Tea Cake|100|maida:25 cocoa:5 sugar:27 butter:16 egg:18 milk:18|{SLICE}|chocolate tea cake,chocolate loaf cake,choco tea cake||egg
Lemon Tea Cake|100|maida:31 sugar:28 butter:17 egg:20 milk:12|{SLICE}|lemon tea cake,lemon loaf cake,lemon loaf||egg
Banana Walnut Cake|100|maida:27 sugar:20 oil:13 egg:12 banana:32 walnut:6|{SLICE}|banana walnut cake,banana tea cake,banana walnut bread,banana walnut loaf,banana loaf cake||egg
Date and Walnut Cake|100|maida:27 sugar:12 dates:26 butter:14 egg:13 milk:14 walnut:7|{SLICE}|date cake,dates cake,date walnut cake,date and walnut cake,dates and walnut cake,date tea cake||egg
Walnut Cake|100|maida:27 sugar:26 butter:17 egg:18 milk:10 walnut:10|{SLICE}|walnut cake,walnut tea cake||egg
Almond Tea Cake|100|maida:22 almond:14 sugar:26 butter:17 egg:20 milk:8|{SLICE}|almond tea cake,badam cake,almond loaf cake||egg
Butter Cake|100|maida:31 sugar:27 butter:22 egg:20 milk:10|{SLICE}|butter cake,ghee cake,pound cake slice,plain butter cake||egg
Coconut Tea Cake|100|maida:26 sugar:26 butter:15 egg:18 milk:12 coconut:14|{SLICE}|coconut tea cake,coconut loaf cake||egg
Fruit Cake (Bakery Style)|100|maida:29 sugar:22 butter:15 egg:16 milk:8 candiedfruit:22|{SLICE}|fruit cake,bakery fruit cake,mixed fruit cake,candied fruit cake,candied fruit loaf||egg
Vanilla Tea Cake (Eggless)|100|maida:33 sugar:25 oil:13 curd:28 milk:14|{SLICE}|vanilla cake,vanilla tea cake,eggless tea cake,vanilla sponge,plain cake,eggless vanilla cake||veg
Mawa Cake|100|maida:27 sugar:26 butter:15 khoa:16 egg:16 milk:10|piece:1 small cake (about 50 g):50;two:2 small cakes (about 100 g):100;slice:1 slice (about 60 g):60|mawa cake,parsi mawa cake,khoya cake||egg
Cake Rusk|100|maida:42 sugar:28 butter:19 egg:22|piece:1 cake rusk (about 25 g):25;two:2 cake rusks (about 50 g):50|cake rusk,cake toast,cake rusks||egg
## pastries and cream cakes
Vanilla Pastry|100|maida:16 sugar:23 oil:6 egg:12 milk:10 whipcream:40|{PASTRY}|vanilla pastry,birthday cake,cream cake,fresh cream cake,vanilla cream cake,white forest,white forest pastry||egg
Butterscotch Pastry|100|maida:16 sugar:20 oil:6 egg:11 milk:8 whipcream:38 caramel:10 cashew:3|{PASTRY}|butterscotch cake,butterscotch pastry,butter scotch cake,butter scotch pastry||egg
Red Velvet Pastry|100|maida:20 sugar:24 oil:9 egg:10 curd:12 whipcream:22 cheese:6 cocoa:1|{PASTRY}|red velvet pastry,red velvet cake,red velvet||egg
Chocolate Truffle Pastry|100|maida:14 cocoa:4 sugar:20 oil:6 egg:12 milk:10 darkchoc:22 cream:22|{PASTRY}|truffle pastry,chocolate truffle pastry,chocolate truffle cake,truffle cake,dutch truffle||egg
Rum Ball (Choco Ball)|100|maida:18 cocoa:7 sugar:26 butter:9 milk:14 biscuit:10 darkchoc:18|piece:1 rum ball (about 45 g):45;two:2 rum balls (about 90 g):90|rum ball,rum balls,choco ball,chocolate ball bakery||veg
Lamington|100|maida:20 sugar:32 butter:8 egg:14 milk:14 cocoa:4 coconut:12|piece:1 lamington (about 60 g):60;two:2 lamingtons (about 120 g):120|lamington,lamingtons||egg
Jam Roll (Cake)|100|maida:26 sugar:22 egg:30 jam:26 oil:3|{SLICE}|jam roll,jam swiss roll,jam cake roll||egg
Chocolate Tart|100|maida:26 butter:16 sugar:8 darkchoc:26 cream:26|piece:1 tart (about 70 g):70;mini:1 mini tart (about 30 g):30|chocolate tart,choco tart,chocolate tarts||veg
Banoffee Pie|100|biscuit:20 butter:8 caramel:24 banana:28 whipcream:22|slice:1 slice (about 120 g):120;small:1 small cup (about 90 g):90|banoffee pie,banoffee,banoffi pie||veg
Bread Pudding (Bakery Slice)|100|bread:26 milk:55 egg:18 sugar:14 butter:3|slice:1 slice (about 100 g):100;small:1 small slice (about 60 g):60|bread pudding,bread pudding slice||egg
Baklava|100|maida:24 butter:16 walnut:16 almond:10 sugar:26 honey:6|piece:1 piece (about 35 g):35;two:2 pieces (about 70 g):70|baklava,baklawa||veg
Churros (Cinnamon Sugar)|100|maida:42 oil:16 sugar:14 butter:4 egg:8|piece:1 churro (about 30 g):30;plate:1 plate, 4 churros (about 120 g):120|churros,churro,cinnamon churros||egg
Scone (Plain)|100|maida:52 butter:13 sugar:9 milk:28 egg:6|piece:1 scone (about 65 g):65;half:1/2 scone (about 33 g):33|scone,scones,plain scone||egg
Madeleine|100|maida:26 butter:25 sugar:25 egg:28|piece:1 madeleine (about 25 g):25;two:2 madeleines (about 50 g):50|madeleine,madeleines,financier,french tea cake||egg
Palmier (French Heart)|100|maida:46 butter:30 sugar:22|piece:1 large heart (about 40 g):40;small:4 little hearts (about 12 g):12|palmier,french heart,french hearts,little hearts,elephant ear pastry||veg
Coconut Macaroon|100|coconut:40 sugar:42 eggwhite:24|piece:1 macaroon (about 20 g):20;three:3 macaroons (about 60 g):60|coconut macaroon,coconut macaroons,macaroon,thoothukudi macaroon,cashew macaroon||egg
French Macaron|100|almond:26 sugar:40 eggwhite:18 butter:13 cream:6|piece:1 macaron (about 18 g):18;three:3 macarons (about 54 g):54|macaron,macarons,french macaron||egg
## buns, puffs and savoury bakes
Mushroom Puff|100|maida:36 butter:22 mushroom:32 onion:16 oil:2|piece:1 puff (about 85 g):85;half:1/2 puff (about 43 g):43|mushroom puff,mushroom puffs,mushroom patty||veg
Khara Bun (Masala Bun)|100|maida:56 butter:8 onion:14 milk:12 sugar:4|piece:1 bun (about 70 g):70;half:1/2 bun (about 35 g):35|khara bun,masala bun,kara bun,onion bun,spicy bun||veg
Sweet Bun|100|maida:58 sugar:12 butter:6 milk:20|piece:1 bun (about 60 g):60;two:2 buns (about 120 g):120|sweet bun,plain bun,bakery bun,milk bun,bun||veg
Coconut Bun (Dil Khush)|100|maida:42 sugar:18 butter:9 coconut:16 candiedfruit:6 milk:14|piece:1 bun (about 90 g):90;half:1/2 bun (about 45 g):45;slice:1 slice (about 60 g):60|coconut bun,dil khush,dilkush,dilkhush,thengai bun,coconut sweet bun,dil kush||veg
Fruit Bun|100|maida:52 sugar:12 butter:6 candiedfruit:14 milk:18|piece:1 bun (about 70 g):70;two:2 buns (about 140 g):140|fruit bun,tutti frutti bun,raisin bun||veg
Jam Bun|100|maida:46 sugar:8 butter:5 milk:16 jam:24|piece:1 bun (about 80 g):80;half:1/2 bun (about 40 g):40|jam bun,jam buns,bun jam||veg
Bun Butter Jam|100|pav:62 butter:13 jam:25|piece:1 bun (about 100 g):100;half:1/2 bun (about 50 g):50|bun butter jam,butter jam bun,bun maska jam,bbj||veg
Pizza Bun (Veg)|100|maida:42 mozzarella:14 tomatosauce:16 capsicum:10 onion:10 oil:4 milk:10|piece:1 bun (about 100 g):100;half:1/2 bun (about 50 g):50|pizza bun,veg pizza bun,bakery pizza,mini pizza bakery||veg
Milk Bread|100|maida:58 milk:28 sugar:7 butter:4|slice:1 slice (about 30 g):30;two:2 slices (about 60 g):60|milk bread,sweet bread,japanese milk bread||veg
Sausage Roll|100|maida:30 butter:18 sausage:42|piece:1 roll (about 90 g):90;half:1/2 roll (about 45 g):45|sausage roll,chicken sausage roll,sausage puff||non_veg
Quiche (Vegetable)|100|maida:18 butter:11 egg:24 cream:16 milk:14 cheese:9 spinach:14 mushroom:8|slice:1 slice (about 120 g):120;mini:1 mini quiche (about 50 g):50|quiche,veg quiche,spinach quiche,mushroom quiche||egg
## crepes and paninis
Nutella Crepe|100|maida:16 milk:34 butter:5 sugar:3 nutella:30 egg:14|piece:1 crepe (about 130 g):130;half:1/2 crepe (about 65 g):65|nutella crepe,nutella crepes,chocolate crepe,nutella pancake crepe||egg
Plain Crepe|100|maida:24 milk:55 butter:6 sugar:3 egg:22|piece:1 crepe (about 60 g):60;two:2 crepes (about 120 g):120|crepe,crepes,french crepe,plain crepe||egg
Vegetable Panini|200|paninibread:90 mozzarella:35 capsicum:25 onion:15 tomato:25 mayo:12|sandwich:1 panini (about 200 g):200;half:1/2 panini (about 100 g):100|panini,veg panini,vegetable panini,cheese panini,panini sandwich,mozzarella panini||veg
Chicken Panini|215|paninibread:90 chickencooked:60 mozzarella:25 onion:15 lettuce:10 mayo:15|sandwich:1 panini (about 215 g):215;half:1/2 panini (about 108 g):108|chicken panini,grilled chicken panini,chicken cheese panini||non_veg
Paneer Panini|215|paninibread:90 paneer:65 mozzarella:15 capsicum:20 onion:12 mayo:13|sandwich:1 panini (about 215 g):215;half:1/2 panini (about 108 g):108|paneer panini,cottage cheese panini||veg
## biscuits
Jeera Biscuit|100|maida:58 butter:27 sugar:10 milk:12|piece:1 biscuit (about 10 g):10;three:3 biscuits (about 30 g):30|jeera biscuit,jeera biscuits,cumin biscuit,salt biscuit bakery,khara biscuit,kara biscuit||veg
Atta Biscuit (Bakery)|100|atta:55 butter:24 sugar:22 milk:8|piece:1 biscuit (about 15 g):15;three:3 biscuits (about 45 g):45|atta biscuit,atta biscuits,wheat biscuit,atta cookies||veg
Cream Biscuit (Bourbon Type)|100|biscuit:100|piece:1 biscuit (about 10 g):10;three:3 biscuits (about 30 g):30|cream biscuit,bourbon biscuit,bourbon,cream biscuits,jim jam||veg
Salted Cracker (Monaco Type)|100|maida:72 oil:21 sugar:4|piece:1 biscuit (about 4 g):4;five:5 biscuits (about 20 g):20|monaco,monaco biscuit,salted biscuit,salt cracker,krackjack||veg
## fried and packet snacks
Thattai|100|riceflour:62 dryurad:7 peanut:5 oil:26|piece:1 thattai (about 12 g):12;three:3 thattai (about 36 g):36|thattai,thattu vadai,chekkalu,chekodi,thatai||veg
Nippattu|100|riceflour:42 maida:14 peanut:14 oil:24 sesame:3|piece:1 nippattu (about 15 g):15;three:3 nippattu (about 45 g):45|nippattu,nippat,nipattu||veg
Kara Sev|100|besan:64 riceflour:9 oil:28|{NAMKEEN}|kara sev,kara sevu,sev,gathiya,ghatiya,sevu,besan sev,omapodi,oma podi,ompodi||veg
Ribbon Pakoda|100|riceflour:47 besan:25 oil:27|{NAMKEEN}|ribbon pakoda,ribbon pakora,ribbon murukku,ola pakoda,nada thenkuzhal||veg
Shakarpara|100|maida:53 sugar:23 ghee:9 oil:14|{NAMKEEN}|shakarpara,shankarpali,shakkar para,shankarpara,sweet diamond cuts,tukdi||veg
Moong Dal (Fried Namkeen)|100|drymoong:78 oil:21|{NAMKEEN}|moong dal namkeen,fried moong dal,moong dal snack,salted moong dal||veg
Aval Mixture (Kerala / Tamil)|100|poha:46 peanut:14 drychana:10 oil:28|{NAMKEEN}|aval mixture,avil mixture,kerala mixture||veg
Congress Kadlekai (Masala Peanuts)|100|peanut:93 oil:6|{NAMKEEN}|congress peanuts,congress kadlekai,congress kadalekayi,spicy split peanuts||veg
Chana Jor Garam|100|drychana:80 oil:12 onion:10|{NAMKEEN}|chana jor garam,chana jor,flattened chana||veg
Tapioca Chips|100|tapioca:170 oil:27|{CHIPS}|tapioca chips,kappa chips,maravalli chips,maravalli kizhangu chips,cassava chips||veg
Jackfruit Chips|100|jackfruit:230 oil:33|{CHIPS}|jackfruit chips,chakka chips,chakka upperi||veg
Beetroot Chips (Fried)|100|beetroot:420 oil:35|{CHIPS}|beetroot chips,beet chips||veg
Ragi Chips|100|ragi:42 riceflour:30 oil:26|{CHIPS}|ragi chips,ragi sticks,ragi ribbon,ragi murukku,ragi pakoda chips||veg
Soya Chips|100|soyachunks:18 riceflour:42 cornflour:14 oil:25|{CHIPS}|soya chips,soya sticks,soy chips||veg
Peanut Pakoda|100|peanut:50 besan:28 riceflour:6 oil:15|{NAMKEEN}|peanut pakoda,peanut pakora,masala kadalai,verkadalai pakoda||veg
Banana Bajji (Raw Banana)|100|besan:26 plantain:56 riceflour:4 oil:12|piece:1 bajji (about 30 g):30;plate:1 plate, 4 bajjis (about 120 g):120|banana bajji,vazhakkai bajji,raw banana bajji,balekai bajji,aratikaya bajji,bajji||veg
Egg Bajji|100|egg:62 besan:22 riceflour:4 oil:10|piece:1 half-egg bajji (about 45 g):45;two:2 pieces, one egg (about 90 g):90|egg bajji,egg bonda,egg pakora,mutta bajji,anda pakora||egg
Potato Smileys (Fried)|100|potato:76 cornflour:12 oil:13|piece:1 smiley (about 18 g):18;plate:1 plate, 6 smileys (about 108 g):108|smileys,potato smileys,mccain smiles,potato smiles,smiley fries||veg
Sukhiyan (Moong Jaggery Balls)|100|drymoong:22 jaggery:22 coconut:8 maida:14 oil:9|piece:1 sukhiyan (about 45 g):45;two:2 sukhiyan (about 90 g):90|sukhiyan,sugiyan,suzhiyan,suyyam,susiyam||veg
Muthiya (Steamed, Tempered)|100|besan:18 atta:22 methi:22 lauki:20 oil:7 sesame:1|piece:1 piece (about 20 g):20;plate:1 plate, 6 pieces (about 120 g):120|muthiya,muthia,methi muthiya,dudhi muthiya||veg
Til Chikki|100|sesame:50 jaggery:50|piece:1 piece (about 20 g):20;two:2 pieces (about 40 g):40|til chikki,sesame chikki,ellu mittai,til papdi||veg
Dates Energy Balls|100|dates:58 almond:18 cashew:12 oats:10|piece:1 ball (about 20 g):20;two:2 balls (about 40 g):40|energy balls,dates ladoo,dry fruit ladoo,date balls,khajur ladoo,energy bites,dates balls||veg
Adhirasam|100|riceflour:46 jaggery:38 oil:15|piece:1 adhirasam (about 40 g):40;two:2 adhirasam (about 80 g):80|adhirasam,athirasam,ariselu,arisa pitha,anarsa,kajjaya||veg
Badusha (Balushahi)|100|maida:42 ghee:14 oil:7 sugar:36 curd:6|piece:1 badusha (about 45 g):45;two:2 badusha (about 90 g):90|badusha,badushah,balushahi||veg
Churmuri|100|murmura:32 onion:28 tomato:20 carrot:12 peanut:7 oil:6|plate:1 plate (about 100 g):100;small:1 small cone (about 60 g):60|churmuri,masala mandakki,masala pori,masala puffed rice||veg
Masala Puri (Bangalore Style)|300|maida:28 oil:13 chickpea:85 potato:30 onion:20 carrot:12 sev:10 tamarind:4 jaggery:4|plate:1 plate (about 300 g):300;half:1/2 plate (about 150 g):150|masala puri,masala poori,masal puri,masala puri chaat||veg
"""
ING["paninibread"] = (265, 9, 49, 3.5, 3)
