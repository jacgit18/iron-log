import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-382', feature: 'Stretches board', title: 'To my stretches opens the form filled in; saving moves the stretch onto the board', persona: 'superset-builder', brief: 'stretch-board-add-no-library',
  steps: [
    'Board > Stretches > Stretches to try. Press To my stretches on a card.',
    'Read the form: Name, group, link and note are the card\'s. Set How often to Once in a while and press Save.',
    'Press Undo in the notice.',
  ],
  expected: [
    'The form opens titled Add <name> to my stretches with the card\'s details filled in.',
    'The card leaves Stretches to try and the stretch shows under Once in a while on the days.',
    'Undo puts the card back and takes the stretch off the days.',
  ],
};

export default scenario;
