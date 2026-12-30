import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-590', feature: 'Meal composer', title: 'One food alone logs fine: no warning, no food group asked for, named after the food', persona: 'meal-planner', brief: 'meal-composer', edge: true,
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add", then press "Combine foods".',
    'Press "Add" next to "Overnight oats" (find it with "Search your foods" if it is not in view) and nothing else. Read the "Name" box, the total and the buttons.',
    'Press "Log to Lunch".',
  ],
  expected: [
    'Step 2: the "Name" box reads "Overnight oats"; the total shows its kcal and protein; no message asks for a protein, a carb or a vegetable, and "Log to Lunch" is available. The button next to the food now reads "Added" and is greyed out (a food is added once; change its amount instead).',
    'Step 3: the status line reads "Logged Overnight oats, 1 food." and Lunch has one new eaten row "Overnight oats" with "· 1 food" and no "Less" or "More" buttons.',
  ],
};

export default scenario;
