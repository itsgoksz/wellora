"""Matka kulfi, wedding food and regional Indian dishes for add_recipe_dishes.py.

name | cooked weight g (blank = sum) | ingredient:grams | portion | aliases | diet
Portions: pc45 = pieces of 45 g; pl40x6 = a plate of 6 pieces of 40 g; plate300, pot140, glass250, bowl200, serving150 = one of those; @name = a set from add_recipe_dishes.py
Curries count only the oil that stays in the dish, fried food only the oil it absorbs.
"""
import re

# per 100 g: kcal, protein, carbs, fat, fibre (USDA FoodData Central / IFCT 2017, or this app's own entry for a ready dish)
ING = {
    "kulfi": (200, 5, 20, 11, 0.2), "pista": (560, 20, 28, 45, 10), "gulkand": (300, 0.5, 74, 0.1, 1), "rabri": (250, 7, 22, 15, 0), "jalebi": (400, 2, 68, 14, 0.5),
    "gulabjamun": (320, 5, 50, 11, 0.5), "gajarhalwa": (200, 3.5, 25, 10, 2), "ashgourd": (13, 0.4, 3, 0.2, 2.9), "fig": (249, 3.3, 63.9, 0.9, 9.8), "grapes": (69, 0.7, 18.1, 0.2, 0.9),
    "pineapple": (50, 0.5, 13.1, 0.1, 1.4), "sweetpotato": (86, 1.6, 20.1, 0.1, 3), "vatana": (118, 8.3, 21, 0.4, 8.3), "parwal": (24, 2, 4.1, 0.3, 3), "tindora": (18, 1.2, 3.1, 0.1, 1.6),
    "gawar": (30, 3.2, 5, 0.4, 4), "turnip": (28, 0.9, 6.4, 0.1, 1.8), "poppy": (525, 18, 28.1, 41.6, 19.5), "pork": (240, 17, 0, 19, 0), "brain": (122, 10.4, 0.8, 8.6, 0), "duck": (200, 18, 0, 14, 0),
    "crab": (87, 18, 0, 1.1, 0), "bananaflower": (51, 1.6, 9.9, 0.6, 5.7), "rawjackfruit": (55, 2.6, 10, 0.3, 4), "drysoy": (446, 36, 30, 20, 9), "horsegram": (321, 22, 57, 0.5, 5), "pomegranate": (83, 1.7, 18.7, 1.2, 4), "yamraw": (118, 1.5, 27.9, 0.2, 4.1), "mustard": (508, 26, 28, 36, 12),
}

