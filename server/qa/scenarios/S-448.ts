import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-448', feature: 'stretch-phase', title: 'On a phone, each section has its own closed Occasional fold, and an open fold is remembered per day and section', persona: 'recipe-collector', brief: 'stretch-phase-field', edge: true,
  steps: [
    'On a phone-width screen open Board, Stretches. Look at the end of Pre-workout and of Post-workout on the selected day.',
    'Tap the Occasional row under Post-workout.',
    'Reload the page, open Board, Stretches again and look at the same day. Then pick another day and look at its two Occasional rows.',
  ],
  expected: [
    'Pre-workout ends in a closed Occasional row reading 0/1 (Lunge Reach). Post-workout ends in its own closed Occasional row with a larger count (the default Occasional stretches and Frog Stretch, for example 0/6).',
    'The Post-workout row opens and lists its Occasional groups; the Pre-workout row stays closed.',
    "On the first day the Post-workout row is still open and the Pre-workout row is closed. The other day's two rows are both closed.",
  ],
};

export default scenario;
