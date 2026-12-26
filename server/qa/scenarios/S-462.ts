import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-462', feature: 'Stretches reference list', title: 'On a phone width the day tabs show the weekday with today marked, no count, and open on today', persona: 'recipe-collector', brief: 'stretch-reference-list',
  steps: [
    'Make the window phone width (375 px). Open Board, Stretches. Read the card with the week dates and the seven tabs, and see which day is shown.',
    'Tap another tab, then reload the page and open Stretches again.',
    'Open Workout, press Next week, press Stretches and look at the tabs.',
  ],
  expected: [
    'The tabs read Sun to Sat with nothing under the letters (no count, no check). Today\'s tab is marked as today (a screen reader says "today") and it is the selected one, so today\'s stretches are shown.',
    'The tapped day shows its stretches; after the reload the page opens on today again.',
    'No tab is marked as today in another week.',
  ],
};

export default scenario;
