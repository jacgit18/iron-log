import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-467', feature: 'Merged Board', title: 'A Board day shows Pre-workout stretches, the workout cards, then Post-workout stretches, with nothing to tick on the stretches', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board, Workout on a desktop-width window (above 700 px) and look at Day 2, which is Monday.',
    'Read the column from top to bottom, then try to tick a stretch row.',
  ],
  expected: [
    'Monday shows a Pre-workout section first (the Warm-up group first, holding Arm Circles, then an Occasional Legs group with a pill, holding Lunge Reach), then the workout cards exactly as before, then a Post-workout section (a Legs group holding Pigeon Pose and Hamstring stretch, and the Occasional groups with a pill).',
    'A stretch row has its name, its note and a play icon where it has a link (Hamstring stretch has one), and no tick box, no count like 1/2 and no Skip box. A group header shows its name and a plain number.',
  ],
};

export default scenario;
