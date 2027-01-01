/* ---------- Not a food, a guess from the name (brief grocery-not-food). Pure. It only pre-ticks the Not a food tick on a receipt line's Add to list form; the person decides. ---------- */

// A short list to change in one place. A phrase counts when it is whole words of the name, so "foil" is not found inside "foiled" and "soap" is found in "dish soap".
// Words that are also foods ("sponge" cake, "wrap", "tea tree", garlic "bulb", razor clams) are left out on purpose: a missed non-food costs one tap, a wrong tick hides a real food.
const HOUSEHOLD = [
  'soap', 'detergent', 'bleach', 'cleaner', 'disinfectant', 'laundry', 'fabric softener', 'dishwasher',
  'paper towel', 'paper towels', 'toilet paper', 'tissue', 'tissues', 'napkin', 'napkins', 'aluminum foil', 'tin foil', 'plastic wrap', 'trash bag', 'trash bags', 'garbage bag', 'garbage bags', 'storage bags',
  'shampoo', 'conditioner', 'toothpaste', 'toothbrush', 'mouthwash', 'dental floss', 'deodorant', 'razors', 'lotion', 'sunscreen', 'wipes', 'diapers', 'diaper',
  'deposit', 'battery', 'batteries', 'light bulb', 'light bulbs', 'candle', 'candles',
];

const words = (name: string): string => ` ${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/** Whether the name looks like something that is not a food (dish soap, batteries, foil). A suggestion, never a decision. */
export const looksNonFood = (name: string): boolean => {
  const t = words(name);
  return HOUSEHOLD.some(w => t.includes(` ${w} `));
};
