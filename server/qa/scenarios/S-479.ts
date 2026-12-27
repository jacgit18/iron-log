import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-479', feature: 'Merged Board', title: 'The + Add menu on a phone adds a stretch for the selected day: the form opens already set', persona: 'recipe-collector', brief: 'merged-board',
  steps: [
    'Open Board on a phone-width window and pick the Tuesday day tab.',
    'In the week card press Add (the button with the plus). Read the two items.',
    'Press Post-workout stretch, Tuesday. Read the form that opens: its title, the Phase buttons, How often and the Days buttons.',
  ],
  expected: [
    'Add sits in the week card with the Sort and Injury prevention buttons, and is at least 44 px tall.',
    'The list shows exactly "Pre-workout stretch, Tuesday" and "Post-workout stretch, Tuesday".',
    'The list closes and the form opens titled New stretch. In Phase, Static is the highlighted button; How often reads Pick days; under Days only Tue is highlighted (Sun, Mon, Wed, Thu, Fri and Sat are not).',
  ],
};

export default scenario;
