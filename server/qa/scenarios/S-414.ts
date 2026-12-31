import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-414', feature: 'Tips library', title: 'First run: the empty Tips view says what tips are for and that an exercise cue belongs in the exercise note', persona: 'new-user', brief: 'tips-library',
  edge: true,
  steps: [
    'Open Program, then Exercises, then press Tips · n in the Library | Tips switch on an account that has never added a tip.',
    'Read the empty state.',
    'Press New tip, add a tip with a Title and Text, and save.',
  ],
  expected: [
    'The view shows an empty state that says what Tips are for (your own training reminders) and that a cue for one exercise (grip, bar height) belongs in that exercise\'s note instead.',
    'There is no search box and no Tag filter, and a New tip button is available.',
    'After saving, the empty state is replaced by the new tip\'s row.',
  ],
};

export default scenario;
