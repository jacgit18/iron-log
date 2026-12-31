import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-408', feature: 'Tips library', title: 'Open Tips from the Tips · n button and by its address; Back and a reload keep you there', persona: 'new-user', brief: 'tips-library',
  steps: [
    'Open Program.',
    'Press Tips · n in the Program header (n is how many tips you have).',
    'Look at the address bar.',
    'Press the browser Back button.',
    'Type the address #/program/tips after the app\'s web address and press Enter, then reload the page.',
  ],
  expected: [
    'Tips opens as its own page and the address ends in #/program/tips. Tips is not a tab in the Program tab strip.',
    'Back goes up one screen, to the Program tab; the day tabs and steppers look as before.',
    'Opening the address shows the Tips page, and after the reload it is still the Tips page.',
    'The other views (Programs, and on a desktop Saved and Compare) still open their own views, and #/program/exercises opens Settings > Your exercises.',
  ],
};

export default scenario;
