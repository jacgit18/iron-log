import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-596', feature: 'Meal composer', title: 'Editing a logged saved meal and changing nothing but its name keeps its numbers and its foods', persona: 'meal-planner', brief: 'saved-meal-parts', edge: true,
  steps: [
    'Open Daily, Nutrition. In the Dinner heading row press "Add", press "Combine foods", add "Baked salmon" and "Egg and spinach scramble", press "Save as a meal", then open Recipes, open the meal "Baked salmon with Egg and spinach scramble" and press "Log". Note the kcal and protein of the new row in Nutrition.',
    'Press the row, press "Edit", change the "Name" box to "Salmon dinner" and press "Save changes".',
    'Read the row, press it, press "Edit" again and read the food lines.',
  ],
  expected: [
    'Step 2: the row is now named "Salmon dinner" with exactly the kcal and protein you noted, "2 foods" after its numbers, and still no "Less" or "More".',
    'Step 3: the sheet shows both foods with the same amounts as in S-595.',
  ],
};

export default scenario;
