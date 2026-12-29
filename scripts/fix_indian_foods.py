#!/usr/bin/env python3
"""
Replaces the weakest Indian dessert and curry rows with per-100 g entries that carry real portion weights.

Why: old rows stored one number for an unknown "bowl"/"piece" (rasmalai = 430 kcal per piece, rasgulla = 405),
so every portion unit showed the same macros. With per-100 g values and gram weights, changing the portion
changes the numbers, and every unit of one food agrees with every other.

Values are typical halwai / home-cooking figures (IFCT 2017, NIN and package labels, rounded), not lab values,
so every entry is marked est.  Safe to run more than once.

  python3 scripts/fix_indian_foods.py
"""
import json
import pathlib
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "frontend" / "src" / "data"
G100 = {"key": "g100", "label": "100 g", "grams": 100}

def portions(spec):
    out = []
    for part in spec.split(";"):
        key, label, grams = [x.strip() for x in part.split(":")]
        approx = grams.endswith("~")
        out.append({"key": key, "label": label, "grams": float(grams.rstrip("~")), **({"approx": True} if approx else {})})
    return out + [G100]

# name | cal,p,c,f,fb per 100 g | portions key:label:grams[~] | default key | aliases | replaces (old row names) | diet
ROWS = """
Rasmalai|180,6,22,7.5,0.2|piece:1 piece in milk (about 70 g):70~;two:2 pieces in milk (about 140 g):140~;bowl:1 bowl (about 200 g):200~|piece|ras malai,rasmalai|Rasmalai|veg
Rasgulla|190,4,38,2.5,0.1|piece:1 piece in syrup (about 50 g):50~;two:2 pieces (about 100 g):100~|piece|rosogolla,rasgulla,roshogolla|Rasgulla,Rasgulla / Rosogolla (1 piece in light syrup),Haldirams Rasgulla (1 pc)|veg
Gulab Jamun|320,5,50,11,0.5|piece:1 piece in syrup (about 50 g):50~;two:2 pieces (about 100 g):100~|piece|gulab jamun,gulabjamun,jamun|Gulab Jamun,Gulab Jamun with Khoya,Haldirams Gulab Jamun (1 pc)|veg
Jalebi|400,2,68,14,0.5|piece:1 piece (about 30 g):30~;two:2 pieces (about 60 g):60~;plate:1 plate (about 100 g):100~|piece|jilebi,jalebi|Jalebi|veg
Kaju Katli|490,10,52,26,1|piece:1 piece (about 20 g):20~;two:2 pieces (about 40 g):40~|piece|kaju barfi,kaju burfi,cashew barfi,kaju katli|Cashewnut burfi (Kaju burfi/Kaju katli)|veg
Besan Ladoo|480,9,52,26,3|piece:1 ladoo (about 40 g):40~|piece|besan laddu,besan ladoo,gram flour ladoo|Besan Ladoo,Gram flour ladoo (Besan ladoo)|veg
Motichoor Ladoo|430,5,62,18,1.5|piece:1 ladoo (about 40 g):40~|piece|motichoor laddu,boondi ladoo,boondi laddu|Motichoor Ladoo|veg
Soan Papdi|510,6,58,28,1|piece:1 piece (about 30 g):30~;two:2 pieces (about 60 g):60~|piece|soan papdi,sohan papdi|Soan Papdi,Haldiram's Soan Papdi (2 pieces, 40g)|veg
Mysore Pak|555,5,48,38,1|piece:1 piece (about 35 g):35~|piece|mysore pak,mysorepak|Mysore Pak|veg
Milk Barfi / Peda|400,9,58,15,0|piece:1 piece (about 25 g):25~;two:2 pieces (about 50 g):50~|piece|peda,milk peda,mathura peda,milk barfi,plain burfi,khoa barfi|Plain burfi (Burfi)|veg
Coconut Barfi|435,4,55,22,3|piece:1 piece (about 30 g):30~|piece|coconut burfi,nariyal barfi|Coconut burfi,Khoa coconut burfi|veg
Kalakand|345,10,45,14,0|piece:1 piece (about 35 g):35~|piece|kalakand,milk cake|Kalakand|veg
Sandesh|270,10,40,8,0|piece:1 piece (about 30 g):30~;two:2 pieces (about 60 g):60~|piece|sandesh,sondesh|Sandesh|veg
Gajar Halwa|195,3.5,25,9,1.5|katori:1 katori (about 120 g):120~;small:1 small bowl (about 80 g):80~|katori|carrot halwa,gajrela,gajar ka halwa|Gajar Halwa,Carrot halwa|veg
Sooji Halwa (Sheera)|250,3,35,11,1|katori:1 katori (about 110 g):110~;small:1 small bowl (about 80 g):80~|katori|suji halwa,rava sheera,semolina halwa,sheera,sooji halwa|Sooji Halwa (Sheera),Semolina halwa,Shahi suji halwa|veg
Moong Dal Halwa|400,7,40,24,2|katori:1 katori (about 100 g):100~;small:1 small bowl (about 70 g):70~|katori|moong dal halwa,moong halwa|Moong dal halwa|veg
Badam Halwa|420,7,42,25,3|katori:1 katori (about 80 g):80~|katori|almond halwa,badam halwa|Badam Halwa|veg
Kesari Bath|280,3.5,40,12,0.5|katori:1 katori (about 120 g):120~|katori|kesari,kesari bhath,rava kesari|Kesari bath|veg
Kheer (Rice)|140,3.5,21,4.5,0.2|katori:1 katori (about 150 g):150~;bowl:1 bowl (about 200 g):200~;small:1 small bowl (about 100 g):100~|katori|rice kheer,chawal ki kheer,kheer,payesh,gobindobhog payesh,kheer rice|Kheer (Rice),Rice kheer|veg
Payasam (Semiya)|160,3,25,5.5,0.3|katori:1 katori (about 150 g):150~;small:1 small bowl (about 100 g):100~|katori|semiya payasam,vermicelli payasam,seviyan kheer,vermicelli kheer|Payasam (Semiya),Vermicelli kheer|veg
Shrikhand|220,5.5,36,6,0|katori:1 katori (about 100 g):100~;small:1 small cup (about 70 g):70~|katori|shrikhand,amrakhand|Shrikhand,Sweetened yogurt (Shrikhand)|veg
Basundi|170,5,20,8,0|katori:1 katori (about 150 g):150~;small:1 small bowl (about 100 g):100~|katori|basundi|Basundi|veg
Rabri|250,7,22,15,0|katori:1 katori (about 100 g):100~;small:1 small bowl (about 70 g):70~|katori|rabri,rabdi|Thickened sweetened milk (Rabri)|veg
Phirni|160,4,24,5.5,0.2|katori:1 katori (about 120 g):120~;bowl:1 bowl (about 200 g):200~|katori|phirni,firni|Phirni|veg
Mishti Doi|160,4,23,5.5,0|cup:1 small cup (about 100 g):100~;katori:1 katori (about 150 g):150~|cup|mishti doi,mishti dahi,sweet curd,bhapa doi|Mishti Doi,Mishti Doi (Sweetened Fermented Yogurt)|veg
Kulfi|200,5,20,11,0|piece:1 kulfi stick (about 80 g):80~;large:1 large kulfi (about 120 g):120~|piece|kulfi,malai kulfi,matka kulfi|Kulfi|veg
Falooda|125,2.3,21,3.7,0.2|glass:1 glass (about 300 g):300~|glass|falooda,rose falooda|Falooda|veg
Puran Poli|295,6,54,6,2.5|piece:1 piece (about 90 g):90~|piece|puran poli,holige,obbattu,bobbatlu|Puran Poli (Sweet Lentil Stuffed Flatbread),Holige (Obbattu, Puran Poli)|veg
Ukadiche Modak|255,3.5,42,8,2|piece:1 modak (about 45 g):45~;two:2 modak (about 90 g):90~|piece|modak,ukdiche modak,steamed modak|Ukadiche Modak (Steamed Coconut Jaggery, 2 pcs)|veg
Sakkarai Pongal|236,3.5,41,6.5,1|katori:1 small bowl (about 150 g):150~|katori|sakkarai pongal,sweet pongal,chakkara pongal|Sakkarai Pongal (Sweet Jaggery Pongal)|veg
Dahi Vada|135,5,15,6,1|plate:1 plate, 2 vadas with curd (about 200 g):200~|plate|dahi vada,dahi bhalla,curd vada|Dahi Vada (2 pieces),Curd Vada (Dahi Vada)|veg

Palak Paneer|115,5.8,4.6,8.3,1.8|small:1 small katori (about 100 g):100~;katori:1 katori (about 150 g):150~;large:1 large katori (about 200 g):200~|katori|spinach paneer,palak paneer home,home palak paneer|Palak Paneer (Home style)|veg
Palak Paneer (Restaurant)|170,7.5,5,13.5,1.8|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|restaurant palak paneer||veg
Paneer Butter Masala|230,8,9,18,1|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~;small:1 small katori (about 100 g):100~|katori|paneer makhani,paneer butter masala,butter paneer|Paneer Butter Masala|veg
Kadai Paneer|190,9,7,14,1.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|kadhai paneer,kadai paneer|Kadai Paneer|veg
Shahi Paneer|240,8.5,9,19,1|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|shahi paneer|Shahi Paneer|veg
Matar Paneer|160,7.5,8,11,2.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|mutter paneer,matar paneer|Matar Paneer|veg
Paneer Bhurji|200,12,4,15,1|katori:1 katori (about 100 g):100~;large:1 large serving (about 150 g):150~|katori|paneer bhurji,paneer burji|Paneer Bhurji|veg
Dal Tadka|105,5.5,14,3.3,3|katori:1 katori (about 150 g):150~;small:1 small katori (about 100 g):100~;large:1 large katori (about 200 g):200~|katori|dal tadka,yellow dal,dal fry,toor dal,arhar dal,dal|Yellow Dal Tadka|veg
Dal Makhani|150,6,13,8,3.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|dal makhani,maa ki dal,dal makhni|Dal Makhani|veg
Moong Dal (Cooked)|95,6.5,15,1,3|katori:1 katori (about 150 g):150~;small:1 small katori (about 100 g):100~|katori|moong dal,mung dal,yellow moong dal|Moong Dal Cooked (1 katori)|veg
Chole Masala|150,6.5,20,5,5.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|chole,chana masala,chhole|Chole Masala|veg
Rajma Masala|130,6,18,3.8,5.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|rajma,rajma curry,rajma chawal rajma|Rajma Masala|veg
Sambar|60,3,9,1.5,2.5|katori:1 katori (about 150 g):150~;large:1 large katori (about 200 g):200~|katori|sambar,sambhar|Sambar (South Indian Vegetable),Sambar (Restaurant)|veg
Kadhi|90,3.5,8,5,0.5|katori:1 katori (about 150 g):150~;bowl:1 bowl (about 250 g):250~|katori|kadhi,kadhi pakoda,punjabi kadhi,gujarati kadhi||veg
Aloo Gobi|100,2.5,12,5,2.5|katori:1 katori (about 120 g):120~;large:1 large serving (about 180 g):180~|katori|aloo gobi,aloo gobhi,gobi aloo|Aloo Gobhi (Dry Sabzi)|veg
Bhindi Masala|95,2.3,8,6,3|katori:1 katori (about 100 g):100~;large:1 large serving (about 150 g):150~|katori|bhindi masala,bhindi sabzi,okra masala,bhindi fry|Bhindi Masala|veg
Baingan Bharta|94,2,8,6,3|katori:1 katori (about 120 g):120~|katori|baingan bharta,baigan bharta,brinjal bharta|Baingan Bharta|veg
Mixed Veg Curry|85,2.3,9,4.5,2.5|katori:1 katori (about 150 g):150~|katori|mixed veg,mix veg,mixed vegetable curry,veg curry|Mixed Veg Curry|veg
Aloo Matar|110,3,15,4.5,2.5|katori:1 katori (about 150 g):150~|katori|aloo matar,aloo mutter|Aloo Matar|veg
Egg Curry|137,8,5,9.5,0.8|two:2 eggs with gravy (about 200 g):200~;katori:1 katori gravy (about 150 g):150~|two|egg curry,anda curry,egg masala|Egg Curry (2 eggs with gravy)|egg
Butter Chicken|176,12,5,12,0.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|butter chicken,murgh makhani|Butter Chicken (Home portion),Empire Butter Chicken (Medium bowl)|nonveg
Chicken Curry|140,13,4,8,0.8|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|chicken curry|Chicken Curry|nonveg
Mutton Curry|190,15,3,13,0.8|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|mutton curry,mutton masala,lamb curry|Mutton Curry|nonveg
Fish Curry|115,12,3,6,0.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|fish curry,machli curry|Fish Curry|nonveg
Jeera Rice|150,2.9,27,3.2,0.5|katori:1 katori (about 150 g):150~;plate:1 plate (about 250 g):250~|katori|jeera rice,zeera rice|Jeera Rice|veg
Vegetable Biryani|150,3.5,24,4.5,1|plate:1 plate (about 300 g):300~;katori:1 katori (about 150 g):150~|plate|veg biryani,vegetable biryani,veg dum biryani|Veg Biryani|veg
Chicken Biryani|178,9,21,6.5,0.8|plate:1 plate (about 350 g):350~;katori:1 katori (about 150 g):150~|plate|chicken biryani,chicken dum biryani|Chicken Biryani|nonveg
Khichdi|105,4,17,2.3,1.5|katori:1 katori (about 150 g):150~;bowl:1 bowl (about 250 g):250~|katori|khichdi,khichri,dal khichdi|Khichdi|veg
Poha|131,2.7,21,4,1|plate:1 plate (about 200 g):200~;katori:1 katori (about 120 g):120~|plate|poha,kanda poha,aloo poha,avalakki,aval upma,aval|Poha (with peanuts & onions)|veg
Upma|120,2.8,18,4.2,1.2|katori:1 katori (about 150 g):150~;plate:1 plate (about 220 g):220~|katori|upma,rava upma,suji upma,uppittu,uppit,uppumavu|Upma (Rava upma with veggies)|veg
Pav Bhaji (Bhaji only)|115,2.8,14,5.5,2|katori:1 katori (about 150 g):150~;plate:1 plate (about 250 g):250~|katori|pav bhaji bhaji,bhaji|Bhaji (Pav Bhaji gravy)|veg
"""
ROWS += """
Chicken Pulao|160,8,20,5,0.8|plate:1 plate (about 300 g):300~;katori:1 katori (about 150 g):150~|plate|chicken pulav,chicken pulao|Chicken pulao|nonveg
Peanut Pulao|175,4,26,6,1.5|plate:1 plate (about 250 g):250~;katori:1 katori (about 150 g):150~|plate|peanut pulav,moongphali pulao|Peanut pulao|veg
Hara Chana Pulao (Green Chickpea)|150,4.5,24,4,2|plate:1 plate (about 250 g):250~;katori:1 katori (about 150 g):150~|plate|hara chana pulao,hare chane ka pulao|Green chickpeas pulao|veg
Navratan Pulao|156,3.5,23,5.5,1.5|plate:1 plate (about 250 g):250~;katori:1 katori (about 150 g):150~|plate|navratan pulao,navratna pulao|Navratan pulao|veg
Mutton Biryani|185,9,21,7,0.8|plate:1 plate (about 350 g):350~;katori:1 katori (about 150 g):150~|plate|mutton biryani,goat biryani,lamb biryani|Mutton Biryani,Mutton biryani/biriyani|nonveg
Lemon Rice|164,3,28,4.5,1|plate:1 plate (about 220 g):220~;katori:1 katori (about 150 g):150~|plate|lemon rice,chitranna,elumichai sadam,nimmakaya pulihora|Lemon rice (Pulihora, Elumichai sadam, Chitranna),Lemon Rice (Chitranna)|veg
Vangi Bhat|161,3.5,26,4.8,1.5|plate:1 plate (about 250 g):250~;katori:1 katori (about 150 g):150~|plate|vangi bhath,vangi bath,brinjal rice,eggplant rice|Eggplant/Brinjal rice (Vangi bhat)|veg
Curd Rice|118,3.5,17,4,0.3|plate:1 plate (about 250 g):250~;katori:1 katori (about 150 g):150~|plate|curd rice,thayir sadam,dahi chawal,perugu annam,mosaranna,mosaru anna,daddojanam|Curd rice|veg
Tamarind Rice (Puliyogare)|173,3,29,5,1.5|plate:1 plate (about 220 g):220~;katori:1 katori (about 150 g):150~|plate|puliyogare,puliogare,puliyodharai,tamarind rice,pulihora,puli sadam|Tamarind Rice (Puliyogare),Tamarind rice*|veg
Sweet Rice (Meetha Chawal)|209,3,38,5,0.3|katori:1 katori (about 150 g):150~|katori|sweet rice,meetha chawal,zarda,mithe chawal|Sweet rice|veg
Mutton Do Piaza|180,13,5,12,1|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|mutton do pyaza,do piaza|Mutton do piaza|nonveg
Shahi Chicken Masala|198,12,5,14.5,0.8|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|shahi chicken,chicken shahi masala|Shahi chicken masala|nonveg
Chicken Korma|189,12,5,13.5,0.8|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|chicken korma|Chicken korma|nonveg
Mutton Korma|216,13,5,16,0.8|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|mutton korma,lamb korma|Mutton korma|nonveg
Bathua Poori|330,6,36,18,3|piece:1 poori (about 35 g):35~|piece|bathua puri,bathua poori|Bathua poori|veg
Masala Omelette|188,12,2.5,14.5,0.3|piece:1 omelette, 2 eggs (about 110 g):110~|piece|egg omelette,omelette,omlette,stuffed omelette|Stuffed egg omelette/omlet|egg
Egg in a Pepper|128,8,5,8,1|piece:1 stuffed pepper (about 120 g):120~|piece|egg in pepper,egg stuffed pepper|Egg in a pepper|egg
Baked Stuffed Fish|168,19,4,8.5,0.5|piece:1 fillet (about 200 g):200~|piece|stuffed fish,baked fish|Baked stuffed fish|nonveg
Egg Noodles (Homemade)|146,5,26,2.5,1|bowl:1 bowl (about 250 g):250~|bowl|egg noodles,homemade noodles|Home made egg noodles|egg
Chicken Chowmein|152,6,22,4.5,1.2|plate:1 plate (about 300 g):300~|plate|chicken chowmein,chicken noodles,chicken chow mein|Chicken chowmein|nonveg
Chicken Manchurian|187,13,10,10.5,0.8|plate:1 plate, gravy (about 250 g):250~|plate|chicken manchurian|Chicken manchurian|nonveg
Chicken Lasagne|160,9,14,7.5,1|piece:1 slice (about 300 g):300~|piece|chicken lasagna,chicken lasagne|Chicken lasagne|nonveg
Mexican Rice|146,3,28,2.5,1|plate:1 plate (about 250 g):250~;katori:1 katori (about 150 g):150~|plate|mexican rice|Mexican rice|veg
Appam (Fermented Rice Hopper)|192,3.7,38,2.5,1|piece:1 appam (about 60 g):60~;two:2 appam (about 120 g):120~|piece|appam,aappam,palappam|Appam|veg
"""
ROWS += """
Meen Kuzhambu (Tamarind Fish Curry)|97,9,4,5,0.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|meen kuzhambu,meen kozhambu,meen kolambu,fish kuzhambu,fish kozhambu,meen kulambu,fish kulambu,kanyakumari fish curry||nonveg
Vatha Kuzhambu|98,2,10,5.5,2|katori:1 katori (about 150 g):150~|katori|vatha kuzhambu,vatha kozhambu,vathal kuzhambu,vatha kulambu,pulikuzhambu,puli kuzhambu||veg
Mor Kuzhambu|70,2.5,5,4.5,0.3|katori:1 katori (about 150 g):150~|katori|mor kuzhambu,mor kozhambu,mor kolambu,mor kulambu,moru curry,more kuzhambu||veg
Keerai Masiyal (Spinach)|67,3,6,3.5,2|katori:1 katori (about 150 g):150~|katori|keerai masiyal,keerai kootu,keerai,palak masiyal||veg
Paruppu Usili|130,7,12,6,4|katori:1 katori (about 100 g):100~|katori|paruppu usili,beans usili,usili||veg
Kozhukattai (Sweet, Steamed)|200,3,38,4,2|piece:1 piece (about 40 g):40~;two:2 pieces (about 80 g):80~|piece|kozhukattai,kolukattai,kozhukkattai,coconut jaggery kozhukattai||veg
Kuzhi Paniyaram|191,4,28,7,1|piece:1 piece (about 25 g):25~;plate:1 plate, 6 pieces (about 150 g):150~|piece|kuzhi paniyaram,paniyaram,appe,guntha ponganalu,gunta ponganalu||veg
Masala Vadai (Paruppu Vadai)|295,12,28,15,5|piece:1 piece (about 40 g):40~|piece|masala vadai,paruppu vadai,kadalai paruppu vadai||veg
Arisi Upma|136,3,22,4,1|katori:1 katori (about 150 g):150~;plate:1 plate (about 220 g):220~|katori|arisi upma,arisi rava upma,rice rava upma||veg
Paal Payasam|151,3.5,23,5,0.1|katori:1 katori (about 150 g):150~;small:1 small bowl (about 100 g):100~|katori|paal payasam,palpayasam||veg
Jigarthanda (Madurai)|119,3,19,3.5,0|glass:1 glass (about 300 g):300~|glass|jigarthanda,jigarthanda madurai||veg
Kari Dosa (Madurai Mutton Dosa)|201,8,22,9,1|piece:1 dosa (about 120 g):120~|piece|kari dosa,madurai kari dosa|Kari Dosai (Madurai Mutton Dosa)|nonveg
Mutton Chukka (Sukka)|248,22,4,16,0.5|serving:1 serving (about 150 g):150~|serving|mutton chukka,mutton sukka,mutton chukka varuval,mutton varuval|Mutton Sukka|nonveg
Muttai Parotta (Egg Parotta)|289,9,33,13.5,1|plate:1 plate (about 200 g):200~|plate|muttai parotta,egg parotta,madurai muttai parotta||egg
Kola Urundai (Mutton Meatballs)|249,14,10,17,1|piece:1 piece (about 30 g):30~;plate:1 plate, 5 pieces (about 150 g):150~|piece|kola urundai,kola urundai madurai,mutton kola||nonveg
Nattu Kozhi Kuzhambu (Country Chicken Curry)|161,16,4,9,0.8|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|nattu kozhi kuzhambu,nattu kozhi kozhambu,nattu kozhi kulambu,country chicken curry,kozhi kuzhambu||nonveg
Nandu Masala (Crab Masala)|130,14,5,6,0.5|serving:1 serving (about 200 g):200~|serving|nandu masala,crab masala,nandu varuval,crab curry||nonveg
Ennai Kathirikai (Stuffed Brinjal Curry)|131,2.5,10,9,3|katori:1 katori (about 120 g):120~|katori|ennai kathirikai,ennai kathirikkai,ennegayi,yennegai,ennegai||veg
Kambu Koozh (Pearl Millet Porridge)|53,1.5,10,0.8,1|glass:1 glass (about 250 g):250~|glass|kambu koozh,koozh,bajra porridge,kezhvaragu koozh||veg
Pazham Pori (Banana Fritters)|278,2.5,40,12,1.5|piece:1 piece (about 70 g):70~;two:2 pieces (about 140 g):140~|piece|pazham pori,ethakka appam,banana fritters,banana fry||veg
Arisi Paruppu Sadam|123,4,20,3,1.5|katori:1 katori (about 150 g):150~;plate:1 plate (about 250 g):250~|katori|arisi paruppu sadam,paruppu sadam,dal rice||veg
Thengai Sadam (Coconut Rice)|182,3,28,6.5,1.5|plate:1 plate (about 220 g):220~;katori:1 katori (about 150 g):150~|plate|thengai sadam,coconut rice,thenga choru,kobbari anna||veg
Paal Kova (Palkova)|326,9,50,10,0|piece:1 piece (about 30 g):30~|piece|paal kova,palkova,paalkova,palgova||veg
Mangalore Buns|268,4.5,40,10,1.5|piece:1 bun (about 80 g):80~|piece|mangalore buns,banana buns,mangalore banana buns||veg
Golibaje (Mangalore Bajji)|329,6,38,17,1.5|piece:1 piece (about 20 g):20~;plate:1 plate, 5 pieces (about 100 g):100~|piece|golibaje,goli baje,mangalore bajji,mangalore bonda||veg
Pundi (Rice Dumpling)|129,2.5,28,0.8,1|piece:1 piece (about 50 g):50~;two:2 pieces (about 100 g):100~|piece|pundi,ari unde,akki unde,pundi gatti||veg
Kadubu (Kotte Kadubu)|123,3,26,0.8,1|piece:1 piece (about 100 g):100~|piece|kadubu,kotte kadubu,hittu,kotte,idli in leaf||veg
Sanna (Mangalorean Idli)|129,3,27,1,1|piece:1 piece (about 60 g):60~;two:2 pieces (about 120 g):120~|piece|sanna,sannas,sana idli,toddy idli||veg
Patrode (Colocasia Leaf Roll)|192,5,26,7.5,3|piece:1 piece (about 50 g):50~;plate:1 plate, 3 pieces (about 150 g):150~|piece|patrode,pathrode,patra,alu vadi,arbi leaf roll||veg
Chakli (Chakkuli)|502,9,58,26,3|piece:1 piece (about 15 g):15~|piece|chakli,chakkuli,chakri||veg
Kodubale|480,7,55,25,2|piece:1 piece (about 15 g):15~|piece|kodubale,kodbale||veg
Tambuli (Coconut Curd Soup)|56,2,3,4,0.5|katori:1 katori (about 150 g):150~|katori|tambuli,thambuli,tambli||veg
Majjige Huli|72,3,6,4,0.5|katori:1 katori (about 150 g):150~|katori|majjige huli,majjiga huli||veg
Prawn Gassi (Mangalorean Prawn Curry)|140,11,6,8,0.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|prawn gassi,chemmeen gassi,mangalorean prawn curry,sungta gassi||nonveg
Mangalore Rava Fish Fry|202,18,10,10,0.5|piece:1 piece (about 100 g):100~|piece|bangude fry,rava fry,mangalore fish fry,mackerel rava fry,kane rava fry,fish rava fry||nonveg
Shavige Bath (Lemon Semiya)|139,3,24,3.5,1|plate:1 plate (about 200 g):200~;katori:1 katori (about 150 g):150~|plate|shavige bath,shavige,semiya bath,lemon semiya,vermicelli upma||veg
Palya (Karnataka Dry Vegetable)|93,2,10,5,2.5|katori:1 katori (about 100 g):100~|katori|palya,palya sabzi,beans palya,cabbage palya||veg
Shenga Chutney Pudi (Groundnut Chutney Powder)|518,22,22,38,6|tbsp:1 tbsp (about 8 g):8~;tsp:1 tsp (about 3 g):3~|tbsp|shenga chutney pudi,shenga chutney,shenga pudi,groundnut chutney powder,palli podi||veg
Shenga Holige (Groundnut Holige)|316,7,45,12,3|piece:1 piece (about 60 g):60~|piece|shenga holige,groundnut holige,kadlekai holige||veg
Girmit (Mandakki, Puffed Rice Mixture)|245,5,45,5,2|plate:1 plate (about 100 g):100~|plate|girmit,mandakki,churumuri,mandakki usli,borugula||veg
Dharwad Pedha|407,8,60,15,0|piece:1 piece (about 25 g):25~;two:2 pieces (about 50 g):50~|piece|dharwad pedha,dharwad peda,dharwad pedha sweet||veg
Pappu (Andhra Dal)|100,5.5,14,2.5,3|katori:1 katori (about 150 g):150~|katori|pappu,andhra dal,tomato pappu,mamidikaya pappu,dosakaya pappu,palakura pappu||veg
Gutti Vankaya Kura (Stuffed Brinjal)|147,3,9,11,3|katori:1 katori (about 120 g):120~|katori|gutti vankaya,gutti vankaya kura,stuffed brinjal curry,gutti vankai||veg
Kodi Kura (Andhra Chicken Curry)|170,16,4,10,0.8|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|kodi kura,andhra chicken curry,kodi pulusu,natu kodi kura|Andhra Chicken Curry|nonveg
Kodi Vepudu (Andhra Chicken Fry)|225,22,5,13,0.5|serving:1 serving (about 150 g):150~|serving|kodi vepudu,andhra chicken fry,chicken vepudu||nonveg
Royyala Iguru (Andhra Prawn Curry)|152,16,4,8,0.5|katori:1 katori (about 150 g):150~|katori|royyala iguru,royyala vepudu,royyala kura,andhra prawn fry||nonveg
Chepala Pulusu (Andhra Fish Curry)|105,11,4,5,0.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|chepala pulusu,chepa pulusu,andhra fish curry,fish pulusu||nonveg
Pachi Pulusu|37,1,6,1,0.5|katori:1 katori (about 150 g):150~|katori|pachi pulusu,pacchi pulusu,pachi pulusu andhra||veg
Ulava Charu (Horse Gram Soup)|61,4,9,1,3|katori:1 katori (about 150 g):150~|katori|ulava charu,ulavacharu,horse gram rasam,kollu rasam||veg
Avakaya (Andhra Mango Pickle)|247,2,8,23,3|tbsp:1 tbsp (about 15 g):15~;tsp:1 tsp (about 5 g):5~|tbsp|avakaya,avakkai,andhra mango pickle,mango avakaya||veg
Bendakaya Fry (Andhra Okra Fry)|140,2.5,10,10,3|katori:1 katori (about 100 g):100~|katori|bendakaya fry,bendakaya vepudu,okra fry||veg
Mirchi Ka Salan|154,3.5,8,12,2|katori:1 katori (about 120 g):120~|katori|mirchi ka salan,mirchi salan,mirch salan||veg
Bagara Baingan|147,3,9,11,3|katori:1 katori (about 120 g):120~|katori|bagara baingan,bagara baigan,bagare baingan||veg
Double Ka Meetha|301,6,40,13,0.5|serving:1 serving (about 120 g):120~|serving|double ka meetha,shahi tukda,double ka mitha||veg
Qubani Ka Meetha|155,1.5,36,0.5,3|katori:1 katori (about 120 g):120~|katori|qubani ka meetha,khubani ka meetha,apricot dessert||veg
Osmania Biscuit|477,6,66,21,1|piece:1 biscuit (about 10 g):10~|piece|osmania biscuit,osmania biscuits,irani biscuit||veg
Poornalu (Boorelu)|250,4,40,8,2|piece:1 piece (about 40 g):40~|piece|poornalu,poornam boorelu,boorelu,purnalu||veg
Sarva Pindi|196,5,26,8,2|piece:1 piece (about 90 g):90~|piece|sarva pindi,sarvapindi,tapala chekka||veg
Sakinalu (Telangana Murukku)|502,8,58,26,3|piece:1 piece (about 20 g):20~|piece|sakinalu,chakinalu,sakinalu telangana||veg
Punugulu|277,6,34,13,1.5|piece:1 piece (about 25 g):25~;plate:1 plate, 6 pieces (about 150 g):150~|piece|punugulu,punukulu,idli batter bajji||veg
Meen Curry (Kerala Red Fish Curry)|110,11,3,6,0.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|meen curry,kerala fish curry,nadan meen curry,meen vevichathu,fish curry kerala,kudampuli fish curry||nonveg
Beef Ularthiyathu (Kerala Beef Roast)|220,24,4,12,0.8|serving:1 serving (about 150 g):150~|serving|beef ularthiyathu,beef roast,kerala beef roast,beef olathiyathu||nonveg
Chemmeen Roast (Kerala Prawn Roast)|160,17,5,8,0.5|serving:1 serving (about 150 g):150~|serving|chemmeen roast,chemmeen masala,prawn roast kerala,chemmeen ularthiyathu||nonveg
Olan|90,2,8,5.5,2|katori:1 katori (about 150 g):150~|katori|olan,kerala olan||veg
Pulissery|81,3,6,5,0.5|katori:1 katori (about 150 g):150~|katori|pulissery,pulisseri,moru kachiyathu||veg
Kalan (Kerala)|124,3,10,8,2|katori:1 katori (about 100 g):100~|katori|kalan,kaalan,kerala kalan||veg
Erissery (Pumpkin and Beans)|113,4,13,5,3|katori:1 katori (about 120 g):120~|katori|erissery,erisseri,mathanga erissery||veg
Unniyappam|364,4,60,12,1.5|piece:1 piece (about 25 g):25~;three:3 pieces (about 75 g):75~|piece|unniyappam,unni appam,neyyappam||veg
Egg Roast (Kerala Mutta Roast)|136,9,6,8.5,1|serving:1 serving, 2 eggs with masala (about 200 g):200~|serving|egg roast,mutta roast,kerala egg roast,mutta curry||egg
Kerala Chicken Roast|199,20,5,11,0.8|serving:1 serving (about 150 g):150~|serving|kerala chicken roast,naadan kozhi roast,chicken roast kerala,kozhi varuthathu,kozhi ularthiyathu||nonveg
Pathiri (Malabar Rice Flatbread)|159,3.5,34,1,1|piece:1 piece (about 50 g):50~;two:2 pieces (about 100 g):100~|piece|pathiri,malabar pathiri,ari pathiri,nool pathiri||veg
Achappam|478,5,65,22,1.5|piece:1 piece (about 15 g):15~|piece|achappam,rose cookies,achu murukku||veg
Unnakaya (Stuffed Banana Fritter)|236,3,38,8,2|piece:1 piece (about 60 g):60~|piece|unnakaya,unakkaya||veg
Chena Mezhukkupuratti (Yam Stir-fry)|133,2,20,5,3|katori:1 katori (about 100 g):100~|katori|chena mezhukkupuratti,chena fry,elephant yam fry,suran fry||veg
Sambharam (Kerala Spiced Buttermilk)|25,1.5,2,1.2,0|glass:1 glass (about 250 g):250~|glass|sambharam,sambaram,moru,spiced buttermilk kerala,neer mor||veg
Inji Puli (Puli Inji)|145,1,34,0.5,2|tbsp:1 tbsp (about 15 g):15~|tbsp|inji puli,puli inji,inchi puli||veg
Chammanthi (Kerala Coconut Chutney)|187,3,10,15,4|katori:1 small katori (about 40 g):40~|katori|chammanthi,chammanthi podi,kerala coconut chutney||veg
Ethakka (Steamed Nendran Banana)|122,1.3,28.5,0.3,2|piece:1 banana (about 150 g):150~|piece|ethakka,nendran pazham,nendran banana,pazham,ethapazham||veg
Thalassery Chicken Biryani|187,9,22,7,0.8|plate:1 plate (about 350 g):350~;katori:1 katori (about 150 g):150~|plate|thalassery biryani,malabar biryani,kozhikode biryani,malabar chicken biryani||nonveg
"""
ROWS += """
Javvarisi Payasam (Sabudana)|151,2,28,3.5,0.2|katori:1 katori (about 150 g):150~;small:1 small bowl (about 100 g):100~|katori|javvarisi payasam,sabudana payasam,sago payasam,saggubiyyam payasam,sabudana kheer||veg
Paruppu Payasam (Moong Dal)|169,4,27,5,1.5|katori:1 katori (about 150 g):150~;small:1 small bowl (about 100 g):100~|katori|paruppu payasam,pasi paruppu payasam,moong dal payasam,pesara pappu payasam,payasam dal||veg
Parippu Curry (Sadya Dal)|105,6,13,3.5,3|katori:1 small katori (about 100 g):100~|katori|parippu curry,parippu,sadya parippu,kerala dal||veg
Kootu Curry (Kerala)|130,5,15,5.5,4|katori:1 small katori (about 100 g):100~|katori|kootu curry,kerala kootu curry,chena kadala kootu curry||veg
Pachadi (Kerala)|84,2,10,4,1.5|katori:1 small katori (about 80 g):80~|katori|pachadi,pineapple pachadi,beetroot pachadi,vellarikka pachadi,kichadi,kerala kichadi||veg
Ada Pradhaman|206,3,35,6,0.5|katori:1 small katori (about 100 g):100~|katori|ada pradhaman,ada payasam,pradhaman||veg
Pazham Pradhaman|194,2,32,6.5,0.8|katori:1 small katori (about 100 g):100~|katori|pazham pradhaman,banana pradhaman||veg
Naranga Curry (Kerala Lime Pickle)|92,1,12,4.5,2|tbsp:1 tbsp (about 15 g):15~;tsp:1 tsp (about 5 g):5~|tsp|naranga curry,naranga achar,kerala lime pickle,lemon pickle||veg
Pappadam (Fried)|432,18,45,20,5|piece:1 pappadam (about 10 g):10~;two:2 pappadam (about 20 g):20~|piece|pappadam,pappadum,appalam,appadam,papad fried,fried papad||veg
Kerala Banana Chips (Plain, Coconut Oil)|519,2.3,58,33,3.5|piece:1 chip (about 3 g):3~;handful:1 handful (about 25 g):25~;pack:1 small pack (about 30 g):30~;cup:1 cup (about 60 g):60~|piece>handful|banana chips,kerala banana chips,nendran banana chips,plain banana chips,banana wafers,plantain chips,ethakka upperi,kerala style banana chips|Banana Chips (30g)|veg
Nagercoil Banana Chips (Pepper)|525,2.5,57,34,3.5|piece:1 chip (about 2.5 g):2.5~;handful:1 handful (about 25 g):25~;pack:1 small pack (about 30 g):30~;cup:1 cup (about 60 g):60~|piece>handful|nagercoil banana chips,nagercoil style banana chips,pepper banana chips,masala banana chips,spicy banana chips,cake world banana chips,cake world nagercoil banana chips||veg
Pineapple Cheese Stick (Cocktail Stick)|229,12.8,7.2,16.6,0.7|piece:1 stick with cheese cube and pineapple chunk (about 20 g):20~;plate:1 plate, 6 sticks (about 120 g):120~|piece>plate|pineapple cheese stick,cheese pineapple stick,cheese and pineapple stick,pineapple and cheese cocktail sticks,cheese pineapple cocktail stick||veg
Cheese Cubes (Cheddar)|402,25,1.3,33,0|piece:1 cube (about 10 g):10~;plate:1 plate, 6 cubes (about 60 g):60~|piece>plate|cheese cubes,cheddar cubes,cheddar cheese cubes||veg
Cheese Corn Balls (Fried)|267,8,25,15,1.5|piece:1 ball (about 25 g):25~;plate:1 plate, 6 balls (about 150 g):150~|piece>plate|cheese corn balls,corn cheese balls,cheese corn nuggets||veg
Mozzarella Sticks (Fried)|302,13,22,18,1|piece:1 stick (about 30 g):30~;plate:1 plate, 5 sticks (about 150 g):150~|piece>plate|mozzarella sticks,cheese sticks,cheese fingers,fried cheese sticks||veg
Jalapeno Cheese Poppers (Fried)|286,9,22,18,1.5|piece:1 popper (about 28 g):28~;plate:1 plate, 6 poppers (about 170 g):170~|piece>plate|jalapeno poppers,jalapeno cheese poppers,cheese poppers||veg
Loaded Cheese Fries|249,7,26,13,2|plate:1 plate (about 250 g):250~;small:1 small plate (about 150 g):150~|plate|loaded fries,loaded cheese fries,cheesy fries,cheese fries||veg
Cheesy Nachos with Salsa|328,8,38,16,3|plate:1 plate (about 200 g):200~;small:1 small plate (about 120 g):120~|plate|cheesy nachos,nachos with salsa,nachos with cheese and salsa,loaded nachos||veg
Thick Cut Potato Fries (Seasoned)|222,3,30,10,2.5|plate:1 plate (about 200 g):200~;piece:1 piece (about 25 g):25~|plate|thick cut fries,seasoned thick cut fries,country style fries,country potatoes||veg
Sweet Potato Fries|249,2.5,35,11,4|plate:1 plate (about 150 g):150~;small:1 small plate (about 100 g):100~|plate|sweet potato fries||veg
Masala Fries (Indian Style)|265,3,34,13,3|plate:1 plate (about 150 g):150~;small:1 small plate (about 100 g):100~|plate|masala fries||veg
Cheesy Garlic Bread|331,11,38,15,2|piece:1 slice (about 35 g):35~;plate:1 plate, 4 slices (about 140 g):140~|piece>plate|cheesy garlic bread,cheese garlic bread,garlic bread with cheese||veg
Bruschetta (Tomato & Basil)|178,5,25,6.5,2|piece:1 piece (about 40 g):40~;plate:1 plate, 4 pieces (about 160 g):160~|piece>plate|bruschetta,tomato bruschetta,tomato basil bruschetta||veg
Chilli Cheese Toast|291,11,28,15,1.5|piece:1 piece (about 45 g):45~;plate:1 plate, 4 pieces (about 180 g):180~|piece>plate|chilli cheese toast,cheese chilli toast||veg
Stuffed Mushrooms (Baked, Cheese)|146,8,6,10,1|piece:1 mushroom (about 30 g):30~;plate:1 plate, 6 mushrooms (about 180 g):180~|piece>plate|stuffed mushrooms,baked stuffed mushrooms,cheese stuffed mushrooms||veg
Crispy Fried Mushrooms (Batter Fried)|233,5,24,13,2|plate:1 plate (about 150 g):150~;piece:1 piece (about 20 g):20~|plate|crispy fried mushrooms,fried mushrooms,mushroom 65,crispy mushroom||veg
Chilli Mushroom (Dry)|144,4,14,8,2|plate:1 plate (about 200 g):200~;small:1 small plate (about 120 g):120~|plate|chilli mushroom,dry chilli mushroom,mushroom chilli||veg
Mushroom Pepper Fry|111,4,8,7,2|plate:1 plate (about 150 g):150~;katori:1 katori (about 100 g):100~|plate|mushroom pepper fry,pepper mushroom,pepper mushroom fry||veg
Tandoori Mushroom (Starter)|89,5,6,5,2|plate:1 plate, 6 pieces (about 180 g):180~|plate|tandoori mushroom,mushroom tikka,tandoori mushroom tikka||veg
Baby Corn Chilli (Dry)|173,3,20,9,2|plate:1 plate (about 200 g):200~;small:1 small plate (about 120 g):120~|plate|baby corn chilli,chilli baby corn,baby corn manchurian,baby corn manchurian dry||veg
Crispy Baby Corn (Batter Fried)|245,4,28,13,2|plate:1 plate (about 150 g):150~;piece:1 piece (about 20 g):20~|plate|crispy baby corn,fried baby corn,baby corn fry,baby corn pakora||veg
Malai Broccoli (Tandoori)|133,7,6,9,2.5|plate:1 plate, 6 florets (about 150 g):150~|plate|malai broccoli,tandoori broccoli,broccoli malai tikka||veg
Tandoori Soya Chaap|189,17,10,9,2|plate:1 plate, 4 pieces (about 200 g):200~;piece:1 piece (about 50 g):50~|plate|tandoori soya chaap,soya chaap tikka,tandoori chaap,soya chaap starter||veg
Afghani Soya Chaap|218,15,8,14,1.5|plate:1 plate, 4 pieces (about 200 g):200~;piece:1 piece (about 50 g):50~|plate|afghani soya chaap,afghani chaap,malai soya chaap,malai chaap||veg
Paneer Fingers (Fried)|322,13,18,22,1|piece:1 finger (about 25 g):25~;plate:1 plate, 6 fingers (about 150 g):150~|piece>plate|paneer fingers,paneer popcorn,crispy paneer fingers,paneer sticks||veg
Paneer 65|257,12,14,17,1|plate:1 plate (about 180 g):180~;small:1 small plate (about 120 g):120~|plate|paneer 65||veg
Paneer Pakora|273,10,20,17,1.5|piece:1 pakora (about 30 g):30~;plate:1 plate, 5 pieces (about 150 g):150~|piece>plate|paneer pakora,paneer pakoda,paneer fritters||veg
Dahi Ke Kebab|205,8,14,13,1|piece:1 kebab (about 30 g):30~;plate:1 plate, 4 kebabs (about 120 g):120~|piece>plate|dahi ke kebab,dahi kebab,curd kebab||veg
Crispy Vegetables (Batter Fried)|224,3,26,12,2|plate:1 plate (about 200 g):200~;small:1 small plate (about 120 g):120~|plate|crispy vegetables,crispy veg,crispy fried vegetables,veg crispy||veg
Cauliflower Chilli (Dry)|164,3,20,8,2|plate:1 plate (about 200 g):200~;small:1 small plate (about 120 g):120~|plate|cauliflower chilli,chilli cauliflower,chilli gobi dry,gobi chilli||veg
Honey Chilli Lotus Stem (Crispy)|305,3,35,17,3|plate:1 plate (about 150 g):150~|plate|honey chilli lotus stem,crispy lotus stem,lotus stem chilli,kamal kakdi starter||veg
Tandoori Aloo (Starter)|145,3,22,5,2.5|plate:1 plate, 6 pieces (about 180 g):180~|plate|tandoori aloo,tandoori potato,achari aloo tikka||veg
Chilli Egg (Dry)|197,10,10,13,0.8|plate:1 plate (about 150 g):150~|plate|chilli egg,egg chilli,chilli egg dry,dry chilli egg||egg
Egg 65|206,11,9,14,0.5|plate:1 plate (about 150 g):150~|plate|egg 65,egg sixty five||egg
Chicken Popcorn (Fried Bites)|280,18,16,16,0.8|piece:1 bite (about 15 g):15~;plate:1 plate (about 150 g):150~|piece>plate|chicken popcorn,popcorn chicken bites,crispy chicken bites,chicken bites||nonveg
Crispy Chicken Fingers (Fried)|271,18,16,15,0.8|piece:1 finger (about 40 g):40~;plate:1 plate, 4 fingers (about 160 g):160~|piece>plate|chicken fingers,crispy chicken fingers,chicken strips,crispy chicken strips,chicken tenders||nonveg
Chicken Cheese Balls (Fried)|289,14,20,17,1|piece:1 ball (about 25 g):25~;plate:1 plate, 6 balls (about 150 g):150~|piece>plate|chicken cheese balls,cheesy chicken balls||nonveg
Chicken Malai Tikka|172,22,3,8,0.3|piece:1 piece (about 30 g):30~;plate:1 plate, 6 pieces (about 180 g):180~|piece>plate|chicken malai tikka,malai chicken tikka,malai tikka||nonveg
Chicken Hariyali Tikka|158,22,3,6.5,0.5|piece:1 piece (about 30 g):30~;plate:1 plate, 6 pieces (about 180 g):180~|piece>plate|chicken hariyali tikka,hariyali chicken tikka||nonveg
Chicken Afghani Tikka|190,21,3,10.5,0.3|piece:1 piece (about 30 g):30~;plate:1 plate, 6 pieces (about 180 g):180~|piece>plate|chicken afghani tikka,afghani chicken tikka,afghani chicken||nonveg
Pepper Chicken (Restaurant Dry Starter)|238,23,5,14,0.8|plate:1 plate (about 200 g):200~;small:1 small plate (about 120 g):120~|plate|pepper chicken dry,restaurant pepper chicken,chicken pepper dry,pepper chicken starter||nonveg
Chicken Ghee Roast (Starter)|270,22,5,18,0.8|plate:1 plate (about 200 g):200~|plate|chicken ghee roast,ghee roast chicken,mangalore chicken ghee roast||nonveg
Chicken Drums of Heaven|259,17,14,15,0.8|piece:1 piece (about 40 g):40~;plate:1 plate, 6 pieces (about 240 g):240~|piece>plate|drums of heaven,chicken drums of heaven,chicken drumettes||nonveg
Dragon Chicken|248,17,18,12,0.8|plate:1 plate (about 200 g):200~;small:1 small plate (about 120 g):120~|plate|dragon chicken||nonveg
Chicken Karaage (Japanese Fried Chicken)|254,20,12,14,0.5|piece:1 piece (about 30 g):30~;plate:1 plate, 6 pieces (about 180 g):180~|piece>plate|chicken karaage,karaage,japanese fried chicken||nonveg
Buffalo Chicken Wings|245,20,3,17,0.3|piece:1 wing (about 35 g):35~;plate:1 plate, 6 wings (about 210 g):210~|piece>plate|buffalo wings,buffalo chicken wings,hot wings||nonveg
BBQ Chicken Wings|250,19,12,14,0.3|piece:1 wing (about 35 g):35~;plate:1 plate, 6 wings (about 210 g):210~|piece>plate|bbq wings,bbq chicken wings,barbecue chicken wings||nonveg
Chicken Spring Roll (Fried)|252,10,26,12,1.5|piece:1 roll (about 40 g):40~;plate:1 plate, 4 rolls (about 160 g):160~|piece>plate|chicken spring roll,chicken spring rolls||nonveg
Fried Chicken Wonton|260,10,28,12,1|piece:1 wonton (about 20 g):20~;plate:1 plate, 6 wontons (about 120 g):120~|piece>plate|fried wonton,chicken wonton,fried chicken wonton,crispy wonton||nonveg
Chilli Fish (Dry)|211,16,12,11,0.5|plate:1 plate (about 200 g):200~;small:1 small plate (about 120 g):120~|plate|chilli fish,fish chilli,chilli fish dry,dry chilli fish||nonveg
Fish Amritsari|272,17,15,16,0.7|piece:1 piece (about 40 g):40~;plate:1 plate, 5 pieces (about 200 g):200~|piece>plate|fish amritsari,amritsari fish,amritsari fish fry,amritsari fish tikka||nonveg
Garlic Pepper Prawns (Dry)|151,18,4,7,0.4|plate:1 plate (about 150 g):150~|plate|garlic pepper prawns,pepper garlic prawns,pepper prawns,pepper prawn fry||nonveg
Prawn Koliwada|276,17,16,16,0.8|plate:1 plate (about 150 g):150~;piece:1 prawn (about 20 g):20~|plate|prawn koliwada,koliwada prawns,prawns koliwada||nonveg
Golden Fried Prawns|257,15,20,13,0.7|piece:1 prawn (about 25 g):25~;plate:1 plate, 6 prawns (about 150 g):150~|piece>plate|golden fried prawns,crispy fried prawns,fried prawns,prawn fry crispy||nonveg
Butter Garlic Prawns|170,17,3,10,0.3|plate:1 plate (about 150 g):150~|plate|butter garlic prawns,garlic butter prawns,garlic prawns||nonveg
Mutton Pepper Fry (Dry)|231,20,4,15,0.8|plate:1 plate (about 150 g):150~;katori:1 katori (about 100 g):100~|plate|mutton pepper fry,pepper mutton fry,mutton pepper dry||nonveg
Cocktail Sausages (Pan Fried)|303,12,3,27,0|piece:1 sausage (about 15 g):15~;plate:1 plate, 6 sausages (about 90 g):90~|piece>plate|cocktail sausages,pan fried sausages,fried sausages,sausage bites||nonveg
Veg Tacos (Crispy Shell)|232,9,22,12,2.5|piece:1 taco (about 80 g):80~;plate:1 plate, 3 tacos (about 240 g):240~|piece>plate|veg tacos,veg taco,crispy tacos,crispy taco||veg
Chicken Tacos (Crispy Shell)|240,13,20,12,2|piece:1 taco (about 80 g):80~;plate:1 plate, 3 tacos (about 240 g):240~|piece>plate|chicken tacos,chicken taco||nonveg
Cheese Quesadilla|300,13,26,16,1.5|piece:1 wedge (about 60 g):60~;plate:1 plate, 3 wedges (about 180 g):180~|piece>plate|cheese quesadilla,veg quesadilla||veg
Chicken Sliders (Mini Burgers)|256,13,24,12,1.5|piece:1 slider (about 90 g):90~;plate:1 plate, 3 sliders (about 270 g):270~|piece>plate|chicken sliders,mini chicken burgers,chicken slider,mini burgers||nonveg
Masala Peanuts (Bar Style, Fried)|414,18,18,30,6|katori:1 small bowl (about 60 g):60~;handful:1 handful (about 30 g):30~|katori|masala peanuts,fried masala peanuts,bar peanuts,peanut masala bar||veg
Masala Cashews (Roasted)|588,18,30,44,3|handful:1 handful (about 30 g):30~;katori:1 small bowl (about 60 g):60~|handful|masala cashews,masala cashew,roasted masala cashew,peri peri cashews||veg
Death By Chocolate (DBC), Corner House Ice Creams|311.75,5.44,36.02,16.79,0|dessert:1 dessert (417 g, as published by Corner House):417|dessert||Corner House Death By Chocolate|egg
Cake Fudge, Corner House Ice Creams|279.53,4.98,32.7,14.74,0|dessert:1 dessert (215 g, as published by Corner House):215|dessert||Cake Fudge, Corner House Ice Creams|egg
Cake A Mocha, Corner House Ice Creams|287.91,5.12,34.51,14.74,0|dessert:1 dessert (215 g, as published by Corner House):215|dessert|cake a mocha,cake a mocha corner house,choc a mocha,corner house cake a mocha|Sundaes, Choc A Mocha, Corner House|egg
Stewed apple with custard|263.3,3.6,52,5.2,2.9|piece:1 piece (about 110 g):110~|piece||Stewed apple with custard|veg
Apple snowballs|263.4,2.2,63.8,0.8,3.2|piece:1 piece (about 110 g):110~|piece||Apple snowballs|veg
Milk cake|366,8.7,26.2,25.6,0.2|piece:1 slice (about 70 g):70~|piece||Milk cake|veg
Cheese pizza|327.1,7.6,40.1,16.3,2.5|piece:1 piece (about 100 g):100~|piece||Cheese pizza|veg
Apple cinnamon pie|458.3,5.9,59.6,21.6,3.1|piece:1 slice (about 110 g):110~|piece||Apple cinnamon pie|veg
Lemon meringue pie|352.1,6.1,55.1,12.8,0.7|piece:1 slice (about 110 g):110~|piece||Lemon meringue pie|veg
Chocolate meringue pie|395.7,9.2,53.1,16.9,0.7|piece:1 slice (about 110 g):110~|piece||Chocolate meringue pie|veg
Cheese balls|402.9,1.3,2.8,42.9,0.1|piece:1 piece (about 20 g):20~|piece||Cheese balls|veg
Christmas cake|388.6,5.7,50.3,17.6,1.6|piece:1 slice (about 70 g):70~|piece||Christmas cake|veg
Strawberry and vanilla cake with butter icing|431.7,4.5,51.6,23.8,0.9|piece:1 slice (about 70 g):70~|piece||Strawberry and vanilla cake with butter icing|veg
Pizza|436.4,20.4,29.6,25.9,5.1|piece:1 slice (about 100 g):100~|piece||Pizza|veg
Chum chum|405.4,4.7,88.1,6,0.1|piece:1 piece (about 60 g):60~|piece||Chum chum|veg
Dil bahar|405.4,4.7,88.1,6,0.1|piece:1 piece (about 60 g):60~|piece||Dil bahar|veg
Rasbhari|405.4,4.7,88.1,6,0.1|piece:1 piece (about 60 g):60~|piece||Rasbhari|veg
Rajbogh|420.6,5.4,88.6,7.2,0.3|piece:1 piece (about 60 g):60~|piece||Rajbogh|veg
Chocolate eggless cake|357.2,7.6,49.8,15.1,0.4|piece:1 piece (about 70 g):70~|piece||Chocolate eggless cake|veg
Orange eggless cake|352.7,7.1,52.2,13.7,0.6|piece:1 piece (about 70 g):70~|piece||Orange eggless cake|veg
Soya chikki|318.8,5.4,47.3,11.7,2.7|piece:1 piece (about 25 g):25~|piece||Soya chikki|veg
Gram flour halwa (Besan halwa)|411.1,8.7,38.3,25.7,2.7|piece:1 piece (about 45 g):45~|piece||Gram flour halwa (Besan halwa)|veg
Finger millet biscuit (Ragi biscuit)|345.4,3,39.7,19.4,4.5|piece:1 biscuit (about 12 g):12~|piece||Finger millet biscuit (Ragi biscuit)|veg
Buttermilk biscuit|414.5,7.4,44.9,22.5,1.5|piece:1 biscuit (about 12 g):12~|piece||Buttermilk biscuit|veg
Sweet potato biscuit|447.3,7.8,57.5,20.1,3.4|piece:1 biscuit (about 12 g):12~|piece||Sweet potato biscuit|veg
Hazelnut cookies|423,5.4,33.8,30,2.1|piece:1 cookie (about 15 g):15~|piece||Hazelnut cookies|veg
Milk cookies|573.6,13.1,60.5,31.2,1.2|piece:1 cookie (about 15 g):15~|piece||Milk cookies|veg
Cranberry cookies|506.1,7.3,67.6,23.5,2.1|piece:1 cookie (about 15 g):15~|piece||Cranberry cookies|veg
Tutti fruitti biscuit|457.4,5.7,57.7,19.5,5.9|piece:1 biscuit (about 12 g):12~|piece||Tutti fruitti biscuit|veg
Lemon butter fish|320.5,32.8,1.5,20.5,0.7|piece:1 piece (about 120 g):120~|piece||Lemon butter fish|nonveg
Mango cheesecake|265.6,4.2,34.9,12.7,2|piece:1 slice (about 70 g):70~|piece||Mango cheesecake|veg
Finger millet cake (Ragi cake)|275.6,3.9,38.4,12.1,2.3|piece:1 slice (about 70 g):70~|piece||Finger millet cake (Ragi cake)|veg
Plain omelette/omlet|160,11,1,12.2,0|egg1:1-egg omelette (about 65 g):65~;egg2:2-egg omelette (about 130 g):130~;egg3:3-egg omelette (about 195 g):195~|egg2>egg2|plain omelette,omelette plain,plain omlet|Plain omelette/omlet,Omelette (Plain)|egg
Corn omelette/omlet|165,9,10,10,1|egg1:1-egg omelette (about 65 g):65~;egg2:2-egg omelette (about 130 g):130~;egg3:3-egg omelette (about 195 g):195~|egg2>egg2||Corn omelette/omlet|egg
French omelette/omlet|165,10.5,0.5,13,0|egg1:1-egg omelette (about 65 g):65~;egg2:2-egg omelette (about 130 g):130~;egg3:3-egg omelette (about 195 g):195~|egg2>egg2||French omelette/omlet|egg
Puffy omelette/omlet|150,10,0.6,11.5,0|egg1:1-egg omelette (about 65 g):65~;egg2:2-egg omelette (about 130 g):130~;egg3:3-egg omelette (about 195 g):195~|egg2>egg2||Puffy omelette/omlet|egg
Orange omelette/omlet|170,9,9,11,0.3|egg1:1-egg omelette (about 65 g):65~;egg2:2-egg omelette (about 130 g):130~;egg3:3-egg omelette (about 195 g):195~|egg2>egg2||Orange omelette/omlet|egg
Spanish omelette/omlet|150,7,10,9,1|egg1:1-egg omelette (about 65 g):65~;egg2:2-egg omelette (about 130 g):130~;egg3:3-egg omelette (about 195 g):195~|egg2>egg2||Spanish omelette/omlet|egg
Cheese and mushroom omelette/omlet|190,13,2,14.5,0.3|egg1:1-egg omelette (about 65 g):65~;egg2:2-egg omelette (about 130 g):130~;egg3:3-egg omelette (about 195 g):195~|egg2>egg2||Cheese and mushroom omelette/omlet|egg
Omelette (1 egg)|160,11,1,12.2,0|omelette:1 omelette made with 1 egg (about 65 g):65~|omelette|omelette oneegg||egg
Omelette (2 eggs)|160,11,1,12.2,0|omelette:1 omelette made with 2 eggs (about 130 g):130~|omelette|omelette twoegg||egg
Omelette (3 eggs)|160,11,1,12.2,0|omelette:1 omelette made with 3 eggs (about 195 g):195~|omelette|omelette threeegg||egg
Lemon cookies|480,6,66,21,1.5|piece:1 cookie (about 15 g):15~|piece||Lemon cookies|veg
Cardamom cookies (Elaichi cookies)|480,6,64,22,1.5|piece:1 cookie (about 15 g):15~|piece||Cardamom cookies (Elaichi cookies)|veg
Pav Bhaji (Plate, 2 Pav)|160,4.5,22,6.5,3|plate:1 plate, 2 pav and bhaji (about 270 g):270~;small:1 small plate, 1 pav and bhaji (about 180 g):180~|plate|pav bhaji,pavbhaji,mumbai pav bhaji,pav bhaji plate||veg
Cheese Sandwich (Grilled)|255,11,26,12,1.5|sandwich:1 sandwich, 2 slices bread with cheese (about 120 g):120~|sandwich|cheese sandwich,grilled cheese sandwich,cheese toast sandwich||veg
Marie Biscuit|430,7,76,10.5,2|piece:1 biscuit (about 7 g):7~;handful:3 biscuits (about 21 g):21~|piece|biscuit,biscuits,marie biscuit,marie biscuits,plain biscuit||veg
Sharkara Varatti (Jaggery Banana Chips)|482,1,70,22,2|handful:1 handful (about 30 g):30~|handful|sharkara varatti,sarkara upperi,jaggery banana chips||veg
Avial (Aviyal)|114,2.5,8,8,2.5|katori:1 katori (about 160 g):160~;small:1 small katori (about 100 g):100~|katori|aviyal,avial,avial kerala,kerala aviyal|Avial,Avial (Kerala Coconut Yogurt Mixed Veg)|veg
Sambar Rice (Sambar Sadam)|119,4,19,3,2|plate:1 plate (about 250 g):250~;katori:1 katori (about 150 g):150~|plate|sambar sadam,sambar rice,sambar saadam,sambar bath||veg
Vada Curry (Chennai)|130,6,14,5.5,2.5|katori:1 katori (about 150 g):150~|katori|vada curry,chennai vada curry||veg
Sambar Idli|80,3.5,13,1.5,1.5|plate:1 plate, 2 idli in sambar (about 250 g):250~|plate|sambar idli,idli sambar,idly sambar,ghee idli sambar||veg
Kanchipuram Idli|190,6,28,6,1.5|piece:1 idli (about 120 g):120~|piece|kanchipuram idli,kancheepuram idli,kanchi idli||veg
Onion Uttapam|196,5,27,7.5,1.5|piece:1 uttapam (about 130 g):130~|piece|onion uttapam,onion uthappam,uthappam,uttappam||veg
Akki Roti|189,3.5,28,7,1.5|piece:1 roti (about 80 g):80~|piece|akki roti,akki rotti,rice roti karnataka||veg
Sevai (Lemon / Coconut)|151,3,28,3,1|plate:1 plate (about 200 g):200~|plate|sevai,rice sevai,idiyappam sevai,lemon sevai,coconut sevai,santhagai||veg
Ragi Malt|75,2.5,13,1.5,1.5|glass:1 glass (about 250 g):250~|glass|ragi malt,ragi kanji,ragi java,ragi porridge,finger millet malt||veg
Dibba Rotte|229,5,32,9,1.5|piece:1 rotte (about 120 g):120~|piece|dibba rotte,dibba rotti,minapa rotte,minapa rottelu||veg
Paneer Paratha|304,12.3,32,14.4,2.8|piece:1 medium paratha (about 90 g):90~;small:1 small paratha (about 70 g):70~;large:1 large paratha (about 110 g):110~|piece|paneer paratha,paneer parantha,paneer stuffed paratha,paneer ka paratha|Paneer Paratha,Paneer parantha/paratha|veg
Plain Paratha|330,9,53.2,9.6,8.2|piece:1 medium paratha (about 60 g):60~;small:1 small paratha (about 45 g):45~;large:1 large paratha (about 75 g):75~|piece|plain paratha,tawa paratha,plain tawa paratha,plain parantha,sada paratha,wheat paratha|Plain Tawa Paratha,Plain parantha/paratha,Plain Paratha|veg
Aloo Paratha|193.6,4.8,32.6,5.2,4.4|piece:1 medium paratha (about 130 g):130~;small:1 small paratha (about 100 g):100~;large:1 large paratha (about 160 g):160~|piece|aloo paratha,aloo parantha,potato paratha,alu paratha,aloo paratha with butter|Aloo Paratha (with butter),Potato Paratha / Aloo Paratha,Aloo Paratha|veg
Gobi Paratha|186.7,5.5,28.3,6.3,5.1|piece:1 medium paratha (about 110 g):110~;small:1 small paratha (about 85 g):85~;large:1 large paratha (about 135 g):135~|piece|gobi paratha,gobhi paratha,cauliflower paratha,gobi parantha|Gobi Paratha,Cauliflower Paratha|veg
Pea Paratha|221.4,7.2,33.7,6.6,6.6|piece:1 medium paratha (about 105 g):105~;small:1 small paratha (about 80 g):80~;large:1 large paratha (about 130 g):130~|piece|pea paratha,matar paratha,mutter paratha,green peas paratha|Pea Paratha|veg
Dal Paratha|242.9,8.4,36.6,7.3,6.6|piece:1 medium paratha (about 105 g):105~;small:1 small paratha (about 80 g):80~;large:1 large paratha (about 130 g):130~|piece|dal paratha,dal parantha,dal stuffed paratha,lentil paratha|Dal parantha/paratha|veg
Sprouted Moong Paratha|220,7.9,35.1,5.6,6.1|piece:1 medium paratha (about 105 g):105~;small:1 small paratha (about 80 g):80~;large:1 large paratha (about 130 g):130~|piece|sprouted moong paratha,moong sprouts paratha,sprouts paratha|Sprouted moong parantha/paratha|veg
Keema Paratha|290.5,14.1,28,14,4.2|piece:1 medium paratha (about 105 g):105~;small:1 small paratha (about 80 g):80~;large:1 large paratha (about 130 g):130~|piece|keema paratha,mutton keema paratha,chicken keema paratha,qeema paratha|Keema parantha/paratha|nonveg
Besan Spinach Paratha|214.1,7.8,31.3,6.8,5.8|piece:1 medium paratha (about 95 g):95~;small:1 small paratha (about 75 g):75~;large:1 large paratha (about 115 g):115~|piece|besan spinach paratha,palak paratha,spinach paratha,besan paratha|Besan Spinach Paratha|veg
Tandoori Paratha|305.7,9.4,55.8,5.6,8.6|piece:1 medium paratha (about 70 g):70~;small:1 small paratha (about 55 g):55~;large:1 large paratha (about 85 g):85~|piece|tandoori paratha,tandoori parantha|Tandoori parantha/paratha|veg
Onion Paratha|199,5.3,32.4,5.7,5.2|piece:1 medium paratha (about 100 g):100~;small:1 small paratha (about 80 g):80~;large:1 large paratha (about 120 g):120~|piece|onion paratha,pyaz paratha,onion green chilli paratha,pyaaz paratha|Onion-green chilli parantha/paratha|veg
Methi Paratha|230.3,7.4,37.4,6.1,5.8|piece:1 medium paratha (about 80 g):80~;small:1 small paratha (about 60 g):60~;large:1 large paratha (about 100 g):100~|piece|methi paratha,methi parantha,fenugreek paratha|Methi parantha/paratha|veg
Sattu Paratha|360.6,13.9,56.8,8.6,11.9|piece:1 medium paratha (about 90 g):90~;small:1 small paratha (about 70 g):70~;large:1 large paratha (about 110 g):110~|piece|sattu paratha,sattu parantha,sattu stuffed paratha|Sattu Paratha (Roasted Gram Flour Stuffed)|veg
Lachha Paratha|357.3,8.8,52.1,13.2,8.1|piece:1 medium paratha (about 75 g):75~;small:1 small paratha (about 60 g):60~;large:1 large paratha (about 90 g):90~|piece|lachha paratha,laccha paratha,layered paratha,lacha paratha|Lachha Paratha|veg
Masala Cheese Paratha|277,11,30.6,12.6,4.7|piece:1 medium paratha (about 100 g):100~;small:1 small paratha (about 80 g):80~;large:1 large paratha (about 120 g):120~|piece|cheese paratha,masala cheese paratha,cheese stuffed paratha|Masala Cheese Paratha|veg
Homemade Dry Chicken Curry (Chicken Sukka)|218.1,23.1,6.2,11,1.7|katori:1 katori (about 120 g):120~;bowl:1 bowl (about 180 g):180~;plate:1 plate (about 250 g):250~|katori|dry chicken curry,dry chicken gravy,chicken dry gravy,chicken dry curry,homemade dry chicken,chicken sukka,chicken sukkha,dry chicken masala,chicken dry masala,home chicken sukka||nonveg
Homemade Chicken Gravy (Chicken Curry)|118.8,11.8,4.1,6.1,1|katori:1 katori (about 150 g):150~;bowl:1 bowl (about 220 g):220~;plate:1 plate (about 280 g):280~|katori|homemade chicken curry,home style chicken curry,chicken gravy home,chicken curry home,chicken gravy,desi chicken curry,dhaba chicken curry home||nonveg
Homemade Chicken Masala (Semi-Dry)|153.2,15.3,5.3,7.8,1.4|katori:1 katori (about 130 g):130~;bowl:1 bowl (about 200 g):200~;plate:1 plate (about 260 g):260~|katori|homemade chicken masala,chicken masala home,semi dry chicken masala,chicken masala dry||nonveg
Homemade Pepper Chicken (Dry)|219,23.8,5.1,11.3,1.4|katori:1 katori (about 110 g):110~;bowl:1 bowl (about 160 g):160~;plate:1 plate (about 250 g):250~|katori|homemade pepper chicken,pepper chicken home,chicken pepper fry home,pepper chicken dry home||nonveg
Homemade Chicken Fry (Tawa Fry)|234.6,24.4,2.2,13.9,0.9|katori:1 katori (about 100 g):100~;bowl:1 bowl (about 150 g):150~;plate:1 plate (about 250 g):250~|katori|homemade chicken fry,chicken tawa fry,home chicken fry,pan fried chicken home,chicken fry dry||nonveg
Homemade Chicken Kurma|153.5,12.8,5,9.3,1.5|katori:1 katori (about 150 g):150~;bowl:1 bowl (about 220 g):220~;plate:1 plate (about 280 g):280~|katori|homemade chicken kurma,chicken korma home,chicken kurma home,coconut chicken kurma||nonveg
Homemade Kerala Chicken Curry (Coconut)|145.7,12,6.7,8,1.8|katori:1 katori (about 150 g):150~;bowl:1 bowl (about 220 g):220~;plate:1 plate (about 280 g):280~|katori|kerala chicken curry,nadan chicken curry home,coconut chicken curry,chicken curry kerala style home||nonveg
Homemade Chicken Keema (Dry)|209.8,20.5,5.5,11.5,1.4|katori:1 katori (about 110 g):110~;bowl:1 bowl (about 160 g):160~;plate:1 plate (about 250 g):250~|katori|homemade chicken keema,chicken keema home,chicken mince masala,chicken keema dry,chicken kheema||nonveg
Homemade Tandoori Chicken (Oven / Air-Fried)|228.6,27.4,3.5,11.4,0.9|katori:1 katori (about 120 g):120~;bowl:1 bowl (about 180 g):180~;plate:1 plate (about 250 g):250~|katori|homemade tandoori chicken,home tandoori chicken,air fryer chicken,oven chicken tikka home,chicken tikka home||nonveg
Homemade Chicken Stir Fry with Vegetables|167.1,18.3,3.5,8.7,0.9|katori:1 katori (about 150 g):150~;bowl:1 bowl (about 220 g):220~;plate:1 plate (about 280 g):280~|katori|homemade chicken stir fry,chicken veg stir fry,chicken capsicum fry,chicken capsicum dry||nonveg
Honey Cake|360,5,56,12.5,0.8|piece:1 bakery piece (about 80 g):80~;small:1 small piece (about 55 g):55~;large:1 large piece (about 110 g):110~|piece|honey cake,bakery honey cake,honey sponge cake,honey cake pastry|Honey cake|veg
Sponge Cake|340,6,55,11,0.8|slice:1 slice (about 50 g):50~;piece:1 bakery piece (about 70 g):70~;large:1 large slice (about 90 g):90~|slice|sponge cake,plain sponge cake,vanilla sponge cake,bakery sponge cake,tea cake|Sponge cake,Plain Sponge Cake|veg
Pan Seared Chicken Breast|182,30,0.5,6.4,0|breast:1 breast, cooked (about 150 g):150~;small:1 small breast (about 110 g):110~;large:1 large breast (about 200 g):200~|breast|pan seared chicken,pan seared chicken breast,seared chicken breast,pan fried chicken breast,pan grilled chicken breast,seared chicken,chicken breast pan seared||nonveg
Pan Seared Chicken Thigh (Boneless)|192,24,0,10,0|thigh:1 thigh, cooked (about 100 g):100~;thighs2:2 thighs (about 200 g):200~|thigh|pan seared chicken thigh,seared chicken thigh,pan fried chicken thigh,boneless chicken thigh pan seared||nonveg
Shredded Chicken (Boiled)|160,30,0,3.5,0|cup:1 cup (about 140 g):140~;katori:1 katori (about 100 g):100~|katori|shredded chicken,boiled shredded chicken,pulled chicken||nonveg
Garlic Butter Chicken (Pan Seared)|230,27,2,12.5,0|piece:1 breast with sauce (about 170 g):170~;katori:1 katori, cut up (about 130 g):130~|piece|garlic butter chicken,butter garlic chicken||nonveg
Lemon Herb Grilled Chicken|165,29,1.5,4.5,0|piece:1 breast, cooked (about 150 g):150~;katori:1 katori, cut up (about 120 g):120~|piece|lemon herb chicken,lemon pepper chicken,lemon herb grilled chicken,herb grilled chicken||nonveg
Peri Peri Grilled Chicken (Home Style)|185,27,3,7,0|piece:1 breast (about 160 g):160~;katori:1 katori, cut up (about 120 g):120~|piece|peri peri chicken,piri piri chicken,peri peri grilled chicken,homemade peri peri chicken||nonveg
Chicken Tikka (Home, Oven or Air-Fried)|160,25,3,5,0|plate:1 plate, 6 pieces (about 150 g):150~;piece:1 piece (about 25 g):25~|plate|home chicken tikka,chicken tikka oven,air fryer chicken tikka,homemade chicken tikka||nonveg
Chicken Steak with Pepper Sauce|200,26,3,9,0|piece:1 steak (about 180 g):180~|piece|chicken steak,pepper chicken steak,chicken steak pepper sauce,grilled chicken steak||nonveg
Teriyaki Chicken (Pan Seared)|190,24,10,5.5,0|katori:1 katori (about 130 g):130~;plate:1 plate (about 200 g):200~|katori|teriyaki chicken,pan seared teriyaki chicken,chicken teriyaki,homemade teriyaki chicken||nonveg
Honey Garlic Chicken|215,24,13,7.5,0|katori:1 katori (about 130 g):130~;plate:1 plate (about 200 g):200~|katori|honey garlic chicken,garlic honey chicken,honey glazed chicken,honey chicken||nonveg
Roasted Chicken Leg Quarter (Skin On)|215,24,0,13,0|piece:1 leg quarter, edible meat (about 150 g):150~|piece|chicken leg quarter,roasted chicken leg,baked chicken leg,chicken leg piece roasted||nonveg
Baked Chicken Drumsticks|190,27,0,9,0|piece:1 drumstick, edible meat (about 60 g):60~;two:2 drumsticks (about 120 g):120~;three:3 drumsticks (about 180 g):180~|piece|baked chicken drumstick,grilled chicken drumstick,oven chicken drumsticks,chicken drumstick baked,air fried chicken drumstick||nonveg
Baked Chicken Wings (Plain)|230,22,0,16,0|piece:1 wing (about 35 g):35~;plate:6 wings (about 210 g):210~|piece|baked chicken wings,air fried chicken wings,oven chicken wings,grilled chicken wings||nonveg
Mooli Paratha|254,6,35,10,3|piece:1 paratha (about 90 g):90~|piece|mooli paratha,muli paratha,radish paratha|Radish Paratha|veg
Amritsari Kulcha (Stuffed)|269,7,40,9,2|piece:1 kulcha (about 110 g):110~|piece|amritsari kulcha,stuffed kulcha,aloo kulcha,paneer kulcha||veg
Shami Kebab|231,14,10,15,1.5|piece:1 kebab (about 40 g):40~;plate:1 plate, 4 pieces (about 160 g):160~|piece|shami kebab,shammi kebab,shami kabab||nonveg
Galouti Kebab|283,14,5,23,0.5|piece:1 kebab (about 40 g):40~;plate:1 plate, 4 pieces (about 160 g):160~|piece|galouti kebab,galawati kebab,galouti kabab||nonveg
Poori with Aloo Sabzi|276,6,36,12,3|plate:1 plate (about 200 g):200~|plate|bedmi puri,bedmi aloo,puri aloo,poori aloo,puri sabzi,poori sabzi,puri bhaji,poori bhaji,poori masala|Bedmi Puri with Aloo Sabzi|veg
Kachori with Aloo Sabzi|269,6,32,13,3|plate:1 plate, 2 kachori (about 200 g):200~|plate|kachori sabzi,kachori aloo,khasta kachori||veg
Imarti|422,4,70,14,0.5|piece:1 piece (about 40 g):40~|piece|imarti,amriti,jangiri||veg
Malpua|326,5,45,14,0.5|piece:1 piece (about 50 g):50~|piece|malpua,malpuwa,mal poa|Mal Pua|veg
Petha|257,1,62,0.5,0.5|piece:1 piece (about 40 g):40~|piece|petha,agra petha,pumpkin petha,kesar petha||veg
Ghevar|480,6,60,24,0.5|piece:1 piece (about 80 g):80~|piece|ghevar,ghewar,malai ghevar||veg
Til Gajak|474,9,60,22,3|piece:1 piece (about 25 g):25~|piece|gajak,til gajak,gajjak,gazak||veg
Rewri|447,8,70,15,2|handful:1 handful (about 30 g):30~|handful|rewri,revdi,rewdi||veg
Pinni|477,8,55,25,1.5|piece:1 piece (about 40 g):40~|piece|pinni,pinnis,punjabi pinni,atta pinni||veg
Panjiri|479,9,50,27,2|serving:1 serving (about 30 g):30~|serving|panjiri,panjeeri,panjri,sooji panjiri||veg
Tilkut|516,12,45,32,5|piece:1 piece (about 20 g):20~|piece|tilkut,tilkoot,til kut,gaya tilkut||veg
Thekua|441,7,65,17,2.5|piece:1 piece (about 40 g):40~|piece|thekua,khajuria,thekuas||veg
Dal Pitha|151,5,26,3,3|piece:1 piece (about 50 g):50~|piece|dal pitha,dal pithi,dal pitthi,dal dhuska||veg
Kala Chana Curry|140,7,19,4,5|katori:1 katori (about 150 g):150~|katori|kala chana curry,kala chana masala,black chana curry,black chickpea curry,kala chana sabzi||veg
Gujiya|415,6,55,19,1.5|piece:1 piece (about 50 g):50~|piece|gujiya,gujia,ghughra sweet,pedakiya||veg
Karanji|408,5,52,20,2|piece:1 piece (about 40 g):40~|piece|karanji,kajjikayalu,kajjikaya,neureos||veg
Khichu (Gujarati)|150,3,30,2,1|plate:1 plate (about 150 g):150~|plate|khichu,khichu gujarati||veg
Sev Usal|188,7,22,8,5|plate:1 plate (about 200 g):200~|plate|sev usal,sev usal pav,usal||veg
Zunka (Pithla)|161,6,14,9,3|katori:1 katori (about 100 g):100~|katori|zunka,pithla,pitla,jhunka,zhunka||veg
Amti (Maharashtrian Dal)|82,4,11,2.5,2.5|katori:1 katori (about 150 g):150~|katori|amti,katachi amti,maharashtrian amti,goda masala dal||veg
Varan (Maharashtrian Dal)|102,6,14,2.5,3|katori:1 katori (about 150 g):150~|katori|varan,varan bhaat,maharashtrian varan,plain dal||veg
Bharli Vangi (Stuffed Brinjal)|151,3,10,11,3|katori:1 katori (about 120 g):120~|katori|bharli vangi,bharli vangyachi bhaji,bharwa baingan,stuffed baingan||veg
Sol Kadhi|55,0.8,4,4,0.5|katori:1 katori (about 150 g):150~|katori|sol kadhi,solkadhi,kokum kadhi,kokum drink||veg
Bombil Fry (Bombay Duck)|220,14,14,12,0.5|plate:1 plate, 4 pieces (about 100 g):100~|plate|bombil fry,bombay duck fry,bombil,bombay duck||nonveg
Goan Chicken Xacuti|178,16,6,10,1.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|xacuti,chicken xacuti,shagoti,sagoti||nonveg
Pork Vindaloo|220,14,5,16,0.8|katori:1 katori (about 150 g):150~|katori|vindaloo,pork vindaloo,goan vindaloo,chicken vindaloo,vindalho||nonveg
Chicken Cafreal|178,18,4,10,0.8|serving:1 serving (about 150 g):150~|serving|cafreal,chicken cafreal,goan cafreal||nonveg
Bebinca|331,4,45,15,0.5|slice:1 slice (about 60 g):60~|slice|bebinca,bibik,goan bebinca||veg
Mohanthal|457,8,50,25,1.5|piece:1 piece (about 40 g):40~|piece|mohanthal,mohan thal,mohanthal sweet||veg
Sukhdi (Gol Papdi)|442,6,55,22,2|piece:1 piece (about 30 g):30~|piece|sukhdi,gol papdi,golpapdi,gur papdi||veg
Laapsi|198,4,32,6,2|katori:1 katori (about 120 g):120~|katori|laapsi,lapsi,lapsi sweet,fada lapsi,daliya halwa||veg
Ker Sangri|150,3,12,10,6|katori:1 small katori (about 80 g):80~|katori|ker sangri,kair sangri,ker sangri sabzi,panchkuta||veg
Laal Maas|236,18,5,16,1|katori:1 katori (about 150 g):150~|katori|laal maas,lal maas,rajasthani laal maas,mathania laal maas||nonveg
Mawa Kachori|428,7,55,20,1.5|piece:1 piece (about 70 g):70~|piece|mawa kachori,mawa kachauri,jodhpur mawa kachori||veg
Baati (Plain)|299,8,42,11,4|piece:1 baati (about 60 g):60~|piece|baati,bati,plain baati,rajasthani baati||veg
Dudhi Halwa (Lauki Halwa)|160,3,23,6.5,1.5|katori:1 katori (about 120 g):120~|katori|dudhi halwa,lauki halwa,ghiya halwa,doodhi halwa,bottle gourd halwa||veg
Doodhpak|152,4,24,4.5,0.2|katori:1 katori (about 150 g):150~|katori|doodhpak,dudhpak,dudh pak||veg
Kothimbir Vadi|240,7,26,12,3|piece:1 piece (about 30 g):30~|piece|kothimbir vadi,kothimbir wadi,coriander vadi,kothmir vadi||veg
Aloo Dum (Dum Aloo)|141,2.5,17,7,2.5|katori:1 katori (about 150 g):150~|katori|aloo dum,bengali aloo dum,alu dum||veg
Shukto|91,2.5,9,5,2.5|katori:1 katori (about 120 g):120~|katori|shukto,shukta,bengali shukto||veg
Chingri Malai Curry|171,13,5,11,0.5|katori:1 katori (about 150 g):150~|katori|chingri malai curry,chingri malaikari,prawn malai curry,daab chingri,prawn coconut curry bengali||nonveg
Ilish Macher Jhol (Hilsa Curry)|184,16,3,12,0.5|katori:1 piece with gravy (about 150 g):150~|katori|ilish,ilish macher jhol,hilsa curry,shorshe ilish,ilish bhapa,hilsa||nonveg
Cham Cham|296,8,48,8,0|piece:1 piece (about 50 g):50~|piece|cham cham,chamcham,chom chom||veg
Pantua|346,5,50,14,0.3|piece:1 piece (about 50 g):50~|piece|pantua,ledikeni,lady kenny||veg
Mochar Ghonto|110,3,10,6.5,3|katori:1 katori (about 100 g):100~|katori|mochar ghonto,mocha ghonto,banana flower curry,banana blossom curry||veg
Begun Bhaja|183,2,10,15,3|serving:1 serving, 4 slices (about 100 g):100~|serving|begun bhaja,baingan bhaja,brinjal fry bengali,begun bhaja bengali||veg
Aloo Posto|190,3.5,17,12,2.5|katori:1 katori (about 120 g):120~|katori|aloo posto,alu posto,posto,poppy seed potato||veg
Jhal Muri|173,4,28,5,2|bowl:1 bowl (about 100 g):100~|bowl|jhal muri,jhalmuri,jhal moori,muri mixture|Jhalmuri|veg
Pakhala (Fermented Rice)|69,1.5,15,0.3,0.5|bowl:1 bowl (about 250 g):250~|bowl|pakhala,pakhala bhata,pazhaya sadam,neeragaram,old rice water rice,panta bhat||veg
Chenna Poda|286,9,40,10,0.5|piece:1 piece (about 80 g):80~|piece|chenna poda,chhena poda,chhena podo||veg
Rasabali|303,7,35,15,0.5|piece:1 piece (about 60 g):60~|piece|rasabali,rasabali odisha||veg
Santula (Odia Mixed Veg)|58,2,7,2.5,2.5|katori:1 katori (about 150 g):150~|katori|santula,odia santula||veg
Machha Besara (Odia Fish Curry)|120,12,4,6.5,0.8|katori:1 katori (about 150 g):150~|katori|machha besara,macha besara,odia fish curry,machha tarkari||nonveg
Jadoh (Meghalaya Pork Rice)|187,9,22,7,1|plate:1 plate (about 300 g):300~|plate|jadoh,jadoh meghalaya,khasi jadoh||nonveg
Smoked Pork with Bamboo Shoot (Naga)|255,18,3,19,1|katori:1 katori (about 150 g):150~|katori|smoked pork,naga pork,naga smoked pork,axone pork||nonveg
Eromba (Manipuri)|91,5,10,3.5,3|katori:1 katori (about 100 g):100~|katori|eromba,iromba,manipuri eromba||veg
Singju (Manipuri Salad)|62,2,9,2,2.5|katori:1 katori (about 100 g):100~|katori|singju,manipuri singju,singgju||veg
Til Pitha (Assamese)|322,6,52,10,3|piece:1 piece (about 50 g):50~|piece|til pitha,pitha,assamese pitha,narikol pitha,ghila pitha,xunga pitha||veg
Masor Tenga (Assamese Sour Fish Curry)|79,10,3,3,0.5|katori:1 katori (about 150 g):150~|katori|masor tenga,tenga,assamese fish curry,sour fish curry assam||nonveg
Aloo Pitika|116,2,18,4,2|katori:1 katori (about 100 g):100~|katori|aloo pitika,alu pitika,assamese mashed potato||veg
Assamese Duck Curry|188,16,4,12,0.8|katori:1 katori (about 150 g):150~|katori|duck curry,assamese duck curry,haanh,duck masala||nonveg
Ema Datshi|151,7,6,11,1.5|katori:1 katori (about 150 g):150~|katori|ema datshi,emma datshi,kewa datshi,chilli cheese curry||veg
Thenthuk|82,4,12,2,1.5|bowl:1 bowl (about 300 g):300~|bowl|thenthuk,tenthuk,thenthuk soup,thukpa noodle soup||nonveg
Haak (Kashmiri Greens)|46,3,4,2,3|katori:1 katori (about 120 g):120~|katori|haak,haakh,kashmiri haak,kashmiri collard greens||veg
Siddu (Himachali)|216,7,38,4,2|piece:1 piece (about 80 g):80~|piece|siddu,sidu,himachali siddu,siddu with ghee||veg
Madra (Chamba)|149,7,10,9,1.5|katori:1 katori (about 150 g):150~|katori|madra,chamba madra,madhra,chana madra||veg
Kafuli (Uttarakhand)|67,4,6,3,2.5|katori:1 katori (about 150 g):150~|katori|kafuli,kapuli,kafuli uttarakhand,kafli||veg
Aloo Ke Gutke|143,2,18,7,2.5|katori:1 katori (about 100 g):100~|katori|aloo ke gutke,aloo gutke,gutke||veg
Bhatt Ki Churkani|112,6,13,4,4.5|katori:1 katori (about 150 g):150~|katori|bhatt ki churkani,bhatt churkani,black soybean curry,kumaoni bhatt||veg
Jhangora Kheer|147,3,26,3.5,1.5|katori:1 katori (about 150 g):150~|katori|jhangora kheer,barnyard millet kheer,jhangora||veg
Singodi|375,5,55,15,0.5|piece:1 piece (about 40 g):40~|piece|singodi,singori,almora singori||veg
Bhutte Ka Kees|144,4,22,4.5,2.5|katori:1 katori (about 120 g):120~|katori|bhutte ka kees,bhutte ka kis,indori kees,corn kees||veg
Faraa (Chhattisgarh Rice Dumpling)|156,3.5,31,2,1|piece:1 piece (about 60 g):60~|piece|faraa,farra,chhattisgarhi faraa,rice flour dumplings||veg
Dhokar Dalna|146,8,15,6,3.5|katori:1 katori with 3 pieces (about 150 g):150~|katori|dhokar dalna,dhoka dalna,bengali dhokar dalna||veg
Khichuri (Bengali Bhoger Khichuri)|128,4,20,3.5,1.5|katori:1 katori (about 150 g):150~;bowl:1 restaurant bowl (about 250 g):250~|katori|khichuri,bengali khichuri,bhoger khichuri,bhog khichuri||veg
Aloo Sabzi (Dry)|130,2,17,6,2.2|katori:1 katori (about 100 g):100~;large:1 large serving (about 150 g):150~|katori|aloo sabzi,aloo sabji,aloo ki sabzi,aloo ki sabji,aloo subzi,alu sabzi,alu sabji,potato sabzi,potato sabji,aloo fry,aloo bhaji,potato bhaji,dry potato|Dry potato|veg
Aloo Sabzi (Gravy)|90,1.6,12,4,1.5|katori:1 katori (about 150 g):150~;bowl:1 bowl (about 250 g):250~|katori|aloo sabzi gravy,aloo sabji gravy,aloo curry,potato curry,aloo rasedar,rasedar aloo,aloo tamatar,aloo tamatar sabzi,aloo ki sabzi gravy|Potato curry|veg
"""

