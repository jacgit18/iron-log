import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-582', feature: 'Program mode change notice', title: 'A line under the week card keeps saying the ticks are on the other program, after the notice is gone', persona: 'superset-builder', brief: 'mode-change-notice',
  steps: [
    'Sign in as Superset builder, set the Program mode menu to Monthly, use the A / B switch to show Program B for this week and tick the first exercise card of a day.',
    'Set Program mode to Fixed so the week shows Program A, then reload the page (the notice is gone; this stands in for coming back a day later).',
    'Read the line under the week card.',
    'Go to next week.',
    'Come back to this week and set Program mode to Monthly.',
  ],
  expected: [
    'Step 3: a line under the week card reads "This week has ticks and moves from Program B, which is not showing. Change Program mode to show them." and the Undo notice is no longer on screen.',
    'Step 4: the line is not shown on next week.',
    'Step 5: the week shows Program B, your ticked card is ticked, and the line is gone.',
  ],
};

export default scenario;
