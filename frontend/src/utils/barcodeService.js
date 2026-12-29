/**
 * barcodeService.js
 * 
 * Barcode lookup and nutrition extraction service for Indian FMCG & packaged foods.
 * Architecture:
 * 1. Instant local offline lookup for popular Indian FMCG barcodes (Cornitos, Opera, Lay's, Kurkure, Amul, Maggi, Britannia, etc.)
 * 2. Device-level persistent cache (wellora_barcode_db) with automatic sanitization of 0-calorie entries
 * 3. Live Open Food Facts API (v2 and v0 fallback with multi-field nutrient parser)
 * 4. Listed without nutrition, or not listed at all: the scanner asks for a photo of the label (LabelForm.jsx). Values are never guessed.
 */

import { lookupBarcodeInSupabase } from './supabase';
import { shareLabel } from './labelShare';
import { codeVariants, isProductBarcode } from './barcodeCodes';
import { pieceKind, correctFromLabel, LABELLED_BARCODES } from './pieceRules';
import { withPieces, per100Of, scale100 } from './packMath';

export { per100Of };

const LOCAL_STORAGE_KEY = 'wellora_barcode_db';

// Known Indian Packaged Snacks, Beverages & FMCG Barcodes (Pre-cached for instant 0ms offline logging)
export const BUILTIN_BARCODES = {
  // Nutella Hazelnut Spread with Cocoa (Ferrero) - 180g Jar (Barcode from physical jar: 8017 7425)
  '80177425': {
    food_name: 'Nutella Hazelnut Spread with Cocoa (180g)',
    brand: 'Ferrero / Nutella',
    pack_unit: 'jar',
    serving_unit: '1 tablespoon (15g)',
    serving_size: '15g',
    calories: 80,
    protein: 0.95,
    carbs: 8.6,
    fats: 4.6,
    fibre: 0.5,
    pack_weight_g: 180,
    pieces_per_pack: 12,
    piece_name: 'tablespoons',
    piece_singular: 'tablespoon',
    piece_weight_g: 15.0,
    default_mode: 'pieces',
    default_pieces: 1,
    pack_nutrition: { cal: 970, p: 11.3, c: 103.5, f: 55.6, fb: 6.3 },
    piece_nutrition: { cal: 80, p: 0.95, c: 8.6, f: 4.6, fb: 0.5 },
    official_100g: { cal: 539, p: 6.3, c: 57.5, f: 30.9, fb: 3.5 },
    barcode: '80177425'
  },
  '0080177425': {
    food_name: 'Nutella Hazelnut Spread with Cocoa (180g)',
    brand: 'Ferrero / Nutella',
    pack_unit: 'jar',
    serving_unit: '1 tablespoon (15g)',
    serving_size: '15g',
    calories: 80,
    protein: 0.95,
    carbs: 8.6,
    fats: 4.6,
    fibre: 0.5,
    pack_weight_g: 180,
    pieces_per_pack: 12,
    piece_name: 'tablespoons',
    piece_singular: 'tablespoon',
    piece_weight_g: 15.0,
    default_mode: 'pieces',
    default_pieces: 1,
    pack_nutrition: { cal: 970, p: 11.3, c: 103.5, f: 55.6, fb: 6.3 },
    piece_nutrition: { cal: 80, p: 0.95, c: 8.6, f: 4.6, fb: 0.5 },
    official_100g: { cal: 539, p: 6.3, c: 57.5, f: 30.9, fb: 3.5 },
    barcode: '0080177425'
  },

  // Britannia 50-50 Sweet & Salty Biscuits (Pocket Pack)
  '8901063016941': {
    food_name: 'Britannia 50-50 Sweet & Salty Biscuits (28.5g)',
    brand: 'Britannia',
    pack_unit: 'pack',
    serving_unit: 'pack (28.5g)',
    serving_size: '28.5g',
    calories: 138,
    protein: 2.1,
    carbs: 20.0,
    fats: 5.6,
    fibre: 0.8,
    pack_weight_g: 28.5,
    pieces_per_pack: 14,
    piece_name: 'biscuits',
    piece_singular: 'biscuit',
    piece_weight_g: 2.0,
    default_mode: 'pack',
    default_pack_fraction: 1.0,
    pack_nutrition: { cal: 138, p: 2.1, c: 20.0, f: 5.6, fb: 0.8 },
    piece_nutrition: { cal: 9.8, p: 0.15, c: 1.43, f: 0.40, fb: 0.06 },
    official_100g: { cal: 485, p: 7.5, c: 70.0, f: 19.5, fb: 2.8 },
    barcode: '8901063016941'
  },

  // Cornitos Nacho Crisps
  '8908001017206': {
    food_name: 'Cornitos Nacho Crisps, Sizzlin Jalapeno',
    brand: 'Cornitos',
    serving_unit: 'pack (60g)',
    serving_size: '60g',
    calories: 300,
    protein: 4.8,
    carbs: 38.4,
    fats: 14.4,
    fibre: 3.6,
    pack_weight_g: 60,
    pieces_per_pack: 30,
    piece_name: 'nachos',
    piece_singular: 'nacho crisp',
    piece_weight_g: 2.0,
    official_100g: { cal: 500, p: 8.0, c: 64.0, f: 24.0, fb: 6.0 },
    barcode: '8908001017206'
  },
  '8906013230016': {
    food_name: 'Cornitos Nacho Crisps, Sizzlin Jalapeno',
    brand: 'Cornitos',
    serving_unit: 'pack (60g)',
    serving_size: '60g',
    calories: 300,
    protein: 4.8,
    carbs: 38.4,
    fats: 14.4,
    fibre: 3.6,
    pack_weight_g: 60,
    pieces_per_pack: 30,
    piece_name: 'nachos',
    piece_singular: 'nacho crisp',
    piece_weight_g: 2.0,
    official_100g: { cal: 500, p: 8.0, c: 64.0, f: 24.0, fb: 6.0 },
    barcode: '8906013230016'
  },
  '8906013230023': {
    food_name: 'Cornitos Nacho Crisps, Cheese & Herbs',
    brand: 'Cornitos',
    serving_unit: 'pack (60g)',
    serving_size: '60g',
    calories: 305,
    protein: 5.1,
    carbs: 37.8,
    fats: 14.8,
    fibre: 3.2,
    pack_weight_g: 60,
    pieces_per_pack: 30,
    piece_name: 'nachos',
    piece_singular: 'nacho crisp',
    piece_weight_g: 2.0,
    official_100g: { cal: 508, p: 8.5, c: 63.0, f: 24.6, fb: 5.3 },
    barcode: '8906013230023'
  },
  '8906013230030': {
    food_name: 'Cornitos Nacho Crisps, Barbeque',
    brand: 'Cornitos',
    serving_unit: 'pack (60g)',
    serving_size: '60g',
    calories: 302,
    protein: 4.7,
    carbs: 38.2,
    fats: 14.6,
    fibre: 3.4,
    pack_weight_g: 60,
    pieces_per_pack: 30,
    piece_name: 'nachos',
    piece_singular: 'nacho crisp',
    piece_weight_g: 2.0,
    barcode: '8906013230030'
  },
  '8906013230047': {
    food_name: 'Cornitos Nacho Crisps, Tikka Masala',
    brand: 'Cornitos',
    serving_unit: 'pack (60g)',
    serving_size: '60g',
    calories: 304,
    protein: 4.8,
    carbs: 38.0,
    fats: 14.5,
    fibre: 3.3,
    pack_weight_g: 60,
    pieces_per_pack: 30,
    piece_name: 'nachos',
    piece_singular: 'nacho crisp',
    piece_weight_g: 2.0,
    barcode: '8906013230047'
  },

  // Opera Crisps
  '8906015500018': {
    food_name: 'Opera Potato Crisps (Sea Salt & Black Pepper)',
    brand: 'Opera',
    serving_unit: 'pack (55g)',
    serving_size: '55g',
    calories: 286,
    protein: 3.8,
    carbs: 31.9,
    fats: 16.0,
    fibre: 1.9,
    pack_weight_g: 55,
    pieces_per_pack: 35,
    piece_name: 'chips',
    piece_singular: 'crisp',
    piece_weight_g: 1.57,
    barcode: '8906015500018'
  },
  '8906015500025': {
    food_name: 'Opera Potato Crisps (Cheese & Jalapeno)',
    brand: 'Opera',
    serving_unit: 'pack (55g)',
    serving_size: '55g',
    calories: 292,
    protein: 4.1,
    carbs: 31.2,
    fats: 16.5,
    fibre: 1.8,
    pack_weight_g: 55,
    pieces_per_pack: 35,
    piece_name: 'chips',
    piece_singular: 'crisp',
    piece_weight_g: 1.57,
    barcode: '8906015500025'
  },
  '8906015500032': {
    food_name: 'Opera Potato Crisps (Italian Herbs)',
    brand: 'Opera',
    serving_unit: 'pack (55g)',
    serving_size: '55g',
    calories: 288,
    protein: 3.9,
    carbs: 31.5,
    fats: 16.2,
    fibre: 1.8,
    pack_weight_g: 55,
    pieces_per_pack: 35,
    piece_name: 'chips',
    piece_singular: 'crisp',
    piece_weight_g: 1.57,
    barcode: '8906015500032'
  },

  // Lay's India
  '8901491101837': {
    food_name: "Lay's India's Magic Masala Chips (50g)",
    brand: "Lay's",
    serving_unit: 'pack (50g)',
    serving_size: '50g',
    calories: 273,
    protein: 3.7,
    carbs: 27.0,
    fats: 17.0,
    fibre: 1.8,
    pack_weight_g: 50,
    pieces_per_pack: 35,
    piece_name: 'chips',
    piece_singular: 'chip',
    piece_weight_g: 1.43,
    barcode: '8901491101837'
  },
  '8901491001410': {
    food_name: "Lay's Classic Salted Potato Chips (50g)",
    brand: "Lay's",
    serving_unit: 'pack (50g)',
    serving_size: '50g',
    calories: 275,
    protein: 3.3,
    carbs: 26.0,
    fats: 17.5,
    fibre: 1.7,
    pack_weight_g: 50,
    pieces_per_pack: 35,
    piece_name: 'chips',
    piece_singular: 'chip',
    piece_weight_g: 1.43,
    barcode: '8901491001410'
  },
  '8901491001427': {
    food_name: "Lay's American Style Cream & Onion (50g)",
    brand: "Lay's",
    serving_unit: 'pack (50g)',
    serving_size: '50g',
    calories: 272,
    protein: 3.8,
    carbs: 26.3,
    fats: 16.8,
    fibre: 1.8,
    pack_weight_g: 50,
    pieces_per_pack: 35,
    piece_name: 'chips',
    piece_singular: 'chip',
    piece_weight_g: 1.43,
    barcode: '8901491001427'
  },
  '8901491102926': {
    food_name: "Lay's West Indies Hot 'N' Sweet Chilli (50g)",
    brand: "Lay's",
    serving_unit: 'pack (50g)',
    serving_size: '50g',
    calories: 268,
    protein: 3.5,
    carbs: 28.0,
    fats: 16.0,
    fibre: 1.5,
    barcode: '8901491102926'
  },

  // Kurkure & Bingo
  '8901491501019': {
    food_name: 'Kurkure Masala Munch (45g pack)',
    brand: 'Kurkure',
    serving_unit: 'pack (45g)',
    serving_size: '45g',
    calories: 251,
    protein: 2.6,
    carbs: 24.3,
    fats: 16.0,
    fibre: 1.4,
    barcode: '8901491501019'
  },
  '8901491501026': {
    food_name: 'Kurkure Green Chutney Style (45g pack)',
    brand: 'Kurkure',
    serving_unit: 'pack (45g)',
    serving_size: '45g',
    calories: 248,
    protein: 2.5,
    carbs: 24.5,
    fats: 15.8,
    fibre: 1.4,
    barcode: '8901491501026'
  },
  '8901725114138': {
    food_name: 'Bingo Mad Angles Achaari Masti (66g)',
    brand: 'Bingo',
    serving_unit: 'pack (66g)',
    serving_size: '66g',
    calories: 360,
    protein: 4.2,
    carbs: 40.0,
    fats: 20.4,
    fibre: 2.1,
    barcode: '8901725114138'
  },
  '8901725118907': {
    food_name: 'Bingo Tedhe Medhe Masala Tadka (45g)',
    brand: 'Bingo',
    serving_unit: 'pack (45g)',
    serving_size: '45g',
    calories: 248,
    protein: 2.4,
    carbs: 24.8,
    fats: 15.8,
    fibre: 1.2,
    barcode: '8901725118907'
  },

  // Maggi & Instant Noodles
  '8901058852846': {
    food_name: 'Maggi 2-Minute Masala Noodles (Single pack, 70g)',
    brand: 'Nestle Maggi',
    serving_unit: 'pack (70g)',
    serving_size: '70g',
    calories: 385,
    protein: 8.0,
    carbs: 53.0,
    fats: 15.5,
    fibre: 3.2,
    barcode: '8901058852846'
  },
  '8901058862142': {
    food_name: 'Maggi Special Masala Noodles (70g)',
    brand: 'Nestle Maggi',
    serving_unit: 'pack (70g)',
    serving_size: '70g',
    calories: 392,
    protein: 8.2,
    carbs: 52.5,
    fats: 16.0,
    fibre: 3.0,
    barcode: '8901058862142'
  },

  // Haldiram's
  '8904004400129': {
    food_name: "Haldiram's Aloo Bhujia",
    brand: "Haldiram's",
    serving_unit: 'serving (30g)',
    serving_size: '30g',
    calories: 175,
    protein: 2.5,
    carbs: 12.8,
    fats: 12.6,
    fibre: 1.5,
    barcode: '8904004400129'
  },
  '8904004400105': {
    food_name: "Haldiram's Bhujia Sev",
    brand: "Haldiram's",
    serving_unit: 'serving (30g)',
    serving_size: '30g',
    calories: 180,
    protein: 3.2,
    carbs: 11.5,
    fats: 13.5,
    fibre: 1.8,
    barcode: '8904004400105'
  },
  '8904004401560': {
    food_name: "Haldiram's Khatta Meetha",
    brand: "Haldiram's",
    serving_unit: 'serving (30g)',
    serving_size: '30g',
    calories: 158,
    protein: 2.8,
    carbs: 17.5,
    fats: 8.8,
    fibre: 1.2,
    barcode: '8904004401560'
  },

  // Biscuits & Cookies
  '8901719101038': {
    food_name: 'Parle-G Gluco Biscuits (65g pack)',
    brand: 'Parle',
    serving_unit: 'pack (65g)',
    serving_size: '65g',
    calories: 290,
    protein: 4.4,
    carbs: 51.0,
    fats: 8.2,
    fibre: 1.2,
    barcode: '8901719101038'
  },
  '8901063012211': {
    food_name: 'Britannia Good Day Butter Cookies',
    brand: 'Britannia',
    serving_unit: '2 biscuits (19g)',
    serving_size: '19g',
    calories: 95,
    protein: 1.2,
    carbs: 13.0,
    fats: 4.4,
    fibre: 0.4,
    barcode: '8901063012211'
  },
  '8901063011122': {
    food_name: 'Britannia Marie Gold Biscuits',
    brand: 'Britannia',
    serving_unit: '3 biscuits (20g)',
    serving_size: '20g',
    calories: 88,
    protein: 1.6,
    carbs: 15.6,
    fats: 2.2,
    fibre: 0.6,
    barcode: '8901063011122'
  },
  '7622201777265': {
    food_name: 'Oreo Original Sandwich Cookies',
    brand: 'Cadbury Oreo',
    serving_unit: '3 cookies (29g)',
    serving_size: '29g',
    calories: 140,
    protein: 1.5,
    carbs: 21.0,
    fats: 6.0,
    fibre: 0.8,
    barcode: '7622201777265'
  },

  // Dairy & Spreads
  '8901262010054': {
    food_name: 'Amul Pasteurised Butter',
    brand: 'Amul',
    serving_unit: '1 tbsp (14g)',
    serving_size: '14g',
    calories: 102,
    protein: 0.1,
    carbs: 0.1,
    fats: 11.5,
    fibre: 0.0,
    barcode: '8901262010054'
  },
  '8901262150057': {
    food_name: 'Amul Taaza Toned Milk (200ml)',
    brand: 'Amul',
    serving_unit: 'glass (200ml)',
    serving_size: '200ml',
    calories: 116,
    protein: 6.2,
    carbs: 9.4,
    fats: 6.0,
    fibre: 0.0,
    barcode: '8901262150057'
  },
  '8901262150101': {
    food_name: 'Amul Gold Full Cream Milk (200ml)',
    brand: 'Amul',
    serving_unit: 'glass (200ml)',
    serving_size: '200ml',
    calories: 160,
    protein: 6.5,
    carbs: 10.0,
    fats: 9.0,
    fibre: 0.0,
    barcode: '8901262150101'
  },
  '8901262030052': {
    food_name: 'Amul Masti Spiced Buttermilk (200ml)',
    brand: 'Amul',
    serving_unit: 'pack (200ml)',
    serving_size: '200ml',
    calories: 58,
    protein: 3.4,
    carbs: 4.6,
    fats: 3.0,
    fibre: 0.0,
    barcode: '8901262030052'
  },
  '80176800': {
    food_name: 'Nutella Hazelnut Spread with Cocoa',
    brand: 'Ferrero Nutella',
    serving_unit: '1 tbsp (15g)',
    serving_size: '15g',
    calories: 80,
    protein: 0.9,
    carbs: 8.6,
    fats: 4.6,
    fibre: 0.5,
    barcode: '80176800'
  },

  // Chocolates & Beverages
  '8901764012242': {
    food_name: 'Coca-Cola Original Taste (Can 300ml)',
    brand: 'Coca-Cola',
    serving_unit: 'can (300ml)',
    serving_size: '300ml',
    calories: 132,
    protein: 0.0,
    carbs: 33.0,
    fats: 0.0,
    fibre: 0.0,
    barcode: '8901764012242'
  },
  '8901764022241': {
    food_name: 'Thums Up Charged (Can 300ml)',
    brand: 'Thums Up',
    serving_unit: 'can (300ml)',
    serving_size: '300ml',
    calories: 120,
    protein: 0.0,
    carbs: 30.0,
    fats: 0.0,
    fibre: 0.0,
    barcode: '8901764022241'
  },
  '9002490100070': {
    food_name: 'Red Bull Energy Drink (250ml)',
    brand: 'Red Bull',
    serving_unit: 'can (250ml)',
    serving_size: '250ml',
    calories: 115,
    protein: 0.0,
    carbs: 27.0,
    fats: 0.0,
    fibre: 0.0,
    barcode: '9002490100070'
  },
  '8908006272013': {
    food_name: 'Epigamia Greek Yogurt (Natural, 90g)',
    brand: 'Epigamia',
    serving_unit: 'cup (90g)',
    serving_size: '90g',
    calories: 86,
    protein: 7.2,
    carbs: 5.4,
    fats: 4.0,
    fibre: 0.0,
    pack_weight_g: 90,
    pieces_per_pack: 1,
    piece_name: 'cups',
    piece_singular: 'cup',
    barcode: '8908006272013'
  },

  // Popular Indian D2C Protein, Dairy & FMCG Barcodes
  '8901262200103': {
    food_name: 'Amul High Protein Blueberry Shake (200ml)',
    brand: 'Amul',
    pack_unit: 'pack',
    serving_unit: 'pack (200ml)',
    serving_size: '200ml',
    calories: 132,
    protein: 20.0,
    carbs: 8.0,
    fats: 2.2,
    fibre: 0.5,
    pack_weight_g: 200,
    pieces_per_pack: 1,
    piece_name: 'packs',
    piece_singular: 'pack',
    barcode: '8901262200103'
  },
  '8901262200202': {
    food_name: 'Amul High Protein Rose Lassi (200ml)',
    brand: 'Amul',
    pack_unit: 'pack',
    serving_unit: 'pack (200ml)',
    serving_size: '200ml',
    calories: 108,
    protein: 15.0,
    carbs: 9.0,
    fats: 1.3,
    fibre: 0.5,
    pack_weight_g: 200,
    pieces_per_pack: 1,
    piece_name: 'packs',
    piece_singular: 'pack',
    barcode: '8901262200202'
  },
  '8901262010016': {
    food_name: 'Amul Pasteurised Butter (100g)',
    brand: 'Amul',
    pack_unit: 'pack',
    serving_unit: '1 tbsp (10g)',
    serving_size: '10g',
    calories: 722,
    protein: 0.5,
    carbs: 0.0,
    fats: 80.0,
    fibre: 0.0,
    pack_weight_g: 100,
    pieces_per_pack: 10,
    piece_name: 'tablespoons',
    piece_singular: 'tablespoon',
    default_mode: 'pieces',
    default_pieces: 1,
    barcode: '8901262010016'
  },
  '8901262170017': {
    food_name: 'Amul Malai Paneer Fresh Block (200g)',
    brand: 'Amul',
    pack_unit: 'pack',
    serving_unit: '100g',
    serving_size: '100g',
    calories: 632,
    protein: 40.0,
    carbs: 8.0,
    fats: 49.0,
    fibre: 0.0,
    pack_weight_g: 200,
    pieces_per_pack: 2,
    piece_name: '100g blocks',
    piece_singular: '100g block',
    default_mode: 'pieces',
    default_pieces: 1,
    barcode: '8901262170017'
  },
  '8908005471011': {
    food_name: 'Yogabar 20g Protein Bar (Choco Almond, 60g)',
    brand: 'Yogabar',
    pack_unit: 'bar',
    serving_unit: '1 bar (60g)',
    serving_size: '60g',
    calories: 240,
    protein: 20.0,
    carbs: 22.0,
    fats: 8.0,
    fibre: 7.0,
    pack_weight_g: 60,
    pieces_per_pack: 1,
    piece_name: 'bars',
    piece_singular: 'bar',
    barcode: '8908005471011'
  },
  '8906067020112': {
    food_name: 'MuscleBlaze Biozyme Performance Whey (Rich Chocolate, 1 Scoop 36g)',
    brand: 'MuscleBlaze',
    pack_unit: 'scoop',
    serving_unit: '1 scoop (36g)',
    serving_size: '36g',
    calories: 141,
    protein: 25.0,
    carbs: 4.6,
    fats: 2.5,
    fibre: 0.5,
    pack_weight_g: 36,
    pieces_per_pack: 1,
    piece_name: 'scoops',
    piece_singular: 'scoop',
    barcode: '8906067020112'
  },
  '8908014794019': {
    food_name: 'The Whole Truth Double Cocoa Protein Bar (52g)',
    brand: 'The Whole Truth',
    pack_unit: 'bar',
    serving_unit: '1 bar (52g)',
    serving_size: '52g',
    calories: 218,
    protein: 15.0,
    carbs: 19.0,
    fats: 9.1,
    fibre: 6.0,
    pack_weight_g: 52,
    pieces_per_pack: 1,
    piece_name: 'bars',
    piece_singular: 'bar',
    barcode: '8908014794019'
  },
  '8906086390018': {
    food_name: 'Pintola All Natural Peanut Butter Crunchy (350g Jar)',
    brand: 'Pintola',
    pack_unit: 'jar',
    serving_unit: '2 tbsp (32g)',
    serving_size: '32g',
    calories: 2080,
    protein: 105.0,
    carbs: 55.0,
    fats: 164.0,
    fibre: 27.0,
    pack_weight_g: 350,
    pieces_per_pack: 22,
    piece_name: 'tablespoons',
    piece_singular: 'tablespoon',
    default_mode: 'pieces',
    default_pieces: 2,
    barcode: '8906086390018'
  },
  '8904063200105': {
    food_name: "Haldiram's Aloo Bhujia (150g Pack)",
    brand: "Haldiram's",
    pack_unit: 'pack',
    serving_unit: '1 serving (30g)',
    serving_size: '30g',
    calories: 875,
    protein: 15.0,
    carbs: 65.0,
    fats: 61.5,
    fibre: 7.0,
    pack_weight_g: 150,
    pieces_per_pack: 5,
    piece_name: 'servings (30g)',
    piece_singular: 'serving (30g)',
    default_mode: 'pieces',
    default_pieces: 1,
    barcode: '8904063200105'
  },
  '8901088000505': {
    food_name: 'Saffola Masala Oats Classic Masala (40g Pack)',
    brand: 'Saffola',
    pack_unit: 'pack',
    serving_unit: '1 pack (40g)',
    serving_size: '40g',
    calories: 152,
    protein: 4.4,
    carbs: 26.8,
    fats: 3.0,
    fibre: 3.6,
    pack_weight_g: 40,
    pieces_per_pack: 1,
    piece_name: 'packs',
    piece_singular: 'pack',
    barcode: '8901088000505'
  }
};

