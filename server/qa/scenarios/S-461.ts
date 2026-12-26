import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-461', feature: 'Stretches reference list', title: 'The week row has no arrows; This week shows only when another week is open', persona: 'recipe-collector', brief: 'stretch-reference-list',
  steps: [
    'On a desktop-width window open Board (Workout) and press the Next week arrow once. Then press Stretches. Read the week row.',
    'Press This week.',
    'Look for week arrows on the Stretches page, then switch to Workout and press Stretches again.',
  ],
  expected: [
    'The Stretches week row shows the date range of the following week (for example "Jan 4 – Jan 10") and a This week button, with no Previous week or Next week arrow. The days and stretches of that week show.',
    'The row shows this week\'s dates and the This week button is gone.',
    'There are no week arrows on Stretches at any time; the week is changed on the Workout board.',
  ],
};

export default scenario;
