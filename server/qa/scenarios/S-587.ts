import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-587', feature: 'Meal composer', title: 'Save as a meal puts the combination in Recipes with its foods linked, and rolls up to the same total', persona: 'meal-planner', brief: 'meal-composer',
  steps: [
    'Open Daily, Nutrition. In the Dinner heading row press "Add", press "Combine foods", add "Baked salmon" and "Egg and spinach scramble" (use "Search your foods"). Note the total.',
    'Press "Save as a meal". Read the message and the button.',
    'Press "Log to Dinner", then open Recipes and find the meal "Baked salmon with Egg and spinach scramble" (under Meals) and open it.',
    'Read the line starting "Per serving, from the parts" and the Ingredients list.',
  ],
  expected: [
    'Step 2: the message reads "Saved Baked salmon with Egg and spinach scramble as a meal in Recipes." and the button now reads "Saved as a meal" and cannot be pressed again; Log to Dinner is still available.',
    'Step 3: the combination is logged as one row under Dinner (as in S-585) and the meal exists in Recipes once.',
    'Step 4: the line reads "Per serving, from the parts: …" with the same kcal and protein as the total in step 1, followed by "2 of 2 ingredients counted."; the Ingredients list has Baked salmon and Egg and spinach scramble as links, each with the amount you set in the sheet.',
  ],
};

export default scenario;
