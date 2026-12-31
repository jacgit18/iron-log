import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-409', feature: 'Tips library', title: 'Add a tip with a title and text, then edit it; both survive a reload', persona: 'new-user', brief: 'tips-library',
  steps: [
    'Open Program, then Exercises, then press Tips · n in the Library | Tips switch, and press New tip.',
    'Leave Title and Tip empty and press Save.',
    'Type the Title "Rest 2 minutes" and leave Tip empty, then press Save.',
    'Type in Tip "Rest two minutes between heavy sets." and pick the Tag General, then press Save.',
    'Reload the page and open Program, then Exercises, then press Tips · n.',
    'Press the row\'s title to open it, press Edit: Rest 2 minutes, change the Title to "Rest 3 minutes" and save.',
    'Reload again.',
  ],
  expected: [
    'An empty Title is refused with "Type a title for the tip."; the sheet stays open.',
    'A Title with no Tip text is refused with "Type the text of the tip."',
    'With both filled the sheet closes and "Rest 2 minutes" is a row with a one-line preview of its text.',
    'After the reload the row is still there.',
    'After the edit and a reload the row reads "Rest 3 minutes" and its text is unchanged.',
  ],
};

export default scenario;
