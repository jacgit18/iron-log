import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-486', feature: 'Edit a stretch from its row', title: 'Saving an edit from a stretch row updates the row and every day it shows on (draft: not walked in the app yet)', persona: 'recipe-collector', brief: 'stretch-row-edit',
  steps: [
    'Open Board on a phone-width window and pick the Tuesday day tab. Scroll to the Post-workout section and open the Back group if it is closed.',
    'Press the name Crab Position.',
    'Change Name to Crab Reach and Note (optional) to Slow and steady, then press Save.',
    'Pick the Friday day tab and find the Back group in its Post-workout section.',
  ],
  expected: [
    'The form closes at once on Save, with no reload.',
    'On Tuesday the row now reads Crab Reach and Crab Position is gone from the Back group; the note Slow and steady shows on the row.',
    'On Friday the same stretch reads Crab Reach with the same note, because it is every day.',
  ],
};

export default scenario;
