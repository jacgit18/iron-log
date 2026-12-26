import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-378', feature: 'Stretches board', title: 'Pick days: a stretch shows only on the days you tick, and none ticked is refused', persona: 'superset-builder', brief: 'stretch-board-add-no-library', edge: true,
  steps: [
    'Board > Stretches > + New stretch. Name it "Hip Opener". Set How often to Pick days.',
    'Press Save without ticking a day.',
    'Tick Mon, Wed and Fri (each chip lights) and press Save. Look at Sunday to Saturday.',
    'Tap Hip Opener\'s name on Wednesday, set How often to Every day and press Save.',
  ],
  expected: [
    'Seven day chips Sun to Sat appear. Save stays open and says "Pick at least one day."',
    'Hip Opener is on Monday, Wednesday and Friday only; the other days do not show it and their counts do not include it.',
    'After the last Save it is on every day again.',
  ],
};

export default scenario;
