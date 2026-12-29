// Which kind of treat a name is. Drives both the line icon and the photo.
const KINDS = [
  ['iced', /\biced\b|cold coffee|frappe|shake|smoothie|lassi|\bcola\b|\bcoke\b|pepsi|\bsoda\b|soft drink|juice|mojito/],
  ['hot', /coffee|latte|cappuccino|mocha|tea\b|chai|espresso|kehwa/],
  ['frozen', /ice ?cream|gelato|kulfi|sundae|popsicle/],
  ['chocolate', /chocolate|choco|kitkat|dairy milk|brownie|churro/],
  ['cake', /cake|pastry|cupcake|donut|doughnut|cookie|oreo|biscuit|gulab|jalebi|ladoo|laddu|halwa|rasmalai|mithai|sweet|dessert/],
  ['burger', /burger|sandwich|sub\b|roll|wrap|kathi|pizza/],
  ['savory', /samosa|puff|kachori|momo|paneer|tikka|pakora|vada/],
  ['bowl', /biryani|rice|pulao|curry|dal|pasta|noodle|bhaji|thali|bowl|dosa|idli|pongal/],
  ['crunch', /chips|crisps|namkeen|bhujia|mixture|fries|popcorn|nachos|pani puri/],
];

export function treatKind(name = '') {
  const n = String(name).toLowerCase();
  return KINDS.find(([, re]) => re.test(n))?.[0] || 'bite';
}
