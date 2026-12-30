import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-591', feature: 'Program mode change notice', title: 'Switching one week with the A and B buttons says so with Undo, and Undo puts the week back on its program', persona: 'superset-builder', brief: 'mode-change-notice',
  steps: [
    'Sign in as Superset builder, open the Board on this week and set the Program mode menu to Monthly.',
    'Press the B button of the Program A / B slider at the right end of the week bar, check the slider and the week show Program B (under Monthly some months already show B, so the button may change nothing), then tick the first exercise card of a day.',
    'Press the A button of the slider.',
    'Read the notice that appears, then press Undo on it.',
  ],
  expected: [
    'Step 3: the week shows Program A with nothing ticked, and a notice reads "Program changed for this week. This week now shows Program A; ticks and moves made on Program B are hidden." with an Undo button. The line under the week card reads "This week has ticks and moves from Program B, which is not showing. Change Program mode to show them."',
    'Step 4: the week shows Program B again, the card you ticked is ticked, the line under the week card is gone, and Program mode still reads Monthly.',
  ],
};

export default scenario;