/**
 * Get user-saved custom barcodes from localStorage with auto-sanitization of 0-calorie entries
 */
function getCustomBarcodes() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    const cleaned = {};
    for (const [code, item] of Object.entries(parsed)) {
      if (item && item.calories > 0) {
        cleaned[code] = item;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

/**
 * Keeps a barcode on this phone. It is shared with other users only with { share: true }, which is used
 * when the person has read the values off the pack and confirmed them (see labelShare.js).
 */
export function saveCustomBarcode(barcode, product, { share = false } = {}) {
  if (!barcode || !product || !(product.calories > 0)) return;
  try {
    const existing = getCustomBarcodes();
    existing[barcode] = {
      ...product,
      barcode,
      savedAt: new Date().toISOString()
    };
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(existing));
  } catch (err) {
    console.warn('Failed to save barcode to localStorage', err);
  }
  if (share) shareLabel(barcode, product);
}

/**
 * Helper: Safely parse a numeric macro value from nutriments dict across various keys and string types
 */
export function parseEnergyKcal(nutriments) {
  if (!nutriments) return 0;

  // Direct kcal values
  const directKcalKeys = [
    'energy-kcal_serving',
    'energy-kcal_100g',
    'energy-kcal',
    'energy-kcal_value',
    'calories_serving',
    'calories_100g',
    'calories'
  ];
  for (const k of directKcalKeys) {
    const v = nutriments[k];
    if (v !== undefined && v !== null && v !== '') {
      const num = typeof v === 'number' ? v : parseFloat(v);
      if (!isNaN(num) && num > 0) return Math.round(num);
    }
  }

  // Open Food Facts always stores the plain "energy" fields in kJ (a 180 kJ drink is 43 kcal, not 180)
  for (const k of ['energy-kj_100g', 'energy_100g', 'energy-kj', 'energy', 'energy-kj_serving', 'energy_serving']) {
    const num = parseFloat(nutriments[k]);
    if (num > 0) return Math.round(num / 4.184);
  }

  return 0;
}

/**
 * Barcode Repair & Suffix Matching:
 * When camera glare or curvature causes 1-2 digits of the manufacturer/country code to misread,
 * EAN-13 barcodes can produce a checksum that passes accidentally.
 * This checks if the last 5-6 digits (the item SKU) match a known Indian FMCG product in our verified database.
 */
export function findFuzzyBarcodeMatch(scannedBarcode) {
  if (!scannedBarcode) return null;
  const clean = String(scannedBarcode).replace(/[^0-9]/g, '');
  if (!clean) return null;

  // Exact match
  if (BUILTIN_BARCODES[clean]) {
    return { ...BUILTIN_BARCODES[clean], matchType: 'exact' };
  }

  // A code with a correct check digit was read properly: it is a different product, not a misread of a known one
  const misread = !isProductBarcode(clean);

  // 6-digit suffix match (high confidence)
  if (clean.length >= 6) {
    const suffix6 = clean.slice(-6);
    for (const [code, item] of Object.entries(BUILTIN_BARCODES)) {
      if (code.endsWith(suffix6)) {
        return {
          ...item,
          originalBarcode: code,
          scannedCode: clean,
          matchedSuffix: suffix6,
          matchType: misread ? 'suffix_repaired' : 'possible'
        };
      }
    }
  }

  // 5-digit suffix match
  if (clean.length >= 5) {
    const suffix5 = clean.slice(-5);
    for (const [code, item] of Object.entries(BUILTIN_BARCODES)) {
      if (code.endsWith(suffix5)) {
        return {
          ...item,
          originalBarcode: code,
          scannedCode: clean,
          matchedSuffix: suffix5,
          matchType: 'possible' // five digits are often shared by chance: only ever offered as a question
        };
      }
    }
  }

  return null;
}

/**
 * Normalizes product data ensuring accurate pack_nutrition and piece_nutrition are populated
 */
const gramsIn = (str) => {
  const m = String(str || '').match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams)\b/i);
  return m ? parseFloat(m[1]) : 0;
};
const PER_100G_UNIT = /^\s*(?:1\s*)?100\s*(?:g|gm|gms|grams?)\s*$/i;

