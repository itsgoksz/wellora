"""SOCIAL (Bengaluru) menu for add_recipe_dishes.py. Read on 2 Jan 2027 from the restaurant's own listings on Swiggy:
Koramangala and Whitefield, which give the same figures.

SOCIAL prints the weight and the calories of most dishes but not the protein, carbs or fat. So:
  * grams and kcal given  -> used exactly as the restaurant states them. The macros come from a likely recipe, scaled to those calories.
  * grams or kcal blank   -> not published. Worked out from the recipe, like every other estimate.

name | grams | kcal | recipe | pieces (blank = not counted) | aliases ("social ..." is added, unless it starts with =) | diet
"""
ING = {
    "ham": (145, 18, 3, 7, 0), "lotus": (74, 2.6, 17.2, 0.1, 4.9), "gochujang": (200, 4, 44, 1, 3), "coconutmilk": (197, 2, 2.8, 21, 0), "coconutwater": (19, 0.7, 3.7, 0.2, 1.1),
    "kitkat": (518, 7, 64, 26, 1.5), "toblerone": (534, 5.6, 59, 30, 2), "ferrero": (600, 8, 44, 43, 3), "chocsyrup": (270, 2, 65, 1, 2), "peanutbutter": (590, 22, 22, 50, 6),
    "choccake": (370, 5, 45, 20, 2), "cheesecake": (321, 5.5, 25.5, 22.5, 0.4), "fryum": (520, 5, 60, 29, 1), "papadroast": (371, 25, 60, 3, 18), "sarson": (27, 2.9, 4.7, 0.4, 3.2),
    "brothfat": (20, 2, 0.5, 1.1, 0), "nihari": (130, 11, 4, 8, 0.5), "friedprawn": (230, 16, 15, 12, 0.6), "samosa": (290, 5, 32, 16, 3),
}