def parse():
    out = []
    extra_file = pathlib.Path(__file__).resolve().parent / "subway_india_rows.txt"
    lines = ROWS.strip().splitlines() + (extra_file.read_text().splitlines() if extra_file.exists() else [])
    for line in lines:
        if not line.strip():
            continue
        name, per, port, base, aliases, replaces, diet = line.split("|")
        official = diet.endswith("!")  # a figure printed by the restaurant itself: exact, never flagged as an estimate
        diet = diet.rstrip("!")
        cal, p, c, f, fb = [float(x) for x in per.split(",")]
        exp = 4 * p + 4 * c + 9 * f
        if not official:
            assert abs(cal - exp) / cal < 0.12, (name, cal, exp)  # calories must agree with the macros
        base, _, bare = base.partition('>')  # "piece>handful": a number counts pieces, a bare mention logs a handful
        ports = portions(port)
        b = next(x for x in ports if x["key"] == base)
        k = b["grams"] / 100
        out.append({"n": name, "cal": round(cal * k), "p": round(p * k, 1), "c": round(c * k, 1), "f": round(f * k, 1),
                    "fb": round(fb * k, 1), "u": b["label"], "cat": "reference", "diet": diet,
                    "per100": {"cal": cal, "p": p, "c": c, "f": f, "fb": fb}, "portions": ports, "baseKey": base,
                    "baseGrams": b["grams"], **({"bareKey": bare} if bare else {}), "aliases": [a for a in aliases.split(",") if a], **({} if official else {"est": True}),
                    "replaces": [r for r in (replaces.split(";") if ";" in replaces else replaces.split(",")) if r]})
    return out

def main():
    entries = parse()
    drop = set()
    prefixes = []
    for e in entries:
        drop.add(e["n"].lower())
        for r in e["replaces"]:
            r = r.strip().lower()
            (prefixes.append(r[:-1]) if r.endswith("*") else drop.add(r))
    dropped = lambda n: n.lower().strip() in drop or any(n.lower().startswith(p) for p in prefixes)
    base_p, extra_p = D / "offlineFoodDb.json", D / "extraFoods.json"
    base = json.loads(base_p.read_text(encoding="utf-8"))
    extra = json.loads(extra_p.read_text(encoding="utf-8"))
    nb = [x for x in base if not dropped(x["n"])]
    ne = [x for x in extra if not dropped(x["n"])]
    base_p.write_text(json.dumps(nb, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    extra_p.write_text(json.dumps(ne + entries, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"removed {len(base)-len(nb)} base + {len(extra)-len(ne)} extra rows, added {len(entries)} entries")

if __name__ == "__main__":
    main()
