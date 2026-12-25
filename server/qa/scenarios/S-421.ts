import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-421', feature: 'Nutrition board', title: 'A food with no unit plans and reads as before; a usual with no unit reads "× 2"', persona: 'meal-planner', brief: 'planned-card-unit-and-usual', edge: true,
  steps: [
    'Open Foods, press + New, then Add a food. Save two foods with Save food: "Plain bar" (Calories per serving 200, Protein per serving (g) 8, nothing else) and "Egg two" (the same numbers, Usual amount, optional 2, One serving is called, optional left empty).',
    'Open Nutrition, press tomorrow\'s day name, press Add food, then Recipes. Under Which meal press Dinner.',
    'Type "Plain bar" in Find a recipe and press Plan Plain bar for Dinner. Then type "Egg two" and press Plan Egg two for Dinner. Press Done.',
    'Read both cards in tomorrow\'s column.',
  ],
  expected: [
    'The Plain bar card reads just "Plain bar" with the Planned tag: no "×", no "·" amount.',
    'The Egg two card reads "Egg two × 2" with the Planned tag (the usual of 2 is the start, with no unit to speak it in).',
  ],
};

export default scenario;