/**
 * Normalizes product data. It never invents a pack weight: when the data does not say how much the
 * pack (or serving) weighs, the product is flagged `needs_weight` and the scanner asks the user.
 * weight_source: 'label' (given with the product), 'unit' (parsed from the serving label), 'user' (typed in).
 */
export function normalizeProductNutrition(prod) {
  if (!prod) return null;
  const p = { ...prod };
  const unitStr = p.serving_unit || p.serving_size || p.u || '';
  const per100 = p.basis === '100g' || PER_100G_UNIT.test(unitStr) || Boolean(p.official_100g && !p.pack_weight_g);
  const unitGrams = per100 ? 0 : gramsIn(unitStr);
  const trusted = /^verified_offline_db/.test(p.source || '') || p.weight_source === 'user' || p.weight_source === 'label' || p.weight_source === 'pack';
  // 60g was the old silent default: an old saved scan with 60g and no official data is not a real weight
  const suspect60 = p.pack_weight_g === 60 && !p.official_100g && !trusted && !p.weight_source;
  const hasWeight = Boolean(p.pack_weight_g) && !suspect60 && !p.pack_unknown;
  if (!hasWeight) {
    delete p.pack_weight_g; delete p.piece_nutrition; delete p.pack_nutrition;
    if (unitGrams > 0) { p.pack_weight_g = unitGrams; p.weight_source = 'unit'; }
  } else if (!p.weight_source) p.weight_source = trusted ? 'label' : 'unit';
  if (per100 && !p.official_100g && !hasWeight) {
    p.official_100g = { cal: p.calories || 0, p: p.protein || 0, c: p.carbs || 0, f: p.fats || 0, fb: p.fibre || 0 };
  }
  delete p.pack_unknown;
  if (!p.pack_weight_g) {
    // No pack weight, but we know what one truffle or marshmallow weighs: log by the piece
    const kind = pieceKind(p.food_name);
    // failing that, the serving weight the pack states
    const serving = kind || PER_100G_UNIT.test(unitStr) ? 0 : gramsIn(unitStr); // "100 g" is how the values are given, not a serving
    const piece = (p.piece_source === 'user' && p.piece_weight_g) || kind?.weight || serving;
    if (serving) p.serving_g = serving;
    if (!(p.official_100g?.cal > 0 && piece > 0)) {
      p.needs_weight = p.official_100g ? 'pack' : 'serving';
      return p;
    }
    p.pack_weight_g = piece;
    p.pack_unknown = true;
  }
  delete p.needs_weight;
  p.pack_unit = p.pack_unit || 'pack';
  p.pack_nutrition = p.pack_nutrition || (p.official_100g?.cal > 0
    ? scale100(p.official_100g, p.pack_weight_g)
    : { cal: p.calories || 0, p: p.protein || 0, c: p.carbs || 0, f: p.fats || 0, fb: p.fibre || 0 });
  p.default_pack_fraction = p.default_pack_fraction || 1.0;
  return withPieces(p);
}

