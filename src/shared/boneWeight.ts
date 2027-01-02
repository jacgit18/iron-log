// A weight written for a bone-in cut ("2 lb chicken wings") is what was bought; USDA's rows are per 100 g of the edible part, so counting the whole weight overstates
// the food by the bones (brief assistant-recipe-gaps). The shares are 1 minus USDA's "refuse" percentage as quoted in ReFED's "U.S. Grocery Retail Food Inedible Parts
// Factors" (2019), Appendix B Table 4: wing 38%, leg 27%, whole chicken 32%, pork spareribs 30%, beef rib 16%. Drumstick 34% and bone-in thigh 16% are our reading of
// that table's 68% and 32%, which add two descriptions together. Cuts without a clean row (bone-in breast, pork chops, short ribs, T-bone, lamb) are left alone.

// Says the bone is already gone, or the line is not the cut at all. "Ground", "minced" and "shredded" count only when they are not about a spice or an aromatic ("with minced garlic").
const NOT_BONE = /\b(?:boneless|deboned|meat only|bones? removed|broth|stock|bouillon)\b|\b(?:ground|minced|shredded)\b(?![-\s]+(?:black|white|red|fresh|garlic|ginger|pepper|onion|shallot|cumin|coriander|paprika|cinnamon|cayenne)\b)|\b(?:cauliflower|tofu|seitan|mushroom|jackfruit|vegan|plant[-\s]based)[-\s]+wings?\b/i;
// Something used on the cut ("butter for the wings", "flour to coat the wings"), not the cut.
const USED_ON = /\b(?:for|coat|coating|toss|tossing|brush|brushing)\b(?:[-\s]+(?:the|your|these|chicken|pork|beef))*[-\s]+(?:wings?|drumettes|drumsticks?|legs?|thighs?|ribs)\b/i;
// A cut's word followed, directly or a word or two on, by one of these is a seasoning or sauce for it, or its meat alone. "with", "and" and the like start something else ("wings with dry rub").
const FOR_IT = /\b(?:wings?|drumettes|drumsticks?|legs?|thighs?|ribs)(?:[-\s]+(?!(?:with|and|in|for|plus)\b)[a-z]+){0,2}?[-\s]+(?:sauce|seasoning|rub|spice|marinade|glaze|mix|meat)\b/i;
const chicken = (line: string) => /\bchicken\b/i.test(line);
const boneIn = (line: string) => /\bbone[-\s]?in\b/i.test(line);

const CUTS: { share: number; has: (line: string) => boolean }[] = [
  { share: 0.68, has: l => /\bwhole (?:(?:raw|roasting|fryer|frying) )?chicken\b(?![-\s]*(?:wings?|breasts?|thighs?|legs?|drumsticks?))/i.test(l) },
  { share: 0.62, has: l => /\b(?:wings?|drumettes)\b/i.test(l) && !/\bturkey\b/i.test(l) },
  { share: 0.66, has: l => /\bdrumsticks?\b/i.test(l) && chicken(l) },
  { share: 0.73, has: l => /\bleg quarters?\b|\bchicken legs?\b/i.test(l) && chicken(l) },
  { share: 0.84, has: l => /\bthighs?\b/i.test(l) && chicken(l) && boneIn(l) },
  { share: 0.7, has: l => /\b(?:spare[-\s]?ribs|baby back ribs|pork (?:back )?ribs|st\.? louis ribs)\b/i.test(l) },
  { share: 0.84, has: l => /\bbeef (?:back )?ribs\b/i.test(l) && boneIn(l) },
];

/** The share of a stated weight that is food, for a bone-in cut; null when the weight is already all food or the cut is not one we have a figure for. */
export function edibleShare(line: string): number | null {
  if (NOT_BONE.test(line) || FOR_IT.test(line) || USED_ON.test(line)) return null;
  return CUTS.find(c => c.has(line))?.share ?? null;
}
