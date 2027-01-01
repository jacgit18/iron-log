import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-760', feature: 'Hide Body weight after saving', title: 'A week with no weigh-in shows the Body weight box on the Board', persona: 'new-user', brief: 'body-weight-hide-after-save',
  steps: [
    'Open the Board in a desktop window and find Body weight in the week card.',
    'Press Next week, then press Previous week twice, reading the Body weight row each time.',
    'Press This week, then narrow the window to 375 px and find Body weight under the day tabs.',
  ],
  expected: [
    'This week has a "Body weight this week" row with an empty box, "lb" after it and a Save button.',
    'Next week and last week show the same empty box and Save button, labelled with the week they belong to ("Body weight, week of <date>").',
    'On the narrow window the row is inside the joined week and day card, under the day tabs, with the box and Save.',
  ],
};

export default scenario;