_ROWS = """
## burgers
Lamb & Cheese Smash Burger|233|713|burgerbun:70 muttonpatty:100 cheese:25 mayo:15 onion:20 butter:5||lamb cheese smash burger,lamb smash burger,lamb burger,lamb and cheese smash burger|non_veg
Ultimate Fried Chicken Burger|285|696|burgerbun:75 friedchicken:140 mayo:18 cucumber:20 lettuce:20||fried chicken burger,ultimate fried chicken burger|non_veg
Truffled 3 Cheese Tenderloin Burger|370|754|burgerbun:80 beefpatty:130 cheese:35 mayo:10 onion:60 lettuce:30||tenderloin burger,truffled 3 cheese tenderloin burger,beef burger,buff burger|non_veg
Chicken & Cheese Smash Burger|270|680|burgerbun:75 chickencooked:110 cheese:30 mayo:15 onion:25 butter:5||chicken smash burger,chicken cheese smash burger,chicken and cheese smash burger|non_veg
OG Grilled Chicken Burger|270|680|burgerbun:75 chickencooked:110 cheese:25 mayo:18 lettuce:20 butter:5||og grilled chicken burger,grilled chicken burger,chicken burger|non_veg
Korean Fried Chicken Burger|285|777|burgerbun:75 friedchicken:130 gochujang:20 cheese:20 mayo:18 cabbage:25||korean fried chicken burger,korean chicken burger|non_veg
Paneer Cheese Bomb Burger|253|1122|burgerbun:75 paneer:80 cheese:35 breadcrumb:25 mayo:25 oil:20||paneer cheese bomb burger,paneer burger,paneer bomb burger|veg
Guacamole Black Bean Burger|400|914|burgerbun:80 beanpatty:140 avocado:60 cheese:30 mayo:22 salsa:40 oil:8||guacamole black bean burger,black bean burger,guacamole burger|veg
Truffle Shroom Burger|326|705|burgerbun:80 mushroom:110 breadcrumb:25 cheese:25 mayo:20 oil:12 lettuce:20||truffle shroom burger,truffle mushroom burger,mushroom burger|veg
OG Veggie Aloolicious Burger|295|645|burgerbun:80 vegpatty:130 mayo:18 tamarind:5 onion:25 tomato:25||og veggie aloolicious burger,aloolicious burger,veggie burger,veg burger,aloo burger|veg
Samosalicious Smash Burger|295|686|burgerbun:80 samosa:130 tamarind:10 butter:8 mint:10 onion:25||samosalicious smash burger,samosa burger,samosalicious burger|veg
Quinoa and Veggie Burger|374|769|burgerbun:80 vegpatty:160 mayo:22 tamarind:5 lettuce:30 tomato:35||quinoa and veggie burger,quinoa burger,quinoa veggie burger|veg
## breakfast, sandwiches and bao
Avocado Toast|225|591|bread:80 avocado:80 creamcheese:30 feta:15 olive:10 tomato:20 oil:4||avocado toast|veg
Classic Ham and Cheese Sandwich|253|455|bread:90 ham:70 cheese:22 butter:5||ham and cheese sandwich,ham cheese sandwich,classic ham and cheese sandwich|non_veg
Cheese Scramble and Avocado Sandwich|275|451|bread:65 egg:80 avocado:50 cheese:12 butter:4||cheese scramble and avocado sandwich,scrambled egg avocado sandwich,egg avocado sandwich|egg
Mile High Club (Non-Veg)|480|822|bread:110 chickencooked:80 ham:35 egg:50 cheese:22 mayo:16 tomato:40 cucumber:40 lettuce:30||mile high club non veg,mile high club chicken,club sandwich,chicken club sandwich,mile high club sandwich|non_veg
Mile High Club (Veg)|490|802|bread:110 vegpatty:110 cheese:30 mayo:15 tomato:50 cucumber:50 lettuce:30||mile high club veg,veg club sandwich,veg mile high club sandwich|veg
Chicken Bao|297|291|momodough:60 friedchicken:45 gochujang:12 cabbage:60||chicken bao|non_veg
Crispy Paneer Bao|297|485|momodough:80 paneer:65 breadcrumb:15 oil:8 gochujang:12 cabbage:60||crispy paneer bao,paneer bao|veg
Butter Chicken Pita Bao|314|423|momodough:75 chickencooked:70 tomatosauce:50 butter:8 cream:12 apple:15||butter chicken pita bao,butter chicken bao|non_veg
Kheema Pao|345|733|pav:90 muttonmince:140 onion:40 tomato:30 butter:10 oil:6||kheema pao,keema pao,keema pav,kheema pav|non_veg
Dimaag Ka Dahi Bhalla|315|759|dryurad:70 curd:130 oil:28 sev:12 sugar:10 pomjuice:10||dahi bhalla,dahi vada,dimaag ka dahi bhalla|veg
## munchies
Fully Reloaded Nachos|450|767|nachochips:95 cheesesauce:80 salsa:70 sourcream:30 onion:30 tomato:40 corn:30||nachos,loaded nachos,reloaded nachos,fully reloaded nachos,veg nachos|veg
French Fries|190|624|fries:170 ketchup:20 oil:6||french fries,fries|veg
Peri Peri Fries|200|624|fries:175 ketchup:20 oil:5||peri peri fries,periperi fries|veg
Cajun Fries|200|624|fries:175 ketchup:20 oil:5||cajun fries|veg
Chicken Sausage Fries|160|417|fries:80 sausage:55 ketchup:10||chicken sausage fries,sausage fries|non_veg
Jalapeno Cheese Nads|225|506|cheese:60 breadcrumb:35 capsicum:50 oil:10 ketchup:20 cornflour:5|6|jalapeno cheese nads,cheese nads,jalapeno cheese poppers,jalapeno poppers,nads|veg
Awesomosas|253|556|maida:60 mushroom:80 tomatosauce:40 cheese:20 oil:22 sugar:6|6|awesomosas,awesomosa,awesomosas samosa,pizza samosa|veg
Charred Veg Spring Roll|214|483|maida:65 cabbage:60 carrot:30 oil:24||veg spring roll,charred veg spring roll,spring roll,spring rolls|veg
K Krispy Lotus Stems|150|683|lotus:130 cornflour:50 oil:38 honey:25 sesame:3||krispy lotus stems,k krispy lotus stems,lotus stem,crispy lotus stem|veg
Gochujang Glazed Mushrooms|212|337|mushroom:130 cornflour:25 oil:16 gochujang:28 cabbage:30||gochujang glazed mushrooms,gochujang mushrooms,korean mushrooms|veg
Chilli Chicken|296|486|friedchicken:150 capsicum:40 onion:40 sugar:5 cornflour:6 oil:6||chilli chicken|non_veg
Paneer Chilli|305|616|paneer:140 cornflour:18 oil:18 capsicum:45 onion:45 sugar:5||paneer chilli,chilli paneer|veg
Butter Garlic Pepper Chicken|345|440|friedchicken:150 butter:8 cornflour:5||butter garlic pepper chicken,butter garlic chicken,garlic pepper chicken|non_veg
Butter Garlic Pepper Prawns|345|407|friedprawn:150 butter:8 cornflour:5||butter garlic pepper prawns,butter garlic prawns,garlic prawns|non_veg
Chicken Kebab Magic|230|396|friedchicken:150 cornflour:4||chicken kebab magic,chicken kebab,kebab magic|non_veg
Tennessee Chicken Wings|400|1007|wing:280 honey:35 sugar:10 cornflour:15 oil:8 sesame:4||tennessee chicken wings,tennesee chicken wings,tennessee wings,chicken wings|non_veg
Death Wings|370|793|wing:200 rings:70 cornflour:10 oil:4||death wings,hot wings|non_veg
KFC Korean Fried Chicken|269|632|friedchicken:190 gochujang:35 oil:5 cabbage:40||korean fried chicken,kfc korean fried chicken|non_veg
Southall Fish N Chips|400|682|fishfried:170 fries:90 mayo:5||southall fish n chips,fish and chips,fish n chips|non_veg
Prawn Toast|229|512|bread:80 prawn:90 oil:20 sesame:5 sugar:8||prawn toast|non_veg
Prawn Ghee Roast|448||prawn:200 ghee:35 onion:80 curd:40 tamarind:8 jaggery:5 water:80||prawn ghee roast,prawns ghee roast|non_veg
Powerplay Platter|470|1216|cheese:60 breadcrumb:35 falafel:90 maida:50 mushroom:50 rings:80 oil:10 mayo:12||powerplay platter,veg platter|veg
Hot Honey Egg Pakodas|||egg:200 besan:35 oil:25 honey:20 mayo:12 mint:10|8|hot honey egg pakodas,egg pakoda,egg pakodas,hot honey egg pakoda|egg
Double Fried Kachori & Tom Yum Tamatar Chaat|||maida:70 drymoong:30 oil:35 tomatosauce:120 potato:40 sev:8|4|kachori chaat,tom yum tamatar chaat,double fried kachori,tamatar chaat|veg
## kebabs and tikkas
Old School Chicken Tikka|284|690|chickencooked:250 curd:40 oil:20 onion:20||old school chicken tikka,chicken tikka|non_veg
Aslam Butter Chicken Tikka|340|488|chickencooked:170 butter:12 cream:20 curd:30||aslam butter chicken tikka,butter chicken tikka,aslam chicken|non_veg
Chutney Chicken Tikka|320|424|chickencooked:180 curd:40 mint:20 oil:5||chutney chicken tikka,green chicken tikka|non_veg
Jose Jalapeno Tikka|310|420|chickencooked:150 cheese:12 cream:18 cashew:8||jose jalapeno tikka,jalapeno chicken tikka,jose chicken tikka|non_veg
Achaari Paneer Tikka|324|787|paneer:210 curd:40 cream:25 oil:14 capsicum:30 onion:30||achaari paneer tikka,achari paneer tikka,paneer tikka|veg
Mutton Seekh|234|327|lambcooked:110 onion:30 oil:2 besan:4|4|mutton seekh,mutton seekh kebab,seekh kebab|non_veg
Lucknowee Galawati Kebab (with Paratha)|368|731|lambcooked:150 maida:45 ghee:12 onion:30 besan:10||galawati kebab,galouti kebab,lucknowee galawati kebab,lucknowi galawati kebab|non_veg
Hara Bhara Kebab|262|478|potato:62 spinach:90 peas:50 besan:22 breadcrumb:12 paneer:20 oil:20||hara bhara kebab,hara bhara kabab|veg
Tandoori Soya Chaap|240|328|chaap:150 curd:30 cream:15 oil:3||tandoori soya chaap,soya chaap|veg
Rum Glazed Tandoori Tangdi|||chickencooked:210 curd:30 sugar:10 butter:12|3|rum glazed tandoori tangdi,tandoori tangdi,tangdi kebab|non_veg
Nut Crusted Malai Chicken Seekh Sizzler|||chickencooked:180 cream:30 cashew:20 peanut:10 butter:8|3|malai chicken seekh,nut crusted malai chicken seekh,malai seekh sizzler|non_veg
Killer Kebab Platter (Full)|||chickencooked:350 lambcooked:110 momodough:70 curd:60 cream:20 oil:28 onion:50||killer kebab platter,non veg kebab platter,kebab platter|non_veg
Abra Kebab Ra Platter (Full)|||paneer:150 chaap:120 mushroom:120 potato:60 spinach:40 peas:30 besan:15 curd:60 cream:25 oil:35 cheese:20||abra kebab ra platter,veg kebab platter|veg
## momos
Classic Chicken Momos|300|528|momodough:140 chickencooked:90 onion:40 oil:4|6|classic chicken momos,chicken momos,steamed chicken momos|non_veg
Classic Veggie Momos|327|573|momodough:170 cabbage:80 carrot:40 onion:30 oil:12|6|classic veggie momos,veg momos,veggie momos,steamed veg momos|veg
Tandoori Chicken Momos|277|448|momodough:110 chickencooked:75 curd:25 onion:25 oil:4|6|tandoori momos chicken,tandoori chicken momos,tandoori momos|non_veg
Tandoori Veggie Momos|283|434|momodough:125 cabbage:70 carrot:35 curd:25 oil:9|6|tandoori veggie momos,tandoori veg momos|veg
Butter Garlic Chilli Chicken Momos|311|703|momodough:140 chickencooked:90 butter:18 oil:8 onion:30|6|butter garlic chilli chicken momos,butter garlic chicken momos,butter garlic momos|non_veg
Butter Garlic Chilli Veggie Momos|290|612|momodough:155 cabbage:70 carrot:35 butter:18 oil:8|6|butter garlic chilli veggie momos,butter garlic veg momos,butter garlic veggie momos|veg
Chicken Momos From Hell|273|588|momodough:135 chickencooked:85 oil:12 schezwan:20|6|chicken momos from hell,hell momos,spicy chicken momos|non_veg
Veggie Momos From Hell|274|533|momodough:145 cabbage:65 carrot:30 oil:14 schezwan:20|6|veggie momos from hell,veg momos from hell,spicy veg momos|veg
Momopalooza Platter (Non Veg)|363|732|momodough:175 chickencooked:110 butter:8 oil:8 curd:10 schezwan:8|8|momopalooza platter non veg,momopalooza chicken,momopalooza platter,chicken momopalooza|non_veg
Momopalooza Platter (Veg)|330|543|momodough:150 cabbage:80 carrot:40 butter:7 oil:8 curd:10 schezwan:8|8|momopalooza platter veg,momopalooza veg,veg momopalooza|veg
Paaya Pot Stickers|||momodough:120 lambcooked:70 onion:25 oil:10 brothfat:180|6|paaya pot stickers,mutton dumplings,pot stickers|non_veg
## soups, ramen and pasta
Manchow Soup|400|373|noodlecake:35 cabbage:40 carrot:30 cornflour:18 oil:10 mushroom:30||manchow soup,veg manchow soup|veg
Crispy Corn Soup|400|275|corn:110 cornflour:22 oil:8 sugar:4||crispy corn soup,corn soup,sweet corn soup|veg
Nihari Mutton Ramen|340|747|noodles:220 muttonmince:90 egg:50 oil:16||nihari mutton ramen,mutton ramen,nihari ramen|non_veg
Kimchi Momo Ramen (Chicken)|575|406|noodles:130 momodough:45 chickencooked:40 cabbage:60 egg:25||kimchi momo chicken,chicken ramen,kimchi chicken ramen,kimchi momo ramen chicken|non_veg
Kimchi Momo Ramen (Veg)|575|406|noodles:150 momodough:60 cabbage:80 carrot:20 egg:15 oil:2||kimchi momo ramen,veg ramen,kimchi momo ramen veg,ramen|egg
Classic Mac N Cheese Pasta|513|957|pasta:260 cheesesauce:160 cheese:20 breadcrumb:8 bread:30 butter:10||=classic mac and cheese pasta,classic mac n cheese pasta,mac n cheese,mac and cheese,classic mac n cheese,mac and cheese pasta,mac cheese|veg
Penne in Curried Veg|570|744|pasta:270 tomatosauce:120 cream:50 capsicum:40 zucchini:30 oil:12||penne in curried veg,penne curried veg,curried pasta,veg pasta|veg
Spicy Spaghetti|579|585|pasta:270 oil:9 butter:8 parmesan:5||spicy spaghetti,spaghetti,aglio olio|veg
## mains
Black Label Butter Chicken|469|643|chickencooked:160 tomatosauce:120 cream:60 butter:18 cashew:8||butter chicken,black label butter chicken|non_veg
Dhaba Style Cooker Chicken|780|589|chickencooked:210 onion:90 tomato:80 oil:14||cooker chicken,dhaba style cooker chicken,dhaba chicken|non_veg
Dhaba Style Cooker Meat|780|600|lambcooked:150 onion:90 tomato:80 oil:12||cooker meat,dhaba style cooker meat,cooker mutton,dhaba mutton|non_veg
Goan Prawn Curry|638|770|prawncooked:150 coconutmilk:180 oil:14 onion:70 tomato:50 rice:60||goan prawn curry,prawn curry|non_veg
Achari Basa|458|1008|fish:200 potato:120 butter:20 oil:30 dalcooked:80 cream:30 beans:40||achari basa,basa|non_veg
Saleem's Haleem|455|427|lambcooked:80 dalia:25 dalcooked:60 ghee:6 crispyonion:5||haleem,saleems haleem|non_veg
Pulled Mutton Nihari|400|449|nihari:330||mutton nihari,pulled mutton nihari,nihari|non_veg
Parkstreet Chicken|585|957|chickencooked:200 cream:110 cashew:20 butter:20 onion:80||parkstreet chicken,park street chicken|non_veg
Parkstreet Paneer|588|903|paneer:150 cream:110 cashew:20 butter:12 onion:80||parkstreet paneer,park street paneer|veg
Toofani Makhani Paneer|483|906|paneer:170 tomatosauce:120 cream:80 butter:22 cashew:12||toofani makhani paneer,toofani paneer,paneer makhani,paneer butter masala|veg
Kadhai Paneer|483|784|paneer:160 tomatosauce:120 butter:18 oil:12 onion:70 capsicum:50 cream:15||kadhai paneer,kadai paneer|veg
Dal Makhani|385|427|dalcooked:170 rajma:50 butter:12 cream:25||dal makhani|veg
Dal Tadka|400|544|dalcooked:280 ghee:16 oil:6 onion:25||dal tadka|veg
Punjabi Chole|453|650|chickpea:260 oil:18 onion:60 tomato:60||punjabi chole,chole|veg
Mix Veg|410|648|carrot:60 beans:60 peas:50 cauliflower:70 butter:25 cream:60 oil:15 cashew:10 onion:60||mix veg,mixed vegetable curry|veg
Aroraji Punjabi Kadhi (with Rice)|681|1069|curd:200 besan:60 oil:40 rice:250 papadroast:10||punjabi kadhi,aroraji punjabi kadhi,kadhi chawal,kadhi pakoda|veg
Khichdi|623|676|rice:200 dalcooked:170 ghee:16 curd:60 papadroast:10 onion:30||khichdi|veg
Loaded Bajra Khichdi|||bajra:60 drymoong:30 ghee:14 onion:30 carrot:25 papadroast:8 water:200||loaded bajra khichdi,bajra khichdi|veg
Missi Roti with Sarson Ka Saag|||sarson:200 ghee:16 besan:45 atta:45 onion:20 butter:8||sarson ka saag,missi roti with sarson ka saag,missi di roti with sarson ka saag|veg
Nutri Palak with Zaatar Cheese Garlic Naan|||naandough:200 cheese:30 butter:10 spinach:150 soyachunks:30 oil:14 onion:40 water:60||nutri palak,nutri palak with zaatar cheese garlic naan|veg
Chole Bhature|||chickpea:180 oil:14 onion:45 tomato:45 maida:100 oil:24||chole bhature,chole bhatura|veg
China Box (Chicken)|642|787|noodles:330 chickencooked:110 oil:12 capsicum:40 onion:40 carrot:30||china box chicken,chicken china box,china box chicken|non_veg
China Box (Paneer)|642|873|noodles:330 paneer:100 oil:13 capsicum:40 onion:40 carrot:30||china box paneer,paneer china box,china box paneer|veg
China Box (Prawns)|642|735|noodles:330 prawncooked:110 oil:16 capsicum:40 onion:40 carrot:30||china box prawns,prawn china box,china box prawns|non_veg
## biryani
Butter Chicken Biryani|570|819|rice:300 chickencooked:120 tomatosauce:60 cream:25 butter:12||butter chicken biryani|non_veg
Paneer Makhani Biryani|563|889|rice:290 paneer:110 tomatosauce:60 cream:25 butter:12||paneer makhani biryani,paneer biryani|veg
Bhuna Gosht Biryani|840|1222|rice:450 lambcooked:170 oil:15 curd:60 onion:60||bhuna gosht biryani|non_veg
Dum Pukht Mutton Biryani|690|1086|rice:360 lambcooked:140 potato:80 oil:18 curd:40||dum pukht mutton biryani,mutton biryani|non_veg
Lucknowee Mutton Biryani|690|1086|rice:390 lambcooked:150 oil:18 curd:40||lucknowee mutton biryani,lucknowi mutton biryani|non_veg
Dum Pukht Chicken Biryani|570|819|rice:300 chickencooked:130 potato:60 oil:13 curd:30||dum pukht chicken biryani,chicken biryani|non_veg
## meal boxes (not published)
Butter Chicken Biryani Mealbox|||rice:220 chickencooked:80 tomatosauce:80 cream:35 butter:12 maida:40 oil:8 curd:50 fryum:5 choccake:35||butter chicken biryani mealbox,butter chicken biryani meal box|non_veg
Paneer Makhani Biryani Mealbox|||rice:220 paneer:75 tomatosauce:80 cream:35 butter:12 maida:40 oil:8 curd:50 fryum:5 choccake:35||paneer makhani biryani mealbox,paneer makhani biryani meal box|veg
Butter Chicken and Dal Tadka Mealbox|||rice:160 chickencooked:70 tomatosauce:60 cream:25 butter:10 dalcooked:100 ghee:5 maida:40 oil:6 onion:30 choccake:35||butter chicken and dal tadka mealbox,butter chicken mealbox,butter chicken meal box|non_veg
Toofani Paneer and Dal Tadka Mealbox|||rice:160 paneer:70 tomatosauce:60 cream:25 butter:10 dalcooked:100 ghee:5 maida:40 oil:6 onion:30 choccake:35||toofani paneer and dal tadka mealbox,toofani paneer mealbox,toofani paneer meal box|veg
Chicken in Black Pepper Sauce with Hakka Noodles Mealbox|||noodles:180 friedchicken:90 oil:14 cornflour:8 capsicum:40 beans:40 maida:20 cabbage:20 choccake:50||black pepper chicken with hakka noodles mealbox,black pepper chicken noodles meal box|non_veg
Chicken in Black Pepper Sauce with Fried Rice Mealbox|||rice:190 friedchicken:90 oil:16 cornflour:8 capsicum:40 beans:40 maida:20 cabbage:20 choccake:50||black pepper chicken with fried rice mealbox,black pepper chicken rice meal box|non_veg
Paneer in Black Pepper Sauce with Hakka Noodles Mealbox|||noodles:180 paneer:80 oil:16 cornflour:12 capsicum:40 beans:40 maida:20 cabbage:20 choccake:50||black pepper paneer with hakka noodles mealbox,black pepper paneer noodles meal box|veg
Paneer in Black Pepper Sauce with Fried Rice Mealbox|||rice:190 paneer:80 oil:18 cornflour:12 capsicum:40 beans:40 maida:20 cabbage:20 choccake:50||black pepper paneer with fried rice mealbox,black pepper paneer rice meal box|veg
Deconstructed Chicken Shawarma Mealbox|||hummus:60 bread:60 chickencooked:100 fries:70 choccake:50||chicken shawarma mealbox,deconstructed chicken shawarma mealbox,shawarma meal box|non_veg
Peri Peri Chicken with Mexican Rice Mealbox|||chickencooked:110 rice:180 oil:12 rajma:25 corn:20 beans:40 lettuce:30 caesar:15 choccake:50||peri peri chicken with mexican rice mealbox,peri peri chicken mealbox,mexican rice meal box|non_veg
Penne in Curried Vegetables Mealbox|||pasta:180 tomatosauce:80 cream:30 oil:10 beans:40 fries:60 lettuce:30 caesar:15 crouton:8 choccake:50||penne in curried vegetables mealbox,penne veg mealbox,veg pasta meal box|veg
Penne in Curried Chicken Mealbox|||pasta:180 chickencooked:60 tomatosauce:80 cream:30 oil:10 beans:40 fries:60 lettuce:30 caesar:15 crouton:8 choccake:50||penne in curried chicken mealbox,penne chicken mealbox,chicken pasta meal box|non_veg
## tiffins (not published)
Stuffed Aloo Paratha & Chole Tiffin|||atta:80 potato:90 oil:12 chickpea:130 oil:8 onion:40||stuffed aloo paratha and chole tiffin,aloo paratha chole tiffin,aloo paratha tiffin|veg
Chicken Manchurian Fried Rice Tiffin|||rice:220 friedchicken:100 oil:14 cornflour:8 onion:30 capsicum:30 carrot:30||chicken manchurian fried rice tiffin,chicken manchurian rice tiffin|non_veg
Chicken Manchurian Noodles Tiffin|||noodles:220 friedchicken:100 oil:12 cornflour:8 onion:30 capsicum:30 carrot:30||chicken manchurian noodles tiffin|non_veg
Paneer Manchurian Fried Rice Tiffin|||rice:220 paneer:90 oil:18 cornflour:14 onion:30 capsicum:30 carrot:30||paneer manchurian fried rice tiffin,paneer manchurian rice tiffin|veg
Paneer Manchurian Noodles Tiffin|||noodles:220 paneer:90 oil:16 cornflour:14 onion:30 capsicum:30 carrot:30||paneer manchurian noodles tiffin|veg
Chicken Keema Pao Tiffin|||pav:80 chickencooked:120 butter:10 oil:8 onion:50 tomato:40||chicken keema pao tiffin,chicken keema pav,chicken keema pao|non_veg
Kadhai Paneer Tiffin|||rice:200 peas:20 ghee:6 paneer:90 tomatosauce:70 butter:8 oil:8 onion:40 capsicum:30||kadhai paneer tiffin,kadai paneer tiffin|veg
Lahsuni Dal Tadka Chawal Tiffin|||rice:220 dalcooked:180 ghee:14 onion:20||lahsuni dal tadka chawal tiffin,dal tadka tiffin,dal chawal tiffin|veg
Dal Makhani Tiffin|||rice:220 dalcooked:130 rajma:40 butter:12 cream:20 ghee:5||dal makhani tiffin,dal makhani rice tiffin|veg
Kadhi Pakoda Chawal Tiffin|||rice:220 curd:120 besan:35 oil:18 papadroast:8||kadhi pakoda chawal tiffin,kadhi chawal tiffin|veg
## pocket pizzas (not published)
Chicken Tikka Pocket Pizza|||naandough:110 mozzarella:50 chickencooked:55 tomatosauce:30 oil:5||chicken tikka pocket pizza,chicken pocket pizza,chicken tikka pizza|non_veg
Paneer Tikka Pocket Pizza|||naandough:110 mozzarella:50 paneer:50 tomatosauce:30 oil:5||paneer tikka pocket pizza,paneer pocket pizza,paneer tikka pizza|veg
4 Cheese Pocket Pizza|||naandough:110 mozzarella:45 cheese:20 parmesan:8 feta:12 tomatosauce:30 oil:4||4 cheese pocket pizza,four cheese pocket pizza,cheese pocket pizza,4 cheese pizza|veg
Korean Gochujang Chicken Pocket Pizza|||naandough:110 mozzarella:50 chickencooked:55 gochujang:20 oil:5||korean gochujang chicken pocket pizza,gochujang chicken pizza,korean chicken pizza|non_veg
Korean Gochujang Mushroom Pocket Pizza|||naandough:110 mozzarella:50 mushroom:50 gochujang:20 oil:6||korean gochujang mushroom pocket pizza,gochujang mushroom pizza,korean mushroom pizza|veg
## breads and rice
Butter Naan|114|314|naandough:95 butter:6||butter naan|veg
Plain Naan|||naandough:100||plain naan,naan|veg
Garlic Naan|||naandough:102 oil:2||garlic naan|veg
Butter Garlic Naan|||naandough:100 butter:8||butter garlic naan,garlic butter naan|veg
Lachha Paratha|||maida:55 ghee:12 water:18||lachha paratha,laccha paratha|veg
Tandoori Roti|||atta:42 water:14||tandoori roti,roti|veg
Tandoori Butter Roti|||atta:42 butter:5 water:14||tandoori butter roti,butter roti|veg
Steam Rice|||rice:250||steam rice,steamed rice,rice|veg
## desserts and drinks
Basque Cheesecake|135|357|cheesecake:110 berrysauce:12||basque cheesecake,cheesecake|egg
Layer Cake|158|492|choccake:110 darkchoc:15||layer cake,chocolate layer cake,chocolate cake|veg
Kit Kat Shake|||milk:160 icecream:90 kitkat:25 chocsyrup:20||kit kat shake,kitkat shake|veg
Cold Coffee Shake|||milk:180 icecream:90 chocsyrup:20||cold coffee shake,cold coffee|veg
Strawberry Cheesecake Shake|||milk:160 icecream:90 creamcheese:12 biscuit:10 berrysauce:28||strawberry cheesecake shake,strawberry shake|veg
Toblerone Shake|||milk:170 icecream:90 toblerone:35||toblerone shake|veg
Peanut Butter Frappe Shake|||milk:170 icecream:100 peanutbutter:28||peanut butter frappe shake,peanut butter shake|veg
Ferrero Rocher Shake|||milk:160 icecream:90 ferrero:25 chocsyrup:15 chocos:5||ferrero rocher shake,ferrero shake|veg
Lemon Iced Tea|||sugar:24 water:276||lemon iced tea,iced tea|veg
Peach Iced Tea|||sugar:25 water:275||peach iced tea|veg
Berry Iced Tea|||sugar:25 water:275||berry iced tea|veg
Fresh Lime Water (Sweet)|||sugar:20 lemonjuice:20 water:260||fresh lime water,fresh lime water sweet,lime water|veg
Fresh Lime Water (Salted)|||lemonjuice:20 water:280||fresh lime water salted,salted lime water,lime water salted|veg
Sugarcane Juice|||canejuice:300||sugarcane juice|veg
Coconut Water Matcha Latte|||coconutwater:190 coconutmilk:80 matcha:3 sugar:10 water:17||coconut water matcha latte,matcha latte,coconut matcha|veg
"""
BRAND = "SOCIAL"
DRINK = ("Shake", "Iced Tea", "Lime Water", "Juice", "Latte")


