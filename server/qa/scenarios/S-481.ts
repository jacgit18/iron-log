import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-481', feature: 'Merged Board', title: 'The + Add menu on a desktop adds for today\'s weekday', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board on a desktop-width window (all seven days show). Say aloud which weekday you are testing on (the device clock\'s today); use it wherever the steps say <weekday>.',
    'In the week card press Add. Read the two items.',
    'Press Pre-workout stretch, <weekday>. Read the form: the Phase buttons, How often and the Days buttons.',
  ],
  expected: [
    'Add sits in the week card row, with the week switcher, not above the day columns.',
    'The items read "Pre-workout stretch, <weekday>" and "Post-workout stretch, <weekday>", whichever day columns or week are in view; check the Pick days buttons, not the column headings.',
    'The form opens titled New stretch with Dynamic highlighted, How often at Pick days and only that weekday (for example Thu) highlighted.',
  ],
};

export default scenario;
