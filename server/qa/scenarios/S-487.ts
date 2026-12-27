import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-487', feature: 'Edit a stretch from its row', title: 'Delete from the Edit stretch form takes two taps and removes the stretch from every day (draft: not walked in the app yet)', persona: 'recipe-collector', brief: 'stretch-row-edit',
  steps: [
    'Open Board on a phone-width window and pick the Tuesday day tab. Scroll to the Post-workout section and open the Squatting group if it is closed.',
    'Press the name Duck Walk, then press Delete once and read the button.',
    'Press the button again.',
    'Pick the Thursday day tab and look at the Squatting group in its Post-workout section.',
    'Open the Program tab, pick Day 3 and read the Stretches · Tuesday section.',
  ],
  expected: [
    'The form is titled Edit stretch. After the first press the form stays open and the button reads "Tap again to delete".',
    'After the second press the form closes and Duck Walk is gone from Tuesday\'s Squatting group.',
    'Duck Walk is gone on Thursday too.',
    'The Stretches · Tuesday section no longer lists Duck Walk in either Pre-workout or Post-workout.',
  ],
};

export default scenario;
