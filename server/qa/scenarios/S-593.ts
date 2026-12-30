import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-593', feature: 'Program mode change notice', title: 'Undo does nothing once the mode was changed again, and the other week is not touched', persona: 'superset-builder', brief: 'mode-change-notice', edge: true,
  steps: [
    'Sign in as Superset builder, set the Program mode menu on the Board to Monthly, use the B button of the Program A / B slider, check the week shows Program B (under Monthly some months already show B), and tick the first exercise card of a day.',
    'Set Program mode to Fixed, so the notice appears.',
    'Without pressing Undo, set Program mode to Semi-annual. The Step 2 notice stays on screen: press Undo on it.',
    'Go to next week and look at the Program mode menu and the cards.',
  ],
  expected: [
    'Step 2: the notice "Program mode changed. This week now shows Program A; ticks and moves made on Program B are hidden." appears with Undo.',
    'Step 3: Program mode stays Semi-annual; pressing Undo does nothing (it does not put the mode back on Monthly or Fixed) and no "Back to" message appears. The week shows the program Semi-annual gives this month (with the default first block, Program A from January to June and Program B from July to December); from July to December that is Program B, so the ticked card shows again, because of the mode change and not the Undo.',
    'Step 4: no ticks or moves from this week show on next week, and Program mode still reads Semi-annual.',
  ],
};

export default scenario;
