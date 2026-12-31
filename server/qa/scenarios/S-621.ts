import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-621', feature: 'Meal add-on', title: 'The entry changed in a second tab before Save: nothing is overwritten and the sheet says so', persona: 'meal-planner', brief: 'meal-addon', edge: true,
  steps: [
    'In tab 1 open Daily, Nutrition. In the Lunch heading row press "Add", press "Recipes", type "Overnight oats" in "Find a recipe", press "Log" next to it and press "Done". Note the amount between "Less" and "More".',
    'In tab 1 tap the row, press "Add a food" and add "Chicken and rice bowl". Do not save yet.',
    'Open a second tab of the app signed in as the same account, go to Daily, Nutrition and press "More" on the "Overnight oats" row in Lunch.',
    'Back in tab 1 (give it a few seconds, or switch away and back), press "Save changes".',
    'Press "Cancel", then look at the row in Lunch.',
  ],
  expected: [
    'Step 4: the sheet shows "Overnight oats changed since you opened this, so nothing was saved. Close this and try again." and stays open.',
    'Step 5: the row is the single "Overnight oats" at the larger amount from tab 2, with no "· 2 foods"; the add-on was not written and the change from tab 2 was not lost.',
  ],
};

export default scenario;