_ROWS = """
## kulfi and ice desserts
Chocolate Matka Kulfi||kulfi:100 chocsyrup:22 biscuit:8 almond:10 cocoa:2|pot142|chocolate matka kulfi,choco matka kulfi,choclate matka kulfi,chocolate mutka kulfi,chocolate kulfi matka,matka kulfi chocolate,chocolate pot kulfi,chocolate kulfi pot,choco kulfi|veg
Matka Kulfi (Malai)||kulfi:106 almond:2 pista:2|pot110|matka kulfi,malai matka kulfi,kulfi matka,pot kulfi,kulhad kulfi,mutka kulfi,clay pot kulfi|veg
Kesar Pista Matka Kulfi||kulfi:104 pista:6|pot110|kesar pista matka kulfi,kesar matka kulfi,pista matka kulfi|veg
Mango Matka Kulfi||kulfi:88 mango:30 sugar:2|pot120|mango matka kulfi,aam matka kulfi|veg
Dry Fruit Matka Kulfi||kulfi:100 almond:5 cashew:5 pista:3 raisin:2|pot115|dry fruit matka kulfi,dryfruit matka kulfi,rajwadi kulfi|veg
Chocolate Kulfi (Stick)||kulfi:72 cocoa:3 sugar:3 milk:2|stick80|chocolate kulfi,chocolate kulfi stick|veg
Kesar Pista Kulfi (Stick)||kulfi:77 pista:3|stick80|kesar pista kulfi,pista kulfi,kesar kulfi|veg
Mango Kulfi (Stick)||kulfi:62 mango:17 sugar:1|stick80|mango kulfi,aam kulfi|veg
Paan Kulfi (Stick)||kulfi:72 gulkand:8|stick80|paan kulfi,pan kulfi|veg
Stuffed Mango Kulfi||mango:90 kulfi:80 pista:2|serving172|stuffed mango kulfi,mango stuffed kulfi|veg
Kulfi Falooda|230|kulfi:80 milk:100 cornflour:10 rosesyrup:22 almond:3|plate230|kulfi falooda,falooda kulfi,kulfi faluda|veg
Ice Gola (Chuski)||rosesyrup:40 water:160|serving200|ice gola,gola,chuski,baraf gola,barf ka gola,kala khatta gola,ice gola chuski|veg
Mango Mastani||mango:110 milk:120 icecream:60 sugar:8 almond:2|glass300|mango mastani,mastani,pune mastani|veg
Paan Ice Cream||icecream:60 gulkand:7|scoop67|paan ice cream,pan ice cream,meetha paan ice cream|veg
Tender Coconut Ice Cream||icecream:58 coconut:4 coconutwater:5|scoop67|tender coconut ice cream,elaneer ice cream,coconut ice cream|veg
Meetha Paan||gulkand:12 coconut:4 dates:3 lettuce:6|pc25|meetha paan,sweet paan,paan,banarasi paan,chocolate paan|veg
## wedding desserts
Jalebi with Rabri||jalebi:60 rabri:80|plate140|jalebi rabri,rabri jalebi,jalebi with rabri,jalebi rabdi,rabdi jalebi,jalebi with rabdi|veg
Gulab Jamun with Ice Cream||gulabjamun:80 icecream:60|plate140|gulab jamun with ice cream,gulab jamun ice cream,gulab jamun and ice cream|veg
Gulab Jamun with Rabri||gulabjamun:80 rabri:60|plate140|gulab jamun with rabri,gulab jamun rabri,gulab jamun with rabdi|veg
Gajar Halwa with Ice Cream||gajarhalwa:100 icecream:60|plate160|gajar ka halwa with ice cream,carrot halwa with ice cream|veg
Shahi Tukda|75|bread:20 ghee:5 sugar:8 milk:75 almond:2|pc75|shahi tukda,shahi tukra,shahi toast|veg
Angoori Rabdi|170|paneer:28 sugar:18 milk:220 almond:4|@katori|angoori rabdi,angoori rasmalai,angoor rabdi,rasmalai angoori,angoori rabri|veg
Sheer Khurma|200|milk:190 rava:12 sugar:12 dates:8 ghee:4 almond:4 cashew:4|@katori|sheer khurma,sheer korma,sheer kurma,eid sewai,eid seviyan|veg
Meethi Seviyan (Dry)|150|rava:42 sugar:28 ghee:12 cashew:4 raisin:4|@katori|meethi seviyan,kimami sewai,kimami seviyan,sweet vermicelli,meethi sewai|veg
Mutanjan||rice:130 sugar:28 ghee:12 khoa:15 raisin:6 almond:6|@katori|mutanjan|veg
Kashi Halwa|100|ashgourd:130 sugar:42 ghee:12 cashew:4|serving60|kashi halwa,kasi halwa,ash gourd halwa,poosanikai halwa,white pumpkin halwa|veg
Tirunelveli Halwa|100|maida:20 sugar:44 ghee:20|serving50|tirunelveli halwa,iruttu kadai halwa,wheat halwa,godhumai halwa,thirunelveli halwa|veg
Karachi Halwa|100|cornflour:18 sugar:58 ghee:9 cashew:5|pc30|karachi halwa,bombay halwa,rubber halwa,corn flour halwa|veg
Kozhikodan Halwa|100|maida:20 jaggery:42 coconut:14 oil:7 cashew:4|pc40|kozhikodan halwa,kozhikode halwa,calicut halwa,black halwa|veg
Bread Halwa|130|bread:45 milk:45 sugar:28 ghee:14 cashew:4|serving100|bread halwa|veg
Beetroot Halwa|130|beetroot:130 milk:90 sugar:20 ghee:9 cashew:4|serving100|beetroot halwa|veg
Pineapple Kesari|140|rava:25 sugar:32 ghee:12 pineapple:25 cashew:3|serving100|pineapple kesari,pineapple kesari bath,pineapple sheera|veg
Aamras (Home)||mango:145 sugar:5|@katori|aamras,aam ras,amras,mango pulp sweet|veg
Aamras Puri|310|mango:145 sugar:5 atta:60 oil:16|plate310|aamras puri,aamras poori,puri aamras|veg
Fruit Cream||cream:55 sugar:12 apple:25 banana:25 grapes:20 kiwi:13|bowl150|fruit cream,cream fruit,fruit cream dessert|veg
Chocolate Fountain Fruit (with Chocolate)||strawberry:50 banana:20 darkchoc:25|serving95|chocolate fountain,chocolate fountain fruit,chocolate dipped strawberries,chocolate strawberries|veg
Chiroti||maida:20 ghee:9 sugar:14|pc43|chiroti,chirote,chiroti rava|veg
Chiroti with Badam Milk||maida:20 ghee:9 sugar:20 milk:120 almond:5|bowl174|chiroti with badam milk,chiroti badam milk|veg
Khaja||maida:14 ghee:7 sugar:9|pc30|khaja,silao khaja,puri khaja|veg
Chandrakala||maida:16 khoa:13 sugar:14 ghee:7|pc50|chandrakala,suryakala,chandrakala sweet|veg
Lavang Latika||maida:18 khoa:14 sugar:20 ghee:8|pc60|lavang latika,lobongo lotika,laung latta,lavang lata|veg
Kakinada Kaja||maida:15 ghee:7 sugar:18|pc40|kaja,kakinada kaja,tapeswaram kaja,madatha kaja,gottam kaja|veg
Bal Mithai||khoa:16 sugar:9|pc25|bal mithai,baal mithai|veg
Anjeer Barfi||fig:16 cashew:4 almond:3 ghee:1|pc24|anjeer barfi,anjeer burfi,fig barfi,anjeer roll|veg
Kaju Pista Roll||cashew:11 pista:2 sugar:7|pc20|kaju pista roll,kaju roll,pista roll|veg
Badam Katli||almond:10 sugar:9 ghee:1|pc20|badam katli,badam burfi,badam barfi,almond katli|veg
Pista Barfi||pista:12 sugar:10 khoa:3|pc25|pista barfi,pista burfi|veg
Gond Ladoo||atta:11 ghee:9 jaggery:9 almond:4 coconut:2|pc35|gond ladoo,gond laddu,gondh ladoo,dink ladoo,dinkache ladoo,gond ke laddu|veg
Methi Ladoo||atta:12 methi:1 ghee:9 jaggery:11 almond:2|pc35|methi ladoo,methi laddu,methi ke laddu|veg
Til Ladoo||sesame:14 jaggery:11|pc25|til ladoo,til laddu,tilgul,til gul ladoo,ellu urundai,nuvvula laddu,tilgul ladoo|veg
Nolen Gur Sandesh||paneer:20 jaggery:9|pc29|nolen gur sandesh,nolen gurer sandesh,nalen gur sandesh|veg
Nolen Gur Rasgulla|50|paneer:16 jaggery:17|pc50|nolen gur rasgulla,nolen gurer rosogolla,nolen gur rosogolla|veg
Kheer Kadam||paneer:14 khoa:14 sugar:18 milk:4|pc50|kheer kadam,khir kadam,raskadam,ras kadam|veg
Langcha|50|khoa:11 paneer:8 maida:8 sugar:17 oil:5|pc50|langcha,shaktigarh langcha|veg
Malai Chop (Bengali Sweet)|60|paneer:24 sugar:15 khoa:10|pc60|malai chop,malai sandwich sweet|veg
Patishapta|70|riceflour:10 maida:8 milk:20 coconut:14 jaggery:13 oil:4|pc70|patishapta,pati shapta,patishapta pitha|veg
Nolen Gurer Payesh|170|milk:220 rice:40 jaggery:20 cashew:2|@katori|nolen gurer payesh,nolen gur payesh,nolen gur kheer|veg
Sitabhog||paneer:22 riceflour:14 sugar:38 ghee:10 water:16|serving100|sitabhog,sita bhog|veg
Mihidana||besan:22 sugar:40 ghee:14 water:14|serving90|mihidana,mihidana sweet|veg
Chhena Jhili|50|paneer:22 maida:3 sugar:17 ghee:5|pc50|chhena jhili,chena jhili|veg
Palada Payasam|150|milk:210 riceflour:10 sugar:20 ghee:2|@katori|palada payasam,palada pradhaman,palada,pink payasam|veg
Chakka Pradhaman|160|jackfruit:45 jaggery:32 coconutmilk:65 ghee:4|@katori|chakka pradhaman,chakka payasam,jackfruit payasam|veg
Elaneer Payasam||coconutwater:50 condensed:25 milk:50 coconutmilk:25|@katori|elaneer payasam,tender coconut payasam,ilaneer payasam|veg
Carrot Payasam|160|carrot:45 milk:150 sugar:16 ghee:3 cashew:4|@katori|carrot payasam|veg
Ela Ada|95|riceflour:28 coconut:16 jaggery:18|pc95|ela ada,elayada,ila ada,ilayada|veg
Seedai (Savoury)||riceflour:20 dryurad:3 oil:6 coconut:1|serving30|seedai,uppu seedai,cheedai,uppu cheedai|veg
## chaat counter
Tokri Chaat||potato:90 cornflour:8 oil:15 chickpea:35 curd:55 sugar:8 sev:8 onion:12 tomato:12|plate243|tokri chaat,basket chaat,katori chaat,aloo tokri chaat,lucknow basket chaat|veg
Palak Patta Chaat||spinach:35 besan:20 oil:14 curd:60 sugar:9 sev:8 onion:10 potato:20|plate176|palak patta chaat,palak patte ki chaat,palak chaat,palak papdi chaat,crispy spinach chaat|veg
Aloo Chaat (Delhi Fried)||potato:150 oil:13 tamarind:6 sugar:5 onion:15|plate189|aloo chaat,alu chaat,fried aloo chaat,delhi aloo chaat|veg
Tamatar Chaat (Banarasi)||tomato:110 potato:60 ghee:10 sugar:8 curd:20 sev:12 cashew:4|plate224|tamatar chaat,tamatar ki chaat,banarasi tamatar chaat,tomato chaat|veg
Matar Chaat||vatana:140 onion:20 tomato:20 sev:8 tamarind:5 sugar:4 oil:4|plate201|matar chaat,matra chaat,safed matar chaat,lucknow matar chaat|veg
Matar Kulcha||vatana:150 onion:20 tomato:20 naandough:110 butter:5 oil:2|plate307|matar kulcha,matra kulcha,matar kulche,matar kulcha delhi|veg
Ghugni|200|vatana:140 onion:25 tomato:20 oil:7 coconut:4 potato:20|@katori|ghugni,ghuguni,ghugni chaat|veg
Ram Laddu||drymoong:35 oil:12 rawpotato:5 water:33|pl14x6|ram laddu,ram ladoo,ramladdu,moong dal pakori|veg
Kulle Chaat||potato:60 cucumber:40 tomato:30 chickpea:30 pomegranate:15 lemonjuice:5|plate180|kulle chaat,kuliya chaat,kulle ki chaat,fruit kulle|veg
Shakarkandi Chaat||sweetpotato:160 lemonjuice:6 tamarind:3 sugar:3|plate172|shakarkandi chaat,shakarkandi ki chaat,sweet potato chaat|veg
Kanji Vada|250|dryurad:28 oil:10 carrot:10|plate250|kanji vada,kanji bada,kanji wada|veg
Dahibara Aloodum|350|dryurad:35 oil:20 curd:70 potato:120 onion:20 sev:8 tomato:15|plate350|dahibara aloodum,dahi bara aloo dum,cuttack dahibara,dahi bara aludum|veg
Mangode||drymoong:42 oil:14 onion:10 water:34|pl20x5|mangode,mangodi pakoda,moong dal pakoda,moong dal pakora,moong pakoda,moong dal vada|veg
Surti Locho|200|drychana:45 dryurad:5 butter:10 oil:5 sev:10 onion:10|plate200|locho,surti locho,butter locho,cheese locho|veg
Sev Khamani|180|drychana:45 oil:9 sugar:7 sev:12 pomegranate:8 coconut:3|plate180|sev khamani,amiri khaman,sev khamni|veg
Kulhad Pizza||paninibread:50 cheese:40 corn:20 capsicum:15 mayo:10 ketchup:20 onion:10|pot165|kulhad pizza,kullad pizza,kulhar pizza|veg
Garadu||yamraw:150 oil:14|plate150|garadu,indori garadu,fried garadu|veg
## wedding starters
Kakori Kebab||muttonmince:150 ghee:10 besan:8 onion:10|pl35x4|kakori kebab,kakori kabab,kakori seekh|non_veg
Burrah Kebab|190|mutton:230 curd:30 oil:8|pl48x4|burrah kebab,burra kebab,mutton burra,mutton burrah,barrah kebab|non_veg
Mutton Raan|200|mutton:250 curd:25 oil:8 onion:10 almond:4|serving200|mutton raan,raan,raan roast,sikandari raan,leg of lamb roast|non_veg
Pathar ka Gosht|150|mutton:200 curd:15 oil:9|plate150|pathar ka gosht,patthar ka gosht,pathar gosht|non_veg
Veg Galouti Kebab||rajma:110 potato:40 cashew:10 ghee:10 besan:10|pl45x4|veg galouti kebab,veg galouti,rajma galouti,rajma kebab,vegetarian galouti kebab,rajma ke kebab|veg
Kathal Kebab||rawjackfruit:110 drychana:20 oil:10 onion:15 besan:8 water:20|pl45x4|kathal kebab,kathal ke kabab,jackfruit kebab,kathal kabab,jackfruit kabab|veg
Mushroom Galouti||mushroom:140 cashew:12 besan:18 ghee:12 onion:20|pl45x4|mushroom galouti,mushroom galouti kebab,mushroom kebab|veg
Tandoori Gobi||cauliflower:170 curd:35 oil:9 besan:8|plate222|tandoori gobi,tandoori phool,tandoori cauliflower,gobi tikka|veg
Cheese Cigar Rolls||maida:45 cheese:45 oil:16 capsicum:12 water:14|pl22x6|cheese cigar roll,cheese cigar rolls,cigar roll,cigar rolls,cheese rolls,paneer cigar roll|veg
Veg Lollipop||potato:90 cabbage:25 carrot:20 breadcrumb:20 cornflour:10 oil:18|pl30x6|veg lollipop,vegetable lollipop,veg lollypop|veg
Paneer Tikka Roll-Ups||tortilla:50 paneer:60 capsicum:15 mayo:10|pl34x4|paneer roll ups,paneer tikka roll ups|veg
Tandoori Platter (Veg)||paneer:100 mushroom:50 potato:70 cauliflower:50 curd:30 oil:15 cashew:5|plate320|veg tandoori platter,tandoori platter veg,veg platter|veg
Tandoori Platter (Non-Veg)||chickencooked:180 lambcooked:60 fish:50 curd:20 oil:10|plate320|tandoori platter,non veg tandoori platter,mixed grill platter,non veg platter,tandoori platter non veg|non_veg
## wedding mains, vegetarian
Paneer Pasanda|300|paneer:110 cashew:15 cream:25 tomato:90 onion:50 oil:12 khoa:5|@curry|paneer pasanda,paneer passanda,shahi paneer pasanda|veg
Khoya Paneer|260|paneer:90 khoa:30 tomato:80 onion:40 oil:10 cream:10|@curry|khoya paneer,khoya matar paneer,shahi khoya paneer|veg
Khoya Matar|240|peas:90 khoa:35 tomato:60 onion:30 oil:10 cashew:5|@curry|khoya matar,mawa matar,khoya matar makhana|veg
Kaju Curry|260|cashew:45 tomato:100 onion:50 cream:20 oil:10|@curry|kaju curry,kaju masala,kaju butter masala,kaju paneer masala,cashew curry,kaju gravy|veg
Tawa Paneer Masala|250|paneer:110 onion:50 tomato:60 capsicum:35 oil:13|@curry|tawa paneer masala,paneer tawa masala|veg
Paneer Handi|280|paneer:100 onion:50 tomato:80 curd:20 cream:15 oil:12 cashew:6|@curry|paneer handi,handi paneer,paneer angara,paneer tufani|veg
Paneer Kali Mirch|270|paneer:100 curd:45 cream:25 cashew:14 onion:45 oil:9|@curry|paneer kali mirch,paneer kalimirch,pepper paneer gravy|veg
Methi Chaman|250|paneer:80 methi:70 spinach:60 milk:30 oil:12|@curry|methi chaman,methi paneer|veg
Tawa Sabzi (Wedding Counter)|250|rawpotato:60 bhindi:40 karela:25 brinjal:40 parwal:30 tindora:20 onion:25 tomato:30 oil:20|@curry|tawa sabzi,tawa sabji,tawa veg,tawa vegetables,tawa sabzi counter,live tawa sabzi|veg
Subz Diwani Handi|280|carrot:35 beans:30 cauliflower:40 peas:25 potato:40 spinach:30 onion:40 cashew:10 cream:15 oil:12|@curry|diwani handi,subz diwani handi,veg diwani handi,veg handi,subz handi|veg
Subz Miloni|270|spinach:70 carrot:30 beans:25 cauliflower:35 peas:25 paneer:20 cream:12 onion:35 oil:12|@curry|subz miloni,sabz miloni,veg miloni|veg
Paneer Kofta Shaam Savera|260|paneer:60 spinach:60 tomato:90 cream:22 cornflour:6 oil:13 cashew:6|@curry|shaam savera,sham savera,shaam savera kofta|veg
Lasooni Palak|230|spinach:200 onion:25 oil:11 cream:8|@curry|lasooni palak,lehsuni palak,lasuni palak,garlic spinach curry|veg
Dal Bukhara|280|dryurad:45 butter:16 cream:18 tomato:45|@curry|dal bukhara,daal bukhara|veg
Papad ki Sabzi|230|papadroast:25 curd:80 tomato:30 oil:9 besan:4|@curry|papad ki sabzi,papad ki sabji,papad curry,papad ka shaak|veg
Gulab Jamun ki Sabzi|250|khoa:45 maida:8 curd:60 cashew:10 onion:35 tomato:40 oil:12|@curry|gulab jamun ki sabzi,gulab jamun ki sabji|veg
Sindhi Kadhi|300|besan:18 tamarind:5 oil:9 potato:30 beans:25 bhindi:25 tomato:25|@curry|sindhi kadhi,sindhi curry,sindhi kadi|veg
Sai Bhaji|260|spinach:120 drychana:20 potato:25 tomato:35 onion:20 oil:8|@curry|sai bhaji,sindhi sai bhaji|veg
Nadru Yakhni|260|lotus:100 curd:120 oil:10|@curry|nadru yakhni,nadur yakhni,lotus stem yakhni|veg
Kathal Masala (Gravy)|260|rawjackfruit:140 onion:50 tomato:50 oil:16 curd:10|@curry|kathal masala,kathal curry,kathal ki sabzi gravy,jackfruit curry,echorer dalna,echor,chakka curry,raw jackfruit curry|veg
Aloo Parwal|220|parwal:110 potato:80 onion:25 oil:12|@curry|aloo parwal,parwal sabzi,parwal ki sabzi,parwal,aloo potoler dorma,potol curry,aloo potol,pointed gourd sabzi|veg
Bharwa Parwal||parwal:120 besan:10 onion:15 oil:12|@dry|bharwa parwal,stuffed parwal|veg
Tindora Sabzi (Ivy Gourd)|150|tindora:170 onion:20 oil:9 coconut:5|@dry|tindora,tindora sabzi,tendli,tendli sabzi,kundru,kundru sabzi,ivy gourd,kovakkai fry,kovakkai poriyal,dondakaya fry,dondakaya,kovakkai,tindora nu shaak,tondekai palya|veg
Gawar Sabzi (Cluster Beans)|150|gawar:160 onion:15 oil:9 coconut:4|@dry|gawar,gawar sabzi,gavar sabzi,gawar phali,gawar ki sabzi,cluster beans,kothavarangai poriyal,goruchikkudu,gavar nu shaak|veg
Snake Gourd Poriyal|150|tori:180 drychana:5 coconut:12 oil:6|@dry|snake gourd poriyal,pudalangai poriyal,pudalangai,snake gourd,padavalanga thoran,potlakaya|veg
Raw Banana Fry||plantain:130 oil:10 riceflour:4|@dry|raw banana fry,vazhakkai fry,vazhakkai varuval,vazhakkai poriyal,aratikaya vepudu,kacche kele ki sabzi,balekai palya,kaccha kela sabzi|veg
Vendakkai Poriyal||bhindi:120 onion:20 oil:9 coconut:6|@dry|vendakkai poriyal,ladies finger poriyal,bendekayi palya|veg
Shalgam Sabzi (Turnip)|200|turnip:190 onion:25 tomato:25 oil:10|@curry|shalgam sabzi,shalgam ki sabzi,turnip sabzi,turnip curry,gogji|veg
## wedding mains, meat and fish
Nalli Nihari|320|mutton:170 ghee:18 atta:8 onion:30|bowl320|nalli nihari,mutton nalli nihari,nalli gosht,mutton nalli|non_veg
Bheja Fry|170|brain:160 onion:35 tomato:25 oil:12|serving170|bheja fry,brain fry,bheja masala,mutton brain fry,moolai fry,mutton brain,brain masala|non_veg
Mutton Ishtew (Awadhi Stew)|300|mutton:160 onion:90 ghee:14 curd:30|@curry|mutton ishtew,mutton istoo,mutton ishtu,gosht ishtew|non_veg
Mutton Rezala|290|mutton:150 curd:60 cashew:10 poppy:4 ghee:13 onion:35|@curry|mutton rezala,rezala|non_veg
Chicken Rezala|290|chicken:150 curd:60 cashew:10 poppy:4 ghee:12 onion:35|@curry|chicken rezala,murgh rezala|non_veg
Chicken Changezi|290|chicken:160 tomato:60 curd:25 cream:20 cashew:8 onion:40 oil:12|@curry|chicken changezi,murgh changezi,changezi chicken|non_veg
Dum ka Murgh|280|chicken:160 curd:45 cashew:10 onion:45 oil:13 almond:3|@curry|dum ka murgh,dum ka chicken,hyderabadi dum ka murgh,dum chicken|non_veg
Chicken Bharta|270|chickencooked:110 onion:50 tomato:50 curd:25 cream:18 egg:15 butter:5 oil:9|@curry|chicken bharta,dhaba chicken bharta,kolkata chicken bharta,murgh bharta|non_veg
Murgh Musallam|350|chicken:230 egg:25 curd:40 onion:40 cashew:10 ghee:14|serving350|murgh musallam,chicken musallam,murg musallam,murgh musallam quarter|non_veg
Chicken Kolhapuri|280|chicken:150 onion:50 coconut:12 sesame:4 tomato:30 oil:13|@curry|chicken kolhapuri,kolhapuri chicken,kolhapuri kombdi|non_veg
Mutton Kolhapuri|280|mutton:150 onion:50 coconut:12 sesame:4 tomato:30 oil:12|@curry|mutton kolhapuri,kolhapuri mutton,mutton sukka kolhapuri|non_veg
Tambda Rassa|250|mutton:40 onion:20 coconut:7 sesame:2 tomato:15 oil:9|bowl250|tambda rassa,tambada rassa,tambda rasa|non_veg
Pandhra Rassa|250|mutton:40 coconutmilk:45 cashew:5 sesame:2 ghee:5 onion:10|bowl250|pandhra rassa,pandhara rassa,pandhra rasa|non_veg
Champaran Mutton (Ahuna)|260|mutton:170 onion:80 oil:18|@curry|champaran mutton,ahuna mutton,handi mutton,champaran meat,champaran handi mutton,matka mutton,mutton handi|non_veg
Rista|260|muttonmince:140 oil:9 onion:10|@curry|rista,kashmiri rista,wazwan rista|non_veg
Tabak Maaz|150|mutton:190 ghee:12 milk:30|serving150|tabak maaz,kashmiri ribs,tabakh maaz,qabargah,kabargah|non_veg
Mutton Marag|250|mutton:90 cashew:5 ghee:6 onion:20 curd:10|bowl250|mutton marag,marag,hyderabadi marag|non_veg
Uppu Kari (Chettinad Mutton)|150|mutton:170 oil:13 onion:35|@meat|uppu kari,mutton uppu kari,chettinad uppu kari|non_veg
Pallipalayam Chicken|160|chicken:160 coconut:12 onion:30 oil:11|@meat|pallipalayam chicken,pallipalayam,pallipalayam chicken fry|non_veg
Kundapura Chicken Curry|290|chicken:150 coconut:22 onion:35 oil:9|@curry|kundapura chicken,kundapura koli saaru,kundapura chicken curry,koli saaru,koli saru,kundapur chicken|non_veg
Kerala Duck Roast|230|duck:170 onion:60 oil:12 tomato:20|@meat|duck roast,kerala duck roast,tharavu roast,tharavu curry,kuttanadan tharavu,duck curry kerala|non_veg
Salli Boti|280|mutton:145 onion:45 tomato:45 jaggery:4 oil:11 fries:25|@curry|salli boti,sali boti,parsi salli boti|non_veg
Salli Murghi|280|chicken:150 onion:45 tomato:45 jaggery:4 oil:11 fries:25|@curry|salli murghi,sali marghi,salli marghi,salli chicken|non_veg
Patra ni Machhi|150|fish:130 coconut:15 mint:8 lemonjuice:6 oil:2|pc150|patra ni machhi,patra ni machi,patra ni macchi|non_veg
Lagan nu Custard|120|milk:130 egg:25 sugar:16 condensed:10 almond:2|serving120|lagan nu custard,lagan nu custer,parsi custard|egg
Bhetki Paturi|140|fish:120 coconut:10 poppy:2 oil:8|pc140|bhetki paturi,fish paturi,macher paturi,bhetki macher paturi|non_veg
Kolkata Fish Fry (Crumbed Bhetki)||fish:85 breadcrumb:20 egg:8 oil:11 cornflour:3|pc127|kolkata fish fry,bhetki fry,bhetki fish fry,bengali fish fry|non_veg
Doi Maach|260|fish:130 curd:70 onion:25 oil:12 cashew:4|@curry|doi maach,doi mach,dahi machli,doi katla,dahi fish curry|non_veg
Surmai Fry||fish:120 rava:10 riceflour:4 oil:11|pc145|surmai fry,surmai tawa fry,king fish fry,kingfish fry,seer fish fry,surmai rava fry,vanjaram fry,vanjaram fish fry|non_veg
Prawn Balchao|180|prawn:130 onion:45 tomato:35 oil:14 sugar:4|@meat|prawn balchao,prawns balchao,balchao,goan prawn balchao|non_veg
Pork Sorpotel|250|pork:150 muttonliver:25 onion:45 oil:6|@curry|sorpotel,pork sorpotel,goan sorpotel|non_veg
Pandi Curry (Coorg Pork)|220|pork:170 onion:40 oil:4|@curry|pandi curry,coorg pandi curry,coorg pork curry,kodava pandi curry|non_veg
## rice and full meals
Kolkata Mutton Biryani|430|rice:250 mutton:85 potato:60 egg:25 ghee:11 curd:12 onion:12|@biryani|kolkata mutton biryani,calcutta mutton biryani|non_veg
Dindigul Mutton Biryani|350|rice:225 mutton:100 curd:20 onion:25 oil:11|@biryani|dindigul biryani,dindigul mutton biryani,thalappakatti biryani,seeraga samba biryani,thalapakatti mutton biryani,seeraga samba mutton biryani|non_veg
Kathal Biryani|350|rice:225 rawjackfruit:85 curd:25 onion:35 oil:13|@biryani|kathal biryani,jackfruit biryani,kathal biriyani|veg
Yakhni Pulao (Mutton)|330|rice:220 mutton:85 ghee:10 onion:20 curd:10|@biryani|yakhni pulao,mutton pulav,yakhni pulav|non_veg
Chicken Mandi||rice:270 chickencooked:150 ghee:12 raisin:5 almond:4 onion:10|plate450|chicken mandi,mandi,mandi biryani,mandi rice,arabian mandi,alfaham mandi,chicken mandi rice|non_veg
Mutton Mandi||rice:270 lambcooked:140 ghee:8 raisin:5 almond:4 onion:10|plate437|mutton mandi,lamb mandi,mutton mandi rice|non_veg
Berry Pulao (Chicken)|360|rice:220 chicken:90 raisin:15 cashew:6 onion:25 ghee:11|@biryani|berry pulao,chicken berry pulao,britannia berry pulao,parsi berry pulao|non_veg
Basanti Pulao||rice:180 ghee:9 sugar:10 cashew:7 raisin:7|@rice|basanti pulao,mishti pulao,bengali pulao,holud pulao,bengali sweet pulao|veg
Modur Pulav||rice:165 ghee:12 sugar:16 milk:10 almond:6 raisin:6 cashew:4|@rice|modur pulav,modur pulao,kashmiri sweet pulao|veg
Bagara Rice|215|rice:185 oil:8 onion:15 mint:4 cashew:2|@rice|bagara rice,bagara khana,bagara annam,baghara rice|veg
Brinji Rice|230|rice:180 coconutmilk:20 peas:10 carrot:12 beans:10 oil:8|@rice|brinji rice,brinji,marriage brinji,kalyana brinji|veg
Kerala Sadya (Full Banana Leaf Meal)|1000|rice:300 dalcooked:80 oil:12 coconut:45 pumpkin:60 beans:40 cabbage:60 curd:90 plantain:25 jaggery:30 milk:60 papadroast:10 fryum:10 yamraw:40 cucumber:40 ghee:5|meal1000|sadya,onam sadya,kerala sadya,sadhya,onasadya,vishu sadya,kerala wedding sadya,sadya meals,full sadya|veg
South Indian Wedding Meal (Banana Leaf)|950|rice:300 dalcooked:110 oil:20 ghee:8 coconut:15 potato:70 beans:50 curd:100 besan:10 dryurad:15 maida:10 sugar:30 milk:50 papadroast:10 tomato:40|meal950|banana leaf meals,banana leaf meal,kalyana virundhu,south indian wedding meal,marriage meals,kalyana sappadu,virundhu sappadu,wedding meals,marriage lunch,maduve oota|veg
Wedding Buffet Plate (Veg)|700|rice:120 naandough:75 paneer:60 dalcooked:80 tomato:60 onion:40 cream:20 oil:22 butter:5 curd:60 potato:70 besan:8 cucumber:30 gulabjamun:45|meal700|wedding food,wedding plate,wedding buffet,wedding dinner,wedding lunch,shaadi ka khana,shadi ka khana,veg wedding buffet,veg wedding plate,wedding buffet veg,veg buffet,wedding buffet plate,marriage food|veg
Wedding Buffet Plate (Non-Veg)|720|rice:170 naandough:75 chickencooked:100 lambcooked:40 dalcooked:50 tomato:50 onion:40 cream:15 oil:20 butter:5 curd:50 cucumber:30 gulabjamun:45|meal720|non veg wedding buffet,non veg wedding plate,wedding buffet non veg,non veg buffet,wedding food non veg,non veg wedding food|non_veg
Himachali Dham|750|rice:280 chickpea:70 rajma:60 curd:130 ghee:22 dryurad:18 jaggery:15 raisin:5|meal750|himachali dham,kangri dham|veg
## breads
Sheermal||maida:62 milk:28 ghee:11 sugar:7|pc100|sheermal,shirmal,sheermaal|veg
Taftan||maida:60 milk:22 curd:12 ghee:7 sugar:4|pc100|taftan,taftoon|veg
Warqi Paratha|100|maida:58 ghee:20 milk:20|pc100|warqi paratha,warqi parantha,varqi paratha|veg
Khameeri Roti|90|atta:58 curd:8 sugar:2 oil:1|pc90|khameeri roti,khamiri roti|veg
Ulte Tawe ka Paratha|90|maida:48 ghee:12 milk:12 sugar:2|pc90|ulte tawe ka paratha,ulta tawa paratha,mughlai plain paratha|veg
Pudina Paratha|90|atta:52 ghee:10 mint:6|pc90|pudina paratha,mint paratha,pudina lachha paratha|veg
Radhaballavi|55|maida:26 dryurad:7 oil:8|pc55|radhaballavi,radha ballavi,radhaballabhi|veg
Khoba Roti|90|atta:58 ghee:12|pc90|khoba roti,khooba roti|veg
Sindhi Koki|90|atta:52 onion:15 oil:11|pc90|koki,sindhi koki,koki roti|veg
Dal Pakwan|250|maida:45 oil:18 drychana:45 onion:12 tamarind:4|plate250|dal pakwan,sindhi dal pakwan|veg
Dhuska||riceflour:22 drychana:12 oil:9 water:22|pc65|dhuska,dhooska|veg
Fara (Rice Flour)||riceflour:45 drychana:15 oil:5 water:65|plate130|fara,pharra,chhattisgarhi fara,dal fara,gojha|veg
## tiffin, snacks and everyday regional food
Beguni||brinjal:28 besan:10 oil:6 water:6|pc50|beguni,begun bhaji pakora,bengali beguni|veg
Vazhaipoo Vadai||bananaflower:15 drychana:16 oil:6 onion:5 water:3|pc45|vazhaipoo vadai,banana flower vada,vazhaipoo vada|veg
Mysore Bonda||maida:16 curd:12 riceflour:3 oil:5 water:4|pc40|mysore bonda,mysore bajji,mysuru bonda|veg
Kosambari|150|drymoong:25 cucumber:60 carrot:20 coconut:8 oil:2|@katori|kosambari,kosumbari,koshambari,hesarubele kosambari,vadapappu salad|veg
Pineapple Gojju|150|pineapple:90 jaggery:15 coconut:12 oil:5 sesame:3|@katori|pineapple gojju,gojju,pineapple menaskai,menaskai,ananas gojju|veg
Mango Pachadi (Sweet)|130|rawmango:70 jaggery:30 oil:1|@katori|mango pachadi,mangai pachadi,manga pachadi,ugadi pachadi|veg
Kara Kuzhambu|200|tamarind:12 onion:40 tomato:30 brinjal:40 oil:14 coconut:5|@katori|kara kuzhambu,kara kulambu,poondu kuzhambu,kaara kuzhambu,poondu kulambu|veg
Poricha Kuzhambu|250|drymoong:18 tori:80 beans:30 coconut:15 oil:4|@katori|poricha kuzhambu,poricha kulambu|veg
Kothsu (Brinjal Gothsu)|200|brinjal:100 tomato:40 onion:30 drymoong:8 oil:7|@katori|gothsu,kothsu,gotsu,brinjal gothsu,kathirikai gothsu,chidambaram gothsu|veg
Thiruvathirai Kali||rice:110 jaggery:28 coconut:10 drymoong:5 ghee:6 cashew:3|@katori|thiruvathirai kali,thiruvadhirai kali,arisi kali|veg
Ulundu Kali|150|dryurad:22 riceflour:8 jaggery:28 oil:14|@katori|ulundu kali,ulunthankali,ulundhu kali,uluntham kali|veg
Paruthi Paal|250|coconutmilk:40 jaggery:25 riceflour:6|glass250|paruthi paal,paruthi pal,cotton seed milk|veg
Kappa (Boiled and Mashed Tapioca)||tapioca:160 coconut:14 oil:3|plate177|kappa,kappa puzhukku,kappa vevichathu,boiled tapioca,tapioca puzhukku,maravalli kizhangu,mashed tapioca,boiled kappa|veg
Kappa with Meen Curry||tapioca:160 coconut:16 fish:100 tomato:20 oil:9 onion:15 water:60|plate380|kappa meen curry,kappa and fish curry,kappayum meenum,kappa with fish curry,kappa with meen curry|non_veg
Kappa Biryani||tapioca:170 beef:95 coconut:16 onion:25 oil:8|plate314|kappa biryani,ellum kappayum,kappa biriyani,kappa irachi|non_veg
Pidi with Chicken Curry|400|riceflour:60 coconut:22 chicken:110 onion:25 oil:8|plate400|pidi,pidi and chicken curry,pidi kozhi curry,pidiyum kozhiyum,pidi with chicken curry|non_veg
Omita Khar (Papaya Khar)|200|papayapulp:130 oil:5 drymoong:6|@katori|khar,omita khar,assamese khar|veg
## drinks served at functions
Kashmiri Kahwa||almond:5 honey:10 water:185|glass200|kahwa,kashmiri kahwa,kehwa,kahwa tea|veg
Panakam||jaggery:28 lemonjuice:7 water:215|glass250|panakam,paanaka,bellada panaka,panagam|veg
Kanji (Black Carrot)||carrot:30 water:218 mustard:2|glass250|kali gajar ki kanji,gajar ki kanji,black carrot kanji,gajar kanji,kaali gajar kanji|veg
Blue Lagoon Mocktail||sugar:24 lemonjuice:15 water:211|glass250|blue lagoon,blue lagoon mocktail,blue curacao mocktail|veg
"""

