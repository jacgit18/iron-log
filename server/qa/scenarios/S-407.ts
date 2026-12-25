import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-407', feature: 'Nutrition board', title: 'A food with a unit and a usual amount is planned at its usual and reads "2 cubes"', persona: 'meal-planner', brief: 'planned-card-unit-and-usual',
  steps: [
    'Open Foods, press + New, then Add a food. Type the Name "Rice cube", Calories per serving 200 and Protein per serving (g) 8. Type Usual amount, optional 2 and One serving is called, optional "cube". Press Save food.',
    'Open Nutrition. Press tomorrow\'s day name at the top of its column, press Add food and press Recipes.',
    'Under Which meal press Dinner. Type "Rice cube" in Find a recipe and press Plan Rice cube for Dinner. Press Done.',
    'Look at the Rice cube card in tomorrow\'s column.',
  ],
  expected: [
    'The card name line reads "Rice cube · 2 cubes" followed by the Planned tag, not "Rice cube × 2".',
    'After Plan, the sheet says "Planned Rice cube for Dinner."',
  ],
};

export default scenario;
