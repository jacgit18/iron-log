import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-599', feature: 'To-do goals', title: 'An old progress/goals link shows Weight goals only, with no To-do goals and no switch', persona: 'new-user', brief: 'progress-goals-and-tips-cleanup', edge: true,
  steps: [
    'On a phone (a window under 1280 px) add one to-do goal: open Progress, press the To-do goals tile, type "Jump rope" and press Enter.',
    'Change the address to the end #/progress/goals (the old Goals address) and press Enter.',
    'Look at the page, then press Back in the app (the Progress button at the top).',
    'Repeat the address #/progress/goals in a window at least 1280 px wide.',
  ],
  expected: [
    'On the phone the page shows the Weight goals (exercise goals) panel only: no To-do goals panel, no "Jump rope", and no Weight goals | To-do goals switch.',
    'Back returns to the Progress hub, where the To-do goals tile reads "1 open".',
    'On the wide screen Progress opens scrolled to the Goals section, and "Jump rope" is in the separate To-do goals section below it, not beside it.',
  ],
};

export default scenario;
