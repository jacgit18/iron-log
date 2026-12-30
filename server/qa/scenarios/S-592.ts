import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-592', feature: 'Program mode change notice', title: 'The Program mode radios in Settings give the same Undo notice, and leaving Settings drops it', persona: 'superset-builder', brief: 'mode-change-notice',
  steps: [
    'Sign in as Superset builder, set the Program mode menu on the Board to Monthly, use the B button of the Program A / B slider, check the week shows Program B (under Monthly some months already show B), and tick the first exercise card of a day. The programs of this persona are named Program A and Program B; if yours carry other names, read those in the notice texts below.',
    'Open Settings (the Settings tab, or the account badge menu when the badge replaces the tab) and, under Program mode, choose "Mode 1 ·" (the radio that runs Program A only).',
    'Read the notice in Settings, then press Undo on it.',
    'Choose "Mode 1 ·" again, then open the Board without pressing Undo.',
  ],
  expected: [
    'Step 2: a notice reads "Program mode changed. This week now shows Program A; ticks and moves made on Program B are hidden." with Undo and Dismiss buttons, in Settings, not only after you go back to the Board.',
    'Step 3: the "Mode 2 · Alternate monthly" radio is chosen again.',
    'Step 4: on the Board the Undo notice is gone (it belonged to the Settings visit), the week shows Program A with nothing ticked, and the line under the week card reads "This week has ticks and moves from Program B, which is not showing. Change Program mode to show them."',
  ],
};

export default scenario;
