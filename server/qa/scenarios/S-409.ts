import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-409', feature: 'Nutrition board', title: 'Ticking a planned unit card logs the count it showed', persona: 'meal-planner', brief: 'planned-card-unit-and-usual',
  steps: [
    'Use the "Rice cube" food from S-407 (usual 2, unit "cube") planned on tomorrow at Dinner.',
    'Press the Rice cube card in tomorrow\'s column, press Move Rice cube, pick today in the day list and press the Move to button.',
    'In today\'s column read the Rice cube card, then press Check Rice cube as eaten.',
    'Read the Rice cube row in today\'s column again.',
  ],
  expected: [
    'Before the tick the card reads "Rice cube · 2 cubes".',
    'After the tick the eaten row reads "2 cubes" (not "x 2" or "2 servings") and the day\'s calories rise by two cubes\' worth (400 kcal if the food was saved at 200).',
  ],
};

export default scenario;
