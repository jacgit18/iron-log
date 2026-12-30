import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-594', feature: 'Program mode change notice', title: 'On a second device the line shows after a mode change, but not the Undo notice', persona: 'superset-builder', brief: 'mode-change-notice', edge: true,
  steps: [
    'Sign in as Superset builder in two browsers (call them 1 and 2) and open the Board on this week in both.',
    'In browser 1 set the Program mode menu to Monthly, use the B button of the Program A / B slider, check the week shows Program B (under Monthly some months already show B), and tick the first exercise card of a day. Reload browser 2 and check it shows Program B with the card ticked; if it still shows the old state, reload again after a few seconds.',
    'In browser 1 set Program mode to Fixed.',
    'Reload browser 2 (again after a few seconds if it still shows the old state) and look at it.',
  ],
  expected: [
    'Step 2: browser 2 shows Program B with the card ticked.',
    'Step 3: browser 1 shows the notice "Program mode changed. This week now shows Program A; ticks and moves made on Program B are hidden." with Undo.',
    'Step 4: browser 2 shows Program A with nothing ticked and the line "This week has ticks and moves from Program B, which is not showing. Change Program mode to show them." under the week card; it shows no Undo notice.',
  ],
};

export default scenario;
