import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-588', feature: 'Meal composer', title: 'With no saved foods, Combine foods says so and points to Foods', persona: 'diet-fresh', brief: 'meal-composer', edge: true,
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add", then press "Combine foods".',
    'Read the sheet below the title, and look at "Log to Lunch" and "Save as a meal".',
    'Press "Add a food in Foods".',
  ],
  expected: [
    'Step 2: the sheet says "You have no saved foods yet." followed by the link "Add a food in Foods" and ", then come back to combine it."; the total reads "Total: add a food to see it."; "Log to Lunch" and "Save as a meal" are greyed out; there is no search box and no list of foods.',
    'Step 3: the sheet closes and the Recipes screen opens, where a food can be added.',
  ],
};

export default scenario;
