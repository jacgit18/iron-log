import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-585', feature: 'Meal composer', title: 'Combine two saved foods, watch one live total, and Log to Lunch writes one entry', persona: 'meal-planner', brief: 'meal-composer',
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add" (its name is "Add to Lunch"), then press "Combine foods".',
    'Read the title, the line under it and the total. In "Search your foods" type "Egg" and press "Add" next to "Egg and spinach scramble". Clear the box, type "Chicken" and press "Add" next to "Chicken and rice bowl".',
    'Read the "Name" box and the total. Note each food\'s kcal figure on its line.',
    'Press "More" on the Chicken and rice bowl line, then press "Less" once.',
    'Press "Log to Lunch".',
    'Read the status line, then look at the row in Lunch under "Eaten in Lunch".',
    'Look for "Less" and "More" buttons on that row, then press "Undo" in the status line.',
  ],
  expected: [
    'Step 2: the sheet is titled "Combine foods" with "Lunch · today" under it; with nothing added it says "Pick a food below to start." and the total says "Total: add a food to see it.".',
    'Step 3: each food is a line with its kcal figure, "Less", its amount and "More", and "Remove <food>". The "Name" box reads "Egg and spinach scramble with Chicken and rice bowl". The total reads one kcal number equal to the sum of the two lines\' kcal figures, with "Protein … g" and, when both foods have them, "Carbs … g · Fat … g" under it.',
    'Step 4: More raises that line\'s amount by one half step and the total goes up by half of that food\'s kcal; Less puts both back.',
    'Step 5: the sheet closes.',
    'Step 6: the status line reads "Logged Egg and spinach scramble with Chicken and rice bowl, 2 foods."; Lunch has one new eaten row with that name, its kcal and protein equal to the total you saw, "· 2 foods" after its numbers and the "Eaten" mark. Only one row was added.',
    'Step 7: the row has no "Less" or "More" buttons. After Undo the row is gone and Lunch is as before.',
  ],
};

export default scenario;
