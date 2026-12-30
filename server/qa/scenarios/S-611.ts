import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-611', feature: 'To-do goals', title: 'On a wide screen the Progress rail has a To-do goals entry that jumps to its section; the address reopens it after a reload', persona: 'new-user', brief: 'progress-goals-and-tips-cleanup',
  steps: [
    'On a desktop window at least 1280 px wide open the Progress tab.',
    'In the "Jump to a Progress section" rail read the entries, then press To-do goals.',
    'Look at the address bar and the page.',
    'In the To-do goals section type "Strict pull-up" in the add box and press Enter, and look at the address bar again.',
    'Reload the page.',
    'Press Goals in the rail.',
  ],
  expected: [
    'The rail lists Overview, History, Muscles, Goals, To-do goals, Frequency, Exercises, Trends, Body weight, in that order.',
    'Pressing To-do goals scrolls to the To-do goals section and the address ends in #/progress/todo.',
    'After adding the goal the address is still #/progress/todo: the goal title is not in it.',
    'After the reload the page opens scrolled to To-do goals and "Strict pull-up" is still listed.',
    'Pressing Goals scrolls up to the Weight goals section and the address ends in #/progress/goals.',
  ],
};

export default scenario;
