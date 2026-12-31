import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-398', feature: 'To-do goals', title: 'Tick a goal to move it to Done, Undo it, then untick it from the Done list', persona: 'new-user', brief: 'todo-goals',
  steps: [
    'Open Progress, then To-do goals (below 1280 px: the tile near the bottom of Progress; from 1280 px: the rail). Add "Jump rope" and "Strict pull-up" (type the title, press Enter).',
    'Press the tick box on "Jump rope" (the checkbox named "Jump rope").',
    'In the notice that appears press Undo.',
    'Tick "Jump rope" again, then open the collapsed Done list.',
    'In the Done list untick "Jump rope".',
  ],
  expected: [
    'After the first tick "Jump rope" leaves the open list and a notice with an Undo button appears.',
    'Undo puts "Jump rope" back in the open list, unticked.',
    'After the second tick the Done list shows "Done (1)"; opened, it holds "Jump rope" with today\'s date.',
    'Unticking in Done moves "Jump rope" back to the open list and the Done (n) list disappears (it only exists while a goal is done).',
    '"Strict pull-up" stays open throughout.',
  ],
};

export default scenario;
