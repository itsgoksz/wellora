"""Juices and sharbats for add_recipe_dishes.py. Same format: name | weight | ingredient:grams | portions | aliases | replaces | diet

Plain names have no sugar added. Drinks that are nearly always sweetened (aam panna, kokum, guava...) include it.
Thick fruit is blended with water, as juice shops do. 1 ml is counted as 1 g.
"""
# per 100 g: kcal, protein, carbs, fat, fibre.
# "...juice" is strained juice: beetroot from pack labels (29 to 39 kcal), sugarcane from Indian lab figures, apple to tomato from USDA,
# and the other vegetables from their USDA/IFCT raw values with most of the fibre left behind. Fruit is raw, blended whole.
ING = {
    "beetjuice": (33, 0.9, 7.4, 0.1, 0.4), "carrotjuice": (40, 0.9, 9.3, 0.2, 0.8), "applejuice": (46, 0.1, 11.4, 0.1, 0.2), "pineapplejuice": (53, 0.4, 13, 0.1, 0.2),
    "grapejuice": (60, 0.4, 14.8, 0.1, 0.2), "pomjuice": (54, 0.2, 13.1, 0.3, 0.1), "tomatojuice": (17, 0.8, 4.2, 0.1, 0.4), "canejuice": (58, 0.2, 13.1, 0.4, 0),
    "lemonjuice": (22, 0.4, 6.9, 0.2, 0.3), "gingerjuice": (40, 0.9, 8.7, 0.3, 0.5), "amlajuice": (26, 0.4, 5.8, 0.1, 0.5), "karelajuice": (11, 0.7, 1.7, 0.1, 0.5),
    "laukijuice": (13, 0.5, 2.9, 0.1, 0.4), "cucumberjuice": (13, 0.6, 2.8, 0.1, 0.3), "spinachjuice": (16, 2, 1.9, 0.2, 0.5), "celeryjuice": (13, 0.6, 2.6, 0.1, 0.4),
    "petajuice": (12, 0.3, 2.8, 0.1, 0.5), "wheatgrassjuice": (17, 1.8, 2.2, 0.2, 0.3), "aloejuice": (8, 0, 2, 0, 0.3),
    "watermelonpulp": (30, 0.6, 7.6, 0.2, 0.4), "muskmelon": (34, 0.8, 8.2, 0.2, 0.9), "papayapulp": (43, 0.5, 10.8, 0.3, 1.7), "guavapulp": (68, 2.6, 14.3, 1, 5.4),
    "lychee": (66, 0.8, 16.5, 0.4, 1.3), "kiwi": (61, 1.1, 14.7, 0.5, 3), "sapota": (83, 0.4, 20, 1.1, 5.3), "jamunpulp": (60, 0.7, 15.6, 0.2, 0.6), "passionpulp": (97, 2.2, 23.4, 0.7, 10.4),
    "dragonfruit": (57, 0.4, 15.2, 0.1, 3.1), "rawmango": (60, 0.8, 15, 0.4, 1.6), "avocado": (160, 2, 8.5, 14.7, 6.7), "kokum": (60, 1, 14, 0.5, 2), "bael": (137, 1.8, 31.8, 0.3, 2.9),
    "rosesyrup": (290, 0, 72.5, 0, 0),
}

GLASS = "glass:1 glass (about 250 ml):250;small:1 small glass (about 150 ml):150;large:1 large glass (about 350 ml):350"
SHOT = "shot:1 small glass (about 100 ml):100;ml30:30 ml measure:30;glass:1 glass (about 250 ml):250"

