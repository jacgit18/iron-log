import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-408', feature: 'Tips library', title: 'Open Tips from the Program view buttons and by its address; Back and a reload keep you there', persona: 'new-user', brief: 'tips-library',
  steps: [
    'Open Program.',
    'Press the Tips button in the view switch (next to Programs and Exercises).',
    'Look at the address bar.',
    'Press the browser Back button.',
    'Type the address #/program/tips after the app\'s web address and press Enter, then reload the page.',
  ],
  expected: [
    'Tips opens with its one-line description "Notes to yourself" on the button, and the address ends in #/program/tips.',
    'Back leaves the Program tab for the screen before it (a view button replaces the address, so Back does not step to Programs); the day tabs and steppers look as before.',
    'Opening the address shows the Tips view, and after the reload it is still the Tips view.',
    'The other view buttons (Programs, Exercises, and on a desktop Saved and Compare) still open their own views.',
  ],
};

export default scenario;
