import type { Scenario } from '../scenarios.ts';

const scenario: Scenario = {
  id: 'S-497', feature: 'Ideas to try', title: 'The Board has one Ideas to try section with an Exercises and Stretches switch that shows both counts', persona: 'new-user', brief: 'ideas-to-try-one-section',
  steps: [
    'Open Board and scroll below the days to the Ideas to try heading. Read the two switch buttons.',
    'Press "+ Add idea" while Exercises is picked and read the sheet title, then Cancel.',
    'Press the Stretches button. Press "+ Add idea", type "Cossack Squat" in Name (if the list offers Try “Cossack Squat”, pick it) and press Save.',
    'Read the two switch buttons again.',
  ],
  expected: [
    'There is one heading, "Ideas to try", and no heading "Stretches to try". The switch buttons read "Exercises · 0" and "Stretches · 0", and Exercises is the one pressed.',
    'The sheet for Exercises is the exercise idea form, not the stretch one.',
    'The sheet opened from the Stretches tab is titled "Add a stretch to try". After Save a card for Cossack Squat shows under the switch with the status line "Not on a day yet".',
    'The buttons read "Exercises · 0" and "Stretches · 1"; Stretches is the one pressed and the Exercises list is not shown.',
  ],
};

export default scenario;
