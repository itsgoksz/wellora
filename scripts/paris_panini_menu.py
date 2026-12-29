"""
Paris Panini (Bengaluru) menu for add_recipe_dishes.py. Menu read on 29 Dec 2026 from the printed menu on EazyDiner
(Koramangala) and the Zomato listing (Indiranagar). The restaurant publishes NO calories: every value is an estimate from
the ingredients it lists.

What the estimate is tied to:
  * bread: "5 inch or 10 inch" (half / full), protein focaccia "10 g protein per half"
  * protein in a full panini on that bread, as the restaurant states: Aime 56 g, Patrick 68, Michel 66, Mathieu 60, Julie 58,
    Andre 75, Bastien 86. The filling weights below are the ones that give those numbers.
Fries, wedges, rings and wings are WITHOUT the dip, which is its own entry, because people rarely finish it.

name | ingredient:grams | portions (% = total weight) | aliases | diet
"""

ING = {
    "focaccia": (268, 13.3, 44, 4, 4), "feta": (265, 14.2, 4.1, 21.3, 0), "sundried": (213, 5.1, 23.3, 14.1, 5.8), "aioli": (600, 1.2, 4, 64, 0),
    "pesto": (450, 5, 6, 45, 2), "tapenade": (250, 1.5, 6, 25, 3), "hummus": (230, 7.5, 15, 16, 5), "tortilla": (305, 8, 50, 8, 3),
    "pepperoni": (480, 20, 2, 43, 0), "bacon": (540, 37, 1.4, 42, 0), "pastrami": (147, 21.5, 1, 6.3, 0), "lambcooked": (270, 25, 0, 19, 0),
    "friedchicken": (260, 20, 14, 14, 0.7), "fries": (312, 3.4, 41, 15, 3.8), "rings": (330, 4.5, 38, 18, 2.5), "crispyonion": (580, 6, 40, 44, 5),
    "cheesesauce": (200, 9, 6, 15.5, 0), "ketchup": (110, 1, 26, 0.1, 0.3), "crouton": (430, 11, 63, 15, 4), "caesar": (500, 2.5, 4, 53, 0),
    "vinaigrette": (450, 0, 3, 48.5, 0), "watermelon": (30, 0.6, 7.6, 0.2, 0.4), "zucchini": (17, 1.2, 3.1, 0.3, 1), "ricotta": (174, 11.3, 3, 13, 0),
    "chilli": (150, 1.5, 12, 11, 2), "wing": (254, 24, 0, 17, 0), "prawncooked": (99, 24, 0.2, 0.3, 0), "broccoli": (35, 2.4, 7.2, 0.4, 3.3),
    "mascarpone": (430, 4.5, 4, 44, 0), "pistasauce": (550, 13, 45, 36, 5), "gravy": (45, 2, 4, 2.3, 0.2), "tahini": (595, 17, 21, 54, 9),
    "apple": (52, 0.3, 13.8, 0.2, 2.4), "skimfoam": (61, 3.2, 4.8, 3.3, 0), "berrysauce": (180, 0.4, 44, 0.2, 1.5), "matcha": (324, 30, 39, 5, 38),
}

# half = 5 inch. Fillings are per half.
PAN = "half:Half panini, 5 inch (about % g):1;full:Full panini, 10 inch (about % g):2"
WRAP = "wrap:1 wrap (about % g):1;half:1/2 wrap (about % g):0.5"
SERV = "serving:1 serving (about % g):1;half:1/2 serving (about % g):0.5"
PLATE = "plate:1 plate (about % g):1;half:1/2 plate (about % g):0.5"
GLASS = "glass:1 glass (about % ml):1;half:1/2 glass (about % ml):0.5"
CUP = "cup:1 cup (about % ml):1;half:1/2 cup (about % ml):0.5"

