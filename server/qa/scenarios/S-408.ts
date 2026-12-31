import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-408', feature: 'Tips library', title: 'Open Tips from the Program view buttons and by its address; Back and a reload keep you there', persona: 'new-user', brief: 'tips-library',
  steps: [
    'Open Program, then press Exercises.',
    'Press Tips · n in the Library | Tips switch at the top of Exercises (n is how many tips you have).',
    'Look at the address bar.',
    'Press the browser Back button.',
    'Type the address #/program/tips after the app\'s web address and press Enter, then reload the page.',
  ],
  expected: [
    'Tips opens under Exercises, the Tips · n button is pressed, and the address ends in #/program/tips. Tips is not a tab in the Program tab strip.',
    'Back leaves the Program tab for the screen before it (the switch replaces the address, so Back does not step to Library); the day tabs and steppers look as before.',
    'Opening the address shows Exercises on its Tips side, and after the reload it is still the Tips side.',
    'The Library button shows the exercise list again at #/program/exercises, with its search and filters as you left them, and the other tabs (Programs, and on a desktop Saved and Compare) still open their own views.',
  ],
};

export default scenario;
