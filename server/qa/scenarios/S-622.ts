import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-622', feature: 'Meal add-on', title: 'A combined row at 10 foods has no Add a food button', persona: 'recipe-collector', brief: 'meal-addon', edge: true,
  steps: [
    'Open Daily, Nutrition. In the Lunch heading row press "Add", then press "Combine foods".',
    'In "Search your foods" add these ten, one at a time with "Add" next to each: Egg and spinach scramble, Overnight oats, Chicken and rice bowl, Baked salmon, Lentil soup, Tofu stir fry, Tuna salad, Peanut butter banana toast, Beef and rice skillet, Berry yogurt bowl. (If one does not show, clear the box and look for it by its first word.)',
    'Read the line under the list of foods and try to press "Add" next to an eleventh food.',
    'Press "Log to Lunch". Tap the new row in Lunch and read the buttons at the bottom of the sheet.',
  ],
  expected: [
    'Step 3: the sheet says "A meal can hold 10 foods." and every other "Add" button is greyed out.',
    'Step 4: the row reads "· 10 foods"; its sheet has "Edit" but no "Add a food" button.',
  ],
};

export default scenario;
