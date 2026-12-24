import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-381', feature: 'Stretches board', title: 'A stretch that was Library only is in Stretches to try with a tag, nothing lost', persona: 'superset-builder', brief: 'stretch-board-add-no-library', edge: true,
  steps: [
    'Use an account that still has old Library only stretches (an imported old data file, or an account saved before this change). Open Board > Stretches and scroll to Stretches to try.',
    'Count the stretches on a day before and after reloading the page.',
  ],
  expected: [
    'Each old Library only stretch is one card in Stretches to try with its link and note, tagged "moved from Library only"; none is on the days, none is listed twice.',
    'The day lists are the same after the reload and no card is duplicated.',
  ],
};

export default scenario;
