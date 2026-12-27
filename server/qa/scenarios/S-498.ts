import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-498', feature: 'Ideas to try', title: 'A stretch idea added for this week only lands on the chosen weekday and its card says so', persona: 'new-user', brief: 'ideas-to-try-one-section',
  steps: [
    'On the Board press Stretches in the Ideas to try switch, press "+ Add idea", type "Cossack Squat" in Name and press Save.',
    'On the Cossack Squat card press Add. In the sheet "Add Cossack Squat" leave "This week only" picked and press Thursday.',
    'Read the card, then look at Thursday (Day 5) on the Board.',
    'Press Add on the card again and read the Thursday button.',
  ],
  expected: [
    'The sheet shows "This week only" and "Every week", the line "Adds it to the week you are viewing. Next week it is gone." and seven weekday buttons, Sunday to Saturday.',
    'The sheet closes and the card status line reads "On Thu this week".',
    'Cossack Squat shows on Thursday of this week; no other day has it.',
    'The Thursday button shows "On" under its name; pressing it again is allowed.',
  ],
};

export default scenario;
