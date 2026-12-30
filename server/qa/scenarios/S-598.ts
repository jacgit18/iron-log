import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-598', feature: 'Tips library', title: 'On a phone the Program tab has two views, and the old #/program/tips link opens Exercises on its Tips side', persona: 'new-user', brief: 'progress-goals-and-tips-cleanup', edge: true, device: true,
  steps: [
    'On a phone (or a window under 700 px wide) open Program and read the buttons that switch the view.',
    'Type #/program/tips at the end of the app\'s web address and press Enter.',
    'Look at the buttons at the top of the screen and at the two buttons above the tips.',
    'Press "Library".',
  ],
  expected: [
    'Step 1: the views are Programs and Exercises only, with no clipping or sideways scroll.',
    'Step 3: "Exercises" is the pressed view, the Tips panel with its New tip button is shown, and in the Library | Tips switch the "Tips · n" button is pressed and easy to hit with a thumb.',
    'Step 4: the exercise list opens and the address ends in #/program/exercises.',
  ],
};

export default scenario;