def build(entry, per_100, portions, show=False):
    out = []
    for line in _ROWS.strip().splitlines():
        if line.startswith("#"):
            continue
        name, grams, kcal, recipe, n, aliases, diet = line.split("|")
        per, base = per_100(name, recipe)
        w = base
        if grams:
            w = float(grams)
        if kcal:
            cooked = per[0] * base / 100
            scale = float(kcal) / cooked
            if show:
                print(f"{name}: recipe {cooked:.0f}, stated {kcal}, x{scale:.2f}")
            assert 0.85 <= scale <= 1.18, f"{name}: recipe gives {cooked:.0f} kcal, SOCIAL says {kcal}"
            # recipe totals, scaled to the stated calories and spread over the stated weight
            per = [float(kcal) / w * 100] + [round(v * base / w * scale, 2) for v in per[1:]]
        elif grams:
            per = [round(v * base / w, 1) for v in per]
        liquid = any(d in name for d in DRINK)
        bread = name.endswith(("Naan", "Roti", "Paratha")) and " with " not in name
        unit = "glass" if liquid else "piece" if bread else "burger" if name.endswith("Burger") else "box" if "box" in name.lower() or "Box" in name else "bowl" if "Soup" in name or "Ramen" in name else "serving"
        u = "ml" if liquid else "g"
        if n:
            n, one = int(n), w / int(n)
            e = entry(f"{BRAND} {name}", per, portions(f"piece:1 piece (about {one:.0f} g):{one:.2f};plate:1 plate, {n} pieces ({w:.0f} g):{w:.0f};half:Half plate ({w / 2:.0f} g):{w / 2:.0f}"), "", "", diet)
            e["bareKey"] = "plate"
        else:
            spec = f"{unit}:1 {unit} ({w:.0f} {u}):{w:.0f};half:Half ({w / 2:.0f} {u}):{w / 2:.0f}" + ("" if liquid or bread else f";quarter:Shared, a quarter ({w / 4:.0f} g):{w / 4:.0f}")
            e = entry(f"{BRAND} {name}", per, portions(spec), "", "", diet)
        al = [a for a in aliases.split(",") if a]
        bare = [a[1:] for a in al if a[0] == "="]
        al = [a for a in al if a[0] != "="]
        al += [a.replace(" n ", " and ") for a in al if " n " in a]
        e["aliases"] = list(dict.fromkeys(bare + [f"{b} {a}" for b in ("social", "socials") for a in al]))
        e["per100"] = {k: round(v, 1) for k, v in e["per100"].items()}
        out.append({**e, "cat": "chain_qsr", "b": BRAND, **({"stated": "kcal"} if kcal else {})})
    return out