/** The user gives the real pack weight: macros rescale to match. */
export function applyPackWeight(product, grams) {
  const g = Number(grams);
  if (!product || !(g > 0)) return product;
  return setPackDetails(product, { grams: g });
}

/** The user corrects the pack weight, the weight of one piece, or the label's per-100 g figures. */
export function setPackDetails(product, { grams, pieceGrams, per100 }) {
  if (!product) return product;
  const label = per100 || per100Of(product);
  const g = Number(grams) > 0 ? Number(grams) : (product.pack_unknown ? 0 : product.pack_weight_g);
  const next = { ...product, official_100g: label || undefined, v: 2 };
  delete next.pack_nutrition;
  delete next.piece_nutrition;
  delete next.pack_unknown;
  delete next.pieces_per_pack;
  if (Number(pieceGrams) > 0) { next.piece_weight_g = Number(pieceGrams); next.piece_source = 'user'; }
  if (g > 0) {
    next.pack_weight_g = g;
    next.weight_source = 'user';
    const whole = label ? scale100(label, g) : null;
    if (whole) Object.assign(next, { calories: whole.cal, protein: whole.p, carbs: whole.c, fats: whole.f, fibre: whole.fb });
    next.serving_unit = `1 pack (${g}g)`;
    next.basis = 'pack';
  } else {
    delete next.pack_weight_g;
    next.basis = '100g';
  }
  return normalizeProductNutrition(next);
}

