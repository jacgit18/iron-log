import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-650', feature: 'Machine max weight', title: 'At the max the card shows At max and one advice line, with no weight-up suggestion', persona: 'heavy-logger', brief: 'machine-max-weight',
  steps: [
    'Sign in as Heavy logger and open the Board on Day 2. Note the Kneeling Cable Ab Crunch card: its green badge reads "suggested, from 100 lb".',
    'Press Log on that card and press "Exercise setup". In "Machine max (lb)" (under Weight step) type 100 and press Save set.',
    'Look at the card again.',
  ],
  expected: [
    'Step 2: the sheet saves with no warning.',
    'Step 3: the card shows an "At max" badge beside the weight, the weight label reads "your machine max", there is no "↑" suggestion, and one line under the card reads "At your machine max (100 lb). Go for 9 reps a set, switch to Hypertrophy, or try a harder variation or a new exercise." (the card is in Strength, 4 × 6, so the rep goal is 9).',
  ],
};

export default scenario;