# names people type that should reach, or stop reaching, a dish that was already there
ALIASES = [("Kulfi", "matka kulfi", None), ("Double Ka Meetha", "shahi tukda", None), ("Cassava (Raw)", "kappa", None), ("Cassava (Raw)", "maravalli kizhangu", None)] + [
    (name, None, a) for name, more in {
        "Paruppu Payasam (Moong Dal)": "parippu payasam", "Nandu Masala (Crab Masala)": "nandu kulambu,nandu kuzhambu,njandu curry,crab gravy",
        "Motichoor Ladoo": "laddu,ladoo,bundi laddu", "Aloo Sabzi (Gravy)": "bhandare wali aloo sabzi,puri wali aloo sabzi", "Sweet Rice (Meetha Chawal)": "zarda pulao,meethe chawal",
        "Aloo Pitika": "aloo sheddo,aloo bhate,alu chokha,aloo chokha", "Shrikhand": "mango shrikhand", "Madra (Chamba)": "himachali madra",
    }.items() for a in more.split(",")]

WORD = {"pot": "1 pot", "glass": "1 glass", "bowl": "1 bowl", "serving": "1 serving", "stick": "1 stick", "scoop": "1 scoop", "meal": "1 full meal", "plate": "1 plate"}


def ports(spec):
    """Returns (portion spec for add_recipe_dishes.portions, extra fields)."""
    if spec[0] == "@":
        return spec, {}
    kind, g, n = re.fullmatch(r"([a-z]+?)(\d+)(?:x(\d+))?", spec).groups()
    g = int(g)
    if n:  # eaten by the piece, ordered by the plate
        n = int(n)
        return f"piece:1 piece (about {g} g):{g};plate:1 plate, {n} pieces (about {g * n} g):{g * n};half:Half plate (about {g * n / 2:.0f} g):{g * n / 2}", {"bareKey": "plate"}
    if kind == "pc":
        return f"piece:1 piece (about {g} g):{g};two:2 pieces (about {2 * g} g):{2 * g};half:Half a piece (about {g / 2:.0f} g):{g / 2}", {}
    unit = "ml" if kind == "glass" else "g"
    out = f"{kind}:{WORD[kind]} (about {g} {unit}):{g};half:Half (about {g / 2:.0f} {unit}):{g / 2}"
    return out + (f";light:Light eater, three quarters (about {g * .75:.0f} g):{g * .75};large:Big helping (about {g * 1.3:.0f} g):{g * 1.3:.0f}" if kind == "meal" else ""), {}


def build(entry, per_100, portions):
    out = []
    for line in _ROWS.strip().splitlines():
        if line.startswith("#"):
            continue
        name, weight, parts, spec, aliases, diet = line.split("|")
        per, _ = per_100(name, parts, weight or None)
        p, more = ports(spec)
        out.append({**entry(name, per, portions(p), aliases, "", diet), **more})
    return out
