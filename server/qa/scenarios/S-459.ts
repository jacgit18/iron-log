import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-459', feature: 'Stretches reference list', title: 'Collapse all folds every group of a day and Expand all opens them again; all folded leaves only the headers', persona: 'recipe-collector', brief: 'stretch-reference-list', edge: true,
  steps: [
    'On a desktop-width window open Board, Stretches. Read the button at the right end of Monday\'s header.',
    'Press it. Look at Monday, then at Tuesday.',
    'Open one group on Monday by tapping its header and read the button again.',
    'Press the button until it reads Expand all, press it, and reload the page.',
  ],
  expected: [
    'The button reads "Collapse all".',
    'Every group on Monday, in Pre-workout and Post-workout and the Occasional ones, shows only its header with the chevron pointing right, and the button now reads "Expand all". Tuesday is not changed by it, except that a group Monday shares with Tuesday (the same name in the same section) is shut there too.',
    'The button reads "Collapse all" again, because one group is open.',
    'Every group on Monday is open again with all its rows, and stays open after the reload.',
  ],
};

export default scenario;
