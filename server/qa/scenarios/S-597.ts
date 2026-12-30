import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-597', feature: 'Tips library', title: 'Open Tips from Exercises with the Library | Tips switch; the address follows, a reload keeps the side, Programs leaves it', persona: 'new-user', brief: 'progress-goals-and-tips-cleanup',
  steps: [
    'On a computer open Program and read the buttons that switch the view.',
    'Press "Exercises". Read the two buttons at the top of the exercise list.',
    'Press the button that starts "Tips". Look at the address bar.',
    'Reload the page.',
    'Press "Library", then look at the address bar.',
    'Press "Tips" side again, then press "Programs".',
  ],
  expected: [
    'Step 1: the views are Programs, Exercises, Saved and Compare. There is no Tips button.',
    'Step 2: the exercise list has a Library | Tips switch with Library pressed; the second button reads "Tips · 0" on an account with no tips (the number is how many tips you have).',
    'Step 3: the Tips panel opens with its New tip button, the "Tips · n" button is pressed, "Exercises" stays the pressed view, and the address ends in #/program/tips.',
    'Step 4: after the reload it is still Exercises on the Tips side.',
    'Step 5: the exercise list is back and the address ends in #/program/exercises (Back does not step through the two sides, because the switch replaces the address).',
    'Step 6: Programs shows the program editor and the Tips panel is gone.',
  ],
};

export default scenario;
