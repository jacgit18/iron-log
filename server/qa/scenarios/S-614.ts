import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-614', feature: 'Tips library', title: 'Open Tips from the Tips · n button; the address follows, a reload keeps the page, Back and Program leave it', persona: 'new-user', brief: 'progress-goals-and-tips-cleanup',
  steps: [
    'On a computer open Program and read the buttons that switch the view.',
    'Press the button that starts "Tips". Look at the address bar.',
    'Reload the page.',
    'Press the "Program" button at the top of the Tips page.',
  ],
  expected: [
    'Step 1: the views are Programs, Saved and Compare. There is no Exercises or Tips view; a Tips · n button sits in the program header.',
    'Step 2: the Tips panel opens with its New tip button, and the address ends in #/program/tips; the button reads "Tips · 0" on an account with no tips (the number is how many tips you have).',
    'Step 3: after the reload it is still the Tips page.',
    'Step 4: Programs shows the program editor and the Tips panel is gone.',
  ],
};

export default scenario;
