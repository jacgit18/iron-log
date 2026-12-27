import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-499', feature: 'Ideas to try', title: 'A stretch idea added every week opens the New stretch form filled in and leaves the list when saved', persona: 'new-user', brief: 'ideas-to-try-one-section',
  steps: [
    'On the Board press Stretches in the Ideas to try switch, press "+ Add idea", type "Cossack Squat" in Name, type "hold for a minute" in Note (optional) and press Save.',
    'On the card press Add, press "Every week" and read the line under it, then press Continue.',
    'Read the form, then press Save.',
  ],
  expected: [
    'Under "Every week" the sheet says "Opens the new stretch form with this idea filled in. You choose how often there."',
    'The form is titled "Add Cossack Squat to my stretches" with Name "Cossack Squat" and Note (optional) "hold for a minute"; How often is there to choose.',
    'The card leaves the list, the switch reads "Stretches · 0" and the stretch shows on the days its How often says.',
  ],
};

export default scenario;