FILL = {
    "Aime (Spicy Peri-Peri Chicken Panini)": ("chickencooked:64 aioli:14 onion:10 lettuce:10", "aime,aime 2.0,peri peri chicken panini,spicy peri peri chicken panini", "non_veg"),
    "Michel (Chicken & Mozzarella Panini)": ("chickencooked:64 mozzarella:23 aioli:14 onion:10", "michel,chicken mozzarella panini,chicken mozza panini", "non_veg"),
    "Patrick (Mustard Chicken & Egg Panini)": ("chickencooked:62 egg:48 aioli:12 pesto:3 crispyonion:5", "patrick,chicken egg panini,chicken and egg panini", "non_veg"),
    "Mathieu (French Dipped Chicken Panini)": ("chickencooked:66 gravy:60 rings:10 aioli:14 onion:10 lettuce:10", "mathieu,matthieu,french dip chicken panini,french dipped chicken panini", "non_veg"),
    "Julie (Herbed Paneer & Bell Pepper Panini)": ("paneer:74 mozzarella:23 capsicum:20 rings:10 pesto:8 aioli:8", "julie,herbed paneer panini,paneer bell pepper panini", "veg"),
    "Andre (Lamb & Pepperoni Panini)": ("lambcooked:58 pepperoni:38 mozzarella:23 aioli:14 onion:10 lettuce:10", "andre,lamb pepperoni panini,lamb and pepperoni panini", "non_veg"),
    "Bastien (Pork Pastrami & Mozzarella Panini)": ("pastrami:130 mozzarella:23 aioli:14 cucumber:12", "bastien,pastrami panini,pork pastrami panini", "non_veg"),
}
CLASSIC_ONLY = {
    "Gaston (Buffalo Fried Chicken Panini)": ("friedchicken:75 aioli:14 onion:10 lettuce:10 capsicum:5", "gaston,buffalo chicken panini,buffalo fried chicken panini", "non_veg"),
    "Hugo (Fried Chicken & Mozzarella Panini)": ("friedchicken:75 mozzarella:23 sundried:8 aioli:14 onion:10 lettuce:10", "hugo,fried chicken panini,fried chicken mozzarella panini", "non_veg"),
    "Laura (Mozzarella & Basil Pesto Panini)": ("mozzarella:50 pesto:18 sundried:14", "laura,pesto panini,mozzarella pesto panini,basil pesto panini", "veg"),
    "Sophie (Feta & Olives Panini)": ("olive:28 feta:32 cucumber:18 crispyonion:5 aioli:14", "sophie,feta olive panini,feta and olives panini", "veg"),
    "Olivia (Mushroom & Feta Panini)": ("mushroom:50 feta:32 rings:10 tapenade:15 oil:2", "olivia,mushroom feta panini,mushroom panini", "veg"),
    "Estelle (Veggies & Mozzarella Panini)": ("zucchini:35 capsicum:25 mozzarella:35 tapenade:15 onion:10 oil:2", "estelle,roasted veggies panini,veggies mozzarella panini", "veg"),
    "Vegan Estelle (Veggies & Olive Tapenade Panini)": ("zucchini:45 capsicum:35 tapenade:18 onion:10 oil:2", "vegan estelle,vegan panini", "veg"),
    "Colette (Roasted Mushroom & Veggies Panini)": ("mushroom:45 zucchini:30 capsicum:22 onion:10 pesto:18 oil:2", "colette,vegan colette,mushroom veggies panini", "veg"),
    "Franck (Deviled Egg & Sriracha Panini)": ("egg:75 mayo:8 sundried:8 rings:10 aioli:12", "franck,deviled egg panini,egg panini", "egg"),
    "Victor (Lamb & Garlic Aioli Panini)": ("lambcooked:75 aioli:14 onion:10 capsicum:5 lettuce:10", "victor,lamb panini,lamb aioli panini", "non_veg"),
    "Jacques (Butter Garlic Prawns Panini)": ("prawncooked:55 butter:6 sundried:8 aioli:14 rings:10 lettuce:10", "jacques,prawn panini,garlic prawns panini", "non_veg"),
    "Jean (Bacon & Feta Panini)": ("bacon:28 feta:30 crispyonion:5 aioli:14 lettuce:10", "jean,bacon feta panini,bacon panini", "non_veg"),
    "Leon (Pepperoni & Mozzarella Panini)": ("pepperoni:38 mozzarella:28 rings:10 aioli:14", "leon,pepperoni panini,pork pepperoni panini", "non_veg"),
}

