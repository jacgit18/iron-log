import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-488', feature: 'Edit a stretch from its row', title: 'A catalog stretch opens from its row with the name fixed and the rest yours (draft: not walked in the app yet)', persona: 'recipe-collector', brief: 'stretch-row-edit', edge: true,
  steps: [
    'Open Board on a phone-width window and pick the Tuesday day tab. At the end of the Post-workout section press Add stretch.',
    'Type "cat cow" in Name and pick the catalog result. If nothing shows, try another word such as "child" or "squat" and pick any catalog result. Note the name you picked.',
    'Press Save.',
    'Find that stretch in the Post-workout section (in the group named for its main muscle) and press its name.',
    'Read the form, change Note (optional) to Test note and press Save.',
  ],
  expected: [
    'The New stretch form shows "From the catalog. It will be added to your stretches when you save." under Name, and Save closes it.',
    'The stretch shows as a row on Tuesday with its name drawn as a button.',
    'The form is titled with the catalog stretch\'s own name, not Edit stretch. Under it reads "From the catalog: its name stays; everything else here is yours." and there is no Name field. Video link (optional), Group, Phase, How often and Note (optional) are there and editable.',
    'After Save the form closes and the row shows the note Test note.',
  ],
};

export default scenario;
