import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-619', feature: 'Meal add-on', title: 'Add a food on a ticked planned card: it stays ticked, and Uncheck removes the whole meal', persona: 'meal-planner', brief: 'meal-addon',
  steps: [
    'Open Daily, Nutrition on today. In today\'s column find a planned card for a recipe (not a card marked "(meal)") that is not ticked. Tap the card to open it and read its buttons.',
    'Tap the card to fold it, press its tick box ("Check <name> as eaten"), then tap the card to open it again and read its buttons.',
    'Press "Add a food to <name>" (the button reads "Add a food"). Add any other food with "Add" in "Search your foods" and press "Save changes".',
    'Look at the card and at the rows of eaten food beside it.',
    'Press the card\'s tick box ("Uncheck <name> as eaten").',
  ],
  expected: [
    'Step 1: the open card has "Less", "More", "Unplan", "Copy to…" and "Move to…" but no "Add a food".',
    'Step 2: the card is ticked and its open panel now has "Add a food" beside "Copy to…" and "Move to…".',
    'Step 3: the sheet is titled "Add to <name>"; after Save the status line reads "Added <other food> to <name>."',
    'Step 4: the card is still ticked (its box reads "Uncheck <name> as eaten") and shows "· 2 foods"; no second eaten row appears.',
    'Step 5: the card is unticked and the combined entry is gone: the day\'s totals drop by the whole meal, the card has no "· 2 foods".',
  ],
};

export default scenario;
