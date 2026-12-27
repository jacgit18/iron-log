import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-486', feature: 'Merged Board', title: 'A section you open or close on a phone stays that way after a reload, on every day', persona: 'recipe-collector', brief: 'stretch-phone-sections',
  steps: [
    'Press Reset on Recipe collector first (switch to another account to do it), then switch back. Open Board in a window 375 px wide and pick the Monday day tab.',
    'Press the Post-workout bar to open it, then press the Pre-workout bar to close it.',
    'Reload the page, pick the Monday day tab and look at both bars.',
    'Pick the Wednesday day tab and look at both bars.',
    'Press the Pre-workout bar to open it again, reload and look at Monday.',
  ],
  expected: [
    'Post-workout opens and shows its groups; Pre-workout closes to a one-line bar that still shows its name and the number 2.',
    'After the reload Post-workout is still open and Pre-workout is still a closed bar.',
    'Wednesday does the same: Post-workout open, Pre-workout closed (the choice is for the section, not for one day).',
    'Pre-workout is open again on Monday after the reload. (The choice is remembered on this phone only, nothing is synced.)',
  ],
};

export default scenario;
