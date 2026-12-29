"""
The long tail of old rows whose unit was just "serving" (size unknown). Imported by build_reference_foods.py.

Three outcomes for every such row, in this order:
  1. a reference entry below replaces it (per-100 g values + real portion weights),
  2. a RULE relabels it to the unit its number actually describes (1 tsp, 1 oz, 1 slice...) if the calories fit
     that unit, otherwise the row is dropped,
  3. anything left is dropped (obscure raw produce, fish and game with contradictory numbers).
"""
import re

def parse_portions(spec):
    out = []
    for part in spec.split(";"):
        part = part.strip()
        if not part:
            continue
        key, label, grams = [x.strip() for x in part.split(":")]
        approx = grams.endswith("~")
        out.append({"key": key, "label": label, "grams": float(grams.rstrip("~")), **({"approx": True} if approx else {})})
    return out

# name | cal,p,c,f,fb | portions "key:label:grams[~];..." | count key | aliases | replaces (existing row names) | flags
REFS = """
Brown Rice (Cooked)|112,2.3,23.5,0.8,1.8|cup:1 cup (195 g):195;katori:1 katori (about 150 g):150~|katori|brown rice,cooked brown rice,boiled brown rice|brown rice cooked|
Barley (Cooked)|123,2.3,28.2,0.4,3.8|cup:1 cup (157 g):157|cup|cooked barley,boiled barley,barley|barley cooked|
Bulgur (Cooked)|83,3.1,18.6,0.2,4.5|cup:1 cup (182 g):182|cup|cooked bulgur,bulgur wheat,dalia cooked|bulgur cooked|
Buckwheat (Cooked)|92,3.4,19.9,0.6,2.7|cup:1 cup (168 g):168|cup|cooked buckwheat,kuttu cooked|buckwheat cooked|
Quinoa (Cooked)|120,4.4,21.3,1.9,2.8|cup:1 cup (185 g):185;katori:1 katori (about 150 g):150~|katori|quinoa,cooked quinoa|quinoa cooked|
Quinoa (Dry)|368,14.1,64.2,6.1,7|cup:1 cup dry (170 g):170;tbsp:1 tbsp (11 g):11~|cup|dry quinoa,raw quinoa|quinoa dry|
Couscous (Cooked)|112,3.8,23.2,0.2,1.4|cup:1 cup (157 g):157|cup|couscous,cooked couscous|couscous cooked|
Millet (Cooked)|119,3.5,23.7,1,1.3|cup:1 cup (174 g):174|cup|cooked millet,bajra cooked,jowar cooked|millet cooked|
Wild Rice (Cooked)|101,4,21.3,0.3,1.8|cup:1 cup (164 g):164|cup|wild rice,cooked wild rice|wild rice cooked|
Amaranth (Cooked)|102,3.8,18.7,1.6,2.1|cup:1 cup (246 g):246|cup|cooked amaranth,rajgira cooked|amaranth cooked|
Cornmeal (Dry)|362,8.1,76.9,3.6,7.3|cup:1 cup (122 g):122;tbsp:1 tbsp (8 g):8~|cup|cornmeal,corn meal,makki atta|cornmeal yellow,cornmeal white,cornmeal whole grain|
Cornstarch|381,0.3,91.3,0.1,0.9|tbsp:1 tbsp (8 g):8;tsp:1 tsp (2.7 g):2.7~|tbsp|corn flour starch,corn starch,cornflour|cornstarch|
Rice Flour|366,6,80,1.4,2.4|cup:1 cup (158 g):158;tbsp:1 tbsp (10 g):10~|cup|rice flour,chawal atta|rice flour white,rice flour brown|
Besan (Chickpea Flour)|387,22.4,57.8,6.7,10.8|cup:1 cup (92 g):92;tbsp:1 tbsp (7.7 g):7.7~|cup|besan,gram flour,chickpea flour|chickpea flour|
Semolina (Sooji / Rava)|360,12.7,72.8,1.1,3.9|cup:1 cup (167 g):167;tbsp:1 tbsp (10 g):10~|cup|sooji,rava,suji,semolina|semolina|
Sabudana (Dry Tapioca Pearls)|358,0.2,88.7,0,0.9|cup:1 cup dry (152 g):152;tbsp:1 tbsp (9.5 g):9.5~|cup|sabudana,sago,tapioca pearls|tapioca pearls|
Black Beans (Boiled)|132,8.9,23.7,0.5,8.7|cup:1 cup (172 g):172;katori:1 katori (about 150 g):150~|katori|boiled black beans,cooked black beans|black beans cooked,black turtle beans cooked|
Adzuki Beans (Boiled)|128,7.5,25,0.1,7.3|cup:1 cup (230 g):230|cup|adzuki beans,red bean boiled|adzuki beans cooked|
Black-Eyed Peas (Boiled)|116,7.7,20.8,0.5,5|cup:1 cup (171 g):171;katori:1 katori (about 150 g):150~|katori|lobia,lobia boiled,black eyed peas,cowpeas boiled|black eyed cowpeas cooked,cowpeas cooked,catjang cowpeas cooked|
Navy Beans (Boiled)|140,8.2,26.1,0.6,10.5|cup:1 cup (182 g):182|cup|navy beans,boiled navy beans|navy beans cooked|
Pinto Beans (Boiled)|143,9,26.2,0.7,9|cup:1 cup (171 g):171|cup|pinto beans,boiled pinto beans|pinto beans cooked|
White Beans (Boiled)|139,9.7,25.1,0.3,6.3|cup:1 cup (179 g):179|cup|white beans,cannellini beans,boiled white beans|white beans cooked|
Lima Beans (Boiled)|115,7.8,20.9,0.4,5.4|cup:1 cup (188 g):188|cup|lima beans,boiled lima beans|lima beans cooked,baby lima beans cooked|
Split Peas (Boiled)|118,8.3,21.1,0.4,8.3|cup:1 cup (196 g):196;katori:1 katori (about 150 g):150~|katori|boiled split peas,split peas|split peas cooked|
Toor / Pigeon Peas (Boiled)|121,6.8,23.7,0.4,6.7|cup:1 cup (168 g):168;katori:1 katori (about 150 g):150~|katori|pigeon peas,boiled pigeon peas,toor whole boiled|pigeon peas cooked|
Edamame (Boiled)|121,11.9,8.9,5.2,5.2|cup:1 cup shelled (155 g):155|cup|edamame,boiled edamame|edamame cooked,green soybean cooked|
Soybeans (Boiled)|173,16.6,9.9,9,6|cup:1 cup (172 g):172|cup|boiled soybeans,soya beans,soybean cooked|soybean cooked|
Green Peas (Boiled)|84,5.4,15.6,0.2,5.5|cup:1 cup (160 g):160|cup|boiled peas,boiled green peas,peas cooked|peas cooked|
Tempeh|192,20.3,7.6,10.8,0|serving:1 serving, 3 oz (85 g):85|serving|tempeh|tempeh,tempeh cooked|
Natto|211,17.7,14.4,11,5.4|cup:1 cup (175 g):175;serving:1 pack (about 45 g):45~|serving|natto|natto|
Miso|199,11.7,26.5,6,5.4|tbsp:1 tbsp (17 g):17|tbsp|miso,miso paste|miso|
Falafel|333,13.3,31.8,17.8,4.9|piece:1 patty (17 g):17|piece|falafel|falafel|
Hummus|166,7.9,14.3,9.6,6|tbsp:1 tbsp (15 g):15;cup:1 cup (246 g):246|tbsp|hummus,humus|hummus|
Brussels Sprouts (Raw)|43,3.4,9,0.3,3.8|cup:1 cup (88 g):88|cup|brussels sprouts,brussel sprouts|brussels sprouts raw|
Brussels Sprouts (Boiled)|36,2.6,7.1,0.5,2.6|cup:1 cup (156 g):156|cup|boiled brussels sprouts,cooked brussels sprouts|brussels sprouts cooked|
Asparagus (Raw)|20,2.2,3.9,0.1,2.1|piece:1 spear (about 16 g):16~;cup:1 cup (134 g):134|piece|asparagus,raw asparagus|asparagus raw|
Asparagus (Boiled)|22,2.4,4.1,0.2,2|piece:1 spear (about 20 g):20~;cup:1 cup (180 g):180|piece|boiled asparagus,cooked asparagus|asparagus cooked|
Beetroot (Boiled)|44,1.7,10,0.2,2|whole:1 beet (about 50 g):50~;cup:1 cup slices (170 g):170|whole|boiled beetroot,boiled beet,cooked beetroot|beets cooked|
Cabbage (Boiled)|23,1.3,5.5,0.1,1.9|cup:1 cup shredded (150 g):150|cup|boiled cabbage,cooked cabbage|cabbage cooked|
Red Cabbage (Raw)|31,1.4,7.4,0.2,2.1|cup:1 cup shredded (89 g):89|cup|red cabbage,purple cabbage|red cabbage raw|
Chinese Cabbage / Bok Choy (Raw)|13,1.5,2.2,0.2,1|cup:1 cup shredded (70 g):70|cup|bok choy,pak choi,chinese cabbage,napa cabbage|chinese cabbage pak choi raw,chinese cabbage pe tsai raw|
Kale (Raw)|35,2.9,4.4,1.5,4.1|cup:1 cup chopped (21 g):21|cup|kale|kale raw,scots kale raw|
Kale (Boiled)|28,1.9,5.6,0.4,2|cup:1 cup chopped (130 g):130|cup|boiled kale,cooked kale|kale cooked,scots kale cooked|
Collard Greens (Boiled)|33,2.7,5.4,0.7,4|cup:1 cup chopped (190 g):190|cup|collard greens,collards|collard cooked|
Swiss Chard (Raw)|19,1.8,3.7,0.2,1.6|cup:1 cup (36 g):36|cup|swiss chard,chard|swiss chard raw|
Mustard Greens / Sarson (Raw)|27,2.9,4.7,0.4,3.2|cup:1 cup chopped (56 g):56|cup|mustard greens,sarson,sarson ka saag raw|mustard greens raw|
Carrots (Boiled)|35,0.8,8.2,0.2,3|cup:1 cup slices (156 g):156|cup|boiled carrots,cooked carrots|carrots cooked|
Brinjal (Boiled)|35,0.8,8.7,0.2,2.5|cup:1 cup cubes (99 g):99|cup|boiled eggplant,boiled brinjal,cooked eggplant|eggplant cooked|
Okra (Boiled)|22,1.9,4.5,0.2,2.5|cup:1 cup slices (160 g):160|cup|boiled okra,boiled bhindi|okra cooked|
Zucchini (Boiled)|15,1.1,2.7,0.4,1|cup:1 cup slices (180 g):180|cup|boiled zucchini,cooked zucchini|zucchini cooked|
Pumpkin (Boiled)|20,0.7,4.9,0.1,0.5|cup:1 cup cubes (245 g):245|cup|boiled pumpkin,cooked pumpkin|pumpkin cooked|
Butternut Squash (Raw)|45,1,11.7,0.1,2|cup:1 cup cubes (140 g):140|cup|butternut squash|butternut squash raw|
Butternut Squash (Cooked)|40,0.9,10.5,0.1,3.2|cup:1 cup cubes (205 g):205|cup|cooked butternut squash,roasted butternut squash|butternut squash cooked|
Acorn Squash (Cooked)|56,1.1,14.6,0.1,4.5|cup:1 cup cubes (205 g):205|cup|acorn squash|acorn squash cooked|
Spaghetti Squash (Cooked)|31,0.6,6.9,0.6,1.5|cup:1 cup (155 g):155|cup|spaghetti squash|spaghetti squash cooked|
Mushrooms (Boiled)|28,2.2,5.3,0.5,2.2|cup:1 cup pieces (156 g):156|cup|boiled mushrooms,cooked mushrooms,sauteed mushrooms|mushrooms cooked|
Shiitake Mushrooms (Cooked)|56,1.6,14.4,0.2,2.5|cup:1 cup pieces (145 g):145|cup|shiitake,shiitake mushrooms|shiitake mushrooms cooked,shiitake mushrooms raw|
Spring Onion (Scallions)|32,1.8,7.3,0.2,2.6|cup:1 cup chopped (100 g):100;tbsp:1 tbsp chopped (6 g):6~|cup|spring onion,spring onions,scallions,green onion|spring onion scallions|
Leeks (Raw)|61,1.5,14.2,0.3,1.8|whole:1 leek (89 g):89|whole|leek,leeks|leeks raw|
Potato (Baked)|93,2.5,21.1,0.1,2.2|whole:1 medium potato (173 g):173|whole|baked potato|baked potato,potato cooked,red potato baked,russet potato baked|
Mashed Potatoes|113,2,16.8,4.2,1.5|cup:1 cup (210 g):210|cup|mashed potato,mashed potatoes|mashed potatoes,mashed potato with milk and butter|
Sweet Potato (Baked)|90,2,20.7,0.2,3.3|whole:1 medium (114 g):114|whole|baked sweet potato|sweet potato baked|
Potato Chips|536,7,53,35,4.8|serving:1 oz (28 g):28;pack:1 small bag (about 42 g):42~|serving|potato chips,chips plain|potato chips,potato chips barbecue,potato chips cheese|
Popcorn (Air-Popped)|387,12.9,77.8,4.5,14.5|cup:1 cup popped (8 g):8|cup|popcorn,air popped popcorn,plain popcorn|popcorn air popped,popcorn oil popped|
Yam / Suran (Boiled)|116,1.5,27.5,0.1,3.9|cup:1 cup cubes (136 g):136|cup|boiled yam,suran,elephant foot yam|yam cooked|
Plantain (Raw)|122,1.3,31.9,0.4,2.3|whole:1 medium (about 179 g):179|whole|raw banana,plantain,kaccha kela|plantain raw|
Plantain (Boiled)|116,0.8,31,0.2,2.3|cup:1 cup slices (154 g):154|cup|boiled plantain|plantain cooked|
Romaine Lettuce|17,1.2,3.3,0.3,2.1|cup:1 cup shredded (47 g):47|cup|romaine,romaine lettuce,green lettuce,lettuce leaves|romaine lettuce,green lettuce,red lettuce|
Jicama|38,0.7,8.8,0.1,4.9|cup:1 cup sliced (130 g):130|cup|jicama,mexican turnip,yam bean|yam bean jicama|
Turnip (Raw)|28,0.9,6.4,0.1,1.8|cup:1 cup cubes (130 g):130|cup|turnip,shalgam|turnips raw|
Parsnip (Raw)|75,1.2,18,0.3,4.9|cup:1 cup slices (133 g):133|cup|parsnip|parsnips raw|
Kohlrabi (Raw)|27,1.7,6.2,0.1,3.6|cup:1 cup (135 g):135|cup|kohlrabi,knol khol|kohlrabi raw|
Fennel Bulb (Raw)|31,1.2,7.3,0.2,3.1|cup:1 cup sliced (87 g):87|cup|fennel bulb|fennel|
Watercress|11,2.3,1.3,0.1,0.5|cup:1 cup chopped (34 g):34|cup|watercress|watercress|
Arugula|25,2.6,3.7,0.7,1.6|cup:1 cup (20 g):20|cup|arugula,rocket,rocket leaves|arugula|
Chayote (Raw)|19,0.8,4.5,0.1,1.7|cup:1 cup cubes (132 g):132|cup|chayote,chow chow vegetable|chayote raw|
Drumstick Pods (Raw)|37,2.1,8.5,0.2,3.2|piece:1 pod (about 50 g):50~|piece|drumstick,drumsticks vegetable,moringa pods,murungakkai|drumstick pods raw|
Bamboo Shoots (Raw)|27,2.6,5.2,0.3,2.2|cup:1 cup slices (151 g):151|cup|bamboo shoots|bamboo shoots raw|
Mung Bean Sprouts (Raw)|30,3,5.9,0.2,1.8|cup:1 cup (104 g):104;katori:1 katori (100 g):100~|katori|sprouts,bean sprouts,moong sprouts,mung sprouts,green gram sprouts,sprouted moong,sprouted moong dal,matki sprouts|mung bean sprouts raw|
Jalapeno Pepper|29,0.9,6.5,0.4,2.8|piece:1 pepper (14 g):14|piece|jalapeno,jalapenos,jalapeno peppers|jalapeno pepper|
Green Chilli|40,2,9.5,0.2,1.5|piece:1 chilli (about 6 g):6~|piece|hari mirch|green chili pepper,serrano pepper|
Apricot (Raw)|48,1.4,11.1,0.4,2|whole:1 apricot (35 g):35|whole|apricots,apricot raw|apricot|
Asian Pear|42,0.5,10.7,0.2,3.6|whole:1 medium (275 g):275|whole|asian pear,nashi pear|asian pear|
Blackberries|43,1.4,9.6,0.5,5.3|cup:1 cup (144 g):144|cup|blackberry,blackberries|blackberries raw|
Cranberries (Fresh)|46,0.4,12.2,0.1,4.6|cup:1 cup (100 g):100|cup|cranberries,fresh cranberries|cranberries|
Clementine|47,0.9,12,0.2,1.7|whole:1 clementine (74 g):74|whole|clementine,clementines|clementine|
Mandarin / Tangerine|53,0.8,13.3,0.3,1.8|whole:1 medium (88 g):88|whole|tangerine,mandarin,mandarin orange,kinnow|tangerine|
Grapefruit|42,0.8,10.7,0.1,1.6|half:1/2 grapefruit (123 g):123|half|grapefruit,white grapefruit|grapefruit,white grapefruit|
Honeydew Melon|36,0.5,9.1,0.1,0.8|cup:1 cup diced (170 g):170|cup|honeydew,honeydew melon|honeydew melon,melon balls|
Nectarine|44,1.1,10.6,0.3,1.7|whole:1 medium (142 g):142|whole|nectarine|nectarine|
Persimmon|70,0.6,18.6,0.2,3.6|whole:1 medium (168 g):168|whole|persimmon,japanese persimmon|japanese persimmon,persimmon|
Pomelo|38,0.8,9.6,0,1|cup:1 cup sections (190 g):190|cup|pomelo,pummelo|pummelo|
Passion Fruit|97,2.2,23.4,0.7,10.4|piece:1 fruit (18 g):18|piece|passion fruit|passion fruit|
Custard Apple (Sitaphal)|94,2.1,23.6,0.3,4.4||g100|sitaphal,custard apple,sugar apple|sugar apple|est
Prunes (Dried)|240,2.2,63.9,0.4,7.1|piece:1 prune (9.5 g):9.5|piece|prunes,prune|prunes|
Dried Apricots|241,3.4,62.6,0.5,7.3|piece:1 dried apricot (8 g):8~|piece|dried apricots,apricot dried|apricot dried|
Orange Juice|45,0.7,10.4,0.2,0.2|glass:1 glass, 250 ml (258 g):258;cup:1 cup (248 g):248|glass|orange juice,fresh orange juice,mosambi juice|orange juice|
Apple Juice|46,0.1,11.4,0.1,0.2|glass:1 glass, 250 ml (258 g):258;cup:1 cup (248 g):248|glass|apple juice|apple juice|
Grape Juice|60,0.4,14.8,0.1,0.2|glass:1 glass, 250 ml (258 g):258|glass|grape juice|grape juice|
Pineapple Juice|53,0.4,13,0.1,0.2|glass:1 glass, 250 ml (258 g):258|glass|pineapple juice|pineapple juice|
Tomato Juice|17,0.8,4.2,0.1,0.4|glass:1 glass, 250 ml (258 g):258|glass|tomato juice|tomato juice|
Carrot Juice|40,0.9,9.3,0.2,0.8|glass:1 glass, 250 ml (258 g):258|glass|carrot juice|carrot juice|
Pomegranate Juice|54,0.2,13.1,0.3,0.1|glass:1 glass, 250 ml (258 g):258|glass|pomegranate juice|pomegranate juice|
Lemon Juice|22,0.4,6.9,0.2,0.3|tbsp:1 tbsp (15 g):15|tbsp|lemon juice,nimbu juice|lemon juice|
Lime Juice|25,0.4,8.4,0.1,0.4|tbsp:1 tbsp (15 g):15|tbsp|lime juice|lime juice|
Cheddar Cheese|403,24.9,1.3,33.1,0|slice:1 slice (28 g):28;cup:1 cup shredded (113 g):113|slice|cheddar,cheddar cheese,cheese slice|cheddar cheese|
Mozzarella Cheese|300,22.2,2.2,22.4,0|slice:1 oz (28 g):28|slice|mozzarella,mozzarella cheese|mozzarella cheese,mozzarella cheese fat free|
Swiss Cheese|380,26.9,5.4,27.8,0|slice:1 slice (28 g):28|slice|swiss cheese|swiss cheese|
Parmesan Cheese|431,38.5,4.1,28.6,0|tbsp:1 tbsp grated (5 g):5|tbsp|parmesan,parmesan cheese,grated parmesan|parmesan cheese,parmesan cheese grated|
Feta Cheese|264,14.2,4.1,21.3,0|slice:1 oz (28 g):28|slice|feta,feta cheese|feta cheese|
Goat Cheese (Soft)|264,18.5,0.1,21.1,0|slice:1 oz (28 g):28|slice|goat cheese,chevre|goat cheese,goat cheese soft,goat cheese hard|
Blue Cheese|353,21.4,2.3,28.7,0|slice:1 oz (28 g):28|slice|blue cheese,roquefort|blue cheese,roquefort cheese|
Provolone Cheese|351,25.6,2.1,26.6,0|slice:1 slice (28 g):28|slice|provolone|provolone cheese|
Gouda Cheese|356,25,2.2,27.4,0|slice:1 oz (28 g):28|slice|gouda|gouda cheese|
Brie Cheese|334,20.8,0.5,27.7,0|slice:1 oz (28 g):28|slice|brie|brie cheese|
Cream Cheese|342,6,4.1,34.2,0|tbsp:1 tbsp (14.5 g):14.5|tbsp|cream cheese|cream cheese|
Cottage Cheese|98,11.1,3.4,4.3,0|cup:1 cup (225 g):225;katori:1 katori (about 150 g):150~|katori|cottage cheese|cottage cheese creamed,cottage cheese low fat|
Ricotta Cheese|174,11.3,3,13,0|cup:1 cup (246 g):246;tbsp:1 tbsp (15 g):15~|cup|ricotta,ricotta cheese|ricotta cheese|
Cheese Slice (Processed)|371,22.1,4.5,27.3,0|slice:1 slice (about 20 g):20~|slice|processed cheese,cheese slice processed,american cheese,amul cheese slice|american cheese,american cheese spread|
Greek Yogurt (Plain, Whole Milk)|97,9,3.9,5,0|cup:1 cup (245 g):245;katori:1 katori (about 150 g):150~|katori|greek yogurt,greek yoghurt|greek yogurt|
Greek Yogurt (Nonfat)|59,10.2,3.6,0.4,0|cup:1 cup (245 g):245|cup|nonfat greek yogurt,low fat greek yogurt|
Fruit Yogurt (Low Fat)|102,4.4,19,1.4,0|cup:1 cup (245 g):245|cup|fruit yogurt,flavoured yogurt|fruit yogurt,yogurt parfait|
Soy Milk|54,3.3,6.3,1.8,0.6|glass:1 glass, 250 ml (258 g):258;cup:1 cup (243 g):243|glass|soy milk,soya milk,soymilk|soymilk,soymilk low fat,soymilk nonfat,vanilla soymilk|
Rice Milk|47,0.3,9.2,1,0.3|glass:1 glass, 250 ml (258 g):258|glass|rice milk|rice drink|
Almond Milk (Unsweetened)|15,0.6,0.6,1.2,0.2|glass:1 glass, 250 ml (258 g):258|glass|almond milk||est
Scrambled Eggs|149,10,1.6,11,0|egg:1 large egg's worth (61 g):61;cup:1 cup (220 g):220|egg|scrambled eggs,scrambled egg,egg bhurji plain|scrambled eggs,scrambled eggs mcdonalds|
Fried Egg|196,13.6,0.8,15,0|egg:1 large egg (46 g):46|egg|fried egg,sunny side up,egg fry,half fry|egg fried|
Omelette (Plain)|154,10.6,0.6,11.8,0|egg:1 large-egg omelette (61 g):61|egg|omelette,omelet,plain omelette|omelet|
Egg White|52,10.9,0.7,0.2,0|egg:1 large egg white (33 g):33|egg|egg white,egg whites|egg white raw|
Egg Yolk|322,15.9,3.6,26.5,0|egg:1 large yolk (17 g):17|egg|egg yolk,egg yolks|egg yolk raw|
Quail Egg|158,13,0.4,11,0|egg:1 quail egg (9 g):9|egg|quail egg,quail eggs|quail egg|
Margarine|717,0.2,0.7,80.7,0|tbsp:1 tbsp (14 g):14;tsp:1 tsp (4.7 g):4.7|tbsp|margarine,dalda|margarine,margarine with salt,margarine spread,soy margarine|
Lard|902,0,0,100,0|tbsp:1 tbsp (12.8 g):12.8|tbsp|lard|lard,lard vegetable oil|
Mayonnaise|680,1,0.6,75,0|tbsp:1 tbsp (13.8 g):13.8|tbsp|mayonnaise,mayo|mayonnaise dressing|
Tahini|595,17,21.2,53.8,9.3|tbsp:1 tbsp (15 g):15|tbsp|tahini,sesame paste,til paste|tahini,sesame butter|
Almond Butter|614,21,18.8,55.5,10.3|tbsp:1 tbsp (16 g):16|tbsp|almond butter|almond butter|
Cashew Butter|587,17.6,27.6,49.4,2|tbsp:1 tbsp (16 g):16|tbsp|cashew butter|cashew butter|
Brown Sugar|380,0.1,98,0,0|tsp:1 tsp (4.6 g):4.6;tbsp:1 tbsp (14 g):14|tsp|brown sugar|brown sugar,granulated sugar,turbinado sugar|
Maple Syrup|260,0,67,0.1,0|tbsp:1 tbsp (20 g):20|tbsp|maple syrup|maple syrup,canadian maple syrup,maple sugar|
Molasses|290,0,74.7,0.1,0|tbsp:1 tbsp (20 g):20|tbsp|molasses|molasses|
Jaggery (Gur)|383,0.4,98,0.1,0|tsp:1 tsp (5 g):5~;piece:1 small piece (about 20 g):20~|piece|jaggery,gur,gud,vellam|est
Cocoa Powder (Unsweetened)|228,19.6,57.9,13.7,33.2|tbsp:1 tbsp (5.4 g):5.4|tbsp|cocoa powder,cocoa|cocoa powder,cocoa powder unsweetened|
Dark Chocolate (70-85%)|598,7.8,45.9,42.6,10.9|piece:1 square (10 g):10~;serving:1 oz (28 g):28|piece|dark chocolate|dark chocolate,chocolate semisweet|
Milk Chocolate|535,7.7,59.4,29.7,3.4|piece:1 square (7 g):7~;serving:1 oz (28 g):28|piece|milk chocolate|milk chocolate|
Bagel (Plain)|250,10,49,1.5,2.1|whole:1 bagel (98 g):98|whole|bagel,plain bagel|bagel|
Pita Bread|275,9.1,55.7,1.2,2.2|whole:1 pita, 6.5 in (60 g):60|whole|pita,pita bread|pita bread|
Flour Tortilla|298,8.3,49.5,7.5,2.5|whole:1 tortilla, 8 in (49 g):49|whole|flour tortilla,tortilla,wheat tortilla|flour tortilla,tortilla|
English Muffin|227,8.7,44,1.8,2.6|whole:1 muffin (57 g):57|whole|english muffin|english muffin,english muffin toasted|
Croissant|406,8.2,45.8,21,2.6|whole:1 medium croissant (57 g):57|whole|croissant|butter croissant|
Pancakes (Plain)|227,6.4,28.3,9.7,1.1|piece:1 pancake, 4 in (38 g):38|piece|pancake,pancakes,buttermilk pancakes|pancakes,buttermilk pancakes,blueberry pancakes|
Waffle|291,7.9,32.9,14.1,2.1|whole:1 round waffle (75 g):75|whole|waffle,waffles|waffle|
Angel Food Cake|258,6,58,0.2,0.8|slice:1 slice (28 g):28|slice|angel food cake|angel food cake|
Cola|42,0,10.6,0,0|can:1 can, 355 ml (370 g):370;bottle:1 bottle, 500 ml (515 g):515|can|cola,coke,pepsi,coca cola,soda,soft drink|cola,cola coca cola,cola without caffeine coca cola|
Lemon-Lime Soda|41,0,10.4,0,0|can:1 can, 355 ml (368 g):368|can|sprite,7up,lemon lime soda,limca|lemon lime soda,sprite coca cola|
Ginger Ale|34,0,8.8,0,0|can:1 can, 355 ml (366 g):366|can|ginger ale|ginger ale|
Root Beer|41,0,10.6,0,0|can:1 can, 355 ml (370 g):370|can|root beer|root beer|
Energy Drink|45,0.4,11,0,0|can:1 can, 250 ml (258 g):258|can|energy drink,red bull|energy drink red bull|
Tonic Water|34,0,8.8,0,0|glass:1 glass, 250 ml (258 g):258|glass|tonic water|tonic water|
Beer (Regular)|43,0.5,3.6,0,0|can:1 can, 355 ml (356 g):356;glass:1 pint, 473 ml (475 g):475|can|beer,lager,regular beer|beer,beer budweiser,weizenbier erdinger|
Beer (Light)|29,0.2,1.6,0,0|can:1 can, 355 ml (354 g):354|can|light beer|beer light,beer light budweiser|
Red Wine|85,0.1,2.6,0,0|glass:1 glass, 150 ml (147 g):147|glass|red wine|red wine,table wine,claret red wine,merlot red wine,pinot noir red wine,cabernet sauvignon red wine,syrah red wine,zinfandel red wine,sangiovese red wine|
White Wine|82,0.1,2.6,0,0|glass:1 glass, 150 ml (147 g):147|glass|white wine|white wine,chardonnay white wine,sauvignon blanc white wine,riesling white wine,pinot gris grigio white wine|
Spaghetti / Pasta (Dry)|371,13,74.7,1.5,3.2|serving:1 serving (about 85 g):85~;cup:1 cup dry broken (about 100 g):100~|serving|dry pasta,dry spaghetti,raw pasta,raw spaghetti,macaroni dry|spaghetti dry,macaroni raw,whole wheat spaghetti dry,whole wheat macaroni dry,corn pasta dry,spinach spaghetti dry,vegetable macaroni dry|
Egg Noodles (Cooked)|138,4.5,25,2.1,1.2|cup:1 cup (160 g):160|cup|egg noodles,cooked egg noodles|egg noodles cooked,spinach egg noodles cooked|
Whole Wheat Pasta (Cooked)|124,5.3,26.5,0.5,3.9|cup:1 cup (140 g):140|cup|whole wheat pasta,whole wheat spaghetti,whole wheat macaroni|whole wheat spaghetti cooked,whole wheat macaroni cooked|
Rice Noodles (Cooked)|109,0.9,24.9,0.2,1|cup:1 cup (176 g):176|cup|rice noodles|rice noodles cooked|
Soba Noodles (Cooked)|99,5.1,21.4,0.1,0|cup:1 cup (114 g):114|cup|soba,soba noodles|japanese soba noodles cooked|
Potato (Raw)|77,2,17,0.1,2.2|whole:1 medium potato (213 g):213|whole|raw potato,potato raw,aloo raw|potato raw,russet potato raw,red potato raw|
Sweet Potato (Raw)|86,1.6,20.1,0.1,3|whole:1 medium (130 g):130|whole|raw sweet potato|sweet potato raw|
Sour Cream|198,2.4,4.6,19.4,0|tbsp:1 tbsp (12 g):12;cup:1 cup (230 g):230|tbsp|sour cream|sour cream shoprite|
Heavy Cream|340,2.8,2.7,36.1,0|tbsp:1 tbsp (15 g):15;cup:1 cup (238 g):238|tbsp|heavy cream,whipping cream,fresh cream,cream,malai|
Coconut Water|19,0.7,3.7,0.2,1.1|glass:1 glass, 250 ml (255 g):255;cup:1 cup (240 g):240|glass|coconut water,tender coconut water,nariyal pani|coconut water|
Lime|30,0.7,10.5,0.2,2.8|whole:1 lime (67 g):67|whole|limes,lime fruit|lime|
Black Currants|63,1.4,15.4,0.4,0|cup:1 cup (112 g):112|cup|black currants,blackcurrants|black currants,red white currants|
Tomato Soup (Canned)|36,0.8,7.8,0.5,0.7|cup:1 cup (245 g):245;bowl:1 bowl (300 g):300~|cup|canned tomato soup,tomato soup canned|tomato soup,tomato vegetable soup,tomato rice soup|est
Chicken Noodle Soup (Canned)|31,1.7,3.5,1,0.2|cup:1 cup (245 g):245;bowl:1 bowl (300 g):300~|cup|canned chicken noodle soup,chicken noodle soup|chicken noodle soup,turkey noodle soup,chicken rice soup|est
Cream of Chicken Soup|78,3.3,7.9,3.9,0.2|cup:1 cup (248 g):248|cup|cream of chicken soup|cream of chicken soup,chicken mushroom soup,cream of celery soup,cream of asparagus soup,cream of onion soup|est
Cream of Mushroom Soup|53,0.8,5.7,3.1,0.3|cup:1 cup (244 g):244|cup|cream of mushroom soup,mushroom soup|beef mushroom soup,mushroom barley soup|est
Vegetable Soup (Canned)|28,0.9,5.6,0.4,0.9|cup:1 cup (245 g):245|cup|canned vegetable soup,vegetable soup canned|vegetable beef soup,beef vegetable soup,vegetable soup with beef broth,chicken vegetable soup,turkey vegetable soup,vegetable chicken soup|est
Chicken Broth|7,0.8,0.3,0.2,0|cup:1 cup (240 g):240|cup|chicken broth,chicken stock,broth|chicken broth soup,chicken broth,chicken soup|est
Beef Broth|7,1,0.4,0.1,0|cup:1 cup (240 g):240|cup|beef broth,beef stock|beef broth soup,beef stock|est
Miso Soup|20,1.5,2.5,0.6,0.4|bowl:1 bowl (240 g):240|bowl|miso soup|est
Pasta Sauce (Marinara)|57,1.7,9.4,1.5,1.8|cup:1 cup (250 g):250;tbsp:1 tbsp (16 g):16|cup|marinara,marinara sauce,pasta sauce,tomato pasta sauce|marinara pasta sauce,spanish tomato sauce,tomato sauce with onions,tomato sauce with mushrooms,tomato sauce with herbs cheese|est
Tomato Sauce (Plain)|29,1.3,6.6,0.2,1.5|cup:1 cup (245 g):245;tbsp:1 tbsp (15 g):15|cup|tomato sauce,plain tomato sauce|est
White Sauce (Bechamel)|147,3.9,9,10.9,0.3|cup:1 cup (250 g):250;tbsp:1 tbsp (16 g):16|cup|white sauce,bechamel,bechamel sauce|white sauce|est
Beef Gravy|53,3.5,4,2.7,0.2|cup:1 cup (233 g):233;tbsp:1 tbsp (16 g):16|cup|gravy,beef gravy,brown gravy|beef gravy,gravy dry,brown gravy dry,brown gravy instant,beef gravy instant|est
Chicken Gravy|79,2.3,6.9,4.6,0.2|cup:1 cup (238 g):238|cup|chicken gravy|chicken gravy,turkey gravy dry,turkey gravy instant,pork gravy powder,mushroom gravy,onion gravy dry|est
Lasagna (Meat)|135,8.5,13.7,5.2,1.1|piece:1 piece (about 250 g):250~|piece|lasagna,lasagne,meat lasagna|lasagna|est
Haddock (Cooked)|90,19.6,0,0.6,0|fillet:1 fillet (about 150 g):150~;serving:1 serving, 3 oz (85 g):85|serving|haddock|haddock cooked,haddock raw,haddock smoked|diet:non_veg
Pollock (Cooked)|92,19.4,0,1,0|fillet:1 fillet (about 150 g):150~;serving:1 serving, 3 oz (85 g):85|serving|pollock,alaska pollock|pollock cooked,pollock raw|diet:non_veg
Halibut (Cooked)|111,22.5,0,2.3,0|fillet:1/2 fillet (159 g):159;serving:1 serving, 3 oz (85 g):85|serving|halibut|halibut cooked,halibut raw|diet:non_veg
Trout (Cooked)|168,23.8,0,7.2,0|fillet:1 fillet (71 g):71;serving:1 serving, 3 oz (85 g):85|serving|trout,rainbow trout|trout cooked,rainbow trout cooked,trout raw,rainbow trout raw|diet:non_veg
Swordfish (Cooked)|172,27,0,6.7,0|serving:1 serving, 3 oz (85 g):85;piece:1 steak (about 106 g):106~|serving|swordfish|swordfish cooked,swordfish raw|diet:non_veg
Sea Bass (Cooked)|124,23.6,0,2.6,0|fillet:1 fillet (about 140 g):140~;serving:1 serving, 3 oz (85 g):85|serving|sea bass,seabass,bass,barramundi,bhetki|sea bass cooked,sea bass raw,bass cooked,bass raw|diet:non_veg
Grouper (Cooked)|118,24.8,0,1.3,0|serving:1 serving, 3 oz (85 g):85|serving|grouper,hamour|grouper cooked,grouper raw|diet:non_veg
Snapper (Cooked)|145,26.3,0,2.6,0|serving:1 serving, 3 oz (85 g):85|serving|snapper,red snapper|snapper cooked,snapper raw|diet:non_veg
Mahi-Mahi (Cooked)|109,23.7,0,0.9,0|serving:1 serving, 3 oz (85 g):85|serving|mahi mahi,dolphinfish,dorado|dolphinfish cooked,dolphinfish raw|diet:non_veg
Flounder / Sole (Cooked)|117,24.2,0,1.5,0|fillet:1 fillet (127 g):127;serving:1 serving, 3 oz (85 g):85|serving|flounder,sole,lemon sole|flounder cooked,flounder raw|diet:non_veg
Herring (Cooked)|203,23,0,11.6,0|serving:1 serving, 3 oz (85 g):85|serving|herring|herring cooked,herring raw,herring kippered|diet:non_veg
Tuna Steak (Cooked)|139,29.1,0,1.1,0|serving:1 serving, 3 oz (85 g):85;piece:1 steak (about 140 g):140~|serving|fresh tuna,tuna steak,grilled tuna,yellowfin tuna|yellowfin tuna cooked,yellowfin tuna raw,bluefin tuna raw,bluefin tuna cooked,skipjack tuna cooked|diet:non_veg
Anchovies (Canned in Oil)|210,28.9,0,9.7,0|piece:1 anchovy (4 g):4;serving:1 serving, 5 anchovies (20 g):20|serving|anchovies,anchovy|anchovy raw|diet:non_veg
Eel (Cooked)|236,23.7,0,15,0|serving:1 serving, 3 oz (85 g):85|serving|eel,unagi|eel cooked,eel raw|diet:non_veg
Smoked Salmon (Lox)|117,18.3,0,4.3,0|slice:1 oz (28 g):28;serving:1 serving, 3 oz (85 g):85|slice|smoked salmon,lox|chinook salmon smoked,red salmon sockeye filets smoked|diet:non_veg
Lobster (Cooked)|98,20.5,1.3,0.6,0|serving:1 serving, 3 oz (85 g):85;piece:1 lobster tail (about 145 g):145~|serving|lobster,lobster tail,cooked lobster|lobster cooked,lobster raw,spiny lobster cooked,spiny lobster raw|diet:non_veg
Mussels (Cooked)|172,23.8,7.4,4.5,0|serving:1 serving, 3 oz (85 g):85|serving|mussels,mussel|blue mussels cooked,blue mussels raw|diet:non_veg
Clams (Cooked)|148,25.6,5.1,2,0|serving:1 serving, 3 oz (85 g):85|serving|clams,clam|clams raw,clams fried|diet:non_veg
Squid / Calamari (Fried)|175,17.9,7.8,7.5,0.3|serving:1 serving, 3 oz (85 g):85|serving|calamari,fried calamari,fried squid|squid fried|diet:non_veg
Squid (Raw)|92,15.6,3.1,1.4,0|serving:1 serving, 3 oz (85 g):85|serving|squid,raw squid|diet:non_veg
Octopus (Cooked)|164,29.8,4.4,2.1,0|serving:1 serving, 3 oz (85 g):85|serving|octopus|octopus cooked,octopus raw|diet:non_veg
Scallops (Cooked)|111,20.5,5.4,0.8,0|serving:1 serving, 3 oz (85 g):85;piece:1 large scallop (about 30 g):30~|serving|scallops,scallop|scallops cooked|est,diet:non_veg
Surimi (Crab Sticks)|99,15.2,6.9,0.9,0|piece:1 stick (about 15 g):15~;serving:1 serving, 3 oz (85 g):85|serving|surimi,crab sticks,imitation crab|surimi|diet:non_veg
Fish Roe / Caviar|264,24.6,4,17.9,0|tbsp:1 tbsp (16 g):16|tbsp|caviar,fish roe,roe|caviar,roe cooked,roe raw|diet:non_veg
Salami|336,22.6,1.2,26.1,0|slice:1 slice (9 g):9~;serving:1 oz (28 g):28|slice|salami,pork salami,italian salami|pork salami,pork beef salami,italian salami,beef salami cooked,pork beef salami cooked,turkey salami cooked|diet:non_veg
Pepperoni|504,19.3,1.2,46.4,0|slice:1 slice (about 3 g):3~;serving:1 oz (28 g):28|slice|pepperoni|pepperoni beef|est,diet:non_veg
Bologna|311,12,3.6,27.5,0|slice:1 slice (28 g):28|slice|bologna,beef bologna,pork bologna|beef pork bologna,pork bologna,beef bologna,lebanon bologna,turkey bologna|est,diet:non_veg
Corned Beef (Cooked)|251,18.2,0.5,19,0|serving:1 serving, 3 oz (85 g):85|serving|corned beef|corned beef cooked|diet:non_veg
Beef Jerky|410,33.2,11,25.6,1.8|piece:1 large piece (20 g):20;serving:1 oz (28 g):28|serving|beef jerky,jerky|beef jerky,beef stick|diet:non_veg
Hot Dog (Frankfurter)|290,10.4,4.2,26,0|piece:1 frank (45 g):45|piece|hot dog sausage,frankfurter,frank,wiener|pork bologna|diet:non_veg
Beef Liver (Cooked)|175,27,5.1,4.7,0|serving:1 serving, 3 oz (85 g):85|serving|beef liver,liver,calf liver|beef liver cooked|diet:non_veg
Goat Meat (Cooked)|143,27.1,0,3,0|serving:1 serving, 3 oz (85 g):85|serving|goat meat,goat,cooked goat,boiled goat meat|goat meat raw|diet:non_veg
Duck (Cooked, Meat Only)|201,23.5,0,11.2,0|serving:1 serving, 3 oz (85 g):85|serving|duck,duck meat,roast duck|duck meat cooked|diet:non_veg
Ground Turkey (Cooked)|203,27.1,0,10.4,0|serving:1 serving, 3 oz (85 g):85|serving|ground turkey,turkey mince|ground turkey raw|est,diet:non_veg
Ground Pork (Cooked)|297,25.7,0,20.8,0|serving:1 serving, 3 oz (85 g):85|serving|ground pork,pork mince,minced pork|ground pork raw|est,diet:non_veg
Pork Tenderloin (Cooked)|143,26.2,0,3.5,0|serving:1 serving, 3 oz (85 g):85|serving|pork tenderloin|pork tenderloin cooked|diet:non_veg
Amla (Indian Gooseberry)|44,0.9,10.2,0.6,4.3|piece:1 amla (about 20 g):20~|piece|amla,indian gooseberry,gooseberry,gooseberries|gooseberries|est
Dragon Fruit|60,1.2,13,0.4,3|whole:1 fruit (about 200 g):200~|whole|dragon fruit,pitaya|est
Dried Cranberries|308,0.1,82.8,1.4,5.3|tbsp:1 tbsp (10 g):10~;cup:1 cup (120 g):120~|tbsp|dried cranberries,craisins|cranberries dried|est
Fava Beans (Boiled)|110,7.6,19.7,0.4,5.4|cup:1 cup (170 g):170|cup|fava beans,broad beans,boiled fava beans|fava beans cooked|
Red Chilli (Fresh)|40,1.9,8.8,0.4,1.5|piece:1 chilli (about 10 g):10~|piece|red chilli,red chili,fresh red chilli|red chili peppers|
Capsicum (Yellow)|27,1,6.3,0.2,0.9|whole:1 medium (186 g):186;cup:1 cup chopped (149 g):149|whole|yellow capsicum,yellow bell pepper,sweet yellow peppers|sweet yellow peppers|
Maida (Refined Flour)|364,10.3,76.3,1,2.7|cup:1 cup (125 g):125;tbsp:1 tbsp (8 g):8~|cup|maida,all purpose flour,refined flour,plain flour|
Ragi Flour (Finger Millet)|328,7.3,72,1.3,3.6|cup:1 cup (120 g):120~;tbsp:1 tbsp (8 g):8~|cup|ragi flour,ragi,nachni,finger millet flour|est
Jowar Flour (Sorghum)|349,10.4,72.6,1.9,9.7|cup:1 cup (120 g):120~;tbsp:1 tbsp (8 g):8~|cup|jowar flour,jowar,sorghum flour|sorghum flour,sorghum|est
Bajra Flour (Pearl Millet)|361,11.6,67.5,5,1.2|cup:1 cup (120 g):120~;tbsp:1 tbsp (8 g):8~|cup|bajra flour,bajra,pearl millet flour|est
Corn Flakes|357,7.5,84,0.4,1.2|bowl:1 serving (30 g):30;cup:1 cup (28 g):28|bowl|corn flakes,cornflakes,kelloggs corn flakes|corn flakes|
Granola|471,10,64,20,5.3|bowl:1 serving (50 g):50~;cup:1 cup (122 g):122|bowl|granola|granola|est
Puffed Rice (Murmura)|402,6,89,0.5,1|cup:1 cup (14 g):14;bowl:1 bowl (30 g):30~|bowl|puffed rice,murmura,mamra,muri,kurmura|puffed rice|est
Graham Crackers|430,6,77,9.6,3.4|piece:1 sheet (14 g):14|piece|graham crackers,graham cracker|graham crackers|est
Bread Crumbs|395,13,72,5,4.5|cup:1 cup (108 g):108;tbsp:1 tbsp (7 g):7~|cup|bread crumbs,breadcrumbs|bread crumbs,cracker meal|est
Marshmallows|318,1.8,81,0.2,0.1|piece:1 regular marshmallow (7 g):7|piece|marshmallow,marshmallows|marshmallow|
Chocolate Milk|83,3.2,10.3,3.4,0.8|glass:1 glass, 250 ml (258 g):258|glass|chocolate milk|chocolate milk dessert|est
Skim Milk|34,3.4,5,0.1,0|glass:1 glass, 250 ml (258 g):258|glass|skim milk,skimmed milk,nonfat milk,fat free milk|
Toned Milk (3%)|58,3.2,4.8,3,0|glass:1 glass, 250 ml (258 g):258;katori:1 katori (about 150 g):150~|glass|toned milk,double toned milk,packet milk|est
Ice Cream (Vanilla)|207,3.5,23.6,11,0.7|piece:1 scoop (66 g):66;cup:1 cup (132 g):132|piece|vanilla ice cream,ice cream scoop|vanilla ice cream|
Cranberry Juice Cocktail|54,0.1,13.6,0.1,0.1|glass:1 glass, 250 ml (258 g):258|glass|cranberry juice|cranberry juice|
Prune Juice|71,0.6,17.5,0,1|glass:1 glass, 250 ml (258 g):258|glass|prune juice|prune juice|
Lemonade|40,0.1,10.4,0,0|glass:1 glass, 250 ml (258 g):258|glass|lemonade,nimbu pani sweet|limeade,pink lemonade,white lemonade|est
Iced Tea (Sweetened)|30,0,7.5,0,0|can:1 can, 355 ml (360 g):360|can|iced tea,ice tea,lipton ice tea|ice tea lemon flavor nestle,sweet tea lipton|est
Sports Drink|26,0,6.4,0,0|bottle:1 bottle, 600 ml (610 g):610~;glass:1 glass, 250 ml (255 g):255|bottle|sports drink,gatorade,electral drink|sports drink|est
Peaches (Canned in Syrup)|68,0.5,17.8,0.1,1.1|cup:1 cup (248 g):248;piece:1 half (about 80 g):80~|cup|canned peaches,peach halves canned|peach canned|est
Fruit Cocktail (Canned)|70,0.4,18.1,0.1,1|cup:1 cup (248 g):248|cup|fruit cocktail,canned fruit cocktail,canned fruit salad|fruit cocktail canned,fruit salad canned|est
Pears (Canned)|71,0.2,18.6,0.1,1.6|cup:1 cup (248 g):248;piece:1 half (about 80 g):80~|cup|canned pears,pear halves canned|pear canned|est
Wheat Germ|360,23.2,51.8,9.7,13.2|tbsp:1 tbsp (7 g):7;cup:1 cup (115 g):115|tbsp|wheat germ|wheat germ,wheat germ toasted|
Cassava (Raw)|160,1.4,38.1,0.3,1.8|cup:1 cup (206 g):206|cup|cassava,tapioca root,kappa,yuca,maravalli kizhangu|cassava|
Tamarind Pulp|239,2.8,62.5,0.6,5.1|tbsp:1 tbsp pulp (about 16 g):16~|tbsp|tamarind,imli,tamarind pulp,puli|tamarinds|
Cranberry Sauce|151,0.2,38.5,0.1,1.3|tbsp:1 tbsp (17 g):17~;cup:1 cup (277 g):277|tbsp|cranberry sauce|cranberry sauce sweetened|
Couscous (Dry)|376,12.8,77.4,0.6,5|cup:1 cup dry (173 g):173|cup|dry couscous|couscous dry|
Bulgur (Dry)|342,12.3,75.9,1.3,12.5|cup:1 cup dry (140 g):140|cup|dry bulgur,dry dalia,dalia|bulgur dry|
Grapefruit Juice|39,0.5,9.2,0.1,0.1|glass:1 glass, 250 ml (258 g):258|glass|grapefruit juice|grapefruit juice,white grapefruit juice|
Mango Juice|51,0.2,13.1,0.1,0.2|glass:1 glass, 250 ml (258 g):258;can:1 small pack, 200 ml (206 g):206|glass|mango juice,mango nectar,maaza,frooti,slice mango drink,mango drink|mango nectar|est
Yogurt (Vanilla, Low Fat)|85,3.5,14,1.1,0|cup:1 cup (245 g):245|cup|vanilla yogurt,flavored yogurt|vanilla yogurt,vanilla yogurt low fat,yogurt low fat,chocolate yogurt|est
Mixed Vegetable Juice|19,0.9,4,0.1,0.8|glass:1 glass, 250 ml (258 g):258|glass|vegetable juice,mixed vegetable juice,v8|vegetable juice,tomato vegetable juice,vegetable fruit juice|est
Oyster Sauce|51,1.4,11,0.3,0.2|tbsp:1 tbsp (18 g):18~|tbsp|oyster sauce|est
Baby Carrots|35,0.6,8.2,0.1,2.9|piece:1 baby carrot (10 g):10;cup:1 cup (128 g):128|piece|baby carrots,baby carrot,mini carrots|baby carrots|
Boiled Peanuts|318,13.5,21.3,19.9,5.3|piece:1 peanut (1 g):1;handful:1 handful, shelled (30 g):30~;katori:1 small katori, shelled (100 g):100~;cup:1 cup shelled (146 g):146|piece|boiled peanuts,boiled groundnuts,boiled groundnut,ubale moongphali,boiled moongphali,boiled peanut,steamed peanuts,uppu kadalai|est
Roasted Peanuts|585,23.7,21.5,49.7,8|piece:1 peanut (0.9 g):0.9~;handful:1 handful (30 g):30~;tbsp:1 tbsp (9 g):9~;katori:1 small katori (100 g):100~|piece|roasted peanuts,roasted groundnuts,roasted peanut,bhuna moongphali,salted peanuts,fried peanuts,dry roasted peanuts,peanuts roasted|peanuts roasted,virginia peanuts roasted,valencia peanuts roasted|est
Masala Peanuts|540,19,32,37,6|handful:1 handful (30 g):30~;katori:1 small katori (60 g):60~|handful|masala peanuts,masala groundnuts,masala moongphali,spicy peanuts,besan coated peanuts,coated peanuts|est
Chana Sundal|150,7,22,3.5,6|katori:1 katori (150 g):150~|katori|sundal,chana sundal,chickpea sundal,kondakadalai sundal,channa sundal|est
Peanut Chaat (Boiled Peanut Salad)|190,8,16,11,3.5|katori:1 katori (100 g):100~|katori|peanut chaat,groundnut chaat,moongphali chaat,boiled peanut chaat,peanut masala|est
Chana Chaat|130,6,20,2.8,5.5|katori:1 katori (150 g):150~|katori|chana chaat,chickpea chaat,kala chana chaat,chole chaat|est
Fruit Chaat|65,0.8,16,0.3,2|katori:1 katori (150 g):150~|katori|fruit chaat,fruit salad chaat|est
Corn on the Cob (Bhutta)|96,3.4,21,1.5,2.4|whole:1 cob, kernels only (about 100 g):100~|whole|bhutta,bhutta roasted,roasted corn,corn on the cob,corn cob,bhuta,butta|est
Sweet Potato (Roasted)|90,2,20.7,0.2,3.3|whole:1 medium (114 g):114;katori:1 katori mashed (150 g):150~|whole|roasted sweet potato,baked sweet potato,shakarkandi,shakarkand,shakarkandi roasted,sweet potato roasted|sweet potato baked
Black Chickpeas (Boiled)|164,8.9,27.4,2.6,7.6|katori:1 katori (150 g):150~;cup:1 cup (164 g):164|katori|kala chana,black chana,black chickpeas,boiled kala chana,boiled black chana|
Spirits (Whisky, Rum, Vodka, Gin)|231,0,0,0,0|shot:1 shot, 44 ml (42 g):42|shot|whisky,whiskey,rum,vodka,gin,brandy,tequila,scotch|whiskey,rum,gin,vodka smirnoff|
""".strip().splitlines()

