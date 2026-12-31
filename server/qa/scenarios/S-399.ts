import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-399', feature: 'To-do goals', title: 'Edit a goal, get refused on an empty title, then delete it with two taps and Undo', persona: 'new-user', brief: 'todo-goals',
  steps: [
    'Open Progress, then To-do goals (below 1280 px: the tile near the bottom of Progress; from 1280 px: the rail). Add "Kettlebell swings".',
    'Press Edit on the goal. Add the note "Build to 24 kg, see https://example.com/swings", set a target date next month and save.',
    'Press Edit again, clear the title and try to save.',
    'Type the title "Kettlebell swings, 24 kg" and save.',
    'Press Edit once more and press Delete once, then stop and look at the button.',
    'Press Delete a second time, then press Undo in the notice.',
  ],
  expected: [
    'The saved goal shows the note, with the link tappable, and the target date.',
    'An empty title is refused: the sheet stays open and shows "Type a title for the goal." instead of saving.',
    'The new title shows in the list.',
    'The first Delete tap only asks for confirmation (the button changes); nothing is removed yet.',
    'The second tap removes the goal and shows a notice with Undo; Undo brings it back with its note and date.',
  ],
};

export default scenario;
