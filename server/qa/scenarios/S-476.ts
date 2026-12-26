import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-476', feature: 'Merged Board', title: 'The old Stretches addresses open the Board', persona: 'recipe-collector', brief: 'merged-board', edge: true,
  steps: [
    'In the address bar change the end to #/board/stretches and press Enter.',
    'Change the end to #/program/stretches and press Enter.',
    'Change the end to #/board and press Enter, then reload the page.',
  ],
  expected: [
    'The Board opens with its days (Pre-workout, workout cards, Post-workout) and the address now ends in #/board/workout.',
    'The Board opens again and the address ends in #/board/workout, not #/program/stretches.',
    'The Board opens and the address ends in #/board/workout. After the reload the Board is still open; no Stretches page, blank screen or Workout and Stretches buttons appear.',
  ],
};

export default scenario;
