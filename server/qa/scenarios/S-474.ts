import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-474', feature: 'Merged Board', title: 'Swapping two workout days leaves each weekday\'s stretches where they were', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board, Workout on a desktop-width window. Read Day 3 (Tuesday) and Day 4 (Wednesday): their Pre-workout sections and their workout cards.',
    'On Day 3 press the right arrow beside Swap day (named "Swap Day 3 with Day 4").',
    'Read Day 3 and Day 4 again.',
  ],
  expected: [
    'Before: Day 3 shows Leg Swings (Legs group) in Pre-workout, Day 4 shows Arm Circles (Warm-up group) there and not Leg Swings.',
    'After: the workout cards have changed places, but Day 3 still shows Leg Swings and Day 4 still shows Arm Circles in Pre-workout; nothing in either Post-workout section moved.',
  ],
};

export default scenario;
