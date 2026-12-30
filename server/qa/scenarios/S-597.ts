import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-597', feature: 'To-do goals', title: 'On a phone the Progress hub has a To-do goals tile with the open count; it opens its own page and the count follows', persona: 'new-user', brief: 'progress-goals-and-tips-cleanup',
  steps: [
    'On a phone (or a window under 1280 px wide) open the Progress tab.',
    'Find the tile named To-do goals and read its note.',
    'Press the To-do goals tile.',
    'On the To-do goals page type "Jump rope" in the add box and press Enter, then type "Strict pull-up" and press Enter.',
    'Press the Progress button at the top of the page (Back).',
    'Read the To-do goals tile again.',
  ],
  expected: [
    'On a fresh account the To-do goals tile reads "0 open".',
    'The tile opens a page headed "To-do goals" with the add box and nothing else from Weight goals (no Weight goals | To-do goals switch).',
    'Both goals are listed, "Strict pull-up" above "Jump rope".',
    'Back returns to the Progress hub, not out of the app.',
    'The tile now reads "2 open".',
  ],
};

export default scenario;