_JUICES = """
Beetroot Juice|beetjuice:250|GLASS|beetroot juice,beet root juice,beet juice,chukandar juice,chukandar ka juice,beetroot ka juice
ABC Juice (Apple, Beetroot, Carrot)|applejuice:100 beetjuice:60 carrotjuice:90|GLASS|abc juice,apple beetroot carrot juice,apple beet carrot juice,miracle juice
Carrot Beetroot Juice|carrotjuice:150 beetjuice:100|GLASS|carrot beetroot juice,beetroot carrot juice,carrot and beetroot juice,beetroot and carrot juice,gajar chukandar juice
Carrot Orange Juice|carrotjuice:125 orangejuice:125|GLASS|carrot orange juice,orange carrot juice
Beetroot Pomegranate Juice|beetjuice:125 pomjuice:125|GLASS|beetroot pomegranate juice,pomegranate beetroot juice
Watermelon Juice|watermelonpulp:250|GLASS|watermelon juice,water melon juice,tarbooz juice,tarbuj juice,fresh watermelon juice
Muskmelon Juice|muskmelon:180 sugar:8 water:62|GLASS|muskmelon juice,musk melon juice,kharbuja juice,kirni juice,kirni pazham juice,melon juice
Papaya Juice|papayapulp:150 sugar:8 water:92|GLASS|papaya juice,papita juice
Guava Juice|guavapulp:90 sugar:12 water:148|GLASS|guava juice,amrood juice,pink guava juice,peru juice
Lychee Juice|lychee:130 sugar:8 water:112|GLASS|lychee juice,litchi juice,lichi juice
Kiwi Juice|kiwi:120 sugar:12 water:118|GLASS|kiwi juice,kiwi fruit juice
Strawberry Juice|strawberry:130 sugar:15 water:105|GLASS|strawberry juice,fresh strawberry juice
Chikoo Juice (Sapota)|sapota:120 sugar:8 water:122|GLASS|sapota juice,chikoo juice,chiku juice
Jamun Juice|jamunpulp:90 sugar:12 water:148|GLASS|jamun juice,black plum juice,jamun sharbat
Passion Fruit Juice|passionpulp:60 sugar:18 water:172|GLASS|passion fruit juice,passionfruit juice
Dragon Fruit Juice|dragonfruit:150 sugar:8 water:92|GLASS|dragon fruit juice,dragonfruit juice
Butter Fruit Juice (Avocado, with Milk)|avocado:80 milk:150 sugar:20|GLASS|butterfruit juice,butter fruit juice,avocado juice,butter fruit milkshake,avocado milkshake
Mixed Fruit Juice (Fresh)|orangejuice:60 pineapplejuice:50 applejuice:50 papayapulp:40 sugar:8 water:42|GLASS|mixed fruit juice,mix fruit juice,fruit juice,fresh fruit juice,mixed juice,juice
Sugarcane Juice|canejuice:245 lemonjuice:3 gingerjuice:2|GLASS|sugarcane juice,sugar cane juice,ganne ka juice,ganna juice,ganne ka ras,karumbu juice,kabbina halu,cane juice
Beetroot Juice (with Sugar)|beetjuice:240 sugar:10|GLASS|beetroot juice with sugar,sweet beetroot juice
Carrot Juice (with Sugar)|carrotjuice:240 sugar:10|GLASS|carrot juice with sugar,sweet carrot juice
Watermelon Juice (with Sugar)|watermelonpulp:240 sugar:10|GLASS|watermelon juice with sugar,sweet watermelon juice
Pineapple Juice (with Sugar)|pineapplejuice:240 sugar:10|GLASS|pineapple juice with sugar,sweet pineapple juice
Grape Juice (with Sugar)|grapejuice:240 sugar:10|GLASS|grape juice with sugar,sweet grape juice
Orange Juice (with Sugar)|orangejuice:240 sugar:10|GLASS|orange juice with sugar,sweet orange juice
Apple Juice (with Sugar)|applejuice:240 sugar:10|GLASS|apple juice with sugar
Pomegranate Juice (with Sugar)|pomjuice:240 sugar:10|GLASS|pomegranate juice with sugar,anar juice with sugar
Green Juice (Spinach, Cucumber, Apple)|spinachjuice:50 cucumberjuice:100 applejuice:80 lemonjuice:15 gingerjuice:5|GLASS|green juice,palak juice with apple,detox juice,spinach apple juice,green detox juice
Spinach Juice|spinachjuice:200 lemonjuice:10 water:40|GLASS|spinach juice,palak juice
Cucumber Juice|cucumberjuice:240 lemonjuice:10|GLASS|cucumber juice,kheera juice,cucumber mint juice
Celery Juice|celeryjuice:250|GLASS|celery juice
Bottle Gourd Juice (Lauki)|laukijuice:245 lemonjuice:5|GLASS|lauki juice,bottle gourd juice,dudhi juice,doodhi juice,sorakaya juice,lauki ka juice
Bitter Gourd Juice (Karela)|karelajuice:95 lemonjuice:5|SHOT|karela juice,bitter gourd juice,bittergourd juice,pavakkai juice,karela ka juice
Ash Gourd Juice|petajuice:245 lemonjuice:5|GLASS|ash gourd juice,ashgourd juice,white petha juice,petha juice,winter melon juice,neer poosanikai juice
Amla Juice (Undiluted)|amlajuice:100|SHOT|amla juice,gooseberry juice,nellikai juice,indian gooseberry juice,amla ka juice
Aloe Vera Juice (Unsweetened)|aloejuice:100|SHOT|aloe vera juice,aloevera juice,aloe juice
Wheatgrass Juice|wheatgrassjuice:100|SHOT|wheatgrass juice,wheat grass juice,wheatgrass shot
Ginger Shot (Ginger and Lemon)|gingerjuice:30 lemonjuice:30|shot:1 shot (about 60 ml):60;two:2 shots (about 120 ml):120|ginger shot,ginger lemon shot,ginger juice
Aam Panna|rawmango:60 sugar:20 water:170|GLASS|aam panna,aam ka panna,raw mango juice,mango panna,aam jhora,kairi panha,mavinakayi juice
Kokum Sharbat|kokum:25 sugar:20 water:205|GLASS|kokum sharbat,kokum juice,kokam sharbat,kokam juice,kokum sherbet,punarpuli juice
Bael Sharbat (Wood Apple)|bael:70 sugar:12 water:168|GLASS|bel sharbat,bael sharbat,bael juice,bel juice,bel ka sharbat,bel pana
Rose Sharbat|rosesyrup:35 water:215|GLASS|rose sharbat,rooh afza,rooh afza sharbat,roohafza,rose sherbet,rose syrup drink
Rose Milk|milk:220 rosesyrup:30|GLASS|rose milk,rooh afza milk,roohafza milk
"""


def _row(line):
    name, inside, ports, aliases = line.split("|")
    w = round(sum(float(x.split(":")[1]) for x in inside.split()))
    return f"{name}|{w}|{inside}|{ports.replace('GLASS', GLASS).replace('SHOT', SHOT)}|{aliases}||veg"


DISHES = "\n## juices and sharbats\n" + "\n".join(_row(x) for x in _JUICES.strip().splitlines()) + "\n"

# everyday Indian names for juices that were already there
ALIASES = [("Pomegranate Juice", None, "anar juice"), ("Pomegranate Juice", None, "anar ka juice"), ("Carrot Juice", None, "gajar juice"), ("Carrot Juice", None, "gajar ka juice"),
           ("Grape Juice", None, "angoor juice"), ("Grape Juice", None, "grapes juice"), ("Grape Juice", None, "black grape juice"), ("Pineapple Juice", None, "ananas juice"), ("Tomato Juice", None, "tamatar juice")]