let lookupKnownProduct = null;
/** Name, brand and pack size of the last code when the catalogue lists it without any nutrition values. */
export const lastKnownProduct = () => lookupKnownProduct;

let lookupNetworkFailed = false;
/** True when the last lookup could not reach the online catalogue (so 'not found' may just mean 'offline'). */
export function lastLookupWasOffline() { return lookupNetworkFailed; }

export async function lookupBarcode(rawBarcode) {
  if (!rawBarcode) return null;
  lookupNetworkFailed = false;
  lookupKnownProduct = null;
  for (const variant of codeVariants(rawBarcode)) {
    const hit = await lookupBarcodeExact(variant);
    if (hit) return hit;
  }
  return null;
}

async function lookupBarcodeExact(rawBarcode) {
  if (!rawBarcode) return null;
  const barcode = String(rawBarcode).trim();

  // 1. Built-in instant match (0ms latency)
  if (BUILTIN_BARCODES[barcode]) {
    return normalizeProductNutrition({
      ...BUILTIN_BARCODES[barcode],
      source: 'verified_offline_db'
    });
  }

  // 2. Optical Glare Suffix Repair (e.g. 7902048017206 -> 8908001017206 Cornitos)
  const repaired = findFuzzyBarcodeMatch(barcode);
  if (repaired && repaired.matchType === 'suffix_repaired') {
    return normalizeProductNutrition({
      ...repaired,
      source: 'verified_offline_db_repaired'
    });
  }

  // 3. Saved on this phone. What the user corrected themselves wins over everything below.
  // (older versions could save a guess borrowed from a similar food: those are not used any more)
  const kept = getCustomBarcodes()[barcode];
  const saved = kept?.calories > 0 && !(kept.source === 'open_food_facts_enriched' && kept.weight_source !== 'user') ? kept : null;
  const usesSaved = () => normalizeProductNutrition(correctFromLabel({ ...saved, source: saved.source || 'user_saved_cache' }));
  if (saved && saved.v === 2 && (saved.weight_source === 'user' || saved.piece_source === 'user')) return usesSaved();

  // 3b. Products checked against their own label
  if (LABELLED_BARCODES[barcode]) {
    return normalizeProductNutrition({ ...LABELLED_BARCODES[barcode], barcode, source: 'verified_offline_db' });
  }

  // 3c. Other saved matches. Old online answers took one serving for the whole pack, so look those up again.
  const stale = saved && saved.v !== 2 && /open_food_facts/.test(saved.source || '');
  if (saved && !(stale && typeof navigator !== 'undefined' && navigator.onLine)) return usesSaved();

  // 4. Online query to Supabase Community Barcodes + Open Food Facts
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    lookupNetworkFailed = true;
    return null;
  }

  try {
    const sbMatch = await lookupBarcodeInSupabase(barcode);
    if (sbMatch && sbMatch.calories > 0) {
      return normalizeProductNutrition(correctFromLabel(sbMatch));
    }
  } catch {}

  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`;
    let res;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    } catch {
      res = await fetch(url, { signal: AbortSignal.timeout(8000) }); // one retry: mobile networks drop the first request often
    }
    if (res.status >= 500) { lookupNetworkFailed = true; return null; }
    if (!res.ok) return null;

    const data = await res.json();
    if (data.status !== 1 || !data.product) {
      return null;
    }

    const p = data.product;
    const nutriments = p.nutriments || {};

    // Extract cleanest English product name
    const rawName = p.product_name_en || p.product_name || p.generic_name || 'Packaged Food';
    const brand = p.brands ? p.brands.split(',')[0].trim() : '';
    const fullName = brand && !rawName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} ${rawName}`
      : rawName;

    // Serving weight: only what the product states. Never assume one.
    let servingSize = p.serving_size || p.quantity || '';
    const servGrams = parseFloat(String(p.serving_quantity || '').replace(/[^\d.]/g, '')) || gramsIn(p.serving_size);
    const num = (k) => { const v = nutriments[k]; const x = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(x) ? x : null; };
    const pick = (keys) => { for (const k of keys) { const x = num(k); if (x !== null) return x; } return 0; };

    // Prefer the per-100 g figures and the declared pack quantity. One serving is not the pack.
    const packGrams = parseFloat(p.product_quantity) || gramsIn(p.quantity) || 0;
    const kcal100 = num('energy-kcal_100g') > 0 ? Math.round(num('energy-kcal_100g')) : 0;
    let basis = kcal100 || !(num('energy-kcal_serving') > 0) ? '100g' : 'serving';
    const suf = basis === 'serving' ? '_serving' : '_100g';
    let calories = basis === 'serving' ? Math.round(num('energy-kcal_serving')) : (kcal100 || parseEnergyKcal(nutriments));
    let protein = pick([`proteins${suf}`, `protein${suf}`]);
    let carbs = pick([`carbohydrates${suf}`, `carbs${suf}`]);
    let fats = pick([`fat${suf}`, `fats${suf}`]);
    let fibre = pick([`fiber${suf}`, `fibre${suf}`]);
    let per100g = basis === '100g' ? { cal: calories, p: protein, c: carbs, f: fats, fb: fibre } : null;
    if (basis === 'serving' && servGrams > 0) servingSize = `1 serving (${servGrams}g)`;
    else if (basis === '100g') servingSize = servGrams > 0 ? `1 serving (${servGrams}g)` : '100g';

    // The product is listed but has no nutrition. Never borrow numbers from a food with a similar name:
    // hand over the name and pack size, and let the user scan the label.
    if (calories <= 0) {
      lookupKnownProduct = { barcode, food_name: fullName, brand, pack_weight_g: packGrams > 0 ? packGrams : 0 };
      return null;
    }

    const result = {
      barcode,
      food_name: fullName,
      pack_weight_g: per100g && packGrams > 0 ? packGrams : undefined,
      weight_source: per100g && packGrams > 0 ? 'pack' : undefined,
      v: 2,
      brand: brand || 'Packaged Goods',
      serving_g: servGrams > 0 ? servGrams : undefined,
      serving_unit: servingSize || '1 serving',
      serving_size: servingSize || '1 serving',
      basis: basis === '100g' ? '100g' : undefined,
      official_100g: per100g || undefined,
      calories,
      protein,
      carbs,
      fats,
      fibre,
      image_url: p.image_front_small_url || p.image_front_url || null,
      source: 'open_food_facts'
    };

    // Auto-cache locally if it has verified macros so subsequent lookups are instantaneous
    if (result.calories > 0) {
      const normalized = normalizeProductNutrition(correctFromLabel(result));
      saveCustomBarcode(barcode, normalized);
      return normalized;
    }

    // Do NOT return empty zero-calorie products from community entries
    return null;
  } catch (err) {
    console.warn('Open Food Facts barcode lookup timed out or failed:', err);
    lookupNetworkFailed = true;
    return null;
  }
}

/**
 * Returns list of popular Indian sample barcodes for quick testing on devices without physical packaging
 */
export function getSampleBarcodes() {
  return [
    { label: 'Cornitos Nachos', code: '8908001017206', cal: 300 },
    { label: 'Opera Chips (Pepper)', code: '8906015500018', cal: 286 },
    { label: "Lay's Magic Masala", code: '8901491101837', cal: 273 },
    { label: 'Kurkure Masala Munch', code: '8901491501019', cal: 251 },
    { label: 'Maggi Noodles', code: '8901058852846', cal: 385 },
    { label: 'Amul Butter', code: '8901262010054', cal: 102 },
    { label: 'Good Day Cookies', code: '8901063012211', cal: 95 }
  ];
}