REST = f"""
## wraps
Spicy Peri-Peri Chicken Wrap|tortilla:80 chickencooked:80 aioli:16 onion:15 lettuce:20|{WRAP}|peri peri chicken wrap|non_veg
Peri-Peri Chicken & Mozzarella Wrap|tortilla:80 chickencooked:75 mozzarella:28 aioli:16 onion:15 lettuce:20|{WRAP}|chicken mozzarella wrap|non_veg
Fried Chicken & Mozzarella Wrap|tortilla:80 friedchicken:85 mozzarella:28 sundried:10 aioli:15 onion:12 lettuce:20|{WRAP}|fried chicken wrap|non_veg
Fried Chicken & Hummus Wrap|tortilla:80 friedchicken:85 hummus:35 sundried:10 chilli:10 onion:12 lettuce:20|{WRAP}|chicken hummus wrap|non_veg
Buffalo Fried Chicken & Jalapeno Wrap|tortilla:80 friedchicken:90 aioli:16 capsicum:8 onion:12 lettuce:20|{WRAP}|buffalo chicken wrap|non_veg
Chicken & Egg Wrap|tortilla:80 chickencooked:70 egg:50 aioli:12 pesto:3 crispyonion:6 lettuce:20|{WRAP}||non_veg
Chicken Caesar Wrap|tortilla:80 chickencooked:75 olive:12 sundried:8 crouton:8 caesar:20 lettuce:30|{WRAP}||non_veg
French Dipped Chicken Wrap|tortilla:80 chickencooked:75 gravy:60 rings:12 aioli:14 onion:12 lettuce:20|{WRAP}||non_veg
Deviled Egg & Sriracha Wrap|tortilla:80 egg:90 mayo:8 sundried:10 rings:12 aioli:12 lettuce:20|{WRAP}||egg
Egg Caesar Wrap|tortilla:80 egg:75 olive:12 sundried:8 crouton:8 caesar:20 lettuce:30|{WRAP}||egg
Bacon Caesar Wrap|tortilla:80 bacon:30 olive:12 sundried:8 crouton:8 caesar:20 lettuce:30|{WRAP}||non_veg
Bacon & Feta Wrap|tortilla:80 bacon:30 feta:35 crispyonion:6 aioli:14 lettuce:20|{WRAP}||non_veg
Lamb & Pepperoni Wrap|tortilla:80 lambcooked:62 pepperoni:38 mozzarella:25 aioli:14 onion:12 lettuce:20|{WRAP}||non_veg
Lamb & Aioli Wrap|tortilla:80 lambcooked:85 aioli:16 onion:15 capsicum:8 lettuce:20|{WRAP}|lamb wrap|non_veg
Prawns & Aioli Wrap|tortilla:80 prawncooked:65 butter:6 sundried:10 rings:12 aioli:16 lettuce:20|{WRAP}|prawn wrap|non_veg
Herbed Paneer & Bell Pepper Wrap|tortilla:80 paneer:80 mozzarella:23 capsicum:25 rings:10 pesto:8 aioli:8 lettuce:20|{WRAP}|herbed paneer wrap|veg
Roasted Veggies & Mozzarella Wrap|tortilla:80 zucchini:45 capsicum:35 mozzarella:38 tapenade:18 onion:12 lettuce:20 oil:3|{WRAP}|vegan veggies wrap|veg
Mushroom & Feta Wrap|tortilla:80 mushroom:65 feta:38 rings:12 tapenade:18 lettuce:20 oil:3|{WRAP}||veg
Roasted Mushroom & Veggies Wrap|tortilla:80 mushroom:60 zucchini:35 capsicum:28 pesto:20 onion:12 lettuce:20 oil:3|{WRAP}|vegan mushroom wrap|veg
Hummus & Bell Pepper Wrap|tortilla:80 hummus:60 sundried:12 capsicum:35 chilli:10 rings:12 lettuce:20|{WRAP}|hummus wrap,vegan hummus wrap|veg
Hummus & Olives Wrap|tortilla:80 hummus:60 olive:28 cucumber:25 chilli:10 rings:12 lettuce:20|{WRAP}|hummus olive wrap|veg
## fries and sides, dips not included
Classic Salted Fries (No Dip)|fries:150|{SERV}|fries,french fries,salted fries,classic fries,regular fries|veg
Cajun Spiced Fries (No Dip)|fries:150 cornflour:3|{SERV}|cajun fries,peri peri fries,masala fries,spicy fries,peri peri french fries|veg
Cheese Fries|fries:150 cheesesauce:60|{SERV}|cheese fries,fries with cheese dip,fries with cheese|veg
Loaded Peri-Peri Chicken Fries|fries:150 chickencooked:70 crispyonion:8 cheesesauce:50|{SERV}|peri peri chicken fries,peri peri chicken on fries,loaded chicken fries|non_veg
Loaded Crispy Chicken Fries|fries:150 friedchicken:75 crispyonion:8 cheesesauce:50|{SERV}|crispy chicken on fries,crispy chicken fries|non_veg
Loaded Bacon Fries|fries:150 bacon:35 crispyonion:8 cheesesauce:50|{SERV}|bacon on fries,bacon fries|non_veg
Spiced Potato Wedges (No Dip)|rawpotato:230 oil:16 parmesan:8|{SERV}|potato wedges,wedges|veg
Onion Rings (No Dip)|rings:140|{SERV}|onion rings|veg
Jalapeno & Cheese Poppers (No Dip)|cheese:33 breadcrumb:24 capsicum:18 maida:5 oil:10|piece:1 popper (about % g):0.3334;three:3 poppers (about % g):1;six:6 poppers (about % g):2|jalapeno poppers,cheese poppers,poppers|veg
Corn Ribs (No Dip)|corn:170 butter:8 oil:6|plate:1 plate, 6 pieces (about % g):1;half:3 pieces (about % g):0.5|corn ribs|veg
Broccoli AOP|broccoli:200 oil:18 sundried:15 parmesan:10|{PLATE}|broccoli aglio olio,garlic broccoli|veg
Butter Garlic Mushrooms with Bread|mushroom:180 butter:18 paninibread:50|{PLATE}|butter garlic mushroom,garlic mushrooms|veg
Butter Garlic Prawns with Bread|prawncooked:120 butter:20 paninibread:50|{PLATE}|butter garlic prawns,garlic prawns|non_veg
Fried Chicken Strips (No Dip)|friedchicken:120|piece:1 strip (about % g):0.3334;three:3 strips (about % g):1;six:6 strips (about % g):2|chicken strips,chicken tenders|non_veg
Blackened BBQ Chicken Wings (No Dip)|wing:170 ketchup:30 oil:3|{PLATE}|bbq chicken wings,chicken wings,bbq wings|non_veg
Chicken Wings AOP (No Dip)|wing:170 oil:12|{PLATE}|aglio olio chicken wings,chicken wings aglio olio|non_veg
Chilli Honey Chicken Wings (No Dip)|wing:170 honey:22 oil:4|{PLATE}|honey chicken wings,chilli honey wings|non_veg
Hummus with Olives & Toasted Bread|hummus:120 olive:30 chilli:20 paninibread:70|{PLATE}|hummus and bread,hummus with bread,hummus toasted bread|veg
Hummus with Chicken & Toasted Bread|hummus:120 chickencooked:70 chilli:20 paninibread:70|{PLATE}|chicken hummus,hummus chicken|non_veg
Garlic Aioli Dip|aioli:30|tub:1 tub (about % g):1;tbsp:1 tbsp (about % g):0.5|garlic aioli,garlic mayo,roasted garlic mayo,basil mayo,basil aioli,sriracha aioli|egg
Homemade Ketchup Dip|ketchup:30|tub:1 tub (about % g):1;tbsp:1 tbsp (about % g):0.5|homemade ketchup,ketchup|veg
Cheese Dip|cheesesauce:50|tub:1 tub (about % g):1;tbsp:1/4 tub (about % g):0.25|cheese sauce,cheese dip|veg
Chunky Chilli Dip|chilli:40|tub:1 tub (about % g):1;tbsp:1/3 tub (about % g):0.33|chunky chilli,chilli dip|veg
French Dip (Chicken Jus)|gravy:80|tub:1 bowl (about % g):1;half:1/2 bowl (about % g):0.5|french dip|non_veg
## salads and soups
Caesar Salad (Veg)|lettuce:120 olive:20 sundried:15 parmesan:12 crouton:20 caesar:35|{PLATE}|caesar salad,veg caesar salad|egg
Caesar Salad (Chicken)|lettuce:120 chickencooked:80 olive:20 sundried:15 parmesan:12 crouton:20 caesar:35|{PLATE}|chicken caesar salad|non_veg
Greek Salad (Veg)|lettuce:80 feta:45 capsicum:35 onion:20 cucumber:60 olive:25 sundried:15 vinaigrette:25|{PLATE}|greek salad|veg
Greek Salad (Chicken)|lettuce:80 chickencooked:80 feta:45 capsicum:35 onion:20 cucumber:60 olive:25 sundried:15 vinaigrette:25|{PLATE}|chicken greek salad|non_veg
Watermelon & Feta Salad|watermelon:200 feta:45 olive:20 sundried:12 almond:8 honey:8|{PLATE}|watermelon feta salad,watermelon salad|veg
Truffled Mushroom Soup with Bread|mushroom:110 cream:45 milk:60 onion:20 butter:8 oil:3 feta:10 paninibread:40 water:80|full:1 full portion (about % g):1;half:1 half portion (about % g):0.5|truffle mushroom soup,mushroom soup|veg
Truffled Mushroom Soup with Chicken|mushroom:110 cream:45 milk:60 onion:20 butter:8 oil:3 feta:10 chickencooked:50 paninibread:40 water:80|full:1 full portion (about % g):1;half:1 half portion (about % g):0.5|chicken mushroom soup|non_veg
Minestrone Soup with Bread|tomatosauce:120 carrot:25 zucchini:30 beans:20 pasta:50 oil:6 parmesan:4 paninibread:40 water:90|full:1 full portion (about % g):1;half:1 half portion (about % g):0.5|minestrone,minestrone soup|veg
Minestrone Soup with Chicken|tomatosauce:120 carrot:25 zucchini:30 beans:20 pasta:50 oil:6 parmesan:4 chickencooked:50 paninibread:40 water:90|full:1 full portion (about % g):1;half:1 half portion (about % g):0.5|chicken minestrone|non_veg
## pasta
Penne Rosa|pasta:210 tomatosauce:90 cream:45 oil:8 zucchini:25 capsicum:20 olive:12 parmesan:8|{PLATE}|penne rosa,pink sauce pasta,rosa pasta|veg
Penne Rosa (Chicken)|pasta:210 tomatosauce:90 cream:45 oil:8 zucchini:25 capsicum:20 olive:12 parmesan:8 chickencooked:60|{PLATE}|penne rosa chicken,pink sauce chicken pasta|non_veg
Penne Arrabbiata|pasta:210 tomatosauce:130 oil:14 zucchini:25 capsicum:20 olive:12 parmesan:8|{PLATE}|penne arrabiata,arrabiata pasta,red sauce pasta|veg
Penne Arrabbiata (Chicken)|pasta:210 tomatosauce:130 oil:14 zucchini:25 capsicum:20 olive:12 parmesan:8 chickencooked:60|{PLATE}|chicken arrabiata,red sauce chicken pasta|non_veg
Penne Alfredo|pasta:210 cream:75 milk:40 butter:10 parmesan:20 zucchini:25 capsicum:20 olive:12|{PLATE}|alfredo pasta,white sauce pasta,alfredo|veg
Penne Alfredo (Chicken)|pasta:210 cream:75 milk:40 butter:10 parmesan:20 zucchini:25 capsicum:20 olive:12 chickencooked:60|{PLATE}|chicken alfredo,white sauce chicken pasta|non_veg
Wild Mushroom Penne|pasta:210 mushroom:70 cream:60 milk:30 butter:8 sundried:12 parmesan:12|{PLATE}|penne mushroom,mushroom pasta|veg
Wild Mushroom Penne (Chicken)|pasta:210 mushroom:70 cream:60 milk:30 butter:8 sundried:12 parmesan:12 chickencooked:60|{PLATE}|chicken mushroom pasta|non_veg
Fettuccine Aglio Olio|pasta:220 oil:22 sundried:15 olive:15 capsicum:20 parmesan:10|{PLATE}|aglio olio,aglio olio pasta,fettuccine aglio olio peperoncino|veg
Fettuccine Aglio Olio (Chicken)|pasta:220 oil:22 sundried:15 olive:15 capsicum:20 parmesan:10 chickencooked:60|{PLATE}|chicken aglio olio|non_veg
Fettuccine al Pesto|pasta:220 pesto:45 capsicum:20 olive:15 sundried:15 parmesan:10|{PLATE}|pesto pasta,fettuccine pesto|veg
Fettuccine al Pesto (Chicken)|pasta:220 pesto:45 capsicum:20 olive:15 sundried:15 parmesan:10 chickencooked:60|{PLATE}|chicken pesto pasta|non_veg
Spinach & Ricotta Ravioli|pasta:130 ricotta:70 spinach:40 tomatosauce:80 cream:25 oil:8 parmesan:10|plate:1 plate, 7 pieces (about % g):1;half:1/2 plate (about % g):0.5|ravioli,ricotta ravioli|veg
Popo's Lasagna|pasta:150 tomatosauce:120 zucchini:50 capsicum:30 mozzarella:40 parmesan:15 oil:12 milk:40 maida:5|{PLATE}|lasagna,veg lasagna,popos lasagna|veg
Classic Mac & Cheese|pasta:200 cheesesauce:140 breadcrumb:6|bowl:1 bowl (about % g):1;half:1/2 bowl (about % g):0.5|mac and cheese,mac n cheese,classic mac and cheese|veg
Mac & Cheese with Sun-dried Tomatoes|pasta:200 cheesesauce:140 breadcrumb:6 sundried:20|bowl:1 bowl (about % g):1;half:1/2 bowl (about % g):0.5|sun dried tomato mac and cheese|veg
Mac & Cheese with Truffled Mushrooms|pasta:200 cheesesauce:140 breadcrumb:6 mushroom:50 oil:5|bowl:1 bowl (about % g):1;half:1/2 bowl (about % g):0.5|truffle mac and cheese,mushroom mac and cheese|veg
Mac & Cheese with Chicken|pasta:200 cheesesauce:140 breadcrumb:6 chickencooked:60|bowl:1 bowl (about % g):1;half:1/2 bowl (about % g):0.5|chicken mac and cheese|non_veg
Mac & Cheese with Bacon|pasta:200 cheesesauce:140 breadcrumb:6 bacon:30|bowl:1 bowl (about % g):1;half:1/2 bowl (about % g):0.5|bacon mac and cheese|non_veg
## crepes (eggless, with one scoop of vanilla ice cream) and desserts
Nutella Crepe with Ice Cream|maida:25 milk:55 butter:8 sugar:4 nutella:45 whipcream:25 almond:4 icecream:55|{PLATE}|nutella crepe,crepe|veg
Dark Chocolate Crepe with Ice Cream|maida:25 milk:55 butter:8 sugar:4 darkchoc:30 cream:15 whipcream:25 almond:4 icecream:55|{PLATE}|dark chocolate crepe,chocolate crepe|veg
Salted Caramel & Biscuit Crepe with Ice Cream|maida:25 milk:55 butter:8 sugar:4 caramel:45 biscuit:15 whipcream:25 icecream:55|{PLATE}|salted caramel crepe,caramel crepe,caramel biscuit crepe|veg
Traditional Tiramisu|mascarpone:55 egg:15 sugar:18 biscuit:22 milk:15 cocoa:2 icecream:35|{SERV}|tiramisu|egg
Dark Chocolate Torte with Ice Cream|darkchoc:40 butter:18 egg:18 sugar:12 almond:8 whipcream:15 icecream:55|{SERV}|chocolate torte,dark chocolate torte|egg
Apple Crumble Cake with Ice Cream|maida:26 sugar:20 butter:18 egg:14 apple:40 almond:5 whipcream:15 icecream:55|{SERV}|apple crumble cake,apple crumble|egg
Banana Choco Walnut Cake with Ice Cream|maida:26 sugar:18 oil:12 egg:12 banana:30 darkchoc:8 walnut:6 icecream:55|{SERV}|banana walnut cake,banana choco walnut cake|egg
Chunky Chocolate Cookie|maida:27 butter:18 sugar:22 darkchoc:20 egg:6|piece:1 cookie (about % g):1;half:1/2 cookie (about % g):0.5|chocolate cookie,chunky cookie,cookie|egg
Salted Caramel Cream Cup with Biscuits|caramel:45 whipcream:25 biscuit:35|cup:1 cup with 5 biscuits (about % g):1;half:1/2 cup (about % g):0.5|caramel cream cup,salted caramel cup|veg
## shakes, hot chocolate and drinks
European Hot Chocolate|milk:180 darkchoc:35 cream:15 sugar:8 biscuit:8|{CUP}|hot chocolate|veg
Cold Chocolate|milk:220 darkchoc:35 cream:15 sugar:10|{GLASS}|cold chocolate|veg
Oreo & Chocolate Shake|milk:160 icecream:110 biscuit:30 darkchoc:12 sugar:5|{GLASS}|oreo shake,oreo chocolate shake|veg
Strawberry Cheesecake Shake|milk:160 icecream:110 biscuit:25 berrysauce:30 cream:10|{GLASS}|strawberry cheesecake shake,strawberry shake|veg
French Vanilla Biscuit Shake|milk:160 icecream:120 biscuit:30 sugar:5|{GLASS}|vanilla biscuit shake,vanilla shake|veg
Salted Pistachio Shake|milk:160 icecream:120 pistasauce:28|{GLASS}|pistachio shake,pista shake|veg
Classic Cold Coffee|milk:200 icecream:50 sugar:14|{GLASS}|cold coffee|veg
Flavoured Cold Coffee (Caramel, Hazelnut, Vanilla, Irish)|milk:200 icecream:50 sugar:22|{GLASS}|caramel cold coffee,hazelnut cold coffee,vanilla cold coffee,irish cold coffee|veg
Mocha Cold Coffee|milk:200 icecream:50 sugar:12 darkchoc:18|{GLASS}|mocha cold coffee|veg
Iced Tea (Lemon or Peach)|sugar:22 water:300|{GLASS}|iced tea,lemon iced tea,peach iced tea|veg
Virgin Pina Colada|coconut:10 orangejuice:150 sugar:16 milk:40 water:80|{GLASS}|pina colada,virgin pina colada|veg
Virgin Mojito|sugar:22 mint:4 water:300|{GLASS}|virgin mojito,mojito,watermelon mojito|veg
Homemade Ginger Ale|sugar:22 water:300|{GLASS}|ginger ale|veg
Watermelon & Mint Juice (No Added Sugar)|watermelon:300 mint:3|{GLASS}|watermelon juice,watermelon mint juice|veg
Cafe Latte (No Sugar)|milk:210 water:35|{CUP}|cafe latte,latte,iced latte|veg
Cappuccino (No Sugar)|milk:150 water:35|{CUP}|cappuccino,iced cappuccino|veg
Flat White (No Sugar)|milk:140 water:40|{CUP}|flat white|veg
Mocha|milk:180 darkchoc:18 sugar:6 water:35|{CUP}|mocha|veg
Spanish Latte|milk:180 condensed:30 water:35|{CUP}|spanish latte,iced spanish latte|veg
Matcha Latte (Classic, No Sugar)|milk:220 matcha:3|{CUP}|matcha latte,matcha,classic matcha,iced matcha|veg
Flavoured Matcha (Vanilla, Hazelnut, Mango, Berry)|milk:210 matcha:3 sugar:18|{CUP}|vanilla matcha,hazelnut matcha,mango matcha,berry matcha|veg
"""
BRAND = "Paris Panini"


def rows():
    """(name, ingredients, portions, aliases, diet) for every item."""
    out = []
    for name, (fill, al, diet) in {**FILL, **CLASSIC_ONLY}.items():
        out.append((name, "paninibread:75 " + fill, PAN, [a if "panini" in a else a + " panini" for a in al.split(",")], diet))
    for name, (fill, al, diet) in FILL.items():  # same filling on protein focaccia
        first = al.split(",")[0]
        out.append(("Protein " + name, "focaccia:75 " + fill, PAN, [f"protein {first}", f"protein {first} panini"], diet))
    for line in REST.strip().splitlines():
        if not line.startswith("#"):
            name, ing, ports, al, diet = line.split("|")
            out.append((name, ing, ports, [a for a in al.split(",") if a], diet))
    return out