def register(F):
    for line in REFS:
        cols = line.split("|")
        name, per, ports, count, aliases = cols[:5]
        rest = cols[5:]
        flaglike = lambda t: bool(t) and all(x in ("est",) or x.startswith("diet:") for x in t.split(","))
        replaces = rest[0] if rest and not flaglike(rest[0]) else ""
        flags = ",".join(x for x in rest if flaglike(x)).split(",")
        cal, p, c, f, fb = [float(x) for x in per.split(",")]
        port_list = parse_portions(ports) if ports else []
        diet = "non_veg" if "diet:non_veg" in flags else "veg"
        F(name, "tail", (cal, p, c, f, fb), port_list, count if port_list else "g100",
          [a for a in aliases.split(",") if a], [r for r in replaces.split(",") if r], diet=diet, est=("est" in flags))

# (regex, unit, min kcal, max kcal): relabel when the number fits that unit, drop when it does not
RULES = [
    (r"\bgarlic bread\b", "1 slice", 100, 250),
    (r"\bbanana bread\b", "1 slice", 150, 250),
    (r"\bfrench toast with butter\b", "1 slice", 100, 250),
    (r"\bhash brown potato\b", "1 patty", 100, 200),
    (r"\bsweet cinnamon rolls\b", "1 cinnamon roll", 250, 450),
    (r"^white chocolate$", "1 oz (28 g)", 130, 180),
    (r"^chocolate syrup$", "2 tbsp", 90, 130),
    (r"^(?:chocolate hazelnut spread|peanut spread)$", "1 tbsp", 90, 110),
    (r"^caramels$", "1 piece", 25, 60),
    (r"^trail mix$", "1 oz (28 g)", 120, 160),
    # prepared items sold or served one at a time (USDA household unit is the item)
    (r"\begg roll\b", "1 egg roll", 100, 250),
    (r"\bempanada\b", "1 empanada", 200, 400),
    (r"\btamale\b", "1 tamale", 150, 350),
    (r"\bpupusas?\b", "1 pupusa", 200, 350),
    (r"\bchimichanga\b", "1 chimichanga", 350, 550),
    (r"\benchilada\b", "1 enchilada", 250, 400),
    (r"\bquesadilla\b", "1 quesadilla", 300, 600),
    (r"\bcrab cake\b", "1 crab cake", 100, 250),
    (r"\barepa\b", "1 arepa", 150, 300),
    (r"\becl?air\b", "1 eclair", 200, 300),
    (r"\bstrudel\b", "1 slice", 150, 300),
    (r"\bgingerbread\b", "1 slice", 150, 400),
    (r"\bapple crisp\b", "1 cup", 250, 500),
    (r"\bdulce de leche\b", "1 tbsp", 50, 80),
    (r"^caviar$", "1 tbsp", 30, 60),
    (r"\bbaked potato with\b", "1 potato", 300, 500),
    (r"\bcorned beef hash\b", "1 cup", 250, 450),
    (r"\btuna salad\b", "1 cup", 300, 450),
    (r"\b(?:veggie burger|chicken patty|turkey patty)\b", "1 patty", 70, 300),
    (r"\bfish sticks\b", "1 fish stick", 40, 120),
    (r"\bbiscuit (?:large )?mcdonalds\b", "1 biscuit", 200, 400),
    (r"\bsausage biscuit mcdonalds\b", "1 biscuit sandwich", 300, 600),
    (r"\bbiscuit kentucky fried chicken\b", "1 biscuit", 150, 300),
    (r"\bsandwich\b(?!.*cookies)", "1 sandwich", 250, 1000),
    (r"\b(?:white beans|navy beans|pinto beans|baked beans|cowpeas|lima beans|cranberry beans|fava beans|snap beans|chickpeas) canned\b", "1 cup", 150, 400, True),
    (r"\b(?:fruit cocktail|peach|pear|strawberries|raspberries|gooseberries|grapefruit|fruit salad|sour cherries|tangerines|figs|prune plums) canned\b", "1 cup (drained)", 60, 250, True),
    (r"^(?:allspice|anise seeds?|basil|bay leaf|black pepper|white pepper|caraway seeds?|cardamom|cayenne pepper|celery seeds?|chervil|chili powder|chives|cinnamon|cloves|coriander leaves|coriander seeds?|cumin seeds?|dill seeds?|dill weed|fennel seeds?|fenugreek seeds?|garlic powder|ginger|mace|marjoram|nutmeg|onion powder|oregano|paprika|parsley|peppermint|poppy seeds?|poultry seasoning|rosemary|saffron|sage|savory|spearmint|tarragon|thyme|turmeric|curry powder|mustard seeds?|salt|baking soda|baking powder|cream of tartar|epazote|vanilla extract|sesame seeds)(?: ground| dried| fresh| powder| root| seeds?| leaves| weed| raw)*$", "SPICE", 0, 60),
    (r"vinegar", "1 tbsp", 0, 20),
    (r"\b(?:dressing|mayonnaise)\b", "1 tbsp", 20, 110),
    (r"\b(?:sauce|catsup|ketchup|relish|salsa)\b", "1 tbsp", 1, 70),
    (r"\bmustard\b(?!.*(?:greens|spinach|cabbage|oil|seeds))", "1 tsp", 1, 10),
    (r"\b(?:jam|jellies|jelly|apple butter|syrup)\b", "1 tbsp", 30, 80),
    (r"\boil\b|\bshortening\b", "1 tbsp", 100, 130),
    (r"\bwine\b", "1 glass (150 ml)", 100, 200),
    (r"\bespresso\b", "1 shot (30 ml)", 0, 6),
    (r"\b(?:instant coffee with water|coffee decaffeinated|black tea|herb tea|chamomile tea|instant lemon tea)\b", "1 cup (240 ml)", 0, 6),
    (r"^(?:water|tap water|table water|water dannon|club soda)$", "1 glass (250 ml)", 0, 0),
    (r"\b(?:almonds|cashew nuts|hazelnuts|macadamia nuts|mixed nuts|peanuts|pecans|pistachio nuts|valencia peanuts|virginia peanuts) roasted\b", "1 oz (28 g)", 150, 230),
    (r"\b(?:cheese)\b(?!.*(?:spread|cake|bread|puffs|popcorn|crackers|tortellini|lasagna|dressing|croissant|danish|pizza|coffeecake|rolls|sandwich|sauce))", "1 oz (28 g)", 70, 130),
    (r"\b(?:potato chips|corn chips|tortilla chips|cheese puffs|pita chips|vegetable chips|sweet potato chips|plantain chips|soy chips|bagel chips)\b", "1 oz (28 g)", 100, 200),
    (r"\bpretzels?\b", "1 oz (28 g)", 100, 130),
    (r"\bsoft pretzels\b", "1 pretzel", 250, 450),
    (r"\bpopcorn\b", "1 cup popped", 25, 70),
    (r"\b(?:snickers|milky way|twix)\b", "1 bar", 140, 320),
    (r"\b(?:m ms|skittles)\b", "1 pack", 180, 270),
    (r"\b(?:cake|cheesecake|shortcake|fruitcake|coffeecake)\b(?!.*(?:cookie|snack|rice|popcorn))", "1 slice", 120, 600),
    (r"\b(?:cookies?|gingersnap cookies)\b(?!.*(?:sandwich|peanut butter sandwich))", "1 cookie", 25, 200),
    (r"\bdonut\b", "1 donut", 150, 450),
    (r"\bdanish pastry\b", "1 pastry", 250, 450),
    (r"\bcroissant\b", "1 croissant", 150, 450),
    (r"\bmuffin\b(?!.*(?:sausage|egg))", "1 muffin", 100, 450),
    (r"\b(?:bread|toast)\b(?!.*(?:crumbs|sticks|cheese|garlic|fruit|pudding|banana))", "1 slice", 55, 130),
    (r"\bgarlic bread\b", "1 slice", 100, 250),
    (r"\bbanana bread\b", "1 slice", 150, 250),
    (r"\b(?:dinner roll|french roll|hotdog roll|rye dinner roll|egg dinner roll|pumpernickel roll)\b", "1 roll", 60, 180),
    (r"\bbagel\b", "1 bagel", 150, 350),
    (r"\btortilla\b(?!.*chips)", "1 tortilla", 40, 250),
    (r"\bsaltine crackers\b", "1 cracker", 10, 20),
    (r"\bmatzo crackers\b", "1 matzo", 80, 130),
    (r"\bfocaccia\b", "1 piece", 100, 300),
    (r"\bwaffle\b", "1 waffle", 150, 300),
    (r"\b(?:mashed potatoes|mashed potato|potato salad|potato scalloped|potato gratin|corn pudding|succotash|chili con carne|macaroni cheese|fried rice|spaghetti with meat sauce|spaghetti with meatballs|pasta with tomato sauce|vegetable lasagna|cheese lasagna)\b", "1 cup", 150, 400),
    (r"\bcorn on the cob\b", "1 ear", 100, 220),
    (r"\bhotdog\b|\bcorn dog\b", "1 hot dog", 150, 450),
    (r"\b(?:scrambled eggs|omelet)\b", "1 egg's worth", 70, 130),
    (r"\bgranola bar|granola bites|clif bar|protein bar|rice cereal bar|crisped rice bar\b", "1 bar", 80, 280),
    (r"\bpudding\b|\bcustard\b|\bgelatin dessert\b", "1 cup", 100, 450),
    (r"\bbrownie\b", "1 brownie", 150, 300),
    (r"\b(?:chocolate donut|glazed donut)\b", "1 donut", 150, 450),
]
LATE_UNITS = {"SPICE", "1 tbsp", "1 tsp"}
RULES = [r for r in RULES if r[1] not in LATE_UNITS or r[0].startswith("^(?:chocolate hazelnut")] + [r for r in RULES if r[1] in LATE_UNITS and not r[0].startswith("^(?:chocolate hazelnut")]
SPICE_SMALL = 12  # at or below this a "serving" of a spice is a teaspoon; up to 60 a tablespoon

def apply_rule(x):
    """Returns (row or None, matched). None means drop."""
    n = x["n"]
    if "corner house" in n.lower():
        return {**x, "u": "1 dessert"}, True
    for rule in RULES:
        rx, unit, lo, hi = rule[:4]
        est = len(rule) > 4 and rule[4]
        if re.search(rx, n, re.I) and not re.search(r"\braw\b", n, re.I):
            cal = x["cal"]
            if unit == "SPICE":
                if cal <= SPICE_SMALL: return {**x, "u": "1 tsp"}, True
                if cal <= hi: return {**x, "u": "1 tbsp"}, True
                return None, True
            if lo <= cal <= hi:
                return {**x, "u": unit, **({"est": True} if est else {})}, True
            return None, True
    return x, False
