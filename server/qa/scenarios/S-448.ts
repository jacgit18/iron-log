import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-448', feature: 'stretch-phase', title: 'On a phone, each section has its own closed Occasional fold, and an open fold is remembered per day and section', persona: 'heavy-logger', brief: 'stretch-phase-field', edge: true,
  steps: [
    'On a phone-width screen open Board, Stretches. Look at the end of Post-workout and of Pre-workout on the selected day.',
    'Tap the Occasional row under Post-workout.',
    'Reload the page, open Board, Stretches again and look at the same day. Then pick another day and look at its Occasional row.',
    'Tap + New stretch, type the name Leg Swings Now, set How often to Occasional, leave Phase on Dynamic and tap Save.',
  ],
  expected: [
    'Post-workout ends in one closed Occasional row with a count (for example 0/3). Pre-workout has no Occasional row while no Occasional stretch is Dynamic.',
    'The row opens and lists the Occasional groups; Pre-workout is unchanged.',
    'On the first day the Post-workout row is still open. The other day\'s Occasional row is closed.',
    'Pre-workout now ends in its own closed Occasional row reading 0/1; the Post-workout row keeps its count.',
  ],
};

export default scenario;
