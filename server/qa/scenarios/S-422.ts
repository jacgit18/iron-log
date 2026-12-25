import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-422', feature: 'Nutrition board', title: 'Planning a unit food on several days at once starts each day at the usual', persona: 'meal-planner', brief: 'planned-card-unit-and-usual',
  steps: [
    'Use the "Rice cube" food from S-418 (usual 2, unit "cube"); create it first if it is not there. Also save "Beef cube" the same way with Usual amount, optional 1 and One serving is called, optional "cube".',
    'Open Nutrition, press tomorrow\'s day name, press Add food, then Recipes. Under Which meal press Dinner and under Add to press This day on.',
    'Type "Rice cube" in Find a recipe and press Plan Rice cube for Dinner. Read the message, then read Rice cube in the columns for the next days.',
    'Under Add to press Pick days, type "Beef cube" in Find a recipe, tick two days in Pick days and press Plan Beef cube for Dinner. Press Done and read the Beef cube cards.',
  ],
  expected: [
    'Every day from tomorrow on that has room shows "Rice cube · 2 cubes" with the Planned tag.',
    'Each picked day shows "Beef cube · 1 cube" (singular at 1); days not picked have no Beef cube.',
    'A day that already held the food is skipped and named in the message, as before this change.',
  ],
};

export default scenario;
