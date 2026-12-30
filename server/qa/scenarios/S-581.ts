import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-581', feature: 'Program mode change notice', title: 'Changing Program mode so the week shows the other program says so, and Undo brings the ticks back', persona: 'superset-builder', brief: 'mode-change-notice',
  steps: [
    'Sign in as Superset builder, open the Board on this week and set the Program mode menu to Monthly.',
    'Use the A / B switch to show Program B for this week, then tick the first exercise card of a day and move another card to a different day.',
    'Set the Program mode menu to Fixed (Fixed always shows Program A).',
    'Read the notice that appears, then press Undo on it.',
  ],
  expected: [
    'Step 3: the Board now shows Program A with nothing ticked or moved, and a notice reads "Program mode changed. This week now shows Program A; ticks and moves made on Program B are hidden." with an Undo button.',
    'Step 4: Program mode is back on Monthly, the week shows Program B again, and the card you ticked and the card you moved are ticked and moved as you left them.',
  ],
};

export default scenario;
