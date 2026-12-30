import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-593', feature: 'Program mode change notice', title: 'Undo does nothing once the mode was changed again, and the other week is not touched', persona: 'superset-builder', brief: 'mode-change-notice', edge: true,
  steps: [
    'Sign in as Superset builder, set the Program mode menu on the Board to Monthly, use the B button of the Program A / B slider to show Program B and tick the first exercise card of a day.',
    'Set Program mode to Fixed, so the notice appears.',
    'Without pressing Undo, set Program mode to Semi-annual. If the notice is still on screen, press Undo on it.',
    'Go to next week and look at the Program mode menu and the cards.',
  ],
  expected: [
    'Step 2: the notice "Program mode changed. This week now shows Program A; ticks and moves made on Program B are hidden." appears with Undo.',
    'Step 3: Program mode stays Semi-annual; pressing Undo does not put it back on Monthly or Fixed and does not change the program the week shows.',
    'Step 4: no ticks or moves from this week show on next week, and Program mode still reads Semi-annual.',
  ],
};

export default scenario;
