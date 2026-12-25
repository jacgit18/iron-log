import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-408', feature: 'Nutrition board', title: 'Less and More on a planned unit card move in halves and the words follow', persona: 'meal-planner', brief: 'planned-card-unit-and-usual',
  steps: [
    'Use the "Rice cube" food from S-407 (usual 2, unit "cube") planned on tomorrow at Dinner; if it is not there, plan it as S-407 steps 2 and 3 do.',
    'Press the Rice cube card in tomorrow\'s column to open it.',
    'Press More Rice cube once, then again. Read the card name line each time.',
    'Press Less Rice cube three times. Read the card name line after each press.',
  ],
  expected: [
    'The card starts at "Rice cube · 2 cubes". After the first More it reads "Rice cube · 2.5 cubes", after the second "Rice cube · 3 cubes".',
    'After the three Less presses it reads "Rice cube · 2.5 cubes", then "Rice cube · 2 cubes", then "Rice cube · 1.5 cubes".',
    'Further Less presses read "Rice cube · 1 cube" (singular) at exactly 1, then "Rice cube · 0.5 cubes".',
    'The buttons keep their names Less Rice cube and More Rice cube.',
  ],
};

export default scenario;
